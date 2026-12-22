(async function () {
  const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec";
  const LOGIN_PATH = "../html/auth.html";

  const currentScript = document.currentScript;
  const requiredRole = (currentScript?.dataset?.role || "any").toLowerCase().trim();

  const fileName = window.location.pathname.split("/").pop().toLowerCase();
  if (fileName === "auth.html" || fileName === "login.html") {
    return;
  }

  document.documentElement.style.visibility = "hidden";

  function kickOut(reason) {
    console.warn("GUARD KICKOUT:", reason);
    sessionStorage.removeItem("auth_session");
    if (fileName !== "auth.html") {
      window.location.replace(LOGIN_PATH);
    } else {
      document.documentElement.style.visibility = "visible";
    }
  }

  window.logoutUser = () => kickOut("manual_logout");

  let session = null;
  try {
    session = JSON.parse(sessionStorage.getItem("auth_session") || "null");
  } catch {
    return kickOut("invalid_session_json");
  }

  if (!session || !session.token || !session.exp || Date.now() > Number(session.exp)) {
    return kickOut("missing_or_expired_session");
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
      return kickOut("http_" + response.status);
    }

    const data = await response.json();
    const userRole = String(data.role || "").toLowerCase().trim();

    if (!data.ok) {
      return kickOut("verify_failed");
    }

    if (requiredRole !== "any" && requiredRole !== "user" && userRole !== requiredRole) {
      return kickOut(`role_mismatch: got=${userRole}, expected=${requiredRole}`);
    }

    if (requiredRole === "user" && !["user", "admin"].includes(userRole)) {
      return kickOut(`role_mismatch: got=${userRole}`);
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
  } catch (err) {
    return kickOut("fetch_error: " + err.message);
  }
})();