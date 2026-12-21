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

async function loadProducts() {
  const grid = document.getElementById('products-grid');
  let products = APP_CONFIG.FALLBACK_PRODUCTS;

  if (APP_CONFIG.PRODUCTS_API_URL) {
    try {
      const res = await fetch(APP_CONFIG.PRODUCTS_API_URL);
      const data = await res.json();
      if (Array.isArray(data)) {
        products = data;
      } else if (Array.isArray(data.products)) {
        products = data.products;
      }
    } catch (err) {
      console.error('Error fetching products:', err);
    }
  }

  renderProducts(products, grid);
}

function renderProducts(products, grid) {
  if (!products.length) {
    grid.innerHTML = '<p class="loading-text">لا توجد منتجات حالياً.</p>';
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