const WORKER_BASE_URL = window.RADAR_WORKER_URL || "https://small-cap-radar-proxy.workers.dev";

const state = {
  items: [],
  cursor: 0,
  limit: 20,
  hasMore: false,
  scope: "market",
  selectedSymbol: null,
  watchlist: JSON.parse(localStorage.getItem("radar_watchlist") || '["UAMY","BRSP","BATL"]'),
};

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
  if (grade.includes("ممتد")) return "badge-warn";
  if (grade.includes("ارتكاز قوي") || grade.includes("ارتداد")) return "badge-ok";
  return "badge-info";
}

function normalizeRadarPagination(payload) {
  const pag = payload?.pagination || {};
  const nextCursor = pag.nextCursor !== undefined ? pag.nextCursor : payload?.nextOffset ?? null;
  const hasMore = typeof pag.hasMore === "boolean" ? pag.hasMore : nextCursor !== null;
  return { cursor: pag.cursor ?? payload?.offset ?? 0, limit: pag.limit ?? payload?.count ?? 20, hasMore, nextCursor };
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

  const entryText = plan.entryLow && plan.entryHigh ? `$${Number(plan.entryLow).toFixed(2)} - $${Number(plan.entryHigh).toFixed(2)}` : "—";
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

async function fetchRadarFeed({ append = false, force = false } = {}) {
  const cursor = append ? state.cursor : 0;
  const params = new URLSearchParams({
    scope: state.scope,
    cursor: String(cursor),
    limit: String(state.limit),
    watchlist: state.watchlist.join(","),
  });
  if (force) params.set("force", "1");

  const res = await fetch(`${WORKER_BASE_URL}/radar-feed?${params.toString()}`);
  const data = await res.json();
  const pag = normalizeRadarPagination(data);

  state.items = append ? [...state.items, ...(data.items || [])] : data.items || [];
  state.hasMore = pag.hasMore;
  state.cursor = pag.nextCursor ?? cursor;

  renderRadarList();
  if (!state.selectedSymbol && state.items.length > 0) {
    selectSymbol(state.items[0].ticker);
  }
}

async function selectSymbol(symbol) {
  state.selectedSymbol = symbol;
  const res = await fetch(`${WORKER_BASE_URL}/quote?symbol=${encodeURIComponent(symbol)}`);
  const item = await res.json();
  renderDetailsCard(item);
}

function renderRadarList() {
  const container = document.getElementById("radar-list");
  if (!container) return;
  container.innerHTML = state.items
    .map((item) => {
      const grade = item.pivotGrade || item.setupType || "—";
      const t1 = getTargetsList(item)[0];
      return `
        <button class="radar-row ${state.selectedSymbol === item.ticker ? "active" : ""}" data-symbol="${item.ticker}">
          <div><strong>${item.ticker}</strong> <small>$${Number(item.price || 0).toFixed(2)}</small></div>
          <span class="pivot-badge ${getPivotBadgeClass(grade)}">${grade}</span>
          <small>Score ${item.squeezeScore ?? "—"} | T1 ${t1 ? `$${t1.price}` : "—"}</small>
        </button>
      `;
    })
    .join("");

  container.querySelectorAll("[data-symbol]").forEach((el) => {
    el.addEventListener("click", () => selectSymbol(el.dataset.symbol));
  });

  const loadMoreBtn = document.getElementById("load-more-btn");
  if (loadMoreBtn) loadMoreBtn.disabled = !state.hasMore;
}

function renderDetailsCard(item) {
  const container = document.getElementById("details-card");
  if (!container) return;
  const debtText = typeof item.debtToAssets === "number" ? `${(item.debtToAssets * 100).toFixed(1)}%` : "غير متوفر";
  container.innerHTML = `
    <div class="details-head">
      <h3>${item.ticker} — $${Number(item.price || 0).toFixed(2)} (${item.changePct ?? 0}%)</h3>
      <span>CIK: ${item.cik || "—"}</span>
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

  document.getElementById("share-tg-btn")?.addEventListener("click", async () => {
    await fetch(`${WORKER_BASE_URL}/share-telegram`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: item.ticker }),
    });
  });
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("refresh-btn")?.addEventListener("click", () => fetchRadarFeed({ append: false, force: true }));
  document.getElementById("load-more-btn")?.addEventListener("click", () => fetchRadarFeed({ append: true, force: false }));
  fetchRadarFeed({ append: false, force: false }).catch(console.error);
});
