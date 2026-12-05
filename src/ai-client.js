import {
  GEMINI_MODEL, PHONE_VERSION, PhoneError, geminiRequest, openaiRequest,
  readGemini, readOpenAI, validatePhoneInput, validatePhoneOutput
} from './phone-contract.js';

export const DEFAULT_PROXY_URL = 'https://zeta-desk-peek-proxy.rainstorm03.workers.dev';
export const REQUEST_TIMEOUT_MS = 32_000;
export const PROVIDERS = Object.freeze(['proxy', 'gemini', 'openai']);

const historicalTitle = /봉인|마탑|왕국|제국|황제|황태자|공작|영애|기사단|신전|던전|무림|강호|마왕|성녀|빙의|회귀|궁중|세자|마법|판타지|사극|무협/iu;
const historicalBody = /마법|마력|검기|영지|마차|서신|폐하|소첩|고대\s*(?:어|문자)|엘프|용사|백작|후작|남작|황제|마탑|왕국|신전|던전|무림|강호|마왕|성녀|궁중|기사단|중세/iu;

export function detectContextEra(plotTitle, messages = []) {
  const body = messages.slice(-9).map((m) => `${m.text || ''} ${m.narration || ''}`).join(' ');
  return historicalTitle.test(plotTitle || '') || historicalBody.test(body) ? 'non_modern' : 'modern';
}

const errors = {
  CONTRACT_VERSION: '체험 서버를 업데이트하는 중이에요. 연결 설정에서 개인 키로 바로 이어갈 수 있어요.',
  BAD_INPUT: '대화를 읽어온 형식이 맞지 않습니다. 대화방을 새로고침해 주세요.',
  BAD_OUTPUT: '이 장면에 맞는 기록을 만들지 못했습니다. 다시 시도해 주세요.',
  SAFETY: '이 장면은 안전 기준에 맞는 기록을 만들 수 없었습니다.',
  MAX_TOKENS: '기록이 길어 끝까지 받지 못했습니다. 다시 시도해 주세요.',
  PAUSED: '무료 체험을 잠시 쉬고 있어요. 연결 설정에서 개인 키로 바로 이어갈 수 있어요.',
  RATE_LIMIT: '무료 체험 요청이 너무 많습니다. 잠시 후 다시 눌러 주세요.',
  QUOTA: '잠시 요청이 몰렸어요. 조금 뒤에 다시 시도해 주세요.',
  TIMEOUT: '응답 시간이 초과되었습니다. 다시 시도해 주세요.',
  TOO_LARGE: '보낼 대화의 길이가 한도를 넘었습니다.',
  CONFIG: '체험 서버가 아직 준비되지 않았습니다.',
  MISSING_KEY: '연결 설정에서 개인 키를 입력해 주세요.',
  INVALID_KEY: '연결 설정의 개인 키를 한 번 더 확인해 주세요.',
  UPSTREAM: '잠시 연결이 원활하지 않아요. 조금 뒤에 다시 시도해 주세요.'
};
export function describePhoneError(error) {
  return errors[error?.code] || errors.UPSTREAM;
}

async function post(url, body, signal, headers = {}) {
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal });
}

function checkDirect(response) {
  if (response.ok) return;
  const code = response.status === 429 ? 'QUOTA' : [401, 403].includes(response.status) ? 'INVALID_KEY' : 'UPSTREAM';
  throw new PhoneError(code);
}

async function proxy(input, signal) {
  const response = await post(DEFAULT_PROXY_URL, input, signal);
  const data = await response.json().catch(() => null);
  if (data?.v !== PHONE_VERSION) {
    if (response.status === 429) throw new PhoneError('RATE_LIMIT');
    if (response.status >= 500) throw new PhoneError('UPSTREAM');
    throw new PhoneError('CONTRACT_VERSION');
  }
  if (!response.ok) throw new PhoneError(Object.hasOwn(errors, data.code) ? data.code : 'UPSTREAM', data.usage);
  return { raw: data.result, usage: data.usage };
}

export async function requestPeek({ provider, apiKey }, input, policy = {}) {
  validatePhoneInput(input);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    let parsed;
    if (provider === 'gemini') {
      if (!apiKey) throw new PhoneError('MISSING_KEY');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;
      const response = await post(url, geminiRequest(input, policy), controller.signal, { 'x-goog-api-key': apiKey });
      checkDirect(response);
      parsed = readGemini(await response.json());
    } else if (provider === 'openai') {
      if (!apiKey) throw new PhoneError('MISSING_KEY');
      const response = await post('https://api.openai.com/v1/chat/completions', openaiRequest(input, policy), controller.signal, {
        Authorization: `Bearer ${apiKey}`
      });
      checkDirect(response);
      parsed = readOpenAI(await response.json());
    } else {
      parsed = await proxy(input, controller.signal);
    }
    return { result: validatePhoneOutput(parsed.raw, input, { ...policy, usage: parsed.usage }), usage: parsed.usage };
  } catch (error) {
    if (controller.signal.aborted) throw new PhoneError('TIMEOUT');
    if (error instanceof PhoneError) throw error;
    throw new PhoneError('UPSTREAM');
  } finally {
    clearTimeout(timer);
  }
}
