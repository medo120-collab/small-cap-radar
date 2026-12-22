const WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";
const YAHOO_URL = `${WORKER_URL}/yahoo`;
const YAHOO_HISTORY_URL = `${WORKER_URL}/yahoo-history`;
const YAHOO_SUMMARY_URL = `${WORKER_URL}/yahoo-summary`;
const FINNHUB_QUOTE_URL = `${WORKER_URL}/finnhub-quote`;
const FINNHUB_NEWS_URL = `${WORKER_URL}/finnhub-news`;
const XOOMAR_SHORT_URL = `${WORKER_URL}/xoomar-short`;
const FINNHUB_PROFILE_URL = `${WORKER_URL}/finnhub-profile`;

let watchList = JSON.parse(localStorage.getItem("watchList") || "[]");
let chartInstance = null;
const radarSeenSession = new Set();
let radarMemoryCursor = 0;
let cikMapCache = null;

let radarSettings = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem("radarSettings") || "{}");
    return {
      maxPrice: [5, 10, 20].includes(Number(saved.maxPrice)) ? Number(saved.maxPrice) : 10,
      batchSize: [100, 200].includes(Number(saved.batchSize)) ? Number(saved.batchSize) : 100,
      shariaFilter: ["all", "clean"].includes(saved.shariaFilter) ? saved.shariaFilter : "all",
      topK: 6,
    };
  } catch (e) {
    return { maxPrice: 10, batchSize: 100, shariaFilter: "all", topK: 6 };
  }
})();

function saveRadarSettings() {
  try {
    localStorage.setItem("radarSettings", JSON.stringify(radarSettings));
  } catch (e) {}
}

// ===== جلب البيانات =====
async function getCikMap() {
  if (cikMapCache) return cikMapCache;
  const res = await fetch(`${WORKER_URL}?path=/files/company_tickers.json`);
  const data = await res.json();
  const map = new Map();
  for (const key in data) {
    const sym = (data[key]?.ticker || "").toUpperCase();
    if (sym && data[key]?.cik_str != null) {
      map.set(sym, String(data[key].cik_str).padStart(10, "0"));
    }
  }
  cikMapCache = map;
  return map;
}

async function fetchCIK(ticker) {
  const map = await getCikMap();
  const cik = map.get(String(ticker || "").toUpperCase());
  if (!cik) throw new Error("الرمز غير موجود");
  return cik;
}

async function fetchFilings(cik) {
  const res = await fetch(`${WORKER_URL}?path=/submissions/CIK${cik}.json`);
  return res.json();
}

async function fetchFinancials(cik) {
  const res = await fetch(`${WORKER_URL}?path=/api/xbrl/companyfacts/CIK${cik}.json`);
  return res.json();
}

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
  } catch (e) {}
  const res = await fetch(`${FINNHUB_QUOTE_URL}?symbol=${ticker}`);
  if (!res.ok) throw new Error("فشل جلب السعر");
  const q = await res.json();
  if (!q.c) throw new Error("لا توجد بيانات سعر");
  return {
    price: q.c, prevClose: q.pc, change: q.d, changePercent: q.dp,
    volume: null, high: q.h, low: q.l, fiftyTwoHigh: null, fiftyTwoLow: null, source: "Finnhub",
  };
}

async function fetchHistory(ticker) {
  const res = await fetch(`${YAHOO_HISTORY_URL}?symbol=${ticker}`);
  if (!res.ok) throw new Error("فشل جلب التاريخ");
  const data = await res.json();
  const result = data.chart?.result?.[0];
  if (!result) throw new Error("لا توجد بيانات تاريخية");
  const q = result.indicators.quote[0];
  return { closes: q.close, volumes: q.volume, highs: q.high, lows: q.low, opens: q.open, timestamps: result.timestamp };
}

async function fetchYahooSummary(ticker) {
  try {
    const res = await fetch(`${YAHOO_SUMMARY_URL}?symbol=${ticker}`);
    if (res.status === 401 || res.status === 403 || res.status === 404 || !res.ok) return null;
    const data = await res.json();
    const result = data.quoteSummary?.result?.[0];
    return result && result.defaultKeyStatistics ? result : null;
  } catch (e) {
    return null;
  }
}

async function fetchXoomarShort(ticker) {
  try {
    const res = await fetch(`${XOOMAR_SHORT_URL}?symbol=${ticker}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.data?.[0] || null;
  } catch (e) { return null; }
}

async function fetchNews(ticker) {
  try {
    const res = await fetch(`${FINNHUB_NEWS_URL}?symbol=${ticker}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data.slice(0, 5) : [];
  } catch (e) { return []; }
}

async function fetchFinnhubProfile(ticker) {
  try {
    const res = await fetch(`${FINNHUB_PROFILE_URL}?symbol=${ticker}`);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) { return null; }
}

// ===== الفحص الشرعي الأولي (تقريبي) =====
function checkShariaScreen(fhProfile, yahooSummary, financials) {
  const industry = (fhProfile?.finnhubIndustry || "").toLowerCase();
  const forbiddenSectors = [
    "bank", "banks", "insurance", "credit", "mortgage",
    "casino", "gaming", "gambling", "alcohol", "breweries",
    "distilleries", "tobacco", "adult", "entertainment"
  ];

  if (forbiddenSectors.some(k => industry.includes(k))) {
    return { status: "غير متوافق", label: "⛔ نشاط مالي/محظور", reason: fhProfile.finnhubIndustry };
  }

  const totalAssets =
    financials?.facts?.["us-gaap"]?.Assets?.units?.USD?.slice(-1)?.[0]?.val ??
    yahooSummary?.financialData?.totalAssets?.raw;
  const totalDebt =
    yahooSummary?.financialData?.totalDebt?.raw ??
    financials?.facts?.["us-gaap"]?.LongTermDebtNoncurrent?.units?.USD?.slice(-1)?.[0]?.val;

  if (!totalAssets || totalDebt == null) {
    return { status: "غير مؤكد", label: "❔ شرعية: نقص بيانات", reason: "تحقق يدوياً" };
  }

  const debtRatio = totalDebt / totalAssets;
  if (debtRatio > 0.33) {
    return {
      status: "مختلط",
      label: `⚠️ ديون ${(debtRatio * 100).toFixed(1)}%`,
      reason: "تجاوز 33% من الأصول"
    };
  }

  return {
    status: "نقي",
    label: `✅ نقي مبدئياً (${(debtRatio * 100).toFixed(1)}%)`,
    reason: "ضمن حد الديون التقريبي"
  };
}

// ===== المؤشرات الفنية =====
function calcEMAArray(closes, period) {
  const result = [];
  if (closes.length < period) return result;
  const k = 2 / (period + 1);
  let ema = closes.slice(0, period).reduce((a, b) => a + b, 0) / period;
  result[period - 1] = ema;
  for (let i = period; i < closes.length; i++) {
    ema = closes[i] * k + ema * (1 - k);
    result[i] = ema;
  }
  return result;
}

function calcEMA(closes, period) {
  const arr = calcEMAArray(closes, period);
  return arr.length ? arr[arr.length - 1] : null;
}

function calcRSI(closes, period = 14) {
  if (closes.length <= period) return null;
  let gains = 0, losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff; else losses -= diff;
  }
  let avgGain = gains / period, avgLoss = losses / period;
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

function calcAnchoredVWAP(history, lookback = 20) {
  const closes = history?.closes || [];
  const volumes = history?.volumes || [];
  const highs = history?.highs || [];
  const lows = history?.lows || [];
  const start = Math.max(0, closes.length - lookback);

  let anchorIdx = start;
  let minLow = Infinity;
  for (let i = start; i < closes.length; i++) {
    if (lows[i] != null && lows[i] < minLow) {
      minLow = lows[i];
      anchorIdx = i;
    }
  }

  let pv = 0, v = 0;
  for (let i = anchorIdx; i < closes.length; i++) {
    if (closes[i] == null || volumes[i] == null || highs[i] == null || lows[i] == null) continue;
    const typical = (highs[i] + lows[i] + closes[i]) / 3;
    pv += typical * volumes[i];
    v += volumes[i];
  }
  return v === 0 ? null : pv / v;
}

function calcATR(history, period = 14) {
  const closes = history?.closes || [];
  const highs = history?.highs || [];
  const lows = history?.lows || [];
  const trs = [];

  for (let i = 1; i < closes.length; i++) {
    if (closes[i] == null || closes[i - 1] == null || highs[i] == null || lows[i] == null) continue;
    const hl = highs[i] - lows[i];
    const hc = Math.abs(highs[i] - closes[i - 1]);
    const lc = Math.abs(lows[i] - closes[i - 1]);
    trs.push(Math.max(hl, hc, lc));
  }

  if (trs.length < period) return null;
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]) / period;
  }
  return atr;
}

function calcMACD(closes) {
  if (closes.length < 26) return null;
  const ema12 = calcEMA(closes, 12), ema26 = calcEMA(closes, 26);
  return ema12 && ema26 ? ema12 - ema26 : null;
}

// ===== OBV / Accumulation =====
function calcOBV(closes, volumes) {
  let obv = 0;
  const arr = [0];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i] == null || closes[i - 1] == null) { arr.push(obv); continue; }
    if (closes[i] > closes[i - 1]) obv += volumes[i] || 0;
    else if (closes[i] < closes[i - 1]) obv -= volumes[i] || 0;
    arr.push(obv);
  }
  return arr;
}

function calcAccumulationScore(history) {
  const closes = history.closes;
  const volumes = history.volumes;
  const highs = history.highs;
  const lows = history.lows;
  let score = 0;
  const details = [];

  const last10Closes = closes.slice(-10).filter(v => v != null);
  const last10Highs = highs.slice(-10).filter(v => v != null);
  const last10Lows = lows.slice(-10).filter(v => v != null);
  if (last10Closes.length >= 5) {
    const maxHigh = Math.max(...last10Highs);
    const minLow = Math.min(...last10Lows);
    const rangePct = ((maxHigh - minLow) / minLow) * 100;
    if (rangePct <= 18) {
      score += 2;
      details.push(`تماسك السعر (${rangePct.toFixed(1)}%): +2`);
    } else {
      details.push(`تماسك السعر (${rangePct.toFixed(1)}%): 0`);
    }
  }

  const obv = calcOBV(closes, volumes);
  const last10Obv = obv.slice(-10).filter(v => v != null);
  if (last10Obv.length >= 5) {
    const n = last10Obv.length;
    const xMean = (n - 1) / 2;
    const yMean = last10Obv.reduce((a, b) => a + b, 0) / n;
    let num = 0, den = 0;
    for (let i = 0; i < n; i++) {
      num += (i - xMean) * (last10Obv[i] - yMean);
      den += (i - xMean) ** 2;
    }
    const obvSlope = den === 0 ? 0 : num / den;

    const firstClose = last10Closes[0];
    const lastClose = last10Closes[last10Closes.length - 1];
    const priceChangePct = firstClose ? ((lastClose - firstClose) / firstClose) * 100 : 0;

    if (obvSlope > 0 && priceChangePct <= 10) {
      score += 3;
      details.push("OBV إيجابي (تجميع هادئ): +3");
    } else if (obvSlope > 0) {
      score += 1;
      details.push("OBV صاعد مع السعر: +1");
    } else {
      details.push("OBV هابط: 0");
    }
  }

  let greenVolSum = 0, greenCount = 0;
  let redVolSum = 0, redCount = 0;
  for (let i = Math.max(1, closes.length - 15); i < closes.length; i++) {
    if (closes[i] == null || closes[i - 1] == null || volumes[i] == null) continue;
    if (closes[i] > closes[i - 1]) {
      greenVolSum += volumes[i];
      greenCount++;
    } else if (closes[i] < closes[i - 1]) {
      redVolSum += volumes[i];
      redCount++;
    }
  }
  const avgGreenVol = greenCount > 0 ? greenVolSum / greenCount : 0;
  const avgRedVol = redCount > 0 ? redVolSum / redCount : 1;
  const volRatio = avgRedVol > 0 ? avgGreenVol / avgRedVol : 0;

  if (volRatio >= 1.25) {
    score += 2;
    details.push(`الحجم الأخضر/الأحمر (${volRatio.toFixed(2)}x): +2`);
  } else if (volRatio >= 1.0) {
    score += 1;
    details.push(`الحجم الأخضر/الأحمر (${volRatio.toFixed(2)}x): +1`);
  } else {
    details.push(`الحجم الأخضر/الأحمر (${volRatio.toFixed(2)}x): 0`);
  }

  let darkDays = 0;
  for (let i = Math.max(1, closes.length - 15); i < closes.length; i++) {
    if (closes[i] == null || closes[i - 1] == null) continue;
    const priceChange = Math.abs((closes[i] - closes[i - 1]) / closes[i - 1]) * 100;
    if ((volumes[i] || 0) > 1500000 && priceChange < 2) darkDays++;
  }
  if (darkDays >= 3) {
    score += 2;
    details.push("نشاط خارج البورصة محتمل: +2");
  }

  return { score, details };
}

function analyzeFilings(filings) {
  const recent = filings?.filings?.recent;
  if (!recent || !recent.form) return { dilutionRisk: false, flags: [] };
  const dangerForms = ["424B5", "424B3", "S-1", "S-1/A", "S-3", "S-3/A", "EFFECT", "F-1", "F-3"];
  const dilutionKeywords = [
    "at-the-market", "atm offering", "equity distribution agreement",
    "warrant exercise", "inducement", "convertible note",
    "registered direct offering", "public offering",
    "equity line of credit", "eloc", "reverse stock split"
  ];
  const forms = recent.form.slice(0, 20);
  const dates = recent.filingDate.slice(0, 20);
  const primaryDocs = recent.primaryDocDescription || [];
  const items = recent.items || [];
  let dilutionRisk = false;
  const flags = [];

  for (let i = 0; i < forms.length; i++) {
    const daysAgo = (Date.now() - new Date(dates[i]).getTime()) / (1000 * 3600 * 24);
    if (daysAgo >= 90) continue;
    if (dangerForms.includes(forms[i])) {
      dilutionRisk = true;
      flags.push(`${forms[i]} (${dates[i]})`);
      continue;
    }
    const desc = (primaryDocs[i] || "").toLowerCase();
    const itemStr = (items[i] || "").toLowerCase();
    const combined = desc + " " + itemStr;
    for (const kw of dilutionKeywords) {
      if (combined.includes(kw.toLowerCase())) {
        dilutionRisk = true;
        flags.push(`${forms[i]} - ${kw} (${dates[i]})`);
        break;
      }
    }
  }
  const uniqueFlags = [...new Set(flags)].slice(0, 3);
  return { dilutionRisk, flags: uniqueFlags };
}

async function checkQuickSecDilution(ticker) {
  try {
    const cik = await fetchCIK(ticker);
    const filings = await fetchFilings(cik);
    const recent = filings?.filings?.recent;
    if (!recent?.form) return null;
    const dangerForms = ["424B5", "424B3", "S-1", "S-1/A", "S-3", "S-3/A", "F-1", "F-3"];
    const found = [];
    for (let i = 0; i < Math.min(12, recent.form.length); i++) {
      const form = recent.form[i];
      const date = recent.filingDate?.[i];
      if (!date) continue;
      const daysAgo = (Date.now() - new Date(date).getTime()) / (1000 * 3600 * 24);
      if (daysAgo < 90 && dangerForms.includes(form)) {
        found.push(form);
      }
    }
    return found.length ? [...new Set(found)].slice(0, 2).join(", ") : null;
  } catch (e) {
    return null;
  }
}

// ===== حساب مناطق الدخول والوقف والأهداف (الارتكاز + ATR) =====
function calcTradeLevels(quote, history) {
  if (!quote || !history?.closes) return null;
  const closes = history.closes.filter(v => v != null);
  const highs = history.highs.filter(v => v != null);
  const lows = history.lows.filter(v => v != null);
  if (closes.length < 20) return null;

  const currentPrice = quote.price;
  const last10High = Math.max(...highs.slice(-10));
  const last10Low = Math.min(...lows.slice(-10));
  const last20High = Math.max(...highs.slice(-20));
  const atr = calcATR(history, 14);

  const extensionFromLow = ((currentPrice - last10Low) / Math.max(last10Low, 0.01)) * 100;
  const isExtended = extensionFromLow > 45;

  const entryLow = isExtended
    ? +(last10Low * 1.05).toFixed(2)
    : +(last10Low + (last10High - last10Low) * 0.25).toFixed(2);
  const entryHigh = isExtended
    ? +(last10High * 0.92).toFixed(2)
    : +Math.min(currentPrice, last10High).toFixed(2);

  const atrStop = atr ? Math.max(currentPrice - atr * 1.5, last10Low * 0.94) : last10Low * 0.97;
  const stopLoss = +Math.min(last10Low * 0.98, atrStop).toFixed(2);

  const refEntry = entryHigh > stopLoss ? entryHigh : currentPrice;
  const risk = Math.max(refEntry - stopLoss, 0.01);
  const target1 = +Math.max(last20High, refEntry + risk * 1.5).toFixed(2);
  const target2 = +Math.max(target1 * 1.1, refEntry + risk * 3).toFixed(2);

  return {
    isExtended,
    atr: atr ? atr.toFixed(2) : null,
    entryLow: entryLow.toFixed(2),
    entryHigh: entryHigh.toFixed(2),
    stopLoss: stopLoss.toFixed(2),
    target1: target1.toFixed(2),
    target2: target2.toFixed(2),
    riskReward: ((target1 - refEntry) / risk).toFixed(2),
  };
}

function buildLevelsCardHtml(levels, compact = false) {
  if (!levels) {
    return `<div style="font-size:0.8rem; color:#94a3b8; margin-top:6px;">بيانات تاريخية غير كافية لحساب مناطق الارتكاز.</div>`;
  }
  return `
    <div style="background:#0f172a; border:1px solid #1e293b; border-radius:8px; padding:${compact ? '6px 8px' : '10px 12px'}; margin-top:8px; font-size:${compact ? '0.8rem' : '0.9rem'}; color:#e2e8f0;">
      ${levels.isExtended ? '<div style="color:#f59e0b; font-size:0.78rem; margin-bottom:4px;">⚠️ موجة ممتدة (انتظر قاعدة)</div>' : ''}
      <div>الدخول: $${levels.entryLow} - $${levels.entryHigh}</div>
      <div style="color:#ef4444;">وقف: $${levels.stopLoss}${levels.atr ? ` <small style="color:#94a3b8;">(ATR: $${levels.atr})</small>` : ''}</div>
      <div style="color:#22c55e;">هدف1: $${levels.target1} | هدف2: $${levels.target2}</div>
      <div>R:R: ${levels.riskReward}</div>
    </div>
  `;
}

// ===== التقييم (100 نقطة) =====
function calculateSqueezeScore(quote, indicators, yahooSummary, xoomarShort, filings, history) {
  let baseScore = 0;
  const details = [];

  let momentumScore = 0;
  if (quote?.changePercent > 5) momentumScore += 8;
  else if (quote?.changePercent > 2) momentumScore += 4;
  if (quote?.volume && quote.volume > 1000000) momentumScore += 4;
  if (indicators?.rsi > 50 && indicators?.rsi < 70) momentumScore += 4;
  else if (indicators?.rsi > 70) momentumScore += 2;
  const vwapRef = indicators?.avwap ?? indicators?.vwap;
  if (quote?.price && vwapRef && quote.price > vwapRef) momentumScore += 4;
  baseScore += momentumScore;
  details.push({ category: "الزخم والسيولة", score: momentumScore, max: 20 });

  let chartScore = 0;
  if (indicators?.ema20 && indicators?.ema50 && indicators.ema20 > indicators.ema50) chartScore += 6;
  if (quote?.price && indicators?.ema20 && quote.price > indicators.ema20) chartScore += 5;
  if (indicators?.macd && indicators.macd > 0) chartScore += 4;
  baseScore += chartScore;
  details.push({ category: "الشارت والمتوسطات", score: chartScore, max: 15 });

  let shortScore = 0;
  const shortPercent = yahooSummary?.defaultKeyStatistics?.shortPercentOfFloat?.raw;
  const daysToCover = xoomarShort?.daysToCover ? parseFloat(xoomarShort.daysToCover) : null;
  if (shortPercent > 20) shortScore += 10;
  else if (shortPercent > 10) shortScore += 6;
  else if (shortPercent > 5) shortScore += 3;
  if (daysToCover > 5) shortScore += 5;
  else if (daysToCover > 3) shortScore += 3;
  else if (daysToCover > 1) shortScore += 1;
  baseScore += shortScore;
  details.push({ category: "الشورت والاقتراض", score: shortScore, max: 15 });

  let fundsScore = 0;
  const insiderPct = yahooSummary?.defaultKeyStatistics?.heldPercentInsiders?.raw;
  const institutionPct = yahooSummary?.defaultKeyStatistics?.heldPercentInstitutions?.raw;
  if (insiderPct > 0.1) fundsScore += 8;
  else if (insiderPct > 0.05) fundsScore += 4;
  if (institutionPct > 0.5) fundsScore += 7;
  else if (institutionPct > 0.25) fundsScore += 4;
  else if (institutionPct > 0.1) fundsScore += 2;
  baseScore += fundsScore;
  details.push({ category: "الصناديق والتجميع", score: fundsScore, max: 15 });

  let newsScore = 0;
  const recentForms = filings?.filings?.recent?.form || [];
  const recentDates = filings?.filings?.recent?.filingDate || [];
  let hasRecent8K = false;
  for (let i = 0; i < Math.min(10, recentForms.length); i++) {
    if (recentForms[i] === "8-K") {
      const daysAgo = (Date.now() - new Date(recentDates[i]).getTime()) / (1000 * 3600 * 24);
      if (daysAgo < 30) hasRecent8K = true;
    }
  }
  if (hasRecent8K) newsScore += 10;
  const lastSplit = yahooSummary?.defaultKeyStatistics?.lastSplitFactor;
  if (!lastSplit) newsScore += 5;
  baseScore += newsScore;
  details.push({ category: "الأخبار والإفصاحات", score: newsScore, max: 15 });

  let riskScore = 0;
  const currentRatio = yahooSummary?.financialData?.currentRatio?.raw;
  const debtToEquity = yahooSummary?.financialData?.debtToEquity?.raw;
  if (currentRatio > 1) riskScore += 5;
  if (debtToEquity < 100) riskScore += 5;
  else if (debtToEquity < 200) riskScore += 3;
  baseScore += riskScore;
  details.push({ category: "المخاطر والديون", score: riskScore, max: 10 });

  if (history) {
    const acc = calcAccumulationScore(history);
    baseScore += acc.score;
    details.push({ category: "سكور التجميع (Accumulation)", score: acc.score, max: 10 });
  }

  const filingAnalysis = analyzeFilings(filings);
  if (filingAnalysis.dilutionRisk) {
    baseScore -= 30;
    details.push({ category: `خصم مخاطر التخفيف (${filingAnalysis.flags.join(", ")})`, score: -30, max: 0 });
  }

  let rating = "غير جاهز";
  const finalScore = Math.max(0, Math.round(baseScore));
  if (finalScore >= 80) rating = "مرشح ارتكاز قوي";
  else if (finalScore >= 65) rating = "مراقبة وتجهيز";
  else if (finalScore >= 45) rating = "مضاربة محتملة";

  return { score: finalScore, rating, details, filingAnalysis };
}

// ===== التنسيق =====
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
  if (statusEl) statusEl.innerHTML = `<i style="background:#22c55e; display:inline-block; width:8px; height:8px; border-radius:50%; margin-left:6px;"></i> متصل بـ SEC EDGAR و Yahoo و Finnhub و XOOMAR`;
}

function addTicker(ticker) {
  const clean = (ticker || "").trim().toUpperCase();
  const msgEl = document.getElementById("searchMessage");
  if (!clean) return;
  if (!watchList.includes(clean)) {
    watchList.push(clean);
    localStorage.setItem("watchList", JSON.stringify(watchList));
    renderWatchList();
  }
  localStorage.setItem("lastTicker", clean);
  if (msgEl) msgEl.textContent = `تمت إضافة ${clean} إلى قائمة المتابعة.`;
  loadTickerData(clean);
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
        await loadTickerData(chip.getAttribute("data-ticker"));
      });
    });
  }
  if (countEl) countEl.textContent = watchList.length;
}

function renderChart(history) {
  const container = document.getElementById("chartContainer");
  if (!container || !history || !history.closes) return;
  if (chartInstance) { chartInstance.remove(); chartInstance = null; }
  container.innerHTML = "";

  const candles = [];
  for (let i = 0; i < history.closes.length; i++) {
    if (history.closes[i] == null) continue;
    candles.push({
      time: history.timestamps?.[i] || Math.floor(Date.now() / 1000) - (history.closes.length - i) * 86400,
      open: history.opens?.[i] ?? history.closes[i],
      high: history.highs[i] ?? history.closes[i],
      low: history.lows[i] ?? history.closes[i],
      close: history.closes[i],
    });
  }

  chartInstance = LightweightCharts.createChart(container, {
    layout: { background: { color: "#0f172a" }, textColor: "#cbd5e1" },
    grid: { vertLines: { color: "#1e293b" }, horzLines: { color: "#1e293b" } },
    width: container.clientWidth,
    height: 350,
    timeScale: { borderColor: "#334155" },
    rightPriceScale: { borderColor: "#334155" },
  });

  const candleSeries = chartInstance.addCandlestickSeries({
    upColor: "#22c55e", downColor: "#ef4444",
    borderUpColor: "#22c55e", borderDownColor: "#ef4444",
    wickUpColor: "#22c55e", wickDownColor: "#ef4444",
  });
  candleSeries.setData(candles);

  const closes = history.closes.filter(v => v != null);
  if (closes.length >= 20) {
    const ema20Arr = calcEMAArray(closes, 20);
    const ema20Line = chartInstance.addLineSeries({ color: "#60a5fa", lineWidth: 1 });
    const data = []; let idx = 0;
    for (let i = 0; i < history.closes.length; i++) {
      if (history.closes[i] == null) continue;
      if (ema20Arr[idx] != null) data.push({ time: candles[idx].time, value: ema20Arr[idx] });
      idx++;
    }
    ema20Line.setData(data);
  }

  if (closes.length >= 50) {
    const ema50Arr = calcEMAArray(closes, 50);
    const ema50Line = chartInstance.addLineSeries({ color: "#f59e0b", lineWidth: 1 });
    const data = []; let idx = 0;
    for (let i = 0; i < history.closes.length; i++) {
      if (history.closes[i] == null) continue;
      if (ema50Arr[idx] != null) data.push({ time: candles[idx].time, value: ema50Arr[idx] });
      idx++;
    }
    ema50Line.setData(data);
  }

  chartInstance.timeScale().fitContent();
}

function renderResults(ticker, cik, financials, filings, quote, indicators, yahooSummary, xoomarShort, news, scoreData, fhProfile, history, sharia) {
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

    const levels = calcTradeLevels(quote, history);
    const levelsHtml = `
      <hr style="margin:10px 0; border-color:#1e293b;">
      <p><strong>مناطق الدخول والوقف والأهداف (نفس الرادار):</strong></p>
      ${buildLevelsCardHtml(levels, false)}
    `;

    let indicatorsHtml = "";
    if (indicators) {
      const rsi = indicators.rsi != null ? indicators.rsi.toFixed(2) : "—";
      const ema20 = indicators.ema20 != null ? indicators.ema20.toFixed(2) : "—";
      const ema50 = indicators.ema50 != null ? indicators.ema50.toFixed(2) : "—";
      const vwap = indicators.vwap != null ? indicators.vwap.toFixed(2) : "—";
      const avwap = indicators.avwap != null ? indicators.avwap.toFixed(2) : "—";
      const atr = indicators.atr != null ? indicators.atr.toFixed(2) : "—";
      const macd = indicators.macd != null ? indicators.macd.toFixed(2) : "—";
      const rsiColor = indicators.rsi > 70 ? "#ef4444" : indicators.rsi < 30 ? "#22c55e" : "#eab308";
      indicatorsHtml = `
        <hr style="margin:10px 0; border-color:#1e293b;">
        <p><strong>RSI (14):</strong> <span style="color:${rsiColor};">${rsi}</span></p>
        <p><strong>EMA 20:</strong> $${ema20}</p>
        <p><strong>EMA 50:</strong> $${ema50}</p>
        <p><strong>VWAP (3 أشهر):</strong> $${vwap}</p>
        <p><strong>Anchored VWAP (20j):</strong> $${avwap}</p>
        <p><strong>ATR (14):</strong> $${atr}</p>
        <p><strong>MACD:</strong> ${macd}</p>
      `;
    }

    let shortHtml = "";
    const floatShares = yahooSummary?.defaultKeyStatistics?.floatShares?.raw || fhProfile?.shareOutstanding;
    const sharesShort = yahooSummary?.defaultKeyStatistics?.sharesShort?.raw;
    const shortPercent = yahooSummary?.defaultKeyStatistics?.shortPercentOfFloat?.raw;
    const shortRatio = yahooSummary?.defaultKeyStatistics?.shortRatio?.raw;
    if (floatShares || shortPercent || xoomarShort) {
      shortHtml = `
        <hr style="margin:10px 0; border-color:#1e293b;">
        <p><strong>Float:</strong> ${floatShares ? formatNumber(floatShares) : "غير متاح مؤقتاً"}</p>
        <p><strong>Short Interest:</strong> ${sharesShort ? formatNumber(sharesShort) : "غير متاح مؤقتاً"}</p>
        <p><strong>Short % of Float:</strong> ${shortPercent ? (shortPercent * 100).toFixed(2) + "%" : "غير متاح مؤقتاً"}</p>
        <p><strong>Days to Cover:</strong> ${xoomarShort?.daysToCover || shortRatio || "—"}</p>
      `;
    }

    let fundsHtml = "";
    const insiderPct = yahooSummary?.defaultKeyStatistics?.heldPercentInsiders?.raw;
    const institutionPct = yahooSummary?.defaultKeyStatistics?.heldPercentInstitutions?.raw;
    if (insiderPct || institutionPct) {
      fundsHtml = `
        <p><strong>Insider Ownership:</strong> ${insiderPct ? (insiderPct * 100).toFixed(2) + "%" : "غير متاح مؤقتاً"}</p>
        <p><strong>Institutional Ownership:</strong> ${institutionPct ? (institutionPct * 100).toFixed(2) + "%" : "غير متاح مؤقتاً"}</p>
      `;
    }

    let scoreHtml = "";
    if (scoreData) {
      const color = scoreData.score >= 80 ? "#22c55e" : scoreData.score >= 65 ? "#eab308" : scoreData.score >= 45 ? "#f97316" : "#ef4444";
      const shariaColor = sharia?.status === "نقي" ? "#22c55e" : sharia?.status === "غير متوافق" ? "#ef4444" : "#f59e0b";
      scoreHtml = `
        <hr style="margin:10px 0; border-color:#1e293b;">
        <p style="font-size:1.1rem;"><strong>تقييم الجاهزية:</strong> <span style="color:${color}; font-weight:bold; font-size:1.3rem;">${scoreData.score}/100</span></p>
        <p><strong>التصنيف:</strong> <span style="color:${color};">${scoreData.rating}</span></p>
        ${sharia ? `<p><strong>الفحص الشرعي الأولي:</strong> <span style="color:${shariaColor};">${sharia.label}</span> <small style="color:#94a3b8;">(${sharia.reason})</small></p>` : ""}
        <details style="margin-top:6px;">
          <summary style="cursor:pointer; color:#60a5fa;">عرض تفاصيل النقاط</summary>
          <ul style="margin:6px 0 0 20px; padding:0; list-style-type: disc; font-size:0.9rem;">
            ${scoreData.details.map(d => `<li>${d.category}: ${d.score}/${d.max}</li>`).join("")}
          </ul>
        </details>
      `;
    }

    analysisEl.innerHTML = `
      <p><strong>الرمز:</strong> ${ticker}</p>
      <p><strong>CIK:</strong> ${cik}</p>
      ${quoteHtml}
      <p><strong>الإيرادات (أحدث قيمة):</strong> ${formatNumber(revenueRaw)}</p>
      ${levelsHtml}
      ${indicatorsHtml}
      ${shortHtml}
      ${fundsHtml}
      ${scoreHtml}
    `;
  }

  if (filingsEl) {
    const recent = filings.filings?.recent;
    let filingsHtml = "";
    if (!recent || !recent.form) {
      filingsHtml = `<p>لا توجد بيانات إفصاحات متاحة لهذا الرمز.</p>`;
    } else {
      const importantForms = ["10-K", "10-Q", "8-K", "424B5", "S-1", "S-3"];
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
        const rows = filtered.map(item => {
          let extra = "";
          if (["424B5", "S-1", "S-3"].includes(item.form)) extra = " <span style='color:#f59e0b;'>(عرض أسهم محتمل)</span>";
          return `<li dir="ltr" style="text-align:right; margin-bottom:4px;"><strong>${item.form}</strong> — ${item.date}${extra}</li>`;
        }).join("");
        filingsHtml = `
          <p><strong>آخر 5 إفصاحات رئيسية:</strong></p>
          <ul dir="rtl" style="margin: 6px 20px 0 0; padding: 0; list-style-type: disc;">${rows}</ul>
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

function updateStats(quote, scoreData) {
  const statEls = document.querySelectorAll(".stats .stat b");
  if (statEls.length >= 4) {
    if (quote) {
      const color = quote.change >= 0 ? "#22c55e" : "#ef4444";
      const sign = quote.change >= 0 ? "+" : "";
      statEls[2].textContent = `${sign}${quote.changePercent?.toFixed(2)}%`;
      statEls[2].style.color = color;
      statEls[3].textContent = `$${quote.price?.toFixed(2)}`;
    }
    if (scoreData) {
      const scoreColor = scoreData.score >= 80 ? "#22c55e" : scoreData.score >= 65 ? "#eab308" : scoreData.score >= 45 ? "#f97316" : "#ef4444";
      statEls[1].textContent = `${scoreData.score}/100`;
      statEls[1].style.color = scoreColor;
    }
  }
}

async function loadTickerData(ticker) {
  const clean = String(ticker || "").trim().toUpperCase();
  if (!clean) return;
  const msgEl = document.getElementById("searchMessage");
  try {
    if (msgEl) msgEl.textContent = `جاري جلب البيانات لـ ${clean}...`;
    const cik = await fetchCIK(clean);
    const [financials, filings, quote, history, yahooSummary, xoomarShort, news, fhProfile] = await Promise.all([
      fetchFinancials(cik),
      fetchFilings(cik),
      fetchQuote(clean).catch(() => null),
      fetchHistory(clean).catch(() => null),
      fetchYahooSummary(clean),
      fetchXoomarShort(clean),
      fetchNews(clean).catch(() => []),
      fetchFinnhubProfile(clean),
    ]);

    localStorage.setItem("lastTicker", clean);

    let indicators = null;
    if (history && history.closes) {
      const closes = history.closes.filter(v => v != null);
      if (closes.length >= 14) {
        indicators = {
          ema20: calcEMA(closes, 20),
          ema50: calcEMA(closes, 50),
          rsi: calcRSI(closes, 14),
          vwap: calcVWAP(history.closes, history.volumes, history.highs, history.lows),
          avwap: calcAnchoredVWAP(history, 20),
          atr: calcATR(history, 14),
          macd: calcMACD(closes),
        };
      }
    }

    const scoreData = calculateSqueezeScore(quote, indicators, yahooSummary, xoomarShort, filings, history);
    const sharia = checkShariaScreen(fhProfile, yahooSummary, financials);
    renderResults(clean, cik, financials, filings, quote, indicators, yahooSummary, xoomarShort, news, scoreData, fhProfile, history, sharia);
    renderChart(history);
    updateStats(quote, scoreData);
    setConnectedStatus();
    if (msgEl) msgEl.textContent = `تم عرض بيانات ${clean} بنجاح.`;
  } catch (err) {
    console.error(err);
    if (msgEl) msgEl.textContent = "حدث خطأ أثناء جلب البيانات.";
  }
}

function getNextRadarBatch(allTickers, batchSize = 100, mode = "sequential") {
  const unseen = allTickers.filter(t => !radarSeenSession.has(t));
  const pool = unseen.length >= batchSize ? unseen : allTickers;
  if (unseen.length < batchSize) radarSeenSession.clear();

  if (mode === "random") {
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return { sample: copy.slice(0, batchSize), label: "عشوائي مضغوط" };
  }

  let cursor = radarMemoryCursor;
  try {
    const saved = parseInt(localStorage.getItem("radarCursor") || "", 10);
    if (!Number.isNaN(saved) && saved >= 0 && saved < pool.length) {
      cursor = Math.max(cursor, saved);
    }
  } catch (e) {}

  const sample = pool.slice(cursor, cursor + batchSize);
  const nextCursor = (cursor + batchSize) % pool.length;
  radarMemoryCursor = nextCursor;
  try { localStorage.setItem("radarCursor", String(nextCursor)); } catch (e) {}

  const batchNum = Math.floor(cursor / batchSize) + 1;
  const totalBatches = Math.max(1, Math.ceil(pool.length / batchSize));
  return { sample, label: `دفعة ${batchNum}/${totalBatches}` };
}

async function mapWithConcurrency(items, limit, workerFn) {
  const out = [];
  let idx = 0;
  async function runner() {
    while (idx < items.length) {
      const current = items[idx++];
      const res = await workerFn(current);
      if (res) out.push(res);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, runner));
  return out;
}

function renderRadarControlsHtml(maxPrice, batchSize, shariaFilter) {
  return `
    <div style="display:flex; gap:6px; margin-bottom:8px; flex-wrap:wrap; align-items:center;">
      <select id="radarMaxPrice" style="background:#1e293b; color:#e2e8f0; border:1px solid #334155; border-radius:6px; padding:4px 6px; font-size:0.75rem;">
        <option value="5" ${maxPrice === 5 ? "selected" : ""}>حد ≤ $5</option>
        <option value="10" ${maxPrice === 10 ? "selected" : ""}>حد ≤ $10</option>
        <option value="20" ${maxPrice === 20 ? "selected" : ""}>حد ≤ $20</option>
      </select>
      <select id="radarBatchSize" style="background:#1e293b; color:#e2e8f0; border:1px solid #334155; border-radius:6px; padding:4px 6px; font-size:0.75rem;">
        <option value="100" ${batchSize === 100 ? "selected" : ""}>دفعة 100</option>
        <option value="200" ${batchSize === 200 ? "selected" : ""}>دفعة 200</option>
      </select>
      <select id="radarShariaFilter" style="background:#1e293b; color:#e2e8f0; border:1px solid #334155; border-radius:6px; padding:4px 6px; font-size:0.75rem;">
        <option value="all" ${shariaFilter === "all" ? "selected" : ""}>الشرعية: الكل</option>
        <option value="clean" ${shariaFilter === "clean" ? "selected" : ""}>نقي مبدئياً فقط</option>
      </select>
      <button id="scanFastNextBtn" class="secondary" type="button" style="padding:4px 8px; font-size:0.75rem;">التالي</button>
      <button id="scanFastRandBtn" class="secondary" type="button" style="padding:4px 8px; font-size:0.75rem;">عشوائي</button>
    </div>
  `;
}

function bindRadarControls(currentMode, currentTopK) {
  const priceEl = document.getElementById("radarMaxPrice");
  const batchEl = document.getElementById("radarBatchSize");
  const shariaEl = document.getElementById("radarShariaFilter");
  const syncAndRun = (mode) => {
    radarSettings.maxPrice = Number(priceEl?.value || radarSettings.maxPrice);
    radarSettings.batchSize = Number(batchEl?.value || radarSettings.batchSize);
    radarSettings.shariaFilter = shariaEl?.value || radarSettings.shariaFilter;
    saveRadarSettings();
    scanAutoRadar({
      batchSize: radarSettings.batchSize,
      mode,
      maxPrice: radarSettings.maxPrice,
      shariaFilter: radarSettings.shariaFilter,
      topK: currentTopK,
    });
  };
  document.getElementById("scanFastNextBtn")?.addEventListener("click", () => syncAndRun("sequential"));
  document.getElementById("scanFastRandBtn")?.addEventListener("click", () => syncAndRun("random"));
}

async function scanAutoRadar(options = {}) {
  const listEl = document.getElementById("radarList");
  if (!listEl) return;

  const batchSize = options.batchSize ?? radarSettings.batchSize;
  const mode = options.mode || "sequential";
  const maxPrice = options.maxPrice ?? radarSettings.maxPrice;
  const shariaFilter = options.shariaFilter ?? radarSettings.shariaFilter;
  const topK = options.topK ?? radarSettings.topK;

  radarSettings.batchSize = batchSize;
  radarSettings.maxPrice = maxPrice;
  radarSettings.shariaFilter = shariaFilter;
  saveRadarSettings();

  listEl.innerHTML = `<p class="muted">جاري تحميل قائمة الرموز...</p>`;

  const cikMap = await getCikMap();
  const allTickers = [...cikMap.keys()].filter(t => /^[A-Z]{2,5}$/.test(t)).sort();

  if (!allTickers.length) {
    listEl.innerHTML = `<p class="muted">تعذر تحميل قائمة الرموز.</p>`;
    return;
  }

  const { sample, label } = getNextRadarBatch(allTickers, batchSize, mode);
  sample.forEach(t => radarSeenSession.add(t));

  let checked = 0;
  listEl.innerHTML = `<p class="muted">${label} — فحص سريع لـ ${sample.length} سهم (≤$${maxPrice})...</p>`;

  const candidates = await mapWithConcurrency(sample, 6, async (ticker) => {
    checked++;
    if (checked % 15 === 0 || checked === sample.length) {
      listEl.innerHTML = `<p class="muted">${label} — ${checked}/${sample.length} (${ticker})</p>`;
    }

    try {
      const [quote, history] = await Promise.all([
        fetchQuote(ticker).catch(() => null),
        fetchHistory(ticker).catch(() => null),
      ]);
      if (!quote || !quote.price || quote.price > maxPrice) return null;

      const closes = history?.closes?.filter(v => v != null) || [];
      const indicators = closes.length >= 14 ? {
        ema20: calcEMA(closes, 20),
        ema50: calcEMA(closes, 50),
        rsi: calcRSI(closes, 14),
        vwap: calcVWAP(history.closes, history.volumes, history.highs, history.lows),
        avwap: calcAnchoredVWAP(history, 20),
        macd: calcMACD(closes),
      } : null;

      const acc = history ? calcAccumulationScore(history) : { score: 0 };
      let quickScore = acc.score;
      if (quote.changePercent > 5) quickScore += 8;
      else if (quote.changePercent > 2) quickScore += 4;
      if (quote.volume && quote.volume > 1000000) quickScore += 4;
      if (indicators?.rsi > 50 && indicators?.rsi < 70) quickScore += 3;

      const levels = calcTradeLevels(quote, history);
      if (quickScore < 10 && acc.score < 3) return null;

      return {
        ticker,
        score: quickScore,
        rating: levels?.isExtended ? "موجة ممتدة" : quickScore >= 15 ? "ارتكاز قوي" : "مراقبة",
        accScore: acc.score,
        price: quote.price,
        changePercent: quote.changePercent,
        levels,
        dilutionFlag: null,
        sharia: null,
      };
    } catch (e) {
      return null;
    }
  });

  candidates.sort((a, b) => b.score - a.score);
  const topPool = candidates.slice(0, Math.max(topK * 2, 12));

  await mapWithConcurrency(topPool, 3, async (item) => {
    const [dilutionFlag, profile] = await Promise.all([
      checkQuickSecDilution(item.ticker),
      fetchFinnhubProfile(item.ticker),
    ]);
    item.dilutionFlag = dilutionFlag;
    item.sharia = checkShariaScreen(profile, null, null);
    return item;
  });

  const filteredTop = topPool
    .filter(item => shariaFilter === "all" || item.sharia?.status === "نقي")
    .slice(0, topK);

  const headerHtml = `
    ${renderRadarControlsHtml(maxPrice, batchSize, shariaFilter)}
    <p class="muted" style="margin-bottom:8px;">${label} — فُحص ${sample.length} (≤$${maxPrice})، الأفضل ${filteredTop.length}:</p>
  `;

  if (!filteredTop.length) {
    listEl.innerHTML = headerHtml + `<p class="muted">لا توجد أسهم مطابقة في هذه الدفعة.</p>`;
  } else {
    listEl.innerHTML = headerHtml + filteredTop.map(r => `
      <div style="background:#1e293b; padding:8px; margin-bottom:8px; border-radius:8px; border-right:3px solid ${r.dilutionFlag ? '#ef4444' : r.rating === 'ارتكاز قوي' ? '#22c55e' : '#f59e0b'};">
        <div style="cursor:pointer; font-weight:bold; color:#60a5fa;" data-ticker="${r.ticker}">${r.ticker} — ${r.score} (${r.rating})</div>
        ${r.sharia ? `<div style="color:#cbd5e1; font-size:0.74rem; margin-top:2px;">${r.sharia.label}</div>` : ''}
        ${r.dilutionFlag ? `<div style="color:#f87171; font-size:0.74rem; margin-top:2px;">⚠️ تنبيه SEC تخفيف: ${r.dilutionFlag}</div>` : ''}
        <div style="font-size:0.75rem; color:#94a3b8;">السعر: $${r.price.toFixed(2)} | التغير: ${r.changePercent?.toFixed(2) || '—'}% | تجميع: ${r.accScore}/10</div>
        ${buildLevelsCardHtml(r.levels, true)}
      </div>
    `).join("");

    listEl.querySelectorAll('[data-ticker]').forEach(el => {
      el.addEventListener("click", () => loadTickerData(el.getAttribute("data-ticker")));
    });
  }

  bindRadarControls(mode, topK);
}

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("searchForm");
  const input = document.getElementById("ticker");
  if (form && input) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const ticker = input.value.trim().toUpperCase();
      addTicker(ticker);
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
      if (chartInstance) {
        chartInstance.remove();
        chartInstance = null;
      }
      const chartContainer = document.getElementById("chartContainer");
      if (chartContainer) chartContainer.innerHTML = "";
      const msgEl = document.getElementById("searchMessage");
      if (msgEl) msgEl.textContent = "تم مسح قائمة المتابعة.";
    });
  }

  const refreshBtn = document.getElementById("refreshBtn");
  const scanBtn = document.getElementById("scanBtn");
  if (scanBtn) {
    scanBtn.addEventListener("click", () => scanAutoRadar({
      batchSize: radarSettings.batchSize,
      mode: "sequential",
      maxPrice: radarSettings.maxPrice,
      shariaFilter: radarSettings.shariaFilter,
      topK: radarSettings.topK,
    }));
  }
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      const lastTicker = localStorage.getItem("lastTicker");
      if (lastTicker) loadTickerData(lastTicker);
    });
  }

  renderWatchList();

  const urlTicker = new URLSearchParams(window.location.search).get("ticker");
  const lastTicker = localStorage.getItem("lastTicker");
  if (urlTicker) {
    addTicker(urlTicker);
  } else if (lastTicker) {
    loadTickerData(lastTicker);
  } else if (watchList.length > 0) {
    loadTickerData(watchList[watchList.length - 1]);
  }
});
