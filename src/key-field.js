import { loadSettings, saveSettings } from './store.js';

const params = new URLSearchParams(location.search);
const provider = params.get('p') === 'openai' ? 'openai' : 'gemini';
const form = document.getElementById('f');
const input = document.getElementById('k');
const btn = document.getElementById('b');
let ready = false;
btn.disabled = true;

async function init() {
  try {
    await chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  } catch {
    btn.disabled = true;
    input.placeholder = '저장소 접근 불가';
    return;
  }
  const s = await loadSettings();
  if (s.keys?.[provider]) {
    input.placeholder = '새 키로 바꾸려면 붙여넣기';
  }
  ready = true;
  btn.disabled = false;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!ready) return;
  const val = input.value.trim();
  if (!val) {
    input.focus();
    return;
  }
  btn.disabled = true;
  try {
    await saveSettings({ provider, apiKey: val });
    input.value = '';
    input.placeholder = '새 키로 바꾸려면 붙여넣기';
    btn.classList.add('ok');
    btn.textContent = '저장됨';
    setTimeout(() => {
      btn.classList.remove('ok');
      btn.textContent = '저장';
      btn.disabled = false;
    }, 1200);
  } catch {
    btn.textContent = '실패';
    setTimeout(() => {
      btn.textContent = '저장';
      btn.disabled = false;
    }, 1200);
  }
});

init();
