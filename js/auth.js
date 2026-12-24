const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec";

const loginForm = document.getElementById("loginForm");
const submitBtn = document.getElementById("submitBtn");
const errorMsg = document.getElementById("errorMsg");

let isSubmitting = false;

if (loginForm && submitBtn && errorMsg) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const usernameInput = document.getElementById("username");
    const passwordInput = document.getElementById("password");

    const username = usernameInput ? usernameInput.value.trim() : "";
    const password = passwordInput ? passwordInput.value : "";

    errorMsg.textContent = "";

    if (!username || !password) {
      errorMsg.textContent = "من فضلك أدخل اسم المستخدم وكلمة المرور.";
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    const originalBtnText = submitBtn.textContent;
    submitBtn.textContent = "جاري التحقق...";

    try {
      const response = await fetch(APPS_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "login",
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
        throw new Error("INVALID_JSON");
      }

      if (!data || !data.ok || !data.token) {
        errorMsg.textContent =
          data?.message || "بيانات الدخول غير صحيحة أو الحساب غير مفعل.";
        return;
      }

      sessionStorage.setItem(
        "auth_session",
        JSON.stringify({
          username: data.username ?? username,
          role: data.role ?? "staff",
          token: data.token,
          exp: data.exp ?? null
        })
      );

      window.location.replace("../pages/dashboard.html");
    } catch (err) {
      console.error("Login error:", err);
      if (err.message === "INVALID_JSON") {
        errorMsg.textContent =
          "رد الخادم غير صالح (تحقق من صلاحيات النشر Anyone ومن عدم وجود خطأ في Apps Script).";
      } else if (String(err.message).startsWith("HTTP_")) {
        errorMsg.textContent = "حدث خطأ من الخادم أثناء التحقق.";
      } else {
        errorMsg.textContent = "تعذر الاتصال بخادم التحقق، حاول مرة أخرى.";
      }
    } finally {
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = originalBtnText || "دخول";
    }
  });
}


