const PROXY_BASE = "https://small-cap-radar-proxy.eem23770.workers.dev";
const SHARIA_BOT_URL = "https://t.me/sharia_stock_bot";
const STORAGE_KEY = "small_cap_radar_watchlist_v1";
const DEFAULT_WATCHLIST = ["AHMA", "CPHI", "VRXA", "SPRC", "DCOY", "LSF", "BIOA", "CXAI"];

const RESTRICTED_KEYWORDS = [
  "bank", "banking", "insurance", "casino", "gambling", "alcohol",
  "brewery", "distiller", "tobacco", "adult", "defense", "weapons",
  "mortgage", "reit",
];

const state = {
  watchlist: loadWatchlist(),
  selectedTicker: null,
  cikMap: {},
  cikMapLoadedAt: 0,
  autoScanItems: [],
  autoScanOffset: 0,
  marketOffset: 0,
  universeTotal: 0,
  lastScanSource: "market",
  lastQuote: null,
  lastChart: null,
  lastSec: null,
  isScanning: false,
  tickerCache: {},
};

document.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  renderWatchlist();
  updateSummaryCards({ matchedCount: state.watchlist.length });

  const params = new URLSearchParams(window.location.search);
  const initialTicker = (params.get("ticker") || state.watchlist[0] || "CXAI")
    .trim()
    .toUpperCase();

  prefetchCikMap();
  selectTicker(initialTicker);
});

function bindEvents() {
  const addForm = document.getElementById("watchlistForm");
  const addInput = document.getElementById("tickerInput");
  const addBtn = document.getElementById("addTickerBtn");
  const clearBtn = document.getElementById("clearWatchlistBtn");
  const refreshBtn = document.getElementById("refreshWatchlistBtn");
  const scanBtn = document.getElementById("autoScanBtn");
  const nextBtn = document.getElementById("autoScanNextBtn");
  const rankBtn = document.getElementById("rankWatchlistBtn");
  const searchInput = document.getElementById("searchTickerInput");

  addForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    handleAddTicker();
  });
  addBtn?.addEventListener("click", handleAddTicker);
  addInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleAddTicker();
    }
  });

  clearBtn?.addEventListener("click", () => {
    state.watchlist = [];
    saveWatchlist();
    renderWatchlist();
    updateSummaryCards({ matchedCount: 0 });
  });

  refreshBtn?.addEventListener("click", () => {
    if (state.selectedTicker) selectTicker(state.selectedTicker, { force: true });
  });

  scanBtn?.addEventListener("click", () => runAutoScan({ resetOffset: true }));
  nextBtn?.addEventListener("click", () => showNextAutoScanBatch());
  rankBtn?.addEventListener("click", () => rankWatchlistCandidates());

  searchInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const val = searchInput.value.trim().toUpperCase();
      if (val) selectTicker(val);
    }
  });

  for (const id of ["priceCapSelect", "batchSizeSelect", "shariaFilterSelect", "scanModeSelect"]) {
    document.getElementById(id)?.addEventListener("change", () => {
      state.autoScanOffset = 0;
      renderAutoScanResults();
    });
  }

  const reloadChart = () => {
    if (state.selectedTicker) loadAndRenderChart(state.selectedTicker);
  };
  document.getElementById("chartRangeSelect")?.addEventListener("change", reloadChart);
  document.getElementById("chartIntervalSelect")?.addEventListener("change", reloadChart);
}

function loadWatchlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...DEFAULT_WATCHLIST];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((t) => String(t).toUpperCase()).slice(0, 50);
    }
  } catch {}
  return [...DEFAULT_WATCHLIST];
}

function saveWatchlist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.watchlist));
  } catch {}
}

function handleAddTicker() {
  const input = document.getElementById("tickerInput");
  if (!input) return;
  const symbol = input.value.trim().toUpperCase().replace(/[^A-Z.]/g, "");
  if (!symbol) return;

  if (!state.watchlist.includes(symbol)) {
    state.watchlist.unshift(symbol);
    saveWatchlist();
    renderWatchlist();
  }
  input.value = "";
  selectTicker(symbol);
}

function renderWatchlist() {
  const container = document.getElementById("watchlistChips");
  const countEl = document.getElementById("watchlistCount");
  if (countEl) countEl.textContent = String(state.watchlist.length);
  if (!container) return;

  if (!state.watchlist.length) {
    container.innerHTML = `<span class="muted">لا توجد رموز في القائمة حالياً.</span>`;
    return;
  }

  container.innerHTML = state.watchlist
    .map((sym) => {
      const active = sym === state.selectedTicker ? "active" : "";
      return `<button type="button" class="chip ${active}" data-ticker="${escapeHtml(sym)}">${escapeHtml(sym)}</button>`;
    })
    .join("");

  container.querySelectorAll("[data-ticker]").forEach((btn) => {
    btn.addEventListener("click", () => selectTicker(btn.dataset.ticker));
  });
}

async function prefetchCikMap() {
  const now = Date.now();
  if (Object.keys(state.cikMap).length > 0 && now - state.cikMapLoadedAt < 6 * 60 * 60 * 1000) {
    return state.cikMap;
  }

  try {
    const res = await fetch(`${PROXY_BASE}/?path=${encodeURIComponent("/files/company_tickers.json")}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const map = {};
    for (const entry of Object.values(json || {})) {
      const ticker = String(entry?.ticker || "").toUpperCase();
      const cik = String(entry?.cik_str || "").padStart(10, "0");
      if (ticker && cik.length === 10) map[ticker] = cik;
    }
    state.cikMap = map;
    state.cikMapLoadedAt = now;
  } catch {}
  return state.cikMap;
}

async function selectTicker(symbol, options = {}) {
  const ticker = String(symbol || "").trim().toUpperCase();
  if (!ticker) return;
  state.selectedTicker = ticker;
  renderWatchlist();
  setStatusBanner("loading", `جاري قراءة ${ticker} من كل الإضافات...`);

  const [quoteSettled, chartSettled, secSettled] = await Promise.allSettled([
    fetchQuote(ticker, options.force),
    loadAndRenderChart(ticker),
    fetchSecSubmissionsAndFacts(ticker),
  ]);

  const quote = quoteSettled.status === "fulfilled" ? quoteSettled.value : null;
  const chart = chartSettled.status === "fulfilled" ? chartSettled.value : null;
  const sec = secSettled.status === "fulfilled" ? secSettled.value : null;

  state.lastQuote = quote;
  state.lastChart = chart;
  state.lastSec = sec;

  const readiness = computeFullReadiness(quote, chart, sec);
  state.tickerCache[ticker] = {
    ticker,
    price: quote?.price ?? chart?.lastPrice ?? 0,
    changePct: quote?.changePct ?? chart?.changePct ?? null,
    debtToAssets: quote?.debtToAssets ?? sec?.debtToAssets ?? null,
    blockEntry: Boolean(quote?.blockEntry),
    setupType: quote?.setupType || readiness.setupType,
    plan: quote?.plan || chart?.plan || null,
    readinessScore: readiness.score,
    readinessLabel: readiness.label,
  };

  renderTickerAnalysis(ticker, quote, chart, sec, readiness);
  renderFilingsPanel(ticker, sec);
  updateSummaryCards({
    matchedCount: state.watchlist.length,
    quote,
    chart,
    sec,
    readiness,
  });

  if (quote || chart || sec) {
    setStatusBanner("ok", `متصل — آخر تحديث لـ ${ticker}`);
  } else {
    setStatusBanner("error", `تعذر جلب بيانات ${ticker} حالياً.`);
  }
}

async function fetchQuote(symbol, force = false) {
  const qUrl = `${PROXY_BASE}/quote?symbol=${encodeURIComponent(symbol)}${force ? "&force=1" : ""}`;
  const res = await fetch(qUrl);
  if (!res.ok) throw new Error(`Quote HTTP ${res.status}`);
  const data = await res.json();
  if (data && data.ok === false) return null;
  return data;
}

async function loadAndRenderChart(symbol) {
  const range = document.getElementById("chartRangeSelect")?.value || "5d";
  const interval = document.getElementById("chartIntervalSelect")?.value || "15m";
  const url = `${PROXY_BASE}/chart?symbol=${encodeURIComponent(symbol)}&range=${encodeURIComponent(range)}&interval=${encodeURIComponent(interval)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Chart HTTP ${res.status}`);
  const data = await res.json();
  if (!data?.ok || !Array.isArray(data.candles) || !data.candles.length) {
    drawEmptyChart("لا توجد بيانات شموع كافية لهذا الرمز.");
    return null;
  }

  drawPriceChart("priceChart", data.candles, data.ema20Series || [], data.ema50Series || []);
  return data;
}

async function fetchSecSubmissionsAndFacts(symbol) {
  const cikMap = await prefetchCikMap();
  const cik = cikMap[symbol] || null;
  if (!cik) return { cik: null, filings: [], revenue: null, debtToAssets: null };

  let filings = [];
  let revenue = null;
  let debtToAssets = null;

  try {
    const subRes = await fetch(
      `${PROXY_BASE}/?path=${encodeURIComponent(`/submissions/CIK${cik}.json`)}`
    );
    if (subRes.ok) {
      const sub = await subRes.json();
      const recent = sub?.filings?.recent || {};
      const forms = recent.form || [];
      const dates = recent.filingDate || [];
      const desc = recent.primaryDocDescription || [];
      const acc = recent.accessionNumber || [];
      const docs = recent.primaryDocument || [];

      for (let i = 0; i < Math.min(forms.length, 40); i++) {
        const f = String(forms[i] || "");
        if (!f) continue;
        const cleanAcc = String(acc[i] || "").replaceAll("-", "");
        const docUrl =
          cleanAcc && docs[i]
            ? `https://www.sec.gov/Archives/edgar/data/${Number(cik)}/${cleanAcc}/${docs[i]}`
            : null;
        filings.push({
          form: f,
          date: String(dates[i] || ""),
          description: String(desc[i] || ""),
          url: docUrl,
        });
        if (filings.length >= 8) break;
      }
    }
  } catch {}

  try {
    const factsRes = await fetch(
      `${PROXY_BASE}/?path=${encodeURIComponent(`/api/xbrl/companyfacts/CIK${cik}.json`)}`
    );
    if (factsRes.ok) {
      const facts = await factsRes.json();
      const usGaap = facts?.facts?.["us-gaap"] || {};
      revenue =
        latestUsdValue(usGaap?.Revenues) ??
        latestUsdValue(usGaap?.RevenueFromContractWithCustomerExcludingAssessedTax);
      const assets = latestUsdValue(usGaap?.Assets);
      const liabilities = latestUsdValue(usGaap?.Liabilities);
      if (assets && liabilities && assets > 0) {
        debtToAssets = Number((liabilities / assets).toFixed(3));
      }
    }
  } catch {}

  return { cik, filings, revenue, debtToAssets };
}

function latestUsdValue(concept) {
  const units = concept?.units?.USD;
  if (!Array.isArray(units) || !units.length) return null;
  const sorted = [...units].sort((a, b) => String(b.end || "").localeCompare(String(a.end || "")));
  const val = Number(sorted[0]?.val);
  return Number.isFinite(val) ? val : null;
}

function computeFullReadiness(quote, chart, sec) {
  if (quote?.blockEntry) {
    return {
      score: 0,
      setupType: "محظور دخول ⛔",
      label: "محظور دخول ⛔",
      reasons: ["ملفات تخفيف/تقسيم حادة"],
    };
  }

  const price = Number(quote?.price ?? chart?.lastPrice ?? 0);
  const atrPct = Number(chart?.atrPct ?? quote?.atrPct ?? NaN);
  const avwapDist = Number(chart?.avwapDistPct ?? quote?.avwapDistPct ?? NaN);
  const rvol = Number(quote?.rvol ?? NaN);
  const squeezeScore = Number(quote?.squeezeScore ?? NaN);
  const debt = Number(quote?.debtToAssets ?? sec?.debtToAssets ?? NaN);
  const debtOk = Number.isFinite(debt) ? debt <= 0.33 : true;

  let score = 0;
  const reasons = [];

  if (price > 0) {
    score += 15;
    if (price >= 0.2 && price <= 10) score += 10;
  }
  if (Number.isFinite(avwapDist)) {
    const abs = Math.abs(avwapDist);
    if (abs <= 2.5) { score += 25; reasons.push("قريب جداً من AVWAP"); }
    else if (abs <= 6) { score += 15; reasons.push("ضمن نطاق AVWAP"); }
  }
  if (Number.isFinite(atrPct)) {
    if (atrPct >= 2 && atrPct <= 25) { score += 15; reasons.push("تذبذب مناسب"); }
    if (chart?.atrAnomaly) reasons.push("تنبيه قفزة ATR خام");
  }
  if (Number.isFinite(rvol) && rvol >= 1.2) {
    score += 15;
    reasons.push(`RVOL ${rvol}x`);
  }
  if (Number.isFinite(squeezeScore) && squeezeScore >= 45) {
    score += 10;
    reasons.push(`Squeeze ${squeezeScore}`);
  }
  if (Number.isFinite(debt) && debt <= 0.33) {
    score += 5;
    reasons.push("ديون منخفضة");
  }

  const clamped = Math.max(0, Math.min(100, score));
  let setupType = quote?.setupType || "متابعة";
  if (!quote?.setupType) {
    if (Number.isFinite(avwapDist) && Math.abs(avwapDist) <= 3.0 && clamped >= 65 && debtOk) {
      setupType = "ارتكازي قوي";
    } else if ((rvol >= 1.8 || clamped >= 60) && price > 0) {
      setupType = "مضاربي";
    }
  }

  const label =
    clamped >= 70 ? `${setupType} 🔥` : clamped >= 45 ? `${setupType} ⚡` : "مراقبة / غير جاهز";

  return { score: clamped, setupType, label, reasons };
}

function renderTickerAnalysis(ticker, quote, chart, sec, readiness) {
  const panel = document.getElementById("tickerAnalysisPanel");
  if (!panel) return;

  const price = quote?.price ?? chart?.lastPrice ?? null;
  const changePct = quote?.changePct ?? chart?.changePct ?? null;
  const atrPct = chart?.atrPct ?? quote?.atrPct ?? null;
  const rawAtrPct = chart?.rawAtrPct ?? atrPct;
  const vwap = chart?.vwap ?? null;
  const avwap = chart?.avwap ?? null;
  const avwapDist = chart?.avwapDistPct ?? quote?.avwapDistPct ?? null;
  const ema20 = chart?.ema20 ?? null;
  const ema50 = chart?.ema50 ?? null;
  const rvol = quote?.rvol ?? null;
  const squeezeScore = quote?.squeezeScore ?? null;
  const debtRatio = quote?.debtToAssets ?? sec?.debtToAssets ?? null;

  const sharia = evaluateShariaDisplay(quote, sec, debtRatio);
  const plan = quote?.plan || chart?.plan || (price ? buildFallbackPlan(price, atrPct ?? 3.5) : null);

  const blockBanner = quote?.blockEntry
    ? `<div class="alert-box danger">⛔ <b>تحذير تخفيف/تقسيم حاد:</b> (${escapeHtml((quote.filingFlags || []).join(", ") || "SEC")}) — الدخول مجمّد.</div>`
    : Array.isArray(quote?.filingFlags) && quote.filingFlags.length
      ? `<div class="alert-box warn">⚠️ <b>تنبيهات ملفات:</b> ${escapeHtml(quote.filingFlags.join(" | "))}</div>`
      : "";

  const atrWarning = chart?.atrAnomaly
    ? `<div class="alert-box warn">⚠️ تم رصد قفزة شاذة في ATR الخام (${Number(rawAtrPct).toFixed(1)}%) — تم حصر خطة الوقف عند ${Number(atrPct).toFixed(1)}%.</div>`
    : "";

  const planHtml = !plan
    ? `<div class="muted">بيانات تاريخية غير كافية لحساب مناطق الارتكاز.</div>`
    : quote?.blockEntry
      ? `<div>🔒 <b>منطقة الدخول:</b> مجمّدة مؤقتاً | <b>خروج/وقف مرجعي:</b> $${plan.stopLoss.toFixed(2)} | <b>الهدف:</b> $${plan.target.toFixed(2)}</div>`
      : `<div>🎯 <b>الدخول:</b> $${plan.entryLow.toFixed(2)} – $${plan.entryHigh.toFixed(2)} | 🛑 <b>خروج/وقف:</b> $${plan.stopLoss.toFixed(2)} | 🏁 <b>الهدف:</b> $${plan.target.toFixed(2)}</div>`;

  panel.innerHTML = `
    <div class="row" style="justify-content:space-between;">
      <div><strong>الرمز:</strong> <bdi dir="ltr"><code>${escapeHtml(ticker)}</code></bdi></div>
      <div><strong>CIK:</strong> <bdi dir="ltr"><code>${escapeHtml(sec?.cik || quote?.cik || "غير متوفر")}</code></bdi></div>
      <div><strong>السعر:</strong> ${price != null ? `$${Number(price).toFixed(2)}` : "غير متوفر"} ${
        changePct != null ? `(${changePct >= 0 ? "+" : ""}${Number(changePct).toFixed(2)}%)` : ""
      }</div>
      <div><strong>الإيرادات:</strong> ${formatCompactUsd(sec?.revenue)}</div>
    </div>

    ${blockBanner}
    ${atrWarning}

    <div class="plan-box">
      <strong>التصنيف وخطة الدخول والخروج والهدف:</strong>
      <div>📌 <b>النوع:</b> ${escapeHtml(readiness.setupType)}</div>
      ${planHtml}
    </div>

    <div class="score-box">
      <div><strong>تقييم الجاهزية والترشيح:</strong> <span>${readiness.score}/100</span> — <strong>${escapeHtml(readiness.label)}</strong></div>
      <div class="muted">الأسباب: ${escapeHtml(readiness.reasons.join(" • ") || "بانتظار اكتمال السيولة")}</div>
      <div><strong>الفحص الشرعي الأولي:</strong> ${escapeHtml(sharia.label)}</div>
    </div>

    <details open>
      <summary>عرض تفاصيل النقاط والمؤشرات</summary>
      <ul class="breakdown-list">
        <li>الزخم والسيولة (RVOL / Volume): ${rvol != null ? `${rvol}x` : "غير متوفر"}</li>
        <li>الشارت والمتوسطات: VWAP ${fmtPrice(vwap)} | AVWAP ${fmtPrice(avwap)} (${fmtPct(avwapDist)}) | EMA20 ${fmtPrice(ema20)} | EMA50 ${fmtPrice(ema50)}</li>
        <li>التذبذب ATR: ${atrPct != null ? `${Number(atrPct).toFixed(2)}%` : "غير متوفر"}</li>
        <li>الشورت والاقتراض (SI / CTB / Float): غير متوفر (يتطلب مزود شورت)</li>
        <li>Squeeze Score (البروكسي): ${squeezeScore != null ? `${squeezeScore}/100` : "غير متوفر"}</li>
        <li>المخاطر والديون (Liabilities/Assets): ${debtRatio != null ? `${(debtRatio * 100).toFixed(1)}%` : "غير متوفر"}</li>
      </ul>
    </details>

    <div class="panel-links">
      <a href="${SHARIA_BOT_URL}" target="_blank" rel="noopener">فحص شرعي نهائي (@sharia_stock_bot)</a>
    </div>
  `;
}

function renderFilingsPanel(ticker, sec) {
  const container = document.getElementById("filingsList");
  if (!container) return;
  const filings = (sec?.filings || []).slice(0, 5);
  if (!filings.length) {
    container.innerHTML = `<div class="muted">لا توجد إفصاحات حديثة متاحة لـ ${escapeHtml(ticker)}.</div>`;
    return;
  }

  container.innerHTML = filings
    .map((f) => {
      const label = `<bdi dir="ltr">${escapeHtml(f.form)}</bdi> — <bdi dir="ltr">${escapeHtml(f.date || "—")}</bdi>`;
      return f.url
        ? `<li><a href="${escapeHtml(f.url)}" target="_blank" rel="noopener">${label}</a></li>`
        : `<li>${label}</li>`;
    })
    .join("");
}

function updateSummaryCards({ matchedCount, quote, chart, sec, readiness }) {
  setText("statMatchedCount", matchedCount ?? state.watchlist.length);
  setText("statCandidateScore", readiness ? `${readiness.score}/100` : "—");
  const chg = quote?.changePct ?? chart?.changePct;
  setText("statIntradayOpp", chg != null ? `${chg >= 0 ? "+" : ""}${Number(chg).toFixed(2)}%` : "—");
  const lastPrice = quote?.price ?? chart?.lastPrice;
  setText("statLastUpdate", lastPrice != null ? `$${Number(lastPrice).toFixed(2)}` : "—");
  if (sec?.cik) setText("statCikNote", `CIK ${sec.cik}`);
}

async function runAutoScan({ resetOffset = false } = {}) {
  if (state.isScanning) return;
  state.isScanning = true;
  state.lastScanSource = "market";
  state.autoScanOffset = 0;
  if (resetOffset) state.marketOffset = 0;

  const statusEl = document.getElementById("autoScanStatus");
  if (statusEl) statusEl.textContent = "جاري مسح شريحة جديدة من السوق...";

  try {
    const url = `${PROXY_BASE}/radar-feed?scope=market&offset=${state.marketOffset}&force=1`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();

    state.autoScanItems = Array.isArray(data?.items) ? data.items : [];
    state.marketOffset = Number(data?.nextOffset ?? state.marketOffset + 120);
    state.universeTotal = Number(data?.universeTotal ?? 0);
    renderAutoScanResults();
  } catch (err) {
    if (statusEl) statusEl.textContent = `تعذر تشغيل الرادار الآلي: ${err.message}`;
  } finally {
    state.isScanning = false;
  }
}

async function rankWatchlistCandidates() {
  if (!state.watchlist.length || state.isScanning) return;
  state.isScanning = true;
  state.lastScanSource = "watchlist";
  state.autoScanOffset = 0;

  const statusEl = document.getElementById("autoScanStatus");
  if (statusEl) statusEl.textContent = `جاري ترشيح ${state.watchlist.length} سهم من قائمتك...`;

  const results = [];
  for (const sym of state.watchlist.slice(0, 25)) {
    try {
      const [qRes, cRes] = await Promise.allSettled([
        fetchQuote(sym),
        fetch(`${PROXY_BASE}/chart?symbol=${encodeURIComponent(sym)}&range=5d&interval=1h`).then((r) => r.json()),
      ]);
      const q = qRes.status === "fulfilled" ? qRes.value : null;
      const c = cRes.status === "fulfilled" && cRes.value?.ok ? cRes.value : null;
      const r = computeFullReadiness(q, c, null);
      const item = {
        ticker: sym,
        price: q?.price ?? c?.lastPrice ?? 0,
        squeezeScore: r.score,
        setupType: q?.setupType || r.setupType,
        plan: q?.plan || c?.plan || null,
        blockEntry: Boolean(q?.blockEntry),
        debtToAssets: q?.debtToAssets ?? null,
        readinessLabel: r.label,
      };
      state.tickerCache[sym] = item;
      results.push(item);
    } catch {
      results.push({ ticker: sym, price: 0, squeezeScore: 0, setupType: "متابعة", blockEntry: false });
    }
  }

  state.autoScanItems = results.sort((a, b) => (b.squeezeScore ?? 0) - (a.squeezeScore ?? 0));
  state.isScanning = false;
  renderAutoScanResults();
}

function showNextAutoScanBatch() {
  if (state.lastScanSource === "market") {
    runAutoScan({ resetOffset: false });
    return;
  }
  const batchSize = Number(document.getElementById("batchSizeSelect")?.value || 10);
  if (!state.autoScanItems.length) {
    rankWatchlistCandidates();
    return;
  }
  state.autoScanOffset += batchSize;
  if (state.autoScanOffset >= state.autoScanItems.length) state.autoScanOffset = 0;
  renderAutoScanResults();
}

function renderAutoScanResults() {
  const priceCap = Number(document.getElementById("priceCapSelect")?.value || 10);
  const batchSize = Number(document.getElementById("batchSizeSelect")?.value || 10);
  const shariaFilter = document.getElementById("shariaFilterSelect")?.value || "all";
  const scanMode = document.getElementById("scanModeSelect")?.value || "squeeze";

  const statusEl = document.getElementById("autoScanStatus");
  const listEl = document.getElementById("autoScanResults");

  let filtered = state.autoScanItems.filter((it) => {
    const p = Number(it.price ?? 0);
    if (p > 0 && Number.isFinite(priceCap) && p > priceCap) return false;
    if (shariaFilter === "clean") {
      const debt = Number(it.debtToAssets ?? 99);
      if (!(debt <= 0.33)) return false;
    }
    return true;
  });

  if (scanMode === "random") {
    filtered = [...filtered].sort(() => Math.random() - 0.5);
  } else {
    filtered = [...filtered].sort((a, b) => (b.squeezeScore ?? 0) - (a.squeezeScore ?? 0));
  }

  const batch = filtered.slice(state.autoScanOffset, state.autoScanOffset + batchSize);
  const best = batch[0]?.squeezeScore ?? 0;

  if (statusEl) {
    const scopeLabel = state.lastScanSource === "market" ? "السوق" : "قائمتي";
    const totalNote = state.universeTotal ? ` من ${state.universeTotal}` : "";
    statusEl.textContent = `${scopeLabel}: فُحص ${state.autoScanItems.length} (≤${priceCap}$)، المطابق: ${filtered.length}، الأفضل: ${best}${totalNote}`;
  }
  if (!listEl) return;

  if (!batch.length) {
    listEl.innerHTML = `<div class="muted">لا توجد أسهم مطابقة في هذه الدفعة.</div>`;
    return;
  }

  listEl.innerHTML = batch
    .map((it) => {
      const tag = it.blockEntry
        ? "⛔ محظور"
        : `${escapeHtml(it.setupType || "متابعة")} • ${it.squeezeScore ?? "—"}/100`;
      const pText = Number(it.price || 0) > 0 ? `$${Number(it.price).toFixed(2)}` : "—";
      const planHint = it.plan
        ? `دخول $${Number(it.plan.entryLow).toFixed(2)} | وقف $${Number(it.plan.stopLoss).toFixed(2)} | هدف $${Number(it.plan.target).toFixed(2)}`
        : "";
      return `
        <button type="button" class="scan-row" data-ticker="${escapeHtml(it.ticker)}">
          <div>
            <div><strong>${escapeHtml(it.ticker)}</strong> ${pText}</div>
            ${planHint ? `<div class="muted">${escapeHtml(planHint)}</div>` : ""}
          </div>
          <span>${tag}</span>
        </button>
      `;
    })
    .join("");

  listEl.querySelectorAll("[data-ticker]").forEach((btn) => {
    btn.addEventListener("click", () => selectTicker(btn.dataset.ticker));
  });
}

function drawPriceChart(canvasId, candles, ema20, ema50) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !Array.isArray(candles) || !candles.length) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;
  const rightAxisW = 70;
  const topPad = 16;
  const bottomPad = 24;
  const plotW = Math.max(120, w - rightAxisW);
  const plotH = Math.max(80, h - topPad - bottomPad);

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#060b14";
  ctx.fillRect(0, 0, w, h);

  const prices = candles.flatMap((c) => [c.h, c.l, c.vwap]).filter(Number.isFinite);
  if (!prices.length) return;
  const minP = Math.min(...prices);
  const maxP = Math.max(...prices);
  const span = Math.max(0.01, maxP - minP);
  const toY = (val) => topPad + (1 - (val - minP) / span) * plotH;

  ctx.font = "11px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const ticks = 5;
  for (let t = 0; t <= ticks; t++) {
    const ratio = t / ticks;
    const priceVal = minP + span * ratio;
    const y = toY(priceVal);

    ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(plotW, y);
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`$${priceVal.toFixed(2)}`, plotW + 6, y);
  }

  const stepX = plotW / candles.length;
  const bodyW = Math.max(2, Math.min(10, stepX * 0.62));

  candles.forEach((c, i) => {
    const x = i * stepX + stepX * 0.5;
    const up = c.c >= c.o;
    const color = up ? "#22c55e" : "#ef4444";

    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, toY(c.h));
    ctx.lineTo(x, toY(c.l));
    ctx.stroke();

    const yOpen = toY(c.o);
    const yClose = toY(c.c);
    const yTop = Math.min(yOpen, yClose);
    const barH = Math.max(2, Math.abs(yClose - yOpen));
    ctx.fillStyle = color;
    ctx.fillRect(x - bodyW * 0.5, yTop, bodyW, barH);
  });

  drawLine(ctx, candles.map((c) => c.vwap), stepX, toY, "#38bdf8");
  drawLine(ctx, ema20, stepX, toY, "#f59e0b");
  drawLine(ctx, ema50, stepX, toY, "#a855f7");

  const lastClose = candles[candles.length - 1].c;
  if (Number.isFinite(lastClose)) {
    const yLast = toY(lastClose);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, yLast);
    ctx.lineTo(plotW, yLast);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(plotW + 2, yLast - 10, rightAxisW - 4, 20);
    ctx.fillStyle = "#04101d";
    ctx.font = "bold 11px monospace";
    ctx.fillText(`$${lastClose.toFixed(2)}`, plotW + 6, yLast);
  }
}

function drawEmptyChart(message) {
  const canvas = document.getElementById("priceChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "14px sans-serif";
  ctx.fillText(message, 16, 36);
}

function drawLine(ctx, series, stepX, toY, color) {
  if (!Array.isArray(series) || !series.length) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  series.forEach((val, i) => {
    if (!Number.isFinite(val)) return;
    const x = i * stepX + stepX * 0.5;
    const y = toY(val);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function evaluateShariaDisplay(quote, sec, debtRatio) {
  const text = `${quote?.sector || ""} ${quote?.name || ""}`.toLowerCase();
  if (RESTRICTED_KEYWORDS.some((k) => text.includes(k))) {
    return { label: "غير متوافق مبدئياً (راجع @sharia_stock_bot)" };
  }
  if (typeof debtRatio === "number") {
    return {
      label: debtRatio <= 0.33 ? "نقي مبدئياً (راجع @sharia_stock_bot)" : "نسبة ديون مرتفعة (راجع @sharia_stock_bot)",
    };
  }
  return { label: "نقص بيانات (تحقق يدوياً عبر @sharia_stock_bot)" };
}

function buildFallbackPlan(price, atrPct) {
  const entryLow = price * 0.99;
  const entryHigh = price * 1.005;
  const stopPct = Math.max(0.03, Math.min(0.1, (atrPct / 100) * 0.9));
  return {
    entryLow,
    entryHigh,
    stopLoss: Math.max(0.01, price * (1 - stopPct)),
    target: price * 1.1,
  };
}

function formatCompactUsd(val) {
  if (typeof val !== "number" || !Number.isFinite(val)) return "غير متوفر";
  if (Math.abs(val) >= 1e9) return `${(val / 1e9).toFixed(2)}B`;
  if (Math.abs(val) >= 1e6) return `${(val / 1e6).toFixed(2)}M`;
  if (Math.abs(val) >= 1e3) return `${(val / 1e3).toFixed(1)}K`;
  return `$${val.toFixed(0)}`;
}

function fmtPrice(v) {
  return typeof v === "number" && Number.isFinite(v) ? `$${v.toFixed(2)}` : "غير متوفر";
}

function fmtPct(v) {
  return typeof v === "number" && Number.isFinite(v) ? `${v >= 0 ? "+" : ""}${v.toFixed(1)}%` : "—";
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = String(val);
}

function setStatusBanner(type, text) {
  const el = document.getElementById("connectionStatus");
  if (!el) return;
  el.dataset.status = type;
  el.textContent = text;
}

function escapeHtml(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
