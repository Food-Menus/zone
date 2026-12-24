(async function () {
  const APPS_SCRIPT_URL =
    (window.APP_CONFIG && window.APP_CONFIG.AUTH_API_URL) ||
    'https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec';
  const SESSION_KEY = (window.APP_CONFIG && window.APP_CONFIG.SESSION_STORAGE_KEY) || 'auth_session';
  const LOGIN_PATH = 'login.html';

  const currentScript = document.currentScript;
  const requiredRole = (currentScript?.dataset?.role || 'any').toLowerCase().trim();

  const fileName = window.location.pathname.split('/').pop().toLowerCase();
  if (fileName === 'login.html') {
    return;
  }

  document.documentElement.style.visibility = 'hidden';

  function normalizeExpMs(exp) {
    const n = Number(exp);
    if (!Number.isFinite(n) || n <= 0) return 0;
    // لو السيرفر بيبعت بالثواني نحولها لملي ثانية
    return n < 1e12 ? n * 1000 : n;
  }

  function kickOut(reason) {
    console.warn('GUARD KICKOUT:', reason);
    sessionStorage.removeItem(SESSION_KEY);
    if (fileName !== 'login.html') {
      window.location.replace(LOGIN_PATH);
    } else {
      document.documentElement.style.visibility = 'visible';
    }
  }

  window.logoutUser = () => kickOut('manual_logout');

  let session = null;
  try {
    session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    return kickOut('invalid_session_json');
  }

  const expMs = session ? normalizeExpMs(session.exp) : 0;
  if (!session || !session.token || !expMs || Date.now() > expMs) {
    return kickOut('missing_or_expired_session');
  }

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'verify',
        token: session.token
      })
    });

    if (!response.ok) {
      return kickOut('http_' + response.status);
    }

    const data = await response.json();
    const userRole = String(data.role || '').toLowerCase().trim();

    if (!data.ok) {
      return kickOut('verify_failed');
    }

    if (requiredRole !== 'any' && requiredRole !== 'user' && userRole !== requiredRole) {
      return kickOut(`role_mismatch: got=${userRole}, expected=${requiredRole}`);
    }

    if (requiredRole === 'user' && !['user', 'admin'].includes(userRole)) {
      return kickOut(`role_mismatch: got=${userRole}`);
    }

    sessionStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        username: data.username || session.username,
        role: userRole,
        token: session.token,
        exp: normalizeExpMs(data.exp || expMs)
      })
    );

    document.documentElement.style.visibility = 'visible';
  } catch (err) {
    return kickOut('fetch_error: ' + err.message);
  }
})();


