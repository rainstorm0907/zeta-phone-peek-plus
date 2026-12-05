import { describePhoneError, detectContextEra, PROVIDERS, requestPeek } from './ai-client.js';
import {
  applyNewPeek, applyProbeEvent, cancelActiveProbe, confirmEditedProbe, continuityFor, invalidateEditions, loadProbes,
  loadRoomState, loadScene, loadSettings, markProbePrepared, recentTitles, reconcileScene, roomView,
  saveProbes, saveRoomState, saveScene, saveSettings, selectScene
} from './store.js';

const contexts = new Map();
const tabQueue = new Map();
const roomQueue = new Map();
const inFlight = new Map();
const routeKey = (id) => `route_p0:${id}`;
const stale = { ok: false, stale: true, error: '대화방이나 장면이 바뀌었습니다.' };
const disconnected = { ok: false, error: '채팅 화면에 다시 연결하지 못했습니다. 대화방을 새로고침해 주세요.' };

async function protectStorage() {
  try {
    await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
    return true;
  } catch {
    return false;
  }
}
const storageTrusted = typeof chrome === 'undefined' ? null : protectStorage();

export function parseZetaRoom(url) {
  try {
    const u = new URL(url);
    if (u.origin !== 'https://zeta-ai.io') return null;
    const regular = u.pathname.match(/^\/([^/]+)\/rooms\/([^/]+)\/?$/);
    const saved = u.pathname.match(/^\/([^/]+)\/plots\/([^/]+)\/saved-rooms\/([^/]+)\/?$/);
    return regular ? { supported: true, kind: 'room', roomId: regular[2], path: u.pathname.replace(/\/$/, '') }
      : saved ? { supported: true, kind: 'saved', roomId: saved[3], path: u.pathname.replace(/\/$/, '') }
        : { supported: false, kind: 'other', roomId: null, path: u.pathname };
  } catch {
    return null;
  }
}

function serial(queue, key, run) {
  const previous = queue.get(key) || Promise.resolve();
  const next = previous.catch(() => {}).then(run);
  queue.set(key, next);
  return next.finally(() => { if (queue.get(key) === next) queue.delete(key); });
}
const inRoom = (roomId, run) => serial(roomQueue, roomId, run);

function notify(tabId, message) {
  void chrome.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => {});
}

const bindingId = (f) => JSON.stringify([f.documentId, f.url]);
function isSceneFrame(frame) {
  try {
    const u = new URL(frame.url);
    return frame.frameId > 0 && frame.parentFrameId === 0 && Boolean(frame.documentId)
      && (!frame.documentLifecycle || frame.documentLifecycle === 'active')
      && u.origin === 'https://frame.pingpong.ai' && u.pathname === '/v1/index.html'
      && new URLSearchParams(u.hash.slice(1)).has('run');
  } catch {
    return false;
  }
}

async function persistRoute(ctx) {
  await chrome.storage.session.set({ [routeKey(ctx.tabId)]: {
    path: ctx.path, roomId: ctx.roomId, sessionSeq: ctx.sessionSeq, binding: ctx.binding, retired: ctx.retired
  } });
}

function cancelOldRoute(previous, tabId) {
  if (!previous.roomId) return;
  void inRoom(previous.roomId, async () => {
    const probes = await loadProbes(previous.roomId);
    if (probes.active?.tabId === tabId && probes.active.sessionSeq === previous.sessionSeq) {
      await saveProbes(previous.roomId, cancelActiveProbe(probes));
    }
  }).catch(() => {});
}

// The browser's current top URL is authoritative, not the cached panel message.
async function currentRoute(tabId) {
  return serial(tabQueue, tabId, async () => {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    const parsed = parseZetaRoom(tab?.url || '');
    const previous = contexts.get(tabId) || (await chrome.storage.session.get(routeKey(tabId)))[routeKey(tabId)];
    if (previous === contexts.get(tabId) && previous && previous.path === (parsed?.path || '')) return previous;
    const sameRoute = previous && previous.path === (parsed?.path || '');
    const roomId = parsed?.roomId || null;
    const retired = previous?.retired || [];
    const ctx = {
      tabId, roomId, path: parsed?.path || '', kind: parsed?.kind || 'other',
      sessionSeq: sameRoute ? previous.sessionSeq : Date.now() * 1024 + Math.floor(Math.random() * 1024),
      binding: sameRoute ? previous.binding : null,
      retired: !sameRoute && previous?.binding
        ? [...retired, { path: previous.path, binding: bindingId(previous.binding) }].slice(-4) : retired,
      scene: null, plotTitle: '', speakers: [], targetSpeaker: null, selection: null, detectedEra: 'modern'
    };
    if (previous && !sameRoute) cancelOldRoute(previous, tabId);
    contexts.set(tabId, ctx);
    await persistRoute(ctx);
    return ctx;
  });
}

async function frameFor(ctx) {
  const frames = await chrome.webNavigation.getAllFrames({ tabId: ctx.tabId }).catch(() => []);
  const candidates = (frames || []).filter((f) => isSceneFrame(f)
    && !ctx.retired.some((r) => r.path !== ctx.path && r.binding === bindingId(f)));
  // Multiple live scenes cannot be safely disambiguated from a service worker.
  return candidates.length === 1 ? candidates[0] : null;
}

function sendToFrame(ctx, frame, message) {
  return chrome.tabs.sendMessage(ctx.tabId, message, { documentId: frame.documentId }).catch(() => null);
}

export function resolveTargetSpeaker(speakers, selected, current) {
  const names = speakers.map((item) => item.name);
  return [selected, current].find((name) => names.includes(name)) || names[0] || null;
}

function chooseSpeakers(snapshot, scene) {
  const names = new Set([scene.opening, ...scene.messages].filter((m) => m?.role === 'bot' && m.speaker && m.speaker.length <= 48).map((m) => m.speaker));
  const speakers = Array.isArray(snapshot.speakers) ? snapshot.speakers : [];
  return [...names].map((name) => ({
    name, avatar: speakers.find((s) => s?.name === name)?.avatar || ''
  }));
}

async function currentView(ctx, state, probes, refreshMode = null) {
  ctx.targetSpeaker = resolveTargetSpeaker(ctx.speakers, state.selectedSpeaker, ctx.targetSpeaker);
  ctx.selection = await selectScene(
    ctx.roomId, ctx.scene, ctx.targetSpeaker, recentTitles(state, ctx.targetSpeaker),
    probes.completed, ctx.plotTitle, continuityFor(state, ctx.targetSpeaker)
  );
  const currentHead = ctx.selection?.headIndex ?? ctx.scene?.headIndex ?? null;
  const mode = refreshMode || (await loadSettings()).refreshMode;
  return roomView(state, probes, ctx.selection?.fingerprint, ctx.targetSpeaker, currentHead, mode);
}

const panelSettingsMeta = (settings) => ({
  provider: PROVIDERS.includes(settings?.provider) ? settings.provider : 'proxy',
  refreshMode: settings?.refreshMode === 'instant' ? 'instant' : 'natural',
  savedProviders: {
    gemini: Boolean(settings?.keys?.gemini),
    openai: Boolean(settings?.keys?.openai)
  }
});

const panelFields = (ctx, providerOrSettings, roomState) => ({
  supported: Boolean(ctx.roomId), kind: ctx.kind, roomId: ctx.roomId, sessionSeq: ctx.sessionSeq,
  plotTitle: ctx.plotTitle, speakers: ctx.speakers,
  messageCount: ctx.scene?.messages.length || 0,
  hasOpening: Boolean(ctx.scene?.opening),
  detectedEra: ctx.detectedEra, fingerprint: ctx.selection?.fingerprint || '', targetSpeaker: ctx.targetSpeaker,
  ...(typeof providerOrSettings === 'string'
    ? { provider: providerOrSettings }
    : panelSettingsMeta(providerOrSettings)),
  roomState
});

function validSnapshot(snapshot, frame) {
  return snapshot?.type === 'FRAME_SYNC' && snapshot.frameUrl === frame.url
    && typeof snapshot.documentEpoch === 'string' && snapshot.documentEpoch.length > 0
    && typeof snapshot.observationEpoch === 'string' && snapshot.observationEpoch.length > 0
    && Number.isSafeInteger(snapshot.sequence) && Array.isArray(snapshot.messages) && Array.isArray(snapshot.events);
}

function frameKeyFor(frame, snapshot) {
  return JSON.stringify([frame.documentId, snapshot.documentEpoch, snapshot.observationEpoch]);
}

async function acceptSnapshot(ctx, frame, snapshot, provider) {
  if (await currentRoute(ctx.tabId) !== ctx || !validSnapshot(snapshot, frame)) return null;
  const frameKey = frameKeyFor(frame, snapshot);
  if (ctx.scene?.frameKey === frameKey && ctx.scene.sequence >= snapshot.sequence) return null;
  const previous = ctx.scene || await loadScene(ctx.roomId);
  const scene = reconcileScene(previous, snapshot);
  const state = await loadRoomState(ctx.roomId);
  const nextState = await invalidateEditions(state, scene.observed, scene.changedBranch);
  const probes = await loadProbes(ctx.roomId);
  let nextProbes = probes;
  if (probes.active?.tabId === ctx.tabId) {
    const p = probes.active;
    const validEntry = nextState.history.some((e) => e.valid && e.entryIds.includes(p.entryId));
    const missedEvents = snapshot.events[0]?.seq > p.eventSeq + 1;
    if (p.frameKey !== frameKey || p.sessionSeq !== ctx.sessionSeq || scene.changedBranch || !validEntry || missedEvents) {
      nextProbes = cancelActiveProbe(probes);
    }
  }
  for (const event of snapshot.events) nextProbes = applyProbeEvent(nextProbes, event, frameKey, scene.observed);
  if (await currentRoute(ctx.tabId) !== ctx) return null;

  // Session storage keeps only the small confirmed scene; visible rows are transient edit checks.
  const { observed: _, changedBranch: __, ...saved } = scene;
  ctx.scene = { ...saved, frameKey, sequence: snapshot.sequence };
  ctx.binding = { documentId: frame.documentId, frameId: frame.frameId, url: frame.url };
  ctx.plotTitle = String(snapshot.plotTitle || '').slice(0, 160);
  ctx.speakers = chooseSpeakers(snapshot, scene);
  ctx.detectedEra = detectContextEra(ctx.plotTitle, [scene.opening, ...scene.messages].filter(Boolean));
  ctx.streaming = snapshot.streaming === true;
  await Promise.all([
    saveScene(ctx.roomId, ctx.scene), persistRoute(ctx),
    nextState !== state && saveRoomState(nextState), nextProbes !== probes && saveProbes(ctx.roomId, nextProbes)
  ]);
  const roomState = await currentView(ctx, nextState, nextProbes);
  if (contexts.get(ctx.tabId) === ctx) {
    notify(ctx.tabId, { type: 'CHAT_SNAPSHOT', ...panelFields(ctx, provider, roomState) });
  }
  return ctx.scene;
}

// All frame writes use a currently enumerated, uniquely identified browser document.
async function refreshFrame(ctx, provider) {
  if (await currentRoute(ctx.tabId) !== ctx) return null;
  const frame = await frameFor(ctx);
  if (!frame) return null;
  const response = await sendToFrame(ctx, frame, { type: 'GET_FRAME_STATE' });
  if (!validSnapshot(response, frame) || await currentRoute(ctx.tabId) !== ctx) return null;
  const stillCurrent = await frameFor(ctx);
  if (!stillCurrent || bindingId(frame) !== bindingId(stillCurrent)) return null;
  await acceptSnapshot(ctx, frame, response, provider);
  if (ctx.scene?.frameKey !== frameKeyFor(frame, response) || (!ctx.scene?.messages.length && !ctx.scene?.opening)) return null;
  return { frame, snapshot: response };
}

async function routePanel(ctx, provider) {
  const roomState = ctx.roomId ? await inRoom(ctx.roomId, async () =>
    currentView(ctx, await loadRoomState(ctx.roomId), await loadProbes(ctx.roomId))) : null;
  if (await currentRoute(ctx.tabId) !== ctx) return stale;
  const settings = await loadSettings();
  const fields = panelFields(ctx, { ...settings, provider: PROVIDERS.includes(provider) ? provider : settings.provider }, roomState);
  notify(ctx.tabId, { type: 'ROUTE_STATE', ...fields });
  if (ctx.roomId) void inRoom(ctx.roomId, () => refreshFrame(ctx, provider)).catch(() => {});
  return { ok: true, ...fields };
}

async function generate(ctx, msg, settings) {
  const start = await inRoom(ctx.roomId, async () => {
    if (!await refreshFrame(ctx, settings.provider)) return disconnected;
    const state = await loadRoomState(ctx.roomId);
    const probes = await loadProbes(ctx.roomId);
    const view = await currentView(ctx, state, probes);
    if (msg.targetSpeaker !== ctx.targetSpeaker) return { ...stale, roomState: view };
    if (ctx.detectedEra === 'non_modern' && state.eraOverride !== 'modern') return { ok: false, error: '이 방에서 핸드폰을 직접 열기로 선택해 주세요.' };
    if (!ctx.selection) return { ok: false, error: '대화와 핸드폰 주인을 확인한 뒤 다시 눌러 주세요.' };
    if (view.currentEditionId && !msg.force) return { ok: true, reused: true, roomState: view };
    if (ctx.streaming) return { ok: false, error: '대화가 끝난 뒤 다시 눌러 주세요.' };

    const selection = ctx.selection;
    const key = `${selection.fingerprint}:${settings.provider}`;
    const startFrameKey = ctx.scene.frameKey;
    let pending = inFlight.get(key);
    if (!pending) {
      pending = (async () => {
        const { result } = await requestPeek(settings, selection.input);
        return inRoom(ctx.roomId, async () => {
          if (!await refreshFrame(ctx, settings.provider) || ctx.scene.frameKey !== startFrameKey) return stale;
          const latestState = await loadRoomState(ctx.roomId);
          const latestProbes = await loadProbes(ctx.roomId);
          const latestView = await currentView(ctx, latestState, latestProbes);
          if (ctx.selection?.fingerprint !== selection.fingerprint || ctx.streaming) return stale;
          if (latestView.currentEditionId && !msg.force) return { ok: true, reused: true, roomState: latestView };
          const updated = applyNewPeek(latestState, selection, result);
          if (await currentRoute(ctx.tabId) !== ctx) return stale;
          await saveRoomState(updated);
          const roomState = await currentView(ctx, updated, latestProbes);
          notify(ctx.tabId, { type: 'ROOM_STATE_UPDATED', ...panelFields(ctx, settings, roomState) });
          return { ok: true, reused: false, roomState };
        });
      })();
      // A fast rejection is still handled while the initial room lock is released.
      void pending.catch(() => {});
      inFlight.set(key, pending);
    }
    return { pending, key };
  });
  if (!start.pending) return start;

  try {
    return await start.pending;
  } catch (error) {
    return { ok: false, error: describePhoneError(error) };
  } finally {
    if (inFlight.get(start.key) === start.pending) inFlight.delete(start.key);
  }
}

async function mutate(ctx, msg, provider) {
  return inRoom(ctx.roomId, async () => {
    if (await currentRoute(ctx.tabId) !== ctx) return stale;
    const bound = await refreshFrame(ctx, provider);
    const state = await loadRoomState(ctx.roomId);
    const probes = await loadProbes(ctx.roomId);
    let nextState = state, nextProbes = probes;
    if (msg.type === 'SET_PREF') {
      if (msg.selectedSpeaker !== undefined && (!bound || !ctx.speakers.some((s) => s.name === msg.selectedSpeaker))) {
        return { ok: false, error: '이 방의 화자를 확인하지 못했습니다.' };
      }
      nextState = {
        ...state,
        selectedSpeaker: msg.selectedSpeaker ?? state.selectedSpeaker,
        eraOverride: msg.eraOverride === 'modern' ? 'modern' : state.eraOverride
      };
      if (probes.active?.tabId === ctx.tabId && nextState.selectedSpeaker !== state.selectedSpeaker) nextProbes = cancelActiveProbe(probes);
    } else {
      if (!bound) return disconnected;
      if (msg.type === 'PREPARE_PROBE') {
        const entry = state.entries[msg.entryId];
        const edition = state.history.find((e) => e.valid && e.entryIds.includes(msg.entryId));
        await currentView(ctx, state, probes);
        const actions = Array.isArray(entry?.actions) ? entry.actions : [];
        const actionIndex = Number.isInteger(msg.actionIndex) && actions[msg.actionIndex]?.line ? msg.actionIndex : 0;
        const probeText = String(actions[actionIndex]?.line || entry?.probeLine || '').trim();
        if (!entry || !probeText || !edition || edition.targetSpeaker !== ctx.targetSpeaker) return { ok: false, error: '이 기록에서 쓸 수 있는 떠보기 문장이 없습니다.' };
        if (ctx.detectedEra === 'non_modern' && state.eraOverride !== 'modern') return stale;
        if (probes.active && (probes.active.tabId !== ctx.tabId || probes.active.status !== 'prepared')) {
          return { ok: false, error: '앞서 떠본 문장의 연결을 마친 뒤 다시 눌러 주세요.' };
        }
        const { frame, snapshot } = bound;
        const latest = await frameFor(ctx);
        if (!latest || bindingId(latest) !== bindingId(frame) || await currentRoute(ctx.tabId) !== ctx) return stale;
        const result = await sendToFrame(ctx, frame, {
          type: 'INJECT_DRAFT', text: probeText, overwriteToken: msg.overwriteToken,
          documentEpoch: snapshot.documentEpoch, observationEpoch: snapshot.observationEpoch, frameUrl: snapshot.frameUrl
        });
        if (!result?.ok) return result || disconnected;
        if (await currentRoute(ctx.tabId) !== ctx || !Number.isSafeInteger(result.headIndex) || !Number.isSafeInteger(result.eventSeq)) return stale;
        nextProbes = markProbePrepared(probes, {
          entryId: entry.entryId, targetSpeaker: edition.targetSpeaker, preparedText: probeText,
          tabId: ctx.tabId, sessionSeq: ctx.sessionSeq, frameKey: ctx.scene.frameKey,
          baselineIndex: result.headIndex, eventSeq: result.eventSeq
        });
        if (result.composerRect) ctx.lastComposerRect = result.composerRect;
      } else {
        const active = probes.active;
        if (!active || active.tabId !== ctx.tabId || active.frameKey !== ctx.scene.frameKey
          || active.sentMessageId !== msg.sentMessageId) return stale;
        nextProbes = msg.type === 'CONFIRM_EDITED_PROBE'
          ? confirmEditedProbe(probes, msg.sentMessageId) : cancelActiveProbe(probes);
      }
    }
    if (await currentRoute(ctx.tabId) !== ctx) return stale;
    if (nextState !== state) await saveRoomState(nextState);
    if (nextProbes !== probes) await saveProbes(ctx.roomId, nextProbes);
    const roomState = await currentView(ctx, nextState, nextProbes);
    notify(ctx.tabId, { type: 'ROOM_STATE_UPDATED', ...panelFields(ctx, provider, roomState) });
    return {
      ok: true, roomState, targetSpeaker: ctx.targetSpeaker, fingerprint: ctx.selection?.fingerprint || '',
      ...(ctx.lastComposerRect ? { composerRect: ctx.lastComposerRect } : {})
    };
  });
}

export async function handleMessage(msg, sender) {
  const tabId = sender.tab?.id;
  if (!Number.isInteger(tabId) || !parseZetaRoom(sender.tab.url || '')) return disconnected;
  const fromPanel = sender.frameId === 0 && Boolean(parseZetaRoom(sender.url || ''));
  if (msg.type === 'OPEN_OPTIONS' && fromPanel) {
    await chrome.runtime.openOptionsPage();
    return { ok: true };
  }
  if (!await storageTrusted) return { ok: false, error: '안전한 확장 저장소를 열지 못했습니다.' };
  const settings = await loadSettings();
  if (!PROVIDERS.includes(settings.provider)) settings.provider = 'proxy';
  if (msg.type === 'GET_PANEL_SETTINGS' && fromPanel) {
    return { ok: true, ...panelSettingsMeta(settings) };
  }
  if (msg.type === 'SAVE_PANEL_SETTINGS' && fromPanel) {
    const nextProvider = PROVIDERS.includes(msg.provider) ? msg.provider : settings.provider;
    const nextMode = msg.refreshMode === 'instant' ? 'instant' : (msg.refreshMode === 'natural' ? 'natural' : settings.refreshMode);
    if (nextProvider !== 'proxy' && !settings.keys?.[nextProvider]) {
      return { ok: false, needKey: true, ...panelSettingsMeta(settings) };
    }
    await saveSettings({ provider: nextProvider, refreshMode: nextMode });
    const updated = await loadSettings();
    const ctxNow = await currentRoute(tabId);
    if (ctxNow.roomId) await routePanel(ctxNow, updated.provider);
    return { ok: true, ...panelSettingsMeta(updated) };
  }
  const ctx = await currentRoute(tabId);
  if (msg.type === 'PANEL_INIT' && fromPanel) return routePanel(ctx, settings.provider);
  if (!ctx.roomId) return stale;
  if (msg.type === 'OPEN_PEEK_PANEL' && !fromPanel) {
    const frame = await frameFor(ctx);
    if (!frame || frame.frameId !== sender.frameId || frame.documentId !== sender.documentId) return stale;
    notify(tabId, { type: 'OPEN_PEEK_PANEL' });
    return { ok: true };
  }

  if (msg.type === 'FRAME_SYNC' && !fromPanel) {
    return inRoom(ctx.roomId, async () => {
      const frame = await frameFor(ctx);
      if (!frame || frame.frameId !== sender.frameId || frame.documentId !== sender.documentId || frame.url !== sender.url) return stale;
      const cold = !ctx.scene;
      await acceptSnapshot(ctx, frame, msg, settings.provider);
      if (cold && ctx.scene && contexts.get(tabId) === ctx) {
        const state = await loadRoomState(ctx.roomId);
        const probes = await loadProbes(ctx.roomId);
        const roomState = await currentView(ctx, state, probes);
        notify(tabId, { type: 'ROUTE_STATE', ...panelFields(ctx, settings.provider, roomState) });
      }
      return { ok: true };
    });
  }

  if (!fromPanel || msg.roomId !== ctx.roomId || msg.sessionSeq !== ctx.sessionSeq
    || parseZetaRoom(sender.tab.url || '')?.path !== ctx.path) return stale;
  if (msg.type === 'REQUEST_PEEK') return generate(ctx, msg, settings);
  if (['PREPARE_PROBE', 'SET_PREF', 'CONFIRM_EDITED_PROBE', 'CANCEL_PROBE'].includes(msg.type)) return mutate(ctx, msg, settings.provider);
  return { ok: false };
}

if (typeof chrome !== 'undefined') {
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    handleMessage(msg || {}, sender).then(reply, () => reply({ ok: false, error: '대화 상태를 확인하지 못했습니다.' }));
    return true;
  });
  chrome.webNavigation.onHistoryStateUpdated.addListener((info) => {
    if (info.frameId !== 0 || !parseZetaRoom(info.url)) return;
    void (async () => {
      const ctx = await currentRoute(info.tabId);
      const { provider } = await loadSettings();
      await routePanel(ctx, PROVIDERS.includes(provider) ? provider : 'proxy');
    })().catch(() => {});
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.settings_v1) return;
    const newProvider = changes.settings_v1.newValue?.provider;
    for (const ctx of contexts.values()) {
      if (ctx.roomId) void routePanel(ctx, PROVIDERS.includes(newProvider) ? newProvider : 'proxy').catch(() => {});
    }
  });
  chrome.tabs.onRemoved.addListener((tabId) => {
    const previous = contexts.get(tabId);
    if (previous) cancelOldRoute(previous, tabId);
    contexts.delete(tabId);
    void chrome.storage.session.remove(routeKey(tabId)).catch(() => {});
  });
}
