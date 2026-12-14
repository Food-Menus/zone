
const API_URL = "https://script.google.com/macros/s/AKfycbwfNUcubxiFRTgIvtGW3AzDBaygMiMIqSngcL5dQ4MPwNbuH_-90eipob_s0RfpGOCo/exec";
const CART_KEY = "ZONE_CART";
const WHATSAPP_NUMBER = "201035637048";

let cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");

const form = document.getElementById("checkoutForm");
const submitButton = document.getElementById("submitButton");
const statusMessage = document.getElementById("statusMessage");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function money(value) {
  return `${Number(value || 0).toLocaleString("ar-EG")} جنيه`;
}

function renderSummary() {
  const container = document.getElementById("checkoutItems");

  if (!cart.length) {
    container.innerHTML = `
      <p class="empty-message">
        السلة فارغة. ارجع إلى صفحة المنتجات لإضافة منتجات.
      </p>
    `;
    submitButton.disabled = true;
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="checkout-item">
      <div class="checkout-item-info">
        <strong>${escapeHTML(item.name)}</strong>
        <br>
        <small>${item.quantity} × ${money(item.price)}</small>
      </div>
      <strong>${money(item.price * item.quantity)}</strong>
    </div>
  `).join("");

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity, 0
  );

  document.getElementById("checkoutTotal").textContent = money(total);
}

function jsonpRequest(params) {
  return new Promise((resolve, reject) => {
    const callbackName = "zoneOrderCallback_" + Date.now() + "_" +
      Math.floor(Math.random() * 100000);

    const script = document.createElement("script");
    const url = new URL(API_URL);

    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });

    url.searchParams.set("callback", callbackName);

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("انتهت مهلة الاتصال بالخادم."));
    }, 30000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = data => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("تعذر الاتصال بالخادم."));
    };

    script.src = url.toString();
    document.body.appendChild(script);
  });
}

function buildWhatsAppMessage(order) {
  const lines = [
    "طلب جديد من ZONE",
    "----------------------",
    `رقم الطلب: ${order.orderId}`,
    `الاسم: ${order.customer.name}`,
    `الهاتف: ${order.customer.phone}`,
    `العنوان: ${order.customer.address}`,
    "",
    "المنتجات:"
  ];

  order.items.forEach(item => {
    lines.push(
      `- ${item.name} × ${item.quantity} = ${item.lineTotal} جنيه`
    );
  });

  lines.push(
    "",
    `الإجمالي: ${order.total} جنيه`,
    `ملاحظات: ${order.customer.notes || "لا يوجد"}`
  );

  return lines.join("\n");
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (!cart.length) {
    statusMessage.textContent = "السلة فارغة.";
    statusMessage.className = "status-message error";
    return;
  }

  const customer = {
    name: document.getElementById("customerName").value.trim(),
    phone: document.getElementById("customerPhone").value.trim(),
    address: document.getElementById("customerAddress").value.trim(),
    notes: document.getElementById("customerNotes").value.trim()
  };

  if (!customer.name || !customer.phone || !customer.address) {
    statusMessage.textContent = "من فضلك أكمل البيانات المطلوبة.";
    statusMessage.className = "status-message error";
    return;
  }

  const payload = {
    customer,
    items: cart.map(item => ({
      id: item.id,
      quantity: item.quantity
    }))
  };

  submitButton.disabled = true;
  submitButton.textContent = "جاري تسجيل الطلب...";
  statusMessage.textContent = "";
  statusMessage.className = "status-message";

  try {
    const encodedPayload = btoa(
      unescape(encodeURIComponent(JSON.stringify(payload)))
    );

    const result = await jsonpRequest({
      action: "submitOrder",
      payload: encodedPayload
    });

    if (!result.success) {
      throw new Error(result.message || "لم يتم تسجيل الطلب.");
    }

    localStorage.removeItem(CART_KEY);
    cart = [];
    renderSummary();

    statusMessage.textContent = `تم تسجيل طلبك بنجاح. رقم الطلب: ${result.order.orderId}`;
    statusMessage.className = "status-message success";

    const whatsappURL = "https://wa.me/" + WHATSAPP_NUMBER +
      "?text=" + encodeURIComponent(buildWhatsAppMessage(result.order));

    const whatsappLink = document.createElement("a");
    whatsappLink.href = whatsappURL;
    whatsappLink.target = "_blank";
    whatsappLink.rel = "noopener";
    whatsappLink.className = "whatsapp-link";
    whatsappLink.textContent = "إرسال تفاصيل الطلب إلى واتساب";

    statusMessage.appendChild(whatsappLink);

    submitButton.textContent = "تم تسجيل الطلب";
  } catch (error) {
    statusMessage.textContent = error.message || "حدث خطأ أثناء تسجيل الطلب.";
    statusMessage.className = "status-message error";
    submitButton.disabled = false;
    submitButton.textContent = "تأكيد الطلب";
  }
});

renderSummary();
