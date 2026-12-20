// رابط الـ Worker
const WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";
const YAHOO_URL = `${WORKER_URL}/yahoo`;

let watchList = JSON.parse(localStorage.getItem("watchList") || "[]");

// جلب الـ CIK
async function fetchCIK(ticker) {
  const res = await fetch(`${WORKER_URL}?path=/files/company_tickers.json`);
  const data = await res.json();
  for (const key in data) {
    if (data[key].ticker.toUpperCase() === ticker.toUpperCase()) {
      return String(data[key].cik_str).padStart(10, "0");
    }
  }
  throw new Error("الرمز غير موجود");
}

// جلب الإفصاحات
async function fetchFilings(cik) {
  const res = await fetch(`${WORKER_URL}?path=/submissions/CIK${cik}.json`);
  return res.json();
}

// جلب البيانات المالية
async function fetchFinancials(cik) {
  const res = await fetch(`${WORKER_URL}?path=/api/xbrl/companyfacts/CIK${cik}.json`);
  return res.json();
}

// 🔥 جلب السعر اللحظي من Yahoo عبر الـ Worker
async function fetchQuote(ticker) {
  const res = await fetch(`${YAHOO_URL}?symbol=${ticker}`);
  if (!res.ok) throw new Error("فشل جلب السعر");
  const data = await res.json();
  const meta = data.chart?.result?.[0]?.meta;
  if (!meta) throw new Error("لا توجد بيانات سعر");

  return {
    price: meta.regularMarketPrice,
    prevClose: meta.chartPreviousClose,
    change: meta.regularMarketPrice - meta.chartPreviousClose,
    changePercent: ((meta.regularMarketPrice - meta.chartPreviousClose) / meta.chartPreviousClose) * 100,
    volume: meta.regularMarketVolume,
    currency: meta.currency,
  };
}

function formatNumber(num) {
  if (num === undefined || num === null) return "غير متوفر";
  const n = Number(num);
  if (isNaN(n)) return num;
  if (Math.abs(n) >= 1e12) return (n / 1e12).toFixed(2) + "T";
  if (Math.abs(n) >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return n.toString();
}

// تحديث الشريط العلوي
function setConnectedStatus() {
  const statusEl = document.querySelector(".topbar .status");
  if (statusEl) {
    statusEl.innerHTML = `<i style="background:#22c55e; display:inline-block; width:8px; height:8px; border-radius:50%; margin-left:6px;"></i> متصل بـ SEC EDGAR و Yahoo`;
  }
}

// تحديث قائمة المتابعة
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
      .map((ticker) => `<span class="chip" data-ticker="${ticker}" style="cursor:pointer; display:inline-block; padding:4px 10px; margin:4px; background:#2563eb; color:#fff; border-radius:999px;">${ticker}</span>`)
      .join("");

    listEl.querySelectorAll(".chip").forEach((chip) => {
      chip.addEventListener("click", async () => {
        const t = chip.getAttribute("data-ticker");
        await loadTickerData(t);
      });
    });
  }
  if (countEl) countEl.textContent = watchList.length;
}

// عرض البيانات المالية + السعر
function renderResults(ticker, cik, financials, filings, quote) {
  const analysisEl = document.getElementById("analysisResults");
  const filingsEl = document.getElementById("filingsResults");

  if (analysisEl) {
    const revenueRaw =
      financials.facts?.["us-gaap"]?.Revenues?.units?.USD?.[0]?.val ??
      financials.facts?.["us-gaap"]?.RevenueFromContractWithCustomerExcludingAssessedTax?.units?.USD?.[0]?.val ??
      financials.facts?.["us-gaap"]?.SalesRevenueNet?.units?.USD?.[0]?.val;

    let quoteHtml = "";
    if (quote) {
      const color = quote.change >= 0 ? "#22c55e" : "#ef4444";
      const sign = quote.change >= 0 ? "+" : "";
      quoteHtml = `
        <p><strong>السعر:</strong> $${quote.price?.toFixed(2)}</p>
        <p><strong>التغير:</strong> <span style="color:${color};">${sign}${quote.change?.toFixed(2)} (${sign}${quote.changePercent?.toFixed(2)}%)</span></p>
        <p><strong>حجم التداول:</strong> ${formatNumber(quote.volume)}</p>
      `;
    }

    analysisEl.innerHTML = `
      <p><strong>الرمز:</strong> ${ticker}</p>
      <p><strong>CIK:</strong> ${cik}</p>
      ${quoteHtml}
      <p><strong>الإيرادات (أحدث قيمة):</strong> ${formatNumber(revenueRaw)}</p>
    `;
  }

  if (filingsEl) {
    const recent = filings.filings?.recent;
    if (!recent || !recent.form) {
      filingsEl.innerHTML = `<p>لا توجد بيانات إفصاحات متاحة لهذا الرمز.</p>`;
      return;
    }

    const importantForms = ["10-K", "10-Q", "8-K"];
    const filtered = [];
    for (let i = 0; i < recent.form.length; i++) {
      if (importantForms.includes(recent.form[i])) {
        filtered.push({ form: recent.form[i], date: recent.filingDate[i] });
        if (filtered.length >= 5) break;
      }
    }

    if (filtered.length === 0) {
      filingsEl.innerHTML = `<p>لا توجد إفصاحات رئيسية حديثة (10-K / 10-Q / 8-K).</p>`;
    } else {
      const rows = filtered
        .map((item) => `<li dir="ltr" style="text-align:right; margin-bottom:4px;"><strong>${item.form}</strong> — ${item.date}</li>`)
        .join("");
      filingsEl.innerHTML = `
        <p><strong>آخر 5 إفصاحات رئيسية:</strong></p>
        <ul style="margin: 6px 0 0 20px; padding: 0; list-style-type: disc;">${rows}</ul>
      `;
    }
  }
}

// تحديث مربعات الإحصائيات العلوية بالسعر
function updateStats(quote) {
  const statEls = document.querySelectorAll(".stats .stat b");
  if (statEls.length >= 4 && quote) {
    // مربع 3: فرص المضاربة اللحظية -> نضع فيه نسبة التغير
    const color = quote.change >= 0 ? "#22c55e" : "#ef4444";
    const sign = quote.change >= 0 ? "+" : "";
    statEls[2].textContent = `${sign}${quote.changePercent?.toFixed(2)}%`;
    statEls[2].style.color = color;

    // مربع 4: آخر تحديث للسوق -> سعر السهم
    statEls[3].textContent = `$${quote.price?.toFixed(2)}`;
  }
}

// تحميل كل شيء لرمز معين
async function loadTickerData(ticker) {
  const msgEl = document.getElementById("searchMessage");
  try {
    if (msgEl) msgEl.textContent = `جاري جلب البيانات لـ ${ticker}...`;
    const cik = await fetchCIK(ticker);
    const [financials, filings, quote] = await Promise.all([
      fetchFinancials(cik),
      fetchFilings(cik),
      fetchQuote(ticker).catch(() => null) // إذا فشل السعر نكمل بدونه
    ]);
    renderResults(ticker, cik, financials, filings, quote);
    updateStats(quote);
    setConnectedStatus();
    if (msgEl) msgEl.textContent = `تم عرض بيانات ${ticker} بنجاح.`;
  } catch (err) {
    console.error(err);
    if (msgEl) msgEl.textContent = "حدث خطأ أثناء جلب البيانات.";
  }
}

async function addTicker(ticker) {
  const msgEl = document.getElementById("searchMessage");
  if (!ticker) {
    if (msgEl) msgEl.textContent = "أدخل رمز السهم أولاً.";
    return;
  }
  if (watchList.includes(ticker)) {
    if (msgEl) msgEl.textContent = "الرمز موجود مسبقاً، جاري تحديث بياناته...";
    await loadTickerData(ticker);
    return;
  }
  try {
    if (msgEl) msgEl.textContent = "جاري التحقق وجلب البيانات...";
    const cik = await fetchCIK(ticker);
    const [financials, filings, quote] = await Promise.all([
      fetchFinancials(cik),
      fetchFilings(cik),
      fetchQuote(ticker).catch(() => null)
    ]);
    watchList.push(ticker);
    localStorage.setItem("watchList", JSON.stringify(watchList));
    renderWatchList();
    renderResults(ticker, cik, financials, filings, quote);
    updateStats(quote);
    setConnectedStatus();
    if (msgEl) msgEl.textContent = `تم جلب البيانات بنجاح لـ ${ticker}.`;
  } catch (err) {
    console.error(err);
    if (msgEl) msgEl.textContent = "لم يتم العثور على الرمز أو حدث خطأ.";
  }
}

// الأحداث عند التحميل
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
      document.getElementById("analysisResults").innerHTML = "";
      document.getElementById("filingsResults").innerHTML = "";
      const msgEl = document.getElementById("searchMessage");
      if (msgEl) msgEl.textContent = "تم مسح قائمة المتابعة.";
    });
  }

  renderWatchList();
  if (watchList.length > 0) {
    loadTickerData(watchList[watchList.length - 1]);
  }
});
