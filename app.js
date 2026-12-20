// رابط الـ Worker الخاص بك
const WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";

// حفظ قائمة المتابعة في localStorage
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

// تحديث واجهة الصفحة
function renderWatchList() {
  const listEl = document.getElementById("watchList");
  const countEl = document.getElementById("watchCount");

  if (!listEl) return;

  if (watchList.length === 0) {
    listEl.innerHTML = `<div class="empty">لم تضف أي سهم حتى الآن.</div>`;
  } else {
    listEl.innerHTML = watchList
      .map((ticker) => `<span class="chip">${ticker}</span>`)
      .join("");
  }

  if (countEl) countEl.textContent = watchList.length;
}

// إضافة سهم
async function addTicker(ticker) {
  if (!ticker) return alert("أدخل رمز السهم");
  if (watchList.includes(ticker)) return alert("الرمز موجود مسبقاً");

  try {
    const cik = await fetchCIK(ticker);
    watchList.push(ticker);
    localStorage.setItem("watchList", JSON.stringify(watchList));
    renderWatchList();

    // جلب البيانات المالية وعرضها
    const financials = await fetchFinancials(cik);
    const filings = await fetchFilings(cik);

    console.log("CIK:", cik);
    console.log("الإفصاحات:", filings.filings.recent.form);
    console.log("الإيرادات:", financials.facts["us-gaap"]?.Revenues);
  } catch (err) {
    console.error(err);
    alert("لم يتم العثور على الرمز أو حدث خطأ");
  }
}

// ربط زر الإضافة
document.addEventListener("DOMContentLoaded", () => {
  const addBtn = document.getElementById("addBtn") || document.querySelector("button");
  const input = document.querySelector("input");

  if (addBtn && input) {
    addBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      const ticker = input.value.trim().toUpperCase();
      await addTicker(ticker);
      input.value = "";
    });
  }

  // زر مسح القائمة
  const clearBtn = document.getElementById("clearList");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      watchList = [];
      localStorage.setItem("watchList", "[]");
      renderWatchList();
    });
  }

  renderWatchList();
});
