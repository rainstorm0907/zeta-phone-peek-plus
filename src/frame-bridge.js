/**
 * Classic Content Script (MV3) — frame.pingpong.ai 장면 iframe 전용.
 *
 * 하는 일
 *  1. [role="log"]의 확정 메시지를 data-index 기준으로 정렬해 관찰한다(가상 스크롤·백스크롤 안전).
 *  2. 전송 → 생성 회차(local-reply-N) → 대상 답장을 sent / round / reply 이벤트로 보낸다.
 *     근거가 하나라도 모호하면 연결하지 않고 invalidate 이벤트로 취소를 알린다.
 *  3. 서비스 워커에 FRAME_SYNC 스냅샷을 보내고, GET_FRAME_STATE에는 동기 스캔 결과를 돌려준다.
 *  4. INJECT_DRAFT: 현재 문서·관찰 세대·정확한 frameUrl이 맞을 때만 입력창에 초안을 넣는다.
 *     전송 버튼은 절대 누르지 않는다.
 *
 * 스냅샷
 *  { type:'FRAME_SYNC', documentEpoch, observationEpoch, sequence, frameUrl, plotTitle,
 *    speakers:[{name,avatar}], messages:[row], opening:row|null, visible:[row], headIndex, streaming,
 *    eventSeq, events:[{seq,kind,...}] }
 *  row = { id, index, role, speaker, text, dialogue, narration, contentDigest }
 *  events(관찰 세대마다 seq가 1부터 늘고, 최근 12개를 매번 다시 싣는다. 받는 쪽이 (observationEpoch, seq)로 중복을 거른다):
 *    sent {id,index,text,contentDigest} → round {roundId,sentId,index} → reply {id,index,roundId,sentId,speaker,text,contentDigest}
 *    invalidate {reason, id?, index?, sentId?, roundId?}
 *
 * contentDigest는 지문·대사를 합친 전체 본문의 동기식 비암호 해시(길이-64비트)다. 본문은 내보내지 않는다.
 */
(() => {
  'use strict';
  if (window.__ZETA_DESK_PEEK_FRAME__) return;
  window.__ZETA_DESK_PEEK_FRAME__ = true;

  // ── 상수 ──────────────────────────────────────────────
  const STRUCT_KEYS = new Set(['intro-carousel', 'intro-info', 'player-character-divider']);
  const RECENT_MESSAGES = 8;
  const VISIBLE_MAX = 40;
  const CACHE_MAX = 160;
  const CACHE_KEEP = 120;
  const EVENT_TAIL = 12;
  const EXCERPT_MAX = 180;
  const PART_MAX = 240;
  const USER_TEXT_MAX = 600;
  const SPEAKER_MAX = 24;
  const SCAN_THROTTLE_MS = 80;
  const REPLY_STABLE_MS = 260;
  const TICKET_TTL_MS = 90000;
  const SEND_TTL_MS = 180000;
  const OVERWRITE_TTL_MS = 120000;
  const GENERIC_ALT = /^(캐릭터 프로필 이미지|profile image|character|avatar)$/i;

  // ── 작은 도구 ─────────────────────────────────────────
  function makeId() {
    try {
      const r = new Uint32Array(3);
      crypto.getRandomValues(r);
      return Array.from(r, (n) => n.toString(36)).join('');
    } catch (_) {
      return Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
  }

  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();

  function clip(s, max) {
    if (s.length <= max) return s;
    let cut = max - 1;
    const c = s.charCodeAt(cut - 1);
    if (c >= 0xd800 && c <= 0xdbff) cut -= 1; // 서러게이트 쌍을 자르지 않는다
    return s.slice(0, cut).trimEnd() + '…';
  }

  // 전체 본문용 동기식 비암호 해시: 길이 + 64비트(cyrb53 계열 두 줄). 변경 감지 전용이다.
  function digestOf(str) {
    let h1 = 0xdeadbeef;
    let h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (
      str.length.toString(36) + '-' +
      (h1 >>> 0).toString(16).padStart(8, '0') +
      (h2 >>> 0).toString(16).padStart(8, '0')
    );
  }

  const has = (node, sel) => node.matches(sel) || Boolean(node.querySelector(sel));
  const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  // ── 관찰 세대 상태 ────────────────────────────────────
  const DOC_EPOCH = makeId();
  let obsCounter = 0;
  let sequence = 0;
  let routeHref = location.href;
  let lastLog = null;
  let lastSig = '';
  let scanTimer = null;
  let stableTimer = null;
  let disposed = false;
  let pendingOverwrite = null;
  const parseCache = new WeakMap();

  function freshState() {
    obsCounter += 1;
    return {
      epoch: 'o' + obsCounter,
      seeded: false,
      plotKey: '',
      cache: new Map(), // key -> entry
      byIndex: new Map(), // index -> key
      struct: new Set(), // 구조 행(intro-*, divider)이 차지한 data-index
      openingKey: null,
      openingEntry: null,
      speakers: new Map(),
      head: null, // 실제로 본 확정 메시지의 최고 data-index
      eventSeq: 0,
      tail: [],
      ticket: null, // 전송 직전 pending-user-message를 본 흔적(한 번만 쓴다)
      pendingPresent: false,
      send: null, // 진행 중 전송 1개
      mounted: new Set(),
      streaming: false
    };
  }

  let S = freshState();

  function pushEvent(ev) {
    S.eventSeq += 1;
    S.tail.push({ seq: S.eventSeq, ...ev });
    if (S.tail.length > EVENT_TAIL) S.tail.shift();
  }

  function resetEpoch(reason) {
    S = freshState();
    pushEvent({ kind: 'invalidate', reason });
    pendingOverwrite = null;
  }

  function cancelSend(reason, extra) {
    const s = S.send;
    if (!s || s.cancelled) return;
    s.cancelled = true;
    pushEvent({ kind: 'invalidate', reason, sentId: s.sentId, ...(s.roundId ? { roundId: s.roundId } : {}), ...(extra || {}) });
  }

  // ── 페이지 메타 ───────────────────────────────────────
  function getPlotTitle() {
    const el = document.querySelector('span.title16, [data-testid="chat-header-profile"] span');
    return norm(el && el.textContent);
  }

  function getPlotKey() {
    const a = document.querySelector('[data-testid="chat-header-profile"]');
    const href = a && a.getAttribute && a.getAttribute('href');
    return href ? href.split('?')[0] : '';
  }

  function sendLockState() {
    const btn = document.querySelector('[data-testid="chat-send-button"]');
    if (!btn) return null;
    return Boolean(btn.disabled || btn.getAttribute('aria-disabled') === 'true');
  }

  // ── 본문 분해: 대사 / 지문(em) ────────────────────────
  function walkSegments(node, inEm, out) {
    for (let c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        const last = out[out.length - 1];
        const t = c.nodeValue || '';
        if (last && last.n === inEm) last.t += t;
        else out.push({ n: inEm, t });
      } else if (c.nodeType === 1) {
        const tag = c.tagName;
        if (tag === 'BR') {
          const last = out[out.length - 1];
          if (last) last.t += ' ';
        } else if (tag !== 'SCRIPT' && tag !== 'STYLE' && tag !== 'BUTTON' && tag !== 'SVG') {
          walkSegments(c, inEm || tag === 'EM' || tag === 'I', out);
        }
      }
    }
  }

  function splitRawMarkers(t) {
    const out = [];
    const re = /\*+([^*]+)\*+/g;
    let last = 0;
    let m;
    while ((m = re.exec(t))) {
      if (m.index > last) out.push({ n: false, t: t.slice(last, m.index) });
      out.push({ n: true, t: m[1] });
      last = m.index + m[0].length;
    }
    if (last < t.length) out.push({ n: false, t: t.slice(last) });
    return out;
  }

  function collectSegments(root, rawMarkers) {
    const sig = (root.innerHTML || '') + '|' + (rawMarkers ? 1 : 0);
    const hit = parseCache.get(root);
    if (hit && hit.sig === sig) return hit.segs;
    const paragraphs = root.querySelectorAll('p');
    const roots = paragraphs.length ? Array.from(paragraphs) : [root];
    let segs = [];
    for (const p of roots) {
      const raw = [];
      walkSegments(p, false, raw);
      for (const s of raw) {
        const t = norm(s.t);
        if (t) segs.push({ n: s.n, t });
      }
    }
    if (rawMarkers && !segs.some((s) => s.n)) {
      segs = segs.flatMap((s) => splitRawMarkers(s.t)).map((s) => ({ n: s.n, t: norm(s.t) })).filter((s) => s.t);
    }
    parseCache.set(root, { sig, segs });
    return segs;
  }

  function excerpt(dialogue, narration, max) {
    if (dialogue) {
      let out = clip(dialogue, max);
      if (dialogue.length < max - 12 && narration) {
        const room = max - out.length - 3;
        if (room >= 8) out += ' *' + clip(narration, room) + '*';
      }
      return out;
    }
    return clip(narration, max);
  }

  // ── 노드 → 항목 ───────────────────────────────────────
  function findAvatar(node, chat, skipUserRow = false) {
    if (skipUserRow) return null;
    for (const img of node.querySelectorAll('img')) {
      if (chat && chat.contains(img)) continue;
      const src = img.getAttribute('src') || '';
      const alt = img.getAttribute('alt') || '';
      const isProfile = src.includes('profile-image') || /^Profile image of/i.test(alt) || img.getAttribute('width') === '32';
      if (!isProfile) continue;
      // 실제 제타 웹은 캐릭터 아바타 img를 button.shrink-0 으로 감싼다.
      const btn = img.closest('button, [role="button"]');
      if (btn && !src.includes('profile-image') && !/^Profile image of/i.test(alt) && !btn.classList.contains('shrink-0')) continue;
      return img;
    }
    return null;
  }

  function findNameSpan(node, chat) {
    for (const sp of node.querySelectorAll('span')) {
      if (chat && (chat.contains(sp) || !(sp.compareDocumentPosition(chat) & 4))) continue;
      if (sp.children.length || sp.closest('button, [role="button"], a')) continue;
      const t = norm(sp.textContent);
      if (!t || t.length > SPEAKER_MAX || /^[\d\s:.\-]+$/.test(t)) continue;
      return t;
    }
    return '';
  }

  function barRoot(node) {
    // 별도 지문 막대: 말풍선 없이 p 전체가 em인 구조만 인정한다.
    const ps = node.querySelectorAll('p');
    if (!ps.length) return null;
    for (const p of ps) {
      const ems = p.querySelectorAll('em, i');
      if (!ems.length) return null;
      const emText = norm(Array.from(ems, (e) => e.textContent).join(' '));
      if (norm(p.textContent) !== emText) return null;
    }
    return node;
  }

  function parseEntry(node, key, index) {
    const isLocal = key.startsWith('local-reply-');
    const narratorEl = node.querySelector('[data-sentry-component="NarratorBubble"]');
    const chat = node.querySelector('div.chat');
    const userBubble = has(node, '.bg-bubble-user, .rounded-l-xl.rounded-br-xl');
    const avatarEl = findAvatar(node, chat, userBubble);
    const botEv = Boolean(avatarEl) || has(node, '.bg-gray-sub1, .rounded-r-xl.rounded-bl-xl');

    let role;
    if (narratorEl) role = 'narrator';
    else if (isLocal) role = 'bot';
    else if (userBubble && !avatarEl) role = 'user';
    else if (!botEv && has(node, '.ml-auto')) role = 'user';
    else role = 'bot';

    let root = chat || narratorEl || null;
    // 실제 제타 웹의 bg-gray-main 내레이션 행은 NarratorBubble 없이 div.chat 안에 em만 들어 있다.
    if (role === 'bot' && !avatarEl && !botEv && !isLocal) {
      const bar = barRoot(chat || node);
      if (bar) {
        root = bar;
        role = 'narrator';
      }
    }

    let segs = root ? collectSegments(root, isLocal) : [];
    if (role === 'narrator') segs = segs.map((s) => ({ n: true, t: s.t }));
    if (!segs.length && !isLocal) return null;

    const dialogue = norm(segs.filter((s) => !s.n).map((s) => s.t).join(' '));
    const narration = norm(segs.filter((s) => s.n).map((s) => s.t).join(' '));
    const full = segs.map((s) => (s.n ? '*' + s.t + '*' : s.t)).join('\n');
    const text = role === 'user'
      ? clip(segs.map((s) => (s.n ? '*' + s.t + '*' : s.t)).join(' '), USER_TEXT_MAX)
      : excerpt(dialogue, narration, EXCERPT_MAX);

    let speaker = '';
    let avatar = '';
    if (role === 'user') {
      const userImg = findAvatar(node, chat, false);
      const alt = (userImg?.getAttribute('alt') || '').replace(/^Profile image of\s*/i, '').trim();
      speaker = (alt && !GENERIC_ALT.test(alt)) ? alt : (findNameSpan(node, chat) || '유저');
    } else if (role === 'narrator') speaker = '내레이터';
    else {
      if (avatarEl) {
        const alt = (avatarEl.getAttribute('alt') || '').replace(/^Profile image of\s*/i, '').trim();
        if (alt && !GENERIC_ALT.test(alt)) speaker = alt;
        avatar = clip(avatarEl.getAttribute('src') || '', 500);
      }
      if (!speaker) speaker = findNameSpan(node, chat); // 관찰한 이름 칸이 없으면 빈 문자열로 둔다
    }

    const hasRegen = Boolean(node.querySelector('[aria-label="Regenerate answers"]'));
    return {
      key,
      id: key,
      index,
      role,
      speaker,
      avatar,
      isLocal,
      localNo: isLocal ? (key.match(/^local-reply-(\d+)/) || [])[1] || key : null,
      hasRegen,
      text,
      dialogue: clip(dialogue, PART_MAX),
      narration: clip(narration, PART_MAX),
      loose: full.replace(/[\s*]+/g, ''),
      digest: digestOf(full),
      hasText: Boolean(segs.length)
    };
  }

  function rowOf(e) {
    return {
      id: e.id,
      index: e.index,
      role: e.role,
      speaker: e.speaker,
      text: e.text,
      dialogue: e.dialogue,
      narration: e.narration,
      contentDigest: e.digest
    };
  }

  // ── 스캔 ──────────────────────────────────────────────
  function readIndex(node) {
    const raw = node.getAttribute('data-index') ?? (node.closest('[data-index]') || node).getAttribute('data-index');
    if (raw === null || raw === '') return NaN;
    const n = Number(raw);
    return Number.isInteger(n) ? n : NaN;
  }

  function scan() {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (scanOnce() !== 'restart') return;
    }
  }

  function scanOnce() {
    const now = nowMs();

    if (location.href !== routeHref) {
      routeHref = location.href;
      resetEpoch('route-changed');
    }
    const log = document.querySelector('[role="log"]');
    if (log && lastLog && log !== lastLog) resetEpoch('log-replaced');
    if (log) lastLog = log;

    const plotKey = getPlotKey();
    if (S.plotKey && plotKey && S.plotKey !== plotKey) resetEpoch('plot-changed');
    if (plotKey) S.plotKey = plotKey;

    const locked = sendLockState();
    const items = [];
    const counts = new Map();
    let pendingNode = null;
    let sawStreamingReply = false;

    if (log) {
      for (const node of log.querySelectorAll('[data-key]')) {
        if (node.parentElement && node.parentElement.closest('[data-key]')) continue;
        const key = node.getAttribute('data-key') || '';
        if (!key) continue;
        const index = readIndex(node);
        if (key.startsWith('pending-')) {
          pendingNode = node;
          continue;
        }
        if (key === 'streaming-reply') {
          sawStreamingReply = true;
          continue;
        }
        if (STRUCT_KEYS.has(key)) {
          if (Number.isInteger(index)) S.struct.add(index);
          continue;
        }
        if (!Number.isInteger(index)) continue; // 순서를 증명할 수 없는 노드는 쓰지 않는다
        counts.set(index, (counts.get(index) || 0) + 1);
        items.push({ node, key, index });
      }
    }

    // 같은 data-index를 두 노드가 쓰는 순간은 판단을 보류한다.
    let dupSeen = false;
    const entries = [];
    for (const it of items) {
      if (counts.get(it.index) > 1) {
        dupSeen = true;
        continue;
      }
      const e = parseEntry(it.node, it.key, it.index);
      if (!e) continue;
      if (e.isLocal && e.role === 'user') continue;
      e.complete = e.isLocal ? e.hasRegen && locked !== true && e.hasText : true;
      entries.push(e);
    }
    entries.sort((a, b) => a.index - b.index);
    if (dupSeen && S.send && !S.send.cancelled && !S.send.replied) cancelSend('index-duplicate');

    // pending-user-message가 새로 나타난 순간만 전송 흔적으로 센다.
    if (pendingNode && !S.pendingPresent && S.seeded) {
      const pChat = pendingNode.querySelector('div.chat') || pendingNode;
      const segs = collectSegments(pChat, false);
      const full = segs.map((s) => (s.n ? '*' + s.t + '*' : s.t)).join('\n');
      S.ticket = { at: now, loose: pendingNode.querySelector('div.chat') ? full.replace(/[\s*]+/g, '') : '' };
    }
    S.pendingPresent = Boolean(pendingNode);
    if (S.ticket && now - S.ticket.at > TICKET_TTL_MS) S.ticket = null;
    if (S.send && now - S.send.at > SEND_TTL_MS) {
      if (!S.send.replied) cancelSend('timeout');
      S.send = null;
    }

    const headAtStart = S.head;
    let newHead = S.head;
    const mountedKeys = new Set(entries.map((e) => e.key));
    S.mounted = new Set();
    let needStableAt = null;

    for (const e of entries) {
      let cur = S.cache.get(e.key);
      if (cur && cur.index !== e.index) {
        resetEpoch('index-moved');
        return 'restart';
      }

      if (!cur) {
        const occKey = S.byIndex.get(e.index);
        if (occKey && occKey !== e.key) {
          const occ = S.cache.get(occKey);
          const promotable = occ && (
            (occ.isLocal && !e.isLocal && occ.role === e.role && occ.speaker === e.speaker) ||
            (!occ.isLocal && !e.isLocal && occ.role === e.role && occ.loose === e.loose)
          );
          if (occ?.isLocal && !occ.complete && occ.orphan && !mountedKeys.has(occ.key)) {
            // An abandoned, unconfirmed placeholder is not a fact or a fork.
            S.cache.delete(occ.key);
            S.byIndex.delete(occ.index);
          } else if (!promotable) {
            resetEpoch('index-conflict');
            return 'restart';
          } else {
            cur = rekey(occ, e);
          }
        } else if (!occKey && !e.isLocal && e.role !== 'user' && S.seeded) {
          // 확정 키가 다른 index로 나타난 경우: 안 보이는 완료 local-reply 하나와 본문·화자가 같을 때만 같은 답으로 본다.
          const cands = [];
          for (const c of S.cache.values()) {
            if (c.isLocal && c.complete && !mountedKeys.has(c.key) && c.role === e.role && c.speaker === e.speaker && c.loose === e.loose) cands.push(c);
          }
          if (cands.length === 1) cur = rekey(cands[0], e);
        }
      }

      if (!cur) {
        // 처음 보는 항목
        const entry = { ...e, completeSince: e.complete ? now : null, replyEmitted: false, roundId: null, orphan: !S.seeded };
        S.cache.set(e.key, entry);
        S.byIndex.set(e.index, e.key);
        cur = entry;
        const eligibleForEvents = S.seeded && (headAtStart === null || e.index > headAtStart);
        if (eligibleForEvents) {
          if (e.role === 'user' && !e.isLocal) onNewUser(entry, now);
          else if (e.role !== 'user') onNewReplySide(entry);
        } else if (S.seeded && e.isLocal) {
          entry.orphan = true;
        }
      } else {
        updateExisting(cur, e, now);
      }

      S.mounted.add(e.key);
      if (cur.complete && (newHead === null || cur.index > newHead)) newHead = cur.index;
      if (cur.complete && cur.role === 'bot' && cur.speaker) noteSpeaker(cur);

      // 답장 완료 확정: 완료 표시가 REPLY_STABLE_MS 동안 같은 본문으로 유지돼야 한다.
      if (cur.roundId && !cur.replyEmitted && cur.complete && S.send && S.send.roundId === cur.roundId && !S.send.cancelled && !S.send.replied) {
        const waited = now - (cur.completeSince ?? now);
        if (waited >= REPLY_STABLE_MS) {
          cur.replyEmitted = true;
          S.send.replied = true;
          pushEvent({
            kind: 'reply',
            id: cur.key,
            index: cur.index,
            roundId: cur.roundId,
            sentId: S.send.sentId,
            speaker: cur.speaker,
            text: cur.text,
            contentDigest: cur.digest
          });
        } else {
          const due = REPLY_STABLE_MS - waited + 10;
          needStableAt = needStableAt === null ? due : Math.min(needStableAt, due);
        }
      }
    }

    S.head = newHead;
    if (log) S.seeded = true;

    evalOpening();
    evictCache();

    S.streaming = locked === true || sawStreamingReply || entries.some((e) => e.isLocal && !e.complete);

    if (needStableAt !== null) {
      if (stableTimer) clearTimeout(stableTimer);
      stableTimer = setTimeout(() => { stableTimer = null; runScanAndFlush(); }, needStableAt);
    }
    return 'ok';
  }

  function rekey(occ, e) {
    S.cache.delete(occ.key);
    S.byIndex.delete(occ.index);
    const cur = { ...occ, key: e.key, id: e.key, index: e.index, isLocal: false, promotedFrom: occ.key };
    S.cache.set(e.key, cur);
    S.byIndex.set(e.index, e.key);
    return cur;
  }

  function noteSpeaker(c) {
    if (S.speakers.size >= 12 && !S.speakers.has(c.speaker)) return;
    if (!S.speakers.get(c.speaker) && c.avatar) S.speakers.set(c.speaker, c.avatar);
    else if (!S.speakers.has(c.speaker)) S.speakers.set(c.speaker, c.avatar || '');
  }

  function onNewUser(entry, now) {
    const t = S.ticket;
    const ok = t && now - t.at <= TICKET_TTL_MS && (!t.loose || t.loose === entry.loose);
    if (!ok) {
      // 전송 흔적이 없는 새 사용자 발화는 우리 전송이 아니다. 진행 중 연결이 있으면 모호하므로 끊는다.
      if (S.send && !S.send.cancelled && !S.send.replied) cancelSend('foreign-user-message');
      entry.orphan = true;
      return;
    }
    S.ticket = null;
    if (S.send && !S.send.cancelled && !S.send.replied) cancelSend('superseded');
    S.send = { sentId: entry.key, index: entry.index, roundId: null, replied: false, cancelled: false, at: now };
    pushEvent({ kind: 'sent', id: entry.key, index: entry.index, text: entry.text, contentDigest: entry.digest });
  }

  function onNewReplySide(entry) {
    const s = S.send;
    if (!s || s.cancelled || s.replied) { entry.orphan = true; return; }
    if (entry.index <= s.index) { entry.orphan = true; return; }
    if (!entry.isLocal) {
      cancelSend(s.roundId ? 'extra-message' : 'reply-without-round', { id: entry.key, index: entry.index });
      entry.orphan = true;
      return;
    }
    if (s.roundId) {
      cancelSend('extra-reply', { id: entry.key, index: entry.index });
      entry.orphan = true;
      return;
    }
    s.roundId = 'r' + entry.localNo;
    entry.roundId = s.roundId;
    pushEvent({ kind: 'round', roundId: s.roundId, sentId: s.sentId, index: entry.index });
  }

  function updateExisting(cur, e, now) {
    const wasComplete = cur.complete;
    const changed = cur.digest !== e.digest;
    const promoted = Boolean(cur.promotedFrom);

    if (wasComplete && e.complete && changed) {
      // 같은 키의 본문이 바뀜: 백스크롤로 다시 보인 과거 메시지의 수정도 여기서 잡힌다.
      if (cur.isLocal && !cur.replyEmitted && !promoted) {
        // 완료 직후 본문이 아직 다듬어지는 중: 안정 대기만 다시 시작한다.
      } else if (promoted && cur.roundId && !cur.replyEmitted) {
        cancelSend('edited-after-promote', { id: e.key, index: e.index });
      } else {
        pushEvent({ kind: 'invalidate', reason: 'edited', id: e.key, index: e.index, ...(cur.roundId ? { roundId: cur.roundId } : {}) });
        if (S.send && S.send.sentId === e.key) cancelSend('sent-edited');
      }
      cur.completeSince = now;
    }
    if (cur.promotedFrom) cur.promotedFrom = null;

    if (!wasComplete && e.complete) cur.completeSince = now;
    if (wasComplete && !e.complete) {
      if (cur.replyEmitted) {
        pushEvent({ kind: 'invalidate', reason: 'regenerate', id: cur.key, index: cur.index, roundId: cur.roundId, sentId: S.send ? S.send.sentId : undefined });
        cancelSend('regenerate');
      }
      cur.completeSince = null;
    }

    cur.role = e.role;
    cur.speaker = e.speaker;
    cur.avatar = e.avatar || cur.avatar;
    cur.text = e.text;
    cur.dialogue = e.dialogue;
    cur.narration = e.narration;
    cur.loose = e.loose;
    cur.digest = e.digest;
    cur.isLocal = e.isLocal;
    cur.hasRegen = e.hasRegen;
    cur.complete = e.complete;
  }

  function evalOpening() {
    let lowest = null;
    for (const c of S.cache.values()) if (!lowest || c.index < lowest.index) lowest = c;
    if (S.openingKey && lowest && lowest.key === S.openingKey) {
      S.openingEntry = lowest;
      return;
    }
    S.openingKey = null;
    S.openingEntry = null;
    if (!lowest || lowest.role === 'user' || lowest.isLocal || !lowest.complete) return;
    if (lowest.index < 0 || lowest.index > 20) return;
    // 진짜 시작임을 증명: 그 앞의 모든 data-index가 intro-* / 구분선 같은 구조 행이어야 한다.
    // 화면에 처음 보인 말풍선이라는 사실만으로는 오프닝으로 보지 않는다.
    for (let j = 0; j < lowest.index; j++) if (!S.struct.has(j)) return;
    S.openingKey = lowest.key;
    S.openingEntry = lowest;
  }

  function evictCache() {
    if (S.cache.size <= CACHE_MAX) return;
    const victims = Array.from(S.cache.values())
      .filter((c) => c.key !== S.openingKey && !S.mounted.has(c.key))
      .sort((a, b) => a.index - b.index);
    for (const v of victims) {
      if (S.cache.size <= CACHE_KEEP) break;
      S.cache.delete(v.key);
      if (S.byIndex.get(v.index) === v.key) S.byIndex.delete(v.index);
    }
  }

  // ── 스냅샷 ────────────────────────────────────────────
  function snapshotBody() {
    const done = Array.from(S.cache.values()).filter((c) => c.complete);
    const recent = done
      .filter((c) => c.key !== S.openingKey)
      .sort((a, b) => a.index - b.index)
      .slice(-RECENT_MESSAGES)
      .map(rowOf);
    const visible = done
      .filter((c) => S.mounted.has(c.key))
      .sort((a, b) => a.index - b.index)
      .slice(-VISIBLE_MAX)
      .map(rowOf);
    return {
      type: 'FRAME_SYNC',
      documentEpoch: DOC_EPOCH,
      observationEpoch: S.epoch,
      frameUrl: location.href,
      plotTitle: getPlotTitle(),
      speakers: Array.from(S.speakers, ([name, avatar]) => ({ name, avatar })),
      messages: recent,
      opening: S.openingEntry && S.openingEntry.complete ? rowOf(S.openingEntry) : null,
      visible,
      headIndex: S.head,
      streaming: S.streaming,
      eventSeq: S.eventSeq,
      events: S.tail.map((ev) => ({ ...ev }))
    };
  }

  function flushIfChanged(force) {
    const body = snapshotBody();
    const sig = JSON.stringify(body);
    if (!force && sig === lastSig) return;
    lastSig = sig;
    sequence += 1;
    const snap = { ...body, sequence };
    try {
      const p = chrome.runtime.sendMessage(snap);
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch (_) {
      dispose(); // 확장이 다시 로드돼 이 스크립트가 고아가 됨
    }
  }

  function runScanAndFlush() {
    if (disposed) return;
    scan();
    flushIfChanged(false);
  }

  function scheduleScan() {
    if (disposed || scanTimer) return;
    scanTimer = setTimeout(() => { scanTimer = null; runScanAndFlush(); }, SCAN_THROTTLE_MS);
  }

  // ── 초안 주입 ─────────────────────────────────────────
  function findComposerTextarea() {
    const scoped = document.querySelectorAll('[data-testid="composer-input-box"] textarea[name="message"]');
    if (scoped.length === 1) return scoped[0];
    if (scoped.length > 1) return null;
    const bare = document.querySelectorAll('textarea[name="message"]');
    return bare.length === 1 ? bare[0] : null;
  }

  function writeValue(ta, value) {
    const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
    if (setter) setter.call(ta, value);
    else ta.value = value;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.dispatchEvent(new Event('change', { bubbles: true }));
    try { ta.scrollTop = 0; } catch (_) {}
  }

  function injectDraft(msg) {
    scan();
    const base = () => ({ documentEpoch: DOC_EPOCH, observationEpoch: S.epoch });
    const fail = (code, error, extra) => ({ ok: false, code, error, ...base(), ...(extra || {}) });

    if (msg.documentEpoch !== DOC_EPOCH || msg.observationEpoch !== S.epoch || msg.frameUrl !== location.href) {
      pendingOverwrite = null;
      return fail('stale-route', '대화 화면이 바뀌어 초안을 넣지 않았습니다. 다시 시도해 주세요.');
    }
    const next = typeof msg.text === 'string' ? msg.text : '';
    if (!next.trim()) return fail('empty-text', '넣을 문장이 비어 있습니다.');

    const ta = findComposerTextarea();
    if (!ta || !ta.isConnected) return fail('no-textarea', '채팅 입력창을 찾지 못했습니다.');
    if (ta.disabled || ta.readOnly) return fail('textarea-disabled', '채팅 입력창이 잠겨 있습니다.');
    if (S.streaming || sendLockState() === true) return fail('streaming', '캐릭터가 응답 생성 중입니다. 끝난 뒤 다시 눌러 주세요.');
    if (ta.maxLength > 0 && next.length > ta.maxLength) return fail('too-long', '입력창 글자 수 한도를 넘어 넣지 않았습니다.');

    const current = ta.value;
    const token = typeof msg.overwriteToken === 'string' ? msg.overwriteToken : '';
    let overwritten = false;

    if (token) {
      const pend = pendingOverwrite;
      pendingOverwrite = null; // 성공·실패와 관계없이 한 번만 쓴다
      if (!pend || pend.token !== token || nowMs() - pend.at > OVERWRITE_TTL_MS) {
        return fail('bad-token', '덮어쓰기 확인이 만료되었습니다. 입력창을 다시 확인해 주세요.', { recheck: true });
      }
      if (
        pend.el !== ta || pend.value !== current || pend.next !== next ||
        pend.doc !== DOC_EPOCH || pend.obs !== S.epoch || pend.url !== location.href
      ) {
        return fail('draft-changed', '확인하는 사이 입력창이 바뀌어 넣지 않았습니다. 다시 확인해 주세요.', {
          recheck: true,
          hasExistingDraft: current !== ''
        });
      }
      overwritten = true;
    } else {
      pendingOverwrite = null;
      if (current === next) {
        ta.focus({ preventScroll: true });
        const composer = document.querySelector('[data-testid="composer-input-box"]');
        const cr = composer ? composer.getBoundingClientRect() : null;
        const composerRect = cr ? { left: cr.left, top: cr.top, width: cr.width, height: cr.height } : null;
        return { ok: true, alreadyFilled: true, headIndex: S.head, eventSeq: S.eventSeq, composerRect, ...base() };
      }
      if (current !== '') {
        const t = makeId();
        pendingOverwrite = { token: t, el: ta, value: current, next, doc: DOC_EPOCH, obs: S.epoch, url: location.href, at: nowMs() };
        return fail('conflict', '입력창에 이미 작성 중인 글이 있습니다. 덮어쓸지 확인해 주세요.', {
          conflict: true,
          hasExistingDraft: true,
          overwriteToken: t
        });
      }
    }

    writeValue(ta, next);
    if (ta.value !== next) {
      if (overwritten) writeValue(ta, current);
      return fail('inject-failed', '입력창에 문장을 반영하지 못했습니다. 직접 붙여넣어 주세요.');
    }
    try {
      ta.focus({ preventScroll: true });
      ta.setSelectionRange(next.length, next.length);
    } catch (_) { /* 포커스 실패는 주입 성공과 무관 */ }
    const composer = document.querySelector('[data-testid="composer-input-box"]');
    const cr = composer ? composer.getBoundingClientRect() : null;
    const composerRect = cr ? { left: cr.left, top: cr.top, width: cr.width, height: cr.height } : null;
    return { ok: true, overwritten, headIndex: S.head, eventSeq: S.eventSeq, composerRect, ...base() };
  }

  // ── 메시지 / 관찰 연결 ────────────────────────────────
  // 제타 공식 '플러그인' 모달 다이얼로그가 열렸을 때만 기존 타일 옆에 '+' 진입 타일을 추가한다.
  function ensurePluginSheetTile() {
    if (disposed) return;
    const dialogs = document.querySelectorAll('[role="dialog"], [aria-modal="true"]');
    if (!dialogs.length) return;
    let anchor = null;
    for (const dlg of dialogs) {
      if (dlg.querySelector('[data-zdp-plugin-tile="1"]')) continue;
      if (typeof getComputedStyle === 'function') {
        const cs = getComputedStyle(dlg);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      }
      const buttons = dlg.querySelectorAll('button, [role="button"]');
      if (buttons.length < 2) continue;
      for (const btn of buttons) {
        const txt = (btn.innerText || btn.textContent || '').replace(/\s+/g, ' ').trim();
        if (txt === '휴대폰 몰래 보기' || txt === '핸드폰 엿보기') { anchor = btn; break; }
      }
      if (anchor) break;
      const hasPluginHeading = Array.from(dlg.querySelectorAll('h1, h2, h3')).some((h) => (h.textContent || '').trim() === '플러그인');
      if (!hasPluginHeading) continue;
      for (const btn of buttons) {
        const txt = (btn.innerText || btn.textContent || '').replace(/\s+/g, ' ').trim();
        if (/^(?:일기|메시지|제타그램|웹툰|유령 단톡방)$/.test(txt)) { anchor = btn; break; }
      }
      if (anchor) break;
    }
    if (!anchor || !anchor.parentElement) return;
    const container = anchor.parentElement;
    if (container.querySelector('[data-zdp-plugin-tile="1"]')) return;

    const tile = anchor.cloneNode(true);
    tile.setAttribute('data-zdp-plugin-tile', '1');
    tile.setAttribute('aria-label', '휴대폰 몰래 보기+');
    // 텍스트 노드를 '휴대폰 몰래 보기+'로 교체하고 아이콘에 보라 포인트 배지를 얹는다.
    const walker = document.createTreeWalker(tile, NodeFilter.SHOW_TEXT);
    let textNode = null;
    while (walker.nextNode()) {
      if (walker.currentNode.nodeValue && walker.currentNode.nodeValue.trim()) {
        textNode = walker.currentNode;
      }
    }
    if (textNode) textNode.nodeValue = '휴대폰 몰래 보기+';
    const iconWrap = tile.querySelector('div, span');
    if (iconWrap) {
      iconWrap.style.position = 'relative';
      iconWrap.style.boxShadow = '0 0 0 1.5px #7c67ff';
      const badge = document.createElement('span');
      badge.textContent = '+';
      badge.style.cssText = 'position:absolute;right:-3px;top:-3px;width:16px;height:16px;border-radius:999px;background:#7c67ff;color:#fff;font-size:11px;font-weight:800;display:grid;place-items:center;line-height:1;';
      iconWrap.appendChild(badge);
    }
    tile.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      chrome.runtime.sendMessage({ type: 'OPEN_PEEK_PANEL' }).catch(() => {});
    }, true);
    if (anchor.nextSibling) container.insertBefore(tile, anchor.nextSibling);
    else container.appendChild(tile);
  }

  function dispose() {
    disposed = true;
    if (observer) observer.disconnect();
    if (scanTimer) clearTimeout(scanTimer);
    if (stableTimer) clearTimeout(stableTimer);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;
    try {
      if (msg.type === 'GET_FRAME_STATE') {
        scan();
        sequence += 1;
        sendResponse({ ...snapshotBody(), sequence });
        return false;
      }
      if (msg.type === 'INJECT_DRAFT') {
        sendResponse(injectDraft(msg));
        return false;
      }
    } catch (err) {
      sendResponse({ ok: false, code: 'frame-error', error: String((err && err.message) || err) });
    }
    return false;
  });

  const observer = new MutationObserver(() => {
    ensurePluginSheetTile();
    scheduleScan();
  });
  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['disabled', 'aria-disabled', 'data-key', 'data-index']
  });
  window.addEventListener('hashchange', scheduleScan);
  window.addEventListener('popstate', scheduleScan);

  scan();
  ensurePluginSheetTile();
  flushIfChanged(true);
})();
