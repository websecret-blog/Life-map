// app.js v5.3 — Финальная архитектура

// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
var KEY = 'space_v53';
var activeFilter = 'all';
var onbStep = 0;
var currentOnbKey = 'wheel';
var userId = null;
var userEmail = null;
var userPlan = 'free';
var saveDebounce = null;
var appReady = false;
var wishFilter = 'all';
var wishMaslowFilter = 'all';
var wishMapFilter = 'all';
var calendarMonth = new Date();
var goalsCalendarMonth = new Date();
var productFilter = 'all';
var diarySummaryPeriod = 'month';
var calendarFilter = 'all';
var currentMaslowStep = 0;
var eisenhowerMode = 'all'; // 'all' | 'date'
var eisenhowerDate = new Date().toISOString().split('T')[0];

var ADMIN_UID = 'Ky8RVPWU6RcnvMN8awqFuWxskvr1';
function isAdmin() { return userId === ADMIN_UID; }

var PLAN_ACCESS = {
  free:    ['state','focus','plan','reflection','programs','base','me'],
  pro:     ['state','focus','plan','reflection','programs','base','me'],
  premium: ['state','focus','plan','reflection','programs','base','me']
};

function hasAccess(feature) {
  if(isAdmin()) return true;
  return (PLAN_ACCESS[userPlan] || PLAN_ACCESS.free).includes(feature);
}
function canView(item) {
  if(isAdmin()) return true;
  if(item.isFree) return true;
  if(item.requiredPlan === 'pro') return userPlan === 'pro' || userPlan === 'premium';
  if(item.requiredPlan === 'premium') return userPlan === 'premium';
  return userPlan === 'pro' || userPlan === 'premium';
}
function isPremium() { return isAdmin() || userPlan === 'premium'; }
function isPro() { return isAdmin() || userPlan === 'pro' || userPlan === 'premium'; }

// ===== ВСПОМОГАТЕЛЬНЫЕ =====
function plural(n, forms) {
  const mod10 = n % 10, mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return forms[0];
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
  return forms[2];
}
function fmtDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? '—' : d.toLocaleString('ru-RU');
}
function todayStr(){return new Date().toDateString();}
function dateKey(d){ return d.toISOString().split('T')[0]; }
function getTodayKey(){ return dateKey(new Date()); }
function getDayKey(offset){ const d = new Date(); d.setDate(d.getDate()+offset); return dateKey(d); }

function getMoodColor(mood){
  if(!mood) return '#a89f95';
  if(mood <= 3) return '#c47a5a';
  if(mood <= 5) return '#b89860';
  if(mood <= 7) return '#d4a843';
  if(mood <= 9) return '#8a9a7b';
  return '#5a6b4f';
}
function getMoodClass(mood){
  if(!mood) return '';
  if(mood <= 3) return 'mood-low';
  if(mood <= 5) return 'mood-mid-low';
  if(mood <= 7) return 'mood-mid';
  if(mood <= 9) return 'mood-mid-high';
  return 'mood-high';
}

function getFrequentWord() {
  if(!S.diary || !S.diary.length) return {word:'—', count:0};
  const stopWords = new Set(['и','в','не','на','я','что','он','она','они','мы','вы','ты','мне','тебе','себе','его','ее','их','но','а','или','если','то','как','это','так','же','бы','по','к','у','но','да','нет','из','от','до','с','со','за','про','о','об','о','для','чтобы','потому','поэтому','когда','где','там','тут','здесь','сейчас','потом','тогда','еще','уже','очень','тоже','также','все','весь','вся','все','всё','мой','твой','наш','ваш','свой','этот','тот','такой','какой','который','чей','сколько','столько','больше','меньше','сам','себя','свой','своя','своё','свои','меня','тебя','себя','него','нее','них','мне','тебе','себе','ему','ей','им','ими','мной','тобой','собой','нас','вас','их','много','мало','немного','чуть','почти','совсем','полностью','целиком','всегда','никогда','иногда','часто','редко','обычно','как','так','этак','дак','вот','во','во','в','на','за','под','над','перед','между','через','сквозь','без','до','от','из','с','у','к','по','о','об','про','ради','вместо','кроме','включая','несмотря','благодаря','согласно','вследствие','ввиду','в течение','в продолжение','в заключение','в результате','в смысле','в отличие','в зависимости','в отношении','в сторону','в направлении','в течение','в продолжение','в заключение','в результате','в смысле','в отличие','в зависимости','в отношении','в сторону','в направлении']);
  const text = S.diary.map(e => e.insights || '').join(' ').toLowerCase();
  const words = text.match(/[а-яёa-z]+/g) || [];
  const freq = {};
  words.forEach(w => { if(w.length > 3 && !stopWords.has(w)) freq[w] = (freq[w]||0)+1; });
  const sorted = Object.entries(freq).sort((a,b) => b[1]-a[1]);
  return sorted.length ? {word: sorted[0][0], count: sorted[0][1]} : {word:'—', count:0};
}

// ===== АВТО-СБРОС УРОВНЯ =====
async function checkPlanExpiry() {
  if (!userPlan || userPlan === 'free') return;
  if (!userId) return;
  const expiresAt = S.planExpiresAt;
  if (!expiresAt) return;
  const exp = new Date(expiresAt).getTime();
  if (isNaN(exp) || exp > Date.now()) return;
  const oldPlan = userPlan;
  userPlan = 'free';
  S.planExpiresAt = null;
  save(); updateTabLocks(); show();
}

// ===== PAYWALL =====
function showPaywallModal(feature) {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div style="text-align:center;margin-bottom:16px">
      <div style="width:56px;height:56px;border-radius:50%;background:var(--accent-soft);color:#fff;display:grid;place-items:center;margin:0 auto 14px">
        ${iconSvg('lock', 28)}
      </div>
      <h3>Доступ ограничен</h3>
      <p class="hint" style="margin-bottom:16px">Этот материал доступен в платном уровне.</p>
    </div>
    <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Уровни доступа</button>
    <button class="btn ghost" onclick="closeModal()">Понятно</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}
function showTariffComparison() {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3 style="text-align:center">Уровни доступа</h3>
    <div class="tariff-cards">
      <div class="tariff-card"><h4>Free</h4><ul><li>Базовые функции</li><li class="no">Полная база</li></ul></div>
      <div class="tariff-card featured"><h4>PRO</h4><ul><li>Всё из Free</li><li>Диагностика и инструменты</li><li class="no">Модули (Premium)</li></ul></div>
      <div class="tariff-card premium-card"><h4>Premium</h4><ul><li>Всё из PRO</li><li>Модули и практики</li></ul></div>
    </div>
    <div class="tariff-contact">Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a></div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}

// ===== ДАННЫЕ И МИГРАЦИЯ =====
var S = fresh(), curTab = 'state', curSub = {state:'wheel',focus:'monitor',plan:'tree',reflection:'tests',programs:'quests',base:'guides'};

function fresh(){
  const sec={};SECTORS.forEach(s=>sec[s.id]={sign:'empty',score:0,dominantFuel:null});
  return {name:'Моя карта',motto:'',sectors:sec,
    actions:[], habits:[], goals:[], wishes:[], diary:[], tasks:[],
    dayPlan: null, history:{}, questProgress:{}, guideProgress:{}, testResults:{}, toolsResults:{},
    today:new Date().toDateString(), onbDone:{}, lastQuoteDate:null, lastQuoteIndex:0, recommendations:[], mentorSeen:{}};
}

function migrateAll(){
  if(S._migratedV53) return;
  
  // 1. Задачи: объединяем g.tasks и S.dayTasks в S.tasks
  if(!S.tasks) S.tasks = [];
  S.goals.forEach(g => {
    if(g.tasks){
      g.tasks.forEach(t => {
        S.tasks.push({id:t.id||('gt'+Date.now()+Math.random()), text:t.text, goalId:g.id, subgoalId:null, date:t.deadline||null, quadrant:'', size:'', done:t.done||false, priority:t.priority||'medium', createdAt:t.createdAt||Date.now()});
      });
      g.tasks = [];
    }
    if(!g.toolData) g.toolData = {};
    g.subgoals.forEach(sg => { if(!sg.tasks) sg.tasks = []; });
  });
  if(S.dayTasks){
    Object.keys(S.dayTasks).forEach(date => {
      S.dayTasks[date].forEach(t => {
        S.tasks.push({id:t.id||('dt'+Date.now()+Math.random()), text:t.text, goalId:t.goalId||null, subgoalId:null, date:date, quadrant:'', size:t.size||'', done:t.done||false, priority:'medium', createdAt:t.createdAt||Date.now()});
      });
    });
    S.dayTasks = {};
  }
  
  // 2. Дневник: если старый формат — чистим
  if(S.diary && S.diary.length && S.diary[0].text && !S.diary[0].insights){
    S.diary = [];
  }
  
  // 3. Инициализация новых полей
  if(!S.dayPlan) S.dayPlan = null;
  if(!S.recommendations) S.recommendations = [];
  if(!S.mentorSeen) S.mentorSeen = {};
  if(!S.lastQuoteDate) S.lastQuoteDate = null;
  
  S._migratedV53 = true;
  save();
}

function save(){
  localStorage.setItem(KEY,JSON.stringify(S));
  if(userId && window.firebaseDb){
    clearTimeout(saveDebounce);
    saveDebounce = setTimeout(() => {
      S.updatedAt = Date.now();
      window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb, 'users', userId), { data: S, updatedAt: S.updatedAt, plan: userPlan }, { merge: true }).catch(err=>console.error(err));
    }, 1000);
  }
}

function showApp(){
  document.getElementById('authOverlay').classList.remove('on');
  document.getElementById('mainWrap').style.display = 'block';
  document.getElementById('mainTabs').style.display = 'flex';
  appReady = true;
  migrateAll();
  updateTabLocks();
  show();
  checkDailyQuote();
}
function hideApp(){
  document.getElementById('authOverlay').classList.add('on');
  document.getElementById('mainWrap').style.display = 'none';
  document.getElementById('mainTabs').style.display = 'none';
  appReady = false;
}
function updateTabLocks() {}

function rollDay(){
  if(S.today!==todayStr()){
    S.today=todayStr();
    S.habits.forEach(h => {
      const yesterday = getDayKey(-1);
      if(!h.completedDates.includes(yesterday) && h.streak > 0){
        if(!h.frozen){ h.frozen = true; h.frozenUntil = todayStr(); }
        else { h.streak = 0; h.frozen = false; }
      } else if(h.frozen && h.frozenUntil && h.frozenUntil < todayStr()){
        h.streak = 0; h.frozen = false;
      }
    });
    save();
  }
}

function determineFuel(action){
  if(action.pleasant&&action.social)return 'oxytocin';
  if(action.pleasant&&action.active)return 'endorphin';
  if(action.pleasant&&!action.active)return 'dopamine';
  if(!action.pleasant&&action.active)return 'adrenaline';
  return 'cortisol';
}

var TITLES={state:'Состояние',focus:'Фокус',plan:'План',reflection:'Рефлексия',programs:'Программы',base:'База',me:'Профиль'};

function go(t){
  curTab=t;show();
}

function show(){
  if(!appReady) return;
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.dataset.p===curTab));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.t===curTab));
  document.getElementById('headerTitle').textContent=TITLES[curTab]||'';
  
  if(curTab==='state') renderState();
  if(curTab==='focus') renderFocus();
  if(curTab==='plan') renderPlan();
  if(curTab==='reflection') renderReflection();
  if(curTab==='programs') renderPrograms();
  if(curTab==='base') renderBase();
  if(curTab==='me') renderMe();
}

document.querySelectorAll('.seg').forEach(seg=>{
  seg.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const g=seg.dataset.group; curSub[g]=b.dataset.s;
    seg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
    const panel=document.querySelector(`.panel[data-p="${g}"]`);
    panel.querySelectorAll('.sub').forEach(s=>s.classList.toggle('on',s.dataset.s===b.dataset.s));
    show();
  });
});

// ===== СОСТОЯНИЕ =====
function renderState(){
  if(curSub.state === 'wheel') renderWheel();
  else if(curSub.state === 'wmap') renderWishMap();
}

function renderWheel(){
  // Упрощенный рендер колеса (как в v5.2, но без отдельных действий)
  const totalScore = SECTORS.reduce((sum,s) => sum + (S.sectors[s.id]?.score||0), 0);
  document.getElementById('balanceCard').innerHTML = `
    <div class="metric-label">Общий баланс</div>
    <div class="metric-big">${totalScore > 0 ? '+' : ''}${totalScore}</div>
    <div class="metric-sub">из 120 возможных</div>
  `;
  document.getElementById('sectList').innerHTML = SECTORS.map(s => {
    const actions = S.actions.filter(a => a.sect === s.id);
    return `<div class="sect-list-item" onclick="openSectorModal('${s.id}')">
      <div class="sect-list-head">
        <div class="sect-list-ic">${icon(s.ic)}</div>
        <div class="sect-list-name">${s.n}</div>
        <div class="sect-list-score">${actions.length}</div>
      </div>
      <div style="font-size:10px;color:var(--ink-soft)">${actions.length} действий</div>
    </div>`;
  }).join('');
}

function openSectorModal(sectId){
  const s = SECTORS.find(x=>x.id===sectId);
  const actions = S.actions.filter(a=>a.sect===sectId);
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${s.n}</h3>
    <div style="margin-top:16px">
      ${actions.length ? actions.map(a => `<div style="padding:8px 0;border-bottom:1px solid var(--line);font-size:14px">${a.text} <span style="color:${a.pleasant?'var(--energy-soft)':'#7a6b8a'};float:right">${a.pleasant?'+1':'-1'}</span></div>`).join('') : '<p class="hint">Нет действий</p>'}
    </div>
    <div class="modal-field" style="margin-top:14px">
      <input id="newActionText" placeholder="Новое действие...">
      <div class="toggle-group" id="newActionPleasant" style="margin-top:8px">
        <button class="on" data-val="true">Приятное</button>
        <button data-val="false">Неприятное</button>
      </div>
    </div>
    <button class="btn" onclick="addActionToSector('${sectId}')">Добавить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#newActionPleasant button').forEach(btn => {
    btn.onclick = () => { document.querySelectorAll('#newActionPleasant button').forEach(b=>b.classList.remove('on')); btn.classList.add('on'); };
  });
}

window.addActionToSector = (sectId) => {
  const text = document.getElementById('newActionText').value.trim();
  if(!text) return;
  const pleasant = document.querySelector('#newActionPleasant button.on').dataset.val === 'true';
  S.actions.push({id:'a'+Date.now(), text, sect:sectId, pleasant, active:true, social:false});
  // Пересчет баланса сферы
  const actions = S.actions.filter(a=>a.sect===sectId);
  S.sectors[sectId].score = actions.reduce((sum,a)=>sum+(a.pleasant?1:-1),0);
  save(); closeModal(); renderState();
};

function renderWishMap(){
  // Упрощенный рендер карты желаний
  const total = S.wishes.length;
  document.getElementById('wMapDetail').innerHTML = `<div class="wish-summary"><div class="wish-stat"><div class="num">${total}</div><div class="lbl">Всего желаний</div></div></div>`;
  document.getElementById('wMapList').innerHTML = `
    <div class="wish-list-section">
      <h4>Желания</h4>
      ${S.wishes.length ? S.wishes.map(w => `<div class="wish-list-item" onclick="openEditWishModal('${w.id}')"><div class="w-text">${w.text}</div><span class="w-status ${w.status}">${w.status}</span></div>`).join('') : '<div class="card empty"><p>Нет желаний</p><button class="btn sm" onclick="openAddWishModal()">+ Добавить</button></div>'}
      <button class="btn" onclick="openAddWishModal()" style="margin-top:12px">+ Добавить желание</button>
    </div>
  `;
}

window.openAddWishModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новое желание</h3>
    <div class="modal-field"><input id="newWishText" placeholder="Чего хочется?"></div>
    <button class="btn" onclick="addWish()">Добавить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

window.addWish = () => {
  const text = document.getElementById('newWishText').value.trim();
  if(!text) return;
  S.wishes.push({id:'w'+Date.now(), text, sect:'grow', status:'active', createdAt:Date.now(), note:'', maslowLevel:null});
  save(); closeModal(); renderState();
};

window.openEditWishModal = (wishId) => {
  const w = S.wishes.find(x=>x.id===wishId);
  if(!w) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать</h3>
    <div class="modal-field"><input id="editWishText" value="${w.text}"></div>
    <div class="modal-field"><label>Статус</label>
      <select id="editWishStatus">
        <option value="active" ${w.status==='active'?'selected':''}>Мечта</option>
        <option value="goal" ${w.status==='goal'?'selected':''}>В цели</option>
        <option value="fulfilled" ${w.status==='fulfilled'?'selected':''}>Исполнено</option>
      </select>
    </div>
    <button class="btn" onclick="saveWish('${w.id}')">Сохранить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

window.saveWish = (id) => {
  const w = S.wishes.find(x=>x.id===id);
  w.text = document.getElementById('editWishText').value;
  w.status = document.getElementById('editWishStatus').value;
  save(); closeModal(); renderState();
};

// ===== ФОКУС =====
function renderFocus(){
  if(curSub.focus === 'monitor') renderMonitor();
  else if(curSub.focus === 'tracker') renderTracker();
  else if(curSub.focus === 'calendar') renderCalendar();
}

function renderMonitor(){
  const container = document.getElementById('focusMonitorContent');
  if(!container) return;
  
  // 1. Цель дня (если есть план)
  let goalDayHtml = '';
  if(S.dayPlan && S.dayPlan.date === getTodayKey()){
    const goal = S.goals.find(g=>g.id===S.dayPlan.goalId);
    goalDayHtml = `<div class="monitor-goal-day">
      <div class="mgd-label">${iconSvg('target',14)} ЦЕЛЬ ДНЯ</div>
      <div class="mgd-title">${goal?goal.text:'Цель не выбрана'}</div>
      ${S.dayPlan.subgoalIds && S.dayPlan.subgoalIds.length ? `<div class="mgd-subgoals">${S.dayPlan.subgoalIds.map(sgid => {
        const sg = goal?.subgoals?.find(s=>s.id===sgid);
        return sg?`<span>${sg.text}</span>`:'';
      }).join('')}</div>` : ''}
    </div>`;
  } else {
    goalDayHtml = `<div class="monitor-goal-day" style="text-align:center;color:var(--ink-soft)">
      <div class="mgd-label">План на сегодня не составлен</div>
    </div>`;
  }

  // 2. Метрики
  const last7Days = Array.from({length:7}, (_,i) => getDayKey(-i)).reverse();
  const diaryLast7 = S.diary.filter(e => last7Days.includes(dateKey(new Date(e.date))));
  const moods = diaryLast7.map(e=>e.mood).filter(Boolean);
  const avgMood = moods.length ? (moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1) : '—';
  const analyzed = S.diary.filter(e=>e.problemAnalysis).length;
  const freqWord = getFrequentWord();
  
  // Sparkline данные
  const moodByDay = last7Days.map(dk => {
    const entry = S.diary.find(e => dateKey(new Date(e.date)) === dk);
    return entry?.mood || 0;
  });
  const maxMood = 10;
  const sparklineHtml = moodByDay.map(m => `<div class="bar" style="height:${(m/maxMood)*100}%;background:${getMoodColor(m)}"></div>`).join('');

  // Задачи сегодня
  const todayTasks = S.tasks.filter(t => t.date === getTodayKey());
  const doneTasks = todayTasks.filter(t => t.done).length;

  container.innerHTML = `
    ${goalDayHtml}
    <div class="monitor-dashboard">
      <div class="monitor-card">
        <div class="mc-label">Ритм</div>
        <div class="mc-value">${diaryLast7.length}/7</div>
        <div class="mc-sub">дней с записью</div>
      </div>
      <div class="monitor-card">
        <div class="mc-label">Настроение</div>
        <div class="mc-value">${avgMood}</div>
        <div class="mc-sparkline">${sparklineHtml}</div>
      </div>
      <div class="monitor-card">
        <div class="mc-label">Разобрано</div>
        <div class="mc-value">${analyzed}</div>
        <div class="mc-sub">проблем</div>
      </div>
      <div class="monitor-card">
        <div class="mc-label">Частое слово</div>
        <div class="mc-word">${freqWord.word}</div>
        <div class="mc-freq">${freqWord.count} раз</div>
      </div>
    </div>
    <div class="recommendations-block">
      <div class="rec-header">${iconSvg('edit',18)} <h4>Рекомендации</h4></div>
      <div class="rec-empty">Пока всё ровно 💪</div>
    </div>
    <button class="plan-day-btn" onclick="open135Modal()">
      ${iconSvg('list',18)} Спланировать день (1-3-5)
    </button>
  `;
}

window.open135Modal = () => {
  const m = document.getElementById('modalContent');
  const today = getTodayKey();
  const unassignedTasks = S.tasks.filter(t => !t.date && !t.quadrant);
  
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>План на сегодня (1-3-5)</h3>
    <div class="modal-field">
      <label>1 Цель дня</label>
      <select id="p135-goal">
        <option value="">— Выбрать цель —</option>
        ${S.goals.map(g=>`<option value="${g.id}" ${S.dayPlan?.goalId===g.id?'selected':''}>${g.text}</option>`).join('')}
      </select>
    </div>
    <div class="modal-field">
      <label>3 Подцели</label>
      <div id="p135-subgoals" style="display:flex;flex-direction:column;gap:6px">
        ${(S.dayPlan?.subgoalIds||[]).map(sgid => {
          const g = S.goals.find(x=>x.id===S.dayPlan.goalId);
          const sg = g?.subgoals?.find(s=>s.id===sgid);
          return sg?`<div class="chip on" data-sg="${sgid}">${sg.text} <span onclick="remove135Subgoal('${sgid}',event)" style="margin-left:8px;cursor:pointer">✕</span></div>`:'';
        }).join('')}
      </div>
      <select id="p135-subgoal-select" onchange="add135Subgoal(this.value)" style="margin-top:6px">
        <option value="">+ Добавить подцель</option>
        ${S.goals.find(g=>g.id===document.getElementById('p135-goal')?.value)?.subgoals?.map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join('') || ''}
      </select>
    </div>
    <div class="modal-field">
      <label>5 Задач</label>
      <div id="p135-tasks" style="display:flex;flex-direction:column;gap:6px">
        ${(S.dayPlan?.taskIds||[]).map(tid => {
          const t = S.tasks.find(x=>x.id===tid);
          return t?`<div class="chip on" data-t="${tid}">${t.text} <span onclick="remove135Task('${tid}',event)" style="margin-left:8px;cursor:pointer">✕</span></div>`:'';
        }).join('')}
      </div>
      <select id="p135-task-select" onchange="add135Task(this.value)" style="margin-top:6px">
        <option value="">+ Добавить задачу</option>
        ${S.tasks.filter(t=>!t.done).map(t=>`<option value="${t.id}">${t.text}</option>`).join('')}
      </select>
    </div>
    <button class="btn" onclick="save135Plan()">Сохранить план</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

window.add135Subgoal = (sgid) => {
  if(!sgid) return;
  if(!S.dayPlan) S.dayPlan = {date:getTodayKey(), goalId:null, subgoalIds:[], taskIds:[]};
  if(!S.dayPlan.subgoalIds.includes(sgid)) S.dayPlan.subgoalIds.push(sgid);
  open135Modal(); // refresh
};
window.remove135Subgoal = (sgid, e) => {
  e.stopPropagation();
  S.dayPlan.subgoalIds = S.dayPlan.subgoalIds.filter(id=>id!==sgid);
  open135Modal();
};
window.add135Task = (tid) => {
  if(!tid) return;
  if(!S.dayPlan) S.dayPlan = {date:getTodayKey(), goalId:null, subgoalIds:[], taskIds:[]};
  if(!S.dayPlan.taskIds.includes(tid)) S.dayPlan.taskIds.push(tid);
  open135Modal();
};
window.remove135Task = (tid, e) => {
  e.stopPropagation();
  S.dayPlan.taskIds = S.dayPlan.taskIds.filter(id=>id!==tid);
  open135Modal();
};
window.save135Plan = () => {
  const goalId = document.getElementById('p135-goal').value;
  S.dayPlan = {
    date: getTodayKey(),
    goalId: goalId || null,
    subgoalIds: S.dayPlan?.subgoalIds || [],
    taskIds: S.dayPlan?.taskIds || []
  };
  // Привязываем задачи к дате
  S.dayPlan.taskIds.forEach(tid => {
    const t = S.tasks.find(x=>x.id===tid);
    if(t) t.date = getTodayKey();
  });
  save(); closeModal(); renderFocus();
};

function renderTracker(){
  const container = document.getElementById('focusTrackerContent');
  if(!container) return;
  const today = getTodayKey();
  container.innerHTML = `
    <div class="rhythm-today">
      <div class="rhythm-habit-list">
        ${S.habits.length ? S.habits.map(h => {
          const done = h.completedDates.includes(today);
          return `<div class="rhythm-habit ${done?'done':''}" onclick="toggleHabit('${h.id}')">
            <div class="rh-check">${done?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>':''}</div>
            <div class="rh-body"><div class="rh-text">${h.text}</div></div>
          </div>`;
        }).join('') : '<div class="card empty"><p>Нет привычек</p><button class="btn sm" onclick="openAddHabitModal()">+ Добавить</button></div>'}
      </div>
    </div>
    <button class="btn" onclick="openAddHabitModal()">+ Добавить привычку</button>
  `;
}

window.toggleHabit = (id) => {
  const h = S.habits.find(x=>x.id===id);
  if(!h) return;
  const today = getTodayKey();
  if(h.completedDates.includes(today)){
    h.completedDates = h.completedDates.filter(d=>d!==today);
  } else {
    h.completedDates.push(today);
    h.streak = (h.streak||0)+1;
  }
  save(); renderFocus();
};

window.openAddHabitModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новая привычка</h3>
    <div class="modal-field"><input id="newHabitText" placeholder="Название"></div>
    <button class="btn" onclick="addHabit()">Добавить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.addHabit = () => {
  const text = document.getElementById('newHabitText').value.trim();
  if(!text) return;
  S.habits.push({id:'h'+Date.now(), text, streak:0, completedDates:[]});
  save(); closeModal(); renderFocus();
};

function renderCalendar(){
  const container = document.getElementById('focusCalendarContent');
  if(!container) return;
  // Упрощенный календарь (как в v5.2, но с едиными задачами)
  container.innerHTML = `<div class="card empty"><p>Календарь в разработке</p></div>`;
}

// ===== ПЛАН =====
function renderPlan(){
  if(curSub.plan === 'tree') renderTree();
  else if(curSub.plan === 'tools') renderTools();
}

function renderTree(){
  const container = document.getElementById('planTreeContent');
  if(!container) return;
  if(!S.goals.length){
    container.innerHTML = `<div class="card empty"><h3>Нет целей</h3><p>Добавь первую цель</p><button class="btn sm" onclick="openAddGoalModal()">+ Добавить</button></div>`;
    return;
  }
  container.innerHTML = `
    <div class="goal-tree">
      ${S.goals.map(g => {
        const tasks = S.tasks.filter(t=>t.goalId===g.id);
        return `<div class="goal-node root">
          <div class="goal-node-head">
            <div class="goal-node-icon root">${iconSvg('target',20)}</div>
            <div class="goal-node-title">${g.text}</div>
            <div class="goal-node-priority ${g.priority}">${g.progress||0}%</div>
          </div>
          <div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${g.progress||0}%"></div></div>
          ${tasks.length ? `<div class="goal-node-children">
            ${tasks.map(t => `<div class="goal-task ${t.done?'done':''}">
              <div class="goal-task-check ${t.done?'done':''}" onclick="toggleTask('${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div>
              <div class="goal-task-text">${t.text}</div>
            </div>`).join('')}
          </div>` : ''}
        </div>`;
      }).join('')}
    </div>
    <button class="btn" onclick="openAddGoalModal()">+ Добавить цель</button>
  `;
}

window.toggleTask = (id) => {
  const t = S.tasks.find(x=>x.id===id);
  if(t){ t.done = !t.done; save(); renderPlan(); }
};

window.openAddGoalModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новая цель</h3>
    <div class="modal-field"><input id="newGoalText" placeholder="Текст цели"></div>
    <div class="modal-field"><input id="newGoalDeadline" type="date" placeholder="Дедлайн"></div>
    <button class="btn" onclick="addGoal()">Создать</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.addGoal = () => {
  const text = document.getElementById('newGoalText').value.trim();
  if(!text) return;
  S.goals.push({id:'g'+Date.now(), text, deadline:document.getElementById('newGoalDeadline').value, progress:0, subgoals:[], toolData:{}});
  save(); closeModal(); renderPlan();
};

function renderTools(){
  const container = document.getElementById('planToolsContent');
  if(!container) return;
  container.innerHTML = `
    <div class="tips-hero"><div class="th-icon">${iconSvg('checkSquare',26)}</div><div><h3>Инструменты</h3><p>Мастера формулировки целей</p></div></div>
    <div class="test-card" onclick="openSmartModal()"><div class="test-ic">${iconSvg('checkSquare',24)}</div><div class="test-meta"><div class="test-title">SMART</div><div class="test-desc">Конкретная, измеримая цель</div></div></div>
    <div class="test-card" onclick="openHardModal()"><div class="test-ic">${iconSvg('zap',24)}</div><div class="test-meta"><div class="test-title">HARD</div><div class="test-desc">Цель, которая зажигает</div></div></div>
    <div class="test-card" onclick="openDecomposeModal()"><div class="test-ic">${iconSvg('layers',24)}</div><div class="test-meta"><div class="test-title">Декомпозиция</div><div class="test-desc">Разбить на подцели и задачи</div></div></div>
  `;
}

window.openSmartModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>SMART-цель</h3>
    <div class="modal-field"><label>Источник</label><select id="smart-source"><option value="">— Новая цель —</option>${S.goals.map(g=>`<option value="${g.id}">${g.text}</option>`).join('')}</select></div>
    <div class="modal-field"><label>Specific (Конкретная)</label><input id="smart-s" placeholder="Что именно?"></div>
    <div class="modal-field"><label>Measurable (Измеримая)</label><input id="smart-m" placeholder="Как измерить?"></div>
    <div class="modal-field"><label>Time-bound (Срок)</label><input id="smart-t" type="date"></div>
    <button class="btn" onclick="saveSmart()">Сохранить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveSmart = () => {
  const sourceId = document.getElementById('smart-source').value;
  const s = document.getElementById('smart-s').value;
  const m_val = document.getElementById('smart-m').value;
  const t = document.getElementById('smart-t').value;
  if(sourceId){
    const g = S.goals.find(x=>x.id===sourceId);
    if(g){ g.text = s || g.text; g.criterion = m_val; g.deadline = t; g.toolData = {...g.toolData, smart:{S:s,M:m_val,T:t}}; }
  } else {
    S.goals.push({id:'g'+Date.now(), text:s, criterion:m_val, deadline:t, progress:0, subgoals:[], toolData:{smart:{S:s,M:m_val,T:t}}});
  }
  save(); closeModal(); renderPlan();
};

window.openHardModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>HARD-цель</h3>
    <div class="modal-field"><label>Источник</label><select id="hard-source"><option value="">— Новая цель —</option>${S.goals.map(g=>`<option value="${g.id}">${g.text}</option>`).join('')}</select></div>
    <div class="modal-field"><label>Heartfelt (Желанная)</label><textarea id="hard-h" placeholder="Почему это важно?"></textarea></div>
    <div class="modal-field"><label>Required (Необходимая)</label><textarea id="hard-r" placeholder="Почему должны достичь?"></textarea></div>
    <button class="btn" onclick="saveHard()">Сохранить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveHard = () => {
  const sourceId = document.getElementById('hard-source').value;
  const h = document.getElementById('hard-h').value;
  const r = document.getElementById('hard-r').value;
  if(sourceId){
    const g = S.goals.find(x=>x.id===sourceId);
    if(g) g.toolData = {...g.toolData, hard:{H:h,R:r}};
  } else {
    S.goals.push({id:'g'+Date.now(), text:h, progress:0, subgoals:[], toolData:{hard:{H:h,R:r}}});
  }
  save(); closeModal(); renderPlan();
};

window.openDecomposeModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Декомпозиция</h3>
    <div class="modal-field"><label>Большая цель</label><input id="dec-goal" placeholder="Например: Выучить английский"></div>
    <div class="modal-field"><label>Подцель 1</label><input id="dec-sg1" placeholder="Промежуточный результат"></div>
    <div class="modal-field"><label>Подцель 2</label><input id="dec-sg2" placeholder="Промежуточный результат"></div>
    <button class="btn" onclick="saveDecompose()">Создать цель с подцелями</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveDecompose = () => {
  const text = document.getElementById('dec-goal').value.trim();
  if(!text) return;
  const sg1 = document.getElementById('dec-sg1').value.trim();
  const sg2 = document.getElementById('dec-sg2').value.trim();
  const subgoals = [];
  if(sg1) subgoals.push({id:'sg'+Date.now(), text:sg1, progress:0, tasks:[]});
  if(sg2) subgoals.push({id:'sg'+Date.now()+1, text:sg2, progress:0, tasks:[]});
  S.goals.push({id:'g'+Date.now(), text, progress:0, subgoals, toolData:{}});
  save(); closeModal(); renderPlan();
};

// ===== РЕФЛЕКСИЯ =====
function renderReflection(){
  if(curSub.reflection === 'tests') renderTests();
  else if(curSub.reflection === 'analysis') renderAnalysis();
  else if(curSub.reflection === 'diary') renderDiary();
}

function renderTests(){
  const container = document.getElementById('reflectionTestsContent');
  if(!container) return;
  container.innerHTML = `
    <div class="tips-hero"><div class="th-icon">${iconSvg('checkSquare',26)}</div><div><h3>Тесты</h3><p>Честный взгляд на состояние</p></div></div>
    <div class="test-card" onclick="startTest('burnout')"><div class="test-ic">${iconSvg('alertCircle',24)}</div><div class="test-meta"><div class="test-title">Тест на выгорание</div><div class="test-desc">10 вопросов</div></div></div>
  `;
}

function renderAnalysis(){
  const container = document.getElementById('reflectionAnalysisContent');
  if(!container) return;
  container.innerHTML = `
    <div class="tips-hero"><div class="th-icon">${iconSvg('edit',26)}</div><div><h3>Анализ</h3><p>Разбор проблем и решений</p></div></div>
    <div class="test-card" onclick="openDescartesModal()"><div class="test-ic">${iconSvg('grid',24)}</div><div class="test-meta"><div class="test-title">Квадрат Декарта</div><div class="test-desc">4 вопроса для решения</div></div></div>
    <div class="test-card" onclick="openWhy5Modal()"><div class="test-ic">${iconSvg('search',24)}</div><div class="test-meta"><div class="test-title">5 Почему</div><div class="test-desc">Найти корень проблемы</div></div></div>
  `;
}

window.openDescartesModal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Квадрат Декарта</h3>
    <div class="modal-field"><label>Тема решения</label><input id="dec-topic" placeholder="Что решаешь?"></div>
    <div class="descartes-grid">
      <div class="descartes-block" style="background:#eef5ee;border-color:#8a9a7b"><div class="descartes-block-label" style="color:#5a6b4f">Плюсы</div><textarea id="dec-q1" class="descartes-block-textarea"></textarea></div>
      <div class="descartes-block" style="background:#fbeee9;border-color:#c47a5a"><div class="descartes-block-label" style="color:#8a4a3a">Минусы</div><textarea id="dec-q2" class="descartes-block-textarea"></textarea></div>
    </div>
    <button class="btn" onclick="saveDescartes()" style="margin-top:14px">Сохранить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveDescartes = () => {
  const topic = document.getElementById('dec-topic').value;
  if(!topic) return;
  S.toolsResults = S.toolsResults || {};
  S.toolsResults.descartes = {topic, Q1:document.getElementById('dec-q1').value, Q2:document.getElementById('dec-q2').value, date:Date.now()};
  save(); closeModal();
};

window.openWhy5Modal = () => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>5 Почему</h3>
    <div class="modal-field"><label>Проблема</label><textarea id="why5-problem" placeholder="Что случилось?"></textarea></div>
    <div class="modal-field"><label>Почему? (1)</label><input id="why5-1"></div>
    <div class="modal-field"><label>Почему? (2)</label><input id="why5-2"></div>
    <div class="modal-field"><label>Почему? (3) — корень</label><input id="why5-3"></div>
    <button class="btn" onclick="saveWhy5()" style="margin-top:14px">Сохранить</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveWhy5 = () => {
  const problem = document.getElementById('why5-problem').value;
  if(!problem) return;
  S.toolsResults = S.toolsResults || {};
  S.toolsResults.why5 = {problem, w1:document.getElementById('why5-1').value, w2:document.getElementById('why5-2').value, w3:document.getElementById('why5-3').value, date:Date.now()};
  save(); closeModal();
};

function renderDiary(){
  const container = document.getElementById('reflectionDiaryContent');
  if(!container) return;
  
  const last7Days = Array.from({length:7}, (_,i) => getDayKey(-i)).reverse();
  const diaryLast7 = S.diary.filter(e => last7Days.includes(dateKey(new Date(e.date))));
  const moods = diaryLast7.map(e=>e.mood).filter(Boolean);
  const avgMood = moods.length ? (moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1) : '—';
  const analyzed = S.diary.filter(e=>e.problemAnalysis).length;
  const freqWord = getFrequentWord();
  
  const moodByDay = last7Days.map(dk => {
    const entry = S.diary.find(e => dateKey(new Date(e.date)) === dk);
    return entry?.mood || 0;
  });
  const sparklineHtml = moodByDay.map(m => `<div class="bar" style="height:${(m/10)*100}%;background:${getMoodColor(m)}"></div>`).join('');

  container.innerHTML = `
    <div class="diary-stats">
      <h4>${iconSvg('barChart',20)} Статистика</h4>
      <div class="diary-stats-grid">
        <div class="diary-stat"><div class="num">${diaryLast7.length}/7</div><div class="lbl">Ритм</div></div>
        <div class="diary-stat"><div class="num">${avgMood}</div><div class="lbl">Настроение</div><div class="sparkline">${sparklineHtml}</div></div>
        <div class="diary-stat"><div class="num">${analyzed}</div><div class="lbl">Разобрано</div></div>
        <div class="diary-stat"><div class="mc-word" style="font-size:16px">${freqWord.word}</div><div class="lbl">Частое слово</div></div>
      </div>
      <button class="diary-summary-btn" onclick="openSummaryScreen()">${iconSvg('barChart',18)} Подвести итог</button>
    </div>
    <div class="diary-form">
      <h4>${iconSvg('edit',20)} Новая запись</h4>
      <div class="diary-field"><label>Инсайты</label><textarea id="d-insights" placeholder="Что поняла?"></textarea></div>
      <div class="diary-field"><label>Проблемы</label><textarea id="d-problems" placeholder="Что беспокоит?"></textarea></div>
      <div class="diary-field"><label>Благодарности</label><textarea id="d-gratitude" placeholder="За что благодарна?"></textarea></div>
      <div class="diary-field"><label>Награды</label><textarea id="d-rewards" placeholder="Чем порадовала себя?"></textarea></div>
      <div class="diary-field"><label>Настроение</label>
        <div class="diary-mood" id="d-mood">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="${getMoodClass(n)}" data-mood="${n}" onclick="selectMood(${n})">${n}</button>`).join('')}</div>
      </div>
      <button class="btn" onclick="saveDiaryEntry()">Сохранить</button>
    </div>
    <div class="sec"><div class="sec-head"><h2>История</h2></div><div id="diary-list">
      ${S.diary.length ? S.diary.slice().reverse().map(e => `<div class="diary-entry"><div class="diary-entry-header"><div class="diary-entry-date">${new Date(e.date).toLocaleDateString('ru-RU')}</div>${e.mood?`<div class="diary-entry-mood ${getMoodClass(e.mood)}">${e.mood}</div>`:''}</div>${e.insights?`<div class="diary-entry-body"><strong>Инсайт:</strong> ${e.insights}</div>`:''}${e.problems?`<div class="diary-entry-problems"><div class="diary-entry-block-title">Проблема</div><div class="diary-entry-block-text">${e.problems}</div></div>`:''}</div>`).join('') : '<div class="card empty"><p>Пока пусто</p></div>'}
    </div></div>
  `;
}

window.selectMood = (n) => {
  document.querySelectorAll('#d-mood button').forEach(b=>b.classList.remove('on'));
  document.querySelector(`#d-mood button[data-mood="${n}"]`).classList.add('on');
};

window.saveDiaryEntry = () => {
  const insights = document.getElementById('d-insights').value.trim();
  const problems = document.getElementById('d-problems').value.trim();
  const gratitude = document.getElementById('d-gratitude').value.trim();
  const rewards = document.getElementById('d-rewards').value.trim();
  const moodBtn = document.querySelector('#d-mood button.on');
  const mood = moodBtn ? parseInt(moodBtn.dataset.mood) : null;
  if(!insights && !problems && !gratitude && !rewards){ alert('Заполни хотя бы одно поле'); return; }
  S.diary.push({id:'d'+Date.now(), date:Date.now(), insights, problems, gratitude, rewards, mood, problemAnalysis:null});
  save(); renderReflection();
};

window.openSummaryScreen = () => {
  const period = diarySummaryPeriod;
  const cutoff = period === 'week' ? 7*864e5 : period === 'month' ? 30*864e5 : 90*864e5;
  const entries = S.diary.filter(e => (Date.now() - e.date) < cutoff);
  const moods = entries.map(e=>e.mood).filter(Boolean);
  const avg = moods.length ? (moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1) : '—';
  const freq = getFrequentWord();
  
  const m = document.getElementById('modalContent'); // Используем модалку как экран, или guideOverlay
  // Для простоты используем modalOverlay с большим контентом
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Итог за ${period === 'week' ? 'неделю' : period === 'month' ? 'месяц' : 'квартал'}</h3>
    <div class="summary-period-switch" style="margin-top:14px">
      <button class="${period==='week'?'on':''}" onclick="diarySummaryPeriod='week';openSummaryScreen()">Неделя</button>
      <button class="${period==='month'?'on':''}" onclick="diarySummaryPeriod='month';openSummaryScreen()">Месяц</button>
      <button class="${period==='quarter'?'on':''}" onclick="diarySummaryPeriod='quarter';openSummaryScreen()">Квартал</button>
    </div>
    <div class="summary-chart"><h4>Настроение</h4><div class="chart-area" style="height:100px;display:flex;align-items:flex-end;gap:4px">${entries.slice(-14).map(e=>`<div class="bar" style="flex:1;height:${(e.mood||0)*10}%;background:${getMoodColor(e.mood)}"></div>`).join('')}</div><div style="text-align:center;margin-top:8px;font-size:24px;font-weight:700;color:var(--accent-soft)">${avg}</div></div>
    <div class="summary-word"><h4>Частое слово</h4><div class="word">${freq.word}</div><div class="freq">${freq.count} раз</div></div>
    <div class="summary-section"><h4>Инсайты</h4><ul>${entries.filter(e=>e.insights).map(e=>`<li>${e.insights}</li>`).join('') || '<li>Нет инсайтов</li>'}</ul></div>
    <div class="summary-section"><h4>Благодарности</h4><ul>${entries.filter(e=>e.gratitude).map(e=>`<li>${e.gratitude}</li>`).join('') || '<li>Нет записей</li>'}</ul></div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

// ===== ПРОГРАММЫ И БАЗА (упрощенно) =====
function renderPrograms(){
  if(curSub.programs === 'quests') document.getElementById('progQuests').innerHTML = '<div class="card empty"><p>Квесты</p></div>';
  if(curSub.programs === 'modules') document.getElementById('progModules').innerHTML = '<div class="card empty"><p>Модули</p></div>';
  if(curSub.programs === 'practices') document.getElementById('progPractices').innerHTML = '<div class="card empty"><p>Практики (Маслоу)</p></div>';
}
function renderBase(){
  if(curSub.base === 'guides') document.getElementById('baseGuides').innerHTML = '<div class="card empty"><p>Гайды</p></div>';
  if(curSub.base === 'tips') document.getElementById('baseTips').innerHTML = '<div class="card empty"><p>Советы</p></div>';
  if(curSub.base === 'products') document.getElementById('baseProducts').innerHTML = '<div class="card empty"><p>Продукты</p></div>';
}

// ===== ПРОФИЛЬ =====
function renderMe(){
  document.getElementById('inName').value = S.name || '';
  document.getElementById('profileAvatar').textContent = (S.name||'Я').charAt(0).toUpperCase();
  document.getElementById('profileEmail').textContent = userEmail || '—';
  document.getElementById('planInfo').innerHTML = `<span class="profile-plan-badge ${userPlan}">${userPlan.toUpperCase()}</span>`;
}
document.getElementById('saveMe').onclick = () => { S.name = document.getElementById('inName').value.trim() || 'Моя карта'; save(); renderMe(); };

// ===== ЦИТАТЫ =====
function checkDailyQuote(){
  const today = getTodayKey();
  if(S.lastQuoteDate !== today){
    showQuoteModal();
    S.lastQuoteDate = today;
    S.lastQuoteIndex = (S.lastQuoteIndex + 1) % QUOTES.length;
    save();
  }
}
function showQuoteModal(){
  const q = QUOTES[S.lastQuoteIndex % QUOTES.length];
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <div class="quote-modal">
      <div class="quote-icon">❝</div>
      <div class="quote-text">${q.text}</div>
      ${q.author ? `<div class="quote-author">— ${q.author}</div>` : ''}
      <div class="quote-actions">
        <button class="btn ghost" onclick="nextQuote()">Другая</button>
        <button class="btn" onclick="closeModal()">Понятно</button>
      </div>
    </div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}
window.nextQuote = () => {
  S.lastQuoteIndex = (S.lastQuoteIndex + 1) % QUOTES.length;
  save(); showQuoteModal();
};

// Лампочка в шапке
document.querySelector('.hbtn[onclick="showMentor()"]')?.setAttribute('onclick', 'showQuoteModal()');
window.showMentor = showQuoteModal;

// ===== FIREBASE =====
function startFirebaseListener(){
  if(!window.firebaseOnAuth) return;
  window.firebaseOnAuth(window.firebaseAuth, (user) => {
    if(user){
      userId = user.uid; userEmail = user.email;
      window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb, 'users', userId)).then(snap => {
        if(snap.exists()){ S = snap.data().data || fresh(); userPlan = snap.data().plan || 'free'; }
        else { userPlan = 'free'; }
        showApp();
      }).catch(() => { userPlan = 'free'; showApp(); });
    } else { userId = null; userPlan = 'free'; hideApp(); }
  });
}
if(window.firebaseReady) startFirebaseListener(); else window.onFirebaseReady = startFirebaseListener;

rollDay();
