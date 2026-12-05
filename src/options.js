import { loadSettings, saveSettings } from './store.js';

const providerEl = document.getElementById('provider');
const proxyGroup = document.getElementById('proxyGroup');
const keyGroup = document.getElementById('keyGroup');
const apiKeyEl = document.getElementById('apiKey');
const keyHintEl = document.getElementById('keyHint');
const clearKeyBtn = document.getElementById('clearKeyBtn');
const refreshModeEl = document.getElementById('refreshMode');
const refreshHintEl = document.getElementById('refreshHint');
const saveBtn = document.getElementById('saveBtn');
const statusEl = document.getElementById('status');
saveBtn.disabled = true;
let savedKeys = { gemini: false, openai: false };

function toggleFields(resetKeyInput = false) {
  const p = providerEl.value;
  if (resetKeyInput) apiKeyEl.value = '';
  proxyGroup.style.display = p === 'proxy' ? 'block' : 'none';
  keyGroup.style.display = p === 'proxy' ? 'none' : 'block';
  if (p !== 'proxy') {
    const hasSaved = Boolean(savedKeys[p]);
    apiKeyEl.placeholder = hasSaved ? '저장된 키 있음 (바꾸려면 새 키 입력)' : '개인 키를 입력하세요';
    clearKeyBtn.style.display = hasSaved ? 'block' : 'none';
    keyHintEl.textContent = hasSaved
      ? '이 연결 방식에 저장된 키가 있어요. 비워 두고 저장하면 기존 키를 유지합니다.'
      : (p === 'gemini' ? 'Gemini 무료 키는 Google AI Studio에서 바로 발급받을 수 있습니다.' : 'OpenAI 개인 키는 이 확장 저장소에만 보관됩니다.');
  }
  refreshHintEl.textContent = refreshModeEl.value === 'instant'
    ? '다음 메시지만 주고받아도 바로 핸드폰 기록이 업데이트됩니다.'
    : '대화가 3회 이상 오간 뒤 새 기록이 열립니다. (떠보기 답장 직후엔 바로 열립니다.)';
}

async function init() {
  try {
    await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  } catch {
    saveBtn.disabled = true;
    statusEl.textContent = '안전한 확장 저장소를 열지 못했습니다.';
    return;
  }
  const s = await loadSettings();
  savedKeys = { gemini: Boolean(s.keys?.gemini), openai: Boolean(s.keys?.openai) };
  providerEl.value = s.provider || 'proxy';
  apiKeyEl.value = '';
  refreshModeEl.value = s.refreshMode || 'natural';
  toggleFields();
  saveBtn.disabled = false;
}

providerEl.addEventListener('change', () => toggleFields(true));
refreshModeEl.addEventListener('change', () => toggleFields(false));

clearKeyBtn.addEventListener('click', async () => {
  const p = providerEl.value;
  if (p !== 'gemini' && p !== 'openai') return;
  await saveSettings({ keys: { [p]: '' } });
  const s = await loadSettings();
  savedKeys = { gemini: Boolean(s.keys?.gemini), openai: Boolean(s.keys?.openai) };
  apiKeyEl.value = '';
  toggleFields(false);
  statusEl.textContent = '저장된 키를 삭제했습니다.';
});

saveBtn.addEventListener('click', async () => {
  const p = providerEl.value;
  const typedKey = apiKeyEl.value.trim();
  if (p !== 'proxy' && !typedKey && !savedKeys[p]) {
    statusEl.textContent = '먼저 개인 키를 입력해 주세요.';
    apiKeyEl.focus();
    return;
  }
  const payload = { provider: p, refreshMode: refreshModeEl.value };
  if (p !== 'proxy' && typedKey) payload.apiKey = typedKey;
  await saveSettings(payload);
  const s = await loadSettings();
  savedKeys = { gemini: Boolean(s.keys?.gemini), openai: Boolean(s.keys?.openai) };
  apiKeyEl.value = '';
  toggleFields(false);
  statusEl.textContent = '저장되었습니다. 제타 대화방에서 바로 사용할 수 있어요.';
});

init();
