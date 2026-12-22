const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbwMgbCRV8ejHE-v0rBPqVyMtFQcEaI_i_ITqpbU84uDzk-dPS04SJgMqQgfzTl0Px4/exec";

const loginForm = document.getElementById("loginForm");
const submitBtn = document.getElementById("submitBtn");
const errorMsg = document.getElementById("errorMsg");

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  errorMsg.textContent = "";

  if (!username || !password) {
    errorMsg.textContent = "من فضلك أدخل اسم المستخدم وكلمة المرور.";
    return;
  }

  submitBtn.disabled = true;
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
      throw new Error("HTTP_ERROR");
    }

    const data = await response.json();

    if (!data.ok || !data.token) {
      errorMsg.textContent = "بيانات الدخول غير صحيحة أو الحساب غير مفعل.";
      return;
    }

    sessionStorage.setItem(
      "auth_session",
      JSON.stringify({
        username: data.username,
        role: data.role,
        token: data.token,
        exp: data.exp
      })
    );

    const targetPage =
      data.role === "admin" ? "../html/login.html" : "../html/orders-manager.html";
    window.location.replace(targetPage);
  } catch (err) {
    errorMsg.textContent = "تعذر الاتصال بخادم التحقق، حاول مرة أخرى.";
    console.error(err);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "دخول";
  }
});