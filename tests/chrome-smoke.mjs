// Usage: node tests/chrome-smoke.mjs (optional CHROME_BIN override).
// Installs the real MV3 package in a temporary profile. All plot/provider HTTP is intercepted.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { DEFAULT_PROXY_URL } from '../src/ai-client.js';
import { PHONE_VERSION } from '../src/phone-contract.js';

const chromeBin = process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = await mkdtemp(join(tmpdir(), 'zeta-chrome-smoke-'));
const browser = spawn(chromeBin, [
  '--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging',
  '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
  '--window-size=1340,960', `--user-data-dir=${profile}`, 'about:blank'
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const browserExit = new Promise((resolve) => {
  browser.once('error', resolve);
  browser.once('close', resolve);
});

const pending = new Map(), sessions = new Map();
let nextId = 1;
function cdp(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 7_000);
    pending.set(id, ({ result, error }) => {
      clearTimeout(timer);
      if (error) reject(new Error(`${method}: ${error.message}`));
      else resolve(result);
    });
    browser.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
}

const parent = 'https://zeta-ai.io/ko/rooms/fixture';
const scene = 'https://frame.pingpong.ai/v1/index.html#run=fixture&host=https%3A%2F%2Fzeta-ai.io';
const probe = '팔찌, 오늘도 차고 있네?';
const portrait = '<!doctype html><meta charset=utf-8><title>제타 테스트 방</title><style>body{background:#121212;margin:0}iframe{display:block;width:412px;height:880px;border:0;margin:12px auto}</style>' +
  `<iframe title="scene" src="${scene.replaceAll('&', '&amp;')}"></iframe>`;
const roomHtml = `<!doctype html><meta charset=utf-8><title>제타 장면 테스트</title>
  <span class="title16">비 그치기 전에</span>
  <div role="log" style="height:620px;overflow:auto"></div>
  <div data-testid="composer-input-box"><textarea name="message"></textarea><button data-testid="chat-send-button">전송</button></div>
  <script>
    const log = document.querySelector('[role=log]');
    const button = document.querySelector('button');
    const field = document.querySelector('textarea');
    window.autoSendCount = 0;
    button.addEventListener('click', () => window.autoSendCount++);
    field.addEventListener('keydown', e => { if(e.key === 'Enter') window.autoSendCount++; });
    function bubble(index, key, speaker, text, kind = 'bot') {
      const row = document.createElement('div');
      row.dataset.index = index; row.dataset.key = key;
      let side = kind === 'user' ? '<div class="ml-auto bg-bubble-user"></div>'
        : '<img alt="Profile image of '+speaker+'"><span>'+speaker+'</span>';
      if (kind === 'narrator') side = '<div data-sentry-component="NarratorBubble"></div>';
      row.innerHTML = side + '<div class="chat"><p>'+text+'</p></div>';
      log.append(row);
      return row;
    }
    bubble(0,'intro-info','', '소개 배너는 장면이 아님','narrator');
    bubble(1,'message-opening','', '창가에서 빗소리가 시작됐다.','narrator');
    bubble(4,'message-4','유저','하람아, 팔찌가 아직 풀렸어.','user');
    bubble(5,'message-5','하람','<em>'+('빗소리에 고개를 돌린다. '.repeat(34))+'</em> 서윤아, 네가 묶어 줬던 거잖아.');
    // A simulator of observable DOM transitions. This never sends to a real chat.
    window.fixture = {
      field, log,
      backgroundReply() {
        button.disabled = true;
        bubble(6,'local-reply-8','하람','잠깐만.');
      },
      editReply() {
        log.querySelector('[data-key=local-reply-8] .chat p').textContent = '잠깐만. 팔찌를 다시 봤어.';
      },
      lightStream() {
        const el = document.createElement('div');
        el.dataset.key = 'streaming-reply';
        log.append(el);
      },
      clearLightStream() { log.querySelector('[data-key=streaming-reply]').remove(); },
      clearReply() {
        log.querySelector('[data-key=local-reply-8]').remove();
        button.disabled = false;
      },
      advanceScene() {
        for (let t = 0; t < 5; t++) {
          const u = 6 + t * 2, b = u + 1;
          bubble(u, 'message-' + u, '유저', '하람아, ' + (t + 1) + '번째 얘기인데 빗소리가 잦아들었어.', 'user');
          bubble(b, 'message-' + b, '하람', '서윤아, ' + (t + 1) + '번 말해도 팔찌는 내가 잘 챙겼어.');
        }
      },
      beginUserSend() {
        const text = field.value;
        field.value = '';
        button.disabled = true;
        const pending = bubble(16,'pending-user-message','유저',text,'user');
        setTimeout(() => {
          pending.remove();
          bubble(16,'message-16','유저',text,'user');
        }, 130);
      },
      beginReply() { bubble(17,'local-reply-17','하람','네가 묶어 준 건데 왜 풀어.'); },
      endReply() {
        const row = log.querySelector('[data-key=local-reply-17]');
        row.innerHTML += '<button aria-label="Regenerate answers">다시</button>';
        button.disabled = false;
      }
    };
  </script>`;

function result(n) {
  const item = (title, body, extra = {}) => ({
    evidence: 'e2', title, preview: body, body, probeLine: probe,
    weakPoint: '먼저 알아봐 주길 기다리면서도,\n티 날까 봐 소매를 내리고 있다.',
    actions: [
      { label: '떠보기', line: probe },
      { label: '추궁', line: '*눈을 맞추며* "오늘 비 꽤 오는데 왜 여기서 기다렸어?"' },
      { label: '압박', line: '*한 걸음 다가서며* "괜히 딴청 피우지 말고 지금 바로 말해 봐."' }
    ],
    ...extra
  });
  const zpt = (title, question, answer) => item(title, question, { turns: [
    { role: 'owner', text: question }, { role: 'zpt', text: '상대의 시선이 유독 신경 쓰이시는 건 이미 마음이 꽤 기울어 있다는 신호일 수 있어요. 억지로 숨기려다 오히려 어색해지기도 하니 자연스럽게 두셔도 괜찮습니다.' },
    { role: 'owner', text: '먼저 알아봐 줬으면 좋겠는데.' }, { role: 'zpt', text: answer }
  ] });
  return {
    axis: '인정',
    zpt: [zpt(`손목 이야기 ${n}`, '저렇게 하면 괜히 티 나는 거겠지?', '소매를 억지로 내리지 않고 그대로 두셔도 충분히 자연스러워요. 상대가 먼저 눈치채길 기다리는 마음이라면 괜히 서두르지 말고 평소처럼 행동해 보세요.'),
      n === 1
        ? zpt('우산 이야기 1', '우산을 굳이 하나만 챙기면 들키려나?', '기다린 시간을 변명으로 쓰지 않아도 돼요. 우연히 마주친 듯 가볍게 말을 건네는 쪽이 상대도 훨씬 부담 없이 받아들이고 자연스럽게 이어집니다.')
        : zpt(`저녁 약속 ${n}`, `갑자기 저녁 일정 ${n} 취소하면 이상하게 보일까?`, '일정이 바뀌었을 때는 변명을 길게 덧붙이기보다 담백하게 다음 약속을 먼저 제안하는 편이 훨씬 자연스럽게 받아들여져요.')],
    secret: [item(`팔찌 고리 ${n}`, '얇은 고리부터 고정하면 쉽게 풀리지 않는다.', { postTitle: '손목 장식 마감 팁' }),
      item(`소매 접는 법 ${n}`, '두 번 접으면 낮게 떨어지는 길이가 남는다.', { postTitle: '두꺼운 면 셔츠 접기' }),
      item(`급하게 닫은 검색 ${n}`, '실시간 공유 알림은 기본으로 노출된다.', { postTitle: '공유 알림 설정 안내' })],
    normalHistory: [
      { title: '성수동 조용한 카페 추천', domain: 'map.zearch.io', when: '어제' },
      { title: '주말 비 예보 서울', domain: 'weather.zearch.io', when: '2일 전' }
    ],
    draft: [item('김 비서', '오늘 저녁 일정 전부 비워 둬. 먼저 들어가 봐야 할 것 같아.', {
      contact: '김 비서',
      exchange: [
        { from: 'other', text: '대표님, 비 오는데 차량 대기시켜 둘까요?' },
        { from: 'me', text: '조금만 기다려. 여기서 할 얘기가 남았어.' }
      ]
    })],
    memo: [item(`비 그치고 ${n}`, '비가 안 오면 왼팔 소매만 내리지 않기.'),
      item(`내일 기억 ${n}`, '~~원래 약속 취소~~\n말을 먼저 걸어오면 약속 잡기.', { locked: true })]
  };
}

const providerCalls = [];
const asyncErrors = [];
async function route(method, params, sessionId) {
  if (method === 'Target.attachedToTarget') {
    const { sessionId: child, targetInfo, waitingForDebugger } = params;
    if (['page', 'iframe', 'service_worker'].includes(targetInfo.type)) {
      sessions.set(child, targetInfo);
      const set = async () => {
        await cdp('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, child);
        await cdp('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] }, child);
        await cdp('Runtime.enable', {}, child);
      };
      try { await set(); }
      finally {
        if (waitingForDebugger) await cdp('Runtime.runIfWaitingForDebugger', {}, child);
      }
    } else if (waitingForDebugger) await cdp('Runtime.runIfWaitingForDebugger', {}, child).catch(() => {});
    return;
  }
  if (method === 'Target.targetInfoChanged') {
    for (const [child, old] of sessions) if (old.targetId === params.targetInfo.targetId) sessions.set(child, params.targetInfo);
    return;
  }
  if (method !== 'Fetch.requestPaused') return;
  const { requestId, request } = params;
  const req = new URL(request.url);
  let body, contentType = 'text/html; charset=utf-8';
  if (req.origin === new URL(parent).origin) body = portrait;
  if (req.origin === new URL(scene).origin) body = roomHtml;
  if (req.origin === DEFAULT_PROXY_URL) {
    contentType = 'application/json; charset=utf-8';
    if (request.method === 'POST') {
      providerCalls.push(JSON.parse(request.postData));
      body = JSON.stringify({ v: PHONE_VERSION, result: result(providerCalls.length) });
    } else body = '{}';
  }
  if (body === undefined) await cdp('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }, sessionId);
  else await cdp('Fetch.fulfillRequest', {
    requestId, responseCode: 200, body: Buffer.from(body).toString('base64'),
    responseHeaders: [
      { name: 'Content-Type', value: contentType }, { name: 'Access-Control-Allow-Origin', value: '*' },
      { name: 'Access-Control-Allow-Headers', value: 'Content-Type' }
    ]
  }, sessionId);
}

let stream = '';
browser.stdio[4].setEncoding('utf8').on('data', (chunk) => {
  stream += chunk;
  for (let end; (end = stream.indexOf('\0')) >= 0;) {
    const msg = JSON.parse(stream.slice(0, end));
    stream = stream.slice(end + 1);
    if (msg.id) {
      pending.get(msg.id)?.(msg);
      pending.delete(msg.id);
    } else void route(msg.method, msg.params, msg.sessionId).catch((err) => {
      if (!/No session with given id|Session closed/i.test(err.message)) asyncErrors.push(err);
    });
  }
});

async function until(get, label) {
  for (const stop = Date.now() + 6_000; Date.now() < stop;) {
    if (asyncErrors.length) throw asyncErrors[0];
    const value = await get();
    if (value) return value;
    await wait(35);
  }
  throw new Error(`Expected ${label}; targets: ${JSON.stringify([...sessions.values()].map(({ type, url }) => [type, url]))}`);
}

async function evalAt(sessionId, expression) {
  const out = await cdp('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
  if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text);
  return out.result.value;
}

async function closedRoot(sessionId) {
  const host = await cdp('Runtime.evaluate', { expression: "document.querySelector('#zeta-desk-peek-root')" }, sessionId);
  if (!host.result.objectId) return null;
  const { node } = await cdp('DOM.describeNode', { objectId: host.result.objectId, depth: 1, pierce: true }, sessionId);
  const backendNodeId = node.shadowRoots?.[0]?.backendNodeId;
  if (!backendNodeId) return null;
  return (await cdp('DOM.resolveNode', { backendNodeId }, sessionId)).object.objectId;
}

try {
  await cdp('Target.setDiscoverTargets', { discover: true });
  await cdp('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
  const extension = await cdp('Extensions.loadUnpacked', { path: fileURLToPath(new URL('..', import.meta.url)) });
  assert.ok(extension.id);
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const tab = await until(() => [...sessions].find(([, info]) => info.targetId === targetId)?.[0], 'page session');
  await cdp('Page.navigate', { url: parent }, tab);
  const root = await until(() => closedRoot(tab), 'installed extension ShadowRoot');
  const frame = await until(() => [...sessions].find(([, info]) => info.type === 'iframe' && info.url.startsWith('https://frame.pingpong.ai'))?.[0], 'cross-origin scene session');
  const panel = async function (functionDeclaration, ...args) {
    const r = await cdp('Runtime.callFunctionOn', { objectId: root, functionDeclaration, arguments: args.map((value) => ({ value })), returnByValue: true }, tab);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const text = () => panel('function(){return this.querySelector("#mount").textContent}');
  const has = (selector) => panel('function(s){return Boolean(this.querySelector(s))}', selector);
  const click = async (selector) => {
    await until(() => panel(`function(s){
      const el = this.querySelector(s);
      if (!el || el.matches(':disabled')) return false;
      el.click();
      return true;
    }`, selector), `enabled ${selector}`);
  };
  const action = (name) => `[data-action="${name}"]`;
  const frameEval = (expression) => evalAt(frame, expression);
  await until(async () => (await text()).includes('하람'), 'observed owner on lock screen');
  assert.equal(providerCalls.length, 0);
  await click(action('open-pattern'));
  // A synthetic frame mutation must not replace the pattern while a pointer is in flight.
  await panel('function(){this.__pattern = this.querySelector(".pt-grid")}');
  const patternDot = await panel(`function(){
    const b=this.querySelector('.pt-grid [data-i="0"]').getBoundingClientRect();
    return {x:b.x + b.width/2, y:b.y + b.height/2};
  }`);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...patternDot, button: 'left', clickCount: 1 }, tab);
  await frameEval('fixture.backgroundReply(); fixture.editReply()');
  await wait(280);
  assert.ok(await panel('function(){return Boolean(this.__pattern?.isConnected)}'));
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...patternDot, button: 'left', clickCount: 1 }, tab);
  await frameEval('fixture.clearReply()');
  await wait(750);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', ...patternDot, button: 'left', clickCount: 1 }, tab);
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', ...patternDot, button: 'left', clickCount: 1 }, tab);
  const chromeState = { root, tab, panel, text, has, click, action, frameEval, providerCalls };
  await testPhone(chromeState);
  console.log('Chrome smoke passed: clean MV3, two synthetic origins, all app navigation, capture, draft and push.');
} finally {
  await cdp('Browser.close').catch(() => browser.kill());
  await browserExit;
  await rm(profile, { recursive: true, force: true });
}

async function testPhone({ tab, panel, text, has, click, action, frameEval, providerCalls }) {
  await click(action('skip-pattern'));
  await until(() => providerCalls.length === 1, 'one model call immediately after unlock');
  assert.deepEqual(Object.keys(providerCalls[0]).sort(), ['recentTitles', 'sceneExcerpts', 'speaker', 'v']);
  assert.match(providerCalls[0].sceneExcerpts[0].text, /^창가에서/u);
  assert.ok(!providerCalls[0].sceneExcerpts.some((e) => e.text.includes('소개 배너')));
  assert.match(providerCalls[0].sceneExcerpts.at(-1).text, /^서윤아/u);
  const zpt = `${action('open-app')}[data-app="zpt"]`;
  await until(() => has(`${zpt} .ndot`), 'first validated edition red dot on home');
  assert.equal(await has('.ext-rail'), false, 'no outside-phone bottom rail');
  assert.equal(await has('.stock-grid [data-action]'), false);
  // 상단 '시연용 설정' 클릭 시 새 탭 대신 폰 안 단일 설정 팝업이 열린다
  await click('.zc-demo');
  await until(() => has('.in-sheet'), 'in-phone settings sheet opens without new tab');
  assert.match(await text(), /지금 바로 새 흔적 불러오기/u);
  assert.match(await text(), /테스트용 키/u);
  // Gemini 개인 키 선택 시 확장 출처 격리 iframe(key-field.html)이 마운트되고 부모 페이지에서는 내부 DOM에 접근할 수 없다
  await click(`${action('pick-provider')}[data-provider="gemini"]`);
  await until(() => has('iframe.keyframe'), 'isolated key-field iframe mounts in settings sheet');
  const keyFrameSrc = await panel('function(){ return this.querySelector("iframe.keyframe")?.getAttribute("src") || ""; }');
  assert.match(keyFrameSrc, /^chrome-extension:\/\/.+\/key-field\.html\?p=gemini$/);
  await until(async () => await panel(`function(){
    const f = this.querySelector('iframe.keyframe');
    if (!f) return false;
    try { return !f.contentDocument; } catch { return true; }
  }`), 'key-field iframe loads into isolated extension origin inaccessible from zeta page');
  await click(`${action('pick-provider')}[data-provider="proxy"]`);
  await click(action('close-sheet'));
  await until(async () => !await has('.in-sheet'), 'in-phone settings sheet closes cleanly');
  await click(zpt);
  await click(action('to-home'));
  assert.equal(await has(`${zpt} .ndot`), false, 'opening ZPT clears its initial red dot');
  await frameEval('fixture.advanceScene()');
  await until(() => has(`${zpt} .ndot`), 'red dot returns after 5 new chat turns');
  await click(zpt);
  await until(() => providerCalls.length === 2, 'tapping dotted app after 5 turns loads second edition');
  await until(async () => !await has('.loading-cover') && await has(action('toggle-zpt-drawer')), 'second edition opens directly in ZPT');
  assert.equal(await has('.side-cap.on'), true, 'fresh uncaptured ZPT entry lights up side button violet');
  await click(action('toggle-zpt-drawer'));
  assert.match(await text(), /손목 이야기 2/u);
  const old = await panel(`function(){
    const b=[...this.querySelectorAll('button')].find(b=>b.textContent.includes('우산 이야기 1'));
    if(b) b.click(); return Boolean(b);
  }`);
  assert.ok(old);
  await until(async () => (await text()).includes('기다린 시간을 변명으로 쓰지 않아도 돼요.'), 'historical four-turn ZPT detail');
  assert.equal(await has('.side-cap.on'), true, 'capturable historical ZPT detail stays violet');
  // 기존 초안이 입력창에 있을 때 캡처 누르면 덮어쓰지 않고 1줄 확인 바가 뜬다
  await frameEval(`fixture.field.value='기존 초안'`);
  await click(action('capture-screen'));
  await until(() => has('.pk-send'), 'phone move picker sheet opens');
  assert.equal(await has('.pk-tab[data-idx="0"].on'), true, 'first move tab selected by default');
  assert.equal(await has('.pk-tab[data-idx="1"]'), true, 'second move tab renders cleanly');
  assert.equal(await has('.pk-tab[data-idx="2"]'), true, 'third move tab renders cleanly');
  await click('.pk-send');
  await until(() => has(action('overwrite-confirm')), 'first overwrite prompt');
  // 충돌 확인 바가 뜬 상태에서 다른 행동 탭을 여러 번 눌러도 시트가 닫히거나 깜빡이지 않는다
  if (await has('.pk-tab[data-idx="1"]')) {
    await click('.pk-tab[data-idx="1"]');
    await until(() => has(action('overwrite-confirm')), 'fresh overwrite token issued for switched card 1');
    await click('.pk-tab[data-idx="0"]');
    await until(() => has(action('overwrite-confirm')), 'fresh overwrite token issued after switching back to card 0');
    assert.equal(await has('.pk-sheet'), true, 'picker stays open while switching cards in conflict state');
    assert.equal(await has(action('overwrite-confirm')), true, 'conflict bar stays steady without flicker');
  }
  await frameEval(`fixture.field.value='확인 중 수정한 초안'`);
  await click(action('overwrite-confirm'));
  assert.equal(await frameEval('fixture.field.value'), '확인 중 수정한 초안');
  await until(async () => (await text()).includes('입력창이 바뀌어'), 'overwrite held after typing');
  await click(action('prepare-probe'));
  await until(() => has(action('overwrite-confirm')), 'second overwrite prompt');
  await click(action('overwrite-confirm'));
  await until(async () => (await frameEval('fixture.field.value')) === probe, 'validated draft fill');
  assert.equal(await frameEval('window.autoSendCount'), 0);
  assert.equal(await has('.ios-push'), false, 'fill alone does not create a reply');
  assert.equal(await has('.pk-sheet'), false, 'picker closes immediately after filling draft');
  assert.equal(await frameEval('Boolean(document.getElementById("zeta-peek-cue-host"))'), false, 'native zeta composer stays untouched with zero cue bar');
  await frameEval('fixture.beginUserSend()');
  await wait(230);
  await frameEval('fixture.beginReply()');
  await wait(140);
  await frameEval('fixture.endReply()');
  await until(() => providerCalls.length === 3, 'reply silently refreshes traces in background');
  // 후속 요청 본문 검증: prevMotto는 보내지 않고, 연속성 필드는 계약 범위 안에 있어야 한다
  const followReq = providerCalls[2];
  assert.equal(Object.hasOwn(followReq, 'prevMotto'), false, 'follow-up request omits unused prevMotto');
  assert.ok(Array.isArray(followReq.sceneExcerpts) && followReq.sceneExcerpts.length <= 6);
  assert.equal(await has('.ios-push'), false, 'no self-phone push notification');
  assert.equal(await has('.ext-rail'), false, 'no outside-phone rail');
  assert.equal(await has('.reply-card'), false, 'no meta reply card inside character app');
  assert.equal(await has('.side-cap'), true, 'user stays undisturbed inside current app');
  await click(action('to-home'));
  await until(() => has(`${action('open-app')}[data-app="secret"] .ndot`), 'updated apps show red dot on home');
  for (const [app, expected] of [['secret', '팔찌 고리 3'], ['draft', '김 비서'], ['memo', '비 그치고 3']]) {
    await click(`${action('open-app')}[data-app="${app}"]`);
    await until(async () => (await text()).includes(expected), `${app} populated list`);
    assert.ok(await has(action('capture-screen')));
    assert.equal(await has('.side-cap.on'), false, `${app} list view keeps side button gray`);
    assert.equal(await has('.snap-flash'), false);
    if (app === 'secret') {
      const mini = await panel(`function(){
        const el=this.querySelector('.chr-card');
        const b=el.getBoundingClientRect();
        return { id:el.dataset.entry, tall:b.height > b.width };
      }`);
      assert.ok(mini.tall);
      await click(`${action('open-entry')}[data-entry="${mini.id}"]`);
      assert.equal(await has('.side-cap.on'), true, 'fresh secret detail lights up side button violet');
      await click(action('close-detail'));
      assert.ok(await has(`.chr-card.active[data-entry="${mini.id}"]`));
      // 3번째 닫힌 시크릿 탭은 버튼으로 복원하기 전엔 숨어 있다가 누르면 카드 그리드에 나타난다
      assert.equal(await has(action('restore-closed-tab')), true, 'restore closed tab button appears');
      await click(action('restore-closed-tab'));
      await until(async () => (await text()).includes('급하게 닫은 검색 3') && await has('.chr-card.restored'), 'closed secret tab restores cleanly');
      // 일반 방문 기록 탭 전환 시 시크릿 검색어는 노출되지 않는다
      await click(action('open-secret-history'));
      await until(async () => (await text()).includes('시크릿 탭에서 검색한 내용은 여기에 저장되지 않아요'), 'incognito history separation notice');
      assert.equal((await text()).includes('성수동 조용한 카페 추천'), true, 'separate regular browsing history is shown');
      assert.equal((await text()).includes(expected), false, 'incognito query must not appear in regular history');
      assert.equal(await has('.side-cap'), false, 'capture button is hidden in regular browsing history');
      await click(action('to-secret-tabs'));
    } else {
      assert.equal(await has('.ios-kbd'), false);
      await click(action('open-entry'));
      assert.equal(await has('.ios-kbd'), app === 'draft');
      assert.equal(await has('.side-cap.on'), true, `fresh ${app} detail lights up side button violet`);
      await click(action('close-detail'));
      if (app === 'memo') {
        assert.match(await text(), /잠겨 있음/u, 'locked memo hides preview in list');
        await click('.nl-item.locked');
        await until(() => has(action('unlock-memo')), 'locked memo shows unlock gate');
        assert.equal(await has('.side-cap'), false, 'locked memo hides capture button completely before unlock');
        // 잠금 해제하지 않고 목록으로 돌아와도 미해제 잠긴 메모는 캡처 버튼이 숨겨져야 한다
        await click(action('close-detail'));
        assert.equal(await has('.side-cap'), false, 'locked memo stays non-capturable after returning to list');
        await click('.nl-item.locked');
        await until(() => has(action('unlock-memo')), 'locked memo reopens unlock gate');
        await click(action('unlock-memo'));
        await until(() => has('.mm-del'), 'unlocked memo reveals body with strikethrough line');
        await click(action('close-detail'));
      }
    }
    await click(action('to-home'));
    assert.equal(await has(`${action('open-app')}[data-app="${app}"] .ndot`), false, `opening ${app} clears its red dot`);
  }

  // 모바일(390x844) 뷰포트 검증: 접힘 시 폰 밖 FAB 0개, 열림 시 뷰포트 전체 풀스크린
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: false }, tab);
  await cdp('Runtime.evaluate', { expression: 'window.dispatchEvent(new Event("resize"))' }, tab);
  await wait(120);
  assert.equal(await has('.fab'), false, 'mobile collapsed renders zero outside-phone FAB');
  const hiddenStyle = (await cdp('Runtime.evaluate', { expression: 'getComputedStyle(document.getElementById("zeta-desk-peek-root")).display', returnByValue: true }, tab)).result.value;
  assert.equal(hiddenStyle, 'none', 'mobile collapsed hides host cleanly');
  // 제타 공식 플러그인 모달 다이얼로그가 열렸을 때만 '+' 타일이 삽입되고, 눌러서 모바일 풀스크린으로 열린다
  await frameEval(`(() => {
    const d = document.createElement('div');
    d.setAttribute('role', 'dialog');
    d.innerHTML = '<h3>플러그인</h3><button type="button">휴대폰 몰래 보기</button><button type="button">일기</button>';
    document.body.appendChild(d);
  })()`);
  await until(async () => Boolean(await frameEval('document.querySelector("[data-zdp-plugin-tile=\\"1\\"]")')), 'plugin modal tile injected');
  await frameEval('document.querySelector("[data-zdp-plugin-tile=\\"1\\"]").click()');
  await until(() => has('.device.mobile-full'), 'mobile fullscreen phone opens cleanly');
  const mobileRect = await panel('function(){ const b=this.querySelector(".device").getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; }');
  assert.equal(mobileRect.w, 390, 'mobile phone fills viewport width');
  assert.equal(mobileRect.h, 844, 'mobile phone fills viewport height');
  assert.equal(await has('.fab'), false, 'no outside-phone controls in mobile open state');
  await cdp('Emulation.clearDeviceMetricsOverride', {}, tab);
}
