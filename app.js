function resolveWorkerBaseUrl() {
  const fromQuery = new URLSearchParams(window.location.search).get("worker");
  const raw = fromQuery || window.RADAR_WORKER_URL || "https://small-cap-radar-proxy.workers.dev";
  return String(raw).trim().replace(/\/+$/, "");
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
  watchlist: JSON.parse(localStorage.getItem("radar_watchlist") || '["UAMY","BRSP","BATL"]'),
};

let lastRenderedItem = null;

function setStatus(message, type = "info") {
  const bar = document.getElementById("status-bar");
  if (!bar) return;
  bar.textContent = message;
  bar.dataset.statusType = type;
}

function saveWatchlist() {
  localStorage.setItem("radar_watchlist", JSON.stringify(state.watchlist));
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
  if (grade.includes("ممتد")) return "badge-warn";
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
  const isDefaultPlaceholder = WORKER_BASE_URL.includes("small-cap-radar-proxy.workers.dev");
  container.innerHTML = `
    <div class="error-box">
      <strong>تعذر الاتصال بـ Cloudflare Worker</strong>
      <div>الرابط الحالي: <code>${WORKER_BASE_URL}</code></div>
      <div>السبب: ${err?.message || "Failed to fetch"}</div>
      ${
        isDefaultPlaceholder
          ? `<div>الرابط الحالي افتراضي وغير منشور (NXDOMAIN). افتح <strong>Workers & Pages</strong> في Cloudflare وانسخ رابط الـ Worker الحقيقي ثم ضعه في <code>window.RADAR_WORKER_URL</code> داخل <code>index.html</code>.</div>`
          : `<div>تحقق من أن الـ Worker منشور وأن <code>CORS_HEADERS</code> مفعلة.</div>`
      }
    </div>
  `;
}

function renderPivotPlanBlock(item) {
  const grade = item?.pivotGrade || item?.setupType || "يحتاج اختراق وثبات للدخول";
  const entryMode = item?.entryMode || "اختراق وثبات";
  const tools = item?.pivotTools || {};
  const confirmed = Number(tools.confirmedCount ?? 0);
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
          return `<div class="target-pill"><strong>T${t.level}</strong>: $${Number(t.price).toFixed(2)}${ups}${rr}<small>(${t.scaleOutPct ?? 0}%${lock})</small></div>`;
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
        <span class="pivot-tools-count">ثبات الأدوات: ${confirmed}/${totalTools}</span>
      </div>
      <div class="pivot-tools-row">${toolChips}</div>
      <div class="pivot-levels-row">
        <span>الدخول: <strong>${entryText}</strong></span>
        <span>وقف الخسارة: <strong>${stopText}</strong></span>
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

    renderRadarList();

    if (state.items.length > 0) {
      const stillExists = state.items.some((x) => x.ticker === state.selectedSymbol);
      if (!state.selectedSymbol || (!append && !stillExists)) {
        await selectSymbol(state.items[0].ticker);
      }
    }

    const updatedLabel = data.snapshot_ts
      ? new Date(data.snapshot_ts).toLocaleTimeString("ar-SA")
      : "الآن";
    setStatus(
      `تم التحديث (${state.scope}) — ${state.items.length} سهم • آخر لقطة: ${updatedLabel}`,
      "ok"
    );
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

  try {
    const res = await fetch(`${WORKER_BASE_URL}/quote?symbol=${encodeURIComponent(cleanSymbol)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const item = await res.json();
    if (item?.ok === false) throw new Error(item?.error || "تعذر جلب السهم");

    renderDetailsCard(item);
    setStatus(`تم عرض خطة ${cleanSymbol} (${item.pivotGrade || item.setupType || "—"})`, "ok");
  } catch (err) {
    console.error("[QUOTE_ERROR]", err);
    setStatus(`تعذر فحص ${cleanSymbol}: ${err?.message || "خطأ"}`, "error");
    renderConnectionError(err);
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
  if (state.scope === "watchlist") {
    fetchRadarFeed({ append: false, force: false });
  }
}

function renderRadarList() {
  const container = document.getElementById("radar-list");
  const countEl = document.getElementById("radar-count");
  if (countEl) countEl.textContent = String(state.items.length);
  if (!container) return;

  if (!state.items.length) {
    container.innerHTML = `<div class="empty-state">لا توجد أسهم ضمن هذا النطاق حالياً.</div>`;
  } else {
    container.innerHTML = state.items
      .map((item) => {
        const grade = item.pivotGrade || item.setupType || "—";
        const t1 = getTargetsList(item)[0];
        const isWatched = state.watchlist.includes(item.ticker);
        return `
          <button class="radar-row ${state.selectedSymbol === item.ticker ? "active" : ""}" data-symbol="${item.ticker}" type="button">
            <div>
              <strong>${item.ticker}</strong> ${isWatched ? "★" : ""}
              <small>$${Number(item.price || 0).toFixed(2)}</small>
            </div>
            <span class="pivot-badge ${getPivotBadgeClass(grade)}">${grade}</span>
            <small>Score ${item.squeezeScore ?? "—"} | T1 ${t1 ? `$${t1.price}` : "—"}</small>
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
  const debtText =
    typeof item.debtToAssets === "number" ? `${(item.debtToAssets * 100).toFixed(1)}%` : "غير متوفر";

  container.innerHTML = `
    <div class="details-head">
      <h3>${symbol} — $${Number(item.price || 0).toFixed(2)} (${item.changePct ?? 0}%)</h3>
      <div class="details-actions">
        <span>CIK: ${item.cik || "—"}</span>
        <button id="toggle-watch-btn" type="button">${isWatched ? "إزالة من المراقبة" : "إضافة للمراقبة"}</button>
      </div>
    </div>
    ${renderPivotPlanBlock(item)}
    <div class="details-meta">
      <span>RVOL: ${item.rvol ?? "—"}x</span>
      <span>AVWAP: ${item.avwapDistPct ?? "—"}%</span>
      <span>ATR: ${item.atrPct ?? "—"}%</span>
      <span>الديون (L/A): ${debtText}</span>
    </div>
    <button id="share-tg-btn" type="button">إرسال إلى التليجرام</button>
  `;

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

  fetchRadarFeed({ append: false, force: false });
});
