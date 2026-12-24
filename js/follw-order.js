const SHEET_ID =
  (window.APP_CONFIG && window.APP_CONFIG.ORDERS_SHEET_ID) ||
  '1oI6ge8ZVPZllj6C21pqjLM8zUcOp2OKxFp96s88VqKk';
const STORE_PHONE =
  (window.APP_CONFIG && window.APP_CONFIG.STORE_PHONE_DISPLAY) ||
  '01035637048';
const AUTO_REFRESH_MS = (window.APP_CONFIG && window.APP_CONFIG.AUTO_REFRESH_MS) || 15000;

const trackForm = document.getElementById('trackForm');
const phoneInput = document.getElementById('phoneInput');
const ordersContainer = document.getElementById('ordersContainer');
const messageBox = document.getElementById('messageBox');
const syncStatus = document.getElementById('syncStatus');
const lastUpdated = document.getElementById('lastUpdated');
const copyPhoneBtn = document.getElementById('copyPhoneBtn');
const storePhoneDisplay = document.getElementById('storePhoneDisplay');
const whatsappBtn = document.getElementById('whatsappBtn');
const copyToast = document.getElementById('copyToast');

if (storePhoneDisplay) storePhoneDisplay.textContent = STORE_PHONE;
if (whatsappBtn && window.APP_CONFIG && window.APP_CONFIG.WHATSAPP_NUMBER) {
  whatsappBtn.href = `https://wa.me/${APP_CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent('مرحباً، أريد الاستفسار عن الأوردر الخاص بي')}`;
}

let currentPhone = '';
let refreshTimer = null;

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  return digits.startsWith('0') ? digits.slice(1) : digits;
}

function toBool(val) {
  if (typeof val === 'boolean') return val;
  const s = String(val || '').trim().toUpperCase();
  return s === 'TRUE' || s === '1' || s === 'YES' || s === 'نعم';
}

async function fetchOrdersFromSheet() {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&_=${Date.now()}`;
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('HTTP_ERROR');
  const text = await response.text();

  const jsonText = text.substring(text.indexOf('{'), text.lastIndexOf('}') + 1);
  const data = JSON.parse(jsonText);

  const cols = data.table.cols.map(c => (c.label || '').trim());
  const rows = data.table.rows || [];

  return rows.map(row => {
    const obj = {};
    row.c.forEach((cell, idx) => {
      const key = cols[idx];
      if (!key) return;
      obj[key] = cell ? (cell.f !== undefined ? cell.f : cell.v) : '';
    });
    return obj;
  });
}

function showMessage(msg) {
  messageBox.textContent = msg;
  messageBox.classList.remove('hidden');
}

function hideMessage() {
  messageBox.classList.add('hidden');
}

function updateTimestamp() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  lastUpdated.textContent = `(آخر تحديث: ${hh}:${mm}:${ss})`;
}

function renderOrders(orders) {
  if (!orders.length) {
    ordersContainer.innerHTML = '';
    showMessage('لا توجد طلبات مسجلة بهذا الرقم حالياً. تأكد من كتابة الرقم بشكل صحيح.');
    return;
  }

  hideMessage();

  ordersContainer.innerHTML = orders
    .slice()
    .reverse()
    .map(order => {
      const received = toBool(order.statusReceived);
      const preparing = toBool(order.statusPreparing);
      const delivering = toBool(order.statusDelivering);
      const delivered = toBool(order.statusDelivered);
      const lockedForCancel = preparing || delivering || delivered;

      return `
        <article class="order-card">
          <div class="order-header">
            <span class="order-id">${order.orderId || '-'}</span>
            <span class="order-date">${order.date || ''}</span>
          </div>

          <div class="stepper">
            <div class="step ${received ? 'completed' : ''}">
              <div class="step-circle">${received ? '✓' : '1'}</div>
              <span class="step-label">تم استلام الطلب</span>
            </div>
            <div class="step ${preparing ? 'completed' : ''}">
              <div class="step-circle">${preparing ? '✓' : '2'}</div>
              <span class="step-label">جاري التحضير</span>
            </div>
            <div class="step ${delivering ? 'completed' : ''}">
              <div class="step-circle">${delivering ? '✓' : '3'}</div>
              <span class="step-label">جاري التوصيل</span>
            </div>
            <div class="step ${delivered ? 'completed' : ''}">
              <div class="step-circle">${delivered ? '✓' : '4'}</div>
              <span class="step-label">تم التوصيل</span>
            </div>
          </div>

          <div class="cancel-badge ${lockedForCancel ? 'locked' : 'can-cancel'}">
            ${
              lockedForCancel
                ? 'تم بدء التحضير/التوصيل — لا يمكن إلغاء أو إرجاع الأوردر الآن.'
                : 'يمكنك إلغاء الأوردر حالياً بالتواصل معنا فوراً على الرقم بالأسفل.'
            }
          </div>

          <div class="order-details">
            <div class="detail-item">
              <strong>الاسم</strong>
              <span>${order.customerName || '-'}</span>
            </div>
            <div class="detail-item">
              <strong>رقم الهاتف</strong>
              <span dir="ltr">${order.phone || '-'}</span>
            </div>
            <div class="detail-item full-width">
              <strong>العنوان</strong>
              <span>${order.address || '-'} ${order.addressNotes ? `(${order.addressNotes})` : ''}</span>
            </div>
            <div class="detail-item full-width">
              <strong>تفاصيل الأوردر</strong>
              <span>${order.items || '-'}</span>
            </div>
          </div>

          <div class="price-box">
            <span>الإجمالي</span>
            <span class="price-value">${order.totalPrice || 0} ج.م</span>
          </div>
        </article>
      `;
    })
    .join('');
}

async function loadAndDisplayOrders(showLoading = false) {
  if (!currentPhone) return;

  if (showLoading) {
    ordersContainer.innerHTML = '';
    showMessage('جاري تحميل الطلبات...');
  }

  try {
    const allOrders = await fetchOrdersFromSheet();
    const target = normalizePhone(currentPhone);

    const matched = allOrders.filter(o => o.orderId && normalizePhone(o.phone) === target);

    renderOrders(matched);
    syncStatus.classList.remove('hidden');
    updateTimestamp();
  } catch (err) {
    console.error(err);
    showMessage('تعذر جلب حالة الطلبات حالياً، يرجى المحاولة مرة أخرى.');
  }
}

function startPolling() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (!currentPhone) return;
  refreshTimer = setInterval(() => loadAndDisplayOrders(false), AUTO_REFRESH_MS);
}

function stopPolling() {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
}

trackForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const phone = phoneInput.value.trim();
  if (!phone) return;

  currentPhone = phone;
  loadAndDisplayOrders(true);
  startPolling();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPolling();
  else if (currentPhone) {
    loadAndDisplayOrders(false);
    startPolling();
  }
});

copyPhoneBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(STORE_PHONE);
  } catch {
    const temp = document.createElement('input');
    temp.value = STORE_PHONE;
    document.body.appendChild(temp);
    temp.select();
    document.execCommand('copy');
    document.body.removeChild(temp);
  }

  copyToast.classList.remove('hidden');
  setTimeout(() => copyToast.classList.add('hidden'), 2500);
});


