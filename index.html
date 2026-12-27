<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="icon" href="data:," />
    <title>Small Cap Radar — رادار الارتكاز والسكويز (4H + 13F)</title>
    <style>
      :root {
        --bg: #0b101b;
        --panel: #0f172a;
        --card: #131b2e;
        --text: #e5e7eb;
        --muted: #94a3b8;
        --border: rgba(148, 163, 184, 0.18);
        --accent: #34d399;
      }

      * {
        box-sizing: border-box;
      }

      html,
      body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background: var(--bg);
        color: var(--text);
        font-family: system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif;
        direction: rtl;
      }

      .ltr-num {
        direction: ltr;
        unicode-bidi: isolate;
      }

      .top-bar {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 14px;
        padding: 16px 20px;
        background: var(--panel);
        border-bottom: 1px solid var(--border);
      }

      .brand h1 {
        margin: 0;
        font-size: 1.35rem;
      }

      .subtitle {
        display: block;
        margin-top: 4px;
        font-size: 0.85rem;
        color: var(--muted);
      }

      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }

      .search-form {
        display: flex;
        gap: 6px;
      }

      .search-form input {
        width: 195px;
        padding: 8px 12px;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--text);
        font-size: 0.9rem;
      }

      .scope-switch,
      .tf-switch {
        display: inline-flex;
        border-radius: 8px;
        overflow: hidden;
        border: 1px solid var(--border);
        background: var(--card);
      }

      button {
        padding: 8px 13px;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--text);
        font-size: 0.88rem;
        cursor: pointer;
        transition: opacity 0.15s ease, border-color 0.15s ease;
      }

      button:hover:not(:disabled) {
        border-color: var(--accent);
      }

      .scope-switch button,
      .tf-switch button {
        border: 0;
        border-radius: 0;
        padding: 6px 11px;
        font-size: 0.8rem;
      }

      .scope-switch button.active,
      .tf-switch button.active {
        background: rgba(52, 211, 153, 0.2);
        color: var(--accent);
        font-weight: 700;
      }

      button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .quality-bar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
        padding: 10px 20px;
        background: #0d1424;
        border-bottom: 1px solid var(--border);
        font-size: 0.84rem;
      }

      .filter-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 4px 10px;
        border-radius: 999px;
        background: var(--card);
        border: 1px solid var(--border);
        cursor: pointer;
      }

      .snapshot-meta {
        margin-inline-start: auto;
        color: var(--muted);
      }

      .status-bar {
        padding: 10px 20px;
        font-size: 0.88rem;
        background: rgba(19, 27, 46, 0.85);
        border-bottom: 1px solid var(--border);
        color: var(--muted);
      }

      .status-bar[data-status-type="ok"] {
        color: #34d399;
      }

      .status-bar[data-status-type="error"] {
        color: #f87171;
      }

      .layout {
        display: grid;
        grid-template-columns: 345px 1fr;
        gap: 16px;
        padding: 18px 20px;
        max-width: 1460px;
        margin: 0 auto;
      }

      .sidebar,
      .details-card {
        background: var(--panel);
        border: 1px solid var(--border);
        border-radius: 14px;
        padding: 14px;
      }

      .sidebar-header,
      .details-head {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-bottom: 12px;
      }

      .sidebar-header h2,
      .details-head h3 {
        margin: 0;
        font-size: 1.05rem;
      }

      .details-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        font-size: 0.84rem;
        color: var(--muted);
      }

      .count-pill {
        padding: 2px 9px;
        border-radius: 999px;
        background: rgba(148, 163, 184, 0.16);
        font-size: 0.82rem;
      }

      .radar-row {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        padding: 11px 12px;
        border-radius: 10px;
        border: 1px solid var(--border);
        background: var(--card);
        color: var(--text);
        margin-bottom: 8px;
        text-align: right;
      }

      .radar-row.active {
        border-color: var(--accent);
      }

      .chart-panel {
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 12px;
        margin-bottom: 12px;
      }

      .chart-header {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        margin-bottom: 8px;
        font-size: 0.84rem;
      }

      .chart-controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
      }

      .chart-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        color: var(--muted);
      }

      .chart-canvas {
        width: 100%;
        height: 260px;
        display: block;
        border-radius: 8px;
        background: #0a101d;
        border: 1px solid rgba(148, 163, 184, 0.12);
      }

      .pivot-plan-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px;
        border-radius: 12px;
        background: var(--card);
        border: 1px solid var(--border);
        margin-bottom: 12px;
      }

      .pivot-header {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }

      .pivot-badge {
        padding: 3px 10px;
        border-radius: 999px;
        font-weight: 700;
        font-size: 0.82rem;
      }

      .badge-ok {
        background: rgba(16, 185, 129, 0.16);
        color: #34d399;
      }

      .badge-warn {
        background: rgba(245, 158, 11, 0.16);
        color: #fbbf24;
      }

      .badge-info {
        background: rgba(59, 130, 246, 0.16);
        color: #60a5fa;
      }

      .badge-danger {
        background: rgba(239, 68, 68, 0.18);
        color: #f87171;
      }

      .pivot-mode,
      .pivot-tools-count {
        font-size: 0.85rem;
        color: var(--muted);
      }

      .pivot-tools-row {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .tool-chip {
        font-size: 0.78rem;
        padding: 2px 8px;
        border-radius: 6px;
        opacity: 0.55;
        border: 1px solid currentColor;
      }

      .tool-chip.ok {
        opacity: 1;
        font-weight: 600;
        color: #34d399;
      }

      .pivot-levels-row,
      .details-meta,
      .metrics-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        font-size: 0.88rem;
        color: var(--muted);
        margin-bottom: 12px;
      }

      .metric-box {
        flex: 1 1 150px;
        padding: 9px 11px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid var(--border);
      }

      .metric-box strong {
        display: block;
        color: var(--text);
        margin-top: 3px;
      }

      .targets-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
        gap: 8px;
      }

      .target-pill {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 10px 12px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--border);
        font-size: 0.85rem;
      }

      .intel-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
        gap: 12px;
        margin-bottom: 12px;
      }

      .intel-section {
        background: var(--card);
        border: 1px solid var(--border);
        border-radius: 12px;
        padding: 12px;
      }

      .intel-section h4 {
        margin: 0 0 8px;
        font-size: 0.92rem;
        color: #f1f5f9;
      }

      .news-list {
        margin: 0;
        padding-inline-start: 18px;
        font-size: 0.85rem;
        color: var(--muted);
        line-height: 1.7;
      }

      .warn-banner {
        padding: 9px 12px;
        border-radius: 9px;
        background: rgba(245, 158, 11, 0.14);
        border: 1px solid rgba(251, 191, 36, 0.4);
        color: #fde68a;
        font-size: 0.85rem;
        margin-bottom: 12px;
      }

      .error-box {
        padding: 14px;
        border-radius: 10px;
        background: rgba(239, 68, 68, 0.12);
        border: 1px solid rgba(248, 113, 113, 0.35);
        color: #fecaca;
        line-height: 1.7;
      }

      .error-box code {
        direction: ltr;
        unicode-bidi: isolate;
      }

      .tg-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
      }

      .btn-tg {
        background: rgba(56, 189, 248, 0.16);
        border-color: rgba(56, 189, 248, 0.45);
        color: #7dd3fc;
        font-weight: 700;
      }

      .disclaimer {
        max-width: 1460px;
        margin: 0 auto 24px;
        padding: 0 20px;
        font-size: 0.84rem;
        color: var(--muted);
      }

      .empty-state {
        color: var(--muted);
        font-size: 0.88rem;
        padding: 10px 4px;
      }

      @media (max-width: 960px) {
        .layout {
          grid-template-columns: 1fr;
        }
      }
    </style>
  </head>
  <body>
    <header class="top-bar">
      <div class="brand">
        <h1>Small Cap Radar</h1>
        <span class="subtitle">رادار تلقائي للأسهم الجاهزة — فريم 4H ارتكازي، 3 أهداف، Market Cap، Short Interest، وملفات 13F</span>
      </div>

      <div class="actions">
        <form id="symbol-search-form" class="search-form" autocomplete="off">
          <input
            id="symbol-search-input"
            type="text"
            placeholder="فحص سريع (مثال: UAMY)"
            aria-label="بحث برمز السهم"
            maxlength="10"
          />
          <button id="symbol-search-btn" type="submit">فحص</button>
        </form>

        <div class="scope-switch" role="group" aria-label="نطاق المسح">
          <button type="button" class="scope-btn active" data-scope="market">السوق</button>
          <button type="button" class="scope-btn" data-scope="watchlist">المراقبة</button>
          <button type="button" class="scope-btn" data-scope="all">الكل</button>
        </div>

        <button id="refresh-btn" type="button">تحديث فوري</button>
        <button id="load-more-btn" type="button" disabled>تحميل المزيد</button>
      </div>
    </header>

    <div class="quality-bar" aria-label="فلاتر دقة البيانات والمخاطر">
      <label class="filter-chip">
        <input id="filter-ready-only" type="checkbox" checked />
        <span>الجاهزة تلقائياً فقط</span>
      </label>
      <label class="filter-chip">
        <input id="filter-complete" type="checkbox" />
        <span>مكتمل البيانات</span>
      </label>
      <label class="filter-chip">
        <input id="filter-safe-debt" type="checkbox" />
        <span>الديون ≤ 33%</span>
      </label>
      <label class="filter-chip">
        <input id="filter-confirmed-tools" type="checkbox" />
        <span>ثبات ≥ 3/4 أدوات</span>
      </label>
      <label class="filter-chip">
        <input id="filter-has-13f" type="checkbox" />
        <span>لديه ملف 13F</span>
      </label>
      <span id="snapshot-meta" class="snapshot-meta">في انتظار اللقطة...</span>
    </div>

    <div id="status-bar" class="status-bar" aria-live="polite">
      جاهز للاتصال بالرادار...
    </div>

    <main class="layout">
      <aside class="sidebar">
        <div class="sidebar-header">
          <h2>الأسهم المرصودة</h2>
          <span id="radar-count" class="count-pill">0</span>
        </div>
        <div id="radar-list" class="radar-list" aria-live="polite"></div>
      </aside>

      <section class="content">
        <div id="details-card" class="details-card">
          جاري تحميل الأسهم الجاهزة تلقائياً وعرض الشارت (فريم 4H) وخطة الارتكاز وملفات 13F...
        </div>
      </section>
    </main>

    <footer class="disclaimer">
      تنبيه: البيانات لأغراض التحليل الفني والمعلوماتي فقط، والتحقق الشرعي النهائي إلزامي عبر
      <strong>@sharia_stock_bot</strong>.
    </footer>

    <script>
      window.RADAR_WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";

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
        timeframe: "4h",
        selectedSymbol: null,
        isLoading: false,
        snapshotTs: null,
        watchlist: safeReadWatchlist(),
        filters: {
          readyOnly: true,
          completeOnly: false,
          safeDebtOnly: false,
          confirmedToolsOnly: false,
          has13FOnly: false,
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
        if (typeof v === "string") {
          const cleaned = v.replace(/[$,%\s,]/g, "");
          if (!cleaned) return null;
          const n = Number(cleaned);
          return Number.isFinite(n) ? n : null;
        }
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
        return `${Number(n.toFixed(decimals))}%`;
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

      function getMarketCap(item) {
        return (
          item?.marketCap ??
          item?.mcap ??
          item?.market_cap ??
          item?.fundamentals?.marketCap ??
          null
        );
      }

      function getShortInterest(item) {
        return (
          item?.shortInterestPct ??
          item?.shortFloatPct ??
          item?.shortInterest ??
          item?.short_interest_pct ??
          item?.short?.shortPercentOfFloat ??
          item?.short?.percent ??
          null
        );
      }

      function getCtb(item) {
        return (
          item?.ctbPct ??
          item?.costToBorrowPct ??
          item?.ctb ??
          item?.cost_to_borrow_pct ??
          null
        );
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

      function getF13Data(item) {
        const explicitList = Array.isArray(item?.f13)
          ? item.f13
          : Array.isArray(item?.form13f)
            ? item.form13f
            : Array.isArray(item?.institutionalHoldings)
              ? item.institutionalHoldings
              : Array.isArray(item?.filings13f)
                ? item.filings13f
                : [];

        const allFilings = Array.isArray(item?.filings)
          ? item.filings
          : Array.isArray(item?.secFilings)
            ? item.secFilings
            : [];

        const matchedFromFilings = allFilings.filter((f) => {
          const text =
            typeof f === "string"
              ? f
              : `${f?.form || ""} ${f?.type || ""} ${f?.title || ""}`;
          return /13F|13-F|SC\s*13|F13/i.test(text);
        });

        const combined = explicitList.length ? explicitList : matchedFromFilings;
        const objSummary =
          !Array.isArray(item?.f13) && item?.f13 && typeof item.f13 === "object"
            ? item.f13
            : item?.form13f && typeof item.form13f === "object" && !Array.isArray(item.form13f)
              ? item.form13f
              : null;

        const ownershipPct = numOrNull(
          objSummary?.ownershipPct ??
            item?.institutionalOwnershipPct ??
            item?.instOwnPct ??
            item?.f13OwnershipPct
        );
        const holdersCount = numOrNull(
          objSummary?.holdersCount ??
            item?.institutionalHolders ??
            item?.f13HoldersCount ??
            (combined.length || null)
        );

        return {
          items: combined,
          ownershipPct,
          holdersCount,
          hasAny: combined.length > 0 || ownershipPct !== null || holdersCount !== null,
        };
      }

      function getCompletenessMeta(item) {
        const checks = [
          numOrNull(item?.price) !== null && Number(item.price) > 0,
          numOrNull(item?.rvol) !== null,
          numOrNull(item?.avwapDistPct ?? item?.avwap) !== null,
          numOrNull(item?.atrPct ?? item?.atr) !== null,
          getDebtRatio(item) !== null,
          numOrNull(getMarketCap(item)) !== null,
          numOrNull(getShortInterest(item)) !== null,
          getF13Data(item).hasAny,
        ];
        const passed = checks.filter(Boolean).length;
        const pct = Math.round((passed / checks.length) * 100);
        const missingFlag = String(item?.pivotGrade || item?.setupType || "").includes("ناقص بيانات");
        const isComplete = passed >= 4 && !missingFlag;
        return { passed, total: checks.length, pct, isComplete };
      }

      function isReadyStock(item) {
        const debt = getDebtRatio(item);
        const missingFlag = String(item?.pivotGrade || item?.setupType || "").includes("ناقص بيانات");
        if (missingFlag) return false;
        if (debt !== null && debt > DEBT_SAFETY_LIMIT) return false;
        return (numOrNull(item?.squeezeScore) ?? 0) >= 50 || getConfirmedCount(item) >= 2;
      }

      function getFilteredItems() {
        const list = state.items.filter((item) => {
          if (state.filters.readyOnly && !isReadyStock(item)) return false;
          if (state.filters.completeOnly && !getCompletenessMeta(item).isComplete) return false;
          if (state.filters.safeDebtOnly) {
            const debt = getDebtRatio(item);
            if (debt === null || debt > DEBT_SAFETY_LIMIT) return false;
          }
          if (state.filters.confirmedToolsOnly && getConfirmedCount(item) < 3) return false;
          if (state.filters.has13FOnly && !getF13Data(item).hasAny) return false;
          return true;
        });

        return list.sort((a, b) => {
          const toolDiff = getConfirmedCount(b) - getConfirmedCount(a);
          if (toolDiff !== 0) return toolDiff;
          const scoreDiff = (numOrNull(b?.squeezeScore) ?? 0) - (numOrNull(a?.squeezeScore) ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
          return getCompletenessMeta(b).pct - getCompletenessMeta(a).pct;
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

      function aggregateTo4H(rawCandles) {
        const out = [];
        for (let i = 0; i < rawCandles.length; i += 4) {
          const chunk = rawCandles.slice(i, i + 4);
          if (!chunk.length) continue;
          const last = chunk[chunk.length - 1];
          const vol = chunk.reduce((sum, c) => sum + Number(c.v ?? c.volume ?? 0), 0);
          out.push({
            label: last.t || `4H-${Math.floor(i / 4) + 1}`,
            close: Math.max(0.01, Number(last.c ?? last.close ?? 1)),
            vol: Math.max(1, vol),
          });
        }
        return out;
      }

      function buildChartSeries(item) {
        const tf = state.timeframe;
        const explicit4h = Array.isArray(item?.candles4h) ? item.candles4h : null;
        const explicit1d = Array.isArray(item?.candles1d) ? item.candles1d : null;

        if (tf === "4h" && explicit4h && explicit4h.length >= 4) {
          return explicit4h.slice(-36).map((c, i) => ({
            label: c.t || `4H#${i + 1}`,
            close: Math.max(0.01, Number(c.c ?? c.close ?? item.price ?? 1)),
            vol: Math.max(1, Number(c.v ?? c.volume ?? 1)),
          }));
        }

        if (tf === "1d" && explicit1d && explicit1d.length >= 4) {
          return explicit1d.slice(-36).map((c, i) => ({
            label: c.t || `D#${i + 1}`,
            close: Math.max(0.01, Number(c.c ?? c.close ?? item.price ?? 1)),
            vol: Math.max(1, Number(c.v ?? c.volume ?? 1)),
          }));
        }

        if (Array.isArray(item?.candles) && item.candles.length >= 8) {
          if (tf === "4h" && item.candles.length >= 16) {
            return aggregateTo4H(item.candles.slice(-64));
          }
          return item.candles.slice(-40).map((c, i) => ({
            label: c.t || `#${i + 1}`,
            close: Math.max(0.01, Number(c.c ?? c.close ?? item.price ?? 1)),
            vol: Math.max(1, Number(c.v ?? c.volume ?? 1)),
          }));
        }

        const base = Math.max(0.05, Number(item?.price || 1));
        const avwapDist = (numOrNull(item?.avwapDistPct) ?? 0) / 100;
        const vwapPrice = base / Math.max(0.2, 1 + avwapDist);
        const rvol = Math.max(0.5, Number(item?.rvol || 1.2));
        const points = tf === "4h" ? 18 : tf === "1d" ? 20 : 24;
        const amp = tf === "4h" ? 0.038 : tf === "1d" ? 0.055 : 0.022;
        const prefix = tf === "4h" ? "4H" : tf === "1d" ? "D" : "H";
        const out = [];
        for (let i = 0; i < points; i++) {
          const t = i / (points - 1);
          const wave = Math.sin(i * 0.65) * amp + Math.cos(i * 0.3) * (amp * 0.55);
          const trend = (t - 0.5) * (Number(item?.changePct || 0) / 100) * 0.7;
          const close =
            i === points - 1 ? base : Math.max(0.02, vwapPrice * (1 + trend + wave));
          const vol = Math.max(
            10,
            Math.round((0.5 + 0.5 * Math.abs(Math.sin(i * 0.9 + 1))) * rvol * 100)
          );
          out.push({ label: `${prefix}-${points - 1 - i}`, close, vol });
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
        return series.reduce((acc, p) => acc + p.close, 0) / series.length;
      }

      function drawStockChart(item) {
        const canvas = document.getElementById("stock-chart");
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const w = Math.max(300, Math.floor(rect.width || 700));
        const h = Math.max(210, Math.floor(rect.height || 260));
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
        const pad = { top: 20, right: 66, bottom: 40, left: 14 };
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
          ctx.fillStyle =
            chartHoverIndex === i ? "rgba(52,211,153,0.42)" : "rgba(52,211,153,0.16)";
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
            if (Math.abs(labelY - prevY) < minLabelGap) labelY = prevY - minLabelGap;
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

        ctx.strokeStyle = state.timeframe === "4h" ? "#34d399" : "#60a5fa";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        series.forEach((p, i) => {
          const x = xAt(i);
          const y = yPrice(p.close);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // وسم الفريم النشط في الزاوية
        ctx.fillStyle = "rgba(148, 163, 184, 0.7)";
        ctx.font = "bold 11px system-ui";
        ctx.fillText(state.timeframe.toUpperCase(), w - pad.right - 26, pad.top + 12);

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

          ctx.fillStyle = state.timeframe === "4h" ? "#34d399" : "#60a5fa";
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
            : `جاري قراءة الأسهم الجاهزة تلقائياً (${state.scope})...`,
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
          if (!visible.length && state.filters.readyOnly && state.items.length > 0) {
            setStatus(
              `لا توجد أسهم تطابق شرط «الجاهزة فقط» الآن (الإجمالي ${state.items.length}) — أوقف الفلتر لعرض الكل.`,
              "info"
            );
          } else if (visible.length > 0) {
            const firstTicker = visible[0].ticker || visible[0].symbol;
            const stillExists = visible.some(
              (x) => (x.ticker || x.symbol) === state.selectedSymbol
            );
            if (!state.selectedSymbol || (!append && !stillExists)) {
              await selectSymbol(firstTicker);
            }
            setStatus(
              `تم التحديث (${state.scope}) — ${visible.length} معروض من ${state.items.length}`,
              "ok"
            );
          }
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
        setStatus(`جاري فحص ${cleanSymbol} (فريم ${state.timeframe.toUpperCase()})...`, "loading");

        const feedFallback = state.items.find(
          (x) => String(x.ticker || x.symbol).toUpperCase() === cleanSymbol
        );

        try {
          const url = `${WORKER_BASE_URL}/quote?symbol=${encodeURIComponent(cleanSymbol)}&timeframe=${encodeURIComponent(state.timeframe)}`;
          const res = await fetch(url, { signal: quoteAbortController.signal });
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
            `تم عرض خطة ${cleanSymbol} على فريم ${state.timeframe.toUpperCase()} (${merged.pivotGrade || merged.setupType || "—"})`,
            "ok"
          );
        } catch (err) {
          if (err?.name === "AbortError") return;
          console.error("[QUOTE_ERROR]", err);
          setStatus(`تعذر فحص ${cleanSymbol}: ${err?.message || "خطأ"}`, "error");
          if (feedFallback) renderDetailsCard(feedFallback);
          else renderConnectionError(err);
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
          container.innerHTML = `<div class="empty-state">لا توجد أسهم تطابق الفلاتر الحالية. جرّب إيقاف «الجاهزة تلقائياً فقط».</div>`;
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
              const f13 = getF13Data(item);
              return `
                <button class="radar-row ${state.selectedSymbol === ticker ? "active" : ""}" data-symbol="${escapeHtml(ticker)}" type="button">
                  <div>
                    <strong>${escapeHtml(ticker)}</strong> ${isWatched ? "★" : ""}
                    <small class="ltr-num">${formatPrice(item.price)}</small>
                  </div>
                  <span class="pivot-badge ${getPivotBadgeClass(grade)}">${escapeHtml(grade)}</span>
                  <small class="ltr-num">Score ${escapeHtml(item.squeezeScore ?? "—")} | T1 ${t1 ? formatPrice(t1.price) : "—"} | ${escapeHtml(debtLabel)} | ${comp.pct}%${f13.hasAny ? " | 13F" : ""}</small>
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

      function buildTelegramPayload(item) {
        const symbol = String(item.ticker || item.symbol || "—").toUpperCase();
        const mcap = formatCompactNum(getMarketCap(item));
        const shortInt = formatPctOrDash(getShortInterest(item));
        const ctb = formatPctOrDash(getCtb(item));
        const debt = getDebtRatio(item);
        const debtText = debt !== null ? `${(debt * 100).toFixed(1)}%` : "—";
        const f13 = getF13Data(item);
        const f13Summary = f13.hasAny
          ? `13F: ${f13.ownershipPct !== null ? `${f13.ownershipPct}%` : "متوفر"}${f13.holdersCount !== null ? ` (${f13.holdersCount} مؤسسة/ملف)` : ""}`
          : "13F: غير متوفر";

        const targets = getTargetsList(item)
          .map((t) => `T${t.level}: ${formatPrice(t.price)}`)
          .join(" | ");

        return {
          symbol,
          timeframe: state.timeframe.toUpperCase(),
          price: item.price ?? null,
          marketCap: mcap,
          shortInterestPct: shortInt,
          ctbPct: ctb,
          debtToAssets: debtText,
          f13: {
            hasAny: f13.hasAny,
            ownershipPct: f13.ownershipPct,
            holdersCount: f13.holdersCount,
            latest: f13.items.slice(0, 3),
          },
          summary: [
            `📊 ${symbol} (${state.timeframe.toUpperCase()}) — ${formatPrice(item.price)}`,
            `Grade: ${item.pivotGrade || item.setupType || "—"} | Tools: ${getConfirmedCount(item)}/4`,
            `Market Cap: ${mcap} | Short Interest: ${shortInt} | CTB: ${ctb}`,
            `L/A: ${debtText} | ${f13Summary}`,
            targets ? `الأهداف: ${targets}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        };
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
        const shortText = formatPctOrDash(getShortInterest(item));
        const ctbText = formatPctOrDash(getCtb(item));
        const mcapText = formatCompactNum(getMarketCap(item));
        const f13 = getF13Data(item);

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

        const f13ListHtml = f13.items.length
          ? `<ul class="news-list">${f13.items
              .slice(0, 5)
              .map((entry) => {
                if (typeof entry === "string") return `<li>${escapeHtml(entry)}</li>`;
                const name = entry?.holder || entry?.institution || entry?.title || entry?.form || "ملف 13F";
                const shares = entry?.shares ? ` • ${formatCompactNum(entry.shares)} سهم` : "";
                const date = entry?.date || entry?.filedAt ? ` • ${entry.date || entry.filedAt}` : "";
                return `<li>${escapeHtml(name + shares + date)}</li>`;
              })
              .join("")}</ul>`
          : `<div class="details-meta">${
              f13.ownershipPct !== null || f13.holdersCount !== null
                ? `نسبة ملكية المؤسسات: ${f13.ownershipPct !== null ? `${f13.ownershipPct}%` : "—"} | عدد المؤسسات: ${f13.holdersCount ?? "—"}`
                : "لا توجد بيانات 13F مرفقة لهذا الرمز من الـ Worker حالياً."
            }</div>`;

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
              <div class="chart-controls">
                <div class="tf-switch" role="group" aria-label="الإطار الزمني">
                  <button type="button" class="tf-btn ${state.timeframe === "1h" ? "active" : ""}" data-tf="1h">1H</button>
                  <button type="button" class="tf-btn ${state.timeframe === "4h" ? "active" : ""}" data-tf="4h">4H (ارتكاز)</button>
                  <button type="button" class="tf-btn ${state.timeframe === "1d" ? "active" : ""}" data-tf="1d">1D</button>
                </div>
                <div class="chart-legend">
                  <span>السعر</span>
                  <span>VWAP/AVWAP</span>
                  <span>T1–T3</span>
                  <span>SL</span>
                </div>
              </div>
            </div>
            <canvas id="stock-chart" class="chart-canvas"></canvas>
          </div>

          ${renderPivotPlanBlock(item)}

          <div class="metrics-grid">
            <div class="metric-box">Market Cap<strong class="ltr-num">${escapeHtml(mcapText)}</strong></div>
            <div class="metric-box">Short Interest<strong class="ltr-num">${escapeHtml(shortText)}</strong></div>
            <div class="metric-box">CTB<strong class="ltr-num">${escapeHtml(ctbText)}</strong></div>
            <div class="metric-box">Free Float<strong class="ltr-num">${escapeHtml(floatText)}</strong></div>
            <div class="metric-box">RVOL<strong class="ltr-num">${escapeHtml(item.rvol ?? "—")}x</strong></div>
            <div class="metric-box">AVWAP<strong class="ltr-num">${escapeHtml(formatPctOrDash(item.avwapDistPct))}</strong></div>
            <div class="metric-box">ATR<strong class="ltr-num">${escapeHtml(formatPctOrDash(item.atrPct))}</strong></div>
            <div class="metric-box">الديون (L/A)<strong class="ltr-num">${escapeHtml(debtText)}</strong></div>
          </div>

          <div class="intel-grid">
            <div class="intel-section">
              <h4>ملفات 13F وملكية المؤسسات</h4>
              ${f13ListHtml}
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
          </div>

          <div class="tg-actions">
            <button id="share-tg-btn" class="btn-tg" type="button">إرسال التقرير الكامل إلى التليجرام (${state.timeframe.toUpperCase()})</button>
          </div>
        `;

        drawStockChart(item);

        container.querySelectorAll(".tf-btn[data-tf]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const nextTf = btn.dataset.tf;
            if (!nextTf || nextTf === state.timeframe) return;
            state.timeframe = nextTf;
            chartHoverIndex = null;
            if (state.selectedSymbol) selectSymbol(state.selectedSymbol);
          });
        });

        document
          .getElementById("toggle-watch-btn")
          ?.addEventListener("click", () => toggleWatchlist(symbol));

        document
          .getElementById("share-tg-btn")
          ?.addEventListener("click", async (ev) => {
            const btn = ev.currentTarget;
            btn.disabled = true;
            setStatus(`جاري إرسال تقرير ${symbol} (${state.timeframe.toUpperCase()}) إلى التليجرام...`, "loading");
            try {
              const payload = buildTelegramPayload(item);
              const res = await fetch(`${WORKER_BASE_URL}/share-telegram`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok || !data?.ok) throw new Error(data?.error || "فشل الإرسال");
              setStatus(`تم إرسال تقرير ${symbol} إلى التليجرام بنجاح`, "ok");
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
        bindFilter("filter-ready-only", "readyOnly");
        bindFilter("filter-complete", "completeOnly");
        bindFilter("filter-safe-debt", "safeDebtOnly");
        bindFilter("filter-confirmed-tools", "confirmedToolsOnly");
        bindFilter("filter-has-13f", "has13FOnly");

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
    </script>
  </body>
</html>
