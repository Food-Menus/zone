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

function extractDriveId(url = '') {
  const str = String(url).trim();
  if (!str) return '';

  const patterns = [
    /[?&]id=([a-zA-Z0-9_-]{10,})/,
    /\/d\/([a-zA-Z0-9_-]{10,})/,
    /\/file\/d\/([a-zA-Z0-9_-]{10,})/
  ];

  for (const pattern of patterns) {
    const match = str.match(pattern);
    if (match && match[1]) return match[1];
  }
  return '';
}

function normalizeImageUrl(url = '') {
  const id = extractDriveId(url);
  if (id) {
    return `https://lh3.googleusercontent.com/d/${id}`;
  }
  return String(url).trim();
}

function escapeAttr(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

window.handleImageError = function (imgEl, originalUrl = '') {
  const step = Number(imgEl.dataset.fallbackStep || 0);
  const id = extractDriveId(originalUrl || imgEl.dataset.rawSrc || '');

  if (step === 0 && id) {
    imgEl.dataset.fallbackStep = '1';
    imgEl.src = `https://drive.google.com/thumbnail?id=${id}&sz=w1000`;
    return;
  }

  if (step === 1 && id) {
    imgEl.dataset.fallbackStep = '2';
    imgEl.src = `https://drive.google.com/uc?export=view&id=${id}`;
    return;
  }

  imgEl.onerror = null;
  imgEl.style.opacity = '0.45';
};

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
        const cell = r.c && r.c[i];
        obj[colName] = cell && cell.v !== null && cell.v !== undefined ? cell.v : '';
      });
      return obj;
    })
    .filter(p => p.id !== '' || p.name !== '');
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
    const rawImgs = [p.mainImage, p.subImage1, p.subImage2].filter(Boolean);
    const imgs = rawImgs.map(src => ({
      raw: String(src).trim(),
      view: normalizeImageUrl(src)
    }));

    const thumbsHtml = imgs.map((imgObj, i) => `
      <img
        src="${escapeAttr(imgObj.view)}"
        data-raw-src="${escapeAttr(imgObj.raw)}"
        alt="${escapeAttr(p.name)}"
        class="thumb-img ${i === 0 ? 'active' : ''}"
        loading="lazy"
        referrerpolicy="no-referrer"
        onerror="handleImageError(this, this.dataset.rawSrc)"
        onclick="switchImage(${idx}, this.dataset.rawSrc, this)"
      />
    `).join('');

    const mainSrc = imgs[0] ? imgs[0].view : '';
    const mainRaw = imgs[0] ? imgs[0].raw : '';

    return `
      <article class="product-card">
        <img
          id="main-img-${idx}"
          src="${escapeAttr(mainSrc)}"
          data-raw-src="${escapeAttr(mainRaw)}"
          alt="${escapeAttr(p.name)}"
          class="product-main-img"
          referrerpolicy="no-referrer"
          onerror="handleImageError(this, this.dataset.rawSrc)"
        />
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

window.switchImage = function (cardIdx, rawSrc, el) {
  const mainImg = document.getElementById(`main-img-${cardIdx}`);
  if (mainImg) {
    mainImg.dataset.fallbackStep = '0';
    mainImg.dataset.rawSrc = rawSrc;
    mainImg.src = normalizeImageUrl(rawSrc);
  }
  el.parentElement.querySelectorAll('.thumb-img').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
};

updateCartBadge();
loadProducts();