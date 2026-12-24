const SCRIPT_URL =
  (window.APP_CONFIG && window.APP_CONFIG.PRODUCTS_API_URL) ||
  'https://script.google.com/macros/s/AKfycbwiGVBrYhh6ufl_khDaKFP7RFosbmqCHtkrcMnByx0Qrgfl9GS-VQLjTkqKwD7-Sw/exec';

let productsList = [];
let editingProduct = null;

const form = document.getElementById('product-form');
const formTitle = document.getElementById('form-title');
const modeBadge = document.getElementById('mode-badge');
const idInput = document.getElementById('product-id');
const nameInput = document.getElementById('product-name');
const priceInput = document.getElementById('product-price');
const descInput = document.getElementById('product-description');
const ingredientsInput = document.getElementById('product-ingredients');

const mainImgInput = document.getElementById('main-image');
const sub1ImgInput = document.getElementById('sub-image-1');
const sub2ImgInput = document.getElementById('sub-image-2');

const previewSpecs = [
  { input: mainImgInput, img: document.getElementById('preview-main'), empty: document.getElementById('empty-main'), blobUrl: null },
  { input: sub1ImgInput, img: document.getElementById('preview-sub1'), empty: document.getElementById('empty-sub1'), blobUrl: null },
  { input: sub2ImgInput, img: document.getElementById('preview-sub2'), empty: document.getElementById('empty-sub2'), blobUrl: null }
];

const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const statusMsg = document.getElementById('status-msg');
const tbody = document.getElementById('products-tbody');
const resultsCount = document.getElementById('results-count');

const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search-btn');

const modal = document.getElementById('images-modal');
const modalTitle = document.getElementById('modal-title');
const modalImagesGrid = document.getElementById('modal-images-grid');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalBackdrop = document.getElementById('modal-backdrop');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function revokeSpecBlob(spec) {
  if (spec.blobUrl) {
    URL.revokeObjectURL(spec.blobUrl);
    spec.blobUrl = null;
  }
}

function extractDriveId(url) {
  if (!url) return '';
  const str = String(url).trim();
  const byIdParam = str.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (byIdParam) return byIdParam[1];
  const byPath = str.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (byPath) return byPath[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(str)) return str;
  return '';
}

function getImageCandidates(url) {
  const clean = String(url || '').trim();
  if (!clean) return [];
  const fileId = extractDriveId(clean);
  if (!fileId) return [clean];

  return [
    `https://lh3.googleusercontent.com/d/${fileId}=w1000`,
    `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
    clean
  ];
}

function loadImageWithFallback(imgEl, url, { onLoading, onLoaded, onError } = {}) {
  const candidates = getImageCandidates(url);

  imgEl.onload = null;
  imgEl.onerror = null;

  if (!candidates.length) {
    imgEl.removeAttribute('src');
    imgEl.hidden = true;
    if (onError) onError();
    return;
  }

  let idx = 0;
  let settled = false;

  imgEl.hidden = true;
  if (onLoading) onLoading();

  const tryNext = () => {
    if (settled) return;

    if (idx >= candidates.length) {
      settled = true;
      imgEl.removeAttribute('src');
      imgEl.hidden = true;
      if (onError) onError();
      return;
    }

    const currentUrl = candidates[idx++];
    imgEl.onload = () => {
      if (settled) return;
      settled = true;
      imgEl.hidden = false;
      if (onLoaded) onLoaded();
    };

    imgEl.onerror = () => {
      if (settled) return;
      tryNext();
    };

    imgEl.src = currentUrl;
  };

  tryNext();
}

function generateNextId() {
  if (!productsList.length) return '1001';
  const maxId = productsList.reduce((max, p) => {
    const n = parseInt(p.id, 10);
    return !isNaN(n) && n > max ? n : max;
  }, 1000);
  return String(maxId + 1);
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve({ base64: reader.result, mimeType: file.type });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function setPreviewState(spec, urlOrObjectUrl) {
  spec.img.onload = null;
  spec.img.onerror = null;

  if (!urlOrObjectUrl || !urlOrObjectUrl.startsWith('blob:')) {
    revokeSpecBlob(spec);
  }

  if (!urlOrObjectUrl) {
    spec.img.removeAttribute('src');
    spec.img.hidden = true;
    spec.empty.hidden = false;
    spec.empty.textContent = 'لا توجد صورة';
    return;
  }

  if (urlOrObjectUrl.startsWith('blob:')) {
    spec.empty.hidden = true;
    spec.img.hidden = false;
    spec.img.onload = () => {
      spec.empty.hidden = true;
      spec.img.hidden = false;
    };
    spec.img.onerror = () => {
      spec.img.hidden = true;
      spec.empty.hidden = false;
      spec.empty.textContent = 'تعذر عرض الصورة المختارة';
    };
    spec.img.src = urlOrObjectUrl;
    return;
  }

  loadImageWithFallback(spec.img, urlOrObjectUrl, {
    onLoading: () => {
      spec.empty.hidden = false;
      spec.empty.textContent = 'جاري تحميل الصورة...';
    },
    onLoaded: () => {
      spec.empty.hidden = true;
      spec.img.hidden = false;
    },
    onError: () => {
      spec.empty.hidden = false;
      spec.empty.textContent = 'تعذر عرض الصورة';
    }
  });
}

previewSpecs.forEach(spec => {
  spec.input.addEventListener('change', () => {
    const file = spec.input.files[0];
    revokeSpecBlob(spec);
    if (file) {
      spec.blobUrl = URL.createObjectURL(file);
      setPreviewState(spec, spec.blobUrl);
    } else if (editingProduct) {
      const key =
        spec.input.id === 'main-image'
          ? 'mainImage'
          : spec.input.id === 'sub-image-1'
            ? 'subImage1'
            : 'subImage2';
      setPreviewState(spec, editingProduct[key] || '');
    } else {
      setPreviewState(spec, '');
    }
  });
});

function setStatus(text, type = '') {
  statusMsg.textContent = text;
  statusMsg.className = `status ${type}`.trim();
}

async function fetchProducts() {
  tbody.innerHTML = '<tr><td colspan="5">جاري التحميل...</td></tr>';
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getAll`);
    if (!res.ok) throw new Error('HTTP_ERROR');
    const json = await res.json();
    if (json.success) {
      productsList = Array.isArray(json.data) ? json.data : [];
      renderTable();
      if (!editingProduct) idInput.value = generateNextId();
    } else {
      tbody.innerHTML = `<tr><td colspan="5">${escapeHtml(json.message || 'تعذر التحميل')}</td></tr>`;
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5">حصل خطأ في تحميل البيانات</td></tr>';
    console.error(err);
  }
}

function getFilteredProducts() {
  const q = searchInput.value.trim().toLowerCase();
  if (!q) return productsList;

  return productsList.filter(p => {
    const hay = [p.id, p.name, p.price, p.ingredients, p.description]
      .map(v => String(v ?? '').toLowerCase())
      .join(' ');
    return hay.includes(q);
  });
}

function renderTable() {
  const query = searchInput.value.trim();
  clearSearchBtn.hidden = !query;

  const list = getFilteredProducts();
  resultsCount.textContent = query
    ? `${list.length} نتيجة من أصل ${productsList.length}`
    : `${productsList.length} منتج`;

  if (!productsList.length) {
    tbody.innerHTML = '<tr><td colspan="5">لا توجد منتجات مضافة حتى الآن</td></tr>';
    return;
  }

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5">لا توجد منتجات مطابقة للحرف أو الكلمة المدخلة</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(p => {
    const imgCount = [p.mainImage, p.subImage1, p.subImage2].filter(Boolean).length;
    const safeId = escapeHtml(p.id);
    return `
      <tr>
        <td>${safeId}</td>
        <td>${escapeHtml(p.name)}</td>
        <td>${escapeHtml(p.price)}</td>
        <td>
          <button type="button" class="img-pill-btn" onclick="openImagesModal('${safeId}')">
            ${imgCount} / 3 عرض
          </button>
        </td>
        <td>
          <div class="row-actions">
            <button type="button" class="btn btn-secondary btn-sm" onclick="startEdit('${safeId}')">تعديل</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteProduct('${safeId}')">حذف</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

window.openImagesModal = function (id) {
  const product = productsList.find(p => String(p.id) === String(id));
  if (!product) return;

  modalTitle.textContent = `صور المنتج: ${product.name} (#${product.id})`;
  modalImagesGrid.innerHTML = '';

  const slots = [
    { label: 'الصورة الأساسية', url: product.mainImage },
    { label: 'صورة ثانوية أولى', url: product.subImage1 },
    { label: 'صورة ثانوية ثانية', url: product.subImage2 }
  ];

  slots.forEach(slot => {
    const card = document.createElement('div');
    card.className = 'modal-card';

    const title = document.createElement('div');
    title.className = 'modal-card-label';
    title.textContent = slot.label;
    card.appendChild(title);

    const media = document.createElement('div');
    media.className = 'modal-media';

    if (!slot.url) {
      const missing = document.createElement('div');
      missing.className = 'modal-state';
      missing.textContent = 'غير مرفوعة';
      media.appendChild(missing);
      card.appendChild(media);
      modalImagesGrid.appendChild(card);
      return;
    }

    const img = document.createElement('img');
    img.alt = slot.label;
    img.hidden = true;

    const stateEl = document.createElement('div');
    stateEl.className = 'modal-state';
    stateEl.textContent = 'جاري تحميل الصورة...';

    media.appendChild(img);
    media.appendChild(stateEl);
    card.appendChild(media);
    modalImagesGrid.appendChild(card);

    loadImageWithFallback(img, slot.url, {
      onLoading: () => {
        stateEl.hidden = false;
        stateEl.className = 'modal-state';
        stateEl.textContent = 'جاري تحميل الصورة...';
      },
      onLoaded: () => {
        stateEl.hidden = true;
        img.hidden = false;
      },
      onError: () => {
        stateEl.hidden = false;
        stateEl.className = 'modal-state error';
        stateEl.textContent = 'تعذر عرض الصورة';
      }
    });
  });

  modal.hidden = false;
  modal.setAttribute('aria-hidden', 'false');
};

function closeModal() {
  modal.hidden = true;
  modal.setAttribute('aria-hidden', 'true');
  modalImagesGrid.innerHTML = '';
}

closeModalBtn.addEventListener('click', closeModal);
modalBackdrop.addEventListener('click', closeModal);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.hidden) closeModal();
});

window.startEdit = function (id) {
  const product = productsList.find(p => String(p.id) === String(id));
  if (!product) return;

  editingProduct = product;
  formTitle.textContent = 'تعديل منتج';
  modeBadge.textContent = `تعديل #${product.id}`;
  modeBadge.classList.add('editing');
  submitBtn.textContent = 'حفظ التعديلات';
  cancelEditBtn.hidden = false;

  idInput.value = product.id;
  nameInput.value = product.name;
  priceInput.value = product.price;
  descInput.value = product.description || '';
  ingredientsInput.value = product.ingredients || '';

  mainImgInput.value = '';
  sub1ImgInput.value = '';
  sub2ImgInput.value = '';

  setPreviewState(previewSpecs[0], product.mainImage || '');
  setPreviewState(previewSpecs[1], product.subImage1 || '');
  setPreviewState(previewSpecs[2], product.subImage2 || '');

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function resetForm() {
  editingProduct = null;
  form.reset();
  formTitle.textContent = 'إضافة منتج جديد';
  modeBadge.textContent = 'وضع الإضافة';
  modeBadge.classList.remove('editing');
  submitBtn.textContent = 'حفظ المنتج';
  cancelEditBtn.hidden = true;
  idInput.value = generateNextId();
  previewSpecs.forEach(spec => setPreviewState(spec, ''));
}

cancelEditBtn.addEventListener('click', () => {
  resetForm();
  setStatus('');
});

window.deleteProduct = async function (id) {
  if (!confirm('متأكد إنك عاوز تحذف المنتج ده؟')) return;
  setStatus('جاري الحذف...');
  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'delete',
        id,
        token: typeof window.getAuthToken === 'function' ? window.getAuthToken() : ''
      })
    });
    if (!res.ok) throw new Error('HTTP_ERROR');
    const json = await res.json();
    if (json.success) {
      setStatus('تم الحذف بنجاح', 'ok');
      if (editingProduct && String(editingProduct.id) === String(id)) resetForm();
      await fetchProducts();
    } else {
      setStatus(json.message || 'فشل الحذف', 'err');
    }
  } catch (err) {
    setStatus('حصل خطأ أثناء الحذف', 'err');
    console.error(err);
  }
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  setStatus(editingProduct ? 'جاري حفظ التعديلات...' : 'جاري رفع الصور وحفظ المنتج...');

  try {
    const [mainImageNew, subImage1New, subImage2New] = await Promise.all([
      fileToBase64(mainImgInput.files[0]),
      fileToBase64(sub1ImgInput.files[0]),
      fileToBase64(sub2ImgInput.files[0])
    ]);

    const payload = {
      action: editingProduct ? 'update' : 'add',
      token: typeof window.getAuthToken === 'function' ? window.getAuthToken() : '',
      id: idInput.value,
      name: nameInput.value.trim(),
      price: Number(priceInput.value),
      description: descInput.value.trim(),
      ingredients: ingredientsInput.value.trim(),
      mainImageNew,
      subImage1New,
      subImage2New,
      mainImage: editingProduct ? editingProduct.mainImage : '',
      subImage1: editingProduct ? editingProduct.subImage1 : '',
      subImage2: editingProduct ? editingProduct.subImage2 : ''
    };

    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) throw new Error('HTTP_ERROR');
    const json = await res.json();
    if (json.success) {
      setStatus(json.message, 'ok');
      resetForm();
      await fetchProducts();
    } else {
      setStatus(json.message || 'حصل خطأ', 'err');
    }
  } catch (err) {
    setStatus('فشل الاتصال بالخادم', 'err');
    console.error(err);
  } finally {
    submitBtn.disabled = false;
  }
});

searchInput.addEventListener('input', renderTable);

clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  renderTable();
  searchInput.focus();
});

fetchProducts();


