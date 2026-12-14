
/*
  رابط Web App المنشور من Google Apps Script
*/
const API_URL = "https://script.google.com/macros/s/AKfycbwiGVBrYhh6ufl_khDaKFP7RFosbmqCHtkrcMnByx0Qrgfl9GS-VQLjTkqKwD7-Sw/exec";

const form = document.getElementById("productForm");
const listElement = document.getElementById("productsList");
const searchInput = document.getElementById("searchInput");
const messageElement = document.getElementById("message");
const saveButton = document.getElementById("saveButton");

let products = [];
let searchTimer;

const imageFields = [
    {
        input: "imageMain",
        preview: "previewMain",
        name: "nameMain",
        key: "imageMain"
    },
    {
        input: "imageSecond",
        preview: "previewSecond",
        name: "nameSecond",
        key: "imageSecond"
    },
    {
        input: "imageThird",
        preview: "previewThird",
        name: "nameThird",
        key: "imageThird"
    }
];

/* الرسائل */

function showMessage(text, type = "success") {
    messageElement.textContent = text;
    messageElement.className = `message show ${type}`;

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

    setTimeout(() => {
        messageElement.classList.remove("show");
    }, 5000);
}

function checkApiUrl() {
    if (!API_URL || API_URL.includes("PASTE_YOUR")) {
        throw new Error(
            "ضع رابط Google Apps Script داخل متغير API_URL في ملف app.js أولاً."
        );
    }
}

/* الاتصال بـ Google Apps Script */

async function apiRequest(action, data = {}) {
    checkApiUrl();

    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify({
            action,
            ...data
        })
    });

    if (!response.ok) {
        throw new Error(`حدث خطأ في الاتصال (${response.status}).`);
    }

    const result = await response.json();

    if (!result.success) {
        throw new Error(result.message || "تعذر تنفيذ العملية.");
    }

    return result;
}

/* معالجة روابط صور Google Drive */

function getImageUrl(url) {
    if (!url) return "";

    return String(url)
        .trim()
        .replace(/&amp;/g, "&")
        .replace(/\\&/g, "&");
}

function getImageFallbackUrls(url) {
    const originalUrl = getImageUrl(url);

    const match = originalUrl.match(/[?&]id=([^&]+)/);
    const fileId = match
        ? match[1]
        : originalUrl.match(/\/d\/([^/]+)/)?.[1];

    if (!fileId) {
        return [originalUrl];
    }

    return [
        originalUrl,
        `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
        `https://lh3.googleusercontent.com/d/${fileId}`
    ];
}

function setImageWithFallback(img, url) {
    const urls = getImageFallbackUrls(url);

    img.dataset.imageUrls = JSON.stringify(urls);
    img.dataset.imageIndex = "0";

    img.src = urls[0];

    img.onerror = function () {
        const imageUrls = JSON.parse(
            this.dataset.imageUrls || "[]"
        );

        let index = Number(this.dataset.imageIndex || 0) + 1;

        if (index < imageUrls.length) {
            this.dataset.imageIndex = String(index);
            this.src = imageUrls[index];
        } else {
            this.onerror = null;

            if (this.classList.contains("product-thumb")) {
                this.outerHTML =
                    '<div class="product-thumb placeholder">🍽</div>';
            } else {
                this.parentElement.innerHTML =
                    '<span>⚠</span><small>تعذر عرض الصورة</small>';
            }
        }
    };
}

/* عرض المنتجات */

async function loadProducts(search = "") {
    listElement.innerHTML =
        '<div class="empty-state">جاري تحميل المنتجات...</div>';

    try {
        const result = await apiRequest("list", {
            search
        });

        products = result.data || [];

        renderProducts(products);

    } catch (error) {
        listElement.innerHTML =
            `<div class="empty-state">${escapeHtml(error.message)}</div>`;

        showMessage(error.message, "error");
    }
}

/* إنشاء قائمة المنتجات */

function renderProducts(items) {
    document.getElementById("productsCount").textContent =
        `${items.length} منتج`;

    if (!items.length) {
        listElement.innerHTML =
            '<div class="empty-state">لا توجد منتجات مطابقة للبحث.</div>';

        return;
    }

    listElement.innerHTML = items.map(product => {
        const image = product.imageMain
            ? `<img
                class="product-thumb"
                src="${escapeAttribute(getImageUrl(product.imageMain))}"
                alt="${escapeAttribute(product.name || "صورة المنتج")}"
                loading="lazy"
                data-product-image="true"
              >`
            : '<div class="product-thumb placeholder">🍽</div>';

        return `
            <article class="product-card">

                ${image}

                <div class="product-info">

                    <h3>${escapeHtml(product.name)}</h3>

                    <div class="product-meta">
                        رقم المنتج: ${escapeHtml(product.number)}
                    </div>

                    <div class="product-meta">
                        ${escapeHtml(product.ingredients || "")}
                    </div>

                    <div class="product-price">
                        ${formatPrice(product.price)} جنيه
                    </div>

                </div>

                <div class="product-actions">

                    <button
                        class="icon-btn edit-btn"
                        type="button"
                        title="تعديل"
                        data-edit="${escapeAttribute(product.id)}"
                    >✎</button>

                    <button
                        class="icon-btn delete-btn"
                        type="button"
                        title="حذف"
                        data-delete="${escapeAttribute(product.id)}"
                    >×</button>

                </div>

            </article>
        `;
    }).join("");

    // تفعيل عرض الصور بعد إنشاء عناصر المنتجات
    listElement.querySelectorAll("[data-product-image]").forEach(img => {
        setImageWithFallback(img, img.getAttribute("src"));
    });
}

/* تنسيق السعر */

function formatPrice(value) {
    return Number(value || 0).toLocaleString("ar-EG", {
        maximumFractionDigits: 2
    });
}

/* حماية النصوص المعروضة */

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function escapeAttribute(value) {
    return escapeHtml(value);
}

/* معاينة الصور */

function resetImagePreview(field) {
    const preview = document.getElementById(field.preview);

    preview.innerHTML =
        "<span>＋</span><small>اختر صورة</small>";

    document.getElementById(field.name).textContent =
        "لم يتم اختيار صورة";
}

function showImagePreview(field, file) {
    const preview = document.getElementById(field.preview);
    const url = URL.createObjectURL(file);

    preview.innerHTML =
        `<img src="${url}" alt="معاينة الصورة">`;

    document.getElementById(field.name).textContent =
        file.name;
}

imageFields.forEach(field => {
    document.getElementById(field.input).addEventListener(
        "change",
        event => {
            const file = event.target.files[0];

            if (!file) return;

            if (!file.type.startsWith("image/")) {
                event.target.value = "";

                showMessage(
                    "الملف المختار ليس صورة.",
                    "error"
                );

                return;
            }

            if (file.size > 5 * 1024 * 1024) {
                event.target.value = "";

                showMessage(
                    "حجم الصورة يجب ألا يزيد عن 5 ميجابايت.",
                    "error"
                );

                return;
            }

            showImagePreview(field, file);
        }
    );
});

/* تحويل الصور إلى Base64 */

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            resolve({
                name: file.name,
                mimeType: file.type,
                base64: String(reader.result).split(",")[1]
            });
        };

        reader.onerror = () => {
            reject(new Error("تعذرت قراءة الصورة."));
        };

        reader.readAsDataURL(file);
    });
}

/* جمع الصور المختارة */

async function collectImages() {
    const result = {};

    for (const field of imageFields) {
        const file = document.getElementById(field.input).files[0];

        if (file) {
            result[field.key] = await fileToBase64(file);
        }
    }

    return result;
}

/* تجهيز المنتج للتعديل */

function startEdit(id) {
    const product = products.find(
        item => String(item.id) === String(id)
    );

    if (!product) return;

    document.getElementById("editId").value =
        product.id;

    document.getElementById("productNumber").value =
        product.number || "";

    document.getElementById("productName").value =
        product.name || "";

    document.getElementById("productPrice").value =
        product.price ?? "";

    document.getElementById("productIngredients").value =
        product.ingredients || "";

    document.getElementById("productDescription").value =
        product.description || "";

    imageFields.forEach(field => {
        const url = getImageUrl(product[field.key] || "");
        const preview = document.getElementById(field.preview);

        document.getElementById(field.input).value = "";

        if (url) {
            preview.innerHTML =
                `<img src="${escapeAttribute(url)}" alt="صورة المنتج">`;

            const img = preview.querySelector("img");
            setImageWithFallback(img, url);

            document.getElementById(field.name).textContent =
                "الصورة الحالية محفوظة";
        } else {
            resetImagePreview(field);
        }
    });

    document.getElementById("formTitle").textContent =
        "تعديل المنتج";

    saveButton.textContent =
        "حفظ التعديلات";

    document.getElementById("cancelEdit")
        .classList.remove("hidden");

    document.getElementById("productNumber").focus();

    document.querySelector(".form-panel").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

/* تفريغ النموذج */

function clearForm() {
    form.reset();

    document.getElementById("editId").value = "";

    imageFields.forEach(resetImagePreview);

    document.getElementById("formTitle").textContent =
        "إضافة منتج جديد";

    saveButton.textContent =
        "حفظ المنتج";

    document.getElementById("cancelEdit")
        .classList.add("hidden");
}

/* إضافة أو تعديل منتج */

form.addEventListener("submit", async event => {
    event.preventDefault();

    const id = document.getElementById("editId").value;

    const product = {
        id,

        number: document.getElementById("productNumber")
            .value.trim(),

        name: document.getElementById("productName")
            .value.trim(),

        price: document.getElementById("productPrice")
            .value,

        ingredients: document.getElementById("productIngredients")
            .value.trim(),

        description: document.getElementById("productDescription")
            .value.trim()
    };

    if (
        !product.number ||
        !product.name ||
        !product.ingredients ||
        product.price === ""
    ) {
        showMessage(
            "رقم المنتج والاسم والسعر والمكونات حقول إجبارية.",
            "error"
        );

        return;
    }

    if (
        !Number.isFinite(Number(product.price)) ||
        Number(product.price) < 0
    ) {
        showMessage(
            "اكتب سعراً صحيحاً لا يقل عن صفر.",
            "error"
        );

        return;
    }

    saveButton.disabled = true;

    saveButton.textContent = id
        ? "جاري حفظ التعديلات..."
        : "جاري الحفظ...";

    try {
        const images = await collectImages();

        const action = id ? "update" : "add";

        await apiRequest(action, {
            product: {
                ...product,
                ...images
            }
        });

        showMessage(
            id
                ? "تم تعديل المنتج بنجاح."
                : "تمت إضافة المنتج بنجاح."
        );

        clearForm();

        await loadProducts(searchInput.value.trim());

    } catch (error) {
        showMessage(error.message, "error");

    } finally {
        saveButton.disabled = false;

        saveButton.textContent =
            document.getElementById("editId").value
                ? "حفظ التعديلات"
                : "حفظ المنتج";
    }
});

/* أزرار تعديل وحذف المنتجات */

listElement.addEventListener("click", async event => {
    const editButton = event.target.closest("[data-edit]");
    const deleteButton = event.target.closest("[data-delete]");

    if (editButton) {
        startEdit(editButton.dataset.edit);
        return;
    }

    if (deleteButton) {
        const id = deleteButton.dataset.delete;

        const product = products.find(
            item => String(item.id) === String(id)
        );

        if (
            !product ||
            !confirm(`هل تريد حذف المنتج "${product.name}"؟`)
        ) {
            return;
        }

        deleteButton.disabled = true;

        try {
            await apiRequest("delete", { id });

            if (
                document.getElementById("editId").value === id
            ) {
                clearForm();
            }

            showMessage("تم حذف المنتج بنجاح.");

            await loadProducts(searchInput.value.trim());

        } catch (error) {
            showMessage(error.message, "error");

            deleteButton.disabled = false;
        }
    }
});

/* البحث */

searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);

    searchTimer = setTimeout(() => {
        loadProducts(searchInput.value.trim());
    }, 300);
});

/* تحديث القائمة */

document.getElementById("refreshButton").addEventListener(
    "click",
    () => loadProducts(searchInput.value.trim())
);

/* تفريغ الحقول */

document.getElementById("resetForm").addEventListener(
    "click",
    clearForm
);

/* إلغاء التعديل */

document.getElementById("cancelEdit").addEventListener(
    "click",
    clearForm
);

/* تحميل المنتجات عند فتح الصفحة */

loadProducts();
