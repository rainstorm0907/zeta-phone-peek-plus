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

  const PATTERN_PRESETS = [
    [2, 1, 0, 3, 6, 7, 8],    // ㄷ (7점, 무교차)
    [0, 1, 2, 5, 8, 7, 6],    // 역 ㄷ (7점, 무교차)
    [7, 6, 3, 1, 5, 8],       // 큰 ㅅ (6점, 무교차)
    [6, 3, 1, 4, 5, 8],       // 꺾인 ㅅ (6점, 무교차)
    [0, 1, 2, 5, 4, 3, 6, 7], // ㄹ (8점, 무교차)
    [2, 1, 0, 3, 4, 5, 8, 7], // 역 ㄹ (8점, 무교차)
    [0, 1, 2, 4, 6, 7, 8],    // Z (7점, 무교차)
    [0, 3, 6, 7, 8, 5, 2],    // U (7점, 무교차)
    [6, 3, 0, 4, 8, 5, 2],    // N (7점, 무교차)
    [6, 3, 0, 4, 2, 5, 8],    // M (7점, 무교차)
    [0, 3, 4, 7, 8, 5, 2],    // 계단 (7점, 무교차)
    [0, 1, 2, 5, 8, 7, 6, 3]  // 소용돌이 (8점, 무교차)
  ];
  const P = (i) => ({ x: 40 + (i % 3) * 92, y: 40 + Math.floor(i / 3) * 92 });

  const APPS = [
    { id: 'zpt', name: 'ZPT', ic: 'zpt' },
    { id: 'secret', name: '시크릿 탭', ic: 'secret' },
    { id: 'draft', name: '메시지+', ic: 'draft' },
    { id: 'memo', name: '메모+', ic: 'memoLock' }
  ];

  const STOCK_APPS = [
    ['zplay', 'Z플레이'],
    ['memo', '메모'],
    ['wallet', '지갑'],
    ['weather', '날씨'],
    ['cal', '캘린더'],
    ['phone', '전화'],
    ['msg', '메시지'],
    ['settings', '설정']
  ];

  // 인라인 아이콘 SVG (이모지 0개)
  const G = {
    lock: '<svg width="14" height="19" viewBox="0 0 15 20" fill="none"><rect x="1" y="8.5" width="13" height="10.5" rx="2.6" fill="#fff"/><path d="M3.8 8.5V5.6a3.7 3.7 0 0 1 7.4 0v2.9" stroke="#fff" stroke-width="2" fill="none"/></svg>',
    lockBig: '<svg width="17" height="22" viewBox="0 0 15 20" fill="none"><rect x="1" y="8.5" width="13" height="10.5" rx="2.6" fill="#fff"/><path d="M3.8 8.5V5.6a3.7 3.7 0 0 1 7.4 0v2.9" stroke="#fff" stroke-width="2" fill="none"/></svg>',
    lockOpen: '<svg width="13" height="15" viewBox="0 0 15 20" fill="none" stroke="currentColor" stroke-width="2"><rect x="1.5" y="9" width="12" height="9.5" rx="2.4"/><path d="M4 9V5.6a3.6 3.6 0 0 1 7-1.1"/></svg>',
    sig: '<svg width="16" height="11" viewBox="0 0 17 12" fill="#fff"><rect x="0" y="8" width="2.8" height="4" rx=".8"/><rect x="4.5" y="5.5" width="2.8" height="6.5" rx=".8"/><rect x="9" y="3" width="2.8" height="9" rx=".8"/><rect x="13.5" y=".5" width="2.8" height="11.5" rx=".8"/></svg>',
    wifi: '<svg width="14" height="11" viewBox="0 0 16 12" fill="#fff"><circle cx="8" cy="10.3" r="1.4"/><path d="M4.8 7.5a4.6 4.6 0 0 1 6.4 0l1.2-1.2a6.3 6.3 0 0 0-8.8 0z"/><path d="M2 4.7a8.6 8.6 0 0 1 12 0l1.2-1.2a10.3 10.3 0 0 0-14.4 0z"/></svg>',
    bat: '<svg width="25" height="12" viewBox="0 0 27 13"><rect x=".5" y=".5" width="22.5" height="12" rx="3.6" fill="none" stroke="#fff" stroke-opacity=".45"/><rect x="2" y="2" width="16.5" height="9" rx="2.1" fill="#fff"/><path d="M24.4 4.4v4.2a2.1 2.1 0 0 0 0-4.2z" fill="#fff" fill-opacity=".45"/></svg>',
    up: '<svg width="13" height="8" viewBox="0 0 14 8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 7l6-5.5L13 7"/></svg>',
    back: '<svg width="10" height="17" viewBox="0 0 12 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2L2 10l8 8"/></svg>',
    chevR: '<svg width="8" height="12" viewBox="0 0 10 16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 2l6 6-6 6"/></svg>',
    chevD: '<svg class="cv" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3.8l3 3 3-3"/></svg>',
    dots: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="18.5" cy="12" r="1.8"/></svg>',
    menu2: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M5 9h14M5 15h9"/></svg>',
    menu3: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    homeIc: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
    wave: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/></svg>',
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    plusS: '<svg width="9" height="9" viewBox="0 0 10 10" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M5 1v8M1 5h8"/></svg>',
    mic: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
    clock: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/></svg>',
    copy: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    vol: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14"/></svg>',
    share: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>',
    mask: '<svg width="16" height="16" viewBox="0 0 60 60" fill="currentColor"><path d="M19.5 28.5l3.2-10.3c.4-1.2 1.7-1.9 2.9-1.4l2.6 1a5 5 0 0 0 3.6 0l2.6-1c1.2-.5 2.5.2 2.9 1.4l3.2 10.3z"/><rect x="12" y="28" width="36" height="3.6" rx="1.8"/><circle cx="23" cy="40.5" r="5.8" fill="none" stroke="currentColor" stroke-width="3.2"/><circle cx="37" cy="40.5" r="5.8" fill="none" stroke="currentColor" stroke-width="3.2"/></svg>',
    grid4: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    checklist: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="7" r="2"/><path d="M10 7h10"/><circle cx="5" cy="17" r="2"/><path d="M10 17h10"/></svg>',
    clip: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.5 3.5 0 0 1 5 5l-9.2 9.2a1.5 1.5 0 0 1-2.1-2.1l8.5-8.5"/></svg>',
    pen: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 15.5l2.5-7 2.5 7M10.4 13.5h3.2"/></svg>',
    compose: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6"/><path d="M18.5 3.5a2.1 2.1 0 0 1 3 3L12 16l-4 1 1-4 9.5-9.5z"/></svg>',
    arrowUp: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V3.5"/><path d="M3.8 7.5L8 3.3l4.2 4.2"/></svg>',
    arrowLeft: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 8H3.5"/><path d="M7.5 3.8L3.3 8l4.2 4.2"/></svg>',
    arrowRight: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h9.5"/><path d="M8.5 3.8L12.7 8l-4.2 4.2"/></svg>',
    arrowNE: '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11.5l7-7M6 4.5h5.5V10"/></svg>',
    search: '<svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="7.8" cy="7.8" r="5.6"/><path d="M12.2 12.2l3.8 3.8"/></svg>',
    check: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.3l2.4 2.4 4.8-5"/></svg>',
    checkS: '<svg width="8" height="8" viewBox="0 0 12 12" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.3l2.4 2.4 4.8-5"/></svg>',
    settings: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1z"/></svg>',
    minus: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M5 12h14"/></svg>',
    refresh: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    phoneOff: '<svg width="42" height="42" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="13" y="6" width="22" height="36" rx="4.5" opacity=".45"/><path d="M21 36h6" opacity=".45"/><path d="M9 9l30 30" stroke="#7c67ff" stroke-width="2"/></svg>',
    phoneMini: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>',
    chatIcon: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
    closeX: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    sparkViolet: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#a799ff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a4.5 4.5 0 0 1 3.9 6.75L19.5 12l-3.6 2.25A4.5 4.5 0 0 1 12 21a4.5 4.5 0 0 1-3.9-6.75L4.5 12l3.6-2.25A4.5 4.5 0 0 1 12 3z"/><circle cx="12" cy="12" r="2" fill="#a799ff" stroke="none"/></svg>',
    aiStar: '<svg width="13" height="13" viewBox="0 0 24 24" fill="#a799ff"><path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/></svg>',
    capture: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/></svg>',
    camera: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.3-1.8a1.5 1.5 0 0 1 1.2-.7h2.8a1.5 1.5 0 0 1 1.2.7L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8z"/><circle cx="12" cy="12.5" r="3.2"/></svg>'
  };

  function gearPath(cx, cy, ro, ri, n) {
    let d = '';
    for (let i = 0; i < n * 2; i++) {
      const a0 = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((i + 1) / (n * 2)) * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 ? ri : ro;
      const s = 0.16;
      const pt = (a, rad) => `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
      d += (i ? 'L' : 'M') + pt(a0 + (s * (i % 2 ? 1 : 0.4) / n) * 2, r) + 'L' + pt(a1 - (s * (i % 2 ? 1 : 0.4) / n) * 2, r);
    }
    return d + 'Z';
  }

  function sqIcon(fill, inner, stroke = 'rgba(255,255,255,.1)') {
    return `<svg viewBox="0 0 60 60"><rect width="60" height="60" rx="14" fill="${fill}"/>${inner}<rect x=".5" y=".5" width="59" height="59" rx="13.5" fill="none" stroke="${stroke}"/></svg>`;
  }

  function getTodayParts() {
    const now = new Date();
    const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const shortDays = ['일', '월', '화', '수', '목', '금', '토'];
    const h24 = now.getHours();
    const ap = h24 >= 12 ? '오후' : '오전';
    const h12 = h24 % 12 || 12;
    const mm = String(now.getMinutes()).padStart(2, '0');
    return {
      month: now.getMonth() + 1,
      day: now.getDate(),
      dow: days[now.getDay()],
      shortDow: shortDays[now.getDay()],
      dateLabel: `${now.getMonth() + 1}월 ${now.getDate()}일 ${days[now.getDay()]}`,
      timeLabel: `${ap} ${h12}:${mm}`,
      zptStamp: `${now.getMonth() + 1}월 ${now.getDate()}일 (${shortDays[now.getDay()]}) ${ap} ${h12}:${mm}`
    };
  }

  function appIconSvg(key) {
    const cal = phoneDateParts();
    switch (key) {
      case 'zplay':
        return sqIcon('url(#gZp)', '<rect x="13" y="16" width="34" height="28" rx="9" fill="url(#gZpv)"/><path d="M26.5 23.5v13l11-6.5z" fill="#fff"/>');
      case 'memo':
        return sqIcon('#fbf8ec', '<path d="M0 14A14 14 0 0 1 14 0h32a14 14 0 0 1 14 14v5H0z" fill="url(#gMemo)"/><g stroke="#e2dac0" stroke-width="1.3"><path d="M9 29h42M9 37h42M9 45h42"/></g>', 'rgba(0,0,0,.06)');
      case 'wallet':
        return sqIcon('url(#gWal)', '<rect x="13" y="11" width="34" height="14" rx="3.5" fill="#53c1f0"/><rect x="13" y="15.5" width="34" height="14" rx="3.5" fill="#ff7a59"/><rect x="13" y="20" width="34" height="14" rx="3.5" fill="#ffd166"/><rect x="9" y="25" width="42" height="24" rx="7" fill="#232b3d" stroke="#3d4964"/><circle cx="43" cy="37" r="3.2" fill="#cdd6e8"/>');
      case 'weather':
        return sqIcon('url(#gWx)', '<circle cx="24" cy="24" r="9" fill="#ffd23f"/><path d="M21 45h21a8 8 0 0 0 .5-16A10 10 0 0 0 24 31.5a6.8 6.8 0 0 0-3 13.5z" fill="#fff"/>');
      case 'cal':
        return sqIcon('#fff', `<text x="30" y="20" text-anchor="middle" font-family="Pretendard,sans-serif" font-size="10.5" font-weight="600" fill="#ff3b30">${esc(cal.calTop)}</text><text x="30" y="47" text-anchor="middle" font-family="Pretendard,sans-serif" font-size="27" font-weight="300" fill="#1c1c1e" letter-spacing="-1">${cal.day}</text>`, 'rgba(0,0,0,.06)');
      case 'phone':
        return sqIcon('url(#gGreen)', '<path d="M22.2 15.5c1-.6 2.3-.3 2.9.7l3 5c.5.9.4 2-.4 2.7l-2.3 2c1.3 3 3.9 5.6 6.9 7l2-2.3c.7-.8 1.8-1 2.7-.4l5 3c1 .6 1.3 1.9.7 2.9l-1.6 2.6c-.8 1.3-2.4 2-3.9 1.6-9.2-2.3-16.6-9.7-18.9-18.9-.4-1.5.3-3.1 1.6-3.9z" fill="#fff"/>');
      case 'msg':
        return sqIcon('url(#gGreen)', '<path d="M30 14c-10 0-18 6.6-18 14.8 0 4.7 2.6 8.8 6.7 11.5-.4 2.2-1.6 4.3-3.4 5.8 3.2.2 6.2-.8 8.6-2.7 1.9.5 4 .8 6.1.8 10 0 18-6.6 18-14.8S40 14 30 14z" fill="#fff"/>');
      case 'settings':
        return sqIcon('url(#gSet)', `<path d="${gearPath(30, 30, 19, 15.2, 10)}" fill="#55595f"/><circle cx="30" cy="30" r="9.5" fill="url(#gSet)"/><circle cx="30" cy="30" r="5" fill="#6a6f76"/>`, 'rgba(0,0,0,.08)');
      case 'zpt':
        return sqIcon('url(#gZptBg)', '<path d="M0 14A14 14 0 0 1 14 0h32a14 14 0 0 1 14 14v8H0z" fill="url(#gZptGl)"/><path d="M18.5 19.5h22L19.5 40.5h22" fill="none" stroke="url(#gZptZ)" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round" opacity=".55" filter="url(#fZptGlow)"/><path d="M18.5 19.5h22L19.5 40.5h22" fill="none" stroke="url(#gZptZ)" stroke-width="6.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M45.5 9.3C46.332 12.94 47.06 13.668 50.7 14.5C47.06 15.332 46.332 16.06 45.5 19.7C44.668 16.06 43.94 15.332 40.3 14.5C43.94 13.668 44.668 12.94 45.5 9.3z" fill="#fff"/>', 'rgba(255,255,255,.14)');
      case 'secret':
        return sqIcon('url(#gSec)', '<circle cx="30" cy="30" r="22" fill="#7c67ff" opacity=".18"/><path d="M19.5 28.5l3.2-10.3c.4-1.2 1.7-1.9 2.9-1.4l2.6 1a5 5 0 0 0 3.6 0l2.6-1c1.2-.5 2.5.2 2.9 1.4l3.2 10.3z" fill="#fff"/><rect x="12" y="28" width="36" height="3.4" rx="1.7" fill="#fff"/><circle cx="23" cy="40.5" r="5.6" fill="none" stroke="#fff" stroke-width="2.6"/><circle cx="37" cy="40.5" r="5.6" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M28.6 39.9q1.4-1.3 2.8 0" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>', 'rgba(167,153,255,.35)');
      case 'draft':
        return sqIcon('url(#gGreen)', '<path d="M30 14c-10 0-18 6.6-18 14.8 0 4.7 2.6 8.8 6.7 11.5-.4 2.2-1.6 4.3-3.4 5.8 3.2.2 6.2-.8 8.6-2.7 1.9.5 4 .8 6.1.8 10 0 18-6.6 18-14.8S40 14 30 14z" fill="#fff"/><circle cx="46" cy="46" r="10.5" fill="#6728ff" stroke="#151516" stroke-width="2.2"/><path d="M46 41.5v9M41.5 46h9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>', 'rgba(255,255,255,.18)');
      case 'memoLock':
        return sqIcon('#fbf8ec', '<path d="M0 14A14 14 0 0 1 14 0h32a14 14 0 0 1 14 14v5H0z" fill="url(#gMemo)"/><g stroke="#e2dac0" stroke-width="1.3"><path d="M9 29h42M9 37h42M9 45h42"/></g><circle cx="46" cy="46" r="10.5" fill="#6728ff" stroke="#fbf8ec" stroke-width="2.2"/><path d="M46 41.5v9M41.5 46h9" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>', 'rgba(0,0,0,.08)');
      default:
        return '';
    }
  }

  const SVG_DEFS = `
  <svg width="0" height="0" style="position:absolute;pointer-events:none" aria-hidden="true">
    <defs>
      <linearGradient id="gZp" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34343a"/><stop offset="1" stop-color="#111114"/></linearGradient>
      <linearGradient id="gZpv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b79bff"/><stop offset="1" stop-color="#6a2bf0"/></linearGradient>
      <linearGradient id="gMemo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe26a"/><stop offset="1" stop-color="#f7c21c"/></linearGradient>
      <linearGradient id="gWal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f384d"/><stop offset="1" stop-color="#121722"/></linearGradient>
      <linearGradient id="gWx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4aaeff"/><stop offset="1" stop-color="#1863e8"/></linearGradient>
      <linearGradient id="gGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5df27f"/><stop offset="1" stop-color="#1fb246"/></linearGradient>
      <linearGradient id="gGreenD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3fcf68"/><stop offset="1" stop-color="#14873a"/></linearGradient>
      <linearGradient id="gSet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e7ec"/><stop offset="1" stop-color="#8d939c"/></linearGradient>
      <linearGradient id="gZptBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#24212f"/><stop offset="1" stop-color="#0b0a10"/></linearGradient>
      <linearGradient id="gZptGl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <linearGradient id="gZptZ" gradientUnits="userSpaceOnUse" x1="17" y1="18" x2="43" y2="43"><stop offset="0" stop-color="#7fd4ff"/><stop offset=".5" stop-color="#9b86ff"/><stop offset="1" stop-color="#ff7fc8"/></linearGradient>
      <filter id="fZptGlow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6"/></filter>
      <linearGradient id="gSec" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a3a8c"/><stop offset=".55" stop-color="#241d45"/><stop offset="1" stop-color="#121022"/></linearGradient>
      <radialGradient id="gPadM"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".65" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="gSweep" gradientUnits="userSpaceOnUse" x1="-160" y1="-60" x2="0" y2="60">
        <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity="1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
        <animateTransform attributeName="gradientTransform" type="translate" values="-40 0;420 0;420 0" keyTimes="0;.55;1" dur="5.5s" repeatCount="indefinite"/>
      </linearGradient>
      <mask id="mSweep" maskUnits="userSpaceOnUse" x="-60" y="-60" width="420" height="420"><rect x="-60" y="-60" width="420" height="420" fill="url(#gSweep)"/></mask>
      <filter id="fOil" x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="7" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation="3.4" result="b"/>
        <feTurbulence type="fractalNoise" baseFrequency=".075" numOctaves="3" seed="11" result="g"/>
        <feColorMatrix in="g" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -3 2.05" result="ga"/>
        <feComposite in="b" in2="ga" operator="in"/>
      </filter>
      <filter id="fOilSoft" x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="4" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation="1.6"/>
      </filter>
      <filter id="fSheen" x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="1" seed="9" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation=".9"/>
      </filter>
      <filter id="fRidge" x="-30%" y="-30%" width="160%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency=".22" numOctaves="1" seed="5" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feGaussianBlur in="d" stdDeviation=".35"/>
      </filter>
      <clipPath id="cPad" clipPathUnits="userSpaceOnUse"><ellipse cx="0" cy="0" rx="12.5" ry="16.5"/></clipPath>
    </defs>
  </svg>`;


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
  let scrollMem = {};
  let lastViewKey = '';
  let enterCls = '';
  let peekReq = 0;
  let silentReq = 0;
  let miniToastTimer = null;
  let trayNudgeTimer = null;

  function josa(name, cons, vowel) {
    const s = String(name || '').trim();
    if (!s) return cons;
    const ch = s.charCodeAt(s.length - 1);
    if (ch >= 0xac00 && ch <= 0xd7a3) return `${s}${(ch - 0xac00) % 28 !== 0 ? cons : vowel}`;
    return `${s}${vowel}`;
  }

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
      if (card) card.innerHTML = renderHistoryRows(entriesFor('secret'));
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
      hostEl.style.height = '100vh';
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
    for (const ed of ownerEditions()) {
      const items = (ed.items || [])
        .filter((it) => it && it.entryId && appOf(it.tab) === app && !seen.has(it.entryId))
        .sort((a, b) => (b.primary ? 1 : 0) - (a.primary ? 1 : 0));
      for (const it of items) {
        seen.add(it.entryId);
        out.push({ ...it, app, peekId: ed.peekId, createdAt: ed.createdAt, editionValid: ed.valid !== false, current: ed.peekId === currentId });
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
    return fallback ? [{ label: '모르는 척 떠보기', line: fallback }] : [];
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
    const memo = entriesFor('memo').find((e) => e.current);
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

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  const br = (s) => esc(s).replace(/\n/g, '<br/>');

  function clock(d) {
    const h = d.getHours();
    return `${h >= 12 ? '오후' : '오전'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  function relTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const now = new Date();
    const diff = now - d;
    if (diff < 60e3) return '방금 전';
    if (diff < 3600e3) return `${Math.floor(diff / 60e3)}분 전`;
    if (sameDay(d, now)) return clock(d);
    const y = new Date(now);
    y.setDate(now.getDate() - 1);
    if (sameDay(d, y)) return '어제';
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }

  function stampOf(ts) {
    const d = ts ? new Date(ts) : new Date();
    const dow = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return `${d.getMonth() + 1}월 ${d.getDate()}일 (${dow}) ${clock(d)}`;
  }

  const firstLine = (txt) => String(txt || '').split('\n').map((s) => s.trim()).find(Boolean) || '';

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
    ui.conflict = null;
    ui.snapError = '';
  }

  // --- 지문 기름 자국 SVG ---
  function smoothPath(pts) {
    let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
      const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
      d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  }

  function smudgeSvg(seq) {
    const jit = [[-3, 2], [2.5, -3], [3, 2.5], [-2, 3], [2, -2]];
    const v = seq.map((i, k) => {
      const p = P(i);
      return { x: p.x + jit[k % 5][0], y: p.y + jit[k % 5][1] };
    });
    const dir = (a, b) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l = Math.hypot(dx, dy) || 1;
      return { x: dx / l, y: dy / l };
    };
    const d0 = dir(v[1], v[0]);
    const d1 = dir(v[v.length - 2], v[v.length - 1]);
    const pts = [
      { x: v[0].x + d0.x * 14 + d0.y * 3, y: v[0].y + d0.y * 14 - d0.x * 3 },
      ...v,
      { x: v[v.length - 1].x + d1.x * 22 - d1.y * 4, y: v[v.length - 1].y + d1.y * 22 + d1.x * 4 }
    ];
    const d = smoothPath(pts);
    const pads = v.map((p, k) => {
      const a = k < v.length - 1 ? dir(v[k], v[k + 1]) : d1;
      const deg = Math.atan2(a.y, a.x) * (180 / Math.PI) + 90 + (k % 2 ? 14 : -10);
      let rings = '';
      for (let r = 2.2; r <= 13; r += 1.75) {
        rings += `<ellipse cx="${k % 2 ? 0.6 : -0.5}" cy="${k % 2 ? -1.2 : 1}" rx="${r.toFixed(2)}" ry="${(r * 1.34).toFixed(2)}" stroke-dasharray="${6 + k * 2} ${1.6 + ((r * 7) % 3)}"/>`;
      }
      return `<g transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${deg.toFixed(1)})" opacity="${k === 0 || k === v.length - 1 ? 1 : 0.85}">
        <ellipse rx="13" ry="17" fill="url(#gPadM)"/>
        <g class="sm-ridge" clip-path="url(#cPad)" filter="url(#fRidge)">${rings}</g>
      </g>`;
    }).join('');
    return `<svg class="smudge" viewBox="-30 -30 324 324" aria-hidden="true">
      <path class="sm-body" d="${d}" stroke-width="27" filter="url(#fOil)"/>
      <path class="sm-core" d="${d}" stroke-width="9" filter="url(#fOilSoft)"/>
      ${pads}
      <path class="sm-sheen" d="${d}" stroke-width="2.2" transform="translate(-3 -2.5)" filter="url(#fSheen)" opacity=".48"/>
      <path class="sm-sheen" d="${d}" stroke-width="3" transform="translate(-3 -2.5)" filter="url(#fSheen)" mask="url(#mSweep)"/>
    </svg>`;
  }

  function linesD(seq, cur) {
    if (!seq.length) return '';
    let d = seq.map((i, k) => {
      const p = P(i);
      return (k ? 'L' : 'M') + p.x + ',' + p.y;
    }).join(' ');
    if (cur) d += ` L${cur.x.toFixed(1)},${cur.y.toFixed(1)}`;
    return d;
  }

  const WP_AUTO = ['midnight', 'crimson', 'forest', 'dusk', 'sunset', 'obsidian'];
  function wallpaperThemeFor(owner) {
    const saved = String(ui.roomState?.wallpaper || '');
    if (saved && WP_AUTO.includes(saved)) return saved;
    const name = String(owner || ui.roomId || 'zeta');
    let h = 2166136261;
    for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
    return WP_AUTO[(h >>> 0) % WP_AUTO.length];
  }

  function safeImgUrl(raw) {
    const s = String(raw || '').trim();
    if (!/^(?:https:\/\/|data:image\/)/i.test(s) || /[\r\n"<>]/.test(s)) return '';
    return s;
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
      <div class="view lk lk-official${enterCls}">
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
        <div class="view pt${enterCls}">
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
      <div class="view pt${enterCls}">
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
      <div class="view hm${enterCls}">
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
              <div class="ic-box">${appIconSvg(ic)}</div>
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

  // --- Stage 4A: ZPT (좌상단 메뉴 버튼 하나 · 사이드바의 지난 세션이 실제로 열린다) ---
  function renderZptApp(owner, entry, list) {
    const turns = Array.isArray(entry.turns) && entry.turns.length
      ? entry.turns
      : [{ role: 'user', text: entry.body || entry.preview }];
    return `
      <div class="ios-bar">
        <button class="gl-cir" data-action="to-home" title="홈으로" aria-label="홈으로">${G.back}</button>
        <div class="zpt-head-mid">${G.sparkViolet}<span>ZPT</span></div>
        <button class="gl-cir" data-action="toggle-zpt-drawer" title="이전 대화" aria-label="이전 대화">${G.menu2}</button>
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
        <div class="zpt-comp">
          <span class="zpt-comp-ic">${G.plus}</span>
          <span class="zpt-comp-ph">메시지 보내기</span>
          <span class="zpt-comp-ic">${G.mic}</span>
        </div>
      </div>
      ${ui.zptDrawerOpen ? `
        <div class="zpt-drawer-backdrop" data-action="toggle-zpt-drawer">
          <div class="zpt-drawer" data-stop="1">
            <div class="zpt-dr-nav">
              <button class="zpt-dr-top" data-action="to-home">${G.homeIc}<span>홈</span></button>
              <div class="zpt-dr-top">${G.sparkViolet}<span>ZPT</span></div>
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
              <span class="zpt-new-btn">${G.compose}<span>새 대화</span></span>
              <div class="zpt-dr-right">
                <span class="zpt-dr-srch">${G.search}</span>
                <span class="zpt-dr-init">${esc(owner.slice(0, 1))}</span>
              </div>
            </div>
          </div>
        </div>` : ''}`;
  }

  function renderHistoryRows(list) {
    const q = ui.historyQuery.trim().toLowerCase();
    const rows = q
      ? list.filter((e) => `${e.title} ${e.postTitle || ''} ${e.domain || ''}`.toLowerCase().includes(q))
      : list;
    if (!rows.length) return '<div class="hist-empty">일치하는 기록이 없어요.</div>';
    return rows.map((e) => {
      const dom = String(e.domain || '').trim();
      const isWeb = dom && dom !== 'zearch.io';
      return `
        <button class="hist-row" data-action="open-entry" data-from="history" data-entry="${esc(e.entryId)}">
          <span class="hist-ic">${G.search}</span>
          <div class="hist-mid">
            <div class="hist-t">${esc(isWeb ? (e.postTitle || e.title) : e.title)}</div>
            <div class="hist-sub">${esc(isWeb ? dom : '검색')}</div>
          </div>
          <span class="hist-tm">${esc(whenOf(e))}</span>
        </button>`;
    }).join('');
  }

  // --- Stage 4B: 시크릿 탭 (세로형 미니 Zearch 프리뷰 <-> 같은 검색의 결과 페이지) ---
  function relatedSecretQueries(entry, list, limit = 4) {
    const curTitle = String(entry.title || '').trim();
    const out = [];
    const seen = new Set(curTitle ? [curTitle] : []);
    for (const e of list) {
      const t = String(e.title || '').trim();
      if (e.entryId !== entry.entryId && t && !seen.has(t)) {
        out.push({ q: t, entryId: e.entryId });
        seen.add(t);
      }
    }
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
          out.push({ q, entryId: null });
          seen.add(q);
        }
      }
    } else if (words.length === 2) {
      const postWords = String(entry.postTitle || '').trim().split(/\s+/).filter(Boolean);
      if (postWords.length >= 2) {
        const q = postWords.slice(0, 3).join(' ');
        if (q.length >= 4 && !seen.has(q)) {
          out.push({ q, entryId: null });
          seen.add(q);
        }
      }
    }
    return out.slice(0, limit);
  }

  function renderSecretApp(entry, list) {
    if (ui.secretView === 'detail' || ui.detail.secret) {
      const aiLead = String(entry.preview || '').trim() || String(entry.body || '').trim();
      const aiSub = String(entry.body || '').trim();
      const domain = String(entry.domain || 'zearch.io').trim() || 'zearch.io';
      const snippet = aiSub && aiSub !== aiLead ? aiSub : '';
      const rel = relatedSecretQueries(entry, list, 4);
      const relHtml = rel.map((r) => `
        <button class="zr-rel-row ${r.entryId ? 'seen' : ''}" data-action="${r.entryId ? 'open-entry' : 'zr-suggest'}" ${r.entryId ? `data-from="tabs" data-entry="${esc(r.entryId)}"` : ''}>
          <i>${r.entryId ? G.clock : G.search}</i>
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
          <button class="zr-hist-link" data-action="open-secret-history">방문 기록</button>
          <button class="zr-f-btn" data-action="to-secret-tabs" title="시크릿 탭"><i class="chr-cnt">${list.filter((x) => x.current).length || 1}</i></button>
        </div>`;
    }

    if (ui.secretView === 'history') {
      return `
        <div class="ios-bar">
          <button class="gl-cir" data-action="to-secret-tabs" title="시크릿 탭" aria-label="시크릿 탭">${G.back}</button>
          <span class="bar-sp"></span>
          <button class="gl-done" data-action="to-home">완료</button>
        </div>
        <div class="ap-scroll hist-scroll" data-scroll="main">
          <h1 class="zt-h1">인터넷</h1>
          <div class="zt-sub">최근 기록 · ${list.length}개</div>
          <div class="hist-search">
            <span class="zr-s-ic">${G.search}</span>
            <input class="hist-inp" type="text" data-action="history-filter" placeholder="검색" value="${esc(ui.historyQuery)}" />
          </div>
          <div class="zt-card">${renderHistoryRows(list)}</div>
        </div>`;
    }

    const openTabs = list.filter((e) => e.current);
    const visibleTabs = openTabs.length ? openTabs : list.slice(0, 2);
    return `
      <div class="ios-bar">
        <button class="gl-cir" data-action="to-home" title="홈으로" aria-label="홈으로">${G.back}</button>
        <div class="chr-seg" aria-hidden="true">
          <span class="chr-seg-on">${G.mask}</span>
          <span class="chr-seg-off"><i class="chr-cnt">${visibleTabs.length}</i></span>
        </div>
        <span class="bar-sp"></span>
      </div>
      <div class="ap-scroll chr-scroll" data-scroll="main">
        <div class="chr-grid">
          ${visibleTabs.map((e) => {
            const sn = String(e.body || '').trim();
            return `
            <button class="chr-card ${e.entryId === entry.entryId ? 'active' : ''}" data-action="open-entry" data-from="tabs" data-entry="${esc(e.entryId)}">
              <div class="chr-card-hd">
                <span class="chr-card-ic">${G.mask}</span>
                <span class="chr-card-t">${esc(e.title)}</span>
                <span class="chr-card-x" aria-hidden="true">${G.closeX}</span>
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
      <div class="chr-foot">
        <button class="chr-hist-btn" data-action="open-secret-history">
          <span class="chr-hist-ic">${G.search}</span>
          <span>기록</span>
          ${list.length ? `<i class="chr-hist-cnt">${list.length}</i>` : ''}
        </button>
        <button class="gl-done" data-action="to-home">완료</button>
      </div>`;
  }

  // --- Stage 4C: 메시지+ (방 목록 <-> 작성 중인 방 + 올라온 한글 키보드) ---
  function renderDraftApp(entry, list) {
    if (!ui.detail.draft) {
      return `
        <div class="ios-bar">
          <button class="gl-cir" data-action="to-home" title="홈으로" aria-label="홈으로">${G.back}</button>
          <div class="dr-nav-name">메시지</div>
          <span class="bar-sp"></span>
        </div>
        <div class="ap-scroll ml-scroll" data-scroll="main">
          <div class="ios-srch" aria-hidden="true">${G.search}<span>검색</span></div>
          <div class="ml-list">
            ${list.map((e) => {
              const name = e.contact || e.title;
              return `
              <button class="ml-row ${e.entryId === entry.entryId ? 'rep' : ''}" data-action="open-entry" data-entry="${esc(e.entryId)}">
                <div class="ml-av">${esc(name.slice(0, 1))}</div>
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
        <div class="dr-nav-name">${esc(name)}</div>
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

  // --- Stage 4D: 메모+ (목록 <-> 본문, 지난 메모도 실제로 열린다) ---
  function renderMemoApp(entry, list) {
    if (!ui.detail.memo) {
      const now = new Date();
      const today = list.filter((e) => e.createdAt && sameDay(new Date(e.createdAt), now));
      const older = list.filter((e) => !today.includes(e));
      const row = (e) => `
        <button class="nl-item ${e.entryId === entry.entryId ? 'rep' : ''}" data-action="open-entry" data-entry="${esc(e.entryId)}">
          <div class="nl-it-top">
            <span class="nl-it-t">${esc(e.title)}</span>
            ${e.entryId === entry.entryId ? '<span class="nl-dot"></span>' : ''}
          </div>
          <div class="nl-it-sub"><b>${esc(whenOf(e))}</b><span>${esc(e.preview || firstLine(e.body))}</span></div>
        </button>`;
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

    return `
      <div class="ios-bar">
        <button class="gl-cir" data-action="close-detail" title="메모 목록" aria-label="메모 목록">${G.back}</button>
        <span></span>
        <div class="gl-pill" aria-hidden="true">
          <span class="gl-seg">${G.share}</span>
          <span class="gl-seg">${G.dots}</span>
        </div>
      </div>
      <div class="ap-scroll mm-scroll" data-scroll="main">
        <div class="mm-date">${esc(whenOf(entry) || stampOf(entry.createdAt))}</div>
        <div class="mm-title">${esc(entry.title)}</div>
        <div class="mm-body">${br(entry.body)}</div>
      </div>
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
    return representative(ui.activeApp);
  }

  function snapLabel(entry) {
    if (!entry) return '화면 캡처';
    if (entry.app === 'zpt') return `ZPT · ${entry.title}`;
    if (entry.app === 'secret') return `Zearch · ${entry.title}`;
    if (entry.app === 'draft') return `메시지 · ${entry.contact || entry.title}`;
    return `메모 · ${entry.title}`;
  }

  // --- 폰 안쪽 왼쪽 사이드 캡처 버튼 (평소 회색, 새 미캡처 단서 본문일 때만 보라 점등) ---
  function isSideCapHot(entry) {
    if (!entry) return false;
    const inDetail = ui.activeApp === 'zpt'
      || (ui.activeApp === 'secret' ? ui.secretView === 'detail' : Boolean(ui.detail[ui.activeApp]));
    if (!inDetail) return false;
    const latestPeekId = latestOwnerEdition()?.peekId || null;
    const isFresh = Boolean(entry.current || (latestPeekId && entry.peekId === latestPeekId));
    if (!isFresh) return false;
    return !isEntryCaptured(entry.entryId) && probeStatus(entry) === 'idle';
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
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return `<em class="pk-narr">${esc(part.slice(1, -1))}</em>`;
      }
      const clean = part.replace(/^["“]|["”]$/g, '').trim();
      if (!clean) return '';
      const hasQ = /["“”]/.test(part);
      return ` <span class="pk-say">${hasQ ? `“${esc(clean)}”` : esc(clean)}</span>`;
    }).join('').trim();
  }

  function renderSnapThumb() {
    if (!ui.snap) return '';
    const entry = findEntry(ui.snap.entryId);
    if (!entry) return '';
    const actions = entryActions(entry);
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

    return `
      <div class="pk-veil" data-action="dismiss-snap" style="--cap-accent:${accent};">
        <div class="pk-sheet ${ui.snap.fresh ? 'up' : ''}" data-stop="1">
          <div class="pk-head">
            <div class="pk-sub">
              <div class="pk-l2">모르는 척 말 걸기</div>
            </div>
            <button class="snap-x" data-action="dismiss-snap" title="닫기" aria-label="닫기">${G.closeX}</button>
          </div>
          <div class="pk-list">
            ${actions.map((a, i) => `
              <button class="pk-item ${isConflict && ui.snap.actionIdx === i ? 'on' : ''}" data-action="choose-move" data-entry="${esc(entry.entryId)}" data-idx="${i}" ${ui.probeBusy ? 'disabled' : ''}>
                <div class="pk-it-top">
                  <span class="pk-it-lbl">${esc(a.label)}</span>
                  <span class="pk-it-go" aria-hidden="true">↗</span>
                </div>
                <div class="pk-it-line">${formatMoveLineHtml(a.line)}</div>
              </button>
            `).join('')}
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
          <button class="bn-btn violet" data-action="peek" ${ui.loading ? 'disabled' : ''}>흔적 불러오기</button>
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
      <div class="view ap app-black${enterCls}">
        ${statusBarHtml(owner)}
        ${contentHtml}
        <div class="app-banners">${renderBanners()}</div>
        <button class="hi-btn" data-action="to-home" title="홈으로 돌아가기" aria-label="홈으로 돌아가기"><span class="hi"></span></button>
        ${ui.loading ? '<div class="loading-cover"><div class="spinner"></div></div>' : ''}
      </div>`;
  }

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
    btn.addEventListener('pointerdown', (e) => { startY = e.clientY; });
    const end = (e) => {
      if (startY === null) return;
      const dy = startY - e.clientY;
      startY = null;
      if (dy >= 24) handleAction('open-pattern', {});
    };
    btn.addEventListener('pointerup', end);
    window.addEventListener('pointerup', end, { once: true });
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
    const evEl = findEvidenceEl(appId) || screen;
    const sr = screen.getBoundingClientRect();
    const er = evEl.getBoundingClientRect();
    const fromRect = er.width > 0 ? er : sr;
    if (reduced) return { fromRect, release: () => {} };

    screen.style.setProperty('--cap-accent', accent);
    screen.classList.add('c-hitstop');
    const dim = document.createElement('div');
    dim.className = 'c-dim';
    const pulse = document.createElement('div');
    pulse.className = 'c-pulse';
    const scan = document.createElement('div');
    scan.className = 'c-scan';
    const brk = document.createElement('div');
    brk.className = 'c-brackets';
    const pad = 6;
    brk.style.left = Math.max(6, er.left - sr.left - pad) + 'px';
    brk.style.top = Math.max(6, er.top - sr.top - pad) + 'px';
    brk.style.width = Math.min(sr.width - 12, er.width + pad * 2) + 'px';
    brk.style.height = Math.min(sr.height - 12, Math.max(36, er.height + pad * 2)) + 'px';
    brk.innerHTML = '<i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i>';
    screen.append(dim, pulse, scan, brk);
    requestAnimationFrame(() => brk.classList.add('lock'));

    return {
      fromRect,
      release: (didFly) => {
        screen.classList.remove('c-hitstop');
        dim.remove();
        pulse.remove();
        scan.remove();
        brk.remove();
        if (didFly) {
          const drop = document.createElement('div');
          drop.className = 'c-shot-drop';
          screen.appendChild(drop);
          setTimeout(() => drop.remove(), 170);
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
    const iframe = document.querySelector('iframe[src*="frame.pingpong.ai"], iframe');
    const ir = iframe ? iframe.getBoundingClientRect() : { left: 24, top: 80, width: 412, height: window.innerHeight - 120 };
    const tx = composerRect ? (ir.left + composerRect.left + 12) : (ir.left + 20);
    const ty = composerRect ? (ir.top + composerRect.top - 56) : (ir.top + ir.height - 120);
    const accent = captureAccent();
    const w = 78, h = 104;
    const sx = fromRect.left + fromRect.width / 2 - w / 2;
    const sy = fromRect.top + fromRect.height / 2 - h / 2;
    const dx = (tx + 18 - w / 2) - sx;
    const dy = (ty + 25 - h / 2) - sy;

    const g = document.createElement('div');
    g.style.cssText = `position:fixed;left:${sx}px;top:${sy}px;width:${w}px;height:${h}px;z-index:2147483647;pointer-events:none;background:#0a0a0e;border:1.5px solid ${accent};border-radius:11px;padding:7px 6px;box-sizing:border-box;display:flex;flex-direction:column;gap:5px;box-shadow:0 16px 36px rgba(0,0,0,.68);will-change:transform,opacity;`;
    const bar = '<div style="height:3px;width:44%;background:rgba(255,255,255,.26);border-radius:2px;margin:0 auto 2px;"></div>';
    const l1 = '<div style="height:4px;width:78%;background:rgba(255,255,255,.16);border-radius:2px;"></div>';
    const l2 = '<div style="height:4px;width:62%;background:rgba(124,103,255,.52);border-radius:2px;align-self:flex-end;"></div>';
    const hi = `<div style="height:9px;width:100%;border-radius:3px;border:1px solid ${accent};background:${accent}26;margin-top:auto;"></div>`;
    g.innerHTML = appId === 'secret' ? (bar + hi + l1 + l1) : (bar + l1 + l2 + hi);
    document.body.appendChild(g);
    const anim = g.animate([
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.46)`, opacity: 0.94 }
    ], { duration: 255, easing: 'cubic-bezier(.18,.95,.25,1)', fill: 'forwards' });
    anim.onfinish = () => g.remove();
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
    ui.probeBusy = true;
    ui.snapError = '';
    const chosenIdx = Number.isInteger(explicitIdx)
      ? explicitIdx
      : (ui.snap?.entryId === entryId ? (Number(ui.snap.actionIdx) || 0) : 0);
    if (ui.snap && ui.snap.entryId === entryId) {
      ui.snap = null;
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
    if (!sameRoute(r)) {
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
      const ev = findEvidenceEl(entry.app) || shadow?.querySelector('.screen');
      if (ev) flyEvidenceToComposer(ev.getBoundingClientRect(), entry.app, res.composerRect || null);
    }
    if (window.innerWidth < 860) {
      setTimeout(() => { ui.collapsed = true; render(); }, 420);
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
    if (action === 'open-entry') {
      const entry = findEntry(dataset.entry);
      if (!entry || entry.app !== ui.activeApp) return;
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
      ui.snap = null; ui.conflict = null; ui.snapError = '';
      if (ui.activeApp === 'secret') {
        ui.secretView = ui.secretFrom || 'tabs';
      }
      ui.detail[ui.activeApp] = false;
      render();
      return;
    }
    if (action === 'capture-screen') {
      if (ui.capturing) return;
      const entry = captureTarget();
      if (!entry) return;
      ui.conflict = null;
      ui.snapError = '';
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || !canProbe(entry)) {
        ui.snap = { entryId: entry.entryId, app: entry.app, actionIdx: 0, fresh: true };
        render();
        return;
      }
      // 스텔스 셔터 3단계: 반동·미세 떨림 + 얇은 스캔·뷰파인더 잠금 → 아이폰 썸네일 접힘과 함께 고르기 시트 오픈
      ui.capturing = true;
      const hitStop = startHitStop(entry.app);
      setTimeout(() => {
        ui.capturing = false;
        hitStop.release(true);
        ui.snap = { entryId: entry.entryId, app: entry.app, actionIdx: 0, fresh: true };
        render();
      }, 190);
      return;
    }
    if (action === 'choose-move' && dataset.entry) {
      const idx = Number(dataset.idx) || 0;
      ui.conflict = null;
      ui.snapError = '';
      const sourceRect = el?.getBoundingClientRect ? el.getBoundingClientRect() : null;
      await prepareProbe(dataset.entry, null, null, sourceRect, idx);
      return;
    }
    if (action === 'pick-snap-action' && ui.snap) {
      ui.snap.actionIdx = Number(dataset.idx) || 0;
      ui.conflict = null;
      ui.snapError = '';
      render();
      return;
    }
    if (action === 'dismiss-snap') {
      ui.snap = null;
      ui.conflict = null;
      ui.snapError = '';
      render();
      return;
    }
    if (action === 'prepare-probe') { await prepareProbe(dataset.entry); return; }
    if (action === 'overwrite-confirm' && ui.conflict?.overwriteToken) {
      await prepareProbe(ui.conflict.entryId, ui.conflict.overwriteToken);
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
