const SHEETS = {
  products: "1Zr-COgmtefu55nXgQJFWnrDVu1lFWfPmPOUEw20tGFY",
  offers:   "1wF2H7xOHYxc76Bcr46njqtHoWND_ABqoaT7vqOym4K8",
  orders:   "1oI6ge8ZVPZllj6C21pqjLM8zUcOp2OKxFp96s88VqKk"
};

const statusEl = document.getElementById("reportsStatus");
const contentEl = document.getElementById("reportsContent");
const refreshBtn = document.getElementById("refreshReportsBtn");

function normalizeText(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();
}

function toNumber(value) {
  if (typeof value === "number" && !Number.isNaN(value)) return value;
  const cleaned = String(value ?? "").replace(/[^\d.-]/g, "");
  const num = parseFloat(cleaned);
  return Number.isNaN(num) ? 0 : num;
}

function toBool(value) {
  if (value === true) return true;
  if (value === false || value == null) return false;
  const s = String(value).trim().toLowerCase();
  return s === "true" || s === "1" || s === "yes" || s === "نعم";
}

function isRejectedStatus(row) {
  const fields = [
    row.statusReceived,
    row.statusPreparing,
    row.statusDelivering,
    row.statusDelivered
  ];
  const hasRejectWord = fields.some((v) => {
    const s = String(v ?? "").toLowerCase();
    return s.includes("reject") || s.includes("مرفوض") || s.includes("ملغي") || s.includes("cancel");
  });
  return hasRejectWord || !toBool(row.statusReceived);
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function fetchSheetRows(sheetId) {
  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP_${res.status}`);

  const text = await res.text();
  const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);/);
  if (!match) throw new Error("INVALID_GVIZ_RESPONSE");

  const json = JSON.parse(match[1]);
  const cols = (json.table.cols || []).map((c) => (c.label || "").trim());
  const rows = json.table.rows || [];

  return rows.map((r) => {
    const obj = {};
    cols.forEach((col, i) => {
      if (!col) return;
      const cell = r.c?.[i];
      obj[col] = cell ? (cell.f ?? cell.v ?? "") : "";
    });
    return obj;
  }).filter((row) => Object.values(row).some((v) => String(v ?? "").trim() !== ""));
}

/* تفكيك عمود items مثل: "برجر × 3 = 165 ج.م" */
function parseOrderItems(itemsText) {
  if (!itemsText) return [];
  const lines = String(itemsText)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  return lines.map((line) => {
    const regex = /^(.+?)\s*[×xX*]\s*(\d+(?:\.\d+)?)\s*(?:=\s*([\d.,]+))?/;
    const match = line.match(regex);
    if (!match) return { name: line, qty: 1, total: 0 };
    return {
      name: match[1].trim(),
      qty: toNumber(match[2]) || 1,
      total: toNumber(match[3])
    };
  });
}

function buildReports(products, offers, orders) {
  const productMap = new Map();
  products.forEach((p) => {
    const name = String(p.name || "").trim();
    if (!name) return;
    productMap.set(normalizeText(name), {
      id: p.id || "—",
      name,
      price: toNumber(p.price),
      qty: 0,
      ordersCount: 0,
      revenue: 0
    });
  });

  const offerMap = new Map();
  offers.forEach((o) => {
    const name = String(o.name || "").trim();
    if (!name) return;
    offerMap.set(normalizeText(name), {
      id: o.offer_id || "—",
      name,
      priceInside: toNumber(o.price_inside),
      qty: 0,
      ordersCount: 0,
      revenue: 0
    });
  });

  let deliveredCount = 0;
  let receivedOnlyCount = 0;
  let rejectedCount = 0;
  let inProgressCount = 0;
  let totalRevenue = 0;

  orders.forEach((order) => {
    const received = toBool(order.statusReceived);
    const preparing = toBool(order.statusPreparing);
    const delivering = toBool(order.statusDelivering);
    const delivered = toBool(order.statusDelivered);
    const rejected = isRejectedStatus(order);

    if (rejected) {
      rejectedCount++;
    } else if (delivered) {
      deliveredCount++;
    } else if (received && !preparing && !delivering && !delivered) {
      receivedOnlyCount++;
    } else {
      inProgressCount++;
    }

    if (!rejected) {
      totalRevenue += toNumber(order.totalPrice);
    }

    const parsedItems = parseOrderItems(order.items);
    const seenProductsInOrder = new Set();
    const seenOffersInOrder = new Set();

    parsedItems.forEach((item) => {
      const key = normalizeText(item.name);

      if (offerMap.has(key)) {
        const entry = offerMap.get(key);
        entry.qty += item.qty;
        entry.revenue += item.total || item.qty * entry.priceInside;
        if (!seenOffersInOrder.has(key)) {
          entry.ordersCount++;
          seenOffersInOrder.add(key);
        }
      } else if (productMap.has(key)) {
        const entry = productMap.get(key);
        entry.qty += item.qty;
        entry.revenue += item.total || item.qty * entry.price;
        if (!seenProductsInOrder.has(key)) {
          entry.ordersCount++;
          seenProductsInOrder.add(key);
        }
      }
    });
  });

  const productStats = Array.from(productMap.values()).sort((a, b) => b.qty - a.qty);
  const offerStats = Array.from(offerMap.values()).sort((a, b) => b.qty - a.qty);

  return {
    totalOrders: orders.length,
    deliveredCount,
    receivedOnlyCount,
    rejectedCount,
    inProgressCount,
    totalRevenue,
    productStats,
    offerStats,
    topProduct: productStats[0] && productStats[0].qty > 0 ? productStats[0] : null,
    topOffer: offerStats[0] && offerStats[0].qty > 0 ? offerStats[0] : null
  };
}

function renderHighlight(el, item, labelUnit) {
  if (!item) {
    el.innerHTML = `<p class="empty-note">لا توجد طلبات مسجلة حتى الآن.</p>`;
    return;
  }
  el.innerHTML = `
    <div class="highlight-title">${escapeHtml(item.name)}</div>
    <div class="highlight-meta">
      <span class="meta-chip">الكمية المطلوبة: ${item.qty} ${labelUnit}</span>
      <span class="meta-chip">عدد الطلبات: ${item.ordersCount}</span>
      <span class="meta-chip">المبيعات: ${item.revenue.toLocaleString("en-US")} ج.م</span>
    </div>
  `;
}

function renderReports(data) {
  document.getElementById("kpiTotalOrders").textContent = data.totalOrders;
  document.getElementById("kpiDelivered").textContent = data.deliveredCount;
  document.getElementById("kpiReceivedOnly").textContent = data.receivedOnlyCount;
  document.getElementById("kpiRejected").textContent = data.rejectedCount;
  document.getElementById("kpiRevenue").textContent = `${data.totalRevenue.toLocaleString("en-US")} ج.م`;

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  document.getElementById("kpiLastUpdated").textContent = `آخر تحديث: ${hh}:${mm}`;

  renderHighlight(document.getElementById("topProductBox"), data.topProduct, "قطعة");
  renderHighlight(document.getElementById("topOfferBox"), data.topOffer, "مرة");

  document.getElementById("productsCountBadge").textContent = `${data.productStats.length} منتج`;
  document.getElementById("productsReportBody").innerHTML = data.productStats.length
    ? data.productStats.map((p) => `
        <tr>
          <td>${escapeHtml(p.id)}</td>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${p.price} ج.م</td>
          <td>${p.qty}</td>
          <td>${p.ordersCount}</td>
          <td>${p.revenue.toLocaleString("en-US")} ج.م</td>
        </tr>
      `).join("")
    : `<tr><td colspan="6" class="empty-note">لا توجد منتجات مسجلة.</td></tr>`;

  document.getElementById("offersCountBadge").textContent = `${data.offerStats.length} عرض`;
  document.getElementById("offersReportBody").innerHTML = data.offerStats.length
    ? data.offerStats.map((o) => `
        <tr>
          <td>${escapeHtml(o.id)}</td>
          <td><strong>${escapeHtml(o.name)}</strong></td>
          <td>${o.priceInside} ج.م</td>
          <td>${o.qty}</td>
          <td>${o.ordersCount}</td>
          <td>${o.revenue.toLocaleString("en-US")} ج.م</td>
        </tr>
      `).join("")
    : `<tr><td colspan="6" class="empty-note">لا توجد عروض مسجلة.</td></tr>`;

  const total = data.totalOrders || 1;
  const rows = [
    { label: "تم تسليمها بالكامل", count: data.deliveredCount, cls: "fill-success" },
    { label: "قيد التجهيز / التوصيل", count: data.inProgressCount, cls: "fill-accent" },
    { label: "تم استلامها فقط (متوقفة عند المرحلة الأولى)", count: data.receivedOnlyCount, cls: "fill-warning" },
    { label: "طلبات مرفوضة", count: data.rejectedCount, cls: "fill-danger" }
  ];

  document.getElementById("statusBreakdownGrid").innerHTML = rows.map((r) => {
    const pct = Math.round((r.count / total) * 100);
    return `
      <div class="status-bar-row">
        <div class="status-bar-head">
          <span>${r.label}</span>
          <span>${r.count} طلب (${pct}%)</span>
        </div>
        <div class="status-bar-track">
          <div class="status-bar-fill ${r.cls}" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }).join("");
}

async function loadReports() {
  statusEl.classList.remove("hidden");
  statusEl.textContent = "جاري سحب البيانات من جداول Google Sheets وتحليل التقارير...";
  contentEl.classList.add("hidden");
  refreshBtn.disabled = true;

  try {
    const [products, offers, orders] = await Promise.all([
      fetchSheetRows(SHEETS.products),
      fetchSheetRows(SHEETS.offers),
      fetchSheetRows(SHEETS.orders)
    ]);

    const data = buildReports(products, offers, orders);
    renderReports(data);

    statusEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
  } catch (err) {
    console.error("Reports error:", err);
    statusEl.textContent = "تعذر تحميل التقارير — تأكد أن الشيتات الثلاثة متاحة للمشاهدة (Anyone with the link).";
  } finally {
    refreshBtn.disabled = false;
  }
}

refreshBtn.addEventListener("click", loadReports);
loadReports();

