// رابط الـ Worker الخاص بك
const WORKER_URL = "https://small-cap-radar-proxy.eem23770.workers.dev";

// دالة لجلب الـ CIK من رمز السهم
async function fetchCIK(ticker) {
  const res = await fetch(`${WORKER_URL}?path=/files/company_tickers.json`);
  const data = await res.json();
  
  // البحث عن الرمز في البيانات
  for (const key in data) {
    if (data[key].ticker === ticker.toUpperCase()) {
      return String(data[key].cik_str).padStart(10, "0"); // إضافة أصفار ليكون 10 أرقام
    }
  }
  throw new Error("الرمز غير موجود");
}

// دالة لجلب الإفصاحات (Filings)
async function fetchFilings(cik) {
  const res = await fetch(`${WORKER_URL}?path=/submissions/CIK${cik}.json`);
  return res.json();
}

// دالة لجلب البيانات المالية
async function fetchFinancials(cik) {
  const res = await fetch(`${WORKER_URL}?path=/api/xbrl/companyfacts/CIK${cik}.json`);
  return res.json();
}

// مثال لربطها بزر "إضافة للمتابعة"
document.querySelector('button')?.addEventListener('click', async (e) => {
  e.preventDefault();
  const input = document.querySelector('input'); // حسب تصميمك
  const ticker = input?.value.trim().toUpperCase();
  if (!ticker) return alert("أدخل رمز السهم");

  try {
    const cik = await fetchCIK(ticker);
    const filings = await fetchFilings(cik);
    const financials = await fetchFinancials(cik);
    
    console.log("CIK:", cik);
    console.log("آخر إفصاحات:", filings.filings.recent.form);
    console.log("الإيرادات:", financials.facts["us-gaap"]?.Revenues);
    
    // هنا يمكنك تحديث عناصر الصفحة (DOM) بالأرقام
    // مثلاً: document.getElementById('results').innerText = ...
    alert(`تم جلب البيانات بنجاح لـ ${ticker}! افتح الكونسول للمزيد`);
  } catch (err) {
    console.error(err);
    alert("لم يتم العثور على الرمز أو حدث خطأ");
  }
});
