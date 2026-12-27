function resolveWorkerBaseUrl() {
  const fromQuery = new URLSearchParams(window.location.search).get("worker");
  const raw = fromQuery || window.RADAR_WORKER_URL || "https://small-cap-radar-proxy.eem23770.workers.dev";
  return String(raw).trim().replace(/\/+$/, "");
}

function safeReadWatchlist() {
  try {
    const parsed = JSON.parse(localStorage.getItem("radar_watchlist") || '["UAMY","BRSP","BATL"]');
    return Array.isArray(parsed) ? parsed.map((s) => String(s).toUpperCase()) : ["UAMY", "BRSP", "BATL"];
  } catch {
    return ["UAMY", "BRSP", "BATL"];
  }
}

const WORKER_BASE_URL = resolveWorkerBaseUrl();

const state = {
  items: [],
  cursor: 0,
  limit: 20,
  hasMore: false,
  scope: "market",
  selectedSymbol: null,
  isLoading: false,
  watchlist: safeReadWatchlist(),
  filters: {
    completeOnly: false,
    safeDebtOnly: false,
    confirmedToolsOnly: false,
  },
};

let lastRenderedItem = null;

function setStatus(message, type = "info") {
  const bar = document.getElementById("status-bar");
  if (!bar) return;
  bar.textContent = message;
  bar.dataset.statusType = type;
}

function saveWatchlist() {
  try {
    localStorage.setItem("radar_watchlist", JSON.stringify(state.watchlist));
  } catch {}
}

function numOrNull(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function formatPctOrDash(val) {
  const n = numOrNull(val);
  return n === null ? "—" : `${n}%`;
}

function formatCompactNum(val) {
  const n = numOrNull(val);
  if (n === null) return "—";
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (Math.abs(n) >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function getDebtRatio(item) {
  const direct = numOrNull(
    item?.debtToAssets ?? item?.debt_to_assets ?? item?.leverageRatio ?? item?.liabilitiesToAssets
  );
  if (direct !== null) return direct > 1.5 ? direct / 100 : direct;
  const pct = numOrNull(item?.debtToAssetsPct ?? item?.debt_to_assets_pct);
  return pct !== null ? pct / 100 : null;
}

function getConfirmedCount(item) {
  const t = item?.pivotTools || {};
  if (typeof t.confirmedCount === "number") return t.confirmedCount;
  return [t.aboveVwap, t.aboveEma20, t.aboveEma50, t.strongRvol].filter(Boolean).length;
}

function isDataComplete(item) {
  const hasPrice = numOrNull(item?.price) !== null && Number(item.price) > 0;
  const hasRvol = numOrNull(item?.rvol) !== null;
  const hasAvwap = numOrNull(item?.avwapDistPct ?? item?.avwap) !== null;
  const hasDebt = getDebtRatio(item) !== null;
  const missingFlag = String(item?.pivotGrade || item?.setupType || "").includes("ناقص بيانات");
  return hasPrice && hasRvol && (hasAvwap || hasDebt) && !missingFlag;
}

function getFilteredItems() {
  return state.items.filter((item) => {
    if (state.filters.completeOnly && !isDataComplete(item)) return false;
    if (state.filters.safeDebtOnly) {
      const debt = getDebtRatio(item);
      if (debt === null || debt > 0.33) return false;
    }
    if (state.filters.confirmedToolsOnly && getConfirmedCount(item) < 3) return false;
    return true;
  });
}

function getTargetsList(item) {
  if (Array.isArray(item?.targets) && item.targets.length > 0) return item.targets;
  if (Array.isArray(item?.plan?.targets) && item.plan.targets.length > 0) return item.plan.targets;
  if (item?.plan?.target) {
    return [{ level: 1, label: "T1", price: item.plan.target, upsidePct: null, rr: null, scaleOutPct: 100 }];
  }
  return [];
}

function getPivotBadgeClass(grade = "") {
  if (grade.includes("محظور")) return "badge-danger";
  if (grade.includes("ممتد") || grade.includes("ناقص")) return "badge-warn";
  if (grade.includes("ارتكاز قوي") || grade.includes("ارتداد")) return "badge-ok";
  return "badge-info";
}

function normalizeRadarPagination(payload) {
  const pag = payload?.pagination || {};
  const nextCursor = pag.nextCursor !== undefined ? pag.nextCursor : payload?.nextOffset ?? null;
  const hasMore = typeof pag.hasMore === "boolean" ? pag.hasMore : nextCursor !== null;
  return {
    cursor: pag.cursor ?? payload?.offset ?? 0,
    limit: pag.limit ?? payload?.count ?? 20,
    hasMore,
    nextCursor,
  };
}

function renderConnectionError(err) {
  const container = document.getElementById("details-card");
  if (!container) return;
  container.innerHTML = `
    <div class="error-box">
      <strong>تعذر الاتصال بـ Cloudflare Worker</strong>
      <div>الرابط الحالي: <code>${WORKER_BASE_URL}</code></div>
      <div>السبب: ${err?.message || "Failed to fetch"}</div>
      <div>تحقق من أن الـ Worker منشور وأن <code>CORS_HEADERS</code> مفعلة.</div>
    </div>
  `;
}

function buildChartSeries(item) {
  if (Array.isArray(item?.candles) && item.candles.length >= 5) {
    return item.candles.slice(-40).map((c, i) => ({
      label: c.t || `#${i + 1}`,
      close: Number(c.c ?? c.close ?? item.price ?? 1),
      vol: Number(c.v ?? c.volume ?? 1),
    }));
  }
  const base = Math.max(0.05, Number(item?.price || 1));
  const avwapDist = (numOrNull(item?.avwapDistPct) ?? 0) / 100;
  const vwapPrice = base / (1 + avwapDist);
  const rvol = Math.max(0.5, Number(item?.rvol || 1.2));
  const points = 24;
  const out = [];
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    const wave = Math.sin(i * 0.65) * 0.025 + Math.cos(i * 0.3) * 0.015;
    const trend = (t - 0.5) * (Number(item?.changePct || 0) / 100) * 0.6;
    const close = i === points - 1 ? base : Math.max(0.02, vwapPrice * (1 + trend + wave));
    const vol = Math.max(10, Math.round((0.5 + 0.5 * Math.abs(Math.sin(i * 0.9 + 1))) * rvol * 100));
    out.push({ label: `-${points - 1 - i}`, close, vol });
  }
  return out;
}

function drawStockChart(item) {
  const canvas = document.getElementById("stock-chart");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(300, Math.floor(rect.width || 700));
  const h = Math.max(200, Math.floor(rect.height || 250));
  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const series = buildChartSeries(item);
  const closes = series.map((p) => p.close);
  const vols = series.map((p) => p.vol);
  const targets = getTargetsList(item).map((t) => Number(t.price)).filter((n) => Number.isFinite(n));
  const stop = numOrNull(item?.plan?.stopLoss);

  const allPrices = [...closes, ...targets, ...(stop ? [stop] : [])];
  const minP = Math.min(...allPrices) * 0.97;
  const maxP = Math.max(...allPrices) * 1.03;
  const pad = { top: 18, right: 64, bottom: 40, left: 14 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const yPrice = (p) => pad.top + ((maxP - p) / Math.max(0.0001, maxP - minP)) * plotH;
  const xAt = (i) => pad.left + (i / Math.max(1, series.length - 1)) * plotW;

  ctx.strokeStyle = "rgba(148,163,184,0.12)";
  ctx.lineWidth = 1;
  for (let g = 0; g <= 4; g++) {
    const y = pad.top + (g / 4) * plotH;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
    const val = maxP - (g / 4) * (maxP - minP);
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px system-ui";
    ctx.fillText(`$${val.toFixed(2)}`, w - pad.right + 6, y + 4);
  }

  const maxVol = Math.max(...vols, 1);
  for (let i = 0; i < series.length; i++) {
    const vh = (vols[i] / maxVol) * 28;
    ctx.fillStyle = "rgba(52,211,153,0.16)";
    ctx.fillRect(xAt(i) - 3, h - pad.bottom - vh + 28, 6, vh);
  }

  const placedLabels = [];
  const minLabelGap = 15;

  const drawLevelLine = (price, color, label) => {
    if (!Number.isFinite(price) || price < minP || price > maxP) return;
    const y = yPrice(price);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(w - pad.right, y);
    ctx.stroke();
    ctx.setLineDash([]);

    let labelY = y - 4;
    for (const prevY of placedLabels) {
      if (Math.abs(labelY - prevY) < minLabelGap) {
        labelY = prevY - minLabelGap;
      }
    }
    labelY = Math.max(pad.top + 10, Math.min(h - pad.bottom - 4, labelY));
    placedLabels.push(labelY);

    ctx.fillStyle = "rgba(10, 16, 29, 0.85)";
    const text = `${label} $${price.toFixed(2)}`;
    ctx.font = "10px system-ui";
    const textW = ctx.measureText(text).width;
    ctx.fillRect(pad.left + 4, labelY - 10, textW + 8, 13);

    ctx.fillStyle = color;
    ctx.fillText(text, pad.left + 8, labelY);
    ctx.restore();
  };

  if (stop) drawLevelLine(stop, "#f87171", "SL");
  targets.forEach((p, idx) => drawLevelLine(p, "#34d399", `T${idx + 1}`));

  ctx.strokeStyle = "#60a5fa";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  series.forEach((p, i) => {
    const x = xAt(i);
    const y = yPrice(p.close);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function renderPivotPlanBlock(item) {
  const grade = item?.pivotGrade || item?.setupType || "يحتاج اختراق وثبات للدخول";
  const entryMode = item?.entryMode || "اختراق وثبات";
  const tools = item?.pivotTools || {};
  const confirmed = getConfirmedCount(item);
  const totalTools = Number(tools.totalTools ?? 4);
  const plan = item?.plan || {};
  const targets = getTargetsList(item);

  const toolChips = [
    `<span class="tool-chip ${tools.aboveVwap ? "ok" : ""}">VWAP/AVWAP</span>`,
    `<span class="tool-chip ${tools.aboveEma20 ? "ok" : ""}">EMA20</span>`,
    `<span class="tool-chip ${tools.aboveEma50 ? "ok" : ""}">EMA50</span>`,
    `<span class="tool-chip ${tools.strongRvol ? "ok" : ""}">RVOL ≥ 1.8x</span>`,
  ].join("");

  const targetsHtml = targets.length
    ? targets
        .map((t) => {
          const ups = typeof t.upsidePct === "number" ? ` (+${t.upsidePct}%)` : "";
          const rr = typeof t.rr === "number" ? ` | R:R ${t.rr}` : "";
          const lock = t.requiresToolsConfirmation ? " • يتطلب ثبات" : "";
          return `
            <div class="target-pill">
              <strong>T${t.level}</strong>
              <span class="ltr-num">$${Number(t.price).toFixed(2)}${ups}${rr}</span>
              <small>(${t.scaleOutPct ?? 0}%${lock})</small>
            </div>
          `;
        })
        .join("")
    : `<div class="target-pill">لا توجد أهداف محسوبة</div>`;

  const entryText =
    plan.entryLow && plan.entryHigh
      ? `$${Number(plan.entryLow).toFixed(2)} - $${Number(plan.entryHigh).toFixed(2)}`
      : "—";
  const stopText = plan.stopLoss ? `$${Number(plan.stopLoss).toFixed(2)}` : "—";

  return `
    <div class="pivot-plan-card">
      <div class="pivot-header">
        <span class="pivot-badge ${getPivotBadgeClass(grade)}">${grade}</span>
        <span class="pivot-mode">${entryMode}</span>
        <span class="pivot-tools-count ltr-num">ثبات الأدوات: ${confirmed}/${totalTools}</span>
      </div>
      <div class="pivot-tools-row">${toolChips}</div>
      <div class="pivot-levels-row">
        <span>الدخول: <strong class="ltr-num">${entryText}</strong></span>
        <span>وقف الخسارة: <strong class="ltr-num">${stopText}</strong></span>
      </div>
      <div class="targets-grid">${targetsHtml}</div>
    </div>
  `;
}

function syncScopeButtons() {
  document.querySelectorAll(".scope-btn[data-scope]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.scope === state.scope);
  });
}

async function setScope(nextScope) {
  const safeScope = ["market", "watchlist", "all"].includes(nextScope) ? nextScope : "market";
  if (state.scope === safeScope && state.items.length > 0) return;
  state.scope = safeScope;
  state.cursor = 0;
  state.hasMore = false;
  syncScopeButtons();
  await fetchRadarFeed({ append: false, force: false });
}

async function fetchRadarFeed({ append = false, force = false } = {}) {
  if (state.isLoading) return;
  state.isLoading = true;

  const refreshBtn = document.getElementById("refresh-btn");
  const loadMoreBtn = document.getElementById("load-more-btn");
  if (refreshBtn) refreshBtn.disabled = true;
  if (loadMoreBtn) loadMoreBtn.disabled = true;

  setStatus(
    append ? `جاري تحميل المزيد من النطاق (${state.scope})...` : `جاري تحديث رادار الأسهم (${state.scope})...`,
    "loading"
  );

  try {
    const cursor = append ? state.cursor : 0;
    const params = new URLSearchParams({
      scope: state.scope,
      cursor: String(cursor),
      limit: String(state.limit),
      watchlist: state.watchlist.join(","),
    });
    if (force) params.set("force", "1");

    const res = await fetch(`${WORKER_BASE_URL}/radar-feed?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const pag = normalizeRadarPagination(data);
    const incoming = Array.isArray(data.items) ? data.items : [];

    if (append) {
      const seen = new Set(state.items.map((x) => x.ticker));
      const merged = [...state.items];
      for (const row of incoming) {
        if (!seen.has(row.ticker)) {
          seen.add(row.ticker);
          merged.push(row);
        }
      }
      state.items = merged;
    } else {
      state.items = incoming;
    }

    state.hasMore = pag.hasMore;
    state.cursor = pag.nextCursor ?? cursor;

    const snapEl = document.getElementById("snapshot-meta");
    if (snapEl) {
      const ts = data.snapshot_ts ? new Date(data.snapshot_ts).toLocaleTimeString("ar-SA") : "الآن";
      snapEl.textContent = `آخر لقطة: ${ts} • الإجمالي: ${state.items.length}`;
    }

    renderRadarList();

    const visible = getFilteredItems();
    if (visible.length > 0) {
      const stillExists = visible.some((x) => x.ticker === state.selectedSymbol);
      if (!state.selectedSymbol || (!append && !stillExists)) {
        await selectSymbol(visible[0].ticker);
      }
    }

    setStatus(`تم التحديث (${state.scope}) — ${visible.length} معروض من ${state.items.length}`, "ok");
  } catch (err) {
    console.error("[RADAR_FEED_ERROR]", err);
    setStatus(`تعذر جلب بيانات الرادار: ${err?.message || "Failed to fetch"}`, "error");
    renderConnectionError(err);
  } finally {
    state.isLoading = false;
    if (refreshBtn) refreshBtn.disabled = false;
    if (loadMoreBtn) loadMoreBtn.disabled = !state.hasMore;
  }
}

async function selectSymbol(symbol) {
  const cleanSymbol = String(symbol || "").trim().toUpperCase();
  if (!cleanSymbol) return;

  state.selectedSymbol = cleanSymbol;
  renderRadarList();
  setStatus(`جاري فحص ${cleanSymbol}...`, "loading");

  const feedFallback = state.items.find((x) => String(x.ticker || x.symbol).toUpperCase() === cleanSymbol);

  try {
    const res = await fetch(`${WORKER_BASE_URL}/quote?symbol=${encodeURIComponent(cleanSymbol)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const item = await res.json();
    if (item?.ok === false) throw new Error(item?.error || "تعذر جلب السهم");

    const merged = feedFallback ? { ...feedFallback, ...item, plan: item.plan || feedFallback.plan } : item;
    renderDetailsCard(merged);
    setStatus(`تم عرض خطة ${cleanSymbol} (${merged.pivotGrade || merged.setupType || "—"})`, "ok");
  } catch (err) {
    console.error("[QUOTE_ERROR]", err);
    setStatus(`تعذر فحص ${cleanSymbol}: ${err?.message || "خطأ"}`, "error");
    if (feedFallback) {
      renderDetailsCard(feedFallback);
    } else {
      renderConnectionError(err);
    }
  }
}

function toggleWatchlist(symbol) {
  const clean = String(symbol || "").trim().toUpperCase();
  if (!clean) return;
  const idx = state.watchlist.indexOf(clean);
  if (idx >= 0) {
    state.watchlist.splice(idx, 1);
    setStatus(`تمت إزالة ${clean} من قائمة المراقبة`, "info");
  } else {
    state.watchlist.unshift(clean);
    setStatus(`تمت إضافة ${clean} إلى قائمة المراقبة`, "ok");
  }
  saveWatchlist();
  if (lastRenderedItem) renderDetailsCard(lastRenderedItem);
  if (state.scope === "watchlist") fetchRadarFeed({ append: false, force: false });
}

function renderRadarList() {
  const container = document.getElementById("radar-list");
  const countEl = document.getElementById("radar-count");
  const visible = getFilteredItems();

  if (countEl) countEl.textContent = String(visible.length);
  if (!container) return;

  if (!visible.length) {
    container.innerHTML = `<div class="empty-state">لا توجد أسهم تطابق الفلاتر الحالية.</div>`;
  } else {
    container.innerHTML = visible
      .map((item) => {
        const ticker = item.ticker || item.symbol || "—";
        const grade = item.pivotGrade || item.setupType || "—";
        const t1 = getTargetsList(item)[0];
        const isWatched = state.watchlist.includes(ticker);
        const debt = getDebtRatio(item);
        const debtLabel = debt !== null ? `L/A ${(debt * 100).toFixed(0)}%` : "L/A —";
        return `
          <button class="radar-row ${state.selectedSymbol === ticker ? "active" : ""}" data-symbol="${ticker}" type="button">
            <div>
              <strong>${ticker}</strong> ${isWatched ? "★" : ""}
              <small class="ltr-num">$${Number(item.price || 0).toFixed(2)}</small>
            </div>
            <span class="pivot-badge ${getPivotBadgeClass(grade)}">${grade}</span>
            <small class="ltr-num">Score ${item.squeezeScore ?? "—"} | T1 ${t1 ? `$${t1.price}` : "—"} | ${debtLabel}</small>
          </button>
        `;
      })
      .join("");

    container.querySelectorAll("[data-symbol]").forEach((el) => {
      el.addEventListener("click", () => selectSymbol(el.dataset.symbol));
    });
  }

  const loadMoreBtn = document.getElementById("load-more-btn");
  if (loadMoreBtn) loadMoreBtn.disabled = !state.hasMore || state.isLoading;
}

function renderDetailsCard(item) {
  lastRenderedItem = item;
  const container = document.getElementById("details-card");
  if (!container) return;

  const symbol = item.ticker || item.symbol || "—";
  const isWatched = state.watchlist.includes(symbol);
  const debt = getDebtRatio(item);
  const debtText = debt !== null ? `${(debt * 100).toFixed(1)}%` : "غير متوفر";
  const highDebtWarn = debt !== null && debt > 0.33;

  const floatText = formatCompactNum(item.freeFloat ?? item.floatShares ?? item.float);
  const shortText = formatPctOrDash(item.shortInterestPct ?? item.shortFloatPct ?? item.shortInterest);
  const ctbText = formatPctOrDash(item.ctbPct ?? item.costToBorrowPct ?? item.ctb);
  const mcapText = formatCompactNum(item.marketCap ?? item.mcap);
  const secList = Array.isArray(item.filings)
    ? item.filings
    : Array.isArray(item.secFilings)
      ? item.secFilings
      : Array.isArray(item.news)
        ? item.news
        : [];

  container.innerHTML = `
    <div class="details-head">
      <h3>${symbol} — <span class="ltr-num">$${Number(item.price || 0).toFixed(2)} (${item.changePct ?? 0}%)</span></h3>
      <div class="details-actions">
        <span>CIK: ${item.cik || "—"}</span>
        <button id="toggle-watch-btn" type="button">${isWatched ? "إزالة من المراقبة" : "إضافة للمراقبة"}</button>
      </div>
    </div>

    ${highDebtWarn ? `<div class="warn-banner">تحذير مخاطر: نسبة الديون (L/A) عند ${debtText} وتتجاوز حد 33%.</div>` : ""}

    <div class="chart-panel">
      <div class="chart-header">
        <strong>شارت السهم والمستويات</strong>
        <div class="chart-legend">
          <span>السعر</span>
          <span>VWAP/AVWAP</span>
          <span>T1–T3</span>
          <span>وقف الخسارة</span>
          <span>الحجم</span>
        </div>
      </div>
      <canvas id="stock-chart" class="chart-canvas"></canvas>
    </div>

    ${renderPivotPlanBlock(item)}

    <div class="metrics-grid">
      <div class="metric-box">RVOL<strong class="ltr-num">${item.rvol ?? "—"}x</strong></div>
      <div class="metric-box">AVWAP<strong class="ltr-num">${formatPctOrDash(item.avwapDistPct)}</strong></div>
      <div class="metric-box">ATR<strong class="ltr-num">${formatPctOrDash(item.atrPct)}</strong></div>
      <div class="metric-box">الديون (L/A)<strong class="ltr-num">${debtText}</strong></div>
      <div class="metric-box">Free Float<strong class="ltr-num">${floatText}</strong></div>
      <div class="metric-box">Short Interest<strong class="ltr-num">${shortText}</strong></div>
      <div class="metric-box">CTB<strong class="ltr-num">${ctbText}</strong></div>
      <div class="metric-box">Market Cap<strong class="ltr-num">${mcapText}</strong></div>
    </div>

    <div class="intel-section">
      <h4>إشعارات SEC والأخبار</h4>
      ${
        secList.length
          ? `<ul class="news-list">${secList.slice(0, 5).map((n) => `<li>${typeof n === "string" ? n : n.title || n.form || JSON.stringify(n)}</li>`).join("")}</ul>`
          : `<div class="details-meta">لا توجد إشعارات SEC أو أخبار إضافية مرفقة لهذا الرمز حالياً.</div>`
      }
    </div>

    <button id="share-tg-btn" type="button">إرسال إلى التليجرام</button>
  `;

  drawStockChart(item);

  document.getElementById("toggle-watch-btn")?.addEventListener("click", () => toggleWatchlist(symbol));

  document.getElementById("share-tg-btn")?.addEventListener("click", async (ev) => {
    const btn = ev.currentTarget;
    btn.disabled = true;
    setStatus(`جاري إرسال ${symbol} إلى التليجرام...`, "loading");
    try {
      const res = await fetch(`${WORKER_BASE_URL}/share-telegram`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symbol }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || "فشل الإرسال");
      setStatus(`تم إرسال ${symbol} إلى التليجرام بنجاح`, "ok");
    } catch (err) {
      setStatus(`تعذر الإرسال إلى التليجرام: ${err?.message || "خطأ"}`, "error");
    } finally {
      btn.disabled = false;
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  syncScopeButtons();

  document.querySelectorAll(".scope-btn[data-scope]").forEach((btn) => {
    btn.addEventListener("click", () => setScope(btn.dataset.scope));
  });

  const bindFilter = (id, key) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      state.filters[key] = Boolean(e.target.checked);
      renderRadarList();
    });
  };
  bindFilter("filter-complete", "completeOnly");
  bindFilter("filter-safe-debt", "safeDebtOnly");
  bindFilter("filter-confirmed-tools", "confirmedToolsOnly");

  document.getElementById("symbol-search-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("symbol-search-input");
    const symbol = String(input?.value || "").trim().toUpperCase();
    if (!symbol) {
      setStatus("أدخل رمز السهم أولاً (مثال: UAMY)", "info");
      input?.focus();
      return;
    }
    selectSymbol(symbol);
  });

  document.getElementById("refresh-btn")?.addEventListener("click", () => {
    state.cursor = 0;
    fetchRadarFeed({ append: false, force: true });
  });

  document.getElementById("load-more-btn")?.addEventListener("click", () => {
    fetchRadarFeed({ append: true, force: false });
  });

  window.addEventListener("resize", () => {
    if (lastRenderedItem) drawStockChart(lastRenderedItem);
  });

  fetchRadarFeed({ append: false, force: false });
});
