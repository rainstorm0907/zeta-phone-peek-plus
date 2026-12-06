// zeta 휴대폰 몰래 보기+ 스타일 시트 (Shadow DOM용 · 빌드 없음)
// 디자인 토큰은 :host 변수에서 한 곳으로 관리한다.
globalThis.__ZDP_STYLES__ = `
    :host {
      all: initial;
      /* 제타 공식 디자인 토큰 (10장 기준) */
      --bg-canvas: #000000;
      --bg-card: #18181b;
      --bg-elevated: #232329;
      --border-subtle: rgba(255,255,255,.08);
      --text-primary: #f5f5f7;
      --text-secondary: rgba(255,255,255,.64);
      --text-muted: rgba(255,255,255,.42);
      --accent: #7c67ff;
      --accent-soft: rgba(124,103,255,.16);
      --radius-card: 16px;
      font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
      color: var(--text-primary);
    }
    * { box-sizing: border-box; -webkit-font-smoothing: antialiased; }
    button { font-family: inherit; border: 0; background: none; color: inherit; cursor: pointer; padding: 0; }
    .mount { width: 100%; height: 100%; pointer-events: auto; }
    .shell { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; }

    /* 비현대 경계 안내 시트 */
    .boundary-sheet {
      width: 100%; height: 100%; display: flex; flex-direction: column;
      background: var(--bg-card); border-radius: 26px;
      border: 1px solid rgba(255,255,255,.08);
      box-shadow: 0 22px 60px rgba(0,0,0,.65); overflow: hidden;
    }
    .bs-head { height: 52px; padding: 0 16px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,.06); }
    .bs-title { font-size: 15px; font-weight: 600; letter-spacing: -.16px; }
    .bs-actions { display: flex; gap: 6px; }
    .bs-ico { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; color: rgba(255,255,255,.7); background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.08); }
    .bs-ico:hover { background: rgba(255,255,255,.11); color: #fff; }
    .bs-body { flex: 1; padding: 36px 26px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; word-break: keep-all; }
    .bs-icon { margin-bottom: 18px; color: rgba(255,255,255,.78); }
    .bs-h { margin: 0 0 10px; font-size: 18px; font-weight: 600; line-height: 1.4; letter-spacing: -.2px; }
    .bs-p { margin: 0 0 8px; font-size: 14px; line-height: 1.6; color: rgba(255,255,255,.72); }
    .bs-sub { margin: 0 0 24px; font-size: 12.5px; line-height: 1.55; color: rgba(255,255,255,.45); }
    .bs-cta { display: inline-flex; align-items: center; gap: 7px; padding: 10px 18px; border-radius: 999px; background: var(--bg-card); color: rgba(255,255,255,.9); border: 1px solid rgba(255,255,255,.12); font-size: 13px; font-weight: 500; }
    .bs-cta:hover { background: var(--bg-elevated); border-color: rgba(167,153,255,.45); }

    /* 티타늄 스마트폰 기기 프레임 */
    .device {
      position: relative;
      flex: 1; min-height: 0; width: 100%; padding: 7px; border-radius: 48px;
      background: linear-gradient(145deg, #3c3d42 0%, #1d1e22 45%, #2b2c32 100%);
      box-shadow: 0 24px 64px rgba(0,0,0,.72), inset 0 1px 1px rgba(255,255,255,.18);
    }
    .device.mobile-full { padding: 0; border-radius: 0; background: var(--bg-canvas); box-shadow: none; }
    .device.mobile-full .screen { border-radius: 0; }
    .screen {
      position: relative; width: 100%; height: 100%;
      border-radius: 41px; overflow: hidden; background: #000;
      box-shadow: inset 0 0 0 1px rgba(255,255,255,.06);
    }
    .view {
      position: relative; width: 100%; height: 100%;
      display: flex; flex-direction: column; overflow: hidden;
    }
    .view.enter { animation: viewIn .22s cubic-bezier(.2,.8,.2,1); }
    @keyframes viewIn { from { opacity: .68; transform: scale(1.018); } to { opacity: 1; transform: scale(1); } }

    /* 월페이퍼 */
    .wall { position: absolute; inset: -16px; background-size: cover; background-position: center 22%; pointer-events: none; z-index: 0; }
    .wall.no-av {
      background:
        radial-gradient(circle at 22% 18%, rgba(103,40,255,.42), transparent 48%),
        radial-gradient(circle at 82% 72%, rgba(78,108,214,.32), transparent 52%),
        linear-gradient(165deg, #171525 0%, #0d0d12 58%, #141220 100%);
    }
    .wall.has-av.wall-lock { filter: blur(3px) brightness(.62) saturate(1.12); transform: scale(1.05); }
    .wall.has-av.wall-pattern { filter: blur(18px) brightness(.4) saturate(1.15); transform: scale(1.1); }
    .wall.has-av { background: var(--wp-img) 58% 22%/cover no-repeat; }
    .wall.has-av.wall-home { filter: blur(5px) brightness(.46) saturate(1.05); transform: scale(1.04); }
    .wall-tint { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
    .wall-tint-lock { background: linear-gradient(180deg, rgba(10,10,14,.55) 0%, rgba(10,10,14,.28) 38%, rgba(10,10,14,.84) 100%); }
    .wall-tint-pattern { background: rgba(11,11,15,.62); }
    .wall-tint-home { background: linear-gradient(180deg, rgba(8,8,12,.42) 0%, rgba(8,8,12,.18) 34%, rgba(8,8,12,.38) 62%, rgba(8,8,12,.72) 100%); }

    /* 상태바 + 다이나믹 아일랜드 */
    .sb {
      position: relative; z-index: 5; height: 40px; padding: 10px 20px 0;
      display: flex; align-items: center; justify-content: space-between;
      font-size: 12px; font-weight: 600; flex-shrink: 0;
      transition: opacity .18s ease;
    }
    .screen.hide-sb .sb { opacity: 0; pointer-events: none; }
    .sb-owner { max-width: 92px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: rgba(255,255,255,.94); }
    .sb-island { position: absolute; left: 50%; top: 10px; transform: translateX(-50%); width: 88px; height: 23px; border-radius: 999px; background: #000; box-shadow: inset 0 0 0 1px rgba(255,255,255,.07); }
    .sb-right { display: flex; align-items: center; gap: 6px; }
    .sb-sys { display: inline-flex; align-items: center; gap: 5px; opacity: .94; }
    .util-bar { position: relative; z-index: 5; padding: 10px 16px 0; display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0; }
    .util-left, .util-right { display: flex; align-items: center; gap: 6px; }
    .zc {
      width: 36px; height: 36px; border-radius: 18px;
      display: grid; place-items: center; color: rgba(255,255,255,.92);
      background: rgba(36,36,40,.86); backdrop-filter: blur(18px);
      border: 1px solid rgba(255,255,255,.09);
      transition: background .16s ease, color .16s ease, border-color .16s ease;
    }
    .zc:hover { background: rgba(54,54,60,.94); color: #fff; border-color: rgba(255,255,255,.22); }
    .zc-demo {
      height: 30px; border-radius: 15px; padding: 0 11px 0 9px;
      display: inline-flex; align-items: center; gap: 5px; white-space: nowrap;
      background: rgba(36,36,40,.72); backdrop-filter: blur(18px);
      border: 1px solid rgba(255,255,255,.12);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.06);
      font-size: 12.5px; font-weight: 600; letter-spacing: -.2px; color: rgba(255,255,255,.86);
      transition: background .16s ease, border-color .16s ease, color .16s ease;
    }
    .zc-demo:hover { border-color: rgba(255,255,255,.22); color: #fff; }
    .zc-demo.is-open, .zc.is-open { border-color: rgba(167,153,255,.55); background: rgba(58,48,110,.72); color: #fff; }

    /* 폰 화면 안 시연용·설정 팝업 시트 */
    .sheet-backdrop {
      position: absolute; inset: 0; z-index: 44;
      background: rgba(0,0,0,.52); backdrop-filter: blur(3px);
    }
    .in-sheet {
      position: absolute; left: 8px; right: 8px; bottom: 8px; z-index: 45;
      max-height: calc(100% - 96px); overflow-y: auto;
      border-radius: 32px; padding: 10px 16px 18px;
      background: rgba(30,30,34,.95); backdrop-filter: blur(28px) saturate(1.3);
      border: 1px solid rgba(255,255,255,.10);
      box-shadow: 0 -12px 40px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.08);
      animation: sheetUp .24s cubic-bezier(.2,.8,.2,1);
      color: #f5f5f7;
    }
    @keyframes sheetUp { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .in-sheet { animation: none; } }
    .in-sheet .grab { width: 36px; height: 5px; border-radius: 3px; background: rgba(255,255,255,.22); margin: 0 auto 10px; }
    .in-sheet .hd { display: flex; align-items: center; justify-content: space-between; margin-bottom: 4px; padding: 0 2px; }
    .in-sheet .ttl { font-size: 18px; font-weight: 700; letter-spacing: -.3px; color: #fff; }
    .in-sheet .x {
      width: 30px; height: 30px; border-radius: 15px; display: grid; place-items: center;
      background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.08); color: rgba(255,255,255,.86);
    }
    .in-sheet .x:hover { background: rgba(255,255,255,.16); color: #fff; }
    .in-sheet .sub { font-size: 12.5px; color: rgba(255,255,255,.5); padding: 0 2px; margin-bottom: 14px; }
    .in-sheet .lbl { font-size: 12px; font-weight: 600; color: rgba(255,255,255,.55); padding: 0 4px; margin: 16px 0 8px; }
    .in-sheet .cta {
      width: 100%; height: 48px; border-radius: 24px; background: #6728ff; color: #fff;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      font-size: 14.5px; font-weight: 700; letter-spacing: -.2px;
      box-shadow: 0 8px 20px rgba(103,40,255,.35); transition: background .15s ease, opacity .15s ease;
    }
    .in-sheet .cta:hover:not(:disabled) { background: #5220cc; }
    .in-sheet .cta:disabled, .in-sheet .cta2:disabled { opacity: .48; cursor: default; }
    .in-sheet .cta2 {
      width: 100%; height: 44px; border-radius: 22px; margin-top: 12px;
      background: #2a2a2e; border: 1px solid rgba(255,255,255,.1);
      display: flex; align-items: center; justify-content: center; gap: 7px;
      font-size: 13.5px; font-weight: 600; color: #ece9ff; transition: background .15s ease, border-color .15s ease;
    }
    .in-sheet .cta2:hover:not(:disabled) { background: #333339; border-color: rgba(255,255,255,.22); }
    .in-sheet .cap2 { font-size: 12px; line-height: 1.5; color: rgba(255,255,255,.5); text-align: center; margin-top: 8px; word-break: keep-all; }
    .in-sheet .list { border-radius: 18px; background: #212122; border: 1px solid rgba(255,255,255,.06); overflow: hidden; }
    .in-sheet .opt {
      width: 100%; text-align: left; display: flex; align-items: center; gap: 12px;
      padding: 12px 14px; border: 1.5px solid transparent; border-radius: 18px;
      transition: border-color .15s ease, background .15s ease;
    }
    .in-sheet .list .opt:not(:first-child) { box-shadow: 0 -1px 0 rgba(255,255,255,.06); }
    .in-sheet .opt:hover { border-color: rgba(255,255,255,.22); }
    .in-sheet .opt.sel { border-color: #7c67ff; background: rgba(124,103,255,.08); }
    .in-sheet .opt .tx { flex: 1; min-width: 0; }
    .in-sheet .opt .t { font-size: 14px; font-weight: 600; color: #f5f5f7; display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
    .in-sheet .opt .m { font-size: 12px; color: rgba(255,255,255,.5); margin-top: 2px; }
    .in-sheet .rd {
      width: 20px; height: 20px; border-radius: 10px; flex-shrink: 0;
      border: 1.8px solid rgba(255,255,255,.3); display: grid; place-items: center;
    }
    .in-sheet .opt.sel .rd { border-color: #7c67ff; background: #7c67ff; }
    .in-sheet .opt.sel .rd::after { content: ""; width: 7px; height: 7px; border-radius: 50%; background: #fff; }
    .in-sheet .badge {
      display: inline-flex; align-items: center; gap: 3px; height: 20px; padding: 0 7px; border-radius: 10px;
      background: rgba(52,199,89,.14); color: #6fdc8c; font-size: 11px; font-weight: 700;
    }
    .in-sheet .keyrow { display: flex; padding: 2px 14px 10px 46px; }
    .in-sheet .keyframe { width: 100%; height: 40px; border: 0; background: transparent; color-scheme: dark; }
    .in-sheet .khint { font-size: 11.5px; line-height: 1.45; color: rgba(255,255,255,.42); padding: 0 14px 12px 46px; margin-top: -2px; word-break: keep-all; }
    .in-sheet .seg {
      display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px;
      border-radius: 16px; background: #212122; border: 1px solid rgba(255,255,255,.06);
    }
    .in-sheet .seg button {
      border-radius: 12px; padding: 8px 6px; font-size: 13px; font-weight: 600;
      color: rgba(255,255,255,.64); border: 1.5px solid transparent; transition: border-color .15s, background .15s, color .15s;
    }
    .in-sheet .seg button:hover { border-color: rgba(255,255,255,.22); }
    .in-sheet .seg button span { display: block; font-size: 11px; font-weight: 500; color: rgba(255,255,255,.45); margin-top: 2px; }
    .in-sheet .seg .sel { background: rgba(124,103,255,.16); border-color: #7c67ff; color: #fff; }
    .in-sheet .seg .sel span { color: #c9bfff; }

    /* iOS 26 리퀴드 글래스 공용 바 */
    .ios-bar {
      position: relative; z-index: 6; height: 50px; padding: 6px 14px 4px;
      display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0;
    }
    .gl-cir {
      width: 36px; height: 36px; border-radius: 50%;
      display: grid; place-items: center; color: rgba(255,255,255,.92);
      background: rgba(34,34,38,.78); backdrop-filter: blur(20px);
      border: 1px solid rgba(255,255,255,.14);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 4px 14px rgba(0,0,0,.45);
    }
    .gl-cir:hover { background: rgba(50,50,56,.9); }
    .gl-pill {
      height: 36px; border-radius: 999px; padding: 0 6px;
      display: inline-flex; align-items: center; gap: 4px;
      background: rgba(34,34,38,.78); backdrop-filter: blur(20px);
      border: 1px solid rgba(255,255,255,.14);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 4px 14px rgba(0,0,0,.45);
    }
    .gl-seg {
      width: 32px; height: 30px; border-radius: 999px;
      display: grid; place-items: center; color: rgba(255,255,255,.9);
    }
    .gl-seg:hover { background: rgba(255,255,255,.1); }
    .gl-done {
      height: 36px; padding: 0 16px; border-radius: 999px; font-size: 13.5px; font-weight: 600; color: #fff;
      background: rgba(34,34,38,.82); backdrop-filter: blur(20px);
      border: 1px solid rgba(255,255,255,.15);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.16);
    }

    /* 멀티캐릭터 전환 바 */
    .spk-bar { position: relative; z-index: 4; display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 10px; padding: 0 12px; }
    .spk-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 500; background: rgba(255,255,255,.12); color: rgba(255,255,255,.8); backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,.12); }
    .spk-chip.on { background: rgba(103,40,255,.35); border-color: #7c67ff; color: #fff; }
    .spk-av { width: 16px; height: 16px; border-radius: 50%; object-fit: cover; }

    .hi { position: relative; z-index: 5; width: 118px; height: 4px; border-radius: 999px; background: rgba(255,255,255,.36); margin: 6px auto 7px; flex-shrink: 0; }
    .hi-btn {
      position: relative; z-index: 6; width: 100%; height: 20px; flex-shrink: 0;
      display: grid; place-items: center; background: transparent;
    }
    .hi-btn .hi { margin: 0; transition: background .14s, width .14s; }
    .hi-btn:hover .hi { background: rgba(255,255,255,.82); width: 132px; }

    /* Stage 1: 잠금 화면 */
    .lk-top { position: relative; z-index: 3; text-align: center; padding: 12px 20px 10px; }
    .lk-lock { margin-bottom: 10px; opacity: .92; }
    .lk-date { font-size: 14px; font-weight: 500; color: rgba(255,255,255,.82); }
    .lk-time { font-size: 46px; font-weight: 600; letter-spacing: -1.4px; line-height: 1.1; margin-top: 4px; }
    .lk-notes { position: relative; z-index: 3; margin-top: auto; padding: 0 14px 12px; display: flex; flex-direction: column; gap: 9px; }
    .nt { width: 100%; text-align: left; display: flex; align-items: center; gap: 11px; padding: 12px 13px; border-radius: 20px; background: rgba(28,28,32,.66); backdrop-filter: blur(22px) saturate(150%); border: 1px solid rgba(255,255,255,.12); transition: transform .15s, background .15s; }
    .nt:hover { background: rgba(40,40,46,.78); transform: translateY(-1px); }
    .nt.fresh { border-color: rgba(124,103,255,.55); background: rgba(34,30,48,.76); }
    .nt-fresh-dot { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #7c67ff; margin-right: 6px; vertical-align: 1px; }
    .nt-ic { width: 38px; height: 38px; flex-shrink: 0; }
    .nt-ic svg { width: 100%; height: 100%; display: block; }
    .nt-mid { flex: 1; min-width: 0; }
    .nt-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
    .nt-t { font-size: 13px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nt-tm { font-size: 11px; color: rgba(255,255,255,.5); flex-shrink: 0; }
    .nt-b { font-size: 12.5px; line-height: 1.4; color: rgba(255,255,255,.78); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: keep-all; }
    .lk-unlock { position: relative; z-index: 3; margin: 4px auto; padding: 10px 18px; display: inline-flex; flex-direction: column; align-items: center; gap: 5px; color: rgba(255,255,255,.78); font-size: 12.5px; font-weight: 500; }

    /* Stage 2: 3x3 패턴 */
    .pt-head { position: relative; z-index: 3; text-align: center; padding: 26px 20px 8px; }
    .pt-title { margin-top: 12px; font-size: 16px; font-weight: 600; }
    .pt-cap { margin-top: 6px; font-size: 12.5px; color: rgba(255,255,255,.55); min-height: 18px; }
    .pt-cap.err { color: #f04438; font-weight: 500; }
    .pt-grid-wrap { position: relative; z-index: 3; flex: 1; display: grid; place-items: center; padding: 8px; }
    .pt-grid { position: relative; width: 264px; height: 264px; touch-action: none; user-select: none; }
    @media (max-height: 680px) { .pt-grid { transform: scale(.88); } }
    .pt-grid .smudge { position: absolute; inset: -30px; width: 324px; height: 324px; pointer-events: none; }
    .sm-body { fill: none; stroke: rgba(255,255,255,.115); stroke-linecap: round; stroke-linejoin: round; }
    .sm-core { fill: none; stroke: rgba(255,255,255,.075); stroke-linecap: round; stroke-linejoin: round; }
    .sm-sheen { fill: none; stroke: rgba(255,255,255,.34); stroke-linecap: round; stroke-linejoin: round; }
    .sm-ridge { fill: none; stroke: rgba(255,255,255,.125); stroke-width: .75; }
    .pt-grid .lines { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .pt-grid .lines path { fill: none; stroke: rgba(255,255,255,.68); stroke-width: 4.5; stroke-linecap: round; stroke-linejoin: round; transition: opacity .18s; }
    .pt-grid .dot { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%; display: grid; place-items: center; transition: background .12s, box-shadow .12s; }
    .pt-grid .dot i { width: 11px; height: 11px; border-radius: 50%; background: rgba(255,255,255,.52); transition: transform .12s, background .12s; }
    .pt-grid .dot.on { background: rgba(255,255,255,.12); box-shadow: 0 0 0 1px rgba(255,255,255,.26); }
    .pt-grid .dot.on i { background: #fff; transform: scale(1.25); }
    .pt-grid.ok .dot.on { background: rgba(124,103,255,.25); box-shadow: 0 0 18px rgba(124,103,255,.6); }
    .pt-grid.ok .lines path { stroke: #a799ff; }
    .pt-grid.err .dot.on { background: rgba(240,68,56,.18); box-shadow: 0 0 0 1px rgba(240,68,56,.5); }
    .pt-grid.err .dot.on i { background: #f04438; }
    .pt-grid.err .lines path { stroke: #f04438; }
    .pt-grid.fade .lines path { opacity: 0; }
    .pt-grid.shake { animation: patShake .32s ease; }
    @keyframes patShake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-6px)} 40%{transform:translateX(6px)} 65%{transform:translateX(-4px)} 85%{transform:translateX(3px)} }
    .pt-foot { position: relative; z-index: 3; padding: 8px 26px 10px; display: flex; align-items: center; justify-content: space-between; font-size: 13px; color: rgba(255,255,255,.72); }
    .pt-skip { color: rgba(167,153,255,.85); font-size: 12px; }

    /* Stage 3: 홈 화면 */
    .hm-head { position: relative; z-index: 3; text-align: center; padding: 12px 16px 8px; }
    .hm-time { font-size: 30px; font-weight: 600; letter-spacing: -.8px; }
    .hm-date { font-size: 12px; color: rgba(255,255,255,.68); margin-top: 2px; }
    .stock-grid { position: relative; z-index: 3; padding: 14px 20px 8px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 10px; }
    .app-ic { display: flex; flex-direction: column; align-items: center; gap: 5px; }
    .app-ic.stock { opacity: .78; filter: saturate(.8); }
    .app-ic.stock { cursor: pointer; }
    .dr-fake-send { cursor: pointer; }
    .mini-shake { animation: mShake .28s ease-in-out; }
    @keyframes mShake {
      0%, 100% { transform: translateX(0); }
      25% { transform: translateX(-3px); }
      55% { transform: translateX(3px); }
      80% { transform: translateX(-1.5px); }
    }
    .mini-toast {
      position: absolute; top: 9px; left: 50%; transform: translateX(-50%); z-index: 62;
      height: 34px; padding: 0 14px 0 6px; border-radius: 17px; white-space: nowrap; pointer-events: none;
      background: #000; color: #f4f4f6; font-size: 12px; font-weight: 600;
      display: inline-flex; align-items: center; gap: 7px;
      box-shadow: 0 0 0 1px rgba(255,255,255,.1), 0 10px 26px rgba(0,0,0,.74);
      animation: tIsland .2s cubic-bezier(.16,1,.3,1);
    }
    .mt-ic {
      width: 22px; height: 22px; border-radius: 11px; flex-shrink: 0;
      display: grid; place-items: center; background: rgba(255,255,255,.13); color: #f4f4f6;
    }
    .mt-ic svg { width: 11px; height: 13px; display: block; }
    .mt-ic.red { background: rgba(229,72,77,.22); color: #ff8a8e; }
    .mt-ic.vio { background: rgba(124,103,255,.26); color: #c4b8ff; }
    .mt-sub { color: rgba(255,255,255,.5); font-weight: 500; }
    @keyframes tIsland { from { opacity: 0; transform: translate(-50%, -4px) scale(.86); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } }

    /* 잠금화면 반쯤 잘린 알림 (감질맛) */
    .lk-teaser {
      width: calc(100% - 22px); margin-top: 10px; padding: 8px 10px; border-radius: 13px;
      background: rgba(24,24,30,.66); backdrop-filter: blur(12px);
      border: 1px solid rgba(255,255,255,.1); text-align: left;
      display: flex; flex-direction: column; gap: 3px; position: relative; overflow: hidden;
    }
    .lk-ts-top { display: flex; justify-content: space-between; font-size: 9.5px; color: rgba(255,255,255,.55); font-weight: 600; }
    .lk-ts-body {
      font-size: 10.5px; color: rgba(255,255,255,.88); white-space: nowrap; overflow: hidden;
      -webkit-mask-image: linear-gradient(90deg, #000 54%, transparent 98%);
      mask-image: linear-gradient(90deg, #000 54%, transparent 98%);
    }
    .reply-card.rc-glow {
      box-shadow: 0 0 0 2px rgba(124,103,255,.62), 0 12px 30px rgba(124,103,255,.28);
      transition: box-shadow .35s ease;
    }
    .app-empty {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 12px; color: rgba(255,255,255,.58); font-size: 13px; padding: 24px;
    }
    .ic-box { position: relative; width: 52px; height: 52px; }
    .ic-box.md { width: 54px; height: 54px; }
    .ic-box svg { width: 100%; height: 100%; display: block; border-radius: 14px; }
    .ic-lbl { font-size: 11px; color: rgba(255,255,255,.88); font-weight: 500; letter-spacing: -.1px; }
    .tray { position: relative; z-index: 4; margin: auto 12px 6px; padding: 12px 14px 14px; border-radius: 30px; background: rgba(28,27,36,.68); backdrop-filter: blur(26px) saturate(165%); border: 1px solid rgba(167,153,255,.26); box-shadow: 0 12px 32px rgba(0,0,0,.4), inset 0 1px 0 rgba(255,255,255,.1); transition: border-color .22s ease, box-shadow .22s ease; }
    .tray.nudge { border-color: rgba(167,153,255,.78); box-shadow: 0 0 0 3px rgba(124,103,255,.18), 0 0 28px rgba(124,103,255,.34), inset 0 1px 0 rgba(255,255,255,.12); }
    .tray-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; padding: 0 4px; }
    .tray-brand { display: inline-flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 600; color: #c4b8ff; }
    .tray-sub { font-size: 11px; color: rgba(255,255,255,.5); }
    .tray-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
    .app-ic.ours { transition: transform .15s; }
    .app-ic.ours:hover { transform: translateY(-2px); }
    .ndot {
      position: absolute; top: -3px; right: -3px;
      width: 13px; height: 13px; border-radius: 50%;
      background: #ff3b30; border: 2px solid #1c1b24;
      box-shadow: 0 1px 3px rgba(0,0,0,.45);
      pointer-events: none;
    }

    .loading-cover { position: absolute; inset: 0; z-index: 12; background: rgba(0,0,0,.84); backdrop-filter: blur(14px); display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 28px; text-align: center; word-break: keep-all; }
    .spinner { width: 28px; height: 28px; border-radius: 50%; border: 2.5px solid rgba(167,153,255,.22); border-top-color: #7c67ff; animation: spin .8s linear infinite; margin-bottom: 14px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .ld-title { font-size: 15px; font-weight: 600; margin-bottom: 6px; }
    .ld-sub { font-size: 12.5px; line-height: 1.5; color: rgba(255,255,255,.58); }

    /* Stage 4: 순검정 iOS 앱 공용 */
    .ap.app-black { background: #000; }
    .ap-scroll { flex: 1; overflow-y: auto; word-break: keep-all; }
    .ap-scroll::-webkit-scrollbar { width: 3px; }
    .ap-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.16); border-radius: 99px; }

    /* 4A: ZPT (제타 × iOS ChatGPT 믹스) */
    .zpt-head-mid { display: inline-flex; align-items: center; gap: 5px; font-size: 15px; font-weight: 600; color: #fff; }
    .zpt-head-mid small { font-size: 11.5px; font-weight: 500; color: rgba(167,153,255,.72); }
    .zpt-head-pill {
      height: 34px; padding: 0 13px 0 15px; border-radius: 999px;
      background: rgba(34,34,38,.86); border: 1px solid rgba(255,255,255,.12);
      display: inline-flex; align-items: center; gap: 5px;
      font-size: 14.5px; font-weight: 600; color: #fff;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.1);
    }
    .zpt-head-pill svg { width: 7px; height: 11px; color: rgba(255,255,255,.55); }
    .zpt-top-pill .gl-seg.dim { opacity: .55; cursor: default; }
    .zpt-scroll { padding: 8px 16px 64px 28px; }
    .zpt-stamp { text-align: center; font-size: 11.5px; color: rgba(255,255,255,.48); margin: 4px 0 16px; }
    .zpt-thread { display: flex; flex-direction: column; gap: 16px; }
    .zpt-u {
      align-self: flex-end; max-width: 82%;
      padding: 11px 15px; border-radius: 20px;
      background: #2f2f33; border: 1px solid rgba(255,255,255,.07); color: #f5f5f7;
      font-size: 14px; line-height: 1.5;
    }
    .zpt-a { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; padding-right: 4px; }
    .zpt-think {
      display: inline-flex; align-items: center; gap: 6px;
      font-size: 13px; color: rgba(255,255,255,.54); font-weight: 400;
    }
    .zpt-think:hover { color: rgba(255,255,255,.8); }
    .zpt-think.open svg { transform: rotate(90deg); }
    .zpt-think-box {
      padding: 8px 11px; border-radius: 12px;
      background: rgba(124,103,255,.08); border-left: 2px solid rgba(167,153,255,.5);
      font-size: 12px; line-height: 1.5; color: rgba(255,255,255,.68);
    }
    .zpt-a-txt { font-size: 14.5px; line-height: 1.68; color: #f5f5f7; }
    .zpt-act-row { display: flex; align-items: center; gap: 14px; color: rgba(255,255,255,.48); margin-top: 2px; }
    .zpt-comp-wrap { padding: 6px 12px 4px; flex-shrink: 0; display: flex; align-items: center; gap: 8px; }
    .zpt-comp-plus {
      width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0;
      background: rgba(34,34,38,.88); border: 1px solid rgba(255,255,255,.12);
      color: rgba(255,255,255,.88); display: grid; place-items: center;
    }
    .zpt-comp {
      flex: 1; height: 42px; padding: 0 5px 0 15px; border-radius: 999px;
      display: flex; align-items: center; gap: 10px;
      background: rgba(34,34,38,.78); border: 1px solid rgba(255,255,255,.14);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.12);
    }
    .zpt-comp-ic { color: rgba(255,255,255,.72); display: flex; }
    .zpt-comp-ph { flex: 1; text-align: left; font-size: 13.5px; color: rgba(255,255,255,.46); }
    .zpt-comp-wave {
      width: 32px; height: 32px; border-radius: 50%; flex-shrink: 0;
      background: #ffffff; color: #000000; display: grid; place-items: center;
    }
    .zpt-comp-wave svg { width: 15px; height: 15px; }

    /* ZPT 왼쪽 세션 목록 사이드바 (IMG_3108 그대로) */
    .zpt-drawer-backdrop { position: absolute; inset: 40px 0 0 0; z-index: 20; background: rgba(0,0,0,.62); backdrop-filter: blur(4px); display: flex; justify-content: flex-start; }
    .zpt-drawer { width: 82%; height: 100%; background: #000; border-right: 1px solid rgba(255,255,255,.08); display: flex; flex-direction: column; padding: 14px 16px 28px 26px; box-shadow: 12px 0 32px rgba(0,0,0,.7); }
    .zpt-dr-nav { display: flex; flex-direction: column; gap: 14px; padding: 4px 0 18px; }
    .zpt-dr-top { display: inline-flex; align-items: center; gap: 11px; font-size: 15px; font-weight: 600; color: #fff; text-align: left; }
    .zpt-dr-top.dim { color: rgba(255,255,255,.78); }
    .zpt-dr-sec { margin: 8px 0 8px; font-size: 12px; font-weight: 600; color: rgba(255,255,255,.45); }
    .zpt-dr-list { display: flex; flex-direction: column; gap: 4px; }
    .zpt-dr-item { width: 100%; text-align: left; padding: 10px 8px; border-radius: 10px; font-size: 14px; font-weight: 500; color: rgba(255,255,255,.82); }
    .zpt-dr-item:hover { background: rgba(255,255,255,.06); }
    .zpt-dr-item.on { background: rgba(255,255,255,.1); color: #fff; }
    .zpt-dr-item span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .zpt-dr-item small { display: block; font-size: 11px; color: rgba(255,255,255,.4); margin-top: 2px; }
    .zpt-dr-foot { margin-top: auto; padding-top: 12px; display: flex; align-items: center; gap: 8px; }
    .zpt-dr-searchbar {
      flex: 1; height: 38px; padding: 0 6px 0 12px; border-radius: 999px;
      background: rgba(34,34,38,.9); border: 1px solid rgba(255,255,255,.12);
      display: flex; align-items: center; gap: 8px; font-size: 13px; color: rgba(255,255,255,.5);
    }
    .zpt-dr-searchbar span:nth-child(2) { flex: 1; }
    .zpt-dr-compose {
      width: 38px; height: 38px; border-radius: 50%; flex-shrink: 0;
      background: rgba(34,34,38,.9); border: 1px solid rgba(255,255,255,.12);
      color: #fff; display: grid; place-items: center;
    }
    .zpt-dr-srch { color: rgba(255,255,255,.72); display: flex; }
    .zpt-dr-init { width: 26px; height: 26px; border-radius: 50%; background: #644dd6; display: grid; place-items: center; font-size: 11.5px; font-weight: 600; color: #fff; }

    /* 4B: 시크릿 탭 스위처 (IMG_3104) */
    .chr-seg {
      height: 36px; padding: 3px; border-radius: 999px;
      display: inline-flex; align-items: center; gap: 4px;
      background: rgba(34,34,38,.82); border: 1px solid rgba(255,255,255,.14);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.14);
    }
    .chr-seg-on { height: 28px; padding: 0 14px; border-radius: 999px; background: #fff; color: #111; display: grid; place-items: center; }
    .chr-seg-off { height: 28px; padding: 0 11px; display: grid; place-items: center; color: rgba(255,255,255,.78); }
    .chr-cnt { font-style: normal; font-size: 10.5px; font-weight: 700; border: 1.6px solid currentColor; border-radius: 4px; padding: 1px 4px; line-height: 1.1; }
    .chr-scroll { padding: 14px 12px 24px 28px; }
    .chr-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .chr-card {
      width: 100%; text-align: left; border-radius: 18px; overflow: hidden; background: #1e1f22;
      border: 1px solid rgba(255,255,255,.1);
      display: flex; flex-direction: column; height: 300px; transition: transform .15s, border-color .15s;
    }
    .chr-card:hover { transform: translateY(-2px); }
    .chr-card.active { border: 1.8px solid rgba(255,255,255,.9); box-shadow: 0 10px 26px rgba(0,0,0,.55); }
    .chr-card-hd {
      height: 30px; padding: 0 8px; background: var(--bg-elevated); flex-shrink: 0;
      display: flex; align-items: center; gap: 5px; font-size: 11px; font-weight: 600; color: #fff;
    }
    .chr-card-ic { color: rgba(255,255,255,.8); display: flex; transform: scale(.78); flex-shrink: 0; }
    .chr-card-t { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chr-card-x { color: rgba(255,255,255,.65); display: flex; transform: scale(.8); }
    .chr-card-bd { flex: 1; padding: 7px 8px 9px; background: #151619; display: flex; flex-direction: column; gap: 6px; overflow: hidden; }
    .chr-mini-top { display: flex; align-items: center; justify-content: space-between; padding: 0 2px; }
    .chr-mini-logo { font-size: 10.5px; font-weight: 800; color: #fff; letter-spacing: -.3px; }
    .chr-mini-logo i { font-style: normal; color: #7c67ff; }
    .chr-mini-login { font-size: 7.5px; font-weight: 600; padding: 1.5px 5px; border-radius: 999px; background: #d5ddff; color: #111; }
    .chr-mini-bar {
      height: 19px; padding: 0 7px; border-radius: 999px; background: #292a2e;
      display: flex; align-items: center; font-size: 8.5px; color: rgba(255,255,255,.86);
    }
    .chr-mini-bar span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .chr-mini-tabs { display: flex; gap: 7px; font-size: 7.5px; color: rgba(255,255,255,.45); border-bottom: 1px solid rgba(255,255,255,.07); padding-bottom: 4px; }
    .chr-mini-tabs .on { color: #fff; font-weight: 600; border-bottom: 1.5px solid #7c67ff; padding-bottom: 3px; margin-bottom: -5px; }
    .chr-mini-res { display: flex; flex-direction: column; gap: 5px; flex: 1; overflow: hidden; }
    .chr-mini-ai { display: inline-flex; align-items: center; gap: 3px; font-size: 8.5px; font-weight: 700; color: #b6abff; }
    .chr-mini-ai svg { width: 8px; height: 8px; }
    .chr-mini-hl {
      font-size: 9px; line-height: 1.4; color: #fff;
      background: rgba(103,40,255,.32); border-radius: 4px; padding: 3px 5px;
      display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden;
    }
    .chr-mini-sn { font-size: 8px; line-height: 1.45; color: rgba(255,255,255,.55); display: -webkit-box; -webkit-line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }
    .chr-skel { margin-top: 2px; display: flex; flex-direction: column; gap: 3.5px; }
    .chr-skel span { display: block; height: 4px; border-radius: 4px; background: rgba(255,255,255,.1); width: 90%; }
    .chr-skel span.w70 { width: 60%; }
    .chr-mini-post { font-size: 8.5px; font-weight: 600; color: var(--accent); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding-top: 4px; border-top: 1px solid rgba(255,255,255,.06); }
    .chr-edit { font-size: 13px; font-weight: 500; color: rgba(255,255,255,.55); }
    .chr-foot { padding: 8px 16px 6px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .chr-plus { width: 42px; height: 42px; border-radius: 50%; background: #fff; color: #000; display: grid; place-items: center; box-shadow: 0 6px 20px rgba(0,0,0,.5); }
    .chr-foot .gl-done { justify-self: end; }

    /* 4B-2: 시크릿 탭 상세 검색 페이지 (IMG_3106 × 제타 믹스 zearch.io) */
    .zr-top {
      height: 44px; padding: 0 14px; background: var(--bg-card);
      display: flex; align-items: center; justify-content: space-between;
      border-bottom: 1px solid rgba(255,255,255,.07); flex-shrink: 0;
    }
    .zr-inc-cir { width: 26px; height: 26px; border-radius: 50%; background: rgba(255,255,255,.08); color: rgba(255,255,255,.82); display: grid; place-items: center; }
    .zr-dom { font-size: 13.5px; font-weight: 600; color: #fff; letter-spacing: -.1px; }
    .zr-sh { width: 26px; height: 26px; color: rgba(255,255,255,.82); display: grid; place-items: center; }
    .zr-scroll { padding: 10px 14px 64px 28px; background: var(--bg-canvas); }
    .zr-brand-row { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; margin: 2px 0 12px; }
    .zr-menu { justify-self: start; color: rgba(255,255,255,.76); display: flex; padding-left: 8px; }
    .zr-logo { justify-self: center; font-size: 21px; font-weight: 700; letter-spacing: -.6px; color: #fff; }
    .zr-logo b { color: var(--accent); font-weight: 800; }
    .zr-login { justify-self: end; font-size: 11.5px; font-weight: 600; color: #18191c; background: #d2e3fc; padding: 5px 12px; border-radius: 999px; }
    .zr-searchbar {
      height: 40px; padding: 0 13px; border-radius: 999px; background: var(--bg-elevated);
      display: flex; align-items: center; gap: 9px; margin-bottom: 10px;
    }
    .zr-s-ic, .zr-s-mic { color: rgba(255,255,255,.6); display: flex; flex-shrink: 0; }
    .zr-s-q { flex: 1; font-size: 13.5px; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .zr-tabs {
      display: flex; gap: 14px; font-size: 12px; color: rgba(255,255,255,.52);
      border-bottom: 1px solid rgba(255,255,255,.08); padding-bottom: 8px; margin-bottom: 12px;
    }
    .zr-tabs .on { color: #fff; font-weight: 600; position: relative; }
    .zr-tabs .on::after { content: ""; position: absolute; left: 0; right: 0; bottom: -9px; height: 2px; background: #7c67ff; border-radius: 2px; }
    .zr-ai { padding-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,.08); margin-bottom: 14px; }
    .zr-ai-hd { display: inline-flex; align-items: center; gap: 5px; font-size: 12.5px; font-weight: 600; color: #e2dcff; margin-bottom: 10px; }
    .zr-ai-p { margin: 0 0 10px; font-size: 13.5px; line-height: 1.6; color: #f2f2f7; }
    .zr-ai-p.sub { color: rgba(255,255,255,.78); font-size: 13px; }
    .zr-hl { background: rgba(103,40,255,.42); color: #fff; padding: 1px 3px; border-radius: 4px; box-decoration-break: clone; }
    .zr-more {
      height: 36px; border-radius: 999px; border: 1px solid rgba(255,255,255,.16);
      display: flex; align-items: center; justify-content: center; gap: 5px;
      font-size: 12.5px; color: rgba(255,255,255,.82);
    }
    .zr-post { display: flex; flex-direction: column; gap: 6px; }
    .zr-post-meta { display: flex; align-items: center; gap: 8px; }
    .zr-post-ic { width: 24px; height: 24px; border-radius: 50%; background: #302848; color: #c4b8ff; font-size: 12px; font-weight: 700; display: grid; place-items: center; }
    .zr-post-ic.alt { background: #263248; color: #9dc4ff; }
    .zr-post-src { font-size: 12px; font-weight: 600; color: rgba(255,255,255,.88); }
    .zr-post-sub { font-size: 10.5px; color: rgba(255,255,255,.48); }
    .zr-post-t { font-size: 14.5px; font-weight: 600; color: var(--accent); line-height: 1.4; }
    .zr-post-sn { font-size: 12.5px; line-height: 1.5; color: rgba(255,255,255,.68); }
    .zr-post-stat { display: flex; gap: 10px; font-size: 11px; color: rgba(255,255,255,.44); margin-top: 2px; }
    .zr-post-sep { margin-top: 14px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.08); }
    .zr-foot {
      height: 44px; padding: 0 16px; background: #1e1f22; border-top: 1px solid rgba(255,255,255,.07);
      display: flex; align-items: center; justify-content: space-between; flex-shrink: 0;
    }
    .zr-f-btn { width: 32px; height: 32px; display: grid; place-items: center; color: rgba(255,255,255,.85); }
    .zr-f-btn.dim { opacity: .35; }
    .zr-f-plus { width: 32px; height: 32px; border-radius: 50%; background: rgba(255,255,255,.1); color: #fff; display: grid; place-items: center; }
    /* Zearch 검색 결과 보강 (모바일 Chrome 구글 다크모드 기준) */
    .zr-s-mic { margin-left: auto; color: rgba(255,255,255,.62); display: flex; flex-shrink: 0; }
    .zr-post-sn { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .zr-sec-h { font-size: 13.5px; font-weight: 600; color: rgba(255,255,255,.88); margin: 16px 0 4px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,.08); }
    .zr-rel-list { display: flex; flex-direction: column; }
    .zr-rel-row { display: flex; align-items: center; gap: 10px; padding: 10px 2px; border-bottom: 1px solid rgba(255,255,255,.07); font-size: 13px; color: rgba(255,255,255,.86); text-align: left; }
    .zr-rel-row:last-child { border-bottom: 0; }
    .zr-rel-row i { display: flex; flex: none; color: rgba(255,255,255,.46); font-style: normal; }
    .zr-rel-row.seen i { color: #a799ff; }
    .zr-rel-row span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .zr-rel-arr { display: flex; flex: none; color: rgba(255,255,255,.32); font-style: normal; }

    /* 4C: 임시저장 메시지 앱 */
    .dr-nav-name { font-size: 15.5px; font-weight: 600; color: #fff; }
    .dr-scroll { padding: 12px 16px 14px 28px; display: flex; flex-direction: column; }
    .dr-thread { display: flex; flex-direction: column; gap: 7px; }
    .dr-date { text-align: center; font-size: 11px; color: rgba(255,255,255,.4); margin-bottom: 4px; }
    .dr-recv { align-self: flex-start; max-width: 82%; padding: 8px 12px; border-radius: 4px 16px 16px 16px; background: var(--bg-card); color: rgba(255,255,255,.92); font-size: 13.5px; line-height: 1.45; }
    .dr-sent { align-self: flex-end; max-width: 82%; padding: 8px 12px; border-radius: 16px 4px 16px 16px; background: #7c67ff; color: #fff; font-size: 14px; line-height: 1.45; }
    .dr-sent-time { align-self: flex-end; font-size: 10.5px; color: rgba(255,255,255,.4); margin-top: 1px; }
    .dr-empty-hint { text-align: center; font-size: 12px; color: rgba(255,255,255,.38); padding: 12px 0; }
    .dr-draft-wrap { padding: 4px 12px 8px; flex-shrink: 0; }
    .dr-draft-head { display: flex; align-items: center; justify-content: space-between; margin: 0 2px 5px 6px; }
    .dr-draft-lbl { font-size: 11px; color: rgba(255,255,255,.38); }
    .dr-pill { display: flex; align-items: flex-end; gap: 10px; padding: 11px 11px 11px 15px; border-radius: 22px; background: #1a1a1d; border: 1px solid rgba(255,255,255,.12); }
    .dr-pill-body { flex: 1; font-size: 13.5px; line-height: 1.55; color: rgba(255,255,255,.92); white-space: pre-wrap; padding: 2px 0; }
    .dr-caret { display: inline-block; width: 2px; height: 15px; margin-left: 2px; vertical-align: -2px; background: #7c67ff; animation: blink 1.05s steps(1) infinite; }
    @keyframes blink { 50% { opacity: 0; } }
    .dr-fake-send { flex-shrink: 0; width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: rgba(124,103,255,.38); color: rgba(255,255,255,.78); }

    /* 4C-0: 메시지 목록 (iOS 다크) */
    .ios-srch {
      height: 34px; padding: 0 11px; margin-bottom: 12px; border-radius: 11px;
      background: var(--bg-card); color: rgba(255,255,255,.42);
      display: flex; align-items: center; gap: 7px; font-size: 13.5px;
    }
    .ml-scroll { padding: 6px 14px 20px 28px; }
    .ml-list { display: flex; flex-direction: column; }
    .ml-row {
      width: 100%; text-align: left; padding: 11px 4px;
      display: flex; align-items: center; gap: 11px;
      border-bottom: 1px solid rgba(255,255,255,.08);
      transition: background .12s;
    }
    .ml-row:hover { background: rgba(255,255,255,.04); border-radius: 12px; }
    .ml-av {
      width: 44px; height: 44px; border-radius: 50%; flex-shrink: 0;
      background: #2c2c2e; color: rgba(255,255,255,.88);
      font-size: 16px; font-weight: 600; display: grid; place-items: center;
    }
    .ml-av.violet { background: linear-gradient(135deg, #6728ff, #9b89ff); color: #fff; }
    .ml-mid { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    .ml-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
    .ml-name { font-size: 14.5px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ml-tm { font-size: 11.5px; color: rgba(255,255,255,.42); display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; }
    .ml-tm svg { width: 6px; height: 10px; opacity: .5; }
    .ml-prev { display: flex; align-items: center; gap: 5px; font-size: 12.5px; color: rgba(255,255,255,.58); overflow: hidden; }
    .ml-prev span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ml-tag {
      flex-shrink: 0; padding: 1.5px 6px; border-radius: 5px;
      background: rgba(124,103,255,.22); color: #b9adff;
      font-size: 10.5px; font-weight: 600;
    }
    .dr-draft-wrap.dr-readonly { padding-bottom: 6px; }
    .dr-pill.ro { align-items: center; padding: 8px 10px 8px 14px; }
    .dr-pill-ph { flex: 1; font-size: 13.5px; color: rgba(255,255,255,.32); }
    .dr-fake-send.dim { background: rgba(255,255,255,.1); color: rgba(255,255,255,.35); }

    /* iOS 다크 한글 두벌식 키보드 (메시지+ 작성 중 연출) */
    .ios-kbd {
      flex-shrink: 0; padding: 8px 5px 24px; margin-bottom: -20px;
      background: var(--bg-card); border-top: 1px solid rgba(255,255,255,.07);
      display: flex; flex-direction: column; gap: 7px;
      user-select: none; pointer-events: none;
    }
    .kbd-row { display: flex; gap: 4px; justify-content: center; }
    .kbd-r2 { padding: 0 16px; }
    .kbd-k {
      flex: 1; height: 36px; border-radius: 6px;
      background: #3a3a3c; color: rgba(255,255,255,.94);
      font-size: 15px; font-weight: 400;
      display: grid; place-items: center;
      box-shadow: 0 1px 0 rgba(0,0,0,.55);
    }
    .kbd-fn { flex: 1.35; background: #2c2c2e; color: rgba(255,255,255,.82); font-size: 12px; }
    .kbd-r4 { gap: 5px; }
    .kbd-num { flex: 1.2; font-size: 12.5px; font-weight: 500; }
    .kbd-gl { flex: 1.05; }
    .kbd-sp { flex: 4.1; font-size: 12.5px; color: rgba(255,255,255,.78); background: #3a3a3c; }
    .kbd-ret { flex: 1.85; font-size: 12.5px; font-weight: 600; background: #2c2c2e; color: rgba(255,255,255,.82); }

    /* 4D-0: Apple 메모 목록 (iOS 26 다크) */
    .nl-scroll { padding: 2px 16px 20px; }
    .nl-big-t { font-size: 27px; font-weight: 700; letter-spacing: -.6px; color: #fff; margin: 2px 0 10px 8px; }
    .nl-sec { font-size: 13px; font-weight: 700; color: rgba(255,255,255,.88); margin: 14px 0 7px 6px; }
    .nl-group { background: var(--bg-card); border-radius: 14px; overflow: hidden; }
    .nl-item {
      width: 100%; text-align: left; padding: 12px 16px;
      display: flex; flex-direction: column; gap: 3px;
      border-bottom: 1px solid rgba(255,255,255,.07);
      transition: background .12s;
    }
    .nl-item:last-child { border-bottom: 0; }
    .nl-item:hover { background: rgba(255,255,255,.05); }
    .nl-it-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .nl-it-t { font-size: 14.5px; font-weight: 600; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nl-dot { width: 7px; height: 7px; border-radius: 50%; background: #7c67ff; flex-shrink: 0; }
    .nl-it-sub { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: rgba(255,255,255,.48); overflow: hidden; }
    .nl-it-sub b { font-weight: 400; color: rgba(255,255,255,.68); flex-shrink: 0; }
    .nl-it-sub span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .nl-foot {
      height: 40px; padding: 0 18px; flex-shrink: 0;
      display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
      border-top: 1px solid rgba(255,255,255,.06);
    }
    .nl-cnt { font-size: 11.5px; color: rgba(255,255,255,.55); justify-self: center; }
    .nl-comp { color: #f5c249; justify-self: end; display: flex; }

    /* 4D: 숨긴 메모 (IMG_3105) */
    .mm-scroll { padding: 14px 20px 64px 28px; }
    .mm-date { text-align: center; font-size: 11.5px; color: rgba(255,255,255,.45); margin-bottom: 12px; }
    .mm-title { font-size: 16.5px; font-weight: 700; line-height: 1.45; color: #fff; margin-bottom: 18px; }
    .mm-body { font-size: 15px; line-height: 1.75; color: #f2f2f7; }
    .mm-foot { padding: 6px 16px 4px; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; }
    .mm-tools { gap: 10px; padding: 0 12px; }

    .app-empty { padding: 40px 16px; text-align: center; color: rgba(255,255,255,.55); display: flex; flex-direction: column; align-items: center; gap: 12px; font-size: 13.5px; }

    /* 네이티브 화면 전환 애니메이션 */
    .view.enter-zoom { animation: vZoom .24s cubic-bezier(.16,1,.3,1); }
    .view.enter-slide { animation: vSlide .22s cubic-bezier(.2,.9,.25,1); }
    .view.enter-sheet { animation: vSheet .24s cubic-bezier(.16,1,.3,1); }
    .view.enter-back { animation: vBack .18s ease-out; }
    @keyframes vZoom { from { opacity: 0; transform: scale(.93); } to { opacity: 1; transform: scale(1); } }
    @keyframes vSlide { from { opacity: .45; transform: translateX(26px); } to { opacity: 1; transform: translateX(0); } }
    @keyframes vSheet { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes vBack { from { opacity: .65; transform: translateX(-14px); } to { opacity: 1; transform: translateX(0); } }

    /* 캐릭터별 조용한 빛 배경화면 6종 (잠금·패턴·사진 없는 홈 폴백) */
    .wp-obsidian { --b1: #0c0c10; --b2: #020203; --o1: rgba(124,103,255,.16); --o2: rgba(90,96,130,.12); }
    .wp-midnight { --b1: #0a1226; --b2: #03060e; --o1: rgba(64,120,230,.34); --o2: rgba(104,78,230,.22); }
    .wp-crimson  { --b1: #1c0810; --b2: #060204; --o1: rgba(196,40,82,.30);  --o2: rgba(110,22,48,.26); }
    .wp-forest   { --b1: #08190f; --b2: #020806; --o1: rgba(40,150,104,.28); --o2: rgba(20,86,70,.24); }
    .wp-sunset   { --b1: #1e1009; --b2: #080405; --o1: rgba(226,128,62,.28); --o2: rgba(140,52,96,.24); }
    .wp-dusk     { --b1: #140c28; --b2: #05040c; --o1: rgba(142,92,240,.32); --o2: rgba(58,96,200,.22); }
    .wall-pure[class*="wp-"],
    .lk-mini-phone[class*="wp-"] {
      background:
        radial-gradient(120% 70% at 78% 14%, var(--o1), transparent 60%),
        radial-gradient(90% 60% at 14% 86%, var(--o2), transparent 62%),
        linear-gradient(180deg, var(--b1) 0%, var(--b2) 100%) !important;
    }
    .wall-pure { overflow: hidden; }
    .wall-pure::before {
      content: ""; position: absolute; left: -30%; top: -10%; width: 160%; height: 70%; pointer-events: none;
      background: radial-gradient(50% 50% at 50% 50%, rgba(255,255,255,.05), transparent 70%);
      transform: rotate(-18deg);
    }
    .wall-pure::after {
      content: ""; position: absolute; inset: 0; pointer-events: none; opacity: .06; mix-blend-mode: overlay; background-size: 160px;
      background-image: url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");
    }
    .wall-pure.wall-lock, .wall-pure.wall-pattern { filter: brightness(.72); }

    .reply-card {
      margin-top: 16px; padding: 12px 14px; border-radius: 16px;
      background: linear-gradient(180deg, rgba(28,28,36,.96) 0%, rgba(20,20,26,.96) 100%);
      border: 1px solid rgba(124,103,255,.36);
      border-left: 3px solid var(--accent);
      box-shadow: 0 8px 22px rgba(0,0,0,.42);
      display: flex; flex-direction: column; gap: 8px;
    }
    .rc-hd { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .rc-badge {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 3px 8px; border-radius: 999px;
      background: rgba(124,103,255,.22); color: #d7ceff; font-size: 11px; font-weight: 700;
    }
    .rc-spk { font-size: 11.5px; font-weight: 600; color: var(--text-secondary); }
    .rc-quote { font-size: 13px; line-height: 1.55; color: var(--text-primary); font-weight: 500; word-break: keep-all; }
    .rc-next {
      margin-top: 2px; height: 34px; width: 100%; padding: 0 12px; border-radius: 10px;
      background: rgba(124,103,255,.18); border: 1px solid rgba(167,153,255,.35);
      color: #fff; font-size: 12px; font-weight: 700;
      display: flex; align-items: center; justify-content: center; gap: 6px;
      transition: background .14s, transform .12s;
    }
    .rc-next:hover { background: rgba(124,103,255,.34); transform: translateY(-1px); }
    .snap-note { font-size: 11.5px; line-height: 1.4; color: rgba(255,255,255,.64); margin-top: 2px; }

    /* 몰래 찍는 셔터 시퀀스: 암전→백광 + 4모서리 뷰파인더 조임 + 미세 반동 + 심박 비네트 */
    .screen.cap-recoil { animation: capRecoil .32s cubic-bezier(.2,.9,.3,1); }
    @keyframes capRecoil {
      0% { transform: scale(1); }
      18% { transform: scale(.986) translateY(1.5px); }
      42% { transform: scale(1.003) translateX(-1px); }
      70% { transform: scale(.999) translateX(.8px); }
      100% { transform: scale(1); }
    }
    .snap-flash {
      position: absolute; inset: 0; z-index: 50; background: #fff; pointer-events: none;
      animation: snapFlash .36s cubic-bezier(.15,.85,.3,1) forwards;
    }
    @keyframes snapFlash {
      0% { background: #000; opacity: .72; }
      14% { background: #eef0ff; opacity: .9; }
      45% { background: #fff; opacity: .28; }
      100% { background: #fff; opacity: 0; }
    }
    .snap-reticle {
      position: absolute; inset: 14px; z-index: 49; pointer-events: none;
      animation: reticleLock .44s cubic-bezier(.16,1,.3,1) forwards;
    }
    .snap-reticle .rt {
      position: absolute; width: 22px; height: 22px; border-color: rgba(185,173,255,.92); border-style: solid; border-width: 0;
      filter: drop-shadow(0 0 8px rgba(124,103,255,.75));
    }
    .snap-reticle .tl { top: 0; left: 0; border-top-width: 2.5px; border-left-width: 2.5px; border-radius: 6px 0 0 0; }
    .snap-reticle .tr { top: 0; right: 0; border-top-width: 2.5px; border-right-width: 2.5px; border-radius: 0 6px 0 0; }
    .snap-reticle .bl { bottom: 0; left: 0; border-bottom-width: 2.5px; border-left-width: 2.5px; border-radius: 0 0 0 6px; }
    .snap-reticle .br { bottom: 0; right: 0; border-bottom-width: 2.5px; border-right-width: 2.5px; border-radius: 0 0 6px 0; }
    @keyframes reticleLock {
      0% { transform: scale(1.09); opacity: 0; }
      22% { transform: scale(.98); opacity: 1; }
      70% { transform: scale(1); opacity: .85; }
      100% { transform: scale(1); opacity: 0; }
    }
    .snap-vignette {
      position: absolute; inset: 0; z-index: 24; pointer-events: none;
      background: radial-gradient(ellipse at 50% 42%, transparent 44%, rgba(6,4,14,.62) 100%);
      box-shadow: inset 0 0 42px rgba(124,103,255,.18);
      animation: stealthPulse 2.2s ease-in-out infinite;
    }
    @keyframes stealthPulse {
      0%, 100% { opacity: .72; box-shadow: inset 0 0 36px rgba(124,103,255,.14); }
      18% { opacity: 1; box-shadow: inset 0 0 54px rgba(180,68,95,.22); }
      34% { opacity: .78; }
      50% { opacity: .94; box-shadow: inset 0 0 46px rgba(124,103,255,.24); }
    }

    /* 하단 풀와이드 증거 캡처 액션 카드 */
    .snap-card {
      position: absolute; left: 12px; right: 12px; bottom: 64px; z-index: 26;
      padding: 12px; border-radius: 20px;
      background: linear-gradient(180deg, rgba(24,23,32,.97) 0%, rgba(14,14,19,.98) 100%);
      backdrop-filter: blur(24px) saturate(160%);
      border: 1px solid rgba(167,153,255,.42);
      box-shadow: 0 18px 44px rgba(0,0,0,.78), 0 0 0 1px rgba(124,103,255,.18), inset 0 1px 0 rgba(255,255,255,.16);
      display: flex; flex-direction: column; gap: 10px;
    }
    .snap-head { display: flex; align-items: flex-start; gap: 11px; }
    .snap-meta { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .snap-rec {
      width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0;
      background: #ff5f57; box-shadow: 0 0 8px rgba(255,95,87,.85);
      animation: recBlink 1.3s ease-in-out infinite;
    }
    @keyframes recBlink { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .35; transform: scale(.82); } }
    .snap-card.pop { animation: snapPop .34s cubic-bezier(.18,.95,.28,1.06); }
    .snap-card.over-kbd { bottom: 244px; }
    .snap-card.slim {
      padding: 9px 11px; border-radius: 14px;
      background: rgba(20,20,24,.94); border: 1px solid rgba(255,255,255,.12);
      box-shadow: 0 12px 28px rgba(0,0,0,.6);
    }
    .snap-slim-top { display: flex; align-items: center; gap: 8px; }
    .snap-slim-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .snap-card.slim .snap-row { align-items: center; gap: 6px; }
    .snap-card.slim .snap-q { flex: 1; font-size: 12px; color: #d4d4dc; font-weight: 500; }
    .snap-card.slim .snap-cta.sm {
      height: 26px; padding: 0 11px; border-radius: 8px; font-size: 11.5px;
      background: #f4f4f6; color: #111; border: 0; box-shadow: none; animation: none;
    }
    .snap-card.slim .snap-cta.sm:hover { background: #fff; }
    .snap-card.slim .snap-ghost { height: 26px; padding: 0 10px; border-radius: 8px; font-size: 11.5px; }

    /* 폰 안 스텔스 캡처 프리뷰 + 모노크롬 iOS 구분선 선택 시트 */
    .pk-veil {
      position: absolute; inset: 0; z-index: 42;
      background: radial-gradient(ellipse at 50% 24%, rgba(0,0,0,.22) 0%, rgba(6,6,10,.74) 68%, rgba(0,0,0,.92) 100%);
      backdrop-filter: blur(1.5px);
      box-shadow: inset 0 0 68px rgba(229,72,77,.28);
      animation: pkHeartVignette 2.4s ease-in-out infinite;
      display: flex; flex-direction: column; justify-content: flex-end; padding: 44px 12px 16px;
    }
    @keyframes pkHeartVignette {
      0%, 100% { box-shadow: inset 0 0 54px rgba(229,72,77,.22); }
      22% { box-shadow: inset 0 0 82px rgba(229,72,77,.42); }
      42% { box-shadow: inset 0 0 58px rgba(229,72,77,.24); }
    }
    .pk-stage { width: 100%; height: 100%; display: flex; flex-direction: column; justify-content: flex-end; gap: 12px; }
    .pk-snap-stage {
      flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
      pointer-events: none;
    }
    .pk-mini-wrap { position: relative; padding: 5px; pointer-events: auto; }
    .pk-mini-wrap.pop { animation: pkMiniPop .24s cubic-bezier(.16,1,.3,1); }
    @keyframes pkMiniPop { from { opacity: 0; transform: scale(1.16); } to { opacity: 1; transform: scale(1); } }
    .pk-mini-wrap .vf {
      position: absolute; width: 11px; height: 11px; border-color: rgba(255,255,255,.72); border-style: solid; border-width: 0;
    }
    .pk-mini-wrap .vf.tl { top: 0; left: 0; border-top-width: 1.5px; border-left-width: 1.5px; border-radius: 4px 0 0 0; }
    .pk-mini-wrap .vf.tr { top: 0; right: 0; border-top-width: 1.5px; border-right-width: 1.5px; border-radius: 0 4px 0 0; }
    .pk-mini-wrap .vf.bl { bottom: 0; left: 0; border-bottom-width: 1.5px; border-left-width: 1.5px; border-radius: 0 0 0 4px; }
    .pk-mini-wrap .vf.br { bottom: 0; right: 0; border-bottom-width: 1.5px; border-right-width: 1.5px; border-radius: 0 0 4px 0; }
    .pk-mini-phone {
      position: relative; width: 106px; height: 224px; border-radius: 18px; overflow: hidden;
      background: #000; border: 1.5px solid rgba(255,255,255,.78);
      box-shadow: 0 18px 42px rgba(0,0,0,.85), 0 0 0 1px rgba(0,0,0,.55);
    }
    .pk-mini-dom {
      position: absolute; top: 0; left: 0; width: 354px; height: 748px;
      transform: scale(0.3); transform-origin: top left; pointer-events: none; overflow: hidden;
    }
    .pk-mini-dom .view { position: relative; inset: auto; width: 100%; height: 100%; }
    .pk-cap-tag {
      display: inline-flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 999px;
      background: rgba(12,12,16,.78); border: 1px solid rgba(255,255,255,.12);
      font-size: 10.5px; font-weight: 600; color: rgba(255,255,255,.82); letter-spacing: -.1px;
    }
    .pk-live-dot {
      width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0;
      background: #e5484d; box-shadow: 0 0 8px rgba(229,72,77,.85);
      animation: recBlink 1.3s ease-in-out infinite;
    }
    .pk-live-dot.sm { width: 5px; height: 5px; }
    .pk-sheet {
      width: 100%; display: flex; flex-direction: column; overflow: hidden; border-radius: 24px;
      background: rgba(18,18,22,.92); backdrop-filter: blur(28px);
      border: 1px solid rgba(255,255,255,.12);
      box-shadow: 0 22px 52px rgba(0,0,0,.82), inset 0 1px 0 rgba(255,255,255,.1);
    }
    .pk-sheet.up { animation: pkUp .22s cubic-bezier(.16,1,.3,1); }
    @keyframes pkUp { from { opacity: 0; transform: translateY(18px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
    .pk-head {
      display: flex; align-items: center; gap: 10px;
      padding: 13px 14px 11px 16px; border-bottom: 1px solid rgba(255,255,255,.08);
    }
    .pk-sub { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; word-break: keep-all; }
    .pk-l2 { font-size: 15px; line-height: 1.32; color: #f5f5f7; font-weight: 700; letter-spacing: -.02em; }
    .pk-l3 { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; color: rgba(255,255,255,.5); font-weight: 500; }
    .pk-list { display: flex; flex-direction: column; }
    .pk-item {
      width: 100%; text-align: left; padding: 12px 14px 12px 16px;
      background: transparent; border: 0; border-bottom: 1px solid rgba(255,255,255,.07);
      display: flex; align-items: center; gap: 10px; cursor: pointer;
      transition: background .14s, transform .1s;
    }
    .pk-item:last-child { border-bottom: 0; }
    .pk-item.hi { background: linear-gradient(90deg, rgba(229,72,77,.14) 0%, rgba(229,72,77,.03) 48%, transparent 100%); }
    .pk-item:hover { background: rgba(255,255,255,.07); }
    .pk-item.hi:hover { background: linear-gradient(90deg, rgba(229,72,77,.22) 0%, rgba(255,255,255,.06) 65%); }
    .pk-item:active { background: rgba(255,255,255,.11); }
    .pk-item.on { background: rgba(255,255,255,.1); box-shadow: inset 3px 0 0 var(--cap-accent, #e5484d); }
    .pk-it-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
    .pk-it-top { display: flex; align-items: center; gap: 7px; }
    .pk-it-lbl { font-size: 12.5px; font-weight: 700; color: rgba(255,255,255,.9); letter-spacing: -.01em; }
    .pk-item.hi .pk-it-lbl { color: #fff; }
    .pk-dots { display: inline-flex; align-items: center; gap: 3px; }
    .pk-dots i { width: 4.5px; height: 4.5px; border-radius: 50%; background: rgba(255,255,255,.15); }
    .pk-dots i.on { background: rgba(255,255,255,.58); }
    .pk-dots i.on.hi { background: #e5484d; box-shadow: 0 0 6px rgba(229,72,77,.85); }
    .pk-it-go { color: rgba(255,255,255,.32); display: flex; flex-shrink: 0; }
    .pk-item.hi .pk-it-go { color: #ff6b72; }
    .pk-it-line {
      font-size: 12.2px; line-height: 1.46; color: #b8b8c2; word-break: keep-all;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
    .pk-narr { font-style: normal; color: #8e8e9a; }
    .pk-say { color: #f2f2f7; font-weight: 500; }
    .pk-bar {
      display: flex; align-items: center; gap: 6px; padding: 10px 14px 12px 16px;
      border-top: 1px solid rgba(255,255,255,.08);
      background: rgba(12,12,16,.55);
    }
    .pk-bar-q { flex: 1; font-size: 11.5px; color: #d4d4dc; }
    .pk-bar.err .pk-bar-q { color: #ffc5c0; }
    .pk-bar-btn {
      height: 26px; padding: 0 11px; border-radius: 8px; font-size: 11.5px; font-weight: 700;
      background: #f4f4f6; color: #111; border: 0;
    }
    .pk-bar-btn:hover { background: #fff; }
    .pk-bar-ghost {
      height: 26px; padding: 0 10px; border-radius: 8px; font-size: 11.5px; font-weight: 600;
      background: rgba(255,255,255,.08); color: #d4d4dc; border: 0;
    }

    /* 스텔스 셔터 3단계 모션: 반동·미세 떨림 → 얇은 스캔·브래킷 잠금 → 아이폰 썸네일 접힘 */
    .screen { transition: transform .13s cubic-bezier(.16,1,.3,1); }
    .screen.c-hitstop { animation: cStealthRecoil .22s cubic-bezier(.16,1,.3,1) forwards; }
    @keyframes cStealthRecoil {
      0% { transform: scale(1) translateX(0); }
      28% { transform: scale(.985) translateX(-1.5px); }
      58% { transform: scale(.989) translateX(1.2px); }
      82% { transform: scale(.995) translateX(-.5px); }
      100% { transform: scale(1) translateX(0); }
    }
    .c-dim {
      position: absolute; inset: 0; pointer-events: none; z-index: 44;
      background: radial-gradient(circle at 50% 45%, rgba(0,0,0,.08) 32%, rgba(0,0,0,.46) 100%);
      animation: cDimIn .16s ease-out forwards;
    }
    @keyframes cDimIn { from { opacity: 0; } to { opacity: 1; } }
    .c-pulse {
      position: absolute; inset: 0; pointer-events: none; z-index: 45;
      background: rgba(255,255,255,.14);
      animation: cStealthPulse .12s ease-out forwards;
    }
    @keyframes cStealthPulse { 0% { opacity: 1; } 100% { opacity: 0; } }
    .c-scan {
      position: absolute; left: 0; right: 0; top: 0; height: 2px; pointer-events: none; z-index: 47;
      background: linear-gradient(90deg, transparent 4%, rgba(255,255,255,.88) 30%, var(--cap-accent, #7c67ff) 70%, transparent 96%);
      box-shadow: 0 0 14px var(--cap-accent, #7c67ff), 0 6px 24px rgba(124,103,255,.38);
      animation: cScanDown .18s cubic-bezier(.25,.75,.45,1) forwards;
    }
    @keyframes cScanDown {
      0% { transform: translateY(44px); opacity: .95; }
      85% { opacity: .9; }
      100% { transform: translateY(740px); opacity: 0; }
    }
    .c-brackets {
      position: absolute; pointer-events: none; z-index: 46;
      opacity: 0; transform: scale(1.12);
      transition: transform .14s cubic-bezier(.16,1,.3,1), opacity .1s ease;
    }
    .c-brackets.lock { opacity: 1; transform: scale(1); }
    .c-brackets i {
      position: absolute; width: 14px; height: 14px;
      border-color: var(--cap-accent, #e5484d); border-style: solid;
      filter: drop-shadow(0 0 6px var(--cap-accent, #e5484d));
    }
    .c-brackets .tl { top: 0; left: 0; border-width: 2px 0 0 2px; border-radius: 3px 0 0 0; }
    .c-brackets .tr { top: 0; right: 0; border-width: 2px 2px 0 0; border-radius: 0 3px 0 0; }
    .c-brackets .bl { bottom: 0; left: 0; border-width: 0 0 2px 2px; border-radius: 0 0 0 3px; }
    .c-brackets .br { bottom: 0; right: 0; border-width: 0 2px 2px 0; border-radius: 0 0 3px 0; }
    .c-shot-drop {
      position: absolute; inset: 10px; border-radius: 34px; pointer-events: none; z-index: 49;
      border: 1.5px solid rgba(255,255,255,.78);
      background: linear-gradient(160deg, rgba(255,255,255,.12), rgba(12,12,18,.78));
      box-shadow: 0 18px 42px rgba(0,0,0,.72), 0 0 0 1px var(--cap-accent, #7c67ff);
      transform-origin: 12% 86%;
      animation: cShotDrop .16s cubic-bezier(.22,.9,.3,1) forwards;
    }
    @keyframes cShotDrop {
      0% { opacity: .92; transform: scale(.96) rotate(0deg); }
      100% { opacity: 0; transform: translate(-8px, 14px) scale(.18) rotate(-2.5deg); }
    }
    .c-rim {
      position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 48;
      animation: cRim .34s ease-out forwards;
    }
    @keyframes cRim {
      0% { box-shadow: inset 0 0 0 2px var(--cap-accent, #e5484d); opacity: .95; }
      50% { box-shadow: inset 0 0 0 1.5px var(--cap-accent, #e5484d); opacity: .55; }
      100% { box-shadow: inset 0 0 0 1px var(--cap-accent, #e5484d); opacity: 0; }
    }
    @keyframes snapPop {
      0% { opacity: 0; transform: translateY(-14px) scale(1.05); }
      62% { opacity: 1; transform: translateY(2px) scale(.99); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }
    .snap-thumb {
      width: 46px; height: 64px; border-radius: 10px; overflow: hidden; flex-shrink: 0;
      border: 1.5px solid rgba(255,255,255,.85); background: #000;
      box-shadow: 0 6px 14px rgba(0,0,0,.55), 0 0 0 2px rgba(124,103,255,.28);
      transform: rotate(-1.5deg); display: flex;
    }
    .th-mini { width: 100%; height: 100%; padding: 6px 5px; display: flex; flex-direction: column; gap: 4px; background: #09090b; }
    .th-mini span { display: block; border-radius: 3px; }
    .th-b1 { align-self: flex-end; width: 72%; height: 10px; background: #2d2254; }
    .th-b2 { align-self: flex-end; width: 62%; height: 8px; background: #2d2254; margin-top: auto; }
    .th-l { width: 90%; height: 4px; background: rgba(255,255,255,.35); }
    .th-l.w70 { width: 64%; }
    .th-bar { width: 100%; height: 7px; border-radius: 99px; background: var(--bg-elevated); }
    .th-hl { width: 92%; height: 12px; background: rgba(103,40,255,.55); }
    .th-r { align-self: flex-start; width: 68%; height: 9px; background: #27272a; }
    .th-s { align-self: flex-end; width: 64%; height: 9px; background: #7c67ff; }
    .th-in { margin-top: auto; width: 100%; height: 12px; border-radius: 6px; background: #1e1e22; border: 1px solid rgba(255,255,255,.15); }
    .th-t { width: 55%; height: 6px; background: #fff; margin-bottom: 2px; }
    .snap-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
    .snap-top { display: flex; align-items: center; gap: 6px; }
    .snap-lbl { flex: 1; min-width: 0; font-size: 11px; font-weight: 600; color: var(--text-secondary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .snap-x { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; color: rgba(255,255,255,.62); background: rgba(255,255,255,.09); flex-shrink: 0; }
    .snap-x:hover { background: rgba(255,255,255,.18); color: #fff; }
    .snap-weak {
      display: flex; align-items: baseline; gap: 5px; font-size: 11px; line-height: 1.38;
      color: #d7ceff; background: rgba(124,103,255,.14); border: 1px solid rgba(124,103,255,.26);
      border-radius: 8px; padding: 4px 7px; word-break: keep-all;
    }
    .snap-weak b { color: #b5a6ff; font-size: 10px; font-weight: 800; flex-shrink: 0; letter-spacing: .02em; }
    .snap-acts { display: flex; flex-wrap: wrap; gap: 5px; }
    .snap-act {
      flex: 1 1 auto; min-width: 0; padding: 6px 9px; border-radius: 999px;
      background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.11);
      color: rgba(255,255,255,.74); font-size: 11px; font-weight: 600;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: all .14s;
    }
    .snap-act:hover { background: rgba(255,255,255,.13); color: #fff; }
    .snap-act.on {
      background: rgba(124,103,255,.28); border-color: rgba(167,153,255,.72);
      color: #fff; box-shadow: 0 2px 10px rgba(124,103,255,.28);
    }
    .snap-line {
      font-size: 12.5px; line-height: 1.48; color: #fff; padding-left: 8px;
      border-left: 2px solid rgba(167,153,255,.65);
      display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; word-break: keep-all;
    }
    .snap-cta {
      height: 36px; padding: 0 14px; border-radius: 12px;
      background: linear-gradient(135deg, #8672ff 0%, #6743f5 100%);
      color: #fff; font-size: 12.5px; font-weight: 700; letter-spacing: -.15px;
      border: 1px solid rgba(255,255,255,.24);
      box-shadow: 0 8px 20px rgba(103,40,255,.42), inset 0 1px 0 rgba(255,255,255,.28);
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      transition: transform .13s, filter .13s;
    }
    .snap-cta.full { width: 100%; }
    .snap-cta.full:not(:disabled) { animation: ctaHeart 2.2s ease-in-out infinite; }
    @keyframes ctaHeart {
      0%, 100% { box-shadow: 0 8px 20px rgba(103,40,255,.42), inset 0 1px 0 rgba(255,255,255,.28); }
      20% { box-shadow: 0 8px 26px rgba(155,120,255,.68), 0 0 0 3px rgba(124,103,255,.22), inset 0 1px 0 rgba(255,255,255,.35); }
      45% { box-shadow: 0 8px 20px rgba(103,40,255,.42), inset 0 1px 0 rgba(255,255,255,.28); }
    }
    .snap-cta:hover { filter: brightness(1.08); transform: translateY(-1px); }
    .snap-cta:active { transform: translateY(1px) scale(.98); }
    .snap-done {
      width: 100%; height: 32px; padding: 0 12px; border-radius: 11px;
      background: rgba(124,103,255,.16); border: 1px solid rgba(167,153,255,.32);
      justify-content: center;
      color: #d0c6ff; font-size: 11.5px; font-weight: 600;
      display: inline-flex; align-items: center; gap: 5px;
      user-select: none; cursor: default;
    }

    /* 배너 */
    .banner { position: relative; z-index: 32; margin: 0 12px 8px; padding: 9px 12px; border-radius: 14px; font-size: 12px; line-height: 1.45; word-break: keep-all; backdrop-filter: blur(16px); }
    .banner.info { background: rgba(33,33,34,.94); border: 1px solid rgba(167,153,255,.32); color: rgba(255,255,255,.92); }
    .banner.warn { background: rgba(38,32,22,.96); border: 1px solid rgba(247,194,28,.35); color: #ffe7a3; }
    .banner.err { background: rgba(45,20,22,.96); border: 1px solid rgba(240,68,56,.4); color: #ffc5c0; }
    .bn-row { display: flex; gap: 6px; margin-top: 8px; }
    .bn-btn { padding: 5px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 600; }
    .bn-btn.violet { background: var(--accent); color: #fff; }
    .bn-btn.ghost { background: rgba(255,255,255,.1); color: rgba(255,255,255,.85); }
    /* 대표 항목 표시 · 보조 */
    .bar-sp { width: 36px; height: 36px; flex-shrink: 0; }
    .app-ic.stock { cursor: default; opacity: .48; filter: saturate(.55); }
    .wall-pure { position: absolute; inset: 0; background: radial-gradient(circle at 50% 0%, rgba(124,103,255,.11), transparent 48%), var(--bg-canvas); }
    .pin-dots { display: flex; justify-content: center; gap: 14px; margin-top: 16px; }
    .pin-dot { width: 11px; height: 11px; border-radius: 50%; border: 1.5px solid rgba(255,255,255,.42); transition: background .12s, border-color .12s; }
    .pin-dot.on { background: var(--accent); border-color: var(--accent); }
    .pin-dots.shake { animation: pinShake .28s ease; }
    .pin-dots.shake .pin-dot.on { background: #ff5f57; border-color: #ff5f57; }
    @keyframes pinShake { 0%,100% { transform: translateX(0); } 25% { transform: translateX(-7px); } 75% { transform: translateX(7px); } }
    .pin-pad { display: grid; grid-template-columns: repeat(3, 66px); gap: 14px 20px; justify-content: center; margin: 14px auto auto; position: relative; z-index: 4; }
    .pin-key {
      width: 66px; height: 66px; border-radius: 50%; font-size: 24px; font-weight: 500;
      color: var(--text-primary); background: var(--bg-card); border: 1px solid var(--border-subtle);
      display: grid; place-items: center; transition: background .12s, transform .1s;
    }
    .pin-key:hover { background: var(--bg-elevated); }
    .pin-key:active { background: var(--accent); transform: scale(.94); }
    .pin-key.fn { background: transparent; border-color: transparent; font-size: 19px; color: var(--text-secondary); }
    .pin-sp { width: 66px; height: 66px; }
    .pt-cap.bad { color: #ff8f87; }
    .chr-hist-btn {
      height: 34px; padding: 0 12px; border-radius: 999px;
      display: inline-flex; align-items: center; gap: 5px;
      background: var(--bg-elevated); color: var(--text-primary);
      border: 1px solid rgba(255,255,255,.18);
      box-shadow: 0 4px 14px rgba(0,0,0,.38), inset 0 1px 0 rgba(255,255,255,.12);
      font-size: 12.5px; font-weight: 600;
      transition: background .14s, border-color .14s, transform .12s;
    }
    .chr-hist-btn:hover { background: #2d2d36; border-color: rgba(167,153,255,.55); transform: translateY(-1px); }
    .chr-hist-btn:active { transform: translateY(1px) scale(.97); }
    .chr-hist-ic { color: var(--accent); display: grid; place-items: center; transform: scale(.86); }
    .chr-hist-cnt {
      font-style: normal; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
      background: rgba(124,103,255,.28); color: #d9d1ff; font-size: 11px; font-weight: 700;
      display: grid; place-items: center;
    }
    .chr-hist-arr { color: var(--text-muted); display: grid; place-items: center; transform: scale(.85); }
    .zr-hist-link { font-size: 12.5px; font-weight: 600; color: var(--accent); padding: 4px 10px; border-radius: 999px; background: var(--accent-soft); }
    .hist-scroll { padding: 4px 16px 80px; background: var(--bg-canvas); }
    .zt-h1 { margin: 4px 0 2px; font-size: 24px; font-weight: 700; letter-spacing: -.4px; color: var(--text-primary); }
    .zt-sub { font-size: 12.5px; color: var(--text-muted); margin-bottom: 14px; }
    .hist-search {
      height: 38px; padding: 0 12px; border-radius: 12px; background: var(--bg-card);
      border: 1px solid var(--border-subtle); display: flex; align-items: center; gap: 8px; margin-bottom: 14px;
    }
    .hist-inp {
      flex: 1; background: none; border: 0; outline: 0; color: var(--text-primary); font-size: 13px; font-family: inherit;
    }
    .hist-inp::placeholder { color: var(--text-muted); }
    .zt-card { background: var(--bg-card); border-radius: var(--radius-card); border: 1px solid var(--border-subtle); overflow: hidden; }
    .hist-row {
      width: 100%; display: flex; align-items: center; gap: 12px; padding: 13px 14px; text-align: left;
      border-bottom: 1px solid var(--border-subtle); transition: background .12s;
    }
    .hist-row:last-child { border-bottom: 0; }
    .hist-row:hover { background: var(--bg-elevated); }
    .hist-ic {
      width: 34px; height: 34px; border-radius: 10px; background: var(--accent-soft); color: var(--accent);
      display: grid; place-items: center; flex-shrink: 0;
    }
    .hist-mid { flex: 1; min-width: 0; }
    .hist-t { font-size: 13.5px; font-weight: 600; color: var(--text-primary); line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hist-sub { font-size: 11.5px; color: var(--text-muted); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .hist-tm { font-size: 11px; color: var(--text-muted); flex-shrink: 0; }
    .hist-empty { padding: 24px 14px; text-align: center; font-size: 12.5px; color: var(--text-muted); }
    .ml-row.rep { background: rgba(124,103,255,.1); border-radius: 12px; border-bottom-color: transparent; box-shadow: inset 0 0 0 1px rgba(124,103,255,.35); }
    .ml-row.rep .ml-av { background: linear-gradient(135deg, #6728ff, #9b89ff); color: #fff; }
    .nl-item.rep { background: rgba(124,103,255,.1); }
    .zpt-dr-item small { display: block; margin-top: 2px; font-size: 11px; font-weight: 400; color: rgba(255,255,255,.4); }
    .mm-date { text-align: center; font-size: 11.5px; color: rgba(255,255,255,.42); margin-bottom: 12px; }
    .lk-unlock.idle { cursor: default; flex-direction: row; gap: 6px; color: rgba(255,255,255,.6); }
    .bs-close { margin-top: 12px; font-size: 12.5px; color: rgba(255,255,255,.55); padding: 6px 12px; }
    .bs-close:hover { color: #fff; }
    .snap-q { font-size: 11.5px; line-height: 1.4; color: #ffe7a3; word-break: keep-all; }
    .snap-row { display: flex; gap: 6px; }
    .snap-cta.sm { height: 28px; padding: 0 12px; }
    .snap-cta:disabled { opacity: .45; cursor: default; }
    .snap-ghost { height: 28px; padding: 0 11px; border-radius: 999px; background: rgba(255,255,255,.1); color: rgba(255,255,255,.85); font-size: 11.5px; font-weight: 600; }
    .snap-err { font-size: 11px; line-height: 1.4; color: #ffc5c0; }


    /* 공식 '누구의 휴대폰을 볼까요?' 진입 화면 */
    .lk-official { background: radial-gradient(circle at 50% 24%, rgba(124,103,255,.1), transparent 56%), var(--bg-canvas); }
    .lk-q-title {
      position: relative; z-index: 4; margin: 12px 0 18px;
      text-align: center; font-size: 19px; font-weight: 700; letter-spacing: -.4px; color: var(--text-primary);
    }
    .lk-mini-phone {
      position: relative; z-index: 4; margin: auto; width: 232px; height: min(416px, 58vh);
      border-radius: 34px; padding: 18px 16px 14px;
      display: flex; flex-direction: column; align-items: center;
      background: radial-gradient(circle at 65% 36%, rgba(36,92,78,.28), transparent 62%), #08090b;
      border: 2.5px solid rgba(255,255,255,.16);
      box-shadow: 0 22px 48px rgba(0,0,0,.72), inset 0 1px 0 rgba(255,255,255,.12);
      transition: transform .16s ease, border-color .16s ease;
    }
    .lk-mini-phone:hover:not(:disabled) { transform: translateY(-2px); border-color: rgba(124,103,255,.65); }
    .lk-mini-phone:disabled { opacity: .6; cursor: default; }
    .lk-mini-island { width: 58px; height: 15px; border-radius: 999px; background: #000; margin-bottom: 18px; }
    .lk-mini-lock { color: rgba(255,255,255,.72); margin-bottom: 6px; display: grid; place-items: center; }
    .lk-mini-date { font-size: 11px; color: var(--text-secondary); margin-bottom: 2px; }
    .lk-mini-time { font-size: 34px; font-weight: 300; letter-spacing: -1.2px; color: var(--text-primary); line-height: 1.05; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .lk-mini-motto {
      margin: auto 4px; text-align: center; font-size: 13.5px; font-weight: 600; line-height: 1.5;
      color: rgba(255,255,255,.46); word-break: keep-all;
    }
    .lk-mini-cta {
      margin-top: auto; display: flex; flex-direction: column; align-items: center; gap: 3px;
      font-size: 11.5px; font-weight: 500; color: var(--text-secondary);
    }
    .lk-mini-bar { width: 72px; height: 3.5px; border-radius: 999px; background: rgba(255,255,255,.45); margin-top: 10px; }
    .lk-av-dock {
      position: relative; z-index: 4; margin: 0 16px 14px;
      display: flex; justify-content: center; gap: 18px; flex-wrap: wrap;
    }

    /* 폰 안쪽 왼쪽 사이드 캡처 버튼 (평소 회색 · 새 단서 보라 점등) */
    .side-cap {
      position: absolute; left: 0; top: 168px; width: 20px; height: 88px; z-index: 12;
      display: grid; place-items: center; padding: 0; cursor: pointer;
      border: 1px solid rgba(255,255,255,.13); border-left: 0; border-radius: 0 11px 11px 0;
      background: linear-gradient(180deg, #3d3d43 0%, #2c2c31 55%, #252529 100%);
      box-shadow: inset -1px 0 0 rgba(255,255,255,.05), inset 0 1px 0 rgba(255,255,255,.10), 2px 0 8px rgba(0,0,0,.55);
      transition: background .25s ease, border-color .25s ease, transform .12s ease;
    }
    .side-cap::before { content: ""; position: absolute; left: 0; top: -8px; width: 28px; height: 104px; }
    .side-cap svg { stroke: rgba(235,235,245,.72); }
    .side-cap .lf { fill: rgba(235,235,245,.72); }
    .side-cap:hover { background: linear-gradient(180deg, #48484f 0%, #34343a 100%); }
    .side-cap:active { transform: scaleY(.97); }
    .side-cap.on {
      border-color: rgba(255,255,255,.38);
      background: linear-gradient(180deg, #a497ff 0%, #7c67ff 42%, #6728ff 100%);
      animation: sideCapPulse 2.4s ease-in-out infinite;
    }
    .side-cap.on svg { stroke: #fff; }
    .side-cap.on .lf { fill: #fff; }
    .side-cap.on:hover { background: linear-gradient(180deg, #b3a7ff 0%, #8773ff 42%, #7236ff 100%); }
    @keyframes sideCapPulse {
      0%, 100% { box-shadow: inset 0 1px 0 rgba(255,255,255,.45), 0 0 0 0 rgba(124,103,255,0), 0 0 10px rgba(124,103,255,.45); }
      50% { box-shadow: inset 0 1px 0 rgba(255,255,255,.45), 0 0 0 3px rgba(124,103,255,.20), 0 0 18px rgba(124,103,255,.70); }
    }
    @media (prefers-reduced-motion: reduce) {
      .side-cap.on {
        animation: none;
        box-shadow: inset 0 1px 0 rgba(255,255,255,.45), 0 0 0 3px rgba(124,103,255,.20), 0 0 18px rgba(124,103,255,.70);
      }
    }
    .lk-av-item { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .lk-av-ring {
      width: 56px; height: 56px; border-radius: 50%; overflow: hidden;
      background: var(--bg-card); border: 2px solid transparent;
      display: grid; place-items: center; font-size: 18px; font-weight: 700; color: var(--text-secondary);
      opacity: .56; transition: opacity .15s, border-color .15s, transform .15s;
    }
    .lk-av-ring img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .lk-av-item.on .lk-av-ring { border-color: var(--accent); opacity: 1; box-shadow: 0 0 0 2px rgba(124,103,255,.25); }
    .lk-av-item:hover .lk-av-ring { opacity: .92; transform: translateY(-1px); }
    .lk-av-name { font-size: 12px; font-weight: 600; color: var(--text-muted); max-width: 72px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .lk-av-item.on .lk-av-name { color: var(--text-primary); }
    .chr-seg-btn {
      height: 28px; min-width: 44px; padding: 0 13px; border-radius: 999px;
      display: grid; place-items: center; color: rgba(255,255,255,.72);
      transition: background .15s, color .15s;
    }
    .chr-seg-btn:hover { color: #fff; }
    .chr-seg-btn.on { background: #fff; color: #111; }
    .chr-foot-clean { padding: 8px 16px 6px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
    .chr-inc-note { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: rgba(255,255,255,.46); }
    .chr-inc-note svg { width: 13px; height: 13px; opacity: .75; }
    .zr-inc-pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 999px;
      background: rgba(255,255,255,.07); color: rgba(255,255,255,.68);
      font-size: 11.5px; font-weight: 500;
    }
    .zr-inc-pill svg { width: 13px; height: 13px; }
    .hist-inc-note {
      display: flex; align-items: center; gap: 6px;
      margin: 2px 2px 12px; padding: 8px 11px; border-radius: 10px;
      background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.07);
      font-size: 11.5px; color: rgba(255,255,255,.58);
    }
    .hist-inc-note svg { width: 14px; height: 14px; flex-shrink: 0; opacity: .8; }
    .dr-nav-pill {
      display: inline-flex; align-items: center; gap: 7px;
      padding: 4px 12px 4px 5px; border-radius: 999px;
      background: rgba(34,34,38,.78); border: 1px solid rgba(255,255,255,.1);
    }
    .dr-nav-av {
      width: 24px; height: 24px; border-radius: 50%;
      background: #2c2c2e; color: #fff; font-size: 11.5px; font-weight: 600;
      display: grid; place-items: center;
    }
    .dr-nav-av.violet { background: linear-gradient(135deg, #6728ff, #9b89ff); }
    .nl-back-gold { color: #f5c249 !important; }
    .c-full-flash {
      position: absolute; inset: 0; z-index: 52; pointer-events: none;
      background: #ffffff;
      animation: cFullFlash .24s cubic-bezier(.16, 1, .3, 1) forwards;
    }
    @keyframes cFullFlash {
      0% { opacity: 0.88; }
      45% { opacity: 0.32; }
      100% { opacity: 0; }
    }
    .c-full-frame {
      position: absolute; inset: 4px; z-index: 51; pointer-events: none;
      border-radius: 38px;
      border: 2.5px solid rgba(255,255,255,.94);
      box-shadow: inset 0 0 0 1px rgba(255,255,255,.28), 0 0 24px rgba(255,255,255,.35);
      opacity: 0; transform: scale(1.02);
      transition: transform .19s cubic-bezier(.16, 1, .3, 1), opacity .14s ease;
    }
    .c-full-frame.snap { opacity: 1; transform: scale(0.93); }
    .chr-restore-btn {
      height: 34px; padding: 0 14px; border-radius: 999px;
      display: inline-flex; align-items: center; gap: 6px;
      background: rgba(124,103,255,.18); border: 1px solid rgba(167,153,255,.48);
      color: #e4ddff; font-size: 12px; font-weight: 600;
      box-shadow: 0 6px 18px rgba(103,40,255,.28);
      transition: background .14s, transform .12s;
    }
    .chr-restore-btn:hover { background: rgba(124,103,255,.32); transform: translateY(-1px); }
    .chr-restore-btn svg { width: 13px; height: 13px; }
    .chr-card.restored { border-color: rgba(167,153,255,.85); box-shadow: 0 8px 24px rgba(103,40,255,.32); animation: snapPop .3s ease-out; }
    .chr-rest-tag { font-size: 9.5px; font-weight: 700; padding: 1px 5px; border-radius: 4px; background: rgba(124,103,255,.32); color: #dcd4ff; flex-shrink: 0; }
    .nl-lock-ic { display: inline-flex; align-items: center; margin-right: 5px; color: #f5c249; vertical-align: -2px; }
    .nl-lock-ic svg { width: 11px; height: 13px; }
    .nl-lock-ic svg path, .nl-lock-ic svg rect { fill: #f5c249; stroke: #f5c249; }
    .nl-lock-ic.open svg path, .nl-lock-ic.open svg rect { fill: none; stroke: #f5c249; }
    .nl-item.locked .nl-it-sub span { color: #f5c249; opacity: .82; font-weight: 500; }
    .mm-lock-view {
      flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center;
      padding: 24px; text-align: center; gap: 10px;
    }
    .mm-lock-badge {
      width: 58px; height: 58px; border-radius: 50%;
      background: rgba(245,194,73,.14); border: 1px solid rgba(245,194,73,.34);
      display: grid; place-items: center; margin-bottom: 4px;
    }
    .mm-lock-badge svg rect, .mm-lock-badge svg path { fill: #f5c249; stroke: #f5c249; }
    .mm-lock-t { font-size: 16px; font-weight: 700; color: #fff; }
    .mm-lock-s { font-size: 12.5px; color: rgba(255,255,255,.52); max-width: 220px; line-height: 1.5; word-break: keep-all; }
    .mm-unlock-btn {
      margin-top: 8px; height: 38px; padding: 0 20px; border-radius: 999px;
      background: #f5c249; color: #111; font-size: 13.5px; font-weight: 700;
      box-shadow: 0 8px 20px rgba(245,194,73,.25);
      transition: transform .12s, filter .12s;
    }
    .mm-unlock-btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
    .mm-del { color: rgba(255,255,255,.42); text-decoration: line-through; text-decoration-color: rgba(255,255,255,.55); }
`;
