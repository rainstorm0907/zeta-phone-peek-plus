import {
  GEMINI_FALLBACK_MODEL, GEMINI_MODEL, PHONE_APPS, PHONE_VERSION, PhoneError, geminiRequest, readGemini, validatePhoneInput, validatePhoneOutput
} from '../src/phone-contract.js';

export const MAX_BODY_BYTES = 12 * 1024;
const WORKER_TIMEOUT_MS = 28_000;
const PRIMARY_TIMEOUT_MS = 16_000;
const MIN_FALLBACK_MS = 6_000;
const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};
const statusByCode = {
  METHOD: 405, PAUSED: 503, CONFIG: 503, RATE_LIMIT: 429, QUOTA: 429,
  TOO_LARGE: 413, BAD_INPUT: 400, CONTRACT_VERSION: 409, SAFETY: 422,
  MAX_TOKENS: 502, BAD_OUTPUT: 502, UPSTREAM: 502, TIMEOUT: 504
};

function json(data, status = 200) {
  return Response.json({ v: PHONE_VERSION, ...data }, { status, headers });
}

async function readBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new PhoneError('BAD_INPUT');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const chunks = [];
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) throw new PhoneError('TOO_LARGE');
      chunks.push(decoder.decode(value, { stream: true }));
    }
    return JSON.parse(chunks.join('') + decoder.decode());
  } catch (error) {
    void reader.cancel().catch(() => {});
    if (error instanceof PhoneError) throw error;
    throw new PhoneError('BAD_INPUT');
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    try {
      if (request.method !== 'POST') throw new PhoneError('METHOD');
      if (env.PROXY_ENABLED !== 'true') throw new PhoneError('PAUSED');
      if (!env.GEMINI_API_KEY || !env.PEEK_RATE_LIMIT?.limit) throw new PhoneError('CONFIG');
      const key = request.headers.get('CF-Connecting-IP') || 'unknown';
      const { success } = await env.PEEK_RATE_LIMIT.limit({ key });
      if (!success) throw new PhoneError('RATE_LIMIT');
      const input = validatePhoneInput(await readBody(request));
      const controller = new AbortController();
      const startedAt = Date.now();
      const timer = setTimeout(() => controller.abort(), WORKER_TIMEOUT_MS);
      try {
        const reqBody = geminiRequest(input);
        const runModel = async (model, is25, budgetMs) => {
          const sub = new AbortController();
          const onOuterAbort = () => sub.abort();
          controller.signal.addEventListener('abort', onOuterAbort, { once: true });
          const subTimer = setTimeout(() => sub.abort(), budgetMs);
          const payload = is25
            ? { ...reqBody, generationConfig: { ...reqBody.generationConfig, thinkingConfig: { thinkingBudget: 0 } } }
            : reqBody;
          try {
            const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
              body: JSON.stringify(payload),
              signal: sub.signal
            });
            if (!upstream.ok) {
              await upstream.text().catch(() => '');
              console.error('gemini_upstream_error', model, upstream.status);
              throw new PhoneError(upstream.status === 429 ? 'QUOTA' : 'UPSTREAM');
            }
            const { raw, usage } = readGemini(await upstream.json());
            return { result: validatePhoneOutput(raw, input, { usage }), usage };
          } catch (error) {
            if (controller.signal.aborted) throw new PhoneError('TIMEOUT');
            if (sub.signal.aborted) throw new PhoneError('TIMEOUT');
            if (error instanceof PhoneError) throw error;
            console.error('gemini_fetch_error', model);
            throw new PhoneError('UPSTREAM');
          } finally {
            clearTimeout(subTimer);
            controller.signal.removeEventListener('abort', onOuterAbort);
          }
        };
function scoreOutcome(outcome) {
  const res = outcome?.result;
  if (!res) return { apps: 0, zpt: 0, usable: 0 };
  let apps = 0;
  let usable = 0;
  for (const app of PHONE_APPS) {
    const list = Array.isArray(res[app]) ? res[app] : [];
    if (list.length > 0) apps += 1;
    for (const it of list) {
      if ((it.actions && it.actions.length > 0) || it.probeLine) usable += 1;
    }
  }
  return { apps, zpt: Array.isArray(res.zpt) ? res.zpt.length : 0, usable };
}

function isRichOutcome(outcome) {
  const s = scoreOutcome(outcome);
  return s.zpt >= 1 && s.apps >= 3 && s.usable >= 1;
}

function pickBetterOutcome(a, b) {
  const sa = scoreOutcome(a);
  const sb = scoreOutcome(b);
  if (sb.apps !== sa.apps) return sb.apps > sa.apps ? b : a;
  if (sb.zpt !== sa.zpt) return sb.zpt > sa.zpt ? b : a;
  return sb.usable > sa.usable ? b : a;
}

        const fallbackable = new Set(['UPSTREAM', 'QUOTA', 'TIMEOUT', 'BAD_OUTPUT', 'MAX_TOKENS']);
        let outcome;
        try {
          outcome = await runModel(GEMINI_MODEL, false, PRIMARY_TIMEOUT_MS);
        } catch (primaryErr) {
          const left = WORKER_TIMEOUT_MS - (Date.now() - startedAt);
          const code = primaryErr instanceof PhoneError ? primaryErr.code : 'UPSTREAM';
          if (!fallbackable.has(code) || left < MIN_FALLBACK_MS) throw primaryErr;
          try {
            outcome = await runModel(GEMINI_FALLBACK_MODEL, GEMINI_FALLBACK_MODEL.startsWith('gemini-2.5-'), Math.min(left, 14_000));
          } catch (fbErr) {
            const left2 = WORKER_TIMEOUT_MS - (Date.now() - startedAt);
            const fbCode = fbErr instanceof PhoneError ? fbErr.code : 'UPSTREAM';
            if (!fallbackable.has(fbCode) || left2 < 10_000) throw fbErr;
            await new Promise((r) => setTimeout(r, 700));
            outcome = await runModel(GEMINI_MODEL, false, WORKER_TIMEOUT_MS - (Date.now() - startedAt));
          }
        }
        // 1차 응답이 부분 통과(예: ZPT 유실 또는 2개 이하 앱만 생존)이면 안전한 부분 결과를 보관한 채 남은 예산으로 예비 모델을 1회만 보강 시도한다.
        if (outcome && !isRichOutcome(outcome)) {
          const left = WORKER_TIMEOUT_MS - (Date.now() - startedAt);
          if (left >= MIN_FALLBACK_MS) {
            try {
              const backup = await runModel(GEMINI_FALLBACK_MODEL, GEMINI_FALLBACK_MODEL.startsWith('gemini-2.5-'), Math.min(left, 14_000));
              outcome = pickBetterOutcome(outcome, backup);
            } catch {
              // 보강 시도가 실패해도 안전한 기존 부분 결과를 그대로 반환한다.
            }
          }
        }
        return json(outcome);
      } catch (error) {
        if (controller.signal.aborted) throw new PhoneError('TIMEOUT');
        throw error;
      } finally {
        clearTimeout(timer);
      }
    } catch (error) {
      const code = error instanceof PhoneError ? error.code : 'UPSTREAM';
      return json({ code, ...(error.usage && { usage: error.usage }) }, statusByCode[code] || 502);
    }
  }
};
