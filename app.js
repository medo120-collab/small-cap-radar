function resolveWorkerBaseUrl() {
  const fromQuery = new URLSearchParams(window.location.search).get("worker");
  const raw =
    fromQuery ||
    window.RADAR_WORKER_URL ||
    "https://small-cap-radar-proxy.eem23770.workers.dev";
  return String(raw).trim().replace(/\/+$/, "");
}

function safeReadWatchlist() {
  try {
    const parsed = JSON.parse(
      localStorage.getItem("radar_watchlist") || '["UAMY","BRSP","BATL"]'
    );
    if (!Array.isArray(parsed)) return ["UAMY", "BRSP", "BATL"];
    const clean = parsed
      .map((s) => String(s || "").trim().toUpperCase())
      .filter((s) => /^[A-Z0-9.\-]{1,10}$/.test(s));
    return clean.length ? Array.from(new Set(clean)) : ["UAMY", "BRSP", "BATL"];
  } catch {
    return ["UAMY", "BRSP", "BATL"];
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const WORKER_BASE_URL = resolveWorkerBaseUrl();
const DEBT_SAFETY_LIMIT = 0.33;

const state = {
  items: [],
  cursor: 0,
  limit: 20,
  hasMore: false,
  scope: "market",
  selectedSymbol: null,
  isLoading: false,
  snapshotTs: null,
  watchlist: safeReadWatchlist(),
  filters: {
    completeOnly: false,
    safeDebtOnly: false,
    confirmedToolsOnly: false,
  },
};

let lastRenderedItem = null;
let feedAbortController = null;
let quoteAbortController = null;
let chartHoverIndex = null;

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

function formatPrice(val, fallback = "—") {
  const n = numOrNull(val);
  if (n === null) return fallback;
  return n < 1 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`;
}

function formatPctOrDash(val, decimals = 2) {
  const n = numOrNull(val);
  if (n === null) return "—";
  const rounded = Number(n.toFixed(decimals));
  return `${rounded}%`;
}

function formatCompactNum(val) {
  const n = numOrNull(val);
  if (n === null) return "—";
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${(n / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return String(Number(n.toFixed(2)));
}

function getDebtRatio(item) {
  const direct = numOrNull(
    item?.debtToAssets ??
      item?.debt_to_assets ??
      item?.leverageRatio ??
      item?.liabilitiesToAssets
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

function getCompletenessMeta(item) {
  const checks = [
    numOrNull(item?.price) !== null && Number(item.price) > 0,
    numOrNull(item?.rvol) !== null,
    numOrNull(item?.avwapDistPct ?? item?.avwap) !== null,
    numOrNull(item?.atrPct ?? item?.atr) !== null,
    getDebtRatio(item) !== null,
    numOrNull(item?.freeFloat ?? item?.floatShares ?? item?.float) !== null,
    numOrNull(item?.marketCap ?? item?.mcap) !== null,
  ];
  const passed = checks.filter(Boolean).length;
  const pct = Math.round((passed / checks.length) * 100);
  const missingFlag = String(item?.pivotGrade || item?.setupType || "").includes("ناقص بيانات");
  const isComplete = passed >= 4 && !missingFlag;
  return { passed, total: checks.length, pct, isComplete };
}

function isDataComplete(item) {
  return getCompletenessMeta(item).isComplete;
}

function getFilteredItems() {
  return state.items.filter((item) => {
    if (state.filters.completeOnly && !isDataComplete(item)) return false;
    if (state.filters.safeDebtOnly) {
      const debt = getDebtRatio(item);
      if (debt === null || debt > DEBT_SAFETY_LIMIT) return false;
    }
    if (state.filters.confirmedToolsOnly && getConfirmedCount(item) < 3) return false;
    return true;
  });
}

function getTargetsList(item) {
  if (Array.isArray(item?.targets) && item.targets.length > 0) return item.targets;
  if (Array.isArray(item?.plan?.targets) && item.plan.targets.length > 0) return item.plan.targets;
  if (item?.plan?.target) {
    return [
      {
        level: 1,
        label: "T1",
        price: item.plan.target,
        upsidePct: null,
        rr: null,
        scaleOutPct: 100,
      },
    ];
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
  const nextCursor =
    pag.nextCursor !== undefined ? pag.nextCursor : payload?.nextOffset ?? null;
  const hasMore =
    typeof pag.hasMore === "boolean" ? pag.hasMore : nextCursor !== null;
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
      <div>الرابط الحالي: <code>${escapeHtml(WORKER_BASE_URL)}</code></div>
      <div>السبب: ${escapeHtml(err?.message || "Failed to fetch")}</div>
      <div>تحقق من أن الـ Worker منشور وأن <code>CORS_HEADERS</code> مفعلة.</div>
    </div>
  `;
}

function buildChartSeries(item) {
  if (Array.isArray(item?.candles) && item.candles.length >= 5) {
    return item.candles.slice(-40).map((c, i) => ({
      label: c.t || `#${i + 1}`,
      close: Math.max(0.01, Number(c.c ?? c.close ?? item.price ?? 1)),
      vol: Math.max(1, Number(c.v ?? c.volume ?? 1)),
      isSynthetic: false,
    }));
  }
  const base = Math.max(0.05, Number(item?.price || 1));
  const avwapDist = (numOrNull(item?.avwapDistPct) ?? 0) / 100;
  const vwapPrice = base / Math.max(0.2, 1 + avwapDist);
  const rvol = Math.max(0.5, Number(item?.rvol || 1.2));
  const points = 24;
  const out = [];
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);
    const wave = Math.sin(i * 0.65) * 0.022 + Math.cos(i * 0.3) * 0.012;
    const trend = (t - 0.5) * (Number(item?.changePct || 0) / 100) * 0.6;
    const close =
      i === points - 1
        ? base
        : Math.max(0.02, vwapPrice * (1 + trend + wave));
    const vol = Math.max(
      10,
      Math.round((0.5 + 0.5 * Math.abs(Math.sin(i * 0.9 + 1))) * rvol * 100)
    );
    out.push({ label: `-${points - 1 - i}`, close, vol, isSynthetic: true });
  }
  return out;
}

function computeVwapReference(item, series) {
  const explicit = numOrNull(item?.vwap ?? item?.avwapPrice);
  if (explicit !== null && explicit > 0) return explicit;
  const base = numOrNull(item?.price);
  const distPct = numOrNull(item?.avwapDistPct);
  if (base !== null && distPct !== null) {
    return base / Math.max(0.2, 1 + distPct / 100);
  }
  if (!series.length) return null;
  const sum = series.reduce((acc, p) => acc + p.close, 0);
  return sum / series.length;
}

function drawStockChart(item) {
  const canvas = document.getElementById("stock-chart");
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(300, Math.floor(rect.width || 700));
  const h = Math.max(210, Math.floor(rect.height || 250));
  canvas.width = w * dpr;
  canvas.height = h * dpr;

  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, w, h);

  const series = buildChartSeries(item);
  const closes = series.map((p) => p.close);
  const vols = series.map((p) => p.vol);
  const targets = getTargetsList(item)
    .map((t) => Number(t.price))
    .filter((n) => Number.isFinite(n));
  const stop = numOrNull(item?.plan?.stopLoss);
  const vwapRef = computeVwapReference(item, series);

  const allPrices = [
    ...closes,
    ...targets,
    ...(stop ? [stop] : []),
    ...(vwapRef ? [vwapRef] : []),
  ];
  const minP = Math.min(...allPrices) * 0.97;
  const maxP = Math.max(...allPrices) * 1.03;
  const pad = { top: 18, right: 66, bottom: 40, left: 14 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const yPrice = (p) =>
    pad.top + ((maxP - p) / Math.max(0.0001, maxP - minP)) * plotH;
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
    ctx.fillText(formatPrice(val), w - pad.right + 6, y + 4);
  }

  const maxVol = Math.max(...vols, 1);
  for (let i = 0; i < series.length; i++) {
    const vh = (vols[i] / maxVol) * 28;
    const isHover = chartHoverIndex === i;
    ctx.fillStyle = isHover
      ? "rgba(52,211,153,0.42)"
      : "rgba(52,211,153,0.16)";
    ctx.fillRect(xAt(i) - 3, h - pad.bottom - vh + 28, 6, vh);
  }

  const placedLabels = [];
  const minLabelGap = 15;

  const drawLevelLine = (price, color, label, dash = [5, 4]) => {
    if (!Number.isFinite(price) || price < minP || price > maxP) return;
    const y = yPrice(price);
    ctx.save();
    ctx.setLineDash(dash);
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

    const text = `${label} ${formatPrice(price)}`;
    ctx.font = "10px system-ui";
    const textW = ctx.measureText(text).width;
    ctx.fillStyle = "rgba(10, 16, 29, 0.88)";
    ctx.fillRect(pad.left + 4, labelY - 10, textW + 8, 13);

    ctx.fillStyle = color;
    ctx.fillText(text, pad.left + 8, labelY);
    ctx.restore();
  };

  if (vwapRef) drawLevelLine(vwapRef, "#fbbf24", "VWAP", [2, 3]);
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

  if (
    chartHoverIndex !== null &&
    chartHoverIndex >= 0 &&
    chartHoverIndex < series.length
  ) {
    const pt = series[chartHoverIndex];
    const hx = xAt(chartHoverIndex);
    const hy = yPrice(pt.close);

    ctx.save();
    ctx.strokeStyle = "rgba(226,232,240,0.35)";
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, pad.top);
    ctx.lineTo(hx, h - pad.bottom + 28);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#60a5fa";
    ctx.beginPath();
    ctx.arc(hx, hy, 4, 0, Math.PI * 2);
    ctx.fill();

    const boxText = `${pt.label} | ${formatPrice(pt.close)} | Vol ${formatCompactNum(pt.vol)}`;
    ctx.font = "11px system-ui";
    const boxW = ctx.measureText(boxText).width + 14;
    const boxX = Math.min(w - pad.right - boxW - 4, Math.max(pad.left + 4, hx - boxW / 2));
    const boxY = pad.top + 4;

    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
    ctx.fillRect(boxX, boxY, boxW, 22);
    ctx.strokeRect(boxX, boxY, boxW, 22);

    ctx.fillStyle = "#f8fafc";
    ctx.fillText(boxText, boxX + 7, boxY + 15);
    ctx.restore();
  }

  canvas.onmousemove = (ev) => {
    const r = canvas.getBoundingClientRect();
    const relX = ev.clientX - r.left - pad.left;
    if (relX < 0 || relX > plotW) {
      if (chartHoverIndex !== null) {
        chartHoverIndex = null;
        drawStockChart(item);
      }
      return;
    }
    const idx = Math.round((relX / Math.max(1, plotW)) * (series.length - 1));
    if (idx !== chartHoverIndex) {
      chartHoverIndex = idx;
      drawStockChart(item);
    }
  };

  canvas.onmouseleave = () => {
    if (chartHoverIndex !== null) {
      chartHoverIndex = null;
      drawStockChart(item);
    }
  };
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
          const ups =
            typeof t.upsidePct === "number"
              ? ` (${t.upsidePct >= 0 ? "+" : ""}${t.upsidePct}%)`
              : "";
          const rr = typeof t.rr === "number" ? ` | R:R ${t.rr}` : "";
          const lock = t.requiresToolsConfirmation ? " • يتطلب ثبات" : "";
          return `
            <div class="target-pill">
              <strong>T${escapeHtml(t.level)}</strong>
              <span class="ltr-num">${formatPrice(t.price)}${escapeHtml(ups)}${escapeHtml(rr)}</span>
              <small>(${escapeHtml(t.scaleOutPct ?? 0)}%${escapeHtml(lock)})</small>
            </div>
          `;
        })
        .join("")
    : `<div class="target-pill">لا توجد أهداف محسوبة</div>`;

  const entryLow = numOrNull(plan.entryLow);
  const entryHigh = numOrNull(plan.entryHigh);
  const entryText =
    entryLow !== null && entryHigh !== null
      ? `${formatPrice(entryLow)} - ${formatPrice(entryHigh)}`
      : "—";
  const stopText = formatPrice(plan.stopLoss);

  return `
    <div class="pivot-plan-card">
      <div class="pivot-header">
        <span class="pivot-badge ${getPivotBadgeClass(grade)}">${escapeHtml(grade)}</span>
        <span class="pivot-mode">${escapeHtml(entryMode)}</span>
        <span class="pivot-tools-count ltr-num">ثبات الأدوات: ${confirmed}/${totalTools}</span>
      </div>
      <div class="pivot-tools-row">${toolChips}</div>
      <div class="pivot-levels-row">
        <span>الدخول: <strong class="ltr-num">${escapeHtml(entryText)}</strong></span>
        <span>وقف الخسارة: <strong class="ltr-num">${escapeHtml(stopText)}</strong></span>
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
  const safeScope = ["market", "watchlist", "all"].includes(nextScope)
    ? nextScope
    : "market";
  if (state.scope === safeScope && state.items.length > 0) return;
  state.scope = safeScope;
  state.cursor = 0;
  state.hasMore = false;
  syncScopeButtons();
  await fetchRadarFeed({ append: false, force: false });
}

async function fetchRadarFeed({ append = false, force = false } = {}) {
  if (feedAbortController) feedAbortController.abort();
  feedAbortController = new AbortController();

  state.isLoading = true;
  const refreshBtn = document.getElementById("refresh-btn");
  const loadMoreBtn = document.getElementById("load-more-btn");
  if (refreshBtn) refreshBtn.disabled = true;
  if (loadMoreBtn) loadMoreBtn.disabled = true;

  setStatus(
    append
      ? `جاري تحميل المزيد من النطاق (${state.scope})...`
      : `جاري تحديث رادار الأسهم (${state.scope})...`,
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

    const res = await fetch(`${WORKER_BASE_URL}/radar-feed?${params.toString()}`, {
      signal: feedAbortController.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json();
    const pag = normalizeRadarPagination(data);
    const incoming = Array.isArray(data.items) ? data.items : [];

    if (append) {
      const seen = new Set(state.items.map((x) => x.ticker || x.symbol));
      const merged = [...state.items];
      for (const row of incoming) {
        const key = row.ticker || row.symbol;
        if (key && !seen.has(key)) {
          seen.add(key);
          merged.push(row);
        }
      }
      state.items = merged;
    } else {
      state.items = incoming;
    }

    state.hasMore = pag.hasMore;
    state.cursor = pag.nextCursor ?? cursor;
    state.snapshotTs = data.snapshot_ts || null;

    const snapEl = document.getElementById("snapshot-meta");
    if (snapEl) {
      const ts = data.snapshot_ts
        ? new Date(data.snapshot_ts).toLocaleTimeString("ar-SA")
        : "الآن";
      snapEl.textContent = `آخر لقطة: ${ts} • الإجمالي: ${state.items.length}`;
    }

    renderRadarList();

    const visible = getFilteredItems();
    if (visible.length > 0) {
      const firstTicker = visible[0].ticker || visible[0].symbol;
      const stillExists = visible.some(
        (x) => (x.ticker || x.symbol) === state.selectedSymbol
      );
      if (!state.selectedSymbol || (!append && !stillExists)) {
        await selectSymbol(firstTicker);
      }
    }

    setStatus(
      `تم التحديث (${state.scope}) — ${visible.length} معروض من ${state.items.length}`,
      "ok"
    );
  } catch (err) {
    if (err?.name === "AbortError") return;
    console.error("[RADAR_FEED_ERROR]", err);
    setStatus(
      `تعذر جلب بيانات الرادار: ${err?.message || "Failed to fetch"}`,
      "error"
    );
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

  if (quoteAbortController) quoteAbortController.abort();
  quoteAbortController = new AbortController();
  chartHoverIndex = null;

  state.selectedSymbol = cleanSymbol;
  renderRadarList();
  setStatus(`جاري فحص ${cleanSymbol}...`, "loading");

  const feedFallback = state.items.find(
    (x) => String(x.ticker || x.symbol).toUpperCase() === cleanSymbol
  );

  try {
    const res = await fetch(
      `${WORKER_BASE_URL}/quote?symbol=${encodeURIComponent(cleanSymbol)}`,
      { signal: quoteAbortController.signal }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const item = await res.json();
    if (item?.ok === false) throw new Error(item?.error || "تعذر جلب السهم");

    const merged = feedFallback
      ? {
          ...feedFallback,
          ...item,
          price: item.price ?? feedFallback.price,
          plan: item.plan || feedFallback.plan,
        }
      : item;
    renderDetailsCard(merged);
    setStatus(
      `تم عرض خطة ${cleanSymbol} (${merged.pivotGrade || merged.setupType || "—"})`,
      "ok"
    );
  } catch (err) {
    if (err?.name === "AbortError") return;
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
  renderRadarList();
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
        const ticker = String(item.ticker || item.symbol || "—").toUpperCase();
        const grade = item.pivotGrade || item.setupType || "—";
        const t1 = getTargetsList(item)[0];
        const isWatched = state.watchlist.includes(ticker);
        const debt = getDebtRatio(item);
        const debtLabel =
          debt !== null ? `L/A ${(debt * 100).toFixed(0)}%` : "L/A —";
        const comp = getCompletenessMeta(item);
        return `
          <button class="radar-row ${state.selectedSymbol === ticker ? "active" : ""}" data-symbol="${escapeHtml(ticker)}" type="button">
            <div>
              <strong>${escapeHtml(ticker)}</strong> ${isWatched ? "★" : ""}
              <small class="ltr-num">${formatPrice(item.price)}</small>
            </div>
            <span class="pivot-badge ${getPivotBadgeClass(grade)}">${escapeHtml(grade)}</span>
            <small class="ltr-num">Score ${escapeHtml(item.squeezeScore ?? "—")} | T1 ${t1 ? formatPrice(t1.price) : "—"} | ${escapeHtml(debtLabel)} | ${comp.pct}%</small>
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

  const symbol = String(item.ticker || item.symbol || "—").toUpperCase();
  const isWatched = state.watchlist.includes(symbol);
  const debt = getDebtRatio(item);
  const debtText = debt !== null ? `${(debt * 100).toFixed(1)}%` : "غير متوفر";
  const highDebtWarn = debt !== null && debt > DEBT_SAFETY_LIMIT;
  const comp = getCompletenessMeta(item);

  const floatText = formatCompactNum(
    item.freeFloat ?? item.floatShares ?? item.float
  );
  const shortText = formatPctOrDash(
    item.shortInterestPct ?? item.shortFloatPct ?? item.shortInterest
  );
  const ctbText = formatPctOrDash(
    item.ctbPct ?? item.costToBorrowPct ?? item.ctb
  );
  const mcapText = formatCompactNum(item.marketCap ?? item.mcap);
  const changeNum = numOrNull(item.changePct);
  const changeText =
    changeNum === null
      ? "—"
      : `${changeNum >= 0 ? "+" : ""}${changeNum.toFixed(2)}%`;

  const secList = Array.isArray(item.filings)
    ? item.filings
    : Array.isArray(item.secFilings)
      ? item.secFilings
      : Array.isArray(item.news)
        ? item.news
        : [];

  container.innerHTML = `
    <div class="details-head">
      <h3>${escapeHtml(symbol)} — <span class="ltr-num">${formatPrice(item.price)} (${escapeHtml(changeText)})</span></h3>
      <div class="details-actions">
        <span>CIK: ${escapeHtml(item.cik || "—")}</span>
        <span class="ltr-num">اكتمال: ${comp.pct}%</span>
        <button id="toggle-watch-btn" type="button">${isWatched ? "إزالة من المراقبة" : "إضافة للمراقبة"}</button>
      </div>
    </div>

    ${
      highDebtWarn
        ? `<div class="warn-banner">تحذير مخاطر: نسبة الديون (L/A) عند ${escapeHtml(debtText)} وتتجاوز حد 33%.</div>`
        : ""
    }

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
      <div class="metric-box">RVOL<strong class="ltr-num">${escapeHtml(item.rvol ?? "—")}x</strong></div>
      <div class="metric-box">AVWAP<strong class="ltr-num">${escapeHtml(formatPctOrDash(item.avwapDistPct))}</strong></div>
      <div class="metric-box">ATR<strong class="ltr-num">${escapeHtml(formatPctOrDash(item.atrPct))}</strong></div>
      <div class="metric-box">الديون (L/A)<strong class="ltr-num">${escapeHtml(debtText)}</strong></div>
      <div class="metric-box">Free Float<strong class="ltr-num">${escapeHtml(floatText)}</strong></div>
      <div class="metric-box">Short Interest<strong class="ltr-num">${escapeHtml(shortText)}</strong></div>
      <div class="metric-box">CTB<strong class="ltr-num">${escapeHtml(ctbText)}</strong></div>
      <div class="metric-box">Market Cap<strong class="ltr-num">${escapeHtml(mcapText)}</strong></div>
    </div>

    <div class="intel-section">
      <h4>إشعارات SEC والأخبار</h4>
      ${
        secList.length
          ? `<ul class="news-list">${secList
              .slice(0, 5)
              .map((n) => {
                const label =
                  typeof n === "string"
                    ? n
                    : n?.title || n?.form || JSON.stringify(n);
                return `<li>${escapeHtml(label)}</li>`;
              })
              .join("")}</ul>`
          : `<div class="details-meta">لا توجد إشعارات SEC أو أخبار إضافية مرفقة لهذا الرمز حالياً.</div>`
      }
    </div>

    <button id="share-tg-btn" type="button">إرسال إلى التليجرام</button>
  `;

  drawStockChart(item);

  document
    .getElementById("toggle-watch-btn")
    ?.addEventListener("click", () => toggleWatchlist(symbol));

  document
    .getElementById("share-tg-btn")
    ?.addEventListener("click", async (ev) => {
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
        setStatus(
          `تعذر الإرسال إلى التليجرام: ${err?.message || "خطأ"}`,
          "error"
        );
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
