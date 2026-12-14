
/* =========================
   CONFIGURATION
========================= */

const CONFIG = {
    SPREADSHEET_ID: "1Zr-COgmtefu55nXgQJFWnrDVu1lFWfPmPOUEw20tGFY",
    SHEET_NAME: "products",
    CART_KEY: "ZONE_CART"
};

const CART_KEY = CONFIG.CART_KEY;

let products = [];
let cart = JSON.parse(localStorage.getItem(CART_KEY) || "[]");


/* =========================
   ELEMENTS
========================= */

const productsGrid = document.getElementById("productsGrid");
const loading = document.getElementById("loading");
const errorMessage = document.getElementById("errorMessage");
const searchInput = document.getElementById("searchInput");


/* =========================
   HELPERS
========================= */

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function formatMoney(value) {
    return `${Number(value || 0).toLocaleString("ar-EG")} جنيه`;
}

function getImageURL(url) {
    return String(url || "").trim();
}

function getCellValue(row, index) {
    if (index < 0) return "";

    const cell = row.c?.[index];

    return cell?.f || cell?.v || "";
}


/* =========================
   GOOGLE SHEETS JSONP
========================= */

function loadProductsFromSheet() {
    loading.classList.remove("hidden");
    errorMessage.classList.add("hidden");

    const url = new URL(
        `https://docs.google.com/spreadsheets/d/${CONFIG.SPREADSHEET_ID}/gviz/tq`
    );

    url.searchParams.set("tqx", "out:json");
    url.searchParams.set("sheet", CONFIG.SHEET_NAME);

    const callbackName =
        "zoneSheetCallback_" + Date.now();

    const script = document.createElement("script");

    const timeout = setTimeout(() => {
        cleanup();

        showError(
            "انتهت مهلة الاتصال. تأكد من إتاحة قراءة ملف Google Sheets."
        );
    }, 20000);

    function cleanup() {
        clearTimeout(timeout);

        delete window.google?.visualization?.Query?.setResponse;

        script.remove();
    }

    window.google = window.google || {};
    window.google.visualization =
        window.google.visualization || {};
    window.google.visualization.Query =
        window.google.visualization.Query || {};

    window.google.visualization.Query.setResponse = response => {
        cleanup();

        try {
            if (response.status === "error") {
                throw new Error(
                    response.errors?.[0]?.detailed_message ||
                    "تعذر قراءة بيانات المنتجات."
                );
            }

            products = convertSheetData(response.table);

            renderProducts(products);
            loading.classList.add("hidden");

        } catch (error) {
            showError(error.message);
        }
    };

    script.onerror = () => {
        cleanup();

        showError(
            "فشل تحميل البيانات من Google Sheets."
        );
    };

    script.src = url.toString();
    script.dataset.callback = callbackName;

    document.body.appendChild(script);
}


/* =========================
   CONVERT SHEET DATA
========================= */

function convertSheetData(table) {
    if (!table || !table.cols || !table.rows) {
        throw new Error("بيانات الشيت غير صحيحة.");
    }

    const headers = table.cols.map(column =>
        String(column.label || "").trim()
    );

    const columnIndex = {
        id: headers.indexOf("ID"),
        number: headers.indexOf("ProductNumber"),
        name: headers.indexOf("ProductName"),
        price: headers.indexOf("Price"),
        ingredients: headers.indexOf("Ingredients"),
        description: headers.indexOf("Description"),
        mainImage: headers.indexOf("MainImage"),
        secondImage: headers.indexOf("SecondImage"),
        thirdImage: headers.indexOf("ThirdImage")
    };

    const requiredColumns = [
        "id",
        "number",
        "name",
        "price"
    ];

    requiredColumns.forEach(key => {
        if (columnIndex[key] === -1) {
            throw new Error(
                `العمود ${key} غير موجود في الشيت.`
            );
        }
    });

    return table.rows
        .map(row => ({
            id: String(getCellValue(row, columnIndex.id)),
            number: String(getCellValue(row, columnIndex.number)),
            name: String(getCellValue(row, columnIndex.name)),
            price: Number(
                String(getCellValue(row, columnIndex.price))
                    .replace(/,/g, "")
            ),
            ingredients: String(
                getCellValue(row, columnIndex.ingredients)
            ),
            description: String(
                getCellValue(row, columnIndex.description)
            ),
            mainImage: String(
                getCellValue(row, columnIndex.mainImage)
            ),
            secondImage: String(
                getCellValue(row, columnIndex.secondImage)
            ),
            thirdImage: String(
                getCellValue(row, columnIndex.thirdImage)
            )
        }))
        .filter(product =>
            product.id &&
            product.name &&
            Number.isFinite(product.price)
        );
}


/* =========================
   RENDER PRODUCTS
========================= */

function renderProducts(list) {
    if (!list.length) {
        productsGrid.innerHTML = `
            <p class="message">
                لا توجد منتجات متاحة حاليًا.
            </p>
        `;

        return;
    }

    productsGrid.innerHTML = list.map(product => {
        const image = getImageURL(product.mainImage);

        return `
            <article class="product-card">

                <img
                    class="product-image"
                    src="${escapeHTML(image || "https://placehold.co/600x400?text=ZONE")}"
                    alt="${escapeHTML(product.name)}"
                    loading="lazy"
                    onerror="this.onerror=null;this.src='https://placehold.co/600x400?text=ZONE'"
                >

                <div class="product-content">

                    <span class="product-number">
                        #${escapeHTML(product.number)}
                    </span>

                    <h3 class="product-name">
                        ${escapeHTML(product.name)}
                    </h3>

                    <p class="product-description">
                        ${escapeHTML(product.description)}
                    </p>

                    <p class="product-ingredients">
                        ${escapeHTML(product.ingredients)}
                    </p>

                    <div class="product-bottom">

                        <span class="product-price">
                            ${formatMoney(product.price)}
                        </span>

                        <button
                            class="add-button"
                            data-product-id="${escapeHTML(product.id)}"
                        >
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


/* =========================
   CART
========================= */

function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    renderCart();
}

function addToCart(id) {
    const product = products.find(item => item.id === id);

    if (!product) return;

    const existing = cart.find(item => item.id === id);

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({
            id: product.id,
            number: product.number,
            name: product.name,
            price: product.price,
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


/* =========================
   RENDER CART
========================= */

function renderCart() {
    const count = cart.reduce(
        (sum, item) => sum + item.quantity,
        0
    );

    const total = cart.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    document.getElementById("cartCount").textContent = count;

    document.getElementById("cartTotal").textContent =
        formatMoney(total);

    const container = document.getElementById("cartItems");

    if (!cart.length) {
        container.innerHTML = `
            <p class="message">
                السلة فارغة حاليًا.
            </p>
        `;

        return;
    }

    container.innerHTML = cart.map(item => `
        <div class="cart-item">

            <img
                src="${escapeHTML(item.image || "https://placehold.co/100x100?text=ZONE")}"
                alt="${escapeHTML(item.name)}"
                onerror="this.onerror=null;this.src='https://placehold.co/100x100?text=ZONE'"
            >

            <div class="cart-item-info">

                <strong>${escapeHTML(item.name)}</strong>

                <small>${formatMoney(item.price)}</small>

                <div class="quantity-controls">

                    <button data-action="increase"
                        data-id="${escapeHTML(item.id)}">+</button>

                    <span>${item.quantity}</span>

                    <button data-action="decrease"
                        data-id="${escapeHTML(item.id)}">-</button>

                    <button
                        class="remove-button"
                        data-action="remove"
                        data-id="${escapeHTML(item.id)}"
                    >
                        حذف
                    </button>

                </div>

            </div>

        </div>
    `).join("");

    container.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => {
            const id = button.dataset.id;
            const action = button.dataset.action;

            if (action === "increase") changeQuantity(id, 1);
            if (action === "decrease") changeQuantity(id, -1);
            if (action === "remove") removeFromCart(id);
        });
    });
}


/* =========================
   CART PANEL
========================= */

function openCart() {
    document.getElementById("cartPanel")
        .classList.add("active");

    document.getElementById("overlay")
        .classList.add("active");
}

function closeCart() {
    document.getElementById("cartPanel")
        .classList.remove("active");

    document.getElementById("overlay")
        .classList.remove("active");
}

document.getElementById("cartButton")
    .addEventListener("click", openCart);

document.getElementById("closeCart")
    .addEventListener("click", closeCart);

document.getElementById("overlay")
    .addEventListener("click", closeCart);


/* =========================
   SEARCH
========================= */

searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim().toLowerCase();

    const filtered = products.filter(product => {
        return (
            product.name.toLowerCase().includes(query) ||
            product.number.toLowerCase().includes(query) ||
            product.ingredients.toLowerCase().includes(query)
        );
    });

    renderProducts(filtered);
});


/* =========================
   CHECKOUT
========================= */

document.getElementById("checkoutButton")
    .addEventListener("click", () => {

        if (!cart.length) {
            alert("السلة فارغة.");
            return;
        }

        // صفحة checkout.html يجب أن تكون داخل فولدر HTML نفسه.
        window.location.href = "checkout.html";
    });


/* =========================
   ERROR
========================= */

function showError(message) {
    loading.classList.add("hidden");

    errorMessage.textContent = message;
    errorMessage.classList.remove("hidden");
}


/* =========================
   START
========================= */

renderCart();
loadProductsFromSheet();
