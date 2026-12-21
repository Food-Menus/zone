const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwowz3CkoQtuu0AhlizVp0Ki4nuhVizqN2SBa_KLyb5NhuKW5WdKkQyD65CuabcZllE/exec';

let offersList = [];
let isEditMode = false;
let selectedImagesBase64 = { img1: '', img2: '', img3: '' };

const offerForm = document.getElementById('offerForm');
const formTitle = document.getElementById('formTitle');
const offerIdInput = document.getElementById('offerId');
const offerNameInput = document.getElementById('offerName');
const priceInsideInput = document.getElementById('priceInside');
const priceOutsideInput = document.getElementById('priceOutside');
const offerComponentsInput = document.getElementById('offerComponents');
const submitBtn = document.getElementById('submitBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const statusMsg = document.getElementById('statusMsg');
const offersTableBody = document.getElementById('offersTableBody');
const refreshBtn = document.getElementById('refreshBtn');

const imagesModal = document.getElementById('imagesModal');
const modalTitle = document.getElementById('modalTitle');
const modalImagesGrid = document.getElementById('modalImagesGrid');
const closeModalBtn = document.getElementById('closeModalBtn');
const closeModalBackdrop = document.getElementById('closeModalBackdrop');

// تشغيل الصفحة
document.addEventListener('DOMContentLoaded', () => {
  setupImageInput('img1', 'preview1');
  setupImageInput('img2', 'preview2');
  setupImageInput('img3', 'preview3');
  fetchOffers();
});

// قراءة الصورة وتحويلها لـ Base64 مع معاينة فورية
function setupImageInput(inputId, previewId) {
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewId);

  input.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      selectedImagesBase64[inputId] = reader.result;
      preview.innerHTML = `<img src="${reader.result}" alt="Preview" />`;
    };
    reader.readAsDataURL(file);
  });
}

// توليد رقم عرض تلقائي غير مكرر من البيانات المحملة
function getNextOfferId() {
  let maxNum = 1000;
  offersList.forEach(o => {
    const match = String(o.offer_id).match(/\d+/);
    if (match) {
      const n = parseInt(match[0], 10);
      if (n > maxNum) maxNum = n;
    }
  });
  return `OFF-${maxNum + 1}`;
}

function setStatus(msg, color = '#00d4ff') {
  statusMsg.textContent = msg;
  statusMsg.style.color = color;
}

// جلب العروض من Google Apps Script
async function fetchOffers() {
  offersTableBody.innerHTML = `<tr><td colspan="5" class="text-center">جاري تحميل العروض...</td></tr>`;
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getOffers`);
    const json = await res.json();
    if (!json.success) throw new Error(json.message || 'فشل جلب البيانات');

    offersList = json.data || [];
    if (!isEditMode) {
      offerIdInput.value = getNextOfferId();
    }
    renderTable();
  } catch (err) {
    offersTableBody.innerHTML = `<tr><td colspan="5" class="text-center" style="color:#ef4444;">حدث خطأ أثناء تحميل العروض: ${err.message}</td></tr>`;
  }
}

// رسم جدول العروض السابقة
function renderTable() {
  if (offersList.length === 0) {
    offersTableBody.innerHTML = `<tr><td colspan="5" class="text-center">لا توجد عروض مسجلة بعد.</td></tr>`;
    return;
  }

  offersTableBody.innerHTML = offersList.map((offer) => {
    const imgs = [offer.img1_url, offer.img2_url, offer.img3_url].filter(Boolean);
    return `
      <tr>
        <td><strong>${offer.offer_id}</strong></td>
        <td>${offer.name}</td>
        <td>
          <strong>${offer.price_inside} ج.م</strong>
          <span class="price-old">${offer.price_outside} ج.م</span>
        </td>
        <td>
          <button type="button" class="btn btn-sm btn-images" onclick="openImagesModal('${offer.offer_id}')">
            ${imgs.length} صور
          </button>
        </td>
        <td>
          <div class="actions-cell">
            <button type="button" class="btn btn-sm btn-edit" onclick="startEdit('${offer.offer_id}')">تعديل</button>
            <button type="button" class="btn btn-sm btn-delete" onclick="deleteOffer('${offer.offer_id}')">حذف</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// إرسال الفورم (إضافة أو حفظ تعديلات)
offerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  setStatus(isEditMode ? 'جاري حفظ التعديلات...' : 'جاري حفظ العرض ورفع الصور...');

  const payload = {
    action: isEditMode ? 'update' : 'add',
    offer_id: offerIdInput.value.trim(),
    name: offerNameInput.value.trim(),
    components: offerComponentsInput.value.trim(),
    price_inside: priceInsideInput.value,
    price_outside: priceOutsideInput.value,
    img1_base64: selectedImagesBase64.img1,
    img2_base64: selectedImagesBase64.img2,
    img3_base64: selectedImagesBase64.img3
  };

  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.message || 'فشلت العملية');

    setStatus(json.message, '#10b981');
    resetForm();
    await fetchOffers();
  } catch (err) {
    setStatus(`خطأ: ${err.message}`, '#ef4444');
  } finally {
    submitBtn.disabled = false;
  }
});

// بدء تعديل عرض
function startEdit(offerId) {
  const offer = offersList.find(o => o.offer_id === offerId);
  if (!offer) return;

  isEditMode = true;
  formTitle.textContent = `تعديل العرض: ${offer.offer_id}`;
  submitBtn.textContent = 'حفظ التعديلات';
  cancelEditBtn.classList.remove('hidden');

  offerIdInput.value = offer.offer_id;
  offerNameInput.value = offer.name;
  priceInsideInput.value = offer.price_inside;
  priceOutsideInput.value = offer.price_outside;
  offerComponentsInput.value = offer.components;

  selectedImagesBase64 = { img1: '', img2: '', img3: '' };
  setPreviewFromUrl('preview1', offer.img1_url);
  setPreviewFromUrl('preview2', offer.img2_url);
  setPreviewFromUrl('preview3', offer.img3_url);

  window.scrollTo({ top: 0, behavior: 'smooth' });
  setStatus('يمكنك تعديل البيانات والضغط على حفظ التعديلات (اترك الصورة فارغة للاحتفاظ بالقديمة).', '#f59e0b');
}

function setPreviewFromUrl(previewId, url) {
  const el = document.getElementById(previewId);
  if (url) {
    el.innerHTML = `<img src="${url}" alt="Offer Image" />`;
  } else {
    el.innerHTML = `<span>لا توجد صورة</span>`;
  }
}

// إعادة ضبط الفورم لوضع إضافة عرض جديد
function resetForm() {
  isEditMode = false;
  offerForm.reset();
  formTitle.textContent = 'إضافة عرض جديد';
  submitBtn.textContent = 'حفظ العرض';
  cancelEditBtn.classList.add('hidden');
  selectedImagesBase64 = { img1: '', img2: '', img3: '' };

  ['preview1', 'preview2', 'preview3'].forEach(id => {
    document.getElementById(id).innerHTML = `<span>لا توجد صورة</span>`;
  });

  offerIdInput.value = getNextOfferId();
}

cancelEditBtn.addEventListener('click', () => {
  resetForm();
  setStatus('');
});

refreshBtn.addEventListener('click', fetchOffers);

// حذف عرض
async function deleteOffer(offerId) {
  if (!confirm(`هل أنت متأكد من حذف العرض ${offerId} نهائياً؟`)) return;

  setStatus(`جاري حذف العرض ${offerId}...`, '#f59e0b');
  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'delete', offer_id: offerId })
    });
    const json = await res.json();
    if (!json.success) throw new Error(json.message || 'فشل الحذف');

    setStatus(json.message, '#10b981');
    if (isEditMode && offerIdInput.value === offerId) resetForm();
    await fetchOffers();
  } catch (err) {
    setStatus(`خطأ في الحذف: ${err.message}`, '#ef4444');
  }
}

// فتح نافذة عرض الصور
function openImagesModal(offerId) {
  const offer = offersList.find(o => o.offer_id === offerId);
  if (!offer) return;

  modalTitle.textContent = `صور العرض: ${offer.name} (${offer.offer_id})`;
  const items = [
    { label: 'الصورة الأساسية', url: offer.img1_url },
    { label: 'الصورة الثانوية', url: offer.img2_url },
    { label: 'الصورة الثالثة', url: offer.img3_url }
  ].filter(i => i.url);

  if (items.length === 0) {
    modalImagesGrid.innerHTML = `<p class="text-center">لا توجد صور مرفوعة لهذا العرض.</p>`;
  } else {
    modalImagesGrid.innerHTML = items.map(item => `
      <div class="modal-img-card">
        <a href="${item.url}" target="_blank" rel="noopener">
          <img src="${item.url}" alt="${item.label}" />
        </a>
        <span>${item.label}</span>
      </div>
    `).join('');
  }
  imagesModal.classList.remove('hidden');
}

function closeModal() {
  imagesModal.classList.add('hidden');
}

closeModalBtn.addEventListener('click', closeModal);
closeModalBackdrop.addEventListener('click', closeModal);