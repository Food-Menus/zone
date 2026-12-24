function getCart() {
  try {
    return JSON.parse(localStorage.getItem(APP_CONFIG.CART_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(APP_CONFIG.CART_STORAGE_KEY, JSON.stringify(cart));
  renderCart();
}

function getTotalPrice(cart) {
  return cart.reduce((sum, item) => sum + Number(item.price) * Number(item.qty), 0);
}

function renderCart() {
  const cart = getCart();
  const container = document.getElementById('cart-items');
  const totalEl = document.getElementById('grand-total');

  if (!cart.length) {
    container.innerHTML = '<p style="color:#cbd5e1;">السلة فارغة حالياً. ارجع للمنيو لاختيار منتجاتك.</p>';
    totalEl.textContent = '0 ج.م';
    return;
  }

  container.innerHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <div class="item-info">
        <strong>${item.name}</strong>
        <div class="item-price">السعر: ${item.price} ج.م | المجموع: ${item.price * item.qty} ج.م</div>
      </div>
      <div class="qty-controls">
        <button class="qty-btn" onclick="changeQty(${idx}, -1)">-</button>
        <span>${item.qty}</span>
        <button class="qty-btn" onclick="changeQty(${idx}, 1)">+</button>
        <button class="btn-delete" onclick="removeItem(${idx})">حذف</button>
      </div>
    </div>
  `).join('');

  totalEl.textContent = `${getTotalPrice(cart)} ج.م`;
}

window.changeQty = function (idx, delta) {
  const cart = getCart();
  if (!cart[idx]) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) {
    cart.splice(idx, 1);
  }
  saveCart(cart);
};

window.removeItem = function (idx) {
  const cart = getCart();
  cart.splice(idx, 1);
  saveCart(cart);
};

function getCustomerForm() {
  const customerName = document.getElementById('customer-name').value.trim();
  const phone = document.getElementById('customer-phone').value.trim();
  const address = document.getElementById('customer-address').value.trim();
  const addressNotes = document.getElementById('address-notes').value.trim();

  if (!customerName || !phone || !address) {
    alert('من فضلك اكتب الاسم ورقم التليفون والعنوان.');
    return null;
  }
  return { customerName, phone, address, addressNotes };
}

function buildItemsText(cart) {
  return cart
    .map(item => `${item.name} × ${item.qty} = ${item.price * item.qty} ج.م`)
    .join('\n');
}

// 1. إرسال عبر الواتساب
document.getElementById('btn-whatsapp').addEventListener('click', () => {
  const cart = getCart();
  if (!cart.length) {
    alert('السلة فارغة!');
    return;
  }
  const customer = getCustomerForm();
  if (!customer) return;

  const total = getTotalPrice(cart);
  const message =
`طلب جديد من الموقع:
------------------
${buildItemsText(cart)}
------------------
الإجمالي: ${total} ج.م

بيانات العميل:
الاسم: ${customer.customerName}
التليفون: ${customer.phone}
العنوان: ${customer.address}
وصف العنوان: ${customer.addressNotes || 'لا يوجد'}`;

  const url = `https://wa.me/${APP_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank');
});

// 2. إرسال عبر الموقع (حفظ في شيت order)
document.getElementById('btn-website').addEventListener('click', async () => {
  const cart = getCart();
  if (!cart.length) {
    alert('السلة فارغة!');
    return;
  }
  const customer = getCustomerForm();
  if (!customer) return;

  const statusMsg = document.getElementById('order-status-msg');
  statusMsg.textContent = 'جاري إرسال الطلب...';

  if (!APP_CONFIG.ORDERS_API_URL || APP_CONFIG.ORDERS_API_URL.includes('YOUR_')) {
    statusMsg.textContent = 'من فضلك ضع رابط Web App الخاص بشيت order داخل ملف js/config.js أولاً.';
    return;
  }

  try {
    const res = await fetch(APP_CONFIG.ORDERS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'createOrder',
        customerName: customer.customerName,
        phone: customer.phone,
        address: customer.address,
        addressNotes: customer.addressNotes,
        itemsText: buildItemsText(cart),
        totalPrice: getTotalPrice(cart)
      })
    });

    const data = await res.json();
    if (data.success) {
      statusMsg.textContent = `تم إرسال طلبك بنجاح! رقم الطلب: ${data.orderId}`;
      localStorage.removeItem(APP_CONFIG.CART_STORAGE_KEY);
      renderCart();
      document.getElementById('order-form').reset();
    } else {
      statusMsg.textContent = `حصل خطأ: ${data.error || 'تعذر الحفظ'}`;
    }
  } catch (err) {
    statusMsg.textContent = 'تعذر الاتصال بالسيرفر، تأكد من رابط الـ Web App.';
  }
});

renderCart();


