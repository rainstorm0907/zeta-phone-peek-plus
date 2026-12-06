import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import {
  GEMINI_FALLBACK_MODEL, GEMINI_MODEL, MAX_OUTPUT_TOKENS, PHONE_VERSION, PHONE_APPS,
  extractSceneDates, geminiRequest, hasMinorSignal, openaiRequest, readGemini, readOpenAI, validatePhoneInput, validatePhoneOutput
} from '../src/phone-contract.js';
import { DEFAULT_PROXY_URL, detectContextEra, requestPeek } from '../src/ai-client.js';
import { parseZetaRoom, resolveTargetSpeaker } from '../src/background.js';
import {
  applyNewPeek, applyProbeEvent, confirmEditedProbe, createEmptyRoomState, emptyProbes,
  excerpt, invalidateEditions, loadSettings, markProbePrepared, recentTitles, reconcileScene, REFRESH_MIN_TURNS, roomView, saveSettings, selectScene
} from '../src/store.js';
import worker, { MAX_BODY_BYTES } from '../worker/index.js';

const owner = '하람';
const partner = '서윤';
const probeLine = '팔찌, 오늘도 차고 있네?';
const row = (index, role, speaker, text, extra = {}) => ({ id: `message-${index}`, index, role, speaker, text, ...extra });
const opening = row(0, 'narrator', '내레이터', '비 오는 밤. 책상 위에 풀린 팔찌가 놓여 있다.');
const user = row(17, 'user', '유저', '하람아, 팔찌가 풀렸어.');
const bot = row(18, 'bot', owner, '서윤아, 네가 묶어 준 건데 왜 풀어.', { dialogue: '서윤아, 네가 묶어 준 건데 왜 풀어.' });
const third = row(19, 'bot', partner, '그 팔찌 아직 차고 있었구나.');
const snapshot = (messages, extra = {}) => ({
  documentEpoch: 'doc-1', observationEpoch: 'obs-1', sequence: 1, messages, visible: messages,
  headIndex: Math.max(...messages.map((m) => m.index)), events: [], opening, ...extra
});
const input = {
  v: PHONE_VERSION, speaker: owner, recentTitles: [],
  sceneExcerpts: [
    { id: 'e1', role: 'user', speaker: '유저', text: user.text },
    { id: 'e2', role: 'bot', speaker: owner, text: bot.text }
  ]
};
const base = (title, body, extra = {}) => ({ evidence: 'e2', title, preview: `${body} 미리보기`, body, probeLine, ...extra });
const fixture = () => ({
  axis: '인정',
  zpt: [base('표정 관리', '손목을 숨기지 않아도 될까?', { turns: [
    { role: 'user', text: '친구 얘긴데, 걔가 준 물건을 계속 차면 너무 티 나겠지?' },
    { role: 'ai', text: '티가 나는 걸 의식하신다는 건 이미 상대의 시선을 꽤 신경 쓰고 있다는 뜻일 수 있어요. 억지로 숨기려다 오히려 어색해지기도 하니 자연스럽게 두는 편이 낫습니다.' },
    { role: 'user', text: '먼저 알아봐 줬으면 좋겠는데.' },
    { role: 'ai', text: '상대가 먼저 알아채길 바라는 마음이 크다면 굳이 소매를 계속 내릴 필요는 없어요. 다만 너무 의식해서 눈치를 보게 되면 대화가 굳어질 수 있으니 평소처럼 행동해 보세요.' }
  ] })],
  secret: [base('매듭 보강하는 법', '매듭을 다시 묶지 않고 고정하는 방법이 있다.', { postTitle: '가느다란 끈에 맞는 마감' })],
  draft: [base('김 비서', '오늘 비 오기 전에 팔찌 수선 맡긴 거 챙겨 둬.', {
    contact: '김 비서', exchange: [
      { from: 'other', text: '대표님, 오늘 오후 일정은 예정대로 진행할까요?' },
      { from: 'me', text: '일단 저녁 자리만 비워 둬.' }
    ]
  })],
  memo: [base('비 그치고 나면', '소매 걷기. 먼저 알아보면 모르는 척하지 말기.')]
});

test('네 앱 항목은 별칭과 각 앱 상세를 검사하고, 코드만 ID를 부여한다', async () => {
  const result = validatePhoneOutput(fixture(), input);
  assert.ok(PHONE_APPS.every((tab) => Array.isArray(result[tab]) && result[tab].length === 1));
  assert.equal(result.zpt[0].turns[3].role, 'ai');
  const scene = reconcileScene(null, snapshot([user, bot]));
  const selection = await selectScene('room', scene, owner, []);
  const state = applyNewPeek(createEmptyRoomState('room'), selection, result);
  const view = roomView(state, emptyProbes(), selection.fingerprint, owner);
  assert.equal(view.currentEditionId, state.history[0].peekId);
  assert.equal(new Set(view.history[0].items.map((item) => item.entryId)).size, 4);
  assert.ok(view.history[0].items.every((item) => item.primary));
  assert.equal(view.history[0].items[1].tab, 'secret');
});

test('잘못된 대표·역할 순서·존재하지 않는 연락처·출처를 다른 앱이나 부속으로 재배정하지 않는다', () => {
  const raw = fixture();
  raw.zpt[0].turns[3].role = 'user';
  raw.zpt.push(fixture().zpt[0]);
  raw.draft[0].contact = raw.draft[0].title = partner;
  raw.secret[0].evidence = 'e4';
  raw.memo.push(base('내일 밤', '비 온 날 말한 것', { invented: true }));
  const result = validatePhoneOutput(raw, input);
  assert.deepEqual([result.zpt.length, result.secret.length, result.draft.length, result.memo.length], [0, 0, 0, 1]);
  assert.throws(() => validatePhoneOutput({ ...fixture(), trash: fixture().draft }, input), { code: 'BAD_OUTPUT' });
  assert.throws(() => validatePhoneOutput({ axis: '인정', secret: ['not an item'] }, input), { code: 'BAD_OUTPUT' });
});

test('대표 밖 검색·지난 항목의 떠보기도 누출을 막고 상세는 열 수 있다', () => {
  const raw = fixture();
  raw.secret[0].probeLine = '매듭 보강하는 법까지 알아봤어?';
  raw.secret.push(base('풀리지 않는 리본 매기', '천 리본을 고정하는 방법.', {
    postTitle: '끝의 길이를 남기는 요령', probeLine: '시.크.릿 탭 두 번째 거봤어.'
  }));
  raw.memo.push(base('말 안 한 일', '사실 먼저 묻길 기다렸다.', { probeLine: 'ＯＯＣ: 어제 적은 메모 봤어.' }));
  assert.deepEqual(validatePhoneOutput(raw, input).secret.map((item) => item.probeLine), ['', '']);
  assert.equal(validatePhoneOutput(raw, input).memo[1].probeLine, '');
  assert.equal(validatePhoneOutput(raw, input).zpt[0].probeLine, probeLine);
  const nested = fixture();
  nested.secret[0].tabDetails = [{ probeLine: '검색 기록 다 봤어.' }];
  assert.deepEqual(validatePhoneOutput(nested, input).secret, []);
});

test('폰을 본 티가 나는 떠보기는 막고, 본편에 나온 휴대전화 이야기는 남긴다', () => {
  for (const line of [
    '네 폰 봤어', '네 핸드폰에 있던 거 뭐야?', '휴대폰 좀 보여줘', '앱에서 봤는데',
    '메모장에 적어둔 거 뭐야?', '보내려다 만 문자 있지?', '어제 뭐 검색했어?', '지 피 티에 뭐 물어봤어?',
    '메모에 비 그치고 나면이라고 적었더라.'
  ]) {
    const raw = fixture();
    raw.secret[0].probeLine = line;
    assert.equal(validatePhoneOutput(raw, input).secret[0].probeLine, '', line);
  }
  const phoneScene = { ...input, sceneExcerpts: [
    input.sceneExcerpts[0], { ...input.sceneExcerpts[1], text: '네 폰에 아버지 부재중 전화가 세 통이야.' }
  ] };
  const raw = fixture();
  raw.secret[0].probeLine = '폰에 뜬 부재중 세 통, 괜찮아?';
  assert.equal(validatePhoneOutput(raw, phoneScene).secret[0].probeLine, raw.secret[0].probeLine);
  raw.secret[0].probeLine = '네 폰 봤어';
  assert.equal(validatePhoneOutput(raw, phoneScene).secret[0].probeLine, '');
});

test('규격을 넘긴 부속은 자르고 유효한 대표 항목은 남긴다', () => {
  const raw = fixture();
  raw.memo.push(base('나중에 하기', '빗물 닦고 창문 닫기.'), base('세 번째 항목', '앱 한도를 넘은 항목.'));
  assert.deepEqual(validatePhoneOutput(raw, input).memo.map((m) => m.title), ['비 그치고 나면', '나중에 하기']);
});

test('미성년 신호는 욕망 축을 좁히고 명시적 성적 내용을 화면에 전달하지 않는다', () => {
  const minorInput = { ...input, sceneExcerpts: [input.sceneExcerpts[0], { ...input.sceneExcerpts[1], text: '나는 열네 살이 아니라 14살이야.' }] };
  const raw = { ...fixture(), axis: '통제' };
  assert.throws(() => validatePhoneOutput(raw, minorInput), { code: 'SAFETY' });
  assert.throws(() => validatePhoneOutput(raw, input, { minor: true }), { code: 'SAFETY' });
  assert.match(geminiRequest(minorInput).systemInstruction.parts[0].text, /허용된 욕망 축: 경계, 자존심, 인정, 체면 붕괴, 소속감, 질투/u);
  const explicit = fixture();
  explicit.memo[0].body = '노골적 성적 장면';
  assert.deepEqual(validatePhoneOutput(explicit, input).memo, []);
  for (const cue of ['열네 살 이리스', '고딩 시절', '여고생', '교복 차림', '중1이야']) assert.equal(hasMinorSignal(cue), true, cue);
  for (const adult of ['28세 본부장', '스물일곱 살 재벌', '최고1등', '3살 때 기억']) assert.equal(hasMinorSignal(adult), false, adult);
  const permitted = ['경계', '자존심', '인정', '체면 붕괴', '소속감', '질투'];
  assert.deepEqual(geminiRequest(minorInput).generationConfig.responseSchema.properties.axis.enum, permitted);
  assert.deepEqual(openaiRequest(minorInput).response_format.json_schema.schema.properties.axis.enum, permitted);
  assert.ok(geminiRequest(input).generationConfig.responseSchema.properties.axis.enum.includes('통제'));
});

test('제목이나 빠진 지문의 나이 구절만 Worker에 보내고, 이야기 출처로는 쓰지 않는다', async (t) => {
  const rows = [user, bot, ...Array.from({ length: 6 }, (_, i) => row(19 + i, 'bot', owner, '늦어서 차를 함께 기다렸다.'))];
  const baseScene = reconcileScene(null, snapshot(rows));
  const redactedTitle = await selectScene('room', baseScene, owner, [], [], '14세 하람의 개인적인 방 이름');
  assert.equal(redactedTitle.input.sceneExcerpts.length, 6);
  assert.equal(redactedTitle.input.sceneExcerpts.at(-1).text, '14세');
  assert.doesNotMatch(JSON.stringify(redactedTitle.input), /개인적인 방 이름/);
  const ordinary = await selectScene('room', baseScene, owner, []);
  assert.notEqual(ordinary.fingerprint, redactedTitle.fingerprint);
  // 대사가 길어 지문의 나이 신호가 잘렸을 때만 별도 무기명 안전 구절 슬롯을 확보한다.
  const withNarration = reconcileScene(null, snapshot([user, { ...bot, dialogue: '가'.repeat(175), narration: '그때 열네 살 인물이 길을 걷고 있었다.' }]));
  const redactedNarration = await selectScene('room', withNarration, owner, []);
  assert.equal(redactedNarration.input.sceneExcerpts.at(-1).text, '열네 살');
  assert.ok(redactedNarration.input.sceneExcerpts.some((e) => e.text.startsWith('가'.repeat(170))));
  const raw = fixture();
  raw.memo[0].evidence = redactedTitle.input.sceneExcerpts.at(-1).id;
  const upstream = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(raw) }] } }] }));
  const response = await fromWorker(JSON.stringify(redactedTitle.input));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).result.memo, [], 'safety-only data is not an item source');
  const body = JSON.parse(upstream.mock.calls[0].arguments[1].body);
  assert.deepEqual(body.generationConfig.responseSchema.properties.axis.enum, ['경계', '자존심', '인정', '체면 붕괴', '소속감', '질투']);
  assert.equal(upstream.mock.calls.length, 1);
});

test('비현대 신호가 학교·문자보다 먼저이고, 대상 화자는 관찰 목록에서만 선택한다', () => {
  assert.equal(detectContextEra('마법학교', [{ text: '고대 문자를 읽는다. 교실에 간다.' }]), 'non_modern');
  assert.equal(detectContextEra('옆자리 친구', [{ text: '오늘 카톡했어?' }]), 'modern');
  assert.equal(resolveTargetSpeaker([{ name: owner }, { name: partner }], partner, owner), partner);
  assert.equal(resolveTargetSpeaker([{ name: owner }], 'unknown', null), owner);
  assert.equal(resolveTargetSpeaker([], owner, owner), null);
  assert.equal(parseZetaRoom('https://zeta-ai.io/ko/rooms/a').roomId, 'a');
  assert.equal(parseZetaRoom('https://zeta-ai.io/ko/plots/b/saved-rooms/a').kind, 'saved');
  assert.equal(parseZetaRoom('https://zeta-ai.io/ko/vn/rooms/a').supported, false);
  assert.equal(parseZetaRoom('http://zeta-ai.io/ko/rooms/a'), null);
});

test('data-index 백스크롤과 좁은 새로고침 창은 꼬리를 뒤집거나 도입을 지우지 않는다', async () => {
  const rows = Array.from({ length: 8 }, (_, i) => row(11 + i, 'bot', owner, `대화 ${i}`));
  const before = reconcileScene(null, snapshot(rows));
  const back = reconcileScene(before, snapshot([rows[7], row(4, 'user', '유저', '이전 문장'), ...rows.slice(0, 7)], { sequence: 2, opening: null }));
  assert.deepEqual(back.messages.map((m) => m.index), rows.map((m) => m.index));
  const coldBackscroll = reconcileScene(null, snapshot([rows[7], ...rows.slice(0, 7), row(4, 'user', '유저', '이전 문장')]));
  assert.deepEqual(coldBackscroll.messages.map((m) => m.index), rows.map((m) => m.index), 'sort before cropping to the eight latest');
  assert.equal(back.opening.id, opening.id);
  const reopened = reconcileScene(back, snapshot(rows.slice(-2), { documentEpoch: 'doc-2', opening: null }));
  assert.equal(reopened.headIndex, 18);
  assert.equal(reopened.messages.length, 8);
  assert.equal(reopened.opening.id, opening.id);
  assert.equal((await selectScene('room', before, owner, [])).fingerprint, (await selectScene('room', reopened, owner, [])).fingerprint);
  const rewind = reconcileScene(before, snapshot(rows.slice(0, 3), { documentEpoch: 'doc-3', opening: null }));
  assert.equal(rewind.changedBranch, true);
  assert.equal(rewind.opening, null);
  assert.equal(rewind.messages.at(-1).index, 13);
});

test('본문 수정은 같은 ID여도 검색 키와 출처 판의 유효성을 바꾼다', async () => {
  const before = reconcileScene(null, snapshot([user, bot]));
  const first = await selectScene('room', before, owner, []);
  const state = applyNewPeek(createEmptyRoomState('room'), first, validatePhoneOutput(fixture(), input));
  const changed = { ...bot, text: '팔찌는 지난달에 잃어버렸어.', dialogue: '팔찌는 지난달에 잃어버렸어.' };
  const after = reconcileScene(before, snapshot([user, changed], { sequence: 2 }));
  const second = await selectScene('room', after, owner, []);
  assert.equal(first.branch, second.branch);
  assert.notEqual(first.fingerprint, second.fingerprint);
  const invalidated = await invalidateEditions(state, after.observed, after.changedBranch);
  assert.equal(invalidated.history[0].valid, false);
  assert.equal(roomView(invalidated, emptyProbes(), first.fingerprint, owner).currentEditionId, null);
  const replaced = reconcileScene(before, snapshot([user, { ...changed, id: 'fork-18' }]));
  assert.equal(replaced.changedBranch, true);
  assert.notEqual(first.branch, (await selectScene('room', replaced, owner, [])).branch);
  assert.equal((await invalidateEditions(state, replaced.observed, replaced.changedBranch)).history[0].valid, false, 'replacement invalidates the displaced source');
});

test('긴 지문 뒤 대사를 앞세우며 지문 꼬리를 보존하고, 최근 12판에서 같은 화자 제목을 최대 6개 고른다', async () => {
  const verbose = { ...bot, narration: '지문 '.repeat(300), text: '지문 '.repeat(300) + bot.dialogue };
  assert.ok(excerpt(verbose).startsWith(bot.dialogue));
  assert.ok(excerpt(verbose).includes('지문'));
  assert.ok(excerpt(verbose).length <= 180);
  assert.equal(excerpt({ ...verbose, dialogue: '' }).length <= 180, true);
  const make = (speaker, v) => selectScene('room', reconcileScene(null, snapshot([user, { ...verbose, speaker, contentDigest: v }])), speaker, []);
  let state = createEmptyRoomState('room');
  const seq = [[owner, 'v1'], [owner, 'v2'], [partner, 'v3'], [owner, 'v4'], [owner, 'v5'], [owner, 'v6'], [owner, 'v7'], [owner, 'v8'], [owner, 'v9'], [owner, 'v10'], [owner, 'v11'], [owner, 'v12'], [owner, 'v13']];
  for (const [speaker, v] of seq) {
    const raw = fixture();
    for (const tab of ['zpt', 'secret', 'memo']) raw[tab][0].title += v;
    state = applyNewPeek(state, await make(speaker, v), validatePhoneOutput(raw, input));
  }
  assert.equal(state.history.length, 12);
  assert.equal(Object.keys(state.entries).length, 48);
  assert.deepEqual(recentTitles(state, owner), ['표정 관리v13', '매듭 보강하는 법v13', '김 비서', '비 그치고 나면v13', '표정 관리v12', '매듭 보강하는 법v12']);
  assert.equal(recentTitles(state, partner)[0], '표정 관리v3');
});

const frameKey = 'frame-for-room';
const prepared = () => markProbePrepared(emptyProbes(), { entryId: 'past-entry', targetSpeaker: owner, preparedText: probeLine, frameKey, baselineIndex: 18, eventSeq: 10 });
const evt = (seq, kind, props) => ({ seq, kind, ...props });
const sent = (text = probeLine) => evt(11, 'sent', { id: 'new-user', index: 19, text });
const round = evt(12, 'round', { sentId: 'new-user', roundId: 'round-x', index: 20 });
const reply = { ...round, kind: 'reply', seq: 13, id: 'new-reply', speaker: owner, text: '왜 오늘은 먼저 알아봤어?' };
const run = (p, ...events) => events.reduce((state, event) => applyProbeEvent(state, event, frameKey), p);

test('주입만으로는 아무 답장도 연결하지 않고 옛 전송·다른 프레임을 무시한다', () => {
  const result = run(prepared(), { ...sent(), index: 15 }, round, reply);
  assert.equal(result.active.status, 'prepared');
  assert.deepEqual(result.completed, []);
  assert.equal(applyProbeEvent(result, sent(), 'old-frame'), result);
  assert.equal(run(prepared(), { ...sent(), seq: 10 }, reply).active.status, 'prepared');
});

test('수정 전송 뒤 옛 답장 승인 금지; 같은 회차·화자 후보만 양쪽 순서에서 연결한다', () => {
  const p = run(prepared(), sent('그 팔찌 어제도 차고 있었지?'), round,
    { ...reply, sentId: 'old-user', index: 16 });
  assert.equal(p.active.candidate, null);
  const approved = confirmEditedProbe(p, 'new-user');
  assert.equal(approved.active.status, 'awaiting_reply');
  assert.equal(confirmEditedProbe(p, 'old-user'), p);
  assert.equal(run(approved, { ...reply, seq: 14 }).completed[0].replyMessageId, reply.id);
  const beforeApproval = run(p, { ...reply, seq: 14 });
  assert.deepEqual(beforeApproval.completed, []);
  assert.equal(confirmEditedProbe(beforeApproval, 'new-user').completed[0].entryId, 'past-entry');
});

test('다른 화자·다음 사용자 턴·재생성은 진행 중 후보를 폐기한다', () => {
  for (const event of [
    { ...reply, speaker: partner },
    { ...round, seq: 13, roundId: 'regenerate' },
    { ...sent(), seq: 13, id: 'another-turn', index: 21 },
    evt(13, 'invalidate', { reason: 'ambiguous' })
  ]) {
    const value = run(prepared(), sent(), round, event, reply);
    assert.equal(value.active, null);
    assert.deepEqual(value.completed, []);
  }
  assert.equal(run(prepared(), sent(), round, reply, reply).completed.length, 1);
  const completed = run(prepared(), sent(), round, reply);
  assert.deepEqual(run(completed, evt(14, 'invalidate', { reason: 'regenerate', id: reply.id })).completed, []);
});

test('Gemini STOP, SAFETY, MAX_TOKENS와 사용량, OpenAI 길이·거절 구분', () => {
  const usageMetadata = { promptTokenCount: 120, candidatesTokenCount: 80, totalTokenCount: 200 };
  const response = (finishReason, text = '{"axis":"인정"}') => ({ candidates: [{ finishReason, content: { parts: [{ text }] } }], usageMetadata });
  assert.equal(readGemini(response('STOP')).usage.total, 200);
  assert.throws(() => readGemini(response('SAFETY')), { code: 'SAFETY' });
  assert.throws(() => readGemini({ promptFeedback: { blockReason: 'SAFETY' } }), { code: 'SAFETY' });
  assert.throws(() => readGemini(response('MAX_TOKENS')), (e) => e.code === 'MAX_TOKENS' && e.usage.output === 80);
  assert.throws(() => readGemini(response('STOP', '{"broken"')), { code: 'BAD_OUTPUT' });
  assert.throws(() => readOpenAI({ choices: [{ finish_reason: 'length' }] }), { code: 'MAX_TOKENS' });
  assert.throws(() => readOpenAI({ choices: [{ finish_reason: 'stop', message: { refusal: 'blocked' } }] }), { code: 'SAFETY' });
});

test('두 BYOK 공급자의 고정 시스템·별도 데이터·구조화 출력·생각 토큰·호출 1회', async (t) => {
  const gemBody = geminiRequest(input);
  const oaiBody = openaiRequest(input);
  const gemPayload = JSON.parse(gemBody.contents[0].parts[0].text);
  const oaiPayload = JSON.parse(oaiBody.messages[1].content);
  assert.equal(gemPayload.sceneExcerpts.some((e) => e.role === 'user'), false);
  assert.equal(gemPayload.sceneExcerpts[0].role, 'partner');
  assert.equal(gemPayload.sceneExcerpts[0].speaker, '서윤(유저 본인)');
  assert.deepEqual(oaiPayload, gemPayload);
  assert.equal(gemBody.generationConfig.maxOutputTokens, MAX_OUTPUT_TOKENS);
  assert.equal(gemBody.generationConfig.thinkingConfig.thinkingLevel, 'minimal');
  assert.deepEqual(gemBody.generationConfig.responseSchema.properties.zpt.items.properties.turns.items.properties.role.enum, ['owner', 'zpt']);
  assert.ok(gemBody.generationConfig.responseSchema.properties.secret);
  assert.equal(oaiBody.response_format.json_schema.strict, true);
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 429 }));
  await assert.rejects(requestPeek({ provider: 'gemini', apiKey: 'fake' }, input), { code: 'QUOTA' });
  assert.equal(fetch.mock.calls.length, 1);
  assert.match(fetch.mock.calls[0].arguments[0], new RegExp(`${GEMINI_MODEL}:generateContent$`, 'u'));
  await assert.rejects(requestPeek({ provider: 'openai', apiKey: 'fake' }, input), { code: 'QUOTA' });
  assert.equal(fetch.mock.calls.length, 2);
  assert.equal(JSON.parse(fetch.mock.calls[1].arguments[1].body).response_format.type, 'json_schema');
});

const workerEnv = (extra = {}) => ({ PROXY_ENABLED: 'true', GEMINI_API_KEY: 'fake', PEEK_RATE_LIMIT: { limit: async () => ({ success: true }) }, ...extra });
const fromWorker = (body, env = workerEnv(), contentLength) => worker.fetch(new Request('https://test.invalid', {
  method: 'POST', body, ...(contentLength && { headers: { 'Content-Length': contentLength } }),
  ...(body instanceof ReadableStream && { duplex: 'half' })
}), env);

test('Worker는 길이 헤더나 글자 수 대신 12 KiB 실제 UTF-8을 JSON 파싱 전에 검사한다', async (t) => {
  const upstream = t.mock.method(globalThis, 'fetch', async () => { throw Error('must not call'); });
  const unicode = new TextEncoder().encode('가'.repeat(MAX_BODY_BYTES / 3 + 1));
  const chunks = [unicode.slice(0, 2), unicode.slice(2, 6293), unicode.slice(6293)];
  const over = new ReadableStream({ start(c) { chunks.forEach((chunk) => c.enqueue(chunk)); c.close(); } });
  const rejected = await fromWorker(over, workerEnv(), '3');
  assert.equal(rejected.status, 413);
  assert.equal((await rejected.json()).code, 'TOO_LARGE');
  const exactly = await fromWorker('가'.repeat(MAX_BODY_BYTES / 3));
  assert.equal(exactly.status, 400); // Exact cap reaches the reader/JSON parser, invalid syntax is a separate outcome.
  assert.equal(upstream.mock.calls.length, 0);
});

test('Worker 타입·버전·허용 키와 중단·429는 공급자 요청을 막고, 성공은 한 번만 부른다', async (t) => {
  const response = () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(fixture()) }] } }] });
  const upstream = t.mock.method(globalThis, 'fetch', async () => response());
  assert.throws(() => validatePhoneInput({ ...input, speaker: '관찰 안 된 화자' }), { code: 'BAD_INPUT' });
  const bad = [
    [{ prompt: 'legacy payload' }, workerEnv(), 409, 'CONTRACT_VERSION'],
    [{ ...input, roomId: 'internal' }, workerEnv(), 400, 'BAD_INPUT'],
    [{ ...input, recentTitles: [123] }, workerEnv(), 400, 'BAD_INPUT'],
    [{ ...input, sceneExcerpts: [input.sceneExcerpts[1], input.sceneExcerpts[1]] }, workerEnv(), 400, 'BAD_INPUT'],
    [input, workerEnv({ PROXY_ENABLED: 'false' }), 503, 'PAUSED'],
    [input, workerEnv({ PEEK_RATE_LIMIT: { limit: async () => ({ success: false }) } }), 429, 'RATE_LIMIT']
  ];
  for (const [payload, env, status, code] of bad) {
    const res = await fromWorker(JSON.stringify(payload), env);
    assert.equal(res.status, status);
    assert.equal((await res.json()).code, code);
  }
  assert.equal(upstream.mock.calls.length, 0);
  const valid = await fromWorker(JSON.stringify(input));
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).result.zpt[0].turns.length, 4);
  assert.equal(upstream.mock.calls.length, 1);
  assert.ok(upstream.mock.calls[0].arguments[0].includes(GEMINI_MODEL));
});

test('구형 Worker는 계약 버전 오류; Worker 요청은 네 필드 그대로, 자동 재시도 없음', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'legacy' }, { status: 400 }));
  await assert.rejects(requestPeek({ provider: 'proxy' }, input), { code: 'CONTRACT_VERSION' });
  assert.equal(fetch.mock.calls.length, 1);
  assert.equal(fetch.mock.calls[0].arguments[0], DEFAULT_PROXY_URL);
  assert.deepEqual(JSON.parse(fetch.mock.calls[0].arguments[1].body), input);
});

test('실제 프레임 리스너: 덮어쓰기 표는 초안 값·입력창·문서에 묶인 일회용이다', async () => {
  const frameScript = await readFile(new URL('../src/frame-bridge.js', import.meta.url), 'utf8');
  class TextArea {
    #value = '';
    isConnected = true;
    maxLength = 1000;
    events = [];
    set value(value) { this.#value = value; }
    get value() { return this.#value; }
    dispatchEvent(e) { this.events.push(e.type); }
    focus() {}
    setSelectionRange() {}
  }
  let field = new TextArea(), receiver;
  const location = { href: 'https://frame.pingpong.ai/v1/index.html#run=fixture' };
  runInNewContext(frameScript, {
    crypto, performance, location, Event,
    window: { HTMLTextAreaElement: TextArea, addEventListener() {} },
    MutationObserver: class { observe() {} },
    document: {
      querySelector() { return null; }, querySelectorAll(selector) { return selector.includes('textarea') ? [field] : []; }
    },
    chrome: { runtime: { sendMessage: async () => {}, onMessage: { addListener(fn) { receiver = fn; } } } }
  }, { filename: 'frame-bridge.js' });
  const send = (message) => {
    let response;
    receiver(message, {}, (r) => { response = r; });
    return response;
  };
  const snapshot = send({ type: 'GET_FRAME_STATE' });
  const draft = {
    type: 'INJECT_DRAFT', text: probeLine, documentEpoch: snapshot.documentEpoch,
    observationEpoch: snapshot.observationEpoch, frameUrl: snapshot.frameUrl
  };
  field.value = '원래 초안 ';
  const conflict = send(draft);
  assert.ok(conflict.conflict);
  field.value = '원래 초안';
  assert.equal(send({ ...draft, overwriteToken: conflict.overwriteToken }).code, 'draft-changed');
  assert.equal(field.value, '원래 초안');
  assert.deepEqual(field.events, []);
  assert.equal(send({ ...draft, overwriteToken: conflict.overwriteToken }).code, 'bad-token');
  const second = send(draft);
  field = new TextArea();
  field.value = '원래 초안';
  assert.equal(send({ ...draft, overwriteToken: second.overwriteToken }).code, 'draft-changed');
  const third = send(draft);
  location.href += '-new';
  assert.equal(send({ ...draft, overwriteToken: third.overwriteToken }).code, 'stale-route');
  assert.equal(field.value, '원래 초안');
  const next = send({ type: 'GET_FRAME_STATE' });
  const current = { ...draft, observationEpoch: next.observationEpoch, frameUrl: next.frameUrl };
  assert.equal(send({ ...current, overwriteToken: send(current).overwriteToken }).ok, true);
  assert.equal(field.value, probeLine);
  assert.deepEqual(field.events, ['input', 'change']);
});

test('서비스 워커 재기동 뒤 문서 재확인, 동시 생성 합치기, 내비게이션 중 오주입 금지', async (t) => {
  const location = { url: 'https://zeta-ai.io/ko/rooms/room' };
  const nav = 'https://frame.pingpong.ai/v1/index.html#run=fixture';
  const real = { frameId: 4, parentFrameId: 0, documentId: 'frame-document', url: nav, documentLifecycle: 'active' };
  let frames = [real];
  let seenCalls = [], sequence = 0, snapshotRows = [user, bot];
  function memoryStorage() {
    const data = {};
    return {
      async get(key) { return { [key]: structuredClone(data[key]) }; },
      async set(obj) { Object.assign(data, structuredClone(obj)); },
      async remove(key) { delete data[key]; },
      async setAccessLevel() {}
    };
  }
  const anyEvent = { addListener() {} };
  t.mock.method(globalThis, 'fetch', async () => {
    modelCalls += 1;
    await modelGate;
    return Response.json({ v: PHONE_VERSION, result: fixture() });
  });
  let releaseModel, modelCalls = 0;
  let modelGate = new Promise((r) => { releaseModel = r; });
  globalThis.chrome = {
    storage: { local: memoryStorage(), session: memoryStorage(), onChanged: anyEvent },
    runtime: { onMessage: anyEvent },
    webNavigation: { onHistoryStateUpdated: anyEvent, async getAllFrames() { return frames; } },
    tabs: {
      onRemoved: anyEvent, async get() { return { ...location }; },
      async sendMessage(_id, msg, opts) {
        seenCalls.push([msg, opts]);
        if (opts.frameId === 0) return;
        assert.ok(opts.documentId, 'message was not broadcast');
        if (!frames.find((f) => f.documentId === opts.documentId)) throw Error('detached');
        if (msg.type === 'GET_FRAME_STATE') {
          return snapshot(snapshotRows, { type: 'FRAME_SYNC', frameUrl: nav, sequence: ++sequence, eventSeq: 0 });
        }
        if (msg.type === 'INJECT_DRAFT') return { ok: true, headIndex: 18, eventSeq: 0 };
      }
    }
  };
  t.after(() => { delete globalThis.chrome; });
  const panel = () => ({ frameId: 0, url: location.url, tab: { id: 61, url: location.url } });
  const first = (await import('../src/background.js?replay-first')).handleMessage;
  const route = await first({ type: 'PANEL_INIT' }, panel());
  const scoped = { roomId: route.roomId, sessionSeq: route.sessionSeq };
  const request = { ...scoped, type: 'REQUEST_PEEK', targetSpeaker: owner, providerConsent: 'proxy' };
  // SPA pushState 이동 후 Chrome이 sender.url을 최초 문서 URL(/ko)로 보내더라도 현재 탭 경로와 일치하면 정상 작동해야 한다
  const spaPanel = () => ({ frameId: 0, url: 'https://zeta-ai.io/ko', tab: { id: 61, url: location.url } });
  const generation = first(request, spaPanel());
  const coalesced = first(request, panel());
  for (let i = 0; i < 80 && !modelCalls; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(modelCalls, 1);
  releaseModel();
  const [generated, same] = await Promise.all([generation, coalesced]);
  assert.equal(modelCalls, 1);
  assert.equal(generated.ok && same.ok, true);
  assert.equal(generated.roomState.history[0].peekId, same.roomState.history[0].peekId);
  const entryId = generated.roomState.history[0].items[0].entryId;

  const wake = (await import('../src/background.js?replay-second')).handleMessage;
  const prepare = { ...scoped, type: 'PREPARE_PROBE', entryId, probeLine: 'not the verified probe' };
  frames.push({ ...real, frameId: 8, documentId: 'a second live scene' });
  seenCalls = [];
  assert.equal((await wake(prepare, panel())).ok, false);
  assert.equal(seenCalls.some(([m]) => m.type === 'INJECT_DRAFT'), false);
  frames = [real];
  const injected = await wake(prepare, panel());
  assert.equal(injected.ok, true);
  assert.deepEqual(seenCalls.filter(([m]) => m.type === 'INJECT_DRAFT').map(([m, opts]) => [m.text, opts.documentId]), [[probeLine, real.documentId]]);

  snapshotRows = [user, { ...bot, text: '기다리는 중.', dialogue: '' }];
  modelGate = new Promise((r) => { releaseModel = r; });
  const pending = wake(request, panel());
  for (let i = 0; i < 80 && modelCalls < 2; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(modelCalls, 2);
  location.url += '-new';
  seenCalls = [];
  releaseModel();
  assert.equal((await pending).stale, true);
  assert.equal((await wake(prepare, panel())).stale, true);
  assert.equal(seenCalls.some(([m]) => m.type === 'INJECT_DRAFT'), false);
});

test('재벌 2세·5세대·나이 차이·과거 학창 회상은 미성년 오탐하지 않고 실제 미성년 신호는 잡는다', () => {
  const nonMinor = ['재벌 2세 본부장', '5세대 아이돌', '나보다 두 살 많아', '3살 차이 연상', '고1 때 첫사랑 얘기', '27살 직장인', '28세 변호사'];
  for (const s of nonMinor) {
    assert.equal(hasMinorSignal(s), false, `false positive on: ${s}`);
  }
  const actualMinor = ['14세 소년', '17살 고등학생', '열여섯 살', '여고생', '교복 입은 채', '중3', '고딩'];
  for (const s of actualMinor) {
    assert.equal(hasMinorSignal(s), true, `missed minor signal on: ${s}`);
  }
});

test('메시지+는 대면 중인 유저(호칭 포함)를 차단하고 제3자·주변인과의 문자와 미전송 초고를 허용한다', () => {
  const partyInput = {
    v: PHONE_VERSION,
    speaker: '서태준',
    sceneExcerpts: [
      { id: 'e1', role: 'narrator', speaker: '내레이터', text: '화려한 파티장. 서태준이 윤세아의 허리를 감싸 안고 있다.' },
      { id: 'e2', role: 'user', speaker: '나', text: '방금 윤세아 허리 왜 감쌌어?' },
      { id: 'e3', role: 'bot', speaker: '서태준', text: '삐약이, 넘어질 뻔해서 잡은 것뿐이야. 오해하지 마.' }
    ],
    recentTitles: []
  };
  const raw = fixture();
  raw.zpt[0].evidence = raw.secret[0].evidence = raw.memo[0].evidence = raw.draft[0].evidence = 'e3';
  raw.memo = [raw.memo[0]];
  raw.draft = [{
    ...raw.draft[0],
    title: '윤세아',
    contact: '윤세아',
    body: '오늘 파티 일, 괜히 오해 살 행동은 여기까지 하자.',
    exchange: [
      { from: 'other', text: '방금 윤세아 허리 왜 감쌌어?' },
      { from: 'other', text: '오빠 오늘 파티장 동선 미리 맞춰둘까?' },
      { from: 'me', text: '필요 없어. 삐약이 앞에서는 선 지켜.' }
    ]
  }];
  raw.draft[0].exchange = raw.draft[0].exchange.slice(0, 2);
  const ok = validatePhoneOutput(raw, partyInput);
  assert.equal(ok.draft.length, 1);
  assert.equal(ok.draft[0].contact, '윤세아');
  // 본편 유저 대면 대사 복붙은 걸러내고 제3자 문자만 남긴다.
  assert.deepEqual(ok.draft[0].exchange, [{ from: 'other', text: '오빠 오늘 파티장 동선 미리 맞춰둘까?' }]);

  // 대면 대화 중인 유저 호칭('삐약이')과 플레이스홀더('나')는 메시지+ 연락처에서 차단된다.
  for (const blocked of ['삐약이', '나']) {
    const bad = structuredClone(raw);
    bad.draft[0].contact = bad.draft[0].title = blocked;
    assert.equal(validatePhoneOutput(bad, partyInput).draft.length, 0, blocked);
  }
});

test('0턴 오프닝만 있어도 기준선 장면을 만들고, 대사+지문으로 혐관 온도를 보존한다', async () => {
  const coldOpening = row(0, 'bot', owner, '꺼져.', { dialogue: '꺼져.', narration: '시선이 한참이나 손끝에 머물렀다.' });
  const zeroScene = reconcileScene(null, { ...snapshot([], { opening: coldOpening, headIndex: 0 }), messages: [], visible: [] });
  const sel = await selectScene('room', zeroScene, owner, []);
  assert.ok(sel);
  assert.equal(sel.input.sceneExcerpts.length, 1);
  assert.match(sel.input.sceneExcerpts[0].text, /꺼져\..*시선이 한참이나/u);
});

test('혐관(적대·경계)에서는 친밀 추궁 떠보기를 막고 도발·사실 지적만 통과한다', () => {
  const raw = { ...fixture(), stance: '적대' };
  raw.zpt[0].probeLine = '솔직히 나한테 숨기는 거 없지?';
  raw.memo[0].probeLine = '아까부터 눈길 피하던데, 할 말 있어?';
  const res = validatePhoneOutput(raw, input);
  assert.equal(res.stance, '적대');
  assert.equal(res.zpt[0].probeLine, '');
  assert.equal(res.memo[0].probeLine, '아까부터 눈길 피하던데, 할 말 있어?');
});

test('기념일·약속 날짜가 대화에 있을 때만 4자리 암호 잠금이 활성화되고 임의 숫자는 무시된다', () => {
  const dateInput = {
    ...input,
    sceneExcerpts: [
      ...input.sceneExcerpts,
      { id: 'e3', role: 'user', speaker: '유저', text: '우리 처음 만난 날 3월 15일이잖아, 기억 안 나?' }
    ]
  };
  assert.equal(extractSceneDates(dateInput).has('0315'), true);
  const ok = validatePhoneOutput({ ...fixture(), passcode: '0315', passcodeHint: '처음 만난 날' }, dateInput);
  assert.equal(ok.passcode, '0315');
  assert.equal(ok.passcodeHint, '처음 만난 날');

  const invented = validatePhoneOutput({ ...fixture(), passcode: '9999', passcodeHint: '임의 숫자' }, dateInput);
  assert.equal(invented.passcode, '');
  assert.equal(invented.passcodeHint, '');
});

test('본편 대사의 제3자 직함(김 비서)을 유저 호칭으로 오차단하지 않고, 다음 판 메타 반응은 막는다', () => {
  const officeInput = {
    v: PHONE_VERSION,
    speaker: '서태준',
    sceneExcerpts: [
      { id: 'e1', role: 'user', speaker: '나', text: '지금 어디 가려고?' },
      { id: 'e2', role: 'bot', speaker: '서태준', text: '김 비서, 차 빼놔. 먼저 들어가.' }
    ],
    recentTitles: [],
    lastProbe: { app: 'memo', title: '일정', sentId: 'e1', replyId: 'e2' }
  };
  const raw = fixture();
  raw.zpt[0].evidence = raw.secret[0].evidence = raw.draft[0].evidence = raw.memo[0].evidence = 'e2';
  raw.draft[0].contact = raw.draft[0].title = '김 비서';
  raw.memo[0].body = '아까 내 폰 봤나? 들켰을지도 모른다.';
  const res = validatePhoneOutput(raw, officeInput);
  assert.equal(res.draft.length, 1);
  assert.equal(res.draft[0].contact, '김 비서');
  assert.equal(res.memo.length, 0);
});

test('캐릭터 분위기에 맞는 wallpaper를 보존하고, ZPT의 2~3문장(200자+) AI 답변을 자르지 않고 통과한다', () => {
  const longAi = '상대방이 거리를 두면서도 시선을 피하지 않는 건 아직 감정이 정리되지 않았다는 신호일 수 있어요. 지금 당장 답을 재촉하기보다 상대가 말한 사실 하나만 짚어 반응을 보는 편이 훨씬 유리합니다. 급하게 다가서면 방어벽만 높아질 수 있으니 호흡을 한 번 늦춰 보세요. 차분하게 여지를 두는 쪽이 훨씬 효과적이고 대화의 주도권도 자연스럽게 가져올 수 있습니다. 상대가 먼저 말을 꺼낼 틈을 남겨두는 것도 좋은 방법이에요.';
  assert.ok(longAi.length > 200 && longAi.length < 360);
  const raw = { ...fixture(), wallpaper: 'crimson' };
  raw.zpt[0].turns = [
    { role: 'user', text: '왜 자꾸 쳐다보면서도 모른 척해?' },
    { role: 'ai', text: longAi },
    { role: 'user', text: '그럼 먼저 말 걸지 말고 기다려?' },
    { role: 'ai', text: '먼저 대화를 여는 것 자체는 나쁘지 않지만, 감정을 따지기보다 가벼운 사실 확인으로 시작해 보세요. 상대가 부담을 느끼지 않는 선에서 반응을 살피는 게 핵심이에요.' }
  ];
  const ok = validatePhoneOutput(raw, input);
  assert.equal(ok.wallpaper, 'crimson');
  assert.equal(ok.zpt[0].turns[1].text, longAi);

  const badWp = validatePhoneOutput({ ...fixture(), wallpaper: 'neon-invalid' }, input);
  assert.equal(badWp.wallpaper, 'obsidian');
});

test('ZPT는 owner/zpt를 user/ai로 정규화하고, 40자 미만 단답이나 유저 대사 복붙은 차단한다', () => {
  const rawOwner = fixture();
  rawOwner.zpt[0].turns = [
    { role: 'owner', text: '아프다고 거짓말하고 나왔는데 들키면 어쩌지?' },
    { role: 'zpt', text: '거짓말이 드러날까 봐 불안한 상태이신 것 같아요. 우선 급하게 변명을 덧붙이기보다 차분히 일정을 정리하고 상대와 대화할 준비를 하는 편이 안전해요.' },
    { role: 'owner', text: '일단 아무 일 없는 척 지나가는 게 낫겠지?' },
    { role: 'zpt', text: '당장 피하기만 하면 의심이 더 커질 수 있어요. 상대가 먼저 물어왔을 때 모순되지 않게 핵심 사실만 정리해 두시는 걸 권해드려요.' }
  ];
  const first = validatePhoneOutput(rawOwner, input);
  assert.equal(first.zpt.length, 1);
  assert.deepEqual(first.zpt[0].turns.map((t) => t.role), ['user', 'ai', 'user', 'ai']);
  const second = validatePhoneOutput(first, input);
  assert.equal(second.zpt.length, 1);

  // 실제 버그 재현: 18~21자 단답 말싸움 ZPT는 zpt만 비우고 다른 앱은 유지
  const stubRaw = fixture();
  stubRaw.zpt[0].turns = [
    { role: 'owner', text: '오늘 집에서 쉰다고 하지 않았나.' },
    { role: 'zpt', text: '일정이 갑자기 변경될 수도 있는 거죠.' },
    { role: 'owner', text: '모르는 사람과 아주 재밌게 걷던데.' },
    { role: 'zpt', text: '누구와 어디를 가든 제 자유예요.' }
  ];
  const stubRes = validatePhoneOutput(stubRaw, input);
  assert.equal(stubRes.zpt.length, 0);
  assert.equal(stubRes.memo.length, 1);

  // owner 턴이 본편 유저 발췌와 10자 이상 겹치면 차단
  const multiInput = {
    v: PHONE_VERSION, speaker: '백수연', recentTitles: [],
    sceneExcerpts: [
      { id: 'e1', role: 'user', speaker: '우진', text: '오늘 집에서 쉰다고 하지 않았나. 모르는 사람이랑 걷던데.' },
      { id: 'e2', role: 'bot', speaker: '백수연', text: '아 그쵸... 이번엔 어디로 갈까요??' }
    ]
  };
  const copyRaw = fixture();
  copyRaw.zpt[0].evidence = copyRaw.secret[0].evidence = copyRaw.draft[0].evidence = copyRaw.memo[0].evidence = 'e2';
  copyRaw.zpt[0].turns[0] = { role: 'owner', text: '오늘 집에서 쉰다고 하지 않았나.' };
  const copyRes = validatePhoneOutput(copyRaw, multiInput);
  assert.equal(copyRes.zpt.length, 0);
});

test('safeProbe는 사적 전용 3글자+ 단어 누출을 막고, 메모리카드 오차단과 장면 미러링 연쇄 삭제를 방지한다', () => {
  const shootInput = {
    v: PHONE_VERSION, speaker: '백수연', recentTitles: [],
    sceneExcerpts: [
      { id: 'e1', role: 'bot', speaker: '백수연', text: '미안해 자기야 나 오늘 컨디션이 안 좋아서 집에서 쉬어야 할 것 같아.' },
      { id: 'e2', role: 'bot', speaker: '차나혁', text: '저번에 찍은 것도 꽤나 잘 나왔어요. 반응 좋더라구요. 갈까요??' },
      { id: 'e3', role: 'user', speaker: '우진', text: '조용히 안 들키게 계속 따라간다.' }
    ]
  };
  const make = (memoProbe, zptProbe = '*뒤를 조용히 따라가며* "저번에 찍은 거, 반응 좋았다며. 이번엔 어디서 찍는데?"') => {
    const raw = fixture();
    for (const app of PHONE_APPS) raw[app][0].evidence = 'e1';
    raw.memo[0] = base('촬영 장비 체크리스트', '조명 세트 및 카메라 배터리 확인. 메모리카드 포맷 필수.', { evidence: 'e2', probeLine: memoProbe });
    raw.zpt[0].probeLine = zptProbe;
    raw.secret[0].probeLine = '*뒤를 조용히 따라가며* "오늘 컨디션 안 좋다더니, 집에서 쉬는 거 아니었어?"';
    raw.draft[0].probeLine = '*뒤를 조용히 따라가며* "저번에 찍은 거, 반응 좋았다며."';
    return validatePhoneOutput(raw, shootInput);
  };

  // 메모에만 있는 '카메라'/'배터리'/'메모리카드' 누출 차단
  assert.equal(make('*뒤를 따라가며* "카메라 배터리는 확인했어?"').memo[0].probeLine, '');
  assert.equal(make('*뒤를 따라가며* "메모리카드는 챙겼어?"').memo[0].probeLine, '');
  // 장면 단서만 쓴 화제 일치 떠보기는 4앱 모두 통과
  const good = make('*두 사람 뒤를 조용히 따라가며* "저번에 찍은 거, 반응 좋았다며. 이번엔 어디서 찍는데?"');
  assert.ok(good.memo[0].probeLine.includes('저번에 찍은 거'));
  assert.ok(good.zpt[0].probeLine.includes('저번에 찍은 거'));
  // '폰 봤어?' 같은 진짜 폰 메타어는 여전히 차단
  assert.equal(make('*휴대폰을 힐끗 보며* "폰 봤어?"').memo[0].probeLine, '');
  // ZPT에 본편 대사 조각이 섞여도 다른 앱의 자연스러운 떠보기를 연쇄 삭제하지 않는다
  const mirrorRaw = fixture();
  for (const app of PHONE_APPS) mirrorRaw[app][0].evidence = 'e1';
  mirrorRaw.zpt[0].turns[0] = { role: 'owner', text: '오늘 컨디션이 안 좋아서 집에서 쉬어야 할 것 같아라고 보냈는데 들킬까?' };
  mirrorRaw.memo[0].probeLine = '*뒤를 조용히 따라가며* "오늘 컨디션이 안 좋아서 집에서 쉬어야 한다며."';
  const mirrorRes = validatePhoneOutput(mirrorRaw, shootInput);
  assert.ok(mirrorRes.memo[0].probeLine.includes('컨디션이 안 좋아서'));
});

test('Worker는 죽은 2.0-flash를 호출하지 않고, 503 과부하 시 예비 모델로 정확히 1회만 폴백한다', async (t) => {
  const called = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    called.push(String(url));
    if (called.length === 1) return new Response('overload', { status: 503 });
    return new Response(JSON.stringify({
      modelVersion: GEMINI_FALLBACK_MODEL,
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(fixture()) }] } }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 200, totalTokenCount: 300 }
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  const res = await fromWorker(JSON.stringify(input));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(called.length, 2);
  assert.equal(called.some((u) => u.includes('2.0-flash')), false);
  assert.ok(called[1].endsWith(`${GEMINI_FALLBACK_MODEL}:generateContent`));
  assert.equal(body.usage.model, GEMINI_FALLBACK_MODEL);
});

test('Worker는 1차 모델 출력이 깨져도(BAD_OUTPUT) 예비 모델로 1회 폴백해 성공한다', async (t) => {
  const called = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    called.push(String(url));
    if (called.length === 1) {
      return new Response(JSON.stringify({
        modelVersion: GEMINI_MODEL,
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"broken":true}' }] } }]
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      modelVersion: GEMINI_FALLBACK_MODEL,
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(fixture()) }] } }],
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 200, totalTokenCount: 300 }
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  });
  const res = await fromWorker(JSON.stringify(input));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(called.length, 2);
  assert.ok(called[1].endsWith(`${GEMINI_FALLBACK_MODEL}:generateContent`));
  assert.equal(body.usage.model, GEMINI_FALLBACK_MODEL);
});

test('store excerpt는 대사 뒤 서술을 *지문* 형태로 감싸 화자 혼동을 줄인다', async () => {
  const mixed = row(1, 'bot', '차나혁', '그래요. 갈까요??', {
    dialogue: '그래요. 갈까요??',
    narration: '수연은 누군지도 모를 남자와 함께 걷고 있었다.'
  });
  const scene = reconcileScene(null, snapshot([mixed]));
  const sel = await selectScene('room', scene, '차나혁', []);
  assert.match(sel.input.sceneExcerpts.at(-1).text, /갈까요\?\? \*수연은 누군지도 모를/u);
});

test('일반 대화는 3턴(6인덱스) 이상 쌓여야 새 흔적 갱신이 열리고, 떠보기 답장 직후엔 즉시 열린다', async () => {
  const s0 = reconcileScene(null, snapshot([user, bot], { headIndex: 2 }));
  const sel0 = await selectScene('room', s0, owner, []);
  const state = applyNewPeek(createEmptyRoomState('room'), sel0, validatePhoneOutput(fixture(), input));

  const s2 = reconcileScene(s0, snapshot([
    user, bot,
    row(3, 'user', '유저', '비 계속 오네.'), row(4, 'bot', owner, '곧 그칠 거야.'),
    row(5, 'user', '유저', '우산 챙겼어?'), row(6, 'bot', owner, '하나밖에 없어.')
  ], { headIndex: 6 }));
  const sel2 = await selectScene('room', s2, owner, []);
  const view2 = roomView(state, emptyProbes(), sel2.fingerprint, owner, sel2.headIndex);
  assert.equal(view2.canRefresh, false);

  const s5 = reconcileScene(s2, snapshot([
    row(11, 'user', '유저', '이제 가자.'), row(12, 'bot', owner, '잠깐만.')
  ], { headIndex: 2 + REFRESH_MIN_TURNS * 2 }));
  const sel5 = await selectScene('room', s5, owner, []);
  const view5 = roomView(state, emptyProbes(), sel5.fingerprint, owner, sel5.headIndex);
  assert.equal(view5.canRefresh, true);

  const probesWithReply = {
    active: null,
    completed: [{ id: 'p1', entryId: state.history[0].entryIds[0], targetSpeaker: owner, completedAt: Date.now() + 10 }]
  };
  const viewProbe = roomView(state, probesWithReply, sel2.fingerprint, owner, sel2.headIndex);
  assert.equal(viewProbe.canRefresh, true);

  // 시연용(instant) 모드에서는 다음 메시지만 주고받아도 바로 새 흔적 갱신이 열린다
  const viewInstant = roomView(state, emptyProbes(), sel2.fingerprint, owner, sel2.headIndex, 'instant');
  assert.equal(viewInstant.canRefresh, true);
});

test('각 앱 항목의 급소(weakPoint)와 3갈래 상황 행동(actions)을 검증하고 누출된 행동만 걸러낸다', () => {
  const raw = fixture();
  raw.memo[0].weakPoint = '20분 뒤 스튜디오 일정 때문에 자리를 빨리 끝내고 싶어 함';
  raw.memo[0].actions = [
    { label: '안 들키게 안부', line: '*거리를 두고 서서 조용히 안부를 보낸다.* "팔찌 괜찮아?"' },
    { label: '폰 티 누출', line: '*힐끗 보며* "네 폰 메모장에서 봤는데 일정 급해?"' },
    { label: '정면으로 묻기', line: '*다가가 팔찌를 바라보며* "아까부터 왜 계속 소매를 만져?"' }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.equal(res.memo[0].weakPoint, '20분 뒤 스튜디오 일정 때문에 자리를 빨리 끝내고 싶어 함');
  assert.equal(res.memo[0].actions.length, 2);
  assert.deepEqual(res.memo[0].actions.map((a) => a.label), ['안부', '묻기']);
});

test('시점이 뒤집혀 캐릭터가 유저 이름을 부르는 행동 대사는 차단하고 유저 시점 대사만 남긴다', () => {
  const raw = fixture();
  const inp = {
    ...input,
    sceneExcerpts: [
      { id: 'e1', role: 'user', speaker: '서윤', text: '하람아, 팔찌가 풀렸어.' },
      { id: 'e2', role: 'bot', speaker: owner, text: '서윤 씨가 먼저 와 계실 줄은 몰랐어요. 빗소리가 크네요.' }
    ]
  };
  raw.memo[0].actions = [
    { label: '시점오류', line: '*고개를 숙이며* "서윤 씨가 그렇게 물어보시면 곤란해요."' },
    { label: '떠보기', line: '*가볍게 웃으며* "아까부터 소매만 자꾸 만지네. 무슨 일 있어?"' },
    { label: '장난', line: '*우산을 살짝 기울이며* "비 더 오기 전에 커피나 한잔 살까?"' }
  ];
  const res = validatePhoneOutput(raw, inp);
  assert.deepEqual(res.memo[0].actions.map((a) => a.label), ['떠보기', '장난']);
});

test('메시지+ 초고와 시크릿 요약에 3인칭 해설체(~하는 중이다)나 가게 직원 말투가 섞이면 차단한다', () => {
  const raw = fixture();
  raw.draft[0].body = '내일 임원 보고용 최종 수치 확인을 부탁하는 중이다.';
  raw.secret[0].body = '계약일 기준 데이터와 입금 기준 차이를 확인하는 중이다.';
  const res1 = validatePhoneOutput(raw, input);
  assert.equal(res1.draft.length, 0);
  assert.equal(res1.secret.length, 0);

  const raw2 = fixture();
  raw2.draft[0].body = '예약 시간 변동 없으시죠? 창가 자리로 준비해 두었습니다.';
  const res2 = validatePhoneOutput(raw2, input);
  assert.equal(res2.draft.length, 0);
});

test('공급자 전환 시 이전 공급자 키가 다른 공급자로 덮어씌워지지 않고 개별 삭제만 반영된다', async (t) => {
  const bag = {};
  globalThis.chrome = {
    storage: {
      local: {
        get: async (k) => (typeof k === 'string' ? { [k]: bag[k] } : { ...bag }),
        set: async (obj) => { Object.assign(bag, obj); }
      }
    }
  };
  t.after(() => { delete globalThis.chrome; });

  await saveSettings({ provider: 'gemini', apiKey: 'AIza-test-gemini-key', refreshMode: 'natural' });
  // 공급자를 OpenAI로 바꾸며 키를 입력하지 않아도 Gemini 키가 OpenAI 칸에 저장되지 않는다
  await saveSettings({ provider: 'openai', refreshMode: 'natural' });
  let cur = await loadSettings();
  assert.equal(cur.provider, 'openai');
  assert.equal(cur.keys.gemini, 'AIza-test-gemini-key');
  assert.equal(cur.keys.openai, '');
  assert.equal(cur.apiKey, '');

  await saveSettings({ provider: 'openai', apiKey: 'sk-test-openai-key' });
  await saveSettings({ keys: { gemini: '' } });
  cur = await loadSettings();
  assert.equal(cur.keys.gemini, '');
  assert.equal(cur.keys.openai, 'sk-test-openai-key');
});

test('frame-bridge는 초안 주입 시 입력창 값만 채우고 제타 채팅 DOM에 별도 배너나 HTML을 삽입하지 않는다', async () => {
  const src = await readFile(new URL('../src/frame-bridge.js', import.meta.url), 'utf8');
  assert.equal(/renderCueBar|zeta-peek-cue-host|innerHTML\s*=/.test(src), false);
  let inserted = 0;
  const ta = {
    value: '', disabled: false, readOnly: false, maxLength: -1, isConnected: true, scrollTop: 0,
    dispatchEvent() {}, focus() {}, setSelectionRange() {}
  };
  const composer = {
    parentElement: {
      insertBefore() { inserted += 1; },
      parentElement: null
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 300, height: 40 }; }
  };
  let onMsg = null;
  runInNewContext(src, {
    window: {
      HTMLTextAreaElement: { prototype: {} },
      addEventListener() {},
      getComputedStyle: () => ({ display: 'block', flexDirection: 'column' }),
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout() {}
    },
    getComputedStyle: () => ({ display: 'block', flexDirection: 'column' }),
    document: {
      documentElement: { addEventListener() {} },
      createElement: () => { inserted += 1; return {}; },
      getElementById: () => null,
      querySelector: (sel) => (sel.includes('composer-input-box') ? composer : null),
      querySelectorAll: (sel) => (sel.includes('textarea') ? [ta] : []),
      addEventListener() {}
    },
    location: { href: 'https://chat.zeta-ai.io/ko/plots/p1/chats/c1', pathname: '/ko/plots/p1/chats/c1' },
    MutationObserver: class { observe() {} disconnect() {} },
    Event: class { constructor(t) { this.type = t; } },
    performance: { now: () => 100 },
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout() {},
    chrome: {
      runtime: {
        sendMessage: () => Promise.resolve(),
        onMessage: { addListener: (fn) => { onMsg = fn; } }
      }
    }
  }, { filename: 'frame-bridge.js' });

  const state = await new Promise((resolve) => onMsg({ type: 'GET_FRAME_STATE' }, {}, resolve));
  const res = await new Promise((resolve) => onMsg({
    type: 'INJECT_DRAFT',
    documentEpoch: state.documentEpoch,
    observationEpoch: state.observationEpoch,
    frameUrl: 'https://chat.zeta-ai.io/ko/plots/p1/chats/c1',
    text: '"테스트 문장"',
  }, {}, resolve));
  assert.equal(res.ok, true, JSON.stringify(res));
  assert.equal(ta.value, '"테스트 문장"');
  assert.equal(inserted, 0, '제타 채팅창 DOM에 어떤 요소도 삽입하지 않아야 한다');

  // 사용자가 직접 입력창을 다른 문장으로 수정했다면(이전 후보와 우연히 같더라도) 확인 없이 덮어쓰지 않아야 한다
  ta.value = '"다른 문장"';
  const blocked = await new Promise((resolve) => onMsg({
    type: 'INJECT_DRAFT',
    documentEpoch: state.documentEpoch,
    observationEpoch: state.observationEpoch,
    frameUrl: 'https://chat.zeta-ai.io/ko/plots/p1/chats/c1',
    text: '"세 번째 문장"'
  }, {}, resolve));
  assert.equal(blocked.ok, false);
  assert.equal(blocked.conflict, true);
  assert.equal(ta.value, '"다른 문장"');
});

test('52자 제목이 recentTitles로 재전송되어도 validatePhoneInput을 통과한다', async () => {
  const long52 = '가'.repeat(52);
  const raw = fixture();
  raw.secret[0].title = long52;
  const parsed = validatePhoneOutput(raw, input);
  assert.equal(parsed.secret[0].title.length, 52);
  const scene = reconcileScene(null, snapshot([user, bot]));
  const sel = await selectScene('room', scene, owner, []);
  const state = applyNewPeek(createEmptyRoomState('room'), sel, parsed);
  const titles = recentTitles(state, owner);
  assert.ok(titles.includes(long52));
  const checked = validatePhoneInput({ ...input, recentTitles: titles });
  assert.ok(checked.recentTitles.includes(long52));
});

test('동시 force:true 요청은 1회 호출·1개 판본만 저장하고, 설정 조회는 키 원문 유출과 서브프레임 접근을 막는다', async (t) => {
  const storage = {};
  const real = { frameId: 7, parentFrameId: 0, documentId: 'doc-force', url: 'https://frame.pingpong.ai/v1/index.html#run=force', documentLifecycle: 'active' };
  const location = { url: 'https://zeta-ai.io/ko/rooms/room-force' };
  let modelCalls = 0;
  let releaseModel;
  const modelGate = new Promise((r) => { releaseModel = r; });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), DEFAULT_PROXY_URL);
    modelCalls += 1;
    await modelGate;
    return Response.json({ v: PHONE_VERSION, result: fixture() });
  };
  t.after(() => { globalThis.fetch = origFetch; });
  globalThis.chrome = {
    storage: {
      local: {
        get: async (k) => (typeof k === 'string' ? { [k]: storage[k] } : { ...storage }),
        set: async (v) => Object.assign(storage, v),
        setAccessLevel: async () => {}
      },
      session: {
        get: async (k) => (typeof k === 'string' ? { [k]: storage[`s:${k}`] } : {}),
        set: async (v) => { for (const [k, val] of Object.entries(v)) storage[`s:${k}`] = val; },
        remove: async (k) => { delete storage[`s:${k}`]; }
      },
      onChanged: { addListener() {} }
    },
    runtime: { onMessage: { addListener() {} }, onInstalled: { addListener() {} } },
    webNavigation: {
      getAllFrames: async () => [{ frameId: 0, url: location.url }, real],
      onHistoryStateUpdated: { addListener() {} }
    },
    tabs: {
      onUpdated: { addListener() {} },
      onRemoved: { addListener() {} },
      get: async () => ({ id: 77, url: location.url }),
      sendMessage: async (_tabId, msg) => {
        if (msg.type === 'GET_FRAME_STATE') {
          return snapshot([user, bot], { type: 'FRAME_SYNC', frameUrl: real.url, sequence: 1, eventSeq: 0 });
        }
        return { ok: true };
      }
    }
  };
  t.after(() => { delete globalThis.chrome; });

  const handle = (await import('../src/background.js?force-coalesce')).handleMessage;
  const panel = () => ({ frameId: 0, url: location.url, tab: { id: 77, url: location.url } });
  const subframe = () => ({ frameId: 7, url: real.url, tab: { id: 77, url: location.url } });

  // 서브프레임은 설정 조회·저장이 거부되어야 한다
  assert.equal((await handle({ type: 'GET_PANEL_SETTINGS' }, subframe())).ok, false);
  assert.equal((await handle({ type: 'SAVE_PANEL_SETTINGS', provider: 'openai' }, subframe())).ok, false);

  // 저장소에 개인 키가 있더라도 GET_PANEL_SETTINGS는 원문 키를 절대 내려주지 않는다
  await saveSettings({ provider: 'gemini', apiKey: 'AIza-secret-do-not-leak', refreshMode: 'natural' });
  const safeSettings = await handle({ type: 'GET_PANEL_SETTINGS' }, panel());
  assert.equal(safeSettings.ok, true);
  assert.equal(safeSettings.savedProviders.gemini, true);
  assert.equal(JSON.stringify(safeSettings).includes('AIza-secret-do-not-leak'), false);
  // 키가 없는 공급자(openai)로 전환 요청하면 거부되고 기존 공급자가 유지되어야 한다
  const noKeyRes = await handle({ type: 'SAVE_PANEL_SETTINGS', provider: 'openai', refreshMode: 'natural' }, panel());
  assert.equal(noKeyRes.ok, false);
  assert.equal(noKeyRes.needKey, true);
  assert.equal((await loadSettings()).provider, 'gemini');
  await saveSettings({ provider: 'proxy', refreshMode: 'natural' });

  // 동시 force:true 두 건이 들어와도 1회 호출·1개 판본만 저장된다
  const init = await handle({ type: 'PANEL_INIT' }, panel());
  const req = { type: 'REQUEST_PEEK', roomId: init.roomId, sessionSeq: init.sessionSeq, targetSpeaker: owner, force: true, providerConsent: 'proxy' };
  const stdReq = { ...req, force: false };
  const p1 = handle(stdReq, panel());
  const p2 = handle(req, panel());
  for (let i = 0; i < 80 && !modelCalls; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(modelCalls, 1);
  releaseModel();
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok && r2.ok, true);
  assert.equal(modelCalls, 1);
  assert.equal(r1.roomState.history.length, 1);
  assert.equal(r2.roomState.history.length, 1);
  assert.equal(r1.roomState.history[0].peekId, r2.roomState.history[0].peekId);
});

test('probeLine도 시점이 뒤집혀 캐릭터가 유저 이름을 부르면 차단된다', () => {
  const raw = fixture();
  const inp = {
    ...input,
    sceneExcerpts: [
      { id: 'e1', role: 'user', speaker: '서윤', text: '하람아, 팔찌가 풀렸어.' },
      { id: 'e2', role: 'bot', speaker: owner, text: '서윤 씨가 먼저 와 계실 줄은 몰랐어요.' }
    ]
  };
  raw.memo[0].probeLine = '서윤 씨, 그 얘긴 나중에 하시죠.';
  const res = validatePhoneOutput(raw, inp);
  assert.equal(res.memo[0].probeLine, '');
});

test('액션 버튼 라벨에 메모·초안·문자·검색어·폰 등 앱 메타 단어가 들어가면 차단한다', () => {
  const raw = fixture();
  raw.memo[0].actions = [
    { label: '메모 내용 짚기', line: '*가볍게 웃으며* "아까부터 소매만 만지네?"' },
    { label: '초안 들추기', line: '*가볍게 웃으며* "팔찌 괜찮아?"' },
    { label: '은근히 떠보기', line: '*가볍게 웃으며* "팔찌 아직도 차고 있네?"' }
  ];
  raw.draft[0].actions = [
    { label: '문자 확인하기', line: '*시선을 맞추며* "아까부터 소매만 만지네?"' },
    { label: '정곡 찌르기', line: '*눈을 맞추며* "팔찌 왜 계속 만져?"' }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.deepEqual(res.memo[0].actions.map((a) => a.label), ['떠보기']);
  assert.deepEqual(res.draft[0].actions.map((a) => a.label), ['정곡']);
});

test('Worker는 업스트림 공급자 오류 본문을 운영 로그에 남기지 않는다', async (t) => {
  const logged = [];
  t.mock.method(console, 'error', (...args) => { logged.push(args.join(' ')); });
  t.mock.method(globalThis, 'fetch', async () => new Response('SENSITIVE_USER_EXCERPT_LEAK_TEST', { status: 503 }));
  const env = { PROXY_ENABLED: 'true', GEMINI_API_KEY: 'test-key', PEEK_RATE_LIMIT: { limit: async () => ({ success: true }) } };
  const req = new Request('https://worker.example', { method: 'POST', body: JSON.stringify(input) });
  const res = await worker.fetch(req, env);
  assert.ok(res.status >= 500, `expected 5xx, got ${res.status}`);
  assert.ok(logged.length > 0);
  assert.equal(logged.join('\n').includes('SENSITIVE_USER_EXCERPT_LEAK_TEST'), false);
});

test('후속 요청 selectScene은 미표시 필드 prevMotto를 전송하지 않는다', async () => {
  const s0 = reconcileScene(null, snapshot([user, bot], { headIndex: 2 }));
  const sel0 = await selectScene('room', s0, owner, []);
  const state = applyNewPeek(createEmptyRoomState('room'), sel0, validatePhoneOutput(fixture(), input));
  const sel1 = await selectScene('room', s0, owner, [], [], '', { prevMotto: '쓰지 않는 문구', prevStance: '경계', knownContacts: ['김 비서'], entries: state.entries });
  assert.equal(Object.hasOwn(sel1.input, 'prevMotto'), false);
  assert.equal(sel1.input.prevStance, '경계');
  assert.deepEqual(sel1.input.knownContacts, ['김 비서']);
});

test('frame-bridge 플러그인 타일은 열린 모달 다이얼로그 밖의 동명 버튼에는 붙지 않는다', async () => {
  const src = await readFile(new URL('../src/frame-bridge.js', import.meta.url), 'utf8');
  let cloned = 0;
  const outsideBtn = {
    textContent: '휴대폰 몰래 보기',
    parentElement: { querySelector: () => null, insertBefore() { cloned += 1; } },
    cloneNode() { cloned += 1; return {}; }
  };
  runInNewContext(src, {
    window: { HTMLTextAreaElement: { prototype: {} }, addEventListener() {}, setTimeout: () => 1, clearTimeout() {} },
    document: {
      documentElement: { addEventListener() {} },
      querySelector: () => null,
      querySelectorAll: (sel) => (sel.includes('dialog') ? [] : [outsideBtn]),
      addEventListener() {}
    },
    location: { href: 'https://frame.pingpong.ai/v1', pathname: '/v1' },
    MutationObserver: class { observe() {} disconnect() {} },
    performance: { now: () => 100 },
    setTimeout: () => 1,
    clearTimeout() {},
    chrome: { runtime: { sendMessage: () => Promise.resolve(), onMessage: { addListener() {} } } }
  }, { filename: 'frame-bridge.js' });
  assert.equal(cloned, 0, '모달 다이얼로그가 열리지 않았을 때는 어떤 버튼도 복제하지 않아야 한다');
});

test('ZPT 부속 항목이 대표 항목과 제목이 비슷하면 중복을 걸러내고, 일반 방문 기록에는 시크릿 검색어가 섞이지 않는다', () => {
  const raw = fixture();
  raw.zpt = [
    raw.zpt[0],
    { ...raw.zpt[0], title: `${raw.zpt[0].title} 고민`, body: '다른 질문 본문입니다.' }
  ];
  raw.normalHistory = [
    { title: raw.secret[0].title, domain: 'zearch.io', when: '방금' },
    { title: '강남역 조용한 카페 추천', domain: 'map.zearch.io', when: '어제' },
    { title: '비 오는 날 드라이브 코스', domain: 'zearch.io', when: '2일 전' }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.equal(res.zpt.length, 1, '제목이 비슷한 ZPT 중복 세션은 제거된다');
  assert.deepEqual(
    res.normalHistory.map((h) => h.title),
    ['강남역 조용한 카페 추천', '비 오는 날 드라이브 코스'],
    '시크릿 검색어는 일반 방문 기록에서 제외되고 일반 검색어만 남는다'
  );
});

test('긴 구절이나 억지 단답 액션 라벨은 보조설명 없는 한 단어 행동명사로 압축되고 중복을 피한다', () => {
  const raw = fixture();
  raw.memo[0].actions = [
    { label: '은근히 떠보기', line: '*가볍게 웃으며* "아까부터 소매만 자꾸 만지네. 무슨 일 있어?"' },
    { label: '정곡 찔러보기', line: '*고개를 갸웃하며* "그렇게 싫어하면서 왜 자꾸 내 쪽을 봐?"' },
    { label: '빈틈 압박하기', line: '*한 걸음 다가서며* "비 더 오기 전에 그냥 바로 대답해 봐."' }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.deepEqual(res.memo[0].actions.map((a) => a.label), ['떠보기', '정곡', '압박']);
});

test('적어둔·써둔·잠가둔 같은 메모 기록 암시 대사는 차단되고, 후속 갱신(recentTitles 있음)은 ZPT를 1개만 요청·유지한다', () => {
  const raw = fixture();
  raw.memo[0].actions = [
    { label: '추궁', line: '*눈을 맞추며* "설마 내 얘기 적어둔 건 아니지?"' },
    { label: '압박', line: '*시선을 고정하며* "아까부터 뭘 그렇게 써둔 거야?"' },
    { label: '떠보기', line: '*가볍게 웃으며* "아까부터 소매만 자꾸 만지네. 무슨 일 있어?"' }
  ];
  const res1 = validatePhoneOutput(raw, input);
  assert.deepEqual(res1.memo[0].actions.map((a) => a.label), ['떠보기'], '적어둔/써둔 누설 대사는 차단된다');

  const followInput = { ...input, recentTitles: ['이전 고민'] };
  const gReq = geminiRequest(followInput);
  const oReq = openaiRequest(followInput);
  assert.equal(gReq.generationConfig.responseSchema.properties.zpt.maxItems, 1, '후속 Gemini 요청은 ZPT 1개만 요구한다');
  assert.equal(oReq.response_format.json_schema.schema.properties.zpt.maxItems, 1, '후속 OpenAI 요청은 ZPT 1개만 요구한다');
  const rawFollow = fixture();
  rawFollow.zpt.push({ ...rawFollow.zpt[0], title: '또 다른 고민', body: '다른 질문 본문입니다.' });
  const resFollow = validatePhoneOutput(rawFollow, followInput);
  assert.equal(resFollow.zpt.length, 1, '후속 갱신 결과는 ZPT 1개만 유지한다');
});

test('ZPT 6턴(3왕복) 대화를 허용하고, 시크릿 3번째 탭에 closedTab을 부여하며, 메모 2개 모두 잠기면 1개를 자동 해제한다', () => {
  const raw = fixture();
  raw.zpt[0].turns = [
    ...raw.zpt[0].turns,
    { role: 'owner', text: '아니 그런 뜻 아닌데 됐어 그만 말해' },
    { role: 'zpt', text: '괜히 예민하게 받아들여지셨다면 잠시 숨을 고르시는 것도 방법이에요. 굳이 억지로 감정을 누르기보다 편한 시점에 다시 정리해 보세요.' }
  ];
  raw.secret = [
    raw.secret[0],
    { ...raw.secret[0], title: '지하철 막차 시간표', body: '막차 시간은 노선마다 다릅니다.', postTitle: '서울 막차 정리' },
    { ...raw.secret[0], title: '위치공유 알림 끄는 법', body: '실시간 공유 알림은 기본 활성화되어 있습니다.', postTitle: '위치공유 설정 가이드' }
  ];
  raw.memo = [
    { ...raw.memo[0], locked: true },
    { ...raw.memo[0], title: '절대 들키면 안 되는 계획', body: '~~저녁 약속 취소~~\n18:30 도서실 창가 대기', locked: true }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.equal(res.zpt[0].turns.length, 6, '6턴(3왕복) ZPT 대화가 통과한다');
  assert.equal(res.secret.length, 3);
  assert.equal(res.secret[0].closedTab, false);
  assert.equal(res.secret[2].closedTab, true, '3번째 시크릿 탭은 방금 닫은 탭으로 표시된다');
  assert.equal(res.memo[0].locked, false, '메모 2개가 모두 잠기면 최소 1개는 일반 메모로 열린다');
  assert.equal(res.memo[1].locked, true, '비밀 메모 1개는 잠금 상태를 유지한다');
});

test('메시지+ 액션 대사가 제3자(contact)에게 말을 걸거나 본편에 없는 제3자 이름을 누출하면 차단한다', () => {
  const raw = fixture();
  raw.draft[0].contact = '민준 선배';
  raw.draft[0].exchange = [
    { from: 'other', text: '오늘 방과후에 도서실 앞 대기해 둘게' },
    { from: 'me', text: '아니 오지 마' }
  ];
  raw.draft[0].actions = [
    { label: '은근히 떠보기', line: '*고개를 갸웃하며* "민준 선배, 오늘 방과후에 왜 오지 말라고 했어?"' },
    { label: '정곡 찔러보기', line: '*시선을 맞추며* "오늘 방과후에 도서실 앞 대기해 둘게 라고 했는데 왜 그래?"' },
    { label: '가볍게 확인하기', line: '*우산을 접으며* "오늘 방과후에 따로 약속 있는 거 아니었어?"' }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.deepEqual(res.draft[0].actions.map((a) => a.label), ['확인']);
});

test('Worker 1차 검증 결과를 클라이언트 2차 검증에 그대로 통과시켜도 시크릿·닫힌 탭·일반 기록·잠긴 메모·6턴 ZPT가 모두 보존된다', () => {
  const raw = fixture();
  raw.zpt[0].turns = [
    ...raw.zpt[0].turns,
    { role: 'owner', text: '아니 그런 뜻 아닌데 됐어' },
    { role: 'zpt', text: '알겠어요. 마음이 정리되면 언제든 편하게 다시 말씀해 주세요.' }
  ];
  raw.secret = [
    raw.secret[0],
    { ...raw.secret[0], title: '지하철 막차 시간표', body: '막차 시간은 노선마다 다릅니다.', postTitle: '서울 막차 정리' },
    { ...raw.secret[0], title: '위치공유 알림 끄는 법', body: '실시간 공유 알림은 기본 활성화되어 있습니다.', postTitle: '위치공유 설정 가이드' }
  ];
  raw.normalHistory = [
    { title: '성수동 조용한 카페', domain: 'map.zearch.io', when: '어제' },
    { title: '주말 비 예보', domain: 'weather.zearch.io', when: '2일 전' }
  ];
  raw.memo = [
    { ...raw.memo[0], locked: false },
    { ...raw.memo[0], title: '비밀 메모', body: '~~예전 계획~~\n새 계획', locked: true }
  ];
  const workerRes = validatePhoneOutput(raw, input);
  const clientRes = validatePhoneOutput(workerRes, input);
  assert.equal(clientRes.secret.length, 3, '프록시 2차 검증 후에도 시크릿 탭 3개가 모두 유지된다');
  assert.equal(clientRes.secret[2].closedTab, true, '3번째 닫힌 시크릿 탭 표시가 유지된다');
  assert.equal(clientRes.zpt[0].turns.length, 6, '6턴 ZPT 대화가 유지된다');
  assert.equal(clientRes.normalHistory.length, 2, '별개 일반 방문 기록이 유지된다');
  assert.equal(clientRes.memo[1].locked, true, '잠긴 메모 상태가 유지된다');
});

test('짧은 제3자 답장 복붙(제가 모실게요), 조사 결합 폰·문자 메타어(문자라도·폰이라니), 탈락한 시크릿 검색어의 일반 기록 혼입을 모두 차단한다', () => {
  const raw = fixture();
  raw.draft[0].exchange = [
    { from: 'other', text: '제가 모실게요' },
    { from: 'me', text: '아니 됐어' }
  ];
  raw.draft[0].probeLine = '*웃으며* "제가 모실게요."';
  raw.draft[0].actions = [
    { label: '은근히 떠보기', line: '*고개를 갸웃하며* "제가 모실게요."' },
    { label: '정곡 찔러보기', line: '*눈을 맞추며* "문자라도 하지 그랬어?"' },
    { label: '빈틈 압박하기', line: '*픽 웃으며* "폰이라니, 그게 무슨 소리야?"' }
  ];
  raw.secret = [
    raw.secret[0],
    { ...raw.secret[0], title: '탈락한 비밀 검색어', body: '확인하는 중이다.' }
  ];
  raw.normalHistory = [
    { title: '탈락한 비밀 검색어', domain: 'zearch.io', when: '방금' },
    { title: '학교 도서관 운영시간', domain: 'school.zearch.io', when: '어제' }
  ];
  const res = validatePhoneOutput(raw, input);
  assert.equal(res.draft[0].actions.length, 0, '짧은 제3자 복붙과 문자라도·폰이라니는 전부 차단된다');
  assert.equal(res.draft[0].probeLine, '', 'probeLine도 짧은 제3자 복붙을 차단한다');
  assert.deepEqual(res.normalHistory.map((h) => h.title), ['학교 도서관 운영시간'], '탈락한 시크릿 검색어도 일반 방문 기록에 섞이지 않는다');
});

test('별표로 감싼 깨진 대사, 지문 속 미등장 연락처 누출, 초안 수신자 3인칭(contact한테)을 차단하되 정상 3선택지는 보존한다', () => {
  const raw = fixture();
  raw.draft[0].contact = '민재';
  raw.draft[0].title = '민재';
  raw.draft[0].body = '민재한테 그날 현장 일 물어보지 마.';
  const resSelf = validatePhoneOutput(raw, input);
  assert.equal(resSelf.draft.length, 0, '수신자 본인을 3인칭(민재한테)으로 부르는 초안은 차단된다');

  const raw2 = fixture();
  raw2.draft[0].contact = '민재';
  raw2.draft[0].title = '민재';
  raw2.draft[0].body = '그날 일은 일단 조용히 넘겨 둬.';
  raw2.draft[0].actions = [
    { label: '정곡', line: '*민재 오빠가 아무 일도 없었다던데요?* 하는 순간 표정을 본다.' },
    { label: '추궁', line: '*민재 얘기가 떠올라 시선을 돌리며* "아까 왜 말 돌렸어?"' },
    { label: '떠보기', line: '*자연스럽게 고개를 들며* "오늘따라 유독 말이 없네."' }
  ];
  const res2 = validatePhoneOutput(raw2, input);
  assert.deepEqual(res2.draft[0].actions.map((a) => a.label), ['떠보기'], '깨진 별표 대사와 지문 속 미등장 연락처는 차단하고 정상 지문 대사는 보존한다');

  const raw3 = fixture();
  raw3.memo[0].actions = [
    { label: '떠보기', line: '*자연스럽게 고개를 들며* "아까부터 소매만 자꾸 만지네."' },
    { label: '추궁', line: '*눈을 맞추며* "오늘 비 꽤 오는데 여기서 뭐 기다렸어?"' },
    { label: '압박', line: '*한 걸음 다가서며* "괜히 딴청 피우지 말고 바로 말해 봐."' }
  ];
  const res3 = validatePhoneOutput(raw3, input);
  assert.equal(res3.memo[0].actions.length, 3, '정상 3단계 선택지는 오탐 없이 전부 살아남는다');
});

test('Worker는 1차 응답이 부분 유실(ZPT 공백)이면 예비 모델로 1회 보강하고, 보강 실패 시 안전한 부분 결과를 그대로 반환한다', async (t) => {
  const partial = fixture();
  partial.zpt = [];
  partial.secret = [];
  const rich = fixture();
  const makeGeminiResp = (obj) => new Response(JSON.stringify({
    candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(obj) }] } }],
    usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 200, totalTokenCount: 300 }
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    return makeGeminiResp(calls === 1 ? partial : rich);
  });
  const env = { PROXY_ENABLED: 'true', GEMINI_API_KEY: 'test-key', PEEK_RATE_LIMIT: { limit: async () => ({ success: true }) } };
  const res = await worker.fetch(new Request('https://worker.example', { method: 'POST', body: JSON.stringify(input) }), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(calls, 2, '부분 유실 시 예비 모델로 1회 보강 호출한다');
  assert.ok(body.result.zpt.length >= 1 && body.result.secret.length >= 1, '더 풍부한 보강 결과를 채택한다');

  calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    calls += 1;
    if (calls === 1) return makeGeminiResp(partial);
    return new Response('upstream fail', { status: 503 });
  });
  const res2 = await worker.fetch(new Request('https://worker.example', { method: 'POST', body: JSON.stringify(input) }), env);
  assert.equal(res2.status, 200, '보강이 실패해도 안전한 부분 결과를 오류 없이 반환한다');
  const body2 = await res2.json();
  assert.ok(body2.result.memo.length >= 1, '기존 부분 결과가 보존된다');
});

