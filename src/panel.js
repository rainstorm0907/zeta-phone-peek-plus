/**
 * Classic Content Script — zeta-ai.io 부모 페이지 전용
 * zeta 휴대폰 몰래 보기+ (iOS 26 다크 · 모바일 제타 폰 화면 기준)
 *  - 잠금 화면 -> 3x3 지문 패턴 / 날짜 암호 -> 홈(공식 앱 8 / 확장 앱 4) -> 4개 앱(ZPT · 시크릿 탭 · 메시지+ · 메모+)
 *  - 폰 안쪽은 실제 iOS 다크 앱(ChatGPT / Chrome 시크릿 탭 스위처 / Apple 메모 / 메시지) 문법 그대로 유지
 *  - 폰 안쪽 왼쪽 사이드버튼은 제타 입력창에 채우기만 하며 자동 전송은 하지 않음
 */
(() => {
  if (window.__ZETA_DESK_PEEK_PANEL__) return;
  window.__ZETA_DESK_PEEK_PANEL__ = true;

  const {
    PATTERN_PRESETS,
    P,
    APPS,
    G,
    SVG_DEFS,
    getTodayParts,
    josa,
    esc,
    relTime,
    linesD
  } = globalThis.__ZDP_ICONS__;

  const PROVIDER_LABEL = {
    proxy: '체험 서버(Cloudflare Worker)를 거쳐 Google Gemini',
    gemini: 'Google Gemini API (설정한 내 키로 직접)',
    openai: 'OpenAI API (설정한 내 키로 직접)'
  };
  const PROBE_DONE = {
    confirm_edit: '보낸 말 확인 중',
    awaiting_reply: '보냈어요 · 답장 기다리는 중',
    replied: '반응이 기록됐어요'
  };

  const ui = {
    supported: false,
    roomId: null,
    sessionSeq: 0,
    plotTitle: '',
    speakers: [],
    messageCount: 0,
    hasOpening: false,
    detectedEra: 'modern',
    fingerprint: '',
    targetSpeaker: '',
    provider: '',
    refreshMode: 'natural',
    savedProviders: { gemini: false, openai: false },
    sheet: null, // null | 'demo' | 'settings'
    sheetProvider: '',
    roomState: null,
    stage: 'lock', // 'lock' | 'pattern' | 'home' | 'app'
    activeApp: 'zpt',
    pendingApp: null,
    sel: {}, // 앱별 대표(선택) entryId
    detail: { secret: false, draft: false, memo: false },
    secretView: 'tabs', // 'tabs' | 'history' | 'detail'
    secretFrom: 'tabs',
    historyQuery: '',
    zptDrawerOpen: false,
    snap: null, // { entryId, app, fresh }
    conflict: null, // { entryId, overwriteToken }
    snapError: '',
    probeBusy: false,
    replyReady: null, // { speaker, app, entryId }
    patternFails: 0,
    pinInput: '',
    pinFail: false,
    pinUsePattern: false,
    loading: false,
    silentLoading: false,
    error: '',
    collapsed: false,
    overlayMode: false
  };

  const seenReplies = new Map(); // roomId -> Set(답장 키)
  const seenApps = new Map(); // roomId:speaker:editionId -> Set(appId)
  const capturedEntries = new Map(); // roomId -> Set(entryId)
  const restoredTabs = new Map(); // roomId -> Set(복원된 닫힌 시크릿 탭 entryId)
  const unlockedMemos = new Map(); // roomId -> Set(잠금 해제된 메모 entryId)
  let scrollMem = {};
  let lastViewKey = '';
  let enterCls = '';
  let peekReq = 0;
  let silentReq = 0;
  let snapGen = 0;
  let miniToastTimer = null;
  let trayNudgeTimer = null;

  let hostEl = null;
  let shadow = null;
  let mountEl = null;

  function ensureHost() {
    if (hostEl) return;
    hostEl = document.createElement('div');
    hostEl.id = 'zeta-desk-peek-root';
    hostEl.style.cssText = 'position:fixed;z-index:65;pointer-events:none;';
    shadow = hostEl.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `<style>${STYLES}</style>${SVG_DEFS}<div id="mount" class="mount"></div>`;
    mountEl = shadow.getElementById('mount');
    mountEl.addEventListener('click', onMountClick);
    mountEl.addEventListener('input', (e) => {
      const el = e.target;
      if (el?.dataset?.action !== 'history-filter') return;
      ui.historyQuery = el.value || '';
      const card = mountEl.querySelector('.zt-card');
      if (card) card.innerHTML = renderHistoryRows(normalHistoryList());
    });
    document.documentElement.appendChild(hostEl);
  }

  function onMountClick(e) {
    const stock = e.target.closest?.('.app-ic.stock');
    if (stock && mountEl.contains(stock)) {
      e.stopPropagation();
      pulseShake(stock);
      nudgeTray();
      showMiniToast('잠겨 있어요', { sub: '아래 + 앱에서 보기' });
      return;
    }
    const fakeSend = e.target.closest?.('.dr-fake-send');
    if (fakeSend && mountEl.contains(fakeSend)) {
      e.stopPropagation();
      pulseShake(fakeSend);
      showMiniToast('보내면 바로 들킬 것 같다…', { tone: 'red' });
      return;
    }
    const kbd = e.target.closest?.('.ios-kbd');
    if (kbd && mountEl.contains(kbd)) {
      e.stopPropagation();
      showMiniToast('건드리면 들킬 것 같다…', { tone: 'red' });
      return;
    }
    const el = e.target.closest?.('[data-action],[data-stop]');
    if (!el || !mountEl.contains(el)) return;
    e.stopPropagation();
    if (!el.dataset.action || el.dataset.action === 'history-filter' || el.disabled) return;
    handleAction(el.dataset.action, el.dataset, el);
  }

  function pulseShake(el) {
    if (!el) return;
    el.classList.remove('mini-shake');
    void el.offsetWidth;
    el.classList.add('mini-shake');
    setTimeout(() => el.classList.remove('mini-shake'), 300);
  }

  function nudgeTray() {
    const tray = shadow?.querySelector('.tray');
    if (!tray) return;
    clearTimeout(trayNudgeTimer);
    tray.classList.remove('nudge');
    void tray.offsetWidth;
    tray.classList.add('nudge');
    trayNudgeTimer = setTimeout(() => tray.classList.remove('nudge'), 1200);
  }

  function showMiniToast(text, opts = {}) {
    const screen = shadow?.querySelector('.screen');
    if (!screen || !text) return;
    clearTimeout(miniToastTimer);
    screen.querySelector('.mini-toast')?.remove();
    const tone = opts.tone || 'default';
    const icCls = tone === 'red' ? 'mt-ic red' : (tone === 'vio' ? 'mt-ic vio' : 'mt-ic');
    const lockMini = '<svg width="11" height="13" viewBox="0 0 15 20" fill="none"><rect x="1.2" y="8.5" width="12.6" height="10.3" rx="2.6" fill="currentColor"/><path d="M4 8.5V5.7a3.5 3.5 0 0 1 7 0v2.8" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
    const icSvg = tone === 'vio' ? G.checkS : lockMini;
    const toast = document.createElement('div');
    toast.className = 'mini-toast';
    toast.innerHTML = `<span class="${icCls}" aria-hidden="true">${icSvg}</span><span>${esc(text)}</span>${opts.sub ? `<span class="mt-sub">· ${esc(opts.sub)}</span>` : ''}`;
    screen.appendChild(toast);
    screen.classList.add('hide-sb');
    miniToastTimer = setTimeout(() => {
      toast.remove();
      screen.classList.remove('hide-sb');
    }, 1850);
  }

  function seenAppKey() {
    return `${ui.roomId || ''}:${currentTargetSpeaker()}:${latestOwnerEdition()?.peekId || ''}`;
  }

  function markAppSeen(app) {
    if (!app) return;
    const key = seenAppKey();
    if (!seenApps.has(key)) seenApps.set(key, new Set());
    seenApps.get(key).add(app);
  }

  function isAppSeen(app) {
    return Boolean(seenApps.get(seenAppKey())?.has(app));
  }

  function markEntryCaptured(entryId) {
    if (!ui.roomId || !entryId) return;
    if (!capturedEntries.has(ui.roomId)) capturedEntries.set(ui.roomId, new Set());
    capturedEntries.get(ui.roomId).add(entryId);
  }

  function isEntryCaptured(entryId) {
    return Boolean(ui.roomId && entryId && capturedEntries.get(ui.roomId)?.has(entryId));
  }

  function markTabRestored(entryId) {
    if (!ui.roomId || !entryId) return;
    if (!restoredTabs.has(ui.roomId)) restoredTabs.set(ui.roomId, new Set());
    restoredTabs.get(ui.roomId).add(entryId);
  }

  function isTabRestored(entryId) {
    return Boolean(ui.roomId && entryId && restoredTabs.get(ui.roomId)?.has(entryId));
  }

  function markMemoUnlocked(entryId) {
    if (!ui.roomId || !entryId) return;
    if (!unlockedMemos.has(ui.roomId)) unlockedMemos.set(ui.roomId, new Set());
    unlockedMemos.get(ui.roomId).add(entryId);
  }

  function isMemoUnlocked(entryId) {
    return Boolean(ui.roomId && entryId && unlockedMemos.get(ui.roomId)?.has(entryId));
  }

  function measureSpace() {
    const iframe = document.querySelector('iframe[title="scene"]');
    if (iframe) {
      const rect = iframe.getBoundingClientRect();
      const rightSpace = window.innerWidth - rect.right;
      return { rightSpace, top: Math.max(rect.top, 16), height: Math.min(rect.height, window.innerHeight - 32) };
    }
    return { rightSpace: window.innerWidth - 480, top: 50, height: window.innerHeight - 70 };
  }

  function updateLayoutBox() {
    if (!hostEl) return;
    if (!ui.supported) {
      hostEl.style.display = 'none';
      return;
    }
    hostEl.style.display = 'block';
    const { rightSpace, top, height } = measureSpace();
    const wasOverlay = ui.overlayMode;
    ui.overlayMode = rightSpace < 380;
    if (ui.overlayMode && !wasOverlay) ui.collapsed = true;
    if (!ui.overlayMode && wasOverlay) ui.collapsed = false;

    if (ui.collapsed) {
      hostEl.style.display = 'none';
      return;
    } else if (ui.overlayMode) {
      hostEl.style.top = '0px';
      hostEl.style.left = '0px';
      hostEl.style.bottom = '0px';
      hostEl.style.right = '0px';
      hostEl.style.width = '100vw';
      hostEl.style.height = '100dvh';
    } else {
      hostEl.style.left = 'auto';
      const width = Math.min(380, Math.max(336, Math.floor(rightSpace - 36)));
      const rightGap = Math.max(18, Math.floor((rightSpace - width) / 2));
      const boxHeight = Math.min(854, Math.max(600, Math.round(height - 12)));
      const topPos = Math.round(top + Math.max(0, (height - boxHeight) / 2));
      hostEl.style.top = `${topPos}px`;
      hostEl.style.bottom = 'auto';
      hostEl.style.right = `${rightGap}px`;
      hostEl.style.width = `${width}px`;
      hostEl.style.height = `${boxHeight}px`;
    }
  }

  // --- 경로(방 · 세션) ---
  const route = () => ({ roomId: ui.roomId, sessionSeq: ui.sessionSeq });
  const sameRoute = (r) => r.roomId === ui.roomId && r.sessionSeq === ui.sessionSeq;

  function send(msg) {
    return chrome.runtime.sendMessage(msg).catch((err) => ({ ok: false, error: err?.message || '확장 프로그램과 연결하지 못했어요.' }));
  }

  // --- 판(edition)과 항목(entry) ---
  function currentTargetSpeaker() {
    return ui.targetSpeaker || '';
  }

  function ownerEditions() {
    const owner = currentTargetSpeaker();
    return (ui.roomState?.history || []).filter((h) => !h.targetSpeaker || h.targetSpeaker === owner);
  }

  function latestOwnerEdition() {
    const eds = ownerEditions();
    return eds.find((h) => h.peekId === ui.roomState?.currentEditionId) || eds[0] || null;
  }

  const appOf = (tab) => tab;

  function entriesFor(app) {
    const out = [];
    const seen = new Set();
    const currentId = ui.roomState?.currentEditionId;
    const zptTokens = [];
    const tokenSet = (s) => new Set(
      String(s || '').normalize('NFKC').toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 2)
    );
    const similarZpt = (cand) => {
      const norm = String(cand.title || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
      const q0 = String(cand.turns?.[0]?.text || cand.preview || '').normalize('NFKC').toLowerCase();
      const tok = tokenSet(`${cand.title || ''} ${q0}`);
      for (const prev of zptTokens) {
        if (norm && prev.norm && (norm === prev.norm || (norm.length >= 5 && prev.norm.length >= 5 && (norm.includes(prev.norm) || prev.norm.includes(norm))))) return true;
        if (tok.size && prev.tok.size) {
          let hit = 0;
          for (const w of tok) if (prev.tok.has(w)) hit += 1;
          if (hit / Math.min(tok.size, prev.tok.size) >= 0.58) return true;
        }
      }
      zptTokens.push({ norm, tok });
      return false;
    };
    for (const ed of ownerEditions()) {
      const items = (ed.items || [])
        .filter((it) => it && it.entryId && appOf(it.tab) === app && !seen.has(it.entryId))
        .sort((a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0));
      for (const it of items) {
        if (app === 'zpt' && similarZpt(it)) continue;
        seen.add(it.entryId);
        out.push({ ...it, app, peekId: ed.peekId, createdAt: ed.createdAt, editionValid: ed.valid !== false, current: ed.peekId === currentId });
      }
    }
    return out;
  }

  function normalHistoryList() {
    const secretNorms = entriesFor('secret')
      .map((e) => String(e.title || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase())
      .filter(Boolean);
    const out = [];
    const seen = new Set();
    for (const ed of ownerEditions()) {
      for (const h of (ed.normalHistory || [])) {
        const t = String(h?.title || '').trim();
        const norm = t.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
        if (!norm || seen.has(norm)) continue;
        if (secretNorms.some((sn) => sn === norm || (sn.length >= 4 && norm.includes(sn)) || (norm.length >= 4 && sn.includes(norm)))) continue;
        seen.add(norm);
        out.push({ title: t, domain: String(h.domain || 'zearch.io').trim() || 'zearch.io', when: String(h.when || '어제').trim() });
      }
    }
    return out;
  }

  function findEntry(entryId) {
    if (!entryId) return null;
    for (const app of APPS.map((a) => a.id)) {
      const hit = entriesFor(app).find((e) => e.entryId === entryId);
      if (hit) return hit;
    }
    return null;
  }

  // 목록에서 선택 표시가 붙는 대표 항목 = 상세에서 열린 항목 = 캡처 대상
  function representative(app) {
    const list = entriesFor(app);
    return list.find((e) => e.entryId === ui.sel[app])
      || list.find((e) => e.current && e.primary)
      || list.find((e) => e.primary)
      || list[0]
      || null;
  }

  function probeStatus(entry) {
    if (!entry) return 'idle';
    const ap = ui.roomState?.activeProbe;
    if (ap && ap.entryId === entry.entryId && ap.status) return ap.status;
    if (entry.replyText || (ui.roomState?.completedProbes || []).some((c) => c.entryId === entry.entryId)) return 'replied';
    if (entry.probeState === 'captured') return 'replied';
    return entry.probeState || 'idle';
  }

  function entryActions(entry) {
    if (!entry) return [];
    const list = Array.isArray(entry.actions) ? entry.actions.filter((a) => a && a.label && a.line) : [];
    if (list.length) return list;
    const fallback = String(entry.probeLine || '').trim();
    return fallback ? [{ label: '떠보기', line: fallback }] : [];
  }
  const effectiveProbe = (entry) => {
    if (!entry) return '';
    const list = entryActions(entry);
    return list[0]?.line || String(entry.probeLine || '').trim();
  };
  const canProbe = (entry) => Boolean(entry && entry.editionValid && effectiveProbe(entry) && !PROBE_DONE[probeStatus(entry)]);
  const whenOf = (entry) => (entry?.when ? entry.when : relTime(entry?.createdAt));
  const phoneTimeOf = () => ui.roomState?.phoneTime || getTodayParts().timeLabel;
  function phoneDateParts() {
    const pin = String(ui.roomState?.passcode || '');
    if (/^\d{4}$/.test(pin)) {
      const mm = Number(pin.slice(0, 2));
      const dd = Number(pin.slice(2, 4));
      const maxDays = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= maxDays[mm]) {
        return { month: mm, day: dd, calTop: `${mm}월`, label: `${mm}월 ${dd}일` };
      }
    }
    const today = getTodayParts();
    return { month: today.month, day: today.day, calTop: today.dow, label: today.dateLabel };
  }
  const phoneDateOf = () => phoneDateParts().label;

  function lockTeaserOf() {
    const drafts = entriesFor('draft');
    const primaryDraft = drafts.find((e) => e.current && e.primary) || drafts.find((e) => e.current);
    if (primaryDraft) {
      const who = primaryDraft.title || '메시지';
      const snippet = String(primaryDraft.body || primaryDraft.subtitle || '').replace(/\s+/g, ' ').trim();
      if (snippet) return { app: `메시지 · ${who}`, when: whenOf(primaryDraft) || '방금', body: snippet };
    }
    const memo = entriesFor('memo').find((e) => e.current && !e.locked);
    if (memo) {
      const snippet = String(memo.body || memo.subtitle || memo.title || '').replace(/\s+/g, ' ').trim();
      if (snippet) return { app: `메모 · ${memo.title || '숨긴 메모'}`, when: whenOf(memo) || '방금', body: snippet };
    }
    const sec = entriesFor('secret').find((e) => e.current);
    if (sec) {
      const snippet = String(sec.title || sec.subtitle || '').replace(/\s+/g, ' ').trim();
      if (snippet) return { app: '시크릿 탭', when: whenOf(sec) || '방금', body: snippet };
    }
    return null;
  }

  function cleanPushReply(raw) {
    return String(raw || '').replace(/[*_]+/g, '').replace(/\s+/g, ' ').trim();
  }

  function isNonModernRoom() {
    if (ui.roomState?.eraOverride === 'modern') return false;
    return ui.detectedEra === 'non_modern';
  }

  function hasNewTurns() {
    const ed = latestOwnerEdition();
    if (!ed || !ui.fingerprint || ed.fingerprint === ui.fingerprint) return false;
    return ui.roomState?.canRefresh !== undefined ? Boolean(ui.roomState.canRefresh) : true;
  }

  function getAvatarFor(name) {
    const found = ui.speakers.find((s) => s.name === name);
    return found?.avatar || ui.speakers[0]?.avatar || '';
  }

  function speakerList() {
    if (ui.speakers.length) return ui.speakers;
    return [{ name: ui.plotTitle || '캐릭터', avatar: '' }];
  }

  function patternForRoom() {
    const seed = `${ui.roomId || 'room'}:${currentTargetSpeaker()}`;
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
    }
    return PATTERN_PRESETS[Math.abs(hash) % PATTERN_PRESETS.length];
  }

  // --- 답장 푸시: 모든 판을 통틀어 새로 기록된 반응마다 한 번 ---
  function replyKeys(rs) {
    const keys = [];
    for (const c of rs?.completedProbes || []) keys.push(`c:${c.id || c.entryId}`);
    for (const ed of rs?.history || []) {
      for (const it of ed.items || []) if (it?.replyText && it.entryId) keys.push(`r:${it.entryId}`);
    }
    return keys;
  }

  function absorbRoomState(rs) {
    ui.roomState = rs || null;
    if (!rs || !ui.roomId) return false;
    const keys = replyKeys(rs);
    const seen = seenReplies.get(ui.roomId);
    if (!seen) {
      seenReplies.set(ui.roomId, new Set(keys));
      return false;
    }
    let fresh = null;
    for (const k of keys) {
      if (!seen.has(k)) {
        seen.add(k);
        fresh = fresh || k;
      }
    }
    if (!fresh) return false;
    const done = (rs.completedProbes || []).find((c) => `c:${c.id || c.entryId}` === fresh);
    const entryId = done?.entryId || fresh.slice(2);
    let app = 'zpt';
    for (const ed of rs.history || []) {
      const it = (ed.items || []).find((x) => x?.entryId === entryId);
      if (it) { app = appOf(it.tab); break; }
    }
    ui.replyReady = { speaker: done?.targetSpeaker || currentTargetSpeaker(), app, entryId };
    startSilentPeek();
    return true;
  }

  function applyMeta(msg) {
    if (msg.plotTitle !== undefined) ui.plotTitle = msg.plotTitle || ui.plotTitle;
    if (Array.isArray(msg.speakers)) ui.speakers = msg.speakers;
    if (msg.messageCount !== undefined) ui.messageCount = msg.messageCount || 0;
    if (msg.hasOpening !== undefined) ui.hasOpening = Boolean(msg.hasOpening);
    if (msg.detectedEra) ui.detectedEra = msg.detectedEra;
    if (msg.fingerprint !== undefined) ui.fingerprint = msg.fingerprint || '';
    if (msg.targetSpeaker !== undefined) ui.targetSpeaker = msg.targetSpeaker || '';
    if (msg.provider) ui.provider = msg.provider;
    if (msg.refreshMode) ui.refreshMode = msg.refreshMode === 'instant' ? 'instant' : 'natural';
    if (msg.savedProviders && typeof msg.savedProviders === 'object') {
      ui.savedProviders = {
        gemini: Boolean(msg.savedProviders.gemini),
        openai: Boolean(msg.savedProviders.openai)
      };
    }
  }

  function resetForRoute() {
    peekReq += 1;
    silentReq += 1;
    ui.roomState = null;
    ui.detectedEra = 'modern';
    ui.fingerprint = '';
    ui.stage = 'lock';
    ui.pendingApp = null;
    resetAppNav();
    ui.snap = null;
    snapGen += 1;
    ui.replyReady = null;
    ui.sheet = null;
    ui.sheetProvider = '';
    ui.patternFails = 0;
    ui.pinInput = '';
    ui.pinFail = false;
    ui.pinUsePattern = false;
    ui.loading = false;
    ui.silentLoading = false;
    ui.probeBusy = false;
    ui.error = '';
    scrollMem = {};
    lastViewKey = '';
  }

  function resetAppNav() {
    ui.sel = {};
    ui.detail = { secret: false, draft: false, memo: false };
    ui.secretView = 'tabs';
    ui.secretFrom = 'tabs';
    ui.historyQuery = '';
    ui.zptDrawerOpen = false;
    snapGen += 1;
    ui.conflict = null;
    ui.snapError = '';
  }

  const {
    renderBanners,
    renderBoundarySheet,
    renderLock,
    renderPattern,
    renderHome,
    renderHistoryRows,
    captureTarget,
    renderSideCap,
    renderInSheet,
    renderSnapThumb,
    renderApp
  } = globalThis.__ZDP_CREATE_VIEWS__({
    ui,
    getEnterCls: () => enterCls,
    isAppSeen,
    isEntryCaptured,
    currentTargetSpeaker,
    ownerEditions,
    latestOwnerEdition,
    entriesFor,
    findEntry,
    representative,
    probeStatus,
    entryActions,
    effectiveProbe,
    canProbe,
    whenOf,
    phoneTimeOf,
    phoneDateOf,
    phoneDateParts,
    lockTeaserOf,
    isNonModernRoom,
    hasNewTurns,
    getAvatarFor,
    speakerList,
    patternForRoom,
    captureAccent,
    normalHistoryList,
    isTabRestored,
    isMemoUnlocked
  });

  function viewKey() {
    if (ui.stage !== 'app') return ui.stage;
    const app = ui.activeApp;
    const rep = representative(app);
    if (app === 'zpt') return `app:zpt:${rep?.entryId || ''}`;
    if (app === 'secret') return `app:secret:${ui.secretView}:${ui.secretView === 'detail' ? (rep?.entryId || '') : ''}`;
    return ui.detail[app] ? `app:${app}:d:${rep?.entryId || ''}` : `app:${app}:list`;
  }

  function saveScroll() {
    if (!mountEl || !lastViewKey) return;
    mountEl.querySelectorAll('[data-scroll]').forEach((el) => {
      scrollMem[`${lastViewKey}|${el.dataset.scroll}`] = el.scrollTop;
    });
  }

  function restoreScroll(key) {
    mountEl.querySelectorAll('[data-scroll]').forEach((el) => {
      const v = scrollMem[`${key}|${el.dataset.scroll}`];
      if (typeof v === 'number') el.scrollTop = v;
    });
    if (key === 'app:secret:list' && scrollMem[`${key}|main`] === undefined) {
      mountEl.querySelector('.chr-card.active')?.scrollIntoView({ block: 'nearest' });
    }
  }

  function render() {
    ensureHost();
    updateLayoutBox();
    if (!ui.supported) {
      mountEl.innerHTML = '';
      lastViewKey = '';
      return;
    }
    saveScroll();

    if (ui.collapsed) {
      mountEl.innerHTML = '';
      lastViewKey = 'collapsed';
      return;
    }

    if (isNonModernRoom()) {
      mountEl.innerHTML = renderBoundarySheet();
      lastViewKey = 'boundary';
      return;
    }

    const owner = currentTargetSpeaker();
    const key = viewKey();
    if (key === lastViewKey) {
      enterCls = '';
    } else if (lastViewKey === 'home' && key.startsWith('app:')) {
      enterCls = ' enter-zoom';
    } else if (lastViewKey === 'lock' && key === 'pattern') {
      enterCls = ' enter-sheet';
    } else if ((lastViewKey.endsWith(':list') || lastViewKey.includes(':tabs:') || lastViewKey.includes(':history:'))
      && (key.includes(':d:') || key.includes(':detail:') || key.includes(':history:'))) {
      enterCls = ' enter-slide';
    } else if (lastViewKey.startsWith('app:') && (key === 'home' || key.endsWith(':list') || key.includes(':tabs:'))) {
      enterCls = ' enter-back';
    } else {
      enterCls = ' enter';
    }

    let inner = '';
    if (ui.stage === 'pattern') inner = renderPattern(owner);
    else if (ui.stage === 'home') inner = renderHome(owner);
    else if (ui.stage === 'app') inner = renderApp(owner);
    else inner = renderLock(owner);

    mountEl.innerHTML = `
      <div class="shell">
        <section class="device${ui.overlayMode ? ' mobile-full' : ''}" aria-label="zeta 휴대폰 몰래 보기+">
          <div class="screen">
            ${inner}
            ${renderSideCap()}
            ${ui.stage === 'app' ? renderSnapThumb() : ''}
            ${renderInSheet()}
          </div>
        </section>
      </div>`;
    lastViewKey = key;
    enterCls = '';
    restoreScroll(key);
    if (ui.snap) ui.snap.fresh = false;
    if (ui.stage === 'pattern') bindPatternGrid();
    if (ui.stage === 'lock') bindLockSwipe();
  }

  function bindLockSwipe() {
    const btn = mountEl.querySelector('.lk-mini-phone');
    if (!btn || btn.disabled) return;
    let startY = null;
    const end = (e) => {
      if (startY === null) return;
      const dy = startY - e.clientY;
      startY = null;
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', cancel);
      if (dy >= 24) handleAction('open-pattern', {});
    };
    const cancel = () => {
      startY = null;
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', cancel);
    };
    btn.addEventListener('pointerdown', (e) => {
      startY = e.clientY;
      window.addEventListener('pointerup', end, { once: true });
      window.addEventListener('pointercancel', cancel, { once: true });
    });
    btn.addEventListener('pointerup', end);
  }

  function appOverlaySignature() {
    const ap = ui.roomState?.activeProbe;
    const entry = ui.snap ? findEntry(ui.snap.entryId) : null;
    return JSON.stringify([ap?.entryId, ap?.status, ap?.sentMessageId, entry?.editionValid, entry && probeStatus(entry)]);
  }

  function refreshAppOverlays() {
    const screen = shadow?.querySelector('.screen');
    if (!screen) return;
    screen.querySelector('.side-cap')?.remove();
    screen.insertAdjacentHTML('beforeend', renderSideCap());
    screen.querySelector('.pk-veil')?.remove();
    screen.querySelector('.snap-card')?.remove();
    screen.querySelector('.snap-vignette')?.remove();
    screen.insertAdjacentHTML('beforeend', renderSnapThumb());
    const banners = screen.querySelector('.app-banners');
    if (banners) banners.innerHTML = renderBanners();
  }

  function captureAccent() {
    const st = ui.roomState?.stance || '경계';
    return (st === '적대' || st === '경계') ? '#e5484d' : '#7c67ff';
  }

  function findEvidenceEl(appId) {
    if (!shadow) return null;
    if (appId === 'draft') return shadow.querySelector('.dr-pill') || shadow.querySelector('.dr-thread');
    if (appId === 'zpt') return [...shadow.querySelectorAll('.zpt-u')].at(-1) || shadow.querySelector('.zpt-thread');
    if (appId === 'secret') return shadow.querySelector('.zr-searchbar') || shadow.querySelector('.chr-card') || shadow.querySelector('.zr-ai');
    return shadow.querySelector('.mm-body') || shadow.querySelector('.mm-t');
  }

  function startHitStop(appId) {
    const screen = shadow?.querySelector('.screen');
    if (!screen) return { fromRect: null, release: () => {} };
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const accent = captureAccent();
    const sr = screen.getBoundingClientRect();
    const fromRect = sr;
    if (reduced) return { fromRect, release: () => {} };

    screen.style.setProperty('--cap-accent', accent);
    const flash = document.createElement('div');
    flash.className = 'c-full-flash';
    const frame = document.createElement('div');
    frame.className = 'c-full-frame';
    screen.append(flash, frame);
    requestAnimationFrame(() => frame.classList.add('snap'));

    return {
      fromRect,
      release: (didFly) => {
        flash.remove();
        frame.remove();
        if (didFly) {
          const rim = document.createElement('div');
          rim.className = 'c-rim';
          screen.appendChild(rim);
          setTimeout(() => rim.remove(), 340);
        }
      }
    };
  }

  function flyEvidenceToComposer(fromRect, appId, composerRect) {
    if (!fromRect || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const iframe = document.querySelector('iframe[src*="frame.pingpong.ai"]')
      || document.querySelector('iframe[title="scene"]')
      || document.querySelector('iframe');
    const ir = iframe ? iframe.getBoundingClientRect() : { left: 24, top: 80, width: 412, height: window.innerHeight - 120 };
    const tx = composerRect ? (ir.left + composerRect.left + Math.min(composerRect.width * 0.42, 160)) : (ir.left + ir.width * 0.45);
    const ty = composerRect ? (ir.top + composerRect.top + 18) : (ir.top + ir.height - 64);
    const accent = captureAccent();
    const screenRect = shadow?.querySelector('.screen')?.getBoundingClientRect() || fromRect;
    const w = 132, h = 228;
    const sx = screenRect.left + screenRect.width / 2 - w / 2;
    const sy = screenRect.top + screenRect.height / 2 - h / 2;
    const dx = (tx - w / 2) - sx;
    const dy = (ty - h / 2) - sy;
    const midX = dx * 0.46;
    const midY = dy * 0.42 - 54;

    const g = document.createElement('div');
    g.style.cssText = `position:fixed;left:${sx}px;top:${sy}px;width:${w}px;height:${h}px;z-index:2147483647;pointer-events:none;background:#0b0b10;border:2.5px solid rgba(255,255,255,.92);border-radius:22px;padding:10px 9px;box-sizing:border-box;display:flex;flex-direction:column;gap:8px;box-shadow:0 24px 56px rgba(0,0,0,.78), 0 0 28px ${accent}66;will-change:transform,opacity;`;
    const pill = '<div style="height:6px;width:42%;background:#1f1f26;border-radius:99px;margin:0 auto 4px;"></div>';
    const b1 = '<div style="height:18px;width:74%;background:#2e2e34;border-radius:10px;align-self:flex-end;"></div>';
    const b2 = '<div style="height:10px;width:88%;background:rgba(255,255,255,.22);border-radius:5px;"></div>';
    const b3 = '<div style="height:10px;width:68%;background:rgba(255,255,255,.14);border-radius:5px;"></div>';
    const hi = `<div style="height:26px;width:100%;border-radius:8px;border:1px solid ${accent};background:${accent}33;margin-top:auto;"></div>`;
    g.innerHTML = appId === 'secret'
      ? (pill + '<div style="height:14px;width:100%;border-radius:99px;background:#26272c;"></div>' + hi + b2 + b3)
      : (pill + b1 + b2 + b3 + b1 + hi);
    document.body.appendChild(g);
    const anim = g.animate([
      { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
      { transform: `translate(${midX}px, ${midY}px) scale(0.76) rotate(-4deg)`, opacity: 1, offset: 0.42 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.28) rotate(-2deg)`, opacity: 0.18, offset: 1 }
    ], { duration: 580, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' });
    anim.onfinish = () => {
      g.remove();
      const ring = document.createElement('div');
      ring.style.cssText = `position:fixed;left:${tx - 28}px;top:${ty - 28}px;width:56px;height:56px;border-radius:50%;z-index:2147483647;pointer-events:none;border:2.5px solid ${accent};box-shadow:0 0 20px ${accent}88;`;
      document.body.appendChild(ring);
      const rAnim = ring.animate([
        { transform: 'scale(0.35)', opacity: 0.95 },
        { transform: 'scale(1.55)', opacity: 0 }
      ], { duration: 360, easing: 'ease-out', fill: 'forwards' });
      rAnim.onfinish = () => ring.remove();
    };
  }

  // --- 3x3 패턴 드래그 ---
  function bindPatternGrid() {
    const grid = mountEl.querySelector('#pt-grid');
    const pathEl = mountEl.querySelector('#pt-line');
    const capEl = mountEl.querySelector('#pt-cap');
    if (!grid || !pathEl) return;

    const correct = patternForRoom();
    const st = { seq: [], drawing: false, busy: false };

    const local = (e) => {
      const r = grid.getBoundingClientRect();
      const k = r.width / 264;
      return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    };
    const hit = (p) => {
      for (let i = 0; i < 9; i++) {
        const q = P(i);
        if (Math.hypot(q.x - p.x, q.y - p.y) < 31) return i;
      }
      return -1;
    };
    const paint = (cur) => {
      pathEl.setAttribute('d', linesD(st.seq, cur));
      grid.querySelectorAll('.dot').forEach((d) => {
        d.classList.toggle('on', st.seq.includes(Number(d.dataset.i)));
      });
    };
    const add = (i) => {
      if (st.seq.includes(i)) return;
      const a = st.seq[st.seq.length - 1];
      if (a !== undefined) {
        const ra = Math.floor(a / 3);
        const ca = a % 3;
        const rb = Math.floor(i / 3);
        const cb = i % 3;
        if ((ra + rb) % 2 === 0 && (ca + cb) % 2 === 0) {
          const mid = ((ra + rb) / 2) * 3 + (ca + cb) / 2;
          if (!st.seq.includes(mid)) st.seq.push(mid);
        }
      }
      st.seq.push(i);
    };
    const finish = () => {
      st.drawing = false;
      if (!st.seq.length) {
        paint();
        return;
      }
      paint();
      const ok = st.seq.join(',') === correct.join(',') || st.seq.join(',') === [...correct].reverse().join(',');
      if (ok) {
        st.busy = true;
        grid.classList.add('ok');
        if (capEl) capEl.textContent = '잠금이 해제되었습니다';
        setTimeout(() => onPatternUnlocked(), 200);
      } else {
        st.busy = true;
        ui.patternFails += 1;
        grid.classList.add('err', 'shake');
        if (capEl) {
          capEl.textContent = '패턴이 일치하지 않아요';
          capEl.classList.add('err');
        }
        setTimeout(() => grid.classList.add('fade'), 460);
        setTimeout(() => {
          st.seq = [];
          st.busy = false;
          grid.classList.remove('err', 'shake', 'fade');
          if (capEl) {
            capEl.textContent = '화면에 남은 지문 흔적을 따라 그어보세요';
            capEl.classList.remove('err');
          }
          paint();
          if (ui.patternFails === 1) render();
        }, 680);
      }
    };

    grid.addEventListener('pointerdown', (e) => {
      if (st.busy) return;
      e.preventDefault();
      try { grid.setPointerCapture(e.pointerId); } catch {}
      st.drawing = true;
      st.seq = [];
      const p = local(e);
      const i = hit(p);
      if (i >= 0) add(i);
      paint(p);
    });
    grid.addEventListener('pointermove', (e) => {
      if (!st.drawing || st.busy) return;
      const p = local(e);
      const i = hit(p);
      if (i >= 0) add(i);
      paint(p);
    });
    grid.addEventListener('pointerup', () => { if (st.drawing && !st.busy) finish(); });
    grid.addEventListener('pointercancel', () => { if (st.drawing && !st.busy) finish(); });
  }

  function openApp(app) {
    ui.activeApp = APPS.some((a) => a.id === app) ? app : 'zpt';
    markAppSeen(ui.activeApp);
    ui.error = '';
    resetAppNav();
    ui.snap = null;
    ui.stage = 'app';
  }

  function onPatternUnlocked() {
    const targetApp = ui.pendingApp;
    ui.pendingApp = null;
    ui.patternFails = 0;
    if (ownerEditions().length) {
      if (targetApp) openApp(targetApp);
      else ui.stage = 'home';
      render();
      return;
    }
    ui.stage = 'home';
    render();
    startPeek(targetApp);
  }

  // --- 생성: 누를 때 한 번만 바로 요청 ---
  function startPeek(thenApp = null, opts = {}) {
    if (ui.loading || ui.silentLoading || isNonModernRoom() || !ui.roomId) return;
    if (!currentTargetSpeaker()) {
      ui.error = '대화에서 핸드폰 주인을 확인한 뒤 다시 눌러 주세요.';
      render();
      return;
    }
    const provider = ui.provider || 'proxy';
    requestPeek(provider, thenApp, { silent: false, force: Boolean(opts?.force) });
  }

  function startSilentPeek() {
    if (ui.loading || ui.silentLoading || isNonModernRoom() || !ui.roomId) return;
    if (!currentTargetSpeaker()) return;
    requestPeek(ui.provider || 'proxy', null, { silent: true });
  }

  async function requestPeek(provider, thenApp, opts = {}) {
    const silent = Boolean(opts?.silent);
    const force = Boolean(opts?.force);
    if (ui.loading || ui.silentLoading) return false;
    const r = route();
    const token = silent ? ++silentReq : ++peekReq;
    const speaker = currentTargetSpeaker();
    if (silent) {
      ui.silentLoading = true;
    } else {
      ui.loading = true;
      ui.error = '';
      render();
    }

    const res = await send({
      type: 'REQUEST_PEEK',
      roomId: r.roomId,
      sessionSeq: r.sessionSeq,
      targetSpeaker: speaker,
      ...(force ? { force: true } : {})
    });
    const isLatest = silent ? token === silentReq : token === peekReq;
    if (silent && isLatest) ui.silentLoading = false;
    if (!silent && isLatest) ui.loading = false;
    if (!sameRoute(r) || !isLatest) return false;

    if (!res?.ok) {
      if (res?.roomState) absorbRoomState(res.roomState);
      if (!silent && res?.stale && !opts?.retried) {
        const sync = await send({ type: 'PANEL_INIT', url: location.href });
        if (sync?.ok && sync.roomId) {
          ui.supported = Boolean(sync.supported);
          ui.roomId = sync.roomId;
          ui.sessionSeq = sync.sessionSeq || ui.sessionSeq;
          applyMeta(sync);
          if ('roomState' in sync) absorbRoomState(sync.roomState);
          if (sync.roomId === r.roomId && (sync.targetSpeaker || '') === speaker) {
            return requestPeek(provider, thenApp, { ...opts, retried: true });
          }
          render();
          return false;
        }
      }
      if (!silent) {
        ui.error = res?.error || '흔적을 불러오지 못했어요. 다시 시도해 주세요.';
        render();
      }
      return false;
    }
    if (res.roomState) absorbRoomState(res.roomState);
    ui.replyReady = null;
    if (silent) {
      const inAppList = ui.stage === 'app' && !ui.snap && !ui.zptDrawerOpen
        && ui.activeApp !== 'zpt'
        && (ui.activeApp === 'secret' ? ui.secretView !== 'detail' : !ui.detail[ui.activeApp]);
      if (inAppList) markAppSeen(ui.activeApp);
      if (ui.stage !== 'pattern' && (ui.stage !== 'app' || inAppList)) render();
      return true;
    }
    if (ui.stage === 'app') {
      resetAppNav();
      ui.snap = null;
    }
    if (thenApp && ui.stage === 'home') openApp(thenApp);
    render();
    return true;
  }

  // --- 떠보기 준비: 검증된 문장은 배경이 entryId로 고른다. 사용자 정의 문장은 보내지 않는다 ---
  async function prepareProbe(entryId, overwriteToken, hitStop = null, sourceRect = null, explicitIdx = null) {
    const entry = findEntry(entryId);
    if (!entry || !canProbe(entry) || ui.probeBusy) {
      if (hitStop) hitStop.release(false);
      return;
    }
    const r = route();
    const mySnapGen = snapGen;
    ui.probeBusy = true;
    ui.snapError = '';
    const chosenIdx = Number.isInteger(explicitIdx)
      ? explicitIdx
      : (ui.snap?.entryId === entryId ? (Number(ui.snap.actionIdx) || 0) : 0);
    if (ui.snap && ui.snap.entryId === entryId) {
      ui.snap.actionIdx = chosenIdx;
      render();
    }
    const t0 = Date.now();
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const res = await send({
      type: 'PREPARE_PROBE',
      entryId,
      actionIndex: chosenIdx,
      ...(overwriteToken ? { overwriteToken } : {}),
      roomId: r.roomId,
      sessionSeq: r.sessionSeq
    });
    if (hitStop && !reduced) {
      const waitLeft = Math.max(0, 150 - (Date.now() - t0));
      if (waitLeft > 0) await new Promise((resolve) => setTimeout(resolve, waitLeft));
    }
    if (!sameRoute(r) || mySnapGen !== snapGen) {
      ui.probeBusy = false;
      if (hitStop) hitStop.release(false);
      return;
    }
    ui.probeBusy = false;
    if (res?.conflict) {
      if (hitStop) hitStop.release(false);
      ui.snap = { entryId, app: entry.app, actionIdx: chosenIdx, fresh: false };
      ui.conflict = { entryId, overwriteToken: res.overwriteToken || null };
      render();
      return;
    }
    ui.conflict = null;
    if (res?.roomState) absorbRoomState(res.roomState);
    if (!res?.ok) {
      if (hitStop) hitStop.release(false);
      ui.snap = { entryId, app: entry.app, actionIdx: chosenIdx, fresh: false };
      ui.snapError = res?.error || '입력창에 넣지 못했어요.';
      render();
      return;
    }
    ui.snap = null;
    markEntryCaptured(entryId);
    if (hitStop) {
      hitStop.release(true);
      flyEvidenceToComposer(hitStop.fromRect, entry.app, res.composerRect || null);
    } else if (sourceRect) {
      flyEvidenceToComposer(sourceRect, entry.app, res.composerRect || null);
    } else {
      const sc = shadow?.querySelector('.screen');
      if (sc) flyEvidenceToComposer(sc.getBoundingClientRect(), entry.app, res.composerRect || null);
    }
    if (window.innerWidth < 860) {
      setTimeout(() => { ui.collapsed = true; render(); }, 620);
    }
    render();
    showMiniToast('채팅 입력창에 옮겼어요', { tone: 'vio' });
  }

  async function routeScoped(msg) {
    const r = route();
    const res = await send({ ...msg, roomId: r.roomId, sessionSeq: r.sessionSeq });
    if (!sameRoute(r)) return null;
    if (res?.ok && res.roomState) absorbRoomState(res.roomState);
    else if (!res?.ok && res?.error) ui.error = res.error;
    return res;
  }

  function goHome() {
    ui.stage = 'home';
    ui.error = '';
    resetAppNav();
    ui.snap = null;
  }

  async function handleAction(action, dataset, el = null) {
    if (action === 'collapse') { ui.collapsed = true; ui.sheet = null; render(); return; }
    if (action === 'expand') { ui.collapsed = false; render(); return; }
    if (action === 'options' || action === 'open-sheet') {
      if (ui.sheet) {
        ui.sheet = null;
        render();
        return;
      }
      ui.sheet = 'settings';
      ui.sheetProvider = ui.provider || 'proxy';
      render();
      const meta = await send({ type: 'GET_PANEL_SETTINGS' });
      if (meta?.ok && ui.sheet) {
        applyMeta(meta);
        if (!ui.sheetProvider) ui.sheetProvider = ui.provider || 'proxy';
        render();
      }
      return;
    }
    if (action === 'close-sheet') {
      ui.sheet = null;
      render();
      return;
    }
    if (action === 'set-refresh') {
      const nextMode = dataset.mode === 'instant' ? 'instant' : 'natural';
      ui.refreshMode = nextMode;
      render();
      const res = await send({ type: 'SAVE_PANEL_SETTINGS', refreshMode: nextMode });
      if (res?.ok) { applyMeta(res); render(); }
      return;
    }
    if (action === 'pick-provider') {
      const p = dataset.provider;
      if (!['proxy', 'gemini', 'openai'].includes(p)) return;
      ui.sheetProvider = p;
      if (p === 'proxy' || ui.savedProviders?.[p]) {
        ui.provider = p;
        render();
        const res = await send({ type: 'SAVE_PANEL_SETTINGS', provider: p });
        if (res?.ok) { applyMeta(res); render(); }
      } else {
        render();
      }
      return;
    }
    if (action === 'peek-now') {
      ui.sheet = null;
      if (ui.stage === 'lock' || ui.stage === 'pattern') ui.stage = 'home';
      render();
      startPeek(null, { force: true });
      return;
    }
    if (action === 'force-modern') {
      const res = await routeScoped({ type: 'SET_PREF', eraOverride: 'modern' });
      if (!res) return;
      ui.stage = 'lock';
      render();
      return;
    }
    if (action === 'open-pattern') {
      if (ui.messageCount <= 0 && !ui.hasOpening && !ownerEditions().length) return;
      ui.pendingApp = dataset.pending || null;
      ui.stage = 'pattern';
      ui.pinInput = '';
      ui.pinFail = false;
      ui.pinUsePattern = false;
      ui.error = '';
      render();
      return;
    }
    if (action === 'switch-to-pattern') {
      ui.pinUsePattern = true;
      ui.pinInput = '';
      ui.pinFail = false;
      render();
      return;
    }
    if (action === 'pin-del') {
      ui.pinInput = ui.pinInput.slice(0, -1);
      ui.pinFail = false;
      render();
      return;
    }
    if (action === 'pin-key' && dataset.digit) {
      if (ui.pinInput.length >= 4) return;
      ui.pinInput += dataset.digit;
      ui.pinFail = false;
      if (ui.pinInput.length === 4) {
        const targetPin = String(ui.roomState?.passcode || '');
        if (targetPin && ui.pinInput === targetPin) {
          ui.pinInput = '';
          onPatternUnlocked();
          return;
        }
        ui.pinFail = true;
        render();
        setTimeout(() => { ui.pinInput = ''; render(); }, 450);
        return;
      }
      render();
      return;
    }
    if (action === 'skip-pattern') { onPatternUnlocked(); return; }
    if (action === 'to-lock') {
      ui.stage = 'lock';
      ui.pendingApp = null;
      ui.error = '';
      resetAppNav();
      ui.snap = null;
      render();
      return;
    }
    if (action === 'to-home') { goHome(); render(); return; }
    if (action === 'open-app') {
      if (!ownerEditions().length || (hasNewTurns() && !ui.loading && !ui.silentLoading)) {
        startPeek(dataset.app);
        return;
      }
      openApp(dataset.app);
      render();
      return;
    }
    if (action === 'toggle-zpt-drawer') { ui.zptDrawerOpen = !ui.zptDrawerOpen; render(); return; }
    if (action === 'zpt-open') {
      if (findEntry(dataset.entry)) ui.sel.zpt = dataset.entry;
      ui.zptDrawerOpen = false;
      render();
      return;
    }
    if (action === 'open-secret-history') {
      ui.secretView = 'history';
      ui.detail.secret = false;
      render();
      return;
    }
    if (action === 'to-secret-tabs') {
      ui.secretView = 'tabs';
      ui.detail.secret = false;
      render();
      return;
    }
    if (action === 'zr-suggest') {
      showMiniToast('남겨진 검색 기록만 열 수 있어요');
      return;
    }
    if (action === 'zr-history-item') {
      showMiniToast('예전 일반 검색 기록이에요 · 시크릿 탭에서 단서를 확인해 보세요');
      return;
    }
    if (action === 'restore-closed-tab' && dataset.entry) {
      const entry = findEntry(dataset.entry);
      if (!entry) return;
      markTabRestored(entry.entryId);
      ui.sel.secret = entry.entryId;
      render();
      showMiniToast('방금 닫은 시크릿 탭을 복원했어요', { tone: 'vio' });
      return;
    }
    if (action === 'unlock-memo' && dataset.entry) {
      const entry = findEntry(dataset.entry);
      if (!entry) return;
      markMemoUnlocked(entry.entryId);
      render();
      showMiniToast('잠긴 메모를 열었어요', { tone: 'vio' });
      return;
    }
    if (action === 'open-entry') {
      const entry = findEntry(dataset.entry);
      if (!entry || entry.app !== ui.activeApp) return;
      snapGen += 1;
      ui.snap = null; ui.conflict = null; ui.snapError = '';
      ui.sel[entry.app] = entry.entryId;
      if (entry.app === 'secret') {
        ui.secretFrom = dataset.from || (ui.secretView === 'history' ? 'history' : 'tabs');
        ui.secretView = 'detail';
      }
      ui.detail[entry.app] = true;
      render();
      return;
    }
    if (action === 'close-detail') {
      snapGen += 1;
      ui.snap = null; ui.conflict = null; ui.snapError = '';
      if (ui.activeApp === 'secret') {
        ui.secretView = ui.secretFrom || 'tabs';
      }
      ui.detail[ui.activeApp] = false;
      render();
      return;
    }
    if (action === 'capture-screen') {
      if (ui.capturing || ui.probeBusy) return;
      const entry = captureTarget();
      if (!entry) return;
      if (entry.app === 'memo' && entry.locked && !isMemoUnlocked(entry.entryId)) return;
      snapGen += 1;
      ui.conflict = null;
      ui.snapError = '';
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || !canProbe(entry)) {
        ui.snap = { entryId: entry.entryId, app: entry.app, actionIdx: 0, fresh: true };
        render();
        return;
      }
      // 화면 전체 스마트폰 스크린샷 플래시 → 고르기 시트 오픈
      ui.capturing = true;
      const hitStop = startHitStop(entry.app);
      setTimeout(() => {
        ui.capturing = false;
        hitStop.release(true);
        ui.snap = { entryId: entry.entryId, app: entry.app, actionIdx: 0, fresh: true };
        render();
      }, 240);
      return;
    }
    if (action === 'choose-move' && dataset.entry) {
      if (ui.probeBusy) return;
      const idx = Number(dataset.idx) || 0;
      if (ui.snap) ui.snap.fresh = false;
      // 이미 같은 선택지의 충돌 확인 바가 떠 있으면 그대로 유지, 다른 선택지라면 시트 깜빡임 없이 새 토큰만 즉시 갱신한다
      if (ui.conflict && ui.conflict.entryId === dataset.entry && ui.snap && ui.snap.entryId === dataset.entry) {
        if (ui.snap.actionIdx === idx) return;
        ui.conflict.overwriteToken = null;
        await prepareProbe(dataset.entry, null, null, null, idx);
        return;
      }
      ui.conflict = null;
      ui.snapError = '';
      await prepareProbe(dataset.entry, null, null, null, idx);
      return;
    }
    if (action === 'select-move' && ui.snap) {
      if (ui.probeBusy) return;
      const idx = Number(dataset.idx) || 0;
      if (ui.snap.actionIdx === idx) return;
      ui.snap.actionIdx = idx;
      ui.snap.fresh = false;
      if (ui.conflict && ui.conflict.entryId === ui.snap.entryId) {
        ui.conflict.overwriteToken = null;
        render();
        await prepareProbe(ui.snap.entryId, null, null, null, idx);
        return;
      }
      ui.snapError = '';
      render();
      return;
    }
    if (action === 'pick-snap-action' && ui.snap) {
      ui.snap.actionIdx = Number(dataset.idx) || 0;
      ui.snap.fresh = false;
      ui.conflict = null;
      ui.snapError = '';
      render();
      return;
    }
    if (action === 'dismiss-snap') {
      snapGen += 1;
      ui.probeBusy = false;
      ui.snap = null;
      ui.conflict = null;
      ui.snapError = '';
      render();
      return;
    }
    if (action === 'prepare-probe') { await prepareProbe(dataset.entry); return; }
    if (action === 'overwrite-confirm' && ui.conflict?.overwriteToken) {
      if (ui.probeBusy) return;
      const idx = ui.snap?.entryId === ui.conflict.entryId ? (Number(ui.snap.actionIdx) || 0) : 0;
      await prepareProbe(ui.conflict.entryId, ui.conflict.overwriteToken, null, null, idx);
      return;
    }
    if (action === 'overwrite-cancel') { ui.conflict = null; render(); return; }
    if (action === 'pick-speaker') {
      const speaker = dataset.speaker;
      if (!speaker || speaker === currentTargetSpeaker()) return;
      const res = await routeScoped({ type: 'SET_PREF', selectedSpeaker: speaker });
      if (!res) return;
      ui.stage = 'lock';
      resetAppNav();
      ui.snap = null;
      ui.replyReady = null;
      render();
      return;
    }
    if (action === 'peek') { startPeek(); return; }
    if (action === 'confirm-edit' || action === 'cancel-probe') {
      const ap = ui.roomState?.activeProbe;
      if (!ap?.sentMessageId) return;
      const res = await routeScoped({
        type: action === 'confirm-edit' ? 'CONFIRM_EDITED_PROBE' : 'CANCEL_PROBE',
        sentMessageId: ap.sentMessageId
      });
      if (res) render();
    }
  }

  function liteSig() {
    const rs = ui.roomState;
    return [
      ui.messageCount, ui.fingerprint, ui.detectedEra, ui.targetSpeaker, ui.provider,
      ui.speakers.map((s) => `${s.name}|${s.avatar || ''}`).join(','),
      rs?.currentEditionId, (rs?.history || []).map((h) => `${h.peekId}:${h.valid !== false}`).join(','),
      rs?.activeProbe?.entryId, rs?.activeProbe?.status, (rs?.completedProbes || []).length,
      rs?.selectedSpeaker, rs?.eraOverride
    ].join('§');
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'OPEN_PEEK_PANEL') {
      ui.collapsed = false;
      render();
      return;
    }

    if (msg.type === 'ROUTE_STATE') {
      const changed = ui.roomId !== (msg.roomId ?? null) || ui.sessionSeq !== (msg.sessionSeq || 0);
      const wasSupportedFlag = ui.supported;
      ui.supported = Boolean(msg.supported);
      ui.roomId = msg.roomId ?? null;
      ui.sessionSeq = msg.sessionSeq || 0;
      if (changed) resetForRoute();
      applyMeta(msg);
      const pushed = 'roomState' in msg ? absorbRoomState(msg.roomState) : false;
      if (changed || wasSupportedFlag !== ui.supported || (ui.stage !== 'pattern' && ui.stage !== 'app')) render();
      return;
    }

    if (msg.roomId !== ui.roomId || msg.sessionSeq !== ui.sessionSeq) return;

    if (msg.type === 'CHAT_SNAPSHOT') {
      const before = liteSig();
      const eraBefore = isNonModernRoom();
      const overlayBefore = appOverlaySignature();
      applyMeta(msg);
      const pushed = 'roomState' in msg ? absorbRoomState(msg.roomState) : false;
      if (eraBefore !== isNonModernRoom()) { render(); return; }
      if (ui.stage === 'pattern' || ui.stage === 'app') {
        // 스트리밍 중 패턴·앱 DOM은 갈아엎지 않는다(드래그·스크롤·플래시 보호).
        if (ui.stage === 'app' && overlayBefore !== appOverlaySignature()) refreshAppOverlays();
        return;
      }
      if (pushed || before !== liteSig() || eraBefore !== isNonModernRoom()) render();
      return;
    }

    if (msg.type === 'ROOM_STATE_UPDATED') {
      applyMeta(msg);
      if (!msg.roomState) return;
      absorbRoomState(msg.roomState);
      if (ui.stage === 'pattern') {
        return;
      }
      if (ui.stage === 'app') {
        const inAppList = !ui.snap && !ui.zptDrawerOpen
          && ui.activeApp !== 'zpt'
          && (ui.activeApp === 'secret' ? ui.secretView !== 'detail' : !ui.detail[ui.activeApp]);
        if (inAppList) { markAppSeen(ui.activeApp); render(); }
        else refreshAppOverlays();
        return;
      }
      render();
    }
  });

  window.addEventListener('resize', () => {
    if (!ui.supported) return;
    const beforeCol = ui.collapsed;
    const beforeOv = ui.overlayMode;
    updateLayoutBox();
    if (beforeCol !== ui.collapsed || beforeOv !== ui.overlayMode) render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ui.sheet) {
      ui.sheet = null;
      render();
    }
  });


  const STYLES = globalThis.__ZDP_STYLES__ || '';

  chrome.runtime.sendMessage({ type: 'PANEL_INIT', url: location.href }).catch(() => {});
})();

