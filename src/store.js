import { MAX_EXCERPTS, MAX_EXCERPT_CHARS, MAX_TITLES, MAX_TITLE_CHARS, PHONE_APPS, PHONE_VERSION, minorCue } from './phone-contract.js';

const PHONE_KEY = 'phone_p0:';
const SCENE_KEY = 'scene_p0:';
const PROBE_KEY = 'probe_p0:';
const SETTINGS_KEY = 'settings_v1';
const SCENE_TURNS = 8;
const EDITION_LIMIT = 12;
const PROBE_LIMIT = 6;
export const REFRESH_MIN_TURNS = 3;

export const createEmptyRoomState = (roomId) => ({
  roomId, eraOverride: null, selectedSpeaker: null, history: [], entries: {}
});
export const emptyProbes = () => ({ active: null, completed: [] });

const encoder = new TextEncoder();
export async function digest(value) {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function excerpt(message) {
  const dialogue = message?.dialogue?.trim();
  const narration = message?.narration?.trim();
  if (dialogue && narration && dialogue !== narration) {
    if (dialogue.length >= MAX_EXCERPT_CHARS - 8) return dialogue.slice(0, MAX_EXCERPT_CHARS).trim();
    const room = MAX_EXCERPT_CHARS - dialogue.length - 3;
    return `${dialogue} *${narration.slice(0, room).trim()}*`.trim();
  }
  return (dialogue || narration || message?.text?.trim() || '').slice(0, MAX_EXCERPT_CHARS).trim();
}

function validMessage(message) {
  return message && typeof message.id === 'string' && message.id.length > 0
    && Number.isSafeInteger(message.index) && message.index >= 0
    && ['bot', 'user', 'narrator'].includes(message.role)
    && typeof message.speaker === 'string' && typeof message.text === 'string';
}
const messageKey = (m) => [m.index, m.id, m.role, m.speaker];
const contentKey = (m) => m.contentDigest || JSON.stringify([m.text, m.dialogue || '', m.narration || '']);
const chronology = (a, b) => a.index - b.index;

// 스크롤로 화면 밖으로 나간 것은 삭제가 아니다. 같은 인덱스의 다른 ID만 분기 교체다.
export function reconcileScene(previous, snapshot) {
  const incoming = (snapshot.messages || []).filter(validMessage).sort(chronology).slice(-SCENE_TURNS);
  const visible = (snapshot.visible || []).filter(validMessage);
  const opening = validMessage(snapshot.opening) ? snapshot.opening : null;
  const observed = [...incoming, ...(opening ? [opening] : []), ...visible];
  const ids = new Map();
  const slots = new Map();
  let ambiguous = false;
  for (const m of observed) {
    if ((ids.has(m.id) && ids.get(m.id).index !== m.index) || (slots.has(m.index) && slots.get(m.index).id !== m.id)) {
      ambiguous = true;
    }
    ids.set(m.id, m);
    slots.set(m.index, m);
  }
  const sameEpoch = previous && previous.documentEpoch === snapshot.documentEpoch
    && previous.observationEpoch === snapshot.observationEpoch;
  const oldRows = [...(previous?.messages || []), ...(previous?.opening ? [previous.opening] : [])];
  const overlaps = oldRows.some((m) => ids.get(m.id)?.index === m.index && ids.get(m.id)?.role === m.role);
  let pivot = Infinity;
  for (const m of oldRows) {
    if ((slots.has(m.index) && slots.get(m.index).id !== m.id) || (ids.has(m.id) && ids.get(m.id).index !== m.index)) {
      pivot = Math.min(pivot, m.index, ids.get(m.id)?.index ?? Infinity);
    }
  }
  // A smaller visible window after reload is not sufficient to prove we are at the old head.
  const canMerge = !ambiguous && (sameEpoch || (overlaps && pivot === Infinity
    && Number.isSafeInteger(snapshot.headIndex) && snapshot.headIndex >= (previous?.headIndex ?? -1)));
  const rows = new Map();
  if (canMerge) for (const m of previous.messages) if (m.index < pivot) rows.set(m.index, ids.get(m.id) || m);
  for (const m of incoming) if (!ambiguous) rows.set(m.index, m);
  const keptOpening = !ambiguous && (opening || (canMerge && previous.opening?.index < pivot && (ids.get(previous.opening.id) || previous.opening))) || null;
  const messages = [...rows.values()].sort(chronology).slice(-SCENE_TURNS);
  return {
    documentEpoch: snapshot.documentEpoch,
    observationEpoch: snapshot.observationEpoch,
    messages,
    opening: keptOpening,
    headIndex: Number.isSafeInteger(snapshot.headIndex) ? snapshot.headIndex : messages.at(-1)?.index ?? null,
    changedBranch: ambiguous || pivot !== Infinity || Boolean(previous && !canMerge),
    observed: ambiguous ? [] : [...ids.values()]
  };
}

export function recentTitles(state, targetSpeaker) {
  const titles = [];
  const seen = new Set();
  for (const edition of state.history) {
    if (edition.targetSpeaker !== targetSpeaker || !edition.valid) continue;
    for (const entryId of edition.entryIds) {
      const rawTitle = state.entries[entryId]?.title;
      const title = typeof rawTitle === 'string' ? rawTitle.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_CHARS) : '';
      if (!title || seen.has(title)) continue;
      titles.push(title);
      seen.add(title);
      if (titles.length === MAX_TITLES) return titles;
    }
  }
  return titles;
}

export function continuityFor(state, targetSpeaker) {
  const validEditions = (state?.history || []).filter((e) => e.targetSpeaker === targetSpeaker && e.valid);
  const latest = validEditions[0];
  const contacts = [];
  const seen = new Set();
  for (const ed of validEditions) {
    for (const id of ed.entryIds) {
      const entry = state.entries[id];
      if (entry?.tab === 'draft' && entry.contact && !seen.has(entry.contact)) {
        contacts.push(entry.contact);
        seen.add(entry.contact);
        if (contacts.length === 4) break;
      }
    }
    if (contacts.length === 4) break;
  }
  return {
    prevStance: latest?.stance || undefined,
    prevMotto: latest?.motto || undefined,
    knownContacts: contacts.length ? contacts : undefined,
    entries: state?.entries || {}
  };
}

export async function selectScene(roomId, scene, targetSpeaker, titles, completed = [], plotTitle = '', continuity = {}) {
  if (!targetSpeaker || (!scene?.messages?.length && !scene?.opening)) return null;
  const observed = [scene.opening, ...scene.messages].filter(Boolean);
  const latestTarget = observed.findLast((m) => m.role === 'bot' && m.speaker === targetSpeaker && excerpt(m));
  if (!latestTarget) return null;
  const selected = new Map();
  function add(m) {
    const text = excerpt(m);
    if (m && text && selected.size < MAX_EXCERPTS && !selected.has(m.id)
      && (m.role !== 'bot' || m.speaker) && m.speaker.length <= 48) selected.set(m.id, { m, text });
  }
  add(latestTarget);
  add(scene.opening);
  const head = Number.isSafeInteger(scene.headIndex) ? scene.headIndex : observed.at(-1)?.index ?? 0;
  const pair = completed.find((p) => {
    if (p.targetSpeaker !== targetSpeaker) return false;
    if (Number.isSafeInteger(p.replySource?.index) && head - p.replySource.index > SCENE_TURNS) return false;
    return [p.sentSource, p.replySource].every((source) => {
      if (!source) return false;
      const current = observed.find((m) => m.id === source.id);
      if (current) return current.speaker === source.speaker && contentKey(current) === contentKey(source);
      return scene.frameKey && p.frameKey === scene.frameKey && !observed.some((m) => m.index === source.index);
    });
  });
  if (pair) {
    add(observed.find((m) => m.id === pair.sentMessageId) || pair.sentSource);
    add(observed.find((m) => m.id === pair.replyMessageId) || pair.replySource);
  }
  for (const m of (scene.messages || []).toReversed()) add(m);
  const selectedRows = [...selected.values()];
  // If dialogue-first clipping leaves out an observed age cue, reserve one slot for just the cue.
  // Never send the title or otherwise-unused narration in full; this slot cannot serve as story evidence.
  const selectedCue = minorCue(targetSpeaker) || selectedRows.some(({ m, text }) => minorCue(m.speaker) || minorCue(text));
  const safetyCue = selectedCue ? '' : minorCue(plotTitle) || observed
    .flatMap((m) => [m.speaker, m.text, m.dialogue, m.narration]).map(minorCue).find(Boolean);
  if (safetyCue && selectedRows.length === MAX_EXCERPTS) selectedRows.pop();
  selectedRows.sort((a, b) => chronology(a.m, b.m));
  const sceneExcerpts = selectedRows.map(({ m, text }, i) => ({ id: `e${i + 1}`, role: m.role, speaker: m.speaker, text }));
  if (safetyCue) sceneExcerpts.push({ id: `e${sceneExcerpts.length + 1}`, role: 'narrator', speaker: '', text: safetyCue });
  const sources = await Promise.all(selectedRows.map(async ({ m }) => ({
    id: m.id, index: m.index, hash: await digest([m.role, m.speaker, contentKey(m)])
  })));
  const branch = await digest(observed.map(messageKey));
  const sceneDigest = await digest([sources, safetyCue || null]);
  const fingerprint = await digest([roomId, branch, targetSpeaker, PHONE_VERSION, sceneDigest]);
  const input = { v: PHONE_VERSION, speaker: targetSpeaker, sceneExcerpts, recentTitles: titles };
  if (continuity.prevStance) input.prevStance = continuity.prevStance;
  if (continuity.knownContacts?.length) input.knownContacts = continuity.knownContacts;
  if (pair) {
    const sentIdx = selectedRows.findIndex(({ m }) => m.id === pair.sentMessageId);
    const replyIdx = selectedRows.findIndex(({ m }) => m.id === pair.replyMessageId);
    const origEntry = continuity.entries?.[pair.entryId];
    if (sentIdx >= 0 && replyIdx >= 0 && origEntry?.tab && origEntry?.title) {
      input.lastProbe = {
        app: origEntry.tab, title: origEntry.title.slice(0, 52),
        sentId: `e${sentIdx + 1}`, replyId: `e${replyIdx + 1}`
      };
    }
  }
  return { branch, sceneDigest, fingerprint, headIndex: head, sources, input };
}

export async function invalidateEditions(state, observed, branchChanged) {
  if (!state.history.some((e) => e.valid) || !observed.length) return state;
  const watched = new Set(state.history.flatMap((e) => e.sources.map((m) => m.id)));
  const byId = new Map();
  const slots = new Map();
  for (const m of observed) {
    slots.set(m.index, m.id);
    if (watched.has(m.id)) byId.set(m.id, await digest([m.role, m.speaker, contentKey(m)]));
  }
  let changed = false;
  const history = state.history.map((e) => {
    if (!e.valid || !e.sources.some((m) =>
      (byId.has(m.id) && byId.get(m.id) !== m.hash)
      || (branchChanged && slots.has(m.index) && slots.get(m.index) !== m.id))) return e;
    changed = true;
    return { ...e, valid: false };
  });
  return changed ? { ...state, history } : state;
}

export function applyNewPeek(state, selection, result) {
  const entries = {};
  const entryIds = [];
  for (const tab of PHONE_APPS) {
    result[tab].forEach((item, i) => {
      const entryId = crypto.randomUUID();
      const { evidence, ...detail } = item;
      entries[entryId] = { entryId, tab, primary: i === 0, evidence, ...detail };
      entryIds.push(entryId);
    });
  }
  const edition = {
    peekId: crypto.randomUUID(), createdAt: Date.now(), valid: true, entryIds,
    contractVersion: PHONE_VERSION, targetSpeaker: selection.input.speaker, axis: result.axis,
    stance: result.stance || '경계', wallpaper: result.wallpaper || 'obsidian',
    motto: result.motto || '', phoneTime: result.phoneTime || '',
    passcode: result.passcode || '', passcodeHint: result.passcodeHint || '',
    normalHistory: Array.isArray(result.normalHistory) ? result.normalHistory : [],
    headIndex: Number.isSafeInteger(selection.headIndex) ? selection.headIndex : Math.max(0, ...selection.sources.map((s) => Number.isSafeInteger(s.index) ? s.index : 0)),
    fingerprint: selection.fingerprint, branch: selection.branch, sceneDigest: selection.sceneDigest, sources: selection.sources
  };
  const history = [edition, ...state.history].slice(0, EDITION_LIMIT);
  const retain = new Set(history.flatMap((item) => item.entryIds));
  return { ...state, history, entries: Object.fromEntries(Object.entries({ ...state.entries, ...entries }).filter(([id]) => retain.has(id))) };
}

export function roomView(state, probes, fingerprint, targetSpeaker, currentHeadIndex = null, refreshMode = 'natural') {
  const completedProbes = probes.completed.map(({ sentSource, replySource, frameKey, ...p }) => p);
  const activeProbe = probes.active ? { status: probes.active.status, entryId: probes.active.entryId, sentMessageId: probes.active.sentMessageId } : null;
  const history = state.history.map((edition) => ({
    peekId: edition.peekId, fingerprint: edition.fingerprint, targetSpeaker: edition.targetSpeaker,
    createdAt: edition.createdAt, valid: edition.valid,
    stance: edition.stance || '경계',
    headIndex: Number.isSafeInteger(edition.headIndex) ? edition.headIndex : Math.max(0, ...(edition.sources || []).map((s) => Number.isSafeInteger(s.index) ? s.index : 0)),
    wallpaper: edition.wallpaper || 'obsidian',
    motto: edition.motto || '', phoneTime: edition.phoneTime || '',
    passcode: edition.passcode || '', passcodeHint: edition.passcodeHint || '',
    normalHistory: Array.isArray(edition.normalHistory) ? edition.normalHistory : [],
    items: edition.entryIds.map((id) => {
      const reply = completedProbes.find((p) => p.entryId === id);
      const status = activeProbe?.entryId === id ? activeProbe.status : reply ? 'captured' : 'idle';
      return { ...state.entries[id], probeState: status, replyText: reply?.replyText, replySpeaker: reply?.targetSpeaker };
    })
  }));
  const latestOwner = history.find((e) => e.valid && e.targetSpeaker === targetSpeaker)
    || history.find((e) => e.targetSpeaker === targetSpeaker) || null;
  const latestRaw = state.history.find((e) => e.peekId === latestOwner?.peekId) || null;
  const hasProbeReply = Boolean(latestOwner && probes.completed.some((p) =>
    p.targetSpeaker === targetSpeaker && (latestRaw?.entryIds?.includes(p.entryId) || (p.completedAt || 0) >= (latestOwner.createdAt || 0))
  ));
  const turnsReady = Number.isSafeInteger(currentHeadIndex) && latestOwner
    ? (refreshMode === 'instant' ? true : (currentHeadIndex - latestOwner.headIndex) >= REFRESH_MIN_TURNS * 2)
    : true;
  const canRefresh = Boolean(latestOwner && fingerprint && latestOwner.fingerprint !== fingerprint && (hasProbeReply || turnsReady));
  return {
    history, eraOverride: state.eraOverride, selectedSpeaker: state.selectedSpeaker, activeProbe, completedProbes,
    stance: latestOwner?.stance || '경계',
    wallpaper: latestOwner?.wallpaper || '',
    motto: latestOwner?.motto || '',
    phoneTime: latestOwner?.phoneTime || '',
    passcode: latestOwner?.passcode || '',
    passcodeHint: latestOwner?.passcodeHint || '',
    canRefresh,
    currentEditionId: history.find((e) => fingerprint && e.valid && e.targetSpeaker === targetSpeaker && e.fingerprint === fingerprint)?.peekId || null
  };
}

export function markProbePrepared(probes, binding) {
  return { ...probes, active: { ...binding, status: 'prepared', candidate: null } };
}
export function cancelActiveProbe(probes) {
  return probes.active ? { ...probes, active: null } : probes;
}

function finish(probes, p, reply) {
  const record = {
    id: `${p.frameKey}:${p.sentMessageId}:${reply.id}`,
    entryId: p.entryId, targetSpeaker: p.targetSpeaker, sentMessageId: p.sentMessageId,
    replyMessageId: reply.id, sentText: p.sentSource.text, replyText: reply.text, frameKey: p.frameKey, replySeq: reply.seq,
    sentSource: p.sentSource, replySource: reply.source
  };
  return { active: null, completed: [record, ...probes.completed.filter((x) => x.id !== record.id)].slice(0, PROBE_LIMIT) };
}

export function applyProbeEvent(probes, event, frameKey, observed = []) {
  const seq = event.seq;
  if (event.kind === 'invalidate' && ['edited', 'regenerate'].includes(event.reason) && event.id) {
    const completed = probes.completed.filter((p) => p.frameKey !== frameKey || !(seq > p.replySeq)
      || (p.replyMessageId !== event.id && p.sentMessageId !== event.id));
    if (completed.length !== probes.completed.length) probes = { ...probes, completed };
  }
  const p = probes.active;
  if (!p || p.frameKey !== frameKey || !Number.isSafeInteger(seq) || seq <= p.eventSeq) return probes;
  const advance = () => ({ ...probes, active: { ...p, eventSeq: seq } });
  if (event.kind === 'invalidate') {
    if (event.reason === 'edited' && event.id && event.id !== p.sentMessageId && event.id !== p.candidate?.id
      && (!event.roundId || event.roundId !== p.roundId)) return advance();
    return cancelActiveProbe(probes);
  }
  if (event.kind === 'sent') {
    if (!event.id || event.id.startsWith('pending-') || !(event.index > p.baselineIndex) || !event.text?.trim()) return advance();
    if (p.status !== 'prepared') return event.id === p.sentMessageId ? advance() : cancelActiveProbe(probes);
    const source = observed.find((m) => m.id === event.id && m.index === event.index && m.role === 'user');
    const sentSource = source || {
      id: event.id, index: event.index, role: 'user', speaker: '유저', text: event.text, contentDigest: event.contentDigest
    };
    return { ...probes, active: {
      ...p, status: event.text.trim() === p.preparedText ? 'awaiting_reply' : 'confirm_edit',
      eventSeq: seq, sentMessageId: event.id, sentSource, roundId: null
    } };
  }
  if (!p.sentMessageId || event.sentId !== p.sentMessageId || !(event.index > p.sentSource.index)) return advance();
  if (event.kind === 'round') {
    if (!event.roundId || p.roundId && p.roundId !== event.roundId) return cancelActiveProbe(probes);
    return { ...probes, active: { ...p, eventSeq: seq, roundId: event.roundId, roundIndex: event.index } };
  }
  if (event.kind !== 'reply') return advance();
  if (!p.roundId || p.roundId !== event.roundId || p.roundIndex !== event.index
    || event.speaker !== p.targetSpeaker || !event.id || !event.text?.trim()) return cancelActiveProbe(probes);
  const source = observed.find((m) => m.id === event.id && m.index === event.index && m.role === 'bot' && m.speaker === event.speaker)
    || { id: event.id, index: event.index, role: 'bot', speaker: event.speaker, text: event.text, contentDigest: event.contentDigest };
  const reply = { id: event.id, text: event.text, source, seq };
  if (p.status === 'awaiting_reply') return finish(probes, p, reply);
  if (p.candidate && p.candidate.id !== reply.id) return cancelActiveProbe(probes);
  return { ...probes, active: { ...p, eventSeq: seq, candidate: reply } };
}

export function confirmEditedProbe(probes, sentMessageId) {
  const p = probes.active;
  if (p?.status !== 'confirm_edit' || p.sentMessageId !== sentMessageId) return probes;
  return p.candidate ? finish(probes, p, p.candidate) : { ...probes, active: { ...p, status: 'awaiting_reply' } };
}

async function get(storage, key) { return (await storage.get(key))[key]; }
const put = (storage, key, value) => storage.set({ [key]: value });
export const loadRoomState = async (id) => await get(chrome.storage.local, PHONE_KEY + id) || createEmptyRoomState(id);
export const saveRoomState = (state) => put(chrome.storage.local, PHONE_KEY + state.roomId, state);
export const loadScene = (id) => get(chrome.storage.session, SCENE_KEY + id);
export const saveScene = (id, scene) => put(chrome.storage.session, SCENE_KEY + id, scene);
export const loadProbes = async (id) => await get(chrome.storage.local, PROBE_KEY + id) || emptyProbes();
export const saveProbes = (id, probes) => put(chrome.storage.local, PROBE_KEY + id, probes);
export const loadSettings = async () => {
  const saved = await get(chrome.storage.local, SETTINGS_KEY) || {};
  const provider = saved.provider || 'proxy';
  const keys = {
    gemini: String(saved.keys?.gemini ?? (provider === 'gemini' ? saved.apiKey || '' : '')).trim(),
    openai: String(saved.keys?.openai ?? (provider === 'openai' ? saved.apiKey || '' : '')).trim()
  };
  const apiKey = provider === 'gemini' ? keys.gemini : (provider === 'openai' ? keys.openai : String(saved.apiKey || '').trim());
  return {
    provider,
    apiKey,
    keys,
    refreshMode: saved.refreshMode === 'instant' ? 'instant' : 'natural'
  };
};
export const saveSettings = async ({ provider, apiKey, keys, refreshMode }) => {
  const cur = await loadSettings();
  const nextProvider = provider || cur.provider || 'proxy';
  const nextKeys = {
    gemini: keys?.gemini !== undefined ? String(keys.gemini).trim() : cur.keys.gemini,
    openai: keys?.openai !== undefined ? String(keys.openai).trim() : cur.keys.openai
  };
  if (apiKey !== undefined) {
    const clean = String(apiKey).trim();
    if (nextProvider === 'gemini') nextKeys.gemini = clean;
    else if (nextProvider === 'openai') nextKeys.openai = clean;
  }
  const activeKey = nextProvider === 'gemini' ? nextKeys.gemini : (nextProvider === 'openai' ? nextKeys.openai : '');
  return put(chrome.storage.local, SETTINGS_KEY, {
    provider: nextProvider,
    apiKey: activeKey,
    keys: nextKeys,
    refreshMode: (refreshMode || cur.refreshMode) === 'instant' ? 'instant' : 'natural'
  });
};
