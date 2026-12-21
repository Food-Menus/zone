function getCart() {
  try {
    return JSON.parse(localStorage.getItem(APP_CONFIG.CART_STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(APP_CONFIG.CART_STORAGE_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function updateCartBadge() {
  const cart = getCart();
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const badge = document.getElementById('cart-count');
  if (badge) badge.textContent = totalQty;
}

function addToCart(product) {
  const cart = getCart();
  const existing = cart.find(item => String(item.id) === String(product.id));

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      mainImage: product.mainImage,
      qty: 1
    });
  }

  saveCart(cart);
}

// تحويل رد Google Sheets gviz إلى Array من المنتجات
function parseGvizJson(text) {
  const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?/);
  if (!match) throw new Error('تنسيق رد Google Sheets غير متوقع');

  const json = JSON.parse(match[1]);
  const cols = json.table.cols.map(c => (c.label || '').trim());
  const rows = json.table.rows || [];

  return rows
    .map(r => {
      const obj = {};
      cols.forEach((colName, i) => {
        if (!colName) return;
        const cell = r.c[i];
        obj[colName] = cell && cell.v !== null && cell.v !== undefined ? cell.v : '';
      });
      return obj;
    })
    .filter(p => p.id !== '' || p.name !== ''); // تجاهل الصفوف الفاضية
}

async function loadProducts() {
  const grid = document.getElementById('products-grid');
  grid.innerHTML = '<p class="loading-text">جاري تحميل المنتجات من الشيت...</p>';

  const sheetParam = APP_CONFIG.PRODUCTS_SHEET_NAME
    ? `&sheet=${encodeURIComponent(APP_CONFIG.PRODUCTS_SHEET_NAME)}`
    : '';
  const url = `https://docs.google.com/spreadsheets/d/${APP_CONFIG.PRODUCTS_SHEET_ID}/gviz/tq?tqx=out:json${sheetParam}`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('تعذر الوصول للشيت');

    const text = await res.text();
    const products = parseGvizJson(text);
    renderProducts(products, grid);
  } catch (err) {
    console.error('Error fetching products from sheet:', err);
    grid.innerHTML = `
      <p class="loading-text">
        تعذر تحميل المنتجات من Google Sheet. تأكد إن الشيت متشارك بصلاحية
        <strong>Anyone with the link (Viewer)</strong>.
      </p>
    `;
  }
}

function renderProducts(products, grid) {
  if (!products.length) {
    grid.innerHTML = '<p class="loading-text">الشيت لا يحتوي على منتجات حالياً.</p>';
    return;
  }

  grid.innerHTML = products.map((p, idx) => {
    const imgs = [p.mainImage, p.subImage1, p.subImage2].filter(Boolean);
    const thumbsHtml = imgs.map((src, i) => `
      <img
        src="${src}"
        alt="${p.name}"
        class="thumb-img ${i === 0 ? 'active' : ''}"
        onclick="switchImage(${idx}, '${src}', this)"
      />
    `).join('');

    return `
      <article class="product-card">
        <img id="main-img-${idx}" src="${p.mainImage || ''}" alt="${p.name}" class="product-main-img" />
        <div class="thumbs-row">${thumbsHtml}</div>
        <div class="product-body">
          <div class="product-title-row">
            <h2>${p.name}</h2>
            <span class="product-price">${p.price} ج.م</span>
          </div>
          <p class="product-desc">${p.description || ''}</p>
          <p class="product-ingredients"><strong>المكونات:</strong> ${p.ingredients || ''}</p>
          <div class="card-actions">
            <button class="btn-add" data-index="${idx}">أضف إلى السلة +</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.btn-add').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = products[Number(btn.dataset.index)];
      addToCart(p);
      btn.textContent = 'تمت الإضافة ✓';
      setTimeout(() => (btn.textContent = 'أضف إلى السلة +'), 800);
    });
  });
}

window.switchImage = function (cardIdx, src, el) {
  const mainImg = document.getElementById(`main-img-${cardIdx}`);
  if (mainImg) mainImg.src = src;
  el.parentElement.querySelectorAll('.thumb-img').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
};

updateCartBadge();
loadProducts();