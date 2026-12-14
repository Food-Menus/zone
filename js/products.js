
const API_URL = "https://script.google.com/macros/s/AKfycbwfNUcubxiFRTgIvtGW3AzDBaygMiMIqSngcL5dQ4MPwNbuH_-90eipob_s0RfpGOCo/exec";

const CART_KEY = "ZONE_CART";

let products = [];
let cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");

const productsGrid = document.getElementById("productsGrid");
const loading = document.getElementById("loading");
const errorBox = document.getElementById("error");
const searchInput = document.getElementById("searchInput");

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function money(value) {
  return `${Number(value || 0).toLocaleString("ar-EG")} جنيه`;
}

function imageURL(value) {
  const url = String(value || "").trim();
  if (!url) return "";
  return url;
}

function saveCart() {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  renderCart();
}

function loadProducts() {
  loading.classList.remove("hidden");
  errorBox.classList.add("hidden");

  jsonpRequest({ action: "products" })
    .then(result => {
      if (!result.success) throw new Error(result.message || "تعذر تحميل المنتجات");

      products = Array.isArray(result.products) ? result.products : [];
      renderProducts(products);
      loading.classList.add("hidden");
    })
    .catch(error => {
      loading.classList.add("hidden");
      errorBox.textContent = error.message || "حدث خطأ أثناء تحميل المنتجات";
      errorBox.classList.remove("hidden");
    });
}

function jsonpRequest(params) {
  return new Promise((resolve, reject) => {
    const callbackName = "zoneCallback_" + Date.now() + "_" +
      Math.floor(Math.random() * 100000);

    const script = document.createElement("script");
    const url = new URL(API_URL);

    Object.entries(params).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });

    url.searchParams.set("callback", callbackName);

    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("انتهت مهلة الاتصال. حاول مرة أخرى."));
    }, 20000);

    function cleanup() {
      clearTimeout(timeout);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = data => {
      cleanup();
      resolve(data);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("تعذر الاتصال بالخادم."));
    };

    script.src = url.toString();
    document.body.appendChild(script);
  });
}

function renderProducts(list) {
  if (!list.length) {
    productsGrid.innerHTML = '<p class="message">لا توجد منتجات متاحة حاليًا.</p>';
    return;
  }

  productsGrid.innerHTML = list.map(product => {
    const image = imageURL(product.mainImage);
    const safeImage = escapeHTML(image);

    return `
      <article class="product-card">
        <img class="product-image"
          src="${safeImage || "https://placehold.co/600x400?text=ZONE"}"
          alt="${escapeHTML(product.name)}"
          onerror="this.onerror=null;this.src='https://placehold.co/600x400?text=ZONE'">

        <div class="product-content">
          <span class="product-number">#${escapeHTML(product.number)}</span>
          <h3 class="product-name">${escapeHTML(product.name)}</h3>
          <p class="product-description">
            ${escapeHTML(product.description || product.ingredients || "")}
          </p>

          <div class="product-bottom">
            <span class="product-price">${money(product.price)}</span>
            <button class="add-button"
              data-product-id="${escapeHTML(product.id)}">
              أضف للسلة
            </button>
          </div>
        </div>
      </article>
    `;
  }).join("");

  productsGrid.querySelectorAll(".add-button").forEach(button => {
    button.addEventListener("click", () => {
      addToCart(button.dataset.productId);
    });
  });
}

function addToCart(id) {
  const product = products.find(item => item.id === id);
  if (!product) return;

  const existing = cart.find(item => item.id === id);

  if (existing) {
    existing.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      number: product.number,
      name: product.name,
      price: Number(product.price),
      image: product.mainImage,
      quantity: 1
    });
  }

  saveCart();
  openCart();
}

function changeQuantity(id, amount) {
  const item = cart.find(product => product.id === id);
  if (!item) return;

  item.quantity += amount;

  if (item.quantity <= 0) {
    cart = cart.filter(product => product.id !== id);
  }

  saveCart();
}

function removeFromCart(id) {
  cart = cart.filter(item => item.id !== id);
  saveCart();
}

function renderCart() {
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  document.getElementById("cartCount").textContent = count;
  document.getElementById("cartTotal").textContent = money(total);

  const container = document.getElementById("cartItems");

  if (!cart.length) {
    container.innerHTML = '<p class="message">السلة فارغة حاليًا.</p>';
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="cart-item">
      <img src="${escapeHTML(item.image || "https://placehold.co/100x100?text=ZONE")}"
        onerror="this.onerror=null;this.src='https://placehold.co/100x100?text=ZONE'">

      <div class="cart-item-info">
        <strong>${escapeHTML(item.name)}</strong>
        <small>${money(item.price)}</small>

        <div class="quantity-controls">
          <button data-action="increase" data-id="${escapeHTML(item.id)}">+</button>
          <span>${item.quantity}</span>
          <button data-action="decrease" data-id="${escapeHTML(item.id)}">-</button>
          <button class="remove-button" data-action="remove"
            data-id="${escapeHTML(item.id)}">حذف</button>
        </div>
      </div>
    </div>
  `).join("");

  container.querySelectorAll("[data-action]").forEach(button => {
    button.addEventListener("click", () => {
      const { action, id } = button.dataset;

      if (action === "increase") changeQuantity(id, 1);
      if (action === "decrease") changeQuantity(id, -1);
      if (action === "remove") removeFromCart(id);
    });
  });
}

function openCart() {
  document.getElementById("cartPanel").classList.add("active");
  document.getElementById("overlay").classList.add("active");
}

function closeCart() {
  document.getElementById("cartPanel").classList.remove("active");
  document.getElementById("overlay").classList.remove("active");
}

document.getElementById("cartButton").addEventListener("click", openCart);
document.getElementById("closeCart").addEventListener("click", closeCart);
document.getElementById("overlay").addEventListener("click", closeCart);

document.getElementById("checkoutButton").addEventListener("click", () => {
  if (!cart.length) {
    alert("السلة فارغة.");
    return;
  }

  window.location.href = "checkout.html";
});

searchInput.addEventListener("input", () => {
  const query = searchInput.value.trim().toLowerCase();

  const filtered = products.filter(product =>
    String(product.name).toLowerCase().includes(query) ||
    String(product.number).toLowerCase().includes(query) ||
    String(product.ingredients).toLowerCase().includes(query)
  );

  renderProducts(filtered);
});

renderCart();
loadProducts();
