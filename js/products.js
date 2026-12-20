// حط هنا رابط الـ Web App اللي طلعلك من Google Apps Script
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwiGVBrYhh6ufl_khDaKFP7RFosbmqCHtkrcMnByx0Qrgfl9GS-VQLjTkqKwD7-Sw/exec';

let productsList = [];
let editingProduct = null;

// عناصر الفورم
const form = document.getElementById('product-form');
const formTitle = document.getElementById('form-title');
const idInput = document.getElementById('product-id');
const nameInput = document.getElementById('product-name');
const priceInput = document.getElementById('product-price');
const descInput = document.getElementById('product-description');
const ingredientsInput = document.getElementById('product-ingredients');

const mainImgInput = document.getElementById('main-image');
const sub1ImgInput = document.getElementById('sub-image-1');
const sub2ImgInput = document.getElementById('sub-image-2');

const previewMain = document.getElementById('preview-main');
const previewSub1 = document.getElementById('preview-sub1');
const previewSub2 = document.getElementById('preview-sub2');

const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const statusMsg = document.getElementById('status-msg');
const tbody = document.getElementById('products-tbody');

// توليد رقم منتج بسيط (مثلاً 1001, 1002...)
function generateNextId() {
  if (!productsList.length) return '1001';
  const maxId = productsList.reduce((max, p) => {
    const n = parseInt(p.id, 10);
    return !isNaN(n) && n > max ? n : max;
  }, 1000);
  return String(maxId + 1);
}

// تحويل الصورة لـ Base64 للرفع
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const reader = new FileReader();
    reader.onload = () => resolve({ base64: reader.result, mimeType: file.type });
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// معاينة الصورة فور اختيارها
function bindPreview(input, imgEl) {
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (file) {
      imgEl.src = URL.createObjectURL(file);
      imgEl.hidden = false;
    } else {
      imgEl.src = '';
      imgEl.hidden = true;
    }
  });
}

bindPreview(mainImgInput, previewMain);
bindPreview(sub1ImgInput, previewSub1);
bindPreview(sub2ImgInput, previewSub2);

function setStatus(text, isError = false) {
  statusMsg.textContent = text;
  statusMsg.style.color = isError ? 'red' : 'green';
}

// جلب المنتجات من Google Sheet
async function fetchProducts() {
  tbody.innerHTML = '<tr><td colspan="5">جاري التحميل...</td></tr>';
  try {
    const res = await fetch(`${SCRIPT_URL}?action=getAll`);
    const json = await res.json();
    if (json.success) {
      productsList = json.data || [];
      renderTable();
      if (!editingProduct) idInput.value = generateNextId();
    } else {
      tbody.innerHTML = `<tr><td colspan="5">${json.message}</td></tr>`;
    }
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5">حصل خطأ في تحميل البيانات</td></tr>';
    console.error(err);
  }
}

// عرض الجدول
function renderTable() {
  if (!productsList.length) {
    tbody.innerHTML = '<tr><td colspan="5">لا توجد منتجات مضافة حتى الآن</td></tr>';
    return;
  }

  tbody.innerHTML = productsList.map(p => {
    const imgCount = [p.mainImage, p.subImage1, p.subImage2].filter(Boolean).length;
    return `
      <tr>
        <td>${p.id}</td>
        <td>${p.name}</td>
        <td>${p.price}</td>
        <td>${imgCount} / 3</td>
        <td>
          <button type="button" onclick="startEdit('${p.id}')">تعديل</button>
          <button type="button" onclick="deleteProduct('${p.id}')">حذف</button>
        </td>
      </tr>
    `;
  }).join('');
}

// بدء التعديل
window.startEdit = function (id) {
  const product = productsList.find(p => String(p.id) === String(id));
  if (!product) return;

  editingProduct = product;
  formTitle.textContent = 'تعديل منتج';
  submitBtn.textContent = 'حفظ التعديلات';
  cancelEditBtn.hidden = false;

  idInput.value = product.id;
  nameInput.value = product.name;
  priceInput.value = product.price;
  descInput.value = product.description || '';
  ingredientsInput.value = product.ingredients || '';

  // تصفير inputs الملفات وعرض الصور الحالية لو موجودة
  mainImgInput.value = '';
  sub1ImgInput.value = '';
  sub2ImgInput.value = '';

  showExistingPreview(previewMain, product.mainImage);
  showExistingPreview(previewSub1, product.subImage1);
  showExistingPreview(previewSub2, product.subImage2);

  window.scrollTo({ top: 0, behavior: 'smooth' });
};

function showExistingPreview(imgEl, url) {
  if (url) {
    imgEl.src = url;
    imgEl.hidden = false;
  } else {
    imgEl.src = '';
    imgEl.hidden = true;
  }
}

// إلغاء التعديل وإعادة الفورم للوضع الافتراضي
function resetForm() {
  editingProduct = null;
  form.reset();
  formTitle.textContent = 'إضافة منتج جديد';
  submitBtn.textContent = 'حفظ المنتج';
  cancelEditBtn.hidden = true;
  idInput.value = generateNextId();

  [previewMain, previewSub1, previewSub2].forEach(img => {
    img.src = '';
    img.hidden = true;
  });
}

cancelEditBtn.addEventListener('click', resetForm);

// حذف منتج
window.deleteProduct = async function (id) {
  if (!confirm('متأكد إنك عاوز تحذف المنتج ده؟')) return;
  setStatus('جاري الحذف...');
  try {
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'delete', id })
    });
    const json = await res.json();
    if (json.success) {
      setStatus('تم الحذف بنجاح');
      if (editingProduct && String(editingProduct.id) === String(id)) resetForm();
      await fetchProducts();
    } else {
      setStatus(json.message || 'فشل الحذف', true);
    }
  } catch (err) {
    setStatus('حصل خطأ أثناء الحذف', true);
    console.error(err);
  }
};

// حفظ منتج جديد أو حفظ تعديل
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

    const json = await res.json();
    if (json.success) {
      setStatus(json.message);
      resetForm();
      await fetchProducts();
    } else {
      setStatus(json.message || 'حصل خطأ', true);
    }
  } catch (err) {
    setStatus('فشل الاتصال بالسيرفر', true);
    console.error(err);
  } finally {
    submitBtn.disabled = false;
  }
});

// تشغيل أولي
fetchProducts();