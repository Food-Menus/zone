(async function () {
  const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec";
  const LOGIN_PATH = "../html/auth.html";
  const requiredRole = (document.currentScript?.dataset?.role || "admin").toLowerCase();

  // إخفاء الصفحة بالكامل فوراً قبل الرسم
  document.documentElement.style.visibility = "hidden";

  function kickOut() {
    sessionStorage.removeItem("auth_session");
    window.location.replace(LOGIN_PATH);
  }

  window.logoutUser = kickOut;

  let session = null;
  try {
    session = JSON.parse(sessionStorage.getItem("auth_session") || "null");
  } catch {
    kickOut();
    return;
  }

  if (!session || !session.token || !session.exp || Date.now() > Number(session.exp)) {
    kickOut();
    return;
  }

  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "verify",
        token: session.token
      })
    });

    if (!response.ok) {
      kickOut();
      return;
    }

    const data = await response.json();
    const userRole = String(data.role || "").toLowerCase();

    if (!data.ok || userRole !== requiredRole) {
      kickOut();
      return;
    }

    sessionStorage.setItem(
      "auth_session",
      JSON.stringify({
        username: data.username || session.username,
        role: userRole,
        token: session.token,
        exp: data.exp || session.exp
      })
    );

    document.documentElement.style.visibility = "visible";
  } catch {
    kickOut();
  }
})();