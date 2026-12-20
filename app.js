// رابط الـ Worker الخاص بك
const WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";

// قائمة المتابعة محفوظة محلياً
let watchList = JSON.parse(localStorage.getItem("watchList") || "[]");

// دالة لجلب الـ CIK من رمز السهم
async function fetchCIK(ticker) {
  const res = await fetch(`${WORKER_URL}?path=/files/company_tickers.json`);
  const data = await res.json();
  
  for (const key in data) {
    if (data[key].ticker === ticker.toUpperCase()) {
      return String(data[key].cik_str).padStart(10, "0");
    }
  }
  throw new Error("الرمز غير موجود");
}

// دالة لجلب الإفصاحات
async function fetchFilings(cik) {
  const res = await fetch(`${WORKER_URL}?path=/submissions/CIK${cik}.json`);
  return res.json();
}

// دالة لجلب البيانات المالية
async function fetchFinancials(cik) {
  const res = await fetch(`${WORKER_URL}?path=/api/xbrl/companyfacts/CIK${cik}.json`);
  return res.json();
}

// تحديث قائمة المتابعة في الصفحة
function renderWatchList() {
  const listEl = document.getElementById("watchList");
  const countEl = document.getElementById("watchCount");

  if (!listEl) return;

  if (watchList.length === 0) {
    listEl.className = "empty";
    listEl.innerHTML = "لم تضف أي سهم حتى الآن.";
  } else {
    listEl.className = "";
    listEl.innerHTML = watchList
      .map((ticker) => `<span class="chip">${ticker}</span>`)
      .join("");
  }

  if (countEl) countEl.textContent = watchList.length;
}

// عرض البيانات داخل الصفحة
function renderResults(ticker, cik, financials, filings) {
  const analysisEl = document.getElementById("analysisResults");
  const filingsEl = document.getElementById("filingsResults");

  if (analysisEl) {
    const revenue = financials.facts["us-gaap"]?.Revenues?.units?.USD?.[0]?.val || "غير متوفر";
    analysisEl.innerHTML = `
      <p><strong>الرمز:</strong> ${ticker}</p>
      <p><strong>CIK:</strong> ${cik}</p>
      <p><strong>الإيرادات (أحدث قيمة):</strong> ${revenue}</p>
    `;
  }

  if (filingsEl) {
    const recent = filings.filings.recent;
    // فلترة الإفصاحات المهمة فقط
    const importantForms = ["10-K", "10-Q", "8-K"];
    const filtered = [];

    for (let i = 0; i < recent.form.length; i++) {
      if (importantForms.includes(recent.form[i])) {
        filtered.push({
          form: recent.form[i],
          date: recent.filingDate[i],
        });
        if (filtered.length >= 5) break;
      }
    }

    if (filtered.length === 0) {
      filingsEl.innerHTML = `<p>لا توجد إفصاحات رئيسية حديثة (10-K / 10-Q / 8-K).</p>`;
    } else {
      const rows = filtered
        .map((item) => `<li><strong>${item.form}</strong> — ${item.date}</li>`)
        .join("");
      filingsEl.innerHTML = `
        <p><strong>آخر 5 إفصاحات رئيسية:</strong></p>
        <ul style="margin: 6px 0 0 20px; padding: 0;">${rows}</ul>
      `;
    }
}

// إضافة سهم
async function addTicker(ticker) {
  const msgEl = document.getElementById("searchMessage");

  if (!ticker) {
    if (msgEl) msgEl.textContent = "أدخل رمز السهم أولاً.";
    return;
  }

  if (watchList.includes(ticker)) {
    if (msgEl) msgEl.textContent = "الرمز موجود مسبقاً في قائمة المتابعة.";
    return;
  }

  try {
    if (msgEl) msgEl.textContent = "جاري جلب البيانات...";

    const cik = await fetchCIK(ticker);
    const financials = await fetchFinancials(cik);
    const filings = await fetchFilings(cik);

    watchList.push(ticker);
    localStorage.setItem("watchList", JSON.stringify(watchList));
    renderWatchList();
    renderResults(ticker, cik, financials, filings);

    console.log("CIK:", cik);
    console.log("آخر إفصاحات:", filings.filings.recent.form);
    console.log("الإيرادات:", financials.facts["us-gaap"]?.Revenues);

    if (msgEl) msgEl.textContent = `تم جلب البيانات بنجاح لـ ${ticker}.`;
  } catch (err) {
    console.error(err);
    if (msgEl) msgEl.textContent = "لم يتم العثور على الرمز أو حدث خطأ.";
  }
}

// ربط الأحداث عند تحميل الصفحة
document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("searchForm");
  const input = document.getElementById("ticker");

  if (form && input) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ticker = input.value.trim().toUpperCase();
      await addTicker(ticker);
      input.value = "";
    });
  }

  const clearBtn = document.getElementById("clearList");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      watchList = [];
      localStorage.setItem("watchList", "[]");
      renderWatchList();
      const msgEl = document.getElementById("searchMessage");
      if (msgEl) msgEl.textContent = "تم مسح قائمة المتابعة.";
    });
  }

  renderWatchList();
});
