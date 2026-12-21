// ===== المتغيرات العامة =====
const ITEMS_PER_PAGE = 10;
let allProducts = [];
let allOffers = [];
let currentFilter = 'all'; // 'all' | 'products' | 'offers'
let currentPage = 1;

// متغيرات السلايدر
let currentSlide = 0;
let sliderInterval = null;
let touchStartX = 0;
let touchEndX = 0;

// ===== السلة (Cart) =====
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

// تشتغل للمنتجات والعروض بنفس الأسلوب بالظبط
function addToCart(item) {
  const cart = getCart();
  const existing = cart.find(c => String(c.id) === String(item.id));

  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      mainImage: item.mainImage || '',
      type: item.type || 'product', // 'product' أو 'offer'
      qty: 1
    });
  }

  saveCart(cart);
}

// ===== معالجة الصور =====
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

// ===== جلب البيانات من Google Sheets =====
function parseGvizJson(text) {
  const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?/);
  if (!match) throw new Error('تنسيق رد Google Sheets غير متوقع');

  const json = JSON.parse(match[1]);
  const cols = json.table.cols.map(c => (c.label || '').trim());
  const rows = json.table.rows || [];

  return rows.map(r => {
    const obj = {};
    cols.forEach((colName, i) => {
      if (!colName) return;
      const cell = r.c && r.c[i];
      obj[colName] = cell && cell.v !== null && cell.v !== undefined ? cell.v : '';
    });
    return obj;
  });
}

async function fetchSheetData(sheetId, sheetName = '') {
  const sheetParam = sheetName ? `&sheet=${encodeURIComponent(sheetName)}` : '';
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json${sheetParam}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('تعذر الوصول للشيت');
  const text = await res.text();
  return parseGvizJson(text);
}

async function initMenu() {
  try {
    const [productsRaw, offersRaw] = await Promise.all([
      fetchSheetData(APP_CONFIG.PRODUCTS_SHEET_ID, APP_CONFIG.PRODUCTS_SHEET_NAME),
      fetchSheetData(APP_CONFIG.OFFERS_SHEET_ID, APP_CONFIG.OFFERS_SHEET_NAME)
    ]);

    // توحيد بيانات المنتجات
    allProducts = productsRaw
      .filter(p => p.id !== '' || p.name !== '')
      .map(p => ({
        type: 'product',
        id: p.id,
        name: String(p.name || '').trim(),
        price: Number(p.price) || 0,
        description: p.description || '',
        ingredients: p.ingredients || '',
        images: [p.mainImage, p.subImage1, p.subImage2].filter(Boolean),
        mainImage: p.mainImage || ''
      }));

    // توحيد بيانات العروض (السعر بعد العرض هو price_inside، وقبل العرض هو price_outside)
    allOffers = offersRaw
      .filter(o => o.offer_id !== '' || o.name !== '')
      .map(o => ({
        type: 'offer',
        id: o.offer_id,
        name: String(o.name || '').trim(),
        components: o.components || '',
        price: Number(o.price_inside) || 0, // السعر الفعلي عند الإضافة للسلة
        priceInside: Number(o.price_inside) || 0,
        priceOutside: Number(o.price_outside) || 0,
        images: [o.img1_url, o.img2_url, o.img3_url].filter(Boolean),
        mainImage: o.img1_url || ''
      }));

    renderOffersSlider();
    renderCatalog();
  } catch (err) {
    console.error('Error loading sheets:', err);
    document.getElementById('products-grid').innerHTML = `
      <p class="loading-text">
        تعذر تحميل البيانات من Google Sheets. تأكد إن الشيتين متشاركين بصلاحية
        <strong>Anyone with the link (Viewer)</strong>.
      </p>
    `;
    document.getElementById('offers-track').innerHTML = '';
  }
}

// ===== 1. سلايدر العروض (Offers Slider + Auto-Swipe) =====
function renderOffersSlider() {
  const section = document.getElementById('offers-section');
  const track = document.getElementById('offers-track');
  const dotsContainer = document.getElementById('offers-dots');

  if (!allOffers.length) {
    section.style.display = 'none';
    return;
  }

  section.style.display = 'block';

  track.innerHTML = allOffers.map((offer, idx) => {
    const rawSrc = offer.mainImage;
    const viewSrc = normalizeImageUrl(rawSrc);
    const hasDiscount = offer.priceOutside > offer.priceInside;
    const saving = hasDiscount ? offer.priceOutside - offer.priceInside : 0;

    return `
      <div class="offer-slide">
        <div class="offer-slide-img-wrap">
          ${hasDiscount ? `<span class="offer-discount-tag">وفر ${saving} ج.م</span>` : ''}
          <img
            src="${escapeAttr(viewSrc)}"
            data-raw-src="${escapeAttr(rawSrc)}"
            alt="${escapeAttr(offer.name)}"
            referrerpolicy="no-referrer"
            onerror="handleImageError(this, this.dataset.rawSrc)"
          />
        </div>
        <div class="offer-slide-body">
          <span class="type-badge badge-offer">🔥 عرض خاص</span>
          <h3 class="offer-slide-title">${offer.name}</h3>
          <p class="offer-slide-components"><strong>مكونات العرض:</strong> ${offer.components}</p>
          <div class="offer-prices-box">
            <div>
              <div class="offer-price-label">سعر العرض</div>
              <span class="offer-price-new">${offer.priceInside} ج.م</span>
            </div>
            ${hasDiscount ? `
              <div>
                <div class="offer-price-label">بدلاً من</div>
                <span class="offer-price-old">${offer.priceOutside} ج.م</span>
              </div>
            ` : ''}
          </div>
          <button class="btn-add offer-add-btn" data-offer-index="${idx}" style="max-width: 240px;">
            أضف العرض إلى السلة +
          </button>
        </div>
      </div>
    `;
  }).join('');

  // نقاط التحكم
  dotsContainer.innerHTML = allOffers.map((_, idx) => `
    <button class="slider-dot ${idx === 0 ? 'active' : ''}" data-slide="${idx}" aria-label="عرض ${idx + 1}"></button>
  `).join('');

  // أحداث إضافة العرض للسلة من السلايدر
  track.querySelectorAll('.offer-add-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const offer = allOffers[Number(btn.dataset.offerIndex)];
      addToCart(offer);
      btn.textContent = 'تمت إضافة العرض ✓';
      setTimeout(() => (btn.textContent = 'أضف العرض إلى السلة +'), 900);
    });
  });

  // أحداث النقط
  dotsContainer.querySelectorAll('.slider-dot').forEach(dot => {
    dot.addEventListener('click', () => {
      goToSlide(Number(dot.dataset.slide));
      restartAutoSlide();
    });
  });

  setupSliderControls();
  startAutoSlide();
}

function goToSlide(index) {
  if (!allOffers.length) return;
  currentSlide = (index + allOffers.length) % allOffers.length;
  const track = document.getElementById('offers-track');
  // بما إن الاتجاه RTL، التحريك لليمين بيكون بالموجب
  track.style.transform = `translateX(${currentSlide * 100}%)`;

  document.querySelectorAll('.slider-dot').forEach((d, i) => {
    d.classList.toggle('active', i === currentSlide);
  });
}

function startAutoSlide() {
  stopAutoSlide();
  if (allOffers.length <= 1) return;
  sliderInterval = setInterval(() => {
    goToSlide(currentSlide + 1);
  }, 4500);
}

function stopAutoSlide() {
  if (sliderInterval) clearInterval(sliderInterval);
}

function restartAutoSlide() {
  startAutoSlide();
}

function setupSliderControls() {
  const prevBtn = document.getElementById('offers-prev');
  const nextBtn = document.getElementById('offers-next');
  const wrapper = document.getElementById('offers-slider-wrapper');

  prevBtn.onclick = () => {
    goToSlide(currentSlide - 1);
    restartAutoSlide();
  };
  nextBtn.onclick = () => {
    goToSlide(currentSlide + 1);
    restartAutoSlide();
  };

  // دعم السحب باليد (Swipe) على الموبايل
  wrapper.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].screenX;
    stopAutoSlide();
  }, { passive: true });

  wrapper.addEventListener('touchend', e => {
    touchEndX = e.changedTouches[0].screenX;
    const diff = touchStartX - touchEndX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) goToSlide(currentSlide - 1);
      else goToSlide(currentSlide + 1);
    }
    startAutoSlide();
  }, { passive: true });
}

// ===== 2. البحث الفوري (عروض + منتجات) =====
function setupSearch() {
  const input = document.getElementById('search-input');
  const clearBtn = document.getElementById('clear-search');
  const container = document.getElementById('search-results-container');
  const grid = document.getElementById('search-results-grid');

  function runSearch() {
    const query = input.value.trim().toLowerCase();
    clearBtn.style.display = query ? 'block' : 'none';

    if (!query) {
      container.style.display = 'none';
      grid.innerHTML = '';
      return;
    }

    const matchedOffers = allOffers.filter(o =>
      o.name.toLowerCase().includes(query) ||
      o.components.toLowerCase().includes(query)
    );
    const matchedProducts = allProducts.filter(p =>
      p.name.toLowerCase().includes(query) ||
      p.description.toLowerCase().includes(query) ||
      p.ingredients.toLowerCase().includes(query)
    );

    const combined = [...matchedOffers, ...matchedProducts];
    container.style.display = 'block';

    if (!combined.length) {
      grid.innerHTML = '<p class="loading-text" style="padding: 12px;">لا توجد نتائج مطابقة لبحثك.</p>';
      return;
    }

    grid.innerHTML = combined.map((item, idx) => {
      const isOffer = item.type === 'offer';
      const viewSrc = normalizeImageUrl(item.mainImage);

      return `
        <div class="search-item-card">
          <img
            src="${escapeAttr(viewSrc)}"
            data-raw-src="${escapeAttr(item.mainImage)}"
            alt="${escapeAttr(item.name)}"
            referrerpolicy="no-referrer"
            onerror="handleImageError(this, this.dataset.rawSrc)"
          />
          <div class="search-item-info">
            <span class="type-badge ${isOffer ? 'badge-offer' : 'badge-product'}">
              ${isOffer ? '🔥 عرض' : '🍔 منتج'}
            </span>
            <div class="search-item-title">${item.name}</div>
            <div class="search-item-price">
              ${item.price} ج.م
              ${isOffer && item.priceOutside > item.priceInside
                ? `<span class="search-old-price">${item.priceOutside} ج.م</span>`
                : ''}
            </div>
            <button class="btn-add-mini" data-search-idx="${idx}">+ أضف للسلة</button>
          </div>
        </div>
      `;
    }).join('');

    grid.querySelectorAll('.btn-add-mini').forEach(btn => {
      btn.addEventListener('click', () => {
        const item = combined[Number(btn.dataset.searchIdx)];
        addToCart(item);
        btn.textContent = 'تمت الإضافة ✓';
        setTimeout(() => (btn.textContent = '+ أضف للسلة'), 800);
      });
    });
  }

  input.addEventListener('input', runSearch);
  clearBtn.addEventListener('click', () => {
    input.value = '';
    runSearch();
    input.focus();
  });
}

// ===== 3. التصفية (الكل / منتجات فقط / عروض فقط) =====
function setupFilters() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      currentPage = 1;
      renderCatalog();
    });
  });
}

// ===== 4. عرض المنتجات/العروض مع الترقيم (10 في كل صفحة) =====
function renderCatalog() {
  const grid = document.getElementById('products-grid');
  const titleEl = document.getElementById('catalog-title');
  const paginationEl = document.getElementById('pagination-container');

  let itemsToShow = [];
  if (currentFilter === 'products') {
    itemsToShow = allProducts;
    titleEl.textContent = 'المنتجات';
  } else if (currentFilter === 'offers') {
    itemsToShow = allOffers;
    titleEl.textContent = 'جميع العروض';
  } else {
    itemsToShow = [...allProducts];
    titleEl.textContent = 'المنتجات';
  }

  if (!itemsToShow.length) {
    grid.innerHTML = '<p class="loading-text">لا توجد عناصر للعرض حالياً.</p>';
    paginationEl.innerHTML = '';
    return;
  }

  const totalPages = Math.ceil(itemsToShow.length / ITEMS_PER_PAGE);
  if (currentPage > totalPages) currentPage = totalPages;

  const start = (currentPage - 1) * ITEMS_PER_PAGE;
  const pageItems = itemsToShow.slice(start, start + ITEMS_PER_PAGE);

  grid.innerHTML = pageItems.map((item, idx) => {
    const isOffer = item.type === 'offer';
    const imgs = (item.images || []).map(src => ({
      raw: String(src).trim(),
      view: normalizeImageUrl(src)
    }));

    const thumbsHtml = imgs.map((imgObj, i) => `
      <img
        src="${escapeAttr(imgObj.view)}"
        data-raw-src="${escapeAttr(imgObj.raw)}"
        alt="${escapeAttr(item.name)}"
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
          alt="${escapeAttr(item.name)}"
          class="product-main-img"
          referrerpolicy="no-referrer"
          onerror="handleImageError(this, this.dataset.rawSrc)"
        />
        <div class="thumbs-row">${thumbsHtml}</div>
        <div class="product-body">
          <div>
            <span class="type-badge ${isOffer ? 'badge-offer' : 'badge-product'}">
              ${isOffer ? '🔥 عرض' : '🍔 منتج'}
            </span>
          </div>
          <div class="product-title-row">
            <h2>${item.name}</h2>
            <span class="product-price">
              ${item.price} ج.م
              ${isOffer && item.priceOutside > item.priceInside
                ? `<span class="search-old-price">${item.priceOutside}</span>`
                : ''}
            </span>
          </div>
          ${isOffer
            ? `<p class="product-ingredients"><strong>المكونات:</strong> ${item.components || ''}</p>`
            : `
              <p class="product-desc">${item.description || ''}</p>
              <p class="product-ingredients"><strong>المكونات:</strong> ${item.ingredients || ''}</p>
            `
          }
          <div class="card-actions">
            <button class="btn-add" data-index="${idx}">أضف إلى السلة +</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('.btn-add').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = pageItems[Number(btn.dataset.index)];
      addToCart(item);
      btn.textContent = 'تمت الإضافة ✓';
      setTimeout(() => (btn.textContent = 'أضف إلى السلة +'), 800);
    });
  });

  renderPagination(totalPages);
}

function renderPagination(totalPages) {
  const container = document.getElementById('pagination-container');
  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  let html = '';
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="page-btn ${i === currentPage ? 'active' : ''}" data-page="${i}">${i}</button>`;
  }

  container.innerHTML = html;
  container.querySelectorAll('.page-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      currentPage = Number(btn.dataset.page);
      renderCatalog();
      document.getElementById('catalog-section').scrollIntoView({ behavior: 'smooth' });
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

// ===== التشغيل عند فتح الصفحة =====
updateCartBadge();
setupSearch();
setupFilters();
initMenu();