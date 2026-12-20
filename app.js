const WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";
const YAHOO_URL = `${WORKER_URL}/yahoo`;
const YAHOO_HISTORY_URL = `${WORKER_URL}/yahoo-history`;
const FINNHUB_QUOTE_URL = `${WORKER_URL}/finnhub-quote`;
const FINNHUB_NEWS_URL = `${WORKER_URL}/finnhub-news`;

let watchList = JSON.parse(localStorage.getItem("watchList") || "[]");

// ===== دوال جلب البيانات =====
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

async function fetchFilings(cik) {
  const res = await fetch(`${WORKER_URL}?path=/submissions/CIK${cik}.json`);
  return res.json();
}

async function fetchFinancials(cik) {
  const res = await fetch(`${WORKER_URL}?path=/api/xbrl/companyfacts/CIK${cik}.json`);
  return res.json();
}

// السعر من Yahoo أولاً، وإذا فشل ينتقل إلى Finnhub
async function fetchQuote(ticker) {
  try {
    const res = await fetch(`${YAHOO_URL}?symbol=${ticker}`);
    if (res.ok) {
      const data = await res.json();
      const meta = data.chart?.result?.[0]?.meta;
      if (meta && meta.regularMarketPrice) {
        return {
          price: meta.regularMarketPrice,
          prevClose: meta.chartPreviousClose,
          change: meta.regularMarketPrice - meta.chartPreviousClose,
          changePercent: ((meta.regularMarketPrice - meta.chartPreviousClose) / meta.chartPreviousClose) * 100,
          volume: meta.regularMarketVolume,
          high: meta.regularMarketDayHigh,
          low: meta.regularMarketDayLow,
          fiftyTwoHigh: meta.fiftyTwoWeekHigh,
          fiftyTwoLow: meta.fiftyTwoWeekLow,
          source: "Yahoo",
        };
      }
    }
  } catch (e) { /* تجاهل وننتقل للاحتياطي */ }

  // احتياطي: Finnhub
  const res = await fetch(`${FINNHUB_QUOTE_URL}?symbol=${ticker}`);
  if (!res.ok) throw new Error("فشل جلب السعر من Yahoo و Finnhub");
  const q = await res.json();
  if (!q.c) throw new Error("لا توجد بيانات سعر من Finnhub");
  return {
    price: q.c,
    prevClose: q.pc,
    change: q.d,
    changePercent: q.dp,
    volume: null, // Finnhub quote لا يوفر الحجم
    high: q.h,
    low: q.l,
    fiftyTwoHigh: null,
    fiftyTwoLow: null,
    source: "Finnhub",
  };
}

async function fetchHistory(ticker) {
  const res = await fetch(`${YAHOO_HISTORY_URL}?symbol=${ticker}`);
  if (!res.ok) throw new Error("فشل جلب التاريخ");
  const data = await res.json();
  const result = data.chart?.result?.[0];
  if (!result) throw new Error("لا توجد بيانات تاريخية");
  const q = result.indicators.quote[0];
  return { closes: q.close, volumes: q.volume, highs: q.high, lows: q.low };
}

async function fetchNews(ticker) {
  const res = await fetch(`${FINNHUB_NEWS_URL}?symbol=${ticker}`);
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data.slice(0, 5) : [];
}

// ===== حساب المؤشرات الفنية =====
function calcEMA(closes, period) {
  if (closes.length < period) return null;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
  }
  return ema;
}

function calcRSI(closes, period = 14) {
  if (closes.length <= period) return null;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff; else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) {
      avgGain = (avgGain * (period - 1) + diff) / period;
      avgLoss = (avgLoss * (period - 1)) / period;
    } else {
      avgGain = (avgGain * (period - 1)) / period;
      avgLoss = (avgLoss * (period - 1) - diff) / period;
    }
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

function calcVWAP(closes, volumes, highs, lows) {
  let pv = 0, v = 0;
  for (let i = 0; i < closes.length; i++) {
    if (closes[i] == null || volumes[i] == null) continue;
    const typical = (highs[i] + lows[i] + closes[i]) / 3;
    pv += typical * volumes[i];
    v += volumes[i];
  }
  return v === 0 ? null : pv / v;
}

// ===== تنسيق وعرض =====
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

function setConnectedStatus() {
  const statusEl = document.querySelector(".topbar .status");
  if (statusEl) statusEl.innerHTML = `<i style="background:#22c55e; display:inline-block; width:8px; height:8px; border-radius:50%; margin-left:6px;"></i> متصل بـ SEC EDGAR و Yahoo و Finnhub`;
}

function renderWatchList() {
  const listEl = document.getElementById("watchList");
  const countEl = document.getElementById("watchCount");
  if (!listEl) return;
  if (watchList.length === 0) {
    listEl.className = "empty";
    listEl.innerHTML = "لم تضف أي سهم حتى الآن.";
  } else {
    listEl.className = "";
    listEl.innerHTML = watchList.map(ticker => `<span class="chip" data-ticker="${ticker}" style="cursor:pointer; display:inline-block; padding:4px 10px; margin:4px; background:#2563eb; color:#fff; border-radius:999px;">${ticker}</span>`).join("");
    listEl.querySelectorAll(".chip").forEach(chip => {
      chip.addEventListener("click", async () => {
        const t = chip.getAttribute("data-ticker");
        await loadTickerData(t);
      });
    });
  }
  if (countEl) countEl.textContent = watchList.length;
}

function renderResults(ticker, cik, financials, filings, quote, indicators, news) {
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
        <p><strong>السعر:</strong> $${quote.price?.toFixed(2)} <small style="color:#94a3b8;">(${quote.source})</small></p>
        <p><strong>التغير:</strong> <span style="color:${color};">${sign}${quote.change?.toFixed(2)} (${sign}${quote.changePercent?.toFixed(2)}%)</span></p>
        ${quote.volume ? `<p><strong>حجم التداول:</strong> ${formatNumber(quote.volume)}</p>` : ""}
        ${quote.low && quote.high ? `<p><strong>نطاق اليوم:</strong> $${quote.low?.toFixed(2)} - $${quote.high?.toFixed(2)}</p>` : ""}
        ${quote.fiftyTwoLow && quote.fiftyTwoHigh ? `<p><strong>نطاق 52 أسبوع:</strong> $${quote.fiftyTwoLow?.toFixed(2)} - $${quote.fiftyTwoHigh?.toFixed(2)}</p>` : ""}
      `;
    }

    let indicatorsHtml = "";
    if (indicators) {
      const rsi = indicators.rsi != null ? indicators.rsi.toFixed(2) : "—";
      const ema20 = indicators.ema20 != null ? indicators.ema20.toFixed(2) : "—";
      const ema50 = indicators.ema50 != null ? indicators.ema50.toFixed(2) : "—";
      const vwap = indicators.vwap != null ? indicators.vwap.toFixed(2) : "—";
      const rsiColor = indicators.rsi > 70 ? "#ef4444" : indicators.rsi < 30 ? "#22c55e" : "#eab308";
      indicatorsHtml = `
        <hr style="margin:10px 0; border-color:#1e293b;">
        <p><strong>RSI (14):</strong> <span style="color:${rsiColor};">${rsi}</span></p>
        <p><strong>EMA 20:</strong> $${ema20}</p>
        <p><strong>EMA 50:</strong> $${ema50}</p>
        <p><strong>VWAP (3 أشهر):</strong> $${vwap}</p>
      `;
    }

    analysisEl.innerHTML = `
      <p><strong>الرمز:</strong> ${ticker}</p>
      <p><strong>CIK:</strong> ${cik}</p>
      ${quoteHtml}
      <p><strong>الإيرادات (أحدث قيمة):</strong> ${formatNumber(revenueRaw)}</p>
      ${indicatorsHtml}
    `;
  }

  if (filingsEl) {
    const recent = filings.filings?.recent;
    let filingsHtml = "";
    if (!recent || !recent.form) {
      filingsHtml = `<p>لا توجد بيانات إفصاحات متاحة لهذا الرمز.</p>`;
    } else {
      const importantForms = ["10-K", "10-Q", "8-K"];
      const filtered = [];
      for (let i = 0; i < recent.form.length; i++) {
        if (importantForms.includes(recent.form[i])) {
          filtered.push({ form: recent.form[i], date: recent.filingDate[i] });
          if (filtered.length >= 5) break;
        }
      }
      if (filtered.length === 0) {
        filingsHtml = `<p>لا توجد إفصاحات رئيسية حديثة.</p>`;
      } else {
        const rows = filtered.map(item => `<li dir="ltr" style="text-align:right; margin-bottom:4px;"><strong>${item.form}</strong> — ${item.date}</li>`).join("");
        filingsHtml = `
          <p><strong>آخر 5 إفصاحات رئيسية:</strong></p>
          <ul style="margin: 6px 0 0 20px; padding: 0; list-style-type: disc;">${rows}</ul>
        `;
      }
    }

    let newsHtml = "";
    if (news && news.length > 0) {
      const newsItems = news.map(n => {
        const date = new Date(n.datetime * 1000).toLocaleDateString("ar-SA");
        return `<li style="margin-bottom:8px;"><a href="${n.url}" target="_blank" style="color:#60a5fa; text-decoration:none;">${n.headline}</a><br><small style="color:#94a3b8;">${n.source} — ${date}</small></li>`;
      }).join("");
      newsHtml = `
        <hr style="margin:10px 0; border-color:#1e293b;">
        <p><strong>آخر الأخبار:</strong></p>
        <ul style="margin: 6px 0 0 20px; padding: 0; list-style-type: disc;">${newsItems}</ul>
      `;
    }

    filingsEl.innerHTML = filingsHtml + newsHtml;
  }
}

function updateStats(quote) {
  const statEls = document.querySelectorAll(".stats .stat b");
  if (statEls.length >= 4 && quote) {
    const color = quote.change >= 0 ? "#22c55e" : "#ef4444";
    const sign = quote.change >= 0 ? "+" : "";
    statEls[2].textContent = `${sign}${quote.changePercent?.toFixed(2)}%`;
    statEls[2].style.color = color;
    statEls[3].textContent = `$${quote.price?.toFixed(2)}`;
  }
}

async function loadTickerData(ticker) {
  const msgEl = document.getElementById("searchMessage");
  try {
    if (msgEl) msgEl.textContent = `جاري جلب البيانات لـ ${ticker}...`;
    const cik = await fetchCIK(ticker);
    const [financials, filings, quote, history, news] = await Promise.all([
      fetchFinancials(cik),
      fetchFilings(cik),
      fetchQuote(ticker).catch(() => null),
      fetchHistory(ticker).catch(() => null),
      fetchNews(ticker).catch(() => []),
    ]);

    let indicators = null;
    if (history && history.closes) {
      const closes = history.closes.filter(v => v != null);
      if (closes.length >= 14) {
        indicators = {
          ema20: calcEMA(closes, 20),
          ema50: calcEMA(closes, 50),
          rsi: calcRSI(closes, 14),
          vwap: calcVWAP(history.closes, history.volumes, history.highs, history.lows),
        };
      }
    }

    renderResults(ticker, cik, financials, filings, quote, indicators, news);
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
  if (!ticker) { if (msgEl) msgEl.textContent = "أدخل رمز السهم أولاً."; return; }
  if (watchList.includes(ticker)) {
    if (msgEl) msgEl.textContent = "الرمز موجود مسبقاً، جاري تحديث بياناته...";
    await loadTickerData(ticker);
    return;
  }
  try {
    if (msgEl) msgEl.textContent = "جاري التحقق وجلب البيانات...";
    const cik = await fetchCIK(ticker);
    const [financials, filings, quote, history, news] = await Promise.all([
      fetchFinancials(cik),
      fetchFilings(cik),
      fetchQuote(ticker).catch(() => null),
      fetchHistory(ticker).catch(() => null),
      fetchNews(ticker).catch(() => []),
    ]);

    let indicators = null;
    if (history && history.closes) {
      const closes = history.closes.filter(v => v != null);
      if (closes.length >= 14) {
        indicators = {
          ema20: calcEMA(closes, 20),
          ema50: calcEMA(closes, 50),
          rsi: calcRSI(closes, 14),
          vwap: calcVWAP(history.closes, history.volumes, history.highs, history.lows),
        };
      }
    }

    watchList.push(ticker);
    localStorage.setItem("watchList", JSON.stringify(watchList));
    renderWatchList();
    renderResults(ticker, cik, financials, filings, quote, indicators, news);
    updateStats(quote);
    setConnectedStatus();
    if (msgEl) msgEl.textContent = `تم جلب البيانات بنجاح لـ ${ticker}.`;
  } catch (err) {
    console.error(err);
    if (msgEl) msgEl.textContent = "لم يتم العثور على الرمز أو حدث خطأ.";
  }
}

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
  if (watchList.length > 0) loadTickerData(watchList[watchList.length - 1]);
});
