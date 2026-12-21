async function loadOrders() {
  const list = document.getElementById('orders-list');

  if (!APP_CONFIG.ORDERS_API_URL || APP_CONFIG.ORDERS_API_URL.includes('YOUR_')) {
    list.innerHTML = '<p class="loading-text">ضع رابط Web App الخاص بشيت order داخل ملف js/config.js أولاً.</p>';
    return;
  }

  list.innerHTML = '<p class="loading-text">جاري تحميل الطلبات...</p>';

  try {
    const res = await fetch(APP_CONFIG.ORDERS_API_URL);
    const data = await res.json();

    if (!data.success || !data.orders.length) {
      list.innerHTML = '<p class="loading-text">لا توجد طلبات حتى الآن.</p>';
      return;
    }

    list.innerHTML = data.orders.map(o => `
      <article class="order-card">
        <div class="order-top">
          <span class="order-id">${o.orderId}</span>
          <span>${o.date}</span>
          <strong>الإجمالي: ${o.totalPrice} ج.م</strong>
        </div>

        <div class="order-meta">
          <strong>العميل:</strong> ${o.customerName} |
          <strong>التليفون:</strong> ${o.phone}<br/>
          <strong>العنوان:</strong> ${o.address} ${o.addressNotes ? `(${o.addressNotes})` : ''}
        </div>

        <div class="order-items-box">${o.items}</div>

        <div class="status-grid">
          <label class="status-check">
            <input type="checkbox" ${o.statusReceived ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusReceived', this.checked)" />
            استلام الطلب
          </label>

          <label class="status-check">
            <input type="checkbox" ${o.statusPreparing ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusPreparing', this.checked)" />
            جاري العمل على الطلب
          </label>

          <label class="status-check">
            <input type="checkbox" ${o.statusDelivering ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusDelivering', this.checked)" />
            جاري توصيل الطلب
          </label>

          <label class="status-check">
            <input type="checkbox" ${o.statusDelivered ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusDelivered', this.checked)" />
            تم توصيل الطلب
          </label>
        </div>
      </article>
    `).join('');
  } catch (err) {
    list.innerHTML = '<p class="loading-text">حصل خطأ أثناء تحميل الطلبات.</p>';
  }
}

window.updateOrderStatus = async function (orderId, field, value) {
  try {
    await fetch(APP_CONFIG.ORDERS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'updateStatus',
        orderId,
        field,
        value
      })
    });
  } catch (err) {
    alert('تعذر تحديث حالة الطلب في الشيت.');
  }
};

document.getElementById('btn-refresh').addEventListener('click', loadOrders);
loadOrders();