async function loadOrders() {
  const list = document.getElementById('orders-list');
  list.innerHTML = '<p class="loading-text">جاري تحميل الطلبات...</p>';

  try {
    const res = await fetch(APP_CONFIG.ORDERS_API_URL);
    if (!res.ok) throw new Error('HTTP_ERROR');
    const data = await res.json();

    if (!data.success || !Array.isArray(data.orders) || !data.orders.length) {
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
              onchange="updateOrderStatus('${o.orderId}', 'statusReceived', this)" />
            استلام الطلب
          </label>

          <label class="status-check">
            <input type="checkbox" ${o.statusPreparing ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusPreparing', this)" />
            جاري العمل على الطلب
          </label>

          <label class="status-check">
            <input type="checkbox" ${o.statusDelivering ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusDelivering', this)" />
            جاري توصيل الطلب
          </label>

          <label class="status-check">
            <input type="checkbox" ${o.statusDelivered ? 'checked' : ''}
              onchange="updateOrderStatus('${o.orderId}', 'statusDelivered', this)" />
            تم توصيل الطلب
          </label>
        </div>
      </article>
    `).join('');
  } catch {
    list.innerHTML = '<p class="loading-text">حصل خطأ أثناء تحميل الطلبات.</p>';
  }
}

window.updateOrderStatus = async function (orderId, field, checkboxEl) {
  const newValue = checkboxEl.checked;
  checkboxEl.disabled = true;

  try {
    const res = await fetch(APP_CONFIG.ORDERS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'updateStatus',
        orderId,
        field,
        value: newValue,
        token: typeof window.getAuthToken === 'function' ? window.getAuthToken() : ''
      })
    });

    if (!res.ok) throw new Error('HTTP_ERROR');
    const data = await res.json();
    if (data && data.success === false) {
      throw new Error(data.error || 'UPDATE_FAILED');
    }
  } catch {
    checkboxEl.checked = !newValue;
    alert('تعذر تحديث حالة الطلب حالياً، حاول مرة أخرى.');
  } finally {
    checkboxEl.disabled = false;
  }
};

document.getElementById('btn-refresh').addEventListener('click', loadOrders);
loadOrders();


