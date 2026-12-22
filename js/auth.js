const APPS_SCRIPT_URL =
  (window.APP_CONFIG && window.APP_CONFIG.AUTH_API_URL) ||
  'https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec';
const SESSION_KEY = (window.APP_CONFIG && window.APP_CONFIG.SESSION_STORAGE_KEY) || 'auth_session';

const loginForm = document.getElementById('loginForm');
const submitBtn = document.getElementById('submitBtn');
const errorMsg = document.getElementById('errorMsg');

function normalizeExpMs(exp) {
  const n = Number(exp);
  if (!Number.isFinite(n) || n <= 0) return Date.now() + 8 * 60 * 60 * 1000;
  return n < 1e12 ? n * 1000 : n;
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;

  errorMsg.textContent = '';

  if (!username || !password) {
    errorMsg.textContent = 'من فضلك أدخل اسم المستخدم وكلمة المرور.';
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = 'جاري التحقق...';

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'login',
        username,
        password
      })
    });

    if (!response.ok) {
      throw new Error(`HTTP_${response.status}`);
    }

    const rawText = await response.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error('INVALID_JSON');
    }

    if (!data.ok || !data.token) {
      errorMsg.textContent = 'بيانات الدخول غير صحيحة أو الحساب غير مفعل.';
      return;
    }

    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        username: data.username,
        role: String(data.role || 'user').toLowerCase().trim(),
        token: data.token,
        exp: normalizeExpMs(data.exp)
      })
    );

    window.location.replace('dashboard.html');
  } catch (err) {
    console.error('Login error:', err);
    errorMsg.textContent = 'تعذر الاتصال بالخادم حالياً، حاول مرة أخرى.';
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'دخول';
  }
});