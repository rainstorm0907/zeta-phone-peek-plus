/**
 * Classic Content Script — zeta 휴대폰 몰래 보기+ 순수 아이콘·패턴 SVG·포맷 유틸 (상태 0)
 */
(() => {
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

  function appIconSvg(key, dateParts = null) {
    const cal = (dateParts || getTodayParts());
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

  function josa(name, cons, vowel) {
    const s = String(name || '').trim();
    if (!s) return cons;
    const ch = s.charCodeAt(s.length - 1);
    if (ch >= 0xac00 && ch <= 0xd7a3) return `${s}${(ch - 0xac00) % 28 !== 0 ? cons : vowel}`;
    return `${s}${vowel}`;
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

  function safeImgUrl(raw) {
    const s = String(raw || '').trim();
    if (!/^(?:https:\/\/|data:image\/)/i.test(s) || /[\r\n"<>]/.test(s)) return '';
    return s;
  }

  globalThis.__ZDP_ICONS__ = {
    PATTERN_PRESETS,
    P,
    APPS,
    STOCK_APPS,
    G,
    SVG_DEFS,
    appIconSvg,
    getTodayParts,
    josa,
    esc,
    br,
    clock,
    sameDay,
    relTime,
    stampOf,
    firstLine,
    smoothPath,
    smudgeSvg,
    linesD,
    safeImgUrl
  };
})();
