/**
 * Classic Content Script — zeta 휴대폰 몰래 보기+ 화면 템플릿 공장 (잠금·패턴·홈·4개 앱·캡처/설정 시트)
 * 순수 HTML 생성만 담당하며 DOM 조작이나 메시징을 수행하지 않는다.
 */
(() => {
  const {
    P,
    APPS,
    STOCK_APPS,
    G,
    appIconSvg,
    smudgeSvg,
    esc,
    br,
    sameDay,
    stampOf,
    firstLine,
    safeImgUrl
  } = globalThis.__ZDP_ICONS__;

  globalThis.__ZDP_CREATE_VIEWS__ = function createPanelViews(ctx) {
    const {
      ui,
      getEnterCls,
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
    } = ctx;

  const WP_AUTO = ['midnight', 'crimson', 'forest', 'dusk', 'sunset', 'obsidian'];
  function wallpaperThemeFor(owner) {
    const saved = String(ui.roomState?.wallpaper || '');
    if (saved && WP_AUTO.includes(saved)) return saved;
    const name = String(owner || ui.roomId || 'zeta');
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
    return WP_AUTO[(h >>> 0) % WP_AUTO.length];
  }

  function wallImgStyle(owner) {
    const av = safeImgUrl(getAvatarFor(owner));
    if (!av) return '';
    return ` style="--wp-img:url(${esc(JSON.stringify(av))})"`;
  }

  function wallpaperHtml(owner, dimLevel = 'lock') {
    if (dimLevel === 'home') {
      const st = wallImgStyle(owner);
      if (st) return `<div class="wall has-av wall-home"${st}></div><div class="wall-tint wall-tint-home"></div>`;
    }
    const theme = wallpaperThemeFor(owner);
    return `<div class="wall wall-pure wp-${esc(theme)} wall-${dimLevel}"></div>`;
  }

  function statusBarHtml(owner) {
    const tm = phoneTimeOf();
    return `
      <div class="sb">
        <span class="sb-owner">${esc(tm)}</span>
        <div class="sb-island"></div>
        <div class="sb-right">
          <span class="sb-sys">${G.sig}${G.wifi}${G.bat}</span>
        </div>
      </div>`;
  }

  function utilBarHtml(leftHtml = '', rightHtml = '') {
    return `
      <div class="util-bar">
        <div class="util-left">${leftHtml}</div>
        <div class="util-right">${rightHtml}</div>
      </div>`;
  }

  function speakerBarHtml(owner) {
    const list = speakerList();
    if (list.length <= 1) return '';
    return `
      <div class="spk-bar">
        ${list.map((sp) => `
          <button class="spk-chip ${sp.name === owner ? 'on' : ''}" data-action="pick-speaker" data-speaker="${esc(sp.name)}">
            ${safeImgUrl(sp.avatar) ? `<img class="spk-av" src="${esc(safeImgUrl(sp.avatar))}" alt=""/>` : ''}
            <span>${esc(sp.name)}</span>
          </button>
        `).join('')}
      </div>`;
  }

  function renderBanners() {
    let html = '';
    if (ui.error) {
      html += `
        <div class="banner err">
          <div class="bn-txt">${esc(ui.error)}</div>
          <div class="bn-row">
            <button class="bn-btn violet" data-action="peek">다시 시도</button>
            <button class="bn-btn ghost" data-action="options">연결 설정</button>
          </div>
        </div>`;
    }
    const ap = ui.roomState?.activeProbe;
    if (ap?.status === 'confirm_edit') {
      html += `
        <div class="banner warn">
          <div class="bn-txt">떠보기 문장을 고쳐서 보내셨어요. 이어지는 답장을 이 기록에 연결할까요?</div>
          <div class="bn-row">
            <button class="bn-btn violet" data-action="confirm-edit">반응 연결</button>
            <button class="bn-btn ghost" data-action="cancel-probe">연결 안 함</button>
          </div>
        </div>`;
    }
    return html;
  }

  // --- 비현대 세계관 경계 시트 (이 방에만 적용) ---
  function renderBoundarySheet() {
    return `
      <section class="boundary-sheet" style="position:relative" aria-label="zeta 휴대폰 몰래 보기+ 안내">
        <header class="bs-head">
          <span class="bs-title">휴대폰 몰래 보기+</span>
          <div class="bs-actions">
            <button class="bs-ico" data-action="options" title="연결 설정">${G.settings}</button>
            <button class="bs-ico" data-action="collapse" title="패널 접기">${G.minus}</button>
          </div>
        </header>
        <div class="bs-body">
          <div class="bs-icon">${G.phoneOff}</div>
          <h2 class="bs-h">스마트폰이 어울리지 않는 세계관으로 보여요</h2>
          <p class="bs-p">몰입을 해치지 않도록 스마트폰이 자연스러운 대화에서만 자동으로 켜집니다.</p>
          <p class="bs-sub">이 방에서도 써 보고 싶으시면 아래 버튼으로 직접 열어 주세요. 다른 방에는 적용되지 않습니다.</p>
          <button class="bs-cta" data-action="force-modern">${G.phoneMini}<span>이 방에서 핸드폰 열어보기</span></button>
          <button class="bs-close" data-action="collapse">닫기</button>
        </div>
        ${renderInSheet()}
      </section>`;
  }

  function topRightControlsHtml() {
    const isOpen = Boolean(ui.sheet);
    const sliders = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#b9adff" stroke-width="2.3" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/></svg>';
    return `
      <button class="zc-demo${isOpen ? ' is-open' : ''}" data-action="open-sheet" data-sheet="settings" aria-haspopup="dialog" aria-expanded="${isOpen ? 'true' : 'false'}">${sliders}<span>시연용 설정</span></button>
      <button class="zc${isOpen ? ' is-open' : ''}" data-action="open-sheet" data-sheet="settings" title="설정" aria-label="설정" aria-haspopup="dialog" aria-expanded="${isOpen ? 'true' : 'false'}">${G.settings}</button>`;
  }

  // --- Stage 1: 잠금 화면 ---
  function renderLock(owner) {
    const empty = ui.messageCount <= 0 && !ui.hasOpening && !ownerEditions().length;
    const list = speakerList();
    const dockSpeakers = list.length ? list : (owner ? [{ name: owner, avatar: getAvatarFor(owner) }] : []);
    const hasPin = /^\d{4}$/.test(String(ui.roomState?.passcode || ''));
    const theme = wallpaperThemeFor(owner);
    const teaser = lockTeaserOf();

    return `
      <div class="view lk lk-official${getEnterCls()}">
        ${wallpaperHtml(owner, 'lock')}
        ${statusBarHtml(owner)}
        ${utilBarHtml(
          `<button class="zc" data-action="collapse" title="닫기" aria-label="닫기">${G.closeX}</button>`,
          topRightControlsHtml()
        )}
        <div class="lk-q-title">누구의 휴대폰을 볼까요?</div>
        <button class="lk-mini-phone wp-${esc(theme)}" data-action="open-pattern" ${empty ? 'disabled' : ''}>
          <span class="lk-mini-island" aria-hidden="true"></span>
          <span class="lk-mini-lock">${G.lock}</span>
          <span class="lk-mini-date">${esc(phoneDateOf())}</span>
          <span class="lk-mini-time">${esc(phoneTimeOf())}</span>
          ${teaser ? `<span class="lk-teaser" aria-hidden="true"><span class="lk-ts-top"><span>${esc(teaser.app)}</span><span>${esc(teaser.when)}</span></span><span class="lk-ts-body">${esc(teaser.body)}</span></span>` : ''}
          <span class="lk-mini-cta">${G.up}<span>${empty ? '대화 후 열 수 있어요' : (hasPin ? '암호로 열기' : '위로 밀어서 열기')}</span></span>
          <span class="lk-mini-bar" aria-hidden="true"></span>
        </button>
        ${renderBanners()}
        <div class="lk-av-dock">
          ${dockSpeakers.map((sp) => `
            <button class="lk-av-item ${sp.name === owner ? 'on' : ''}" data-action="pick-speaker" data-speaker="${esc(sp.name)}">
              <span class="lk-av-ring">${safeImgUrl(sp.avatar) ? `<img src="${esc(safeImgUrl(sp.avatar))}" alt="${esc(sp.name)}"/>` : esc(sp.name.slice(0, 1))}</span>
              <span class="lk-av-name">${esc(sp.name)}</span>
            </button>
          `).join('')}
        </div>
        <div class="hi"></div>
      </div>`;
  }

  // --- Stage 2: 3x3 지문 패턴 잠금 ---
  function renderPattern(owner) {
    const pin = String(ui.roomState?.passcode || '');
    if (/^\d{4}$/.test(pin) && !ui.pinUsePattern) {
      const hint = ui.roomState?.passcodeHint || '대화에 나온 날짜 4자리';
      const dots = Array.from({ length: 4 }, (_, i) => `<span class="pin-dot ${i < ui.pinInput.length ? 'on' : ''}"></span>`).join('');
      const keys = ['1','2','3','4','5','6','7','8','9','','0','del'];
      return `
        <div class="view pt${getEnterCls()}">
          ${wallpaperHtml(owner, 'pattern')}
          ${statusBarHtml(owner)}
          <div class="pt-head">
            ${G.lockBig}
            <div class="pt-title">암호가 설정되어 있어요</div>
            <div class="pt-cap ${ui.pinFail ? 'bad' : ''}">${ui.pinFail ? `암호가 달라요 · 힌트: ${esc(hint)}` : `힌트 · ${esc(hint)}`}</div>
            <div class="pin-dots ${ui.pinFail ? 'shake' : ''}">${dots}</div>
          </div>
          <div class="pin-pad">
            ${keys.map((k) => {
              if (!k) return '<span class="pin-sp"></span>';
              if (k === 'del') return '<button class="pin-key fn" data-action="pin-del" aria-label="지우기">⌫</button>';
              return `<button class="pin-key" data-action="pin-key" data-digit="${k}">${k}</button>`;
            }).join('')}
          </div>
          <div class="pt-foot">
            <button class="pt-skip" data-action="switch-to-pattern">패턴으로 풀기</button>
            <button data-action="to-lock">취소</button>
          </div>
          <div class="hi"></div>
        </div>`;
    }
    const seq = patternForRoom();
    const dots = Array.from({ length: 9 }, (_, i) => {
      const p = P(i);
      return `<div class="dot" data-i="${i}" style="left:${p.x}px;top:${p.y}px"><i></i></div>`;
    }).join('');
    return `
      <div class="view pt${getEnterCls()}">
        ${wallpaperHtml(owner, 'pattern')}
        ${statusBarHtml(owner)}
        <div class="pt-head">
          ${G.lockBig}
          <div class="pt-title">패턴을 그려 잠금을 해제하세요</div>
          <div class="pt-cap" id="pt-cap">화면에 남은 지문 흔적을 따라 그어보세요</div>
        </div>
        <div class="pt-grid-wrap">
          <div class="pt-grid" id="pt-grid">
            ${smudgeSvg(seq)}
            <svg class="lines" viewBox="0 0 264 264"><path id="pt-line" d=""/></svg>
            ${dots}
          </div>
        </div>
        <div class="pt-foot">
          ${ui.patternFails >= 1 ? '<button class="pt-skip" data-action="skip-pattern">패턴 건너뛰기</button>' : '<span></span>'}
          <button data-action="to-lock">취소</button>
        </div>
        <div class="hi"></div>
      </div>`;
  }

  // --- Stage 3: 홈 화면 ---
  function renderHome(owner) {
    const stale = hasNewTurns();
    const hasAny = ownerEditions().length > 0;
    const latestPeekId = latestOwnerEdition()?.peekId || null;

    return `
      <div class="view hm${getEnterCls()}">
        ${wallpaperHtml(owner, 'home')}
        ${statusBarHtml(owner)}
        ${utilBarHtml(
          `<button class="zc" data-action="to-lock" title="잠그기" aria-label="잠그기">${G.closeX}</button>`,
          topRightControlsHtml()
        )}
        <div class="hm-head">
          <div class="hm-time">${esc(phoneTimeOf())}</div>
          <div class="hm-date">${esc(phoneDateOf())} · ${esc(owner)}의 핸드폰</div>
          ${speakerBarHtml(owner)}
        </div>
        <div class="stock-grid" aria-hidden="true">
          ${STOCK_APPS.map(([ic, label]) => `
            <div class="app-ic stock">
              <div class="ic-box">${appIconSvg(ic, phoneDateParts())}</div>
              <span class="ic-lbl">${esc(label)}</span>
            </div>
          `).join('')}
        </div>
        ${renderBanners()}
        <div class="tray">
          <div class="tray-head">
            <span class="tray-brand">${G.plusS}<span>휴대폰 몰래 보기+</span></span>
            <span class="tray-sub">확장 앱 4</span>
          </div>
          <div class="tray-grid">
            ${APPS.map((app) => {
              const list = entriesFor(app.id);
              const fresh = list.filter((e) => e.current || (latestPeekId && e.peekId === latestPeekId)).length;
              const unseen = fresh && !isAppSeen(app.id);
              const replyDot = Boolean(ui.replyReady && (!ui.replyReady.app || ui.replyReady.app === app.id));
              const staleDot = Boolean(stale && hasAny);
              const dotHtml = (unseen || replyDot || staleDot)
                ? '<i class="ndot" aria-label="새 흔적"></i>'
                : '';
              return `
                <button class="app-ic ours" data-action="open-app" data-app="${app.id}">
                  <div class="ic-box md">${appIconSvg(app.ic)}${dotHtml}</div>
                  <span class="ic-lbl">${esc(app.name)}</span>
                </button>`;
            }).join('')}
          </div>
        </div>
        ${ui.loading ? `
          <div class="loading-cover">
            <div class="spinner"></div>
            <div class="ld-title">${esc(owner)}의 흔적을 불러오는 중이에요</div>
            <div class="ld-sub">방금 대화 맥락으로 ZPT·시크릿 탭·메시지+·메모+를 정리합니다</div>
          </div>` : ''}
        <div class="hi"></div>
      </div>`;
  }

  // --- Stage 4A: ZPT (실제 iOS ChatGPT 1:1 — 좌상단 메뉴, 중앙 ZPT 필, 우상단 유리 알약, 하단 + & 흰색 보이스 버튼) ---
  function renderZptApp(owner, entry, list) {
    const turns = Array.isArray(entry.turns) && entry.turns.length
      ? entry.turns
      : [{ role: 'user', text: entry.body || entry.preview }];
    return `
      <div class="ios-bar">
        <button class="gl-cir" data-action="toggle-zpt-drawer" title="이전 대화" aria-label="이전 대화">${G.menu2}</button>
        <button class="zpt-head-pill" data-action="toggle-zpt-drawer" title="이전 대화 열기"><span>ZPT</span>${G.chevR}</button>
        <div class="gl-pill zpt-top-pill">
          <span class="gl-seg dim" aria-hidden="true">${G.compose}</span>
          <button class="gl-seg" data-action="to-home" title="홈으로" aria-label="홈으로">${G.homeIc}</button>
        </div>
      </div>
      <div class="ap-scroll zpt-scroll" data-scroll="main">
        <div class="zpt-stamp">${esc(whenOf(entry) || stampOf(entry.createdAt))}</div>
        <div class="zpt-thread">
          ${turns.map((t) => (t.role === 'user'
            ? `<div class="zpt-u">${br(t.text)}</div>`
            : `<div class="zpt-a">
                <div class="zpt-a-txt">${br(t.text)}</div>
                <div class="zpt-act-row" aria-hidden="true"><span>${G.copy}</span><span>${G.vol}</span><span>${G.share}</span><span>${G.dots}</span></div>
              </div>`)).join('')}
        </div>
      </div>
      <div class="zpt-comp-wrap" aria-hidden="true">
        <span class="zpt-comp-plus">${G.plus}</span>
        <div class="zpt-comp">
          <span class="zpt-comp-ph">무엇이든 물어보세요</span>
          <span class="zpt-comp-ic">${G.mic}</span>
          <span class="zpt-comp-wave">${G.wave}</span>
        </div>
      </div>
      ${ui.zptDrawerOpen ? `
        <div class="zpt-drawer-backdrop" data-action="toggle-zpt-drawer">
          <div class="zpt-drawer" data-stop="1">
            <div class="zpt-dr-nav">
              <div class="zpt-dr-top">${G.sparkViolet}<span>ZPT</span></div>
              <button class="zpt-dr-top" data-action="to-home">${G.homeIc}<span>홈</span></button>
              <div class="zpt-dr-top dim">${G.grid4}<span>더 보기</span></div>
            </div>
            <div class="zpt-dr-sec">채팅</div>
            <div class="zpt-dr-list" data-scroll="drawer">
              ${list.map((e) => `
                <button class="zpt-dr-item ${e.entryId === entry.entryId ? 'on' : ''}" data-action="zpt-open" data-entry="${esc(e.entryId)}">
                  <span>${esc(e.title)}</span>
                  <small>${esc(whenOf(e))}</small>
                </button>
              `).join('')}
            </div>
            <div class="zpt-dr-foot" aria-hidden="true">
              <div class="zpt-dr-searchbar">
                <span class="zpt-dr-srch">${G.search}</span>
                <span>검색</span>
                <span class="zpt-dr-init">${esc(owner.slice(0, 1))}</span>
              </div>
              <span class="zpt-dr-compose">${G.compose}</span>
            </div>
          </div>
        </div>` : ''}`;
  }

  function renderHistoryRows(list) {
    const q = ui.historyQuery.trim().toLowerCase();
    const rows = q
      ? list.filter((e) => `${e.title} ${e.domain || ''}`.toLowerCase().includes(q))
      : list;
    if (!rows.length) {
      return `<div class="hist-empty">${q ? '일치하는 기록이 없어요.' : '저장된 일반 방문 기록이 없어요.'}</div>`;
    }
    return rows.map((e) => {
      const dom = String(e.domain || '').trim();
      const isWeb = dom && dom !== 'zearch.io';
      return `
        <button class="hist-row" data-action="zr-history-item">
          <span class="hist-ic">${G.clock}</span>
          <div class="hist-mid">
            <div class="hist-t">${esc(e.title)}</div>
            <div class="hist-sub">${esc(isWeb ? dom : '일반 검색')}</div>
          </div>
          <span class="hist-tm">${esc(e.when || '어제')}</span>
        </button>`;
    }).join('');
  }

  // --- Stage 4B: 시크릿 탭 (실제 iOS Chrome 1:1 — 상단 시크릿/일반기록 세그먼트 단일 전환, 시크릿 기록 비저장) ---
  function relatedSecretQueries(entry, list, limit = 4) {
    const curTitle = String(entry.title || '').trim();
    const out = [];
    const seen = new Set(curTitle ? [curTitle] : []);
    const words = curTitle.split(/\s+/).filter(Boolean);
    if (words.length >= 3) {
      const candidates = [
        words.slice(1).join(' '),
        words.slice(0, -1).join(' '),
        words.slice(-2).join(' '),
        words.slice(0, 2).join(' ')
      ];
      for (const q of candidates) {
        if (q.length >= 4 && !seen.has(q)) {
          out.push({ q });
          seen.add(q);
        }
      }
    } else if (words.length === 2) {
      const postWords = String(entry.postTitle || '').trim().split(/\s+/).filter(Boolean);
      if (postWords.length >= 2) {
        const q = postWords.slice(0, 3).join(' ');
        if (q.length >= 4 && !seen.has(q)) {
          out.push({ q });
          seen.add(q);
        }
      }
    }
    return out.slice(0, limit);
  }

  function renderSecretApp(entry, list) {
    const latestPeekId = latestOwnerEdition()?.peekId || null;
    const openTabs = list.filter((e) => e.current);
    const baseTabs = openTabs.length
      ? openTabs
      : (latestPeekId ? list.filter((e) => e.peekId === latestPeekId) : list.slice(0, 3));
    const closedPool = baseTabs.filter((e) => e.closedTab && !isTabRestored(e.entryId));
    const visibleTabs = baseTabs.filter((e) => !(e.closedTab && !isTabRestored(e.entryId)));
    const normHist = normalHistoryList();

    if (ui.secretView === 'detail' || ui.detail.secret) {
      const aiLead = String(entry.preview || '').trim() || String(entry.body || '').trim();
      const aiSub = String(entry.body || '').trim();
      const domain = String(entry.domain || 'zearch.io').trim() || 'zearch.io';
      const snippet = aiSub && aiSub !== aiLead ? aiSub : '';
      const rel = relatedSecretQueries(entry, list, 4);
      const relHtml = rel.map((r) => `
        <button class="zr-rel-row" data-action="zr-suggest">
          <i>${G.search}</i>
          <span>${esc(r.q)}</span>
          <em class="zr-rel-arr">${G.chevR}</em>
        </button>`).join('');
      return `
        <div class="zr-top">
          <span class="zr-inc-cir">${G.mask}</span>
          <span class="zr-dom">${esc(domain)}</span>
          <span class="zr-sh" aria-hidden="true">${G.share}</span>
        </div>
        <div class="ap-scroll zr-scroll" data-scroll="main">
          <div class="zr-brand-row">
            <span class="zr-menu" aria-hidden="true">${G.menu3}</span>
            <span class="zr-logo"><b>Z</b>earch</span>
            <span class="zr-login" aria-hidden="true">로그인</span>
          </div>
          <div class="zr-searchbar">
            <span class="zr-s-ic">${G.search}</span>
            <span class="zr-s-q">${esc(entry.title)}</span>
            <span class="zr-s-mic">${G.mic}</span>
          </div>
          <div class="zr-tabs" aria-hidden="true">
            <span>AI 모드</span>
            <span class="on">전체</span>
            <span>이미지</span>
            <span>동영상</span>
            <span>도서</span>
            <span>뉴스</span>
          </div>
          <div class="zr-ai">
            <div class="zr-ai-hd">${G.aiStar}<span>AI 개요</span></div>
            <p class="zr-ai-p"><mark class="zr-hl">${esc(aiLead)}</mark></p>
            ${snippet ? `<p class="zr-ai-p sub">${esc(snippet)}</p>` : ''}
            <div class="zr-more" aria-hidden="true"><span>더보기</span>${G.chevD}</div>
          </div>
          <div class="zr-post">
            <div class="zr-post-meta">
              <span class="zr-post-ic">${esc(domain[0]?.toUpperCase() || 'Z')}</span>
              <div>
                <div class="zr-post-src">${esc(domain)}</div>
                <div class="zr-post-sub">${esc(whenOf(entry))}</div>
              </div>
            </div>
            <div class="zr-post-t">${esc(entry.postTitle || entry.title)}</div>
            <div class="zr-post-sn">${esc(snippet || aiLead)}</div>
          </div>
          ${rel.length ? `<div class="zr-sec-h">관련 검색어</div><div class="zr-rel-list">${relHtml}</div>` : ''}
        </div>
        <div class="zr-foot">
          <button class="zr-f-btn" data-action="close-detail" title="돌아가기" aria-label="돌아가기">${G.arrowLeft}</button>
          <span class="zr-inc-pill">${G.mask}<span>시크릿 모드</span></span>
          <button class="zr-f-btn" data-action="to-secret-tabs" title="시크릿 탭 목록"><i class="chr-cnt">${visibleTabs.length || 1}</i></button>
        </div>`;
    }

    const segBar = (activeMode) => `
      <div class="ios-bar">
        <span class="bar-sp"></span>
        <div class="chr-seg" role="tablist" aria-label="브라우저 탭 전환">
          <button class="chr-seg-btn ${activeMode === 'tabs' ? 'on' : ''}" role="tab" aria-selected="${activeMode === 'tabs'}" data-action="to-secret-tabs" title="시크릿 탭" aria-label="시크릿 탭">${G.mask}</button>
          <button class="chr-seg-btn ${activeMode === 'history' ? 'on' : ''}" role="tab" aria-selected="${activeMode === 'history'}" data-action="open-secret-history" title="일반 방문 기록" aria-label="일반 방문 기록">${G.clock}</button>
        </div>
        <button class="gl-done" data-action="to-home">완료</button>
      </div>`;

    if (ui.secretView === 'history') {
      return `
        ${segBar('history')}
        <div class="ap-scroll hist-scroll" data-scroll="main">
          <h1 class="zt-h1">방문 기록</h1>
          <div class="hist-inc-note">${G.mask}<span>시크릿 탭에서 검색한 내용은 여기에 저장되지 않아요</span></div>
          <div class="hist-search">
            <span class="zr-s-ic">${G.search}</span>
            <input class="hist-inp" type="text" data-action="history-filter" placeholder="일반 방문 기록 검색" value="${esc(ui.historyQuery)}" />
          </div>
          <div class="zt-card">${renderHistoryRows(normHist)}</div>
        </div>`;
    }

    return `
      ${segBar('tabs')}
      <div class="ap-scroll chr-scroll" data-scroll="main">
        <div class="chr-grid">
          ${visibleTabs.map((e) => {
            const sn = String(e.body || '').trim();
            const isRestored = Boolean(e.closedTab && isTabRestored(e.entryId));
            return `
            <button class="chr-card ${e.entryId === entry.entryId ? 'active' : ''}${isRestored ? ' restored' : ''}" data-action="open-entry" data-from="tabs" data-entry="${esc(e.entryId)}">
              <div class="chr-card-hd">
                <span class="chr-card-ic">${G.mask}</span>
                <span class="chr-card-t">${esc(e.title)}</span>
                ${isRestored ? '<span class="chr-rest-tag">복원됨</span>' : `<span class="chr-card-x" aria-hidden="true">${G.closeX}</span>`}
              </div>
              <div class="chr-card-bd">
                <div class="chr-mini-top">
                  <span class="chr-mini-logo"><i>Z</i>earch</span>
                  <span class="chr-mini-login">로그인</span>
                </div>
                <div class="chr-mini-bar"><span>${esc(e.title)}</span></div>
                <div class="chr-mini-tabs" aria-hidden="true"><span>AI 모드</span><span class="on">전체</span><span>이미지</span><span>뉴스</span></div>
                <div class="chr-mini-res">
                  <div class="chr-mini-ai">${G.aiStar}<span>AI 개요</span></div>
                  <div class="chr-mini-hl">${esc(e.preview || e.body)}</div>
                  ${sn && sn !== e.preview ? `<div class="chr-mini-sn">${esc(sn)}</div>` : ''}
                  <div class="chr-mini-post">${esc(e.postTitle || e.title)}</div>
                  <div class="chr-skel" aria-hidden="true"><span></span><span class="w70"></span><span></span><span class="w70"></span></div>
                </div>
              </div>
            </button>`;
          }).join('')}
        </div>
      </div>
      <div class="chr-foot-clean">
        ${closedPool.length
          ? `<button class="chr-restore-btn" data-action="restore-closed-tab" data-entry="${esc(closedPool[0].entryId)}">${G.refresh}<span>방금 닫은 탭 ${closedPool.length}개 다시 열기</span></button>`
          : `<span class="chr-inc-note">${G.mask}<span>시크릿 탭 ${visibleTabs.length}개 · 방문 기록에 남지 않음</span></span>`}
      </div>`;
  }

  // --- Stage 4C: 메시지+ (방 목록 <-> 작성 중인 방 + 올라온 한글 키보드) ---
  function renderDraftApp(entry, list) {
    if (!ui.detail.draft) {
      return `
        <div class="ios-bar">
          <button class="gl-cir" data-action="to-home" title="홈으로" aria-label="홈으로">${G.back}</button>
          <span></span>
          <span class="bar-sp"></span>
        </div>
        <div class="ap-scroll ml-scroll" data-scroll="main">
          <div class="nl-big-t">메시지</div>
          <div class="ios-srch" aria-hidden="true">${G.search}<span>검색</span></div>
          <div class="ml-list">
            ${list.map((e) => {
              const name = e.contact || e.title;
              return `
              <button class="ml-row ${e.entryId === entry.entryId ? 'rep' : ''}" data-action="open-entry" data-entry="${esc(e.entryId)}">
                <div class="ml-av ${e.primary ? 'violet' : ''}">${esc(name.slice(0, 1))}</div>
                <div class="ml-mid">
                  <div class="ml-top">
                    <span class="ml-name">${esc(name)}</span>
                    <span class="ml-tm">${esc(whenOf(e))} ${G.chevR}</span>
                  </div>
                  <div class="ml-prev">
                    ${e.primary ? '<span class="ml-tag">작성 중</span>' : ''}
                    <span>${esc(e.preview || firstLine(e.body))}</span>
                  </div>
                </div>
              </button>`;
            }).join('')}
          </div>
        </div>`;
    }

    const name = entry.contact || entry.title;
    const exchange = Array.isArray(entry.exchange) ? entry.exchange : [];
    return `
      <div class="ios-bar">
        <button class="gl-cir" data-action="close-detail" title="메시지 목록" aria-label="메시지 목록">${G.back}</button>
        <div class="dr-nav-pill">
          <span class="dr-nav-av ${entry.primary ? 'violet' : ''}">${esc(name.slice(0, 1))}</span>
          <span class="dr-nav-name">${esc(name)}</span>
        </div>
        <span class="bar-sp"></span>
      </div>
      <div class="ap-scroll dr-scroll" data-scroll="main">
        <div class="dr-thread">
          <div class="dr-date">${esc(whenOf(entry) || '오늘')}</div>
          ${exchange.map((m) => `<div class="${m.from === 'other' ? 'dr-recv' : 'dr-sent'}">${br(m.text)}</div>`).join('')}
        </div>
      </div>
      ${entry.primary ? `<div class="dr-draft-wrap">
        <div class="dr-pill">
          <div class="dr-pill-body">${esc(entry.body)}<span class="dr-caret"></span></div>
          <span class="dr-fake-send" aria-hidden="true">${G.arrowUp}</span>
        </div>
      </div>${renderIosKeyboard()}` : ''}`;
  }

  function renderIosKeyboard() {
    const r1 = ['ㅂ','ㅈ','ㄷ','ㄱ','ㅅ','ㅛ','ㅕ','ㅑ','ㅐ','ㅔ'];
    const r2 = ['ㅁ','ㄴ','ㅇ','ㄹ','ㅎ','ㅗ','ㅓ','ㅏ','ㅣ'];
    const r3 = ['ㅋ','ㅌ','ㅊ','ㅍ','ㅠ','ㅜ','ㅡ'];
    const shiftIc = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l8 8h-5v7H9v-7H4l8-8z"/></svg>';
    const delIc = '<svg width="15" height="13" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3H21a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 21 17H8.5L2 10l6.5-7z"/><path d="M12 7.5l5 5M17 7.5l-5 5"/></svg>';
    const globeIc = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18"/></svg>';
    return `
      <div class="ios-kbd" aria-hidden="true">
        <div class="kbd-row">${r1.map((k) => `<span class="kbd-k">${k}</span>`).join('')}</div>
        <div class="kbd-row kbd-r2">${r2.map((k) => `<span class="kbd-k">${k}</span>`).join('')}</div>
        <div class="kbd-row">
          <span class="kbd-k kbd-fn">${shiftIc}</span>
          ${r3.map((k) => `<span class="kbd-k">${k}</span>`).join('')}
          <span class="kbd-k kbd-fn">${delIc}</span>
        </div>
        <div class="kbd-row kbd-r4">
          <span class="kbd-k kbd-fn kbd-num">123</span>
          <span class="kbd-k kbd-fn kbd-gl">${globeIc}</span>
          <span class="kbd-k kbd-sp">스페이스</span>
          <span class="kbd-k kbd-ret">보내기</span>
        </div>
      </div>`;
  }

  function formatMemoBody(text) {
    return esc(text)
      .replace(/~~([^~\n]+)~~/g, '<del class="mm-del">$1</del>')
      .replace(/\n/g, '<br/>');
  }

  // --- Stage 4D: 메모+ (목록 <-> 본문, 지난 메모도 실제로 열린다) ---
  function renderMemoApp(entry, list) {
    if (!ui.detail.memo) {
      const now = new Date();
      const today = list.filter((e) => e.createdAt && sameDay(new Date(e.createdAt), now));
      const older = list.filter((e) => !today.includes(e));
      const row = (e) => {
        const isLocked = Boolean(e.locked && !isMemoUnlocked(e.entryId));
        const previewTxt = isLocked ? '잠겨 있음' : String(e.preview || firstLine(e.body)).replace(/~~/g, '');
        return `
        <button class="nl-item ${e.entryId === entry.entryId ? 'rep' : ''}${isLocked ? ' locked' : ''}" data-action="open-entry" data-entry="${esc(e.entryId)}">
          <div class="nl-it-top">
            <span class="nl-it-t">${isLocked ? `<i class="nl-lock-ic">${G.lock}</i>` : ''}${esc(e.title)}</span>
            ${e.entryId === entry.entryId ? '<span class="nl-dot"></span>' : ''}
          </div>
          <div class="nl-it-sub"><b>${esc(whenOf(e))}</b><span>${esc(previewTxt)}</span></div>
        </button>`;
      };
      return `
        <div class="ios-bar">
          <button class="gl-cir" data-action="to-home" title="홈으로" aria-label="홈으로">${G.back}</button>
          <span></span>
          <span class="bar-sp"></span>
        </div>
        <div class="ap-scroll nl-scroll" data-scroll="main">
          <div class="nl-big-t">메모</div>
          <div class="ios-srch" aria-hidden="true">${G.search}<span>검색</span></div>
          ${today.length ? `<div class="nl-sec">오늘</div><div class="nl-group">${today.map(row).join('')}</div>` : ''}
          ${older.length ? `<div class="nl-sec">이전</div><div class="nl-group">${older.map(row).join('')}</div>` : ''}
        </div>
        <div class="nl-foot" aria-hidden="true">
          <span></span>
          <span class="nl-cnt">${list.length}개의 메모</span>
          <span class="nl-comp">${G.compose}</span>
        </div>`;
    }

    const isLocked = Boolean(entry.locked && !isMemoUnlocked(entry.entryId));
    return `
      <div class="ios-bar">
        <button class="gl-cir nl-back-gold" data-action="close-detail" title="메모 목록" aria-label="메모 목록">${G.back}</button>
        <span></span>
        <div class="gl-pill" aria-hidden="true">
          <span class="gl-seg">${G.share}</span>
          <span class="gl-seg">${G.dots}</span>
        </div>
      </div>
      ${isLocked ? `
        <div class="mm-lock-view">
          <div class="mm-lock-badge">${G.lockBig}</div>
          <div class="mm-lock-t">이 메모는 잠겨 있습니다</div>
          <div class="mm-lock-s">폰 잠금과 같은 암호예요 · 눌러서 바로 열 수 있어요</div>
          <button class="mm-unlock-btn" data-action="unlock-memo" data-entry="${esc(entry.entryId)}">메모 잠금 해제</button>
        </div>` : `
        <div class="ap-scroll mm-scroll" data-scroll="main">
          <div class="mm-date">${esc(whenOf(entry) || stampOf(entry.createdAt))}</div>
          <div class="mm-title">${entry.locked ? `<i class="nl-lock-ic open">${G.lockOpen}</i>` : ''}${esc(entry.title)}</div>
          <div class="mm-body">${formatMemoBody(entry.body)}</div>
        </div>`}
      <div class="mm-foot" aria-hidden="true">
        <div class="gl-pill mm-tools">
          <span class="gl-seg">${G.checklist}</span>
          <span class="gl-seg">${G.clip}</span>
          <span class="gl-seg">${G.pen}</span>
        </div>
        <span class="gl-cir">${G.compose}</span>
      </div>`;
  }

  // --- 캡처 대상: 상세면 열린 항목, 목록이면 선택 표시가 붙은 대표 항목 ---
  function captureTarget() {
    if (ui.stage !== 'app') return null;
    if (ui.activeApp === 'secret' && ui.secretView === 'history') return null;
    const rep = representative(ui.activeApp);
    if (rep && rep.app === 'memo' && rep.locked && !isMemoUnlocked(rep.entryId)) return null;
    return rep;
  }

  function snapLabel(entry) {
    if (!entry) return '화면 캡처';
    if (entry.app === 'zpt') return `ZPT · ${entry.title}`;
    if (entry.app === 'secret') return `Zearch · ${entry.title}`;
    if (entry.app === 'draft') return `메시지 · ${entry.contact || entry.title}`;
    return `메모 · ${entry.title}`;
  }

  // --- 폰 안쪽 왼쪽 사이드 캡처 버튼 (찍을 수 있는 미반영 본문 화면이면 보라, 목록·반영 직후·완료 항목은 회색) ---
  function isSideCapHot(entry) {
    if (!entry) return false;
    const inDetail = ui.activeApp === 'zpt'
      || (ui.activeApp === 'secret' ? ui.secretView === 'detail' : Boolean(ui.detail[ui.activeApp]));
    if (!inDetail) return false;
    if (entry.app === 'memo' && entry.locked && !isMemoUnlocked(entry.entryId)) return false;
    return canProbe(entry) && probeStatus(entry) === 'idle';
  }

  function renderSideCap() {
    if (ui.stage !== 'app' || ui.snap || ui.zptDrawerOpen) return '';
    const target = captureTarget();
    if (!target) return '';
    const hot = isSideCapHot(target);
    return `
      <button class="side-cap${hot ? ' on' : ''}" data-action="capture-screen"
              aria-label="이 화면 찍어서 말 걸기" title="이 화면 찍어서 말 걸기">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="2.2"
             stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 8.5A2 2 0 0 1 6 6.5h1.8l1.4-2h5.6l1.4 2H18a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/>
          <circle cx="12" cy="12.6" r="3.4"/>
          <circle class="lf" cx="17" cy="9.4" r=".9" stroke="none"/>
        </svg>
      </button>`;
  }

  function renderInSheet() {
    if (!ui.sheet) return '';
    const mode = ui.refreshMode === 'instant' ? 'instant' : 'natural';
    const canRefresh = Boolean(ui.roomId && currentTargetSpeaker() && !ui.loading && !ui.silentLoading && !isNonModernRoom());
    const activeP = ui.sheetProvider || ui.provider || 'proxy';
    const keyFrameUrl = (p) => {
      try { return chrome.runtime.getURL(`key-field.html?p=${p}`); } catch { return ''; }
    };
    const keyBlock = (p) => {
      if (activeP !== p) return '';
      const url = keyFrameUrl(p);
      return `
        <div class="keyrow">${url ? `<iframe class="keyframe" title="개인 키 입력" src="${esc(url)}"></iframe>` : ''}</div>`;
    };
    const savedBadge = (p) => (ui.savedProviders?.[p] ? '<span class="badge">✓ 저장됨</span>' : '');
    return `
      <div class="sheet-backdrop" data-action="close-sheet"></div>
      <div class="in-sheet" role="dialog" aria-modal="true" aria-labelledby="zdp-sh-set">
        <div class="grab" aria-hidden="true"></div>
        <div class="hd">
          <span class="ttl" id="zdp-sh-set">설정</span>
          <button class="x" data-action="close-sheet" aria-label="닫기">${G.closeX}</button>
        </div>
        <button class="cta" style="margin-top:10px" data-action="peek-now" ${canRefresh ? '' : 'disabled'}>${G.refresh}<span>지금 바로 새 흔적 불러오기</span></button>
        <div class="lbl">업데이트 주기</div>
        <div class="seg" role="radiogroup" aria-label="업데이트 주기">
          <button class="${mode === 'natural' ? 'sel' : ''}" role="radio" aria-checked="${mode === 'natural' ? 'true' : 'false'}" data-action="set-refresh" data-mode="natural">자연스럽게<span>대화 3회 후</span></button>
          <button class="${mode === 'instant' ? 'sel' : ''}" role="radio" aria-checked="${mode === 'instant' ? 'true' : 'false'}" data-action="set-refresh" data-mode="instant">바로 확인<span>메시지 1회마다</span></button>
        </div>
        <div class="lbl">연결 방식</div>
        <div class="list" role="radiogroup" aria-label="연결 방식">
          <button class="opt${activeP === 'proxy' ? ' sel' : ''}" role="radio" aria-checked="${activeP === 'proxy' ? 'true' : 'false'}" data-action="pick-provider" data-provider="proxy">
            <span class="rd" aria-hidden="true"></span>
            <span class="tx"><span class="t">테스트용 키</span><span class="m">Gemini 3.5 Flash-Lite</span></span>
          </button>
          <button class="opt${activeP === 'gemini' ? ' sel' : ''}" role="radio" aria-checked="${activeP === 'gemini' ? 'true' : 'false'}" data-action="pick-provider" data-provider="gemini">
            <span class="rd" aria-hidden="true"></span>
            <span class="tx"><span class="t">Gemini 개인 키${savedBadge('gemini')}</span><span class="m">Gemini 3.5 Flash-Lite</span></span>
          </button>
          ${keyBlock('gemini')}
          <button class="opt${activeP === 'openai' ? ' sel' : ''}" role="radio" aria-checked="${activeP === 'openai' ? 'true' : 'false'}" data-action="pick-provider" data-provider="openai">
            <span class="rd" aria-hidden="true"></span>
            <span class="tx"><span class="t">OpenAI 개인 키${savedBadge('openai')}</span><span class="m">GPT-4o mini</span></span>
          </button>
          ${keyBlock('openai')}
        </div>
      </div>`;
  }

  // --- 캡처 직후 좌하단 미니 썸네일 ---
  function renderMiniThumb(appId) {
    if (appId === 'zpt') {
      return '<div class="th-mini th-zpt"><span class="th-b1"></span><span class="th-l"></span><span class="th-l w70"></span><span class="th-b2"></span></div>';
    }
    if (appId === 'secret') {
      return '<div class="th-mini th-sec"><span class="th-bar"></span><span class="th-hl"></span><span class="th-l"></span><span class="th-l w70"></span></div>';
    }
    if (appId === 'draft') {
      return '<div class="th-mini th-dr"><span class="th-r"></span><span class="th-s"></span><span class="th-in"></span></div>';
    }
    return '<div class="th-mini th-mm"><span class="th-t"></span><span class="th-l"></span><span class="th-l w70"></span><span class="th-l"></span></div>';
  }

  function formatMoveLineHtml(line) {
    const s = String(line || '').trim();
    // *지문*은 은은하게, 대사(따옴표 유무 모두)는 또렷한 흰색으로 구분해 한눈에 읽히게 한다.
    return s.split(/(\*[^*]+\*)/g).filter(Boolean).map((part) => {
      const trimmed = part.trim();
      if (!trimmed) return '';
      if (trimmed.startsWith('*') && trimmed.endsWith('*') && trimmed.length > 2) {
        return `<em class="pk-narr">${esc(trimmed.slice(1, -1))}</em>`;
      }
      const hasQ = /["“”]/.test(trimmed);
      const clean = trimmed.replace(/^["“”]+|["“”]+$/g, '').trim();
      if (!clean) return '';
      return ` <span class="pk-say">${hasQ ? `“${esc(clean)}”` : esc(clean)}</span>`;
    }).join('').trim();
  }

  const COMPACT_UI_LABELS = [
    [/떠보|모른\s*척|슬쩍|흘리/u, '떠보기'],
    [/추궁/u, '추궁'],
    [/정곡|찔러|찌르/u, '정곡'],
    [/압박|빈틈/u, '압박'],
    [/흔들|장난|페이스/u, '흔들기'],
    [/도발|비꼬/u, '도발'],
    [/확인/u, '확인'],
    [/직진|직구|솔직/u, '직구'],
    [/챙기|챙겨/u, '챙기기'],
    [/밀착|다가가|다가서/u, '밀착']
  ];
  const FALLBACK_UI_LABELS = ['떠보기', '추궁', '압박'];

  function shortMoveLabel(raw, idx, used) {
    const s = String(raw || '').trim();
    let out = '';
    if (/^[가-힣A-Za-z0-9]{2,4}$/u.test(s) && !/^모른척$|^직진$|^단독$|^침묵$/u.test(s)) {
      out = s;
    } else {
      for (const [re, word] of COMPACT_UI_LABELS) {
        if (re.test(s)) { out = word; break; }
      }
      if (!out) {
        const last = s.split(/\s+/).filter(Boolean).pop() || '';
        out = /^[가-힣]{2,4}$/u.test(last) ? last : (FALLBACK_UI_LABELS[idx] || '떠보기');
      }
    }
    if (used.has(out)) {
      out = FALLBACK_UI_LABELS.find((w) => !used.has(w)) || out;
    }
    used.add(out);
    return out;
  }

  function renderPreviewLineHtml(line) {
    const s = String(line || '').trim();
    const lead = s.match(/^\*([^*]+)\*\s*(.+)$/u);
    if (lead && !lead[2].includes('*')) {
      const act = lead[1].trim();
      const rawSay = lead[2].trim();
      const hasQ = /["“”]/.test(rawSay);
      const cleanSay = rawSay.replace(/^["“”]+|["“”]+$/g, '').trim();
      if (cleanSay) {
        return `<div class="pk-pv-act">${esc(act)}</div><div class="pk-pv-say">${hasQ ? `“${esc(cleanSay)}”` : esc(cleanSay)}</div>`;
      }
    }
    return `<div class="pk-pv-say">${formatMoveLineHtml(s)}</div>`;
  }

  function renderSnapThumb() {
    if (!ui.snap) return '';
    const entry = findEntry(ui.snap.entryId);
    if (!entry) return '';
    const usedLabels = new Set();
    const actions = entryActions(entry).map((a, i) => ({
      ...a,
      shortLabel: shortMoveLabel(a.label, i, usedLabels)
    }));
    const line = effectiveProbe(entry);
    const accent = captureAccent();
    const isConflict = Boolean(ui.conflict && ui.conflict.entryId === entry.entryId);
    const conflictBar = isConflict ? `
      <div class="pk-bar">
        <span class="pk-bar-q">쓰던 글이 있어요</span>
        ${ui.conflict.overwriteToken
          ? `<button class="pk-bar-btn" data-action="overwrite-confirm" ${ui.probeBusy ? 'disabled' : ''}>바꾸기</button>`
          : `<button class="pk-bar-btn" data-action="prepare-probe" data-entry="${esc(entry.entryId)}" ${ui.probeBusy ? 'disabled' : ''}>다시 확인</button>`}
        <button class="pk-bar-ghost" data-action="overwrite-cancel">유지</button>
      </div>` : (ui.snapError ? `
      <div class="pk-bar err">
        <span class="pk-bar-q">${esc(ui.snapError)}</span>
        ${canProbe(entry) ? `<button class="pk-bar-btn" data-action="prepare-probe" data-entry="${esc(entry.entryId)}" ${ui.probeBusy ? 'disabled' : ''}>다시 확인</button>` : ''}
      </div>` : '');

    if (!canProbe(entry) && !isConflict && !ui.snapError) {
      return `
        <div class="snap-card slim" data-stop="1">
          <div class="snap-slim-top">
            <div class="snap-slim-body"><div class="snap-note">${entry.editionValid && !line ? '들키지 않고 던질 말이 없어요.' : '이미 본편과 연결된 기록이에요.'}</div></div>
            <button class="snap-x" data-action="dismiss-snap" title="닫기" aria-label="닫기">${G.closeX}</button>
          </div>
        </div>`;
    }

    const activeIdx = Math.min(Math.max(0, Number(ui.snap.actionIdx) || 0), Math.max(0, actions.length - 1));
    const active = actions[activeIdx] || actions[0];
    const isHigh = actions.length >= 2 && activeIdx === actions.length - 1;
    const sendArrow = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';

    return `
      <div class="pk-veil" data-action="dismiss-snap" style="--cap-accent:${accent};">
        <div class="pk-sheet ${ui.snap.fresh ? 'up' : ''}${isHigh ? ' high' : ''}" data-stop="1">
          <div class="pk-head">
            <div class="pk-l2">어떻게 찔러볼까</div>
            <button class="snap-x" data-action="dismiss-snap" title="닫기" aria-label="닫기">${G.closeX}</button>
          </div>
          <div class="pk-body">
            ${actions.length >= 2 ? `
            <div class="pk-seg" role="tablist" aria-label="찌르기 수위" style="grid-template-columns:repeat(${actions.length},1fr);">
              ${actions.map((a, i) => `
                <button class="pk-tab${activeIdx === i ? ' on' : ''}${actions.length >= 2 && i === actions.length - 1 ? ' pk-tab-hi' : ''}"
                        role="tab" aria-selected="${activeIdx === i ? 'true' : 'false'}"
                        data-action="select-move" data-idx="${i}" ${ui.probeBusy ? 'disabled' : ''}>${esc(a.shortLabel)}</button>`).join('')}
            </div>` : ''}
            ${active ? `
            <div class="pk-preview${isHigh ? ' high' : ''}">
              ${renderPreviewLineHtml(active.line)}
            </div>
            ${!isConflict ? `
            <button class="pk-send${isHigh ? ' high' : ''}" data-action="choose-move" data-entry="${esc(entry.entryId)}" data-idx="${activeIdx}" ${ui.probeBusy ? 'disabled' : ''}>
              <span>${ui.probeBusy ? '옮기는 중…' : '이 말로 찌르기'}</span>${sendArrow}
            </button>` : ''}` : ''}
          </div>
          ${conflictBar}
        </div>
      </div>`;
  }

  function renderApp(owner) {
    const appDef = APPS.find((a) => a.id === ui.activeApp) || APPS[0];
    const list = entriesFor(appDef.id);
    const entry = representative(appDef.id);

    let contentHtml = '';
    if (!entry) {
      contentHtml = `
        <div class="ios-bar">
          <button class="gl-cir" data-action="to-home" aria-label="홈으로">${G.back}</button>
          <span>${esc(appDef.name)}</span>
          <span class="bar-sp"></span>
        </div>
        <div class="app-empty">
          <div>아직 불러온 기록이 없습니다.</div>
          <button class="bn-btn violet" data-action="peek-now" ${ui.loading ? 'disabled' : ''}>흔적 불러오기</button>
        </div>`;
    } else if (appDef.id === 'zpt') {
      contentHtml = renderZptApp(owner, entry, list);
    } else if (appDef.id === 'secret') {
      contentHtml = renderSecretApp(entry, list);
    } else if (appDef.id === 'draft') {
      contentHtml = renderDraftApp(entry, list);
    } else {
      contentHtml = renderMemoApp(entry, list);
    }

    return `
      <div class="view ap app-black${getEnterCls()}">
        ${statusBarHtml(owner)}
        ${contentHtml}
        <div class="app-banners">${renderBanners()}</div>
        <button class="hi-btn" data-action="to-home" title="홈으로 돌아가기" aria-label="홈으로 돌아가기"><span class="hi"></span></button>
        ${ui.loading ? '<div class="loading-cover"><div class="spinner"></div></div>' : ''}
      </div>`;
  }

    return {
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
    };
  };
})();
