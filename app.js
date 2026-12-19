const KEY = 'small-cap-radar-watchlist';
const form = document.getElementById('searchForm');
const input = document.getElementById('ticker');
const list = document.getElementById('watchList');
const count = document.getElementById('watchCount');
const message = document.getElementById('searchMessage');
function getItems(){ try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return []} }
function save(items){localStorage.setItem(KEY,JSON.stringify(items));render()}
function render(){
  const items=getItems(); count.textContent=items.length;
  if(!items.length){list.className='empty';list.textContent='لم تضف أي سهم حتى الآن.';return}
  list.className='';
  list.innerHTML=items.map(t=>`<div class="watch-item"><strong>${t}</strong><button type="button" data-remove="${t}">حذف</button></div>`).join('');
}
form.addEventListener('submit',e=>{
  e.preventDefault(); const ticker=input.value.trim().toUpperCase();
  if(!/^[A-Z.\-]{1,12}$/.test(ticker)){message.textContent='تحقق من رمز السهم ثم حاول مرة أخرى.';return}
  const items=getItems(); if(items.includes(ticker)){message.textContent='هذا الرمز موجود بالفعل.';return}
  items.push(ticker);save(items);input.value='';message.textContent='تمت إضافة الرمز إلى قائمة المتابعة على هذا الجهاز فقط.';
});
list.addEventListener('click',e=>{const t=e.target.dataset.remove;if(t)save(getItems().filter(x=>x!==t))});
document.getElementById('clearList').addEventListener('click',()=>save([]));
render();
