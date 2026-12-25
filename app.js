// app.js v5.2

// ===== ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ =====
var KEY = 'space_v52';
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
var diaryHandlersAttached = false;
var productFilter = 'all';
var diarySummaryPeriod = 'week';
var calendarFilter = 'all';
var currentMaslowStep = 0;

var ADMIN_UID = 'Ky8RVPWU6RcnvMN8awqFuWxskvr1';
function isAdmin() { return userId === ADMIN_UID; }

var PLAN_ACCESS = {
  free:    ['wheel','wmap','tracker','actions','habits','goals','wishes','diag','day','diary','base'],
  pro:     ['wheel','wmap','tracker','actions','habits','goals','wishes','diag','base','mentor','practices_why5','tools_hard','tools_eisenhower','tools_decompose'],
  premium: ['wheel','wmap','tracker','actions','habits','goals','wishes','diag','base','mentor','modules','program','diary','practices_maslow','practices_why5','tools_hard','tools_eisenhower','tools_decompose']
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
function canViewPremium(item) {
  if(isAdmin()) return true;
  if(item.isFree) return true;
  return userPlan === 'premium';
}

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

// ===== АВТО-СБРОС УРОВНЯ =====
async function checkPlanExpiry() {
  if (!userPlan || userPlan === 'free') return;
  if (!userId) return;
  const expiresAt = S.planExpiresAt;
  if (!expiresAt) return;
  const exp = new Date(expiresAt).getTime();
  if (isNaN(exp) || exp > Date.now()) return;
  const oldPlan = userPlan;
  const now = new Date().toISOString();
  userPlan = 'free';
  S.planExpiresAt = null;
  if (window.firebaseDb && window.firebaseDoc) {
    try {
      const ref = window.firebaseDoc(window.firebaseDb, 'users', userId);
      const snap = await window.firebaseGetDoc(ref);
      if (snap.exists()) {
        const d = snap.data() || {};
        const history = d.planHistory || [];
        history.push({
          from: oldPlan, to: 'free', date: now,
          changedBy: 'system',
          note: 'Автоматический сброс: срок действия уровня истёк',
          expiresAt: null
        });
        await window.firebaseSetDoc(ref, {
          plan: 'free', planExpiresAt: null, planHistory: history, updatedAt: Date.now()
        }, { merge: true });
      }
    } catch(err) { console.error('Auto-reset error:', err); }
  }
  save(); updateTabLocks(); show(); showPlanExpiredToast(oldPlan);
}

function showPlanExpiredToast(oldPlan) {
  const t = document.createElement('div');
  t.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 12px);left:50%;transform:translateX(-50%);background:var(--accent-deep);color:#fff;padding:14px 20px;border-radius:14px;font-size:13px;font-weight:500;z-index:9999;box-shadow:0 8px 24px rgba(45,74,62,.3);max-width:90%;text-align:center;line-height:1.4;font-family:Inter,sans-serif';
  t.innerHTML = `Срок уровня <b>${oldPlan.toUpperCase()}</b> истёк.<br>Аккаунт переведён на <b>Free</b>.`;
  document.body.appendChild(t);
  setTimeout(() => { t.style.transition='opacity .4s'; t.style.opacity='0'; }, 5000);
  setTimeout(() => t.remove(), 5600);
}

// ===== PAYWALL =====
function showPaywallModal(feature) {
  const titles = { diag:'Диагностика', base:'База знаний', program:'Программы', modules:'Модули', diary:'Дневник рефлексии' };
  const descriptions = {
    diag: 'Полная диагностика: тесты, инструменты и совет наставника.',
    base: 'Гайды по 12 сферам жизни и персональные советы наставника.',
    program: 'Квесты и дневник рефлексии от наставника.',
    modules: 'Модули программы наставника с материалами и практиками.',
    diary: 'Дневник, итоги и награды — личный раздел для глубокой рефлексии.'
  };
  const phrase = 'Хочу Карту жизни. Уровень ' + (feature === 'modules' || feature === 'diary' ? 'Premium' : 'такой-то');
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div style="text-align:center;margin-bottom:16px">
      <div style="width:56px;height:56px;border-radius:50%;background:var(--accent-soft);color:#fff;display:grid;place-items:center;margin:0 auto 14px">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h3>${titles[feature] || 'Платный раздел'}</h3>
      <p class="hint" style="margin-bottom:16px">${descriptions[feature] || 'Этот материал доступен в платном уровне.'}</p>
    </div>
    <div style="background:var(--bg);border-radius:12px;padding:14px;margin-bottom:14px">
      <p style="font-size:13px;color:var(--ink);line-height:1.6;margin:0">
        Чтобы получить доступ, напиши:<br>
        Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft);font-weight:500">@romanistkasecret_bot</a><br>
        Почта: <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft);font-weight:500">romanistka.secret@yandex.ru</a>
      </p>
      <p class="hint" style="margin:8px 0 0">С фразой: «${phrase}»</p>
    </div>
    <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Уровни доступа</button>
    <button class="btn ghost" onclick="closeModal()">Понятно</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}
function showUpgradeModal() {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Переход на платный уровень</h3>
    <p class="hint" style="margin-bottom:14px">Чтобы активировать доступ, напиши:</p>
    <p style="font-size:14px;line-height:1.7;color:var(--ink);margin-bottom:14px">
      Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft);font-weight:500">@romanistkasecret_bot</a><br>
      Почта: <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft);font-weight:500">romanistka.secret@yandex.ru</a>
    </p>
    <p class="hint" style="margin-bottom:14px">С фразой: «Хочу Карту жизни. Уровень такой-то» (Free / PRO / Premium)</p>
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
    <p class="hint" style="text-align:center;margin-bottom:14px">Выбери уровень</p>
    <div class="tariff-cards">
      <div class="tariff-card">
        <h4>Free</h4>
        <div class="tariff-desc">Всё для старта</div>
        <ul>
          <li>Колесо баланса и карта желаний</li>
          <li>Трекер привычек</li>
          <li>Действия, цели, желания</li>
          <li>12 бесплатных гайдов и советов</li>
          <li>Вводный квест, вводный модуль и тест на выгорание</li>
          <li class="no">Полная база знаний</li>
          <li class="no">Модули и дневник</li>
        </ul>
      </div>
      <div class="tariff-card featured">
        <h4>PRO</h4>
        <div class="tariff-desc">Осознанная работа с собой</div>
        <ul>
          <li>Всё из Free</li>
          <li>Все гайды и советы</li>
          <li>Диагностика и тесты</li>
          <li>Инструменты (SMART, HARD…)</li>
          <li>Совет наставника</li>
          <li class="no">Модули и дневник (Premium)</li>
        </ul>
      </div>
      <div class="tariff-card premium-card">
        <h4>Premium</h4>
        <div class="tariff-desc">Полное сопровождение</div>
        <ul>
          <li>Всё из PRO</li>
          <li>Все квесты</li>
          <li>Модули программы (15 тем + Библиотека)</li>
          <li>Дневник рефлексии, итоги и награды</li>
          <li>Практики и обратная связь</li>
        </ul>
      </div>
    </div>
    <div class="tariff-contact">
      Для подключения напиши:<br>
      Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br>
      Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a><br>
      С фразой: «Хочу Карту жизни. Уровень такой-то»
    </div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}

// ===== ДАННЫЕ =====
var S = fresh(), curTab = 'state', curSub = {state:'wheel',day:'today',plan:'actions',diag:'tests',programs:'quests',base:'guides'};

function fresh(){
  const sec={};SECTORS.forEach(s=>sec[s.id]={sign:'empty',score:0,dominantFuel:null});
  return {name:'Моя карта',motto:'',sectors:sec,
    actions:[
      {id:'a1',text:'Бегать 3 раза в неделю',sect:'health',pleasant:true,active:true,social:false},
      {id:'a2',text:'Смотреть кино по пятницам',sect:'pleasure',pleasant:true,active:false,social:false},
      {id:'a3',text:'Сдавать отчёты',sect:'work',pleasant:false,active:false,social:false},
      {id:'a4',text:'Встречи с друзьями',sect:'friends',pleasant:true,active:false,social:true},
      {id:'a5',text:'Йога по утрам',sect:'health',pleasant:true,active:true,social:false},
      {id:'a6',text:'Писать код',sect:'work',pleasant:true,active:true,social:false},
      {id:'a7',text:'Ссоры с начальником',sect:'work',pleasant:false,active:true,social:true},
      {id:'a8',text:'Чтение перед сном',sect:'pleasure',pleasant:true,active:false,social:false},
    ],
    habits:[
      {id:'h1',text:'Зарядка 5 мин',sect:'health',streak:12,lastDone:new Date().toDateString(),completedDates:[],bestStreak:12},
      {id:'h2',text:'Учить 5 слов',sect:'learn',streak:7,lastDone:new Date().toDateString(),completedDates:[],bestStreak:7},
      {id:'h3',text:'Выпить горячую воду утром',sect:'health',streak:5,lastDone:new Date().toDateString(),completedDates:[],bestStreak:5}
    ],
    goals:[{id:'g1',text:'Английский до B1',sect:'learn',deadline:'2026-09-01',criterion:'Сдать тест на B1',progress:33,priority:'medium',subgoals:[],tasks:[],createdAt:Date.now(),completedAt:null}],
    wishes:[
      {id:'w1',text:'Хочу на море',sect:'pleasure',status:'active',createdAt:Date.now()-864e5*30,note:'',maslowLevel:null},
      {id:'w2',text:'Хочу новую работу',sect:'work',status:'active',createdAt:Date.now()-864e5*10,note:'',maslowLevel:null},
      {id:'w3',text:'Хочу выучить итальянский',sect:'learn',status:'fulfilled',createdAt:Date.now()-864e5*120,note:'Записалась на курсы!',maslowLevel:'knowledge'}
    ],
    diary:[],
    dayTasks:{},
    history:{},questProgress:{},guideProgress:{},testResults:{},toolsResults:{},
    today:new Date().toDateString(),onbDone:{}};
}

function migrateHabits(){
  if(!S.habits) S.habits = [];
  S.habits.forEach(h => {
    if(!h.completedDates) h.completedDates = [];
    if(!h.bestStreak) h.bestStreak = h.streak || 0;
    if(!h.frozen) h.frozen = false;
    if(!h.frozenUntil) h.frozenUntil = null;
    if(h.lastDone && !h.completedDates.includes(h.lastDone)){ h.completedDates.push(h.lastDone); }
  });
}
function migrateWishes(){
  if(!S.wishes) S.wishes = [];
  S.wishes.forEach(w => {
    if(!w.status) w.status = 'active';
    if(!w.createdAt) w.createdAt = Date.now();
    if(!w.note) w.note = '';
    if(!w.maslowLevel) w.maslowLevel = null;
  });
}
function migrateGoals(){
  if(!S.goals) S.goals = [];
  S.goals.forEach(g => {
    if(!g.priority) g.priority = 'medium';
    if(!g.subgoals) g.subgoals = [];
    if(!g.tasks) g.tasks = [];
    if(!g.createdAt) g.createdAt = Date.now();
    if(!g.sourceTool) g.sourceTool = 'manual';
    if(!g.toolData) g.toolData = {};
    g.subgoals.forEach(sg => { if(!sg.tasks) sg.tasks = []; });
  });
}
function migrateDiaryV5(){
  if(!S.diary) S.diary = [];
  if(S._diaryMigrated) return;
  let migrated = 0;
  S.diary.forEach(e => {
    if(e.text && !e.insights && !e.problems && !e.gratitude && !e.rewards){
      e.insights = e.text;
      delete e.text;
    }
    if(e.reward && !e.rewards){
      e.rewards = e.reward;
      delete e.reward;
    }
    if(!e.problems) e.problems = '';
    if(!e.gratitude) e.gratitude = '';
    if(!e.mood) e.mood = null;
    if(!e.problemAnalysis) e.problemAnalysis = null;
    if(!e.createdAt) e.createdAt = e.date || Date.now();
    if(!e.id) e.id = 'd' + (e.date || Date.now());
    migrated++;
  });
  delete S.summaries;
  delete S.rewards;
  S._diaryMigrated = true;
  if(migrated > 0) console.log('Migrated ' + migrated + ' diary entries to v5.1 format');
}

function save(){
  localStorage.setItem(KEY,JSON.stringify(S));
  if(userId && window.firebaseDb){
    clearTimeout(saveDebounce);
    saveDebounce = setTimeout(() => {
      S.updatedAt = Date.now();
      const payload = { data: S, updatedAt: S.updatedAt, email: userEmail, plan: userPlan };
      if (S._createdAt) payload.createdAt = S._createdAt;
      if (S._lastSignInAt) payload.lastSignInAt = S._lastSignInAt;
      window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb, 'users', userId), payload, { merge: true })
        .then(()=>{})
        .catch((err)=>console.error('Firebase save error:', err));
    }, 1000);
  }
}

function showApp(){
  document.getElementById('authOverlay').classList.remove('on');
  document.getElementById('mainWrap').style.display = 'block';
  document.getElementById('mainTabs').style.display = 'flex';
  appReady = true;
  migrateWishes();
  migrateHabits();
  migrateGoals();
  migrateDiaryV5();
  if(!S.questProgress) S.questProgress = {};
  if(!S.guideProgress) S.guideProgress = {};
  if(!S.testResults) S.testResults = {};
  if(!S.toolsResults) S.toolsResults = {};
  if(!S.dayTasks) S.dayTasks = {};
  if(!S._treeOpen) S._treeOpen = {};
  updateTabLocks();
  show();
}
function hideApp(){
  document.getElementById('authOverlay').classList.add('on');
  document.getElementById('mainWrap').style.display = 'none';
  document.getElementById('mainTabs').style.display = 'none';
  appReady = false;
}
function updateTabLocks() {
  const diagTab = document.getElementById('tabDiag');
  if(diagTab) diagTab.classList.toggle('locked', !hasAccess('diag'));
}

function rollDay(){
  if(S.today!==todayStr()){
    const yesterday = new Date(Date.now()-864e5).toDateString();
    S.habits.forEach(h => {
      if(h.frozen && h.frozenUntil && h.frozenUntil < todayStr()){ h.streak = 0; h.frozen = false; h.frozenUntil = null; }
      else if(!h.completedDates.includes(yesterday) && h.streak > 0){
        if(!h.frozen){ h.frozen = true; h.frozenUntil = todayStr(); }
        else { h.streak = 0; h.frozen = false; h.frozenUntil = null; }
      }
    });
    const done=S.habits.filter(x=>x.completedDates.includes(yesterday)).length;
    const total=S.habits.length||1;
    S.history[S.today]={done,total};
    S.today=todayStr();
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
function getVerdict(score){
  if(score<=-5)return{label:'Энергетический дефицит',cls:'verdict-drain'};
  if(score<0)return{label:'Отрицательный баланс',cls:'verdict-negative'};
  if(score===0)return{label:'Нейтральный баланс',cls:'verdict-neutral'};
  if(score<=5)return{label:'Положительный баланс',cls:'verdict-positive'};
  return{label:'Высокий баланс энергии',cls:'verdict-high'};
}

var TITLES={state:'Состояние',day:'День',plan:'План',diag:'Диагностика',programs:'Программы',base:'База знаний',me:'Профиль'};

function go(t){
  if(t === 'diag' && !hasAccess('diag')) { showPaywallModal('diag'); return; }
  curTab=t;show();
}

function show(){
  if(!appReady) return;
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.dataset.p===curTab));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.t===curTab));
  document.getElementById('headerTitle').textContent=TITLES[curTab]||'Состояние';
  if(curTab==='state')renderState();
  if(curTab==='day')renderDay();
  if(curTab==='plan')renderPlan();
  if(curTab==='diag')renderDiag();
  if(curTab==='programs')renderPrograms();
  if(curTab==='base')renderBase();
  if(curTab==='me')renderMe();
}

document.querySelectorAll('.seg').forEach(seg=>{
  seg.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const g=seg.dataset.group;curSub[g]=b.dataset.s;
    seg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
    const panel=document.querySelector(`.panel[data-p="${g}"]`);
    panel.querySelectorAll('.sub').forEach(s=>s.classList.toggle('on',s.dataset.s===b.dataset.s));
    if(g==='base'){ tipOpen=null; renderBase(); }
    if(g==='diag') renderDiag();
    if(g==='programs'){ if(b.dataset.s==='quests') renderQuests(); if(b.dataset.s==='modules') renderModules(); if(b.dataset.s==='practices') renderPractices(); }
    if(g==='state' && b.dataset.s==='wmap') renderWishMap();
    if(g==='day'){ if(b.dataset.s==='today') renderDayToday(); if(b.dataset.s==='diary') renderDayDiary(); if(b.dataset.s==='tree') renderDayTree(); if(b.dataset.s==='calendar') renderDayCalendar(); }
  });
});

// ===== СОСТОЯНИЕ =====
function computeFilteredScores(){
  const scores={};const fuels={};
  SECTORS.forEach(s=>{
    let actions=S.actions.filter(a=>a.sect===s.id);
    if(activeFilter==='energy'){actions=actions.filter(a=>a.pleasant);}
    else if(activeFilter==='drain'){actions=actions.filter(a=>!a.pleasant);}
    else if(activeFilter!=='all' && FUEL_COLORS[activeFilter]){actions=actions.filter(a=>determineFuel(a)===activeFilter);}
    const score=actions.reduce((sum,a)=>sum+(a.pleasant?1:-1),0);
    const fuelCount={endorphin:0,dopamine:0,oxytocin:0,cortisol:0,adrenaline:0};
    actions.forEach(a=>{fuelCount[determineFuel(a)]++;});
    const dominant=Object.entries(fuelCount).sort((a,b)=>b[1]-a[1])[0][0];
    scores[s.id]=score;fuels[s.id]=actions.length?dominant:null;
  });
  return {scores,fuels};
}
function renderState(){
  const {scores,fuels}=computeFilteredScores();
  SECTORS.forEach(s=>{S.sectors[s.id].score=scores[s.id];S.sectors[s.id].dominantFuel=fuels[s.id];});
  renderBalance();renderRadar();renderSectList();renderWishMap();renderFilters();
}
function renderFilters(){
  const filters=[
    {id:'all',label:'Всё',color:null},
    {id:'energy',label:'Источник энергии',color:'#b89860'},
    {id:'drain',label:'Энергетическая дыра',color:'#7a6b8a'},
    {id:'endorphin',label:'Эндорфин',color:'#6b7f6b'},
    {id:'dopamine',label:'Дофамин',color:'#4a9a8a'},
    {id:'oxytocin',label:'Окситоцин',color:'#7a9ab8'},
    {id:'cortisol',label:'Кортизол',color:'#c47a5a'},
    {id:'adrenaline',label:'Адреналин',color:'#8a5a5a'},
  ];
  const row=document.getElementById('filterRow');
  row.innerHTML=filters.map(f=>`<button class="chip ${activeFilter===f.id?'on':''}" data-filter="${f.id}">${f.color?`<span class="dot" style="background:${f.color}"></span>`:''}${f.label}</button>`).join('');
  row.querySelectorAll('.chip').forEach(c=>{c.onclick=()=>{activeFilter=c.dataset.filter;renderState();};});
  const legend=document.getElementById('radarLegend');
  if(activeFilter==='all'){legend.innerHTML=`<span><i style="background:var(--energy-soft)"></i>Источник энергии</span><span><i style="background:#7a6b8a"></i>Энергетическая дыра</span>`;}
  else if(activeFilter==='energy'){legend.innerHTML=`<span><i style="background:var(--energy-soft)"></i>Источник энергии</span>`;}
  else if(activeFilter==='drain'){legend.innerHTML=`<span><i style="background:#7a6b8a"></i>Энергетическая дыра</span>`;}
  else{legend.innerHTML=`<span><i style="background:${FUEL_COLORS[activeFilter]}"></i>${FUEL_LABELS[activeFilter]}</span>`;}
}
function renderBalance(){
  const totalScore = SECTORS.reduce((sum,s) => sum + S.sectors[s.id].score, 0);
  const MAX = 120;
  const pct = Math.round((totalScore / MAX) * 100);
  const sign = pct > 0 ? '+' : '';
  const scoreSign = totalScore > 0 ? '+' : '';
  const verdict = getVerdict(totalScore);
  let level = 'Средний'; let levelColor = '#a89f95';
  if(pct > 30){ level = 'Высокий'; levelColor = 'var(--energy-soft)'; }
  else if(pct < -30){ level = 'Низкий'; levelColor = '#5a4b6a'; }
  let pctColor = '#a89f95';
  if(totalScore > 0) pctColor = 'var(--energy-soft)';
  else if(totalScore < 0) pctColor = '#7a6b8a';
  const markerPos = 50 + (pct / 2);
  document.getElementById('balanceCard').innerHTML = `
    <div class="metric-label">Общий баланс энергии${activeFilter!=='all' ? ' · ' + getFilterLabel() : ''}</div>
    <div class="metric-big"><span class="sign">${sign}</span><span style="color:${pctColor}">${Math.abs(pct)}%</span></div>
    <div class="metric-sub">${scoreSign}${totalScore} из ${MAX}</div>
    <div class="metric-scale"><div class="metric-scale-marker" style="left:${markerPos}%"></div></div>
    <div class="metric-scale-labels"><span>−100%</span><span>0</span><span>+100%</span></div>
    <div class="metric-footer">
      <div class="metric-level" style="color:${levelColor}"><span class="dot" style="background:${levelColor}"></span>${level} уровень</div>
      <span class="metric-verdict ${verdict.cls}">${verdict.label}</span>
    </div>`;
}
function getFilterLabel(){
  if(activeFilter==='energy')return 'только приятные действия';
  if(activeFilter==='drain')return 'только неприятные действия';
  if(FUEL_LABELS[activeFilter])return FUEL_LABELS[activeFilter];
  return '';
}
function polar(cx,cy,r,a){const rad=(a-90)*Math.PI/180;return[cx+r*Math.cos(rad),cy+r*Math.sin(rad)];}
function wedge(cx,cy,r0,r1,a0,a1){const[x0,y0]=polar(cx,cy,r1,a0),[x1,y1]=polar(cx,cy,r1,a1),[x2,y2]=polar(cx,cy,r0,a1),[x3,y3]=polar(cx,cy,r0,a0);return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`;}
function renderRadar(){
  const cx=290,cy=290,R=170,angleStep=360/12,MAX_SCORE=10,GRID_RINGS=10;
  let out='';
  for(let i=1;i<=GRID_RINGS;i++){const r=R*(i/GRID_RINGS);out+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e4ddd3" stroke-width="0.5"/>`;}
  SECTORS.forEach((s,i)=>{const angle=i*angleStep;const[x,y]=polar(cx,cy,R,angle);out+=`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#d4cdc4" stroke-width="0.7"/>`;});
  if(activeFilter==='all'){
    let greenPath='';
    SECTORS.forEach((s,i)=>{const score=S.sectors[s.id].score;const dominantFuel=S.sectors[s.id].dominantFuel;if(score>0&&dominantFuel){const a0=i*angleStep;const a1=(i+1)*angleStep;const radius=(score/MAX_SCORE)*R;greenPath+=wedge(cx,cy,0,radius,a0,a1);}});
    if(greenPath){out+=`<path d="${greenPath}" fill="var(--energy-soft)" opacity="0.3" stroke="var(--energy-soft)" stroke-width="2.5" stroke-linejoin="round"/>`;}
    let redPath='';
    SECTORS.forEach((s,i)=>{const score=S.sectors[s.id].score;const dominantFuel=S.sectors[s.id].dominantFuel;if(score<0&&dominantFuel){const a0=i*angleStep;const a1=(i+1)*angleStep;const radius=(Math.abs(score)/MAX_SCORE)*R;redPath+=wedge(cx,cy,0,radius,a0,a1);}});
    if(redPath){out+=`<path d="${redPath}" fill="#7a6b8a" opacity="0.35" stroke="#7a6b8a" stroke-width="2.5" stroke-linejoin="round"/>`;}
  } else {
    let drawColor=null,drawOnlyPositive=false,drawOnlyNegative=false;
    if(activeFilter==='energy'){drawOnlyPositive=true;drawColor='var(--energy-soft)';}
    else if(activeFilter==='drain'){drawOnlyNegative=true;drawColor='#7a6b8a';}
    else if(FUEL_COLORS[activeFilter]){drawColor=FUEL_COLORS[activeFilter];}
    let path='';
    SECTORS.forEach((s,i)=>{const score=S.sectors[s.id].score;const dominantFuel=S.sectors[s.id].dominantFuel;if(activeFilter!=='energy'&&activeFilter!=='drain'&&FUEL_COLORS[activeFilter]){if(dominantFuel!==activeFilter)return;}if(drawOnlyPositive&&score<=0)return;if(drawOnlyNegative&&score>=0)return;if(score===0)return;const a0=i*angleStep;const a1=(i+1)*angleStep;const radius=(Math.abs(score)/MAX_SCORE)*R;path+=wedge(cx,cy,0,radius,a0,a1);});
    if(path){const opacity=activeFilter==='drain'?0.35:0.3;out+=`<path d="${path}" fill="${drawColor}" opacity="${opacity}" stroke="${drawColor}" stroke-width="2.5" stroke-linejoin="round"/>`;}
  }
  out+=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#5a6b4f" stroke-width="2"/>`;
  SECTORS.forEach((s,i)=>{const midAngle=i*angleStep+angleStep/2;const midRad=(midAngle-90)*Math.PI/180;const absCos=Math.abs(Math.cos(midRad));const iconR=R+28;const textR=absCos>0.7?R+75:R+55;const[ix,iy]=polar(cx,cy,iconR,midAngle);out+=`<g transform="translate(${ix-9},${iy-9})" style="color:#5a6b4f"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></g>`;const[tx,ty]=polar(cx,cy,textR,midAngle);const fontSize=s.n.length>8?8:10;out+=`<text x="${tx}" y="${ty+4}" text-anchor="middle" font-size="${fontSize}" fill="#4a4540" font-family="Inter" font-weight="500">${s.n}</text>`;});
  document.getElementById('radar').innerHTML=out;
}
function renderSectList(){
  const el=document.getElementById('sectList');
  el.innerHTML=SECTORS.map(s=>{const st=S.sectors[s.id];const score=st.score;const verdict=getVerdict(score);const centerPos=50;const fillWidth=(Math.abs(score)/10)*50;const fillLeft=score<0?(centerPos-fillWidth):centerPos;const fillColor=score>0?'var(--energy-soft)':score<0?'#7a6b8a':'#a89f95';const actionCount=S.actions.filter(a=>a.sect===s.id).length;return `<div class="sect-list-item" onclick="openSectorModal('${s.id}')"><div class="sect-list-head"><div class="sect-list-ic">${icon(s.ic)}</div><div class="sect-list-name">${s.n}</div><div class="sect-list-score" style="color:${fillColor}">${score>0?'+':''}${score}</div></div><div class="sect-list-bar"><div class="sect-list-bar-center"></div><div class="sect-list-bar-fill" style="left:${fillLeft}%;width:${Math.max(fillWidth,2)}%;background:${fillColor}"></div></div><div style="font-size:10px;color:var(--ink-soft);margin-top:4px">${verdict.label} · ${actionCount} действий</div></div>`;}).join('');
}
function openSectorModal(sectId){
  const s=SECTORS.find(x=>x.id===sectId);const st=S.sectors[sectId];const actions=S.actions.filter(a=>a.sect===sectId);const score=st.score;const verdict=getVerdict(score);const dominantFuel=st.dominantFuel;const fuelColor=dominantFuel?FUEL_COLORS[dominantFuel]:'#a89f95';const fuelLabel=dominantFuel?FUEL_LABELS[dominantFuel]:'—';
  let actionsHtml='';
  if(actions.length){actionsHtml=`<div style="margin-top:16px"><div style="font-size:11px;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">Действия (${actions.length})</div>${actions.map(a=>{const fuel=determineFuel(a);const actionScore=a.pleasant?'+1':'−1';return `<div style="display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)"><span class="fuel-badge fuel-${fuel}" style="margin:0">${FUEL_LABELS[fuel]}</span><span style="flex:1;font-size:13px">${a.text}</span><span style="font-size:12px;font-weight:600;color:${a.pleasant?'var(--energy-soft)':'#7a6b8a'}">${actionScore}</span></div>`;}).join('')}</div>`;}
  else{actionsHtml=`<div style="margin-top:16px;text-align:center;color:var(--ink-light);font-size:13px">Нет действий в этой сфере</div>`;}
  const scoreColor=score>0?'var(--energy-soft)':score<0?'#7a6b8a':'#a89f95';
  document.getElementById('sectorModalBody').innerHTML=`<div style="text-align:center"><div style="width:48px;height:48px;border-radius:12px;background:var(--bg);display:grid;place-items:center;margin:0 auto 12px;color:${fuelColor}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></div><h3>${s.n}</h3><div style="font-size:11px;color:var(--ink-soft)">Доминирующий гормон: ${fuelLabel}</div></div><div class="modal-score" style="color:${scoreColor}">${score>0?'+':''}${score}</div><div class="modal-verdict" style="color:${fuelColor}">${verdict.label}</div>${actionsHtml}<div class="modal-actions"><button class="btn" onclick="closeSectorModal();go('plan');document.querySelector('[data-s=actions]').click()">Добавить действие</button><button class="btn ghost" onclick="closeSectorModal()">Закрыть</button></div>`;
  document.getElementById('sectorModal').classList.add('on');
}
function closeSectorModal(){document.getElementById('sectorModal').classList.remove('on');}

// ===== КАРТА ЖЕЛАНИЙ =====
function renderWishMap(){
  migrateWishes();
  const by = {};
  SECTORS.forEach(s => by[s.id] = S.wishes.filter(w => w.sect === s.id));
  const mapFilters = [
    {id:'all', label:'Все', icon:'<circle cx="12" cy="12" r="10"/>'},
    {id:'active', label:'Мечта', icon:'<circle cx="12" cy="12" r="4"/>'},
    {id:'fulfilled', label:'Исполнено', icon:'<path d="M20 6L9 17l-5-5"/>'}
  ];
  const filterRow = document.getElementById('wishMapFilter');
  filterRow.innerHTML = mapFilters.map(f =>
    `<button class="chip-dark ${wishMapFilter===f.id?'on':''}" data-wf="${f.id}">
      <span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${f.icon}</svg></span>${f.label}</button>`).join('');
  filterRow.querySelectorAll('.chip-dark').forEach(c => { c.onclick = () => { wishMapFilter = c.dataset.wf; renderWishMap(); }; });
  const getVisibleWishes = (wishes) => wishMapFilter === 'all' ? wishes : wishes.filter(w => w.status === wishMapFilter);
  const totalWishes = S.wishes.filter(w => w.status !== 'fulfilled').length;
  const fulfilledWishes = S.wishes.filter(w => w.status === 'fulfilled').length;
  const emptySectors = SECTORS.filter(s => getVisibleWishes(by[s.id]).length === 0);
  const brightSectors = SECTORS.filter(s => getVisibleWishes(by[s.id].filter(w=>w.status!=='fulfilled')).length >= 3);
  const cx = 200, cy = 200, R = 140, angleStep = 360 / 12;
  let svg = '';
  svg += `<circle cx="${cx}" cy="${cy}" r="${R+30}" fill="#1a1520"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${R+20}" fill="none" stroke="#2a2035" stroke-width="0.5" opacity="0.6"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#2a2035" stroke-width="0.5" opacity="0.4"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${R*0.65}" fill="none" stroke="#2a2035" stroke-width="0.5" opacity="0.3"/>`;
  for(let i=0;i<12;i++){const angle=i*angleStep;const[x1,y1]=polar(cx,cy,R,angle);svg+=`<line x1="${cx}" y1="${cy}" x2="${x1}" y2="${y1}" stroke="#2a2035" stroke-width="0.5" opacity="0.5"/>`;}
  SECTORS.forEach((s, i) => {
    const angle = i * angleStep; const midAngle = angle + angleStep / 2;
    const visibleWishes = getVisibleWishes(by[s.id]);
    const activeWishes = visibleWishes.filter(w => w.status !== 'fulfilled');
    const fulfilledInSector = visibleWishes.filter(w => w.status === 'fulfilled');
    const isEmpty = activeWishes.length === 0 && fulfilledInSector.length === 0;
    const textR = R - 22; const [tx,ty] = polar(cx, cy, textR, midAngle);
    const fontSize = s.n.length > 10 ? 6 : (s.n.length > 7 ? 7 : 8);
    svg += `<text x="${tx}" y="${ty+3}" text-anchor="middle" font-size="${fontSize}" fill="#c8bfb5" font-family="Inter" font-weight="500">${s.n}</text>`;
    if(isEmpty){
      const iconR = R + 22; const [ix,iy] = polar(cx, cy, iconR, midAngle);
      svg += `<g transform="translate(${ix-7},${iy-7})" style="opacity:0.35;color:#5a5068"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></g>`;
    } else {
      activeWishes.forEach((w, j) => {
        const starR = 50 + (j % 3) * 25; const jitter = (j * 17) % 16 - 8; const starAngle = midAngle + jitter;
        const [sx, sy] = polar(cx, cy, starR, starAngle); const size = 2.5 + (j % 2);
        svg += `<circle cx="${sx}" cy="${sy}" r="${size*2}" fill="var(--energy-soft)" opacity="0.18"/>`;
        svg += `<circle cx="${sx}" cy="${sy}" r="${size}" fill="#e8d090" style="cursor:pointer" onclick="showWishModal('${w.id}')"/>`;
      });
      fulfilledInSector.forEach((w, j) => {
        const starR = 50 + (j % 3) * 25; const jitter = (j * 17) % 16 - 8; const starAngle = midAngle + jitter + 5;
        const [sx, sy] = polar(cx, cy, starR, starAngle); const size = 2.5;
        svg += `<circle cx="${sx}" cy="${sy}" r="${size*2}" fill="#8a9a7b" opacity="0.2"/>`;
        svg += `<circle cx="${sx}" cy="${sy}" r="${size}" fill="#a8b898" style="cursor:pointer" onclick="showWishModal('${w.id}')"/>`;
      });
      const iconR = R + 22; const [ix,iy] = polar(cx, cy, iconR, midAngle);
      svg += `<g transform="translate(${ix-7},${iy-7})" style="color:#8a9a7b"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></g>`;
    }
  });
  svg += `<circle cx="${cx}" cy="${cy}" r="22" fill="#2a2035" stroke="#3a3045" stroke-width="1"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="16" fill="none" stroke="#8a9a7b" stroke-width="0.5" opacity="0.5"/>`;
  svg += `<g transform="translate(${cx-10},${cy-10})" style="color:#8a9a7b"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></g>`;
  document.getElementById('starMap').innerHTML = svg;
  document.getElementById('starMapLegend').innerHTML = `
    <span><span class="dot" style="background:var(--energy-soft)"></span>Активное желание</span>
    <span><span class="dot" style="background:#a8b898"></span>Исполненное желание</span>
    <span><span class="dot" style="background:#55505e"></span>Пустая сфера</span>
    <span><span class="dot" style="background:#8a9a7b"></span>Активная сфера</span>`;
  document.getElementById('wMapDetail').innerHTML = `
    <div class="wish-summary">
      <div class="wish-stat"><div class="num" style="color:var(--accent-soft)">${totalWishes}</div><div class="lbl">Активных желаний</div></div>
      <div class="wish-stat"><div class="num" style="color:#a8b898">${fulfilledWishes}</div><div class="lbl">Исполненных желаний</div></div>
      <div class="wish-stat"><div class="num" style="color:#7a6b8a">${emptySectors.length}</div><div class="lbl">Пустых сфер</div></div>
      <div class="wish-stat"><div class="num" style="color:var(--energy-soft)">${brightSectors.length}</div><div class="lbl">Ярких созвездий</div></div>
    </div>
    ${emptySectors.length ? `<div class="hint" style="margin-top:10px">Слепые зоны: ${emptySectors.map(s=>s.n).join(', ')}</div>` : '<div class="hint" style="margin-top:10px;color:var(--accent-soft)">Все сферы наполнены желаниями</div>'}`;
  renderWishListSection();
}
function renderWishListSection(){
  const container = document.getElementById('wMapList');
  const wishesBySect = {};
  SECTORS.forEach(s => wishesBySect[s.id] = S.wishes.filter(w => w.sect === s.id));
  let filteredWishes = wishFilter === 'all' ? S.wishes : S.wishes.filter(w => w.sect === wishFilter);
  if(wishMaslowFilter !== 'all'){
    filteredWishes = filteredWishes.filter(w => w.maslowLevel === wishMaslowFilter);
  }
  const sortedWishes = [...filteredWishes].sort((a,b) => {
    if(a.status === 'fulfilled' && b.status !== 'fulfilled') return 1;
    if(a.status !== 'fulfilled' && b.status === 'fulfilled') return -1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });
  const statusLabels = { active:'Мечта', goal:'В цели', fulfilled:'Исполнено' };
  function ageText(ts){
    if(!ts) return '';
    const days = Math.floor((Date.now() - ts) / 864e5);
    if(days < 1) return 'сегодня';
    if(days === 1) return '1 день';
    if(days < 5) return days + ' дня';
    if(days < 21) return days + ' дней';
    if(days < 30) return Math.floor(days/7) + ' нед.';
    if(days < 365) return Math.floor(days/30) + ' мес.';
    return Math.floor(days/365) + ' г.';
  }
  container.innerHTML = `
    <div class="wish-list-section">
      <h4>Сферы</h4>
      <div class="wish-filter-row">
        <button class="wish-filter-chip ${wishFilter==='all'?'on':''}" data-sect="all"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/></svg></span>Все (${S.wishes.length})</button>
        ${SECTORS.map(s => {
          const count = wishesBySect[s.id].length;
          return `<button class="wish-filter-chip ${wishFilter===s.id?'on':''}" data-sect="${s.id}"><span class="ic">${icon(s.ic)}</span>${s.n} (${count})</button>`;
        }).join('')}
      </div>
      <h4>Уровни Маслоу</h4>
      <div class="wish-maslow-filter">
        <button class="wish-maslow-chip ${wishMaslowFilter==='all'?'on':''}" data-ml="all" style="${wishMaslowFilter==='all'?'background:var(--accent);color:#fff':''}">Все</button>
        ${MASLOW_LEVELS.map(l => `<button class="wish-maslow-chip ${wishMaslowFilter===l.key?'on':''}" data-ml="${l.key}" style="${wishMaslowFilter===l.key?'background:'+l.color+';color:#fff':''}">${iconSvg(l.icon,12)} ${l.label}</button>`).join('')}
      </div>
      <h4>Желания</h4>
      ${sortedWishes.length ? sortedWishes.map(w => {
        const s = SECTORS.find(x => x.id === w.sect);
        const maslowLevel = MASLOW_LEVELS.find(l => l.key === w.maslowLevel);
        return `<div class="wish-list-item ${w.status==='fulfilled'?'fulfilled':''}" data-wish="${w.id}">
          <div class="w-icon ${w.status==='fulfilled'?'fulfilled':''}">${w.status==='fulfilled' ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>' : icon(s?s.ic:'leaf')}</div>
          <div style="flex:1;min-width:0"><div class="w-text ${w.status==='fulfilled'?'fulfilled':''}">${w.text}</div><div class="w-age">${s?s.n:''}${maslowLevel ? ' · '+maslowLevel.label : ''} · ${ageText(w.createdAt)}${w.note ? ' · ' + w.note : ''}</div></div>
          <span class="w-status ${w.status}">${statusLabels[w.status] || w.status}</span>
        </div>`;
      }).join('') : '<p class="empty">Нет желаний' + (wishFilter !== 'all' || wishMaslowFilter !== 'all' ? ' с выбранным фильтром' : '') + '</p>'}
      <h4 style="margin-top:16px">Добавить желание</h4>
      <div class="wish-add-row">
        <input id="wishQuickText" placeholder="Чего хочется?">
        <select id="wishQuickSect" style="width:auto;min-width:120px">${SECTORS.map(s => `<option value="${s.id}">${s.n}</option>`).join('')}</select>
        <button class="btn sm" id="wishQuickAdd">+</button>
      </div>
    </div>`;
  container.querySelectorAll('.wish-filter-chip').forEach(btn => { btn.addEventListener('click', () => { wishFilter = btn.dataset.sect; renderWishListSection(); }); });
  container.querySelectorAll('.wish-maslow-chip').forEach(btn => { btn.addEventListener('click', () => { wishMaslowFilter = btn.dataset.ml; renderWishListSection(); }); });
  container.querySelectorAll('.wish-list-item').forEach(item => { item.addEventListener('click', () => openEditWishModal(item.dataset.wish)); });
  const quickAddBtn = document.getElementById('wishQuickAdd');
  if(quickAddBtn){ quickAddBtn.addEventListener('click', () => {
    const text = document.getElementById('wishQuickText').value.trim();
    const sect = document.getElementById('wishQuickSect').value;
    if(!text) return;
    S.wishes.push({id:'w'+Date.now(), text, sect, status:'active', createdAt:Date.now(), note:'', maslowLevel:null});
    save(); renderWishMap();
  }); }
}
function showWishModal(wishId){
  const w = S.wishes.find(x => x.id === wishId);
  if(!w) return;
  const s = SECTORS.find(x => x.id === w.sect);
  const m = document.getElementById('modalContent');
  const statusLabels = { active:'Мечта', goal:'В цели', fulfilled:'Исполнено' };
  const daysAlive = w.createdAt ? Math.floor((Date.now() - w.createdAt) / 864e5) : 0;
  const ageText = daysAlive < 1 ? 'сегодня' : daysAlive === 1 ? '1 день' : daysAlive + ' дн.';
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <div style="text-align:center;margin-bottom:16px">
      <div style="width:48px;height:48px;border-radius:12px;background:${w.status==='fulfilled'?'var(--accent-deep)':'var(--bg)'};display:grid;place-items:center;margin:0 auto 12px;color:${w.status==='fulfilled'?'#fff':'var(--accent-soft)'}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s?s.ic:'leaf']||''}</svg></div>
      <h3>${w.text}</h3>
      <div style="font-size:12px;color:var(--ink-soft)">${s?s.n:''} · ${statusLabels[w.status] || w.status} · живёт ${ageText}</div>
    </div>
    <div class="modal-actions">
      ${w.status !== 'goal' ? '<button class="btn ghost" onclick="changeWishStatus(\''+w.id+'\',\'goal\')">→ В цель</button>' : ''}
      ${w.status !== 'fulfilled' ? '<button class="btn ghost" onclick="changeWishStatus(\''+w.id+'\',\'fulfilled\')">✓ Исполнилось</button>' : ''}
      ${w.status !== 'active' ? '<button class="btn ghost" onclick="changeWishStatus(\''+w.id+'\',\'active\')">↺ Вернуть</button>' : ''}
    </div>
    <div class="modal-actions">
      <button class="btn" onclick="openEditWishModal(\'${w.id}\');closeModal()">Редактировать</button>
      <button class="btn ghost" onclick="closeModal()">Закрыть</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
}
window.changeWishStatus = (wishId, newStatus) => {
  const w = S.wishes.find(x => x.id === wishId);
  if(!w) return;
  if(newStatus === 'goal'){
    S.goals.push({id:'g'+Date.now(), text:w.text, sect:w.sect, deadline:'', criterion:'', progress:0, priority:'medium', subgoals:[], tasks:[], createdAt:Date.now(), completedAt:null});
    S.wishes = S.wishes.filter(x => x.id !== wishId);
  } else { w.status = newStatus; }
  save(); closeModal(); renderWishMap();
};
function openEditWishModal(wishId){
  const w = S.wishes.find(x => x.id === wishId);
  if(!w) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать желание</h3>
    <label class="hint">Текст желания</label>
    <input id="editWishText" value="${w.text.replace(/"/g,'&quot;')}" style="margin:6px 0 10px">
    <label class="hint">Сфера</label>
    <select id="editWishSect" style="margin-bottom:10px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===w.sect?'selected':''}>${s.n}</option>`).join('')}</select>
    <label class="hint">Уровень Маслоу (опционально)</label>
    <select id="editWishMaslow" style="margin-bottom:10px">
      <option value="">Не указан</option>
      ${MASLOW_LEVELS.map(l=>`<option value="${l.key}" ${w.maslowLevel===l.key?'selected':''}>${l.label}</option>`).join('')}
    </select>
    <label class="hint">Заметка (необязательно)</label>
    <textarea id="editWishNote" placeholder="Детали, почему это важно…" style="margin-bottom:10px">${w.note || ''}</textarea>
    <label class="hint">Статус</label>
    <div class="toggle-group" id="editWishStatusToggle" style="margin-bottom:14px">
      <button class="${w.status==='active'?'on':''}" data-val="active">Мечта</button>
      <button class="${w.status==='goal'?'on':''}" data-val="goal">В цели</button>
      <button class="${w.status==='fulfilled'?'on':''}" data-val="fulfilled">Исполнено</button>
    </div>
    <div class="modal-actions">
      <button class="btn" onclick="saveEditWish('${w.id}')">Сохранить</button>
      <button class="btn ghost" onclick="deleteWish('${w.id}')">Удалить</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#editWishStatusToggle button').forEach(btn => { btn.onclick = () => { document.querySelectorAll('#editWishStatusToggle button').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });
}
window.saveEditWish = (wishId) => {
  const w = S.wishes.find(x => x.id === wishId);
  if(!w) return;
  const text = document.getElementById('editWishText').value.trim();
  if(!text){alert('Введи текст желания');return;}
  w.text = text; w.sect = document.getElementById('editWishSect').value;
  w.maslowLevel = document.getElementById('editWishMaslow').value || null;
  w.note = document.getElementById('editWishNote').value.trim();
  w.status = document.querySelector('#editWishStatusToggle button.on').dataset.val;
  save(); closeModal(); renderWishMap();
};
window.deleteWish = (wishId) => {
  if(!confirm('Удалить это желание?')) return;
  S.wishes = S.wishes.filter(x => x.id !== wishId);
  save(); closeModal(); renderWishMap();
};

// ===== ДЕНЬ =====
function renderDay(){
  if(curSub.day === 'today') renderDayToday();
  else if(curSub.day === 'diary') renderDayDiary();
  else if(curSub.day === 'tree') renderDayTree();
  else if(curSub.day === 'calendar') renderDayCalendar();
}

function renderDayToday(){
  const container = document.getElementById('dayTodayContent');
  if(!container) return;
  const today = getTodayKey();
  const progress = getTodayProgress();
  const weekDays = getWeekGrid();
  const perfectDays = getPerfectDaysCount();
  const radius = 62; const circumference = 2 * Math.PI * radius; const offset = circumference - (progress.pct / 100) * circumference;
  const isComplete = progress.pct === 100 && progress.total > 0;
  const circleClass = isComplete ? 'rhythm-circle-fill complete' : 'rhythm-circle-fill';
  const dateStr = new Date().toLocaleDateString('ru-RU', { weekday:'short', day:'numeric', month:'short' }).toUpperCase().replace('.','');

  const dayTasks = S.dayTasks && S.dayTasks[today] ? S.dayTasks[today] : [];
  const tasksHtml = dayTasks.length ? dayTasks.map(t => `
    <div class="day-task ${t.size} ${t.done?'done':''}" data-task="${t.id}">
      <div class="day-task-check ${t.done?'done':''}" onclick="toggleDayTask('${t.id}')">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>
      </div>
      <div class="day-task-text" onclick="openEditDayTask('${t.id}')">${t.text}</div>
      <button class="day-task-edit" onclick="openEditDayTask('${t.id}')" title="Редактировать">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
      </button>
    </div>
  `).join('') : '<div style="padding:20px;text-align:center;color:var(--ink-soft)">Нет задач. Нажми «+ Добавить» или используй инструменты «Правило 1-3-5» и «Матрица Эйзенхауэра».</div>';

  let html = `
    <div class="rhythm-today">
      <div style="display:flex;justify-content:space-between;align-items:center"><div class="rhythm-date">${dateStr}</div><button class="help-btn" onclick="showOnb('tracker')" style="position:static">?</button></div>
      <div class="rhythm-circle-wrap">
        <svg class="rhythm-circle" width="160" height="160" viewBox="0 0 160 160"><circle class="rhythm-circle-bg" cx="80" cy="80" r="${radius}"/><circle class="${circleClass}" cx="80" cy="80" r="${radius}" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/></svg>
        <div class="rhythm-circle-text"><div class="rhythm-circle-num">${progress.pct}%</div></div>
      </div>
      <div class="rhythm-habit-list">
        ${S.habits.length ? S.habits.map(h => {
          const done = h.completedDates.includes(today); const s = SECTORS.find(x => x.id === h.sect);
          const streakHtml = h.streak >= 1 ? `<span class="rh-streak">${STREAK_ICON} ${h.streak}</span>` : '';
          return `<div class="rhythm-habit ${done?'done':''}" data-habit="${h.id}"><div class="rh-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div><div class="rh-body"><div class="rh-text">${h.text}</div><div class="rh-sect">${s?s.n:''}</div></div>${streakHtml}</div>`;
        }).join('') : '<div style="padding:20px;text-align:center;color:var(--ink-soft)">Нет привычек. Добавь ниже.</div>'}
      </div>
      ${progress.total > 0 && progress.done < progress.total ? `<button class="rhythm-mark-all" id="markAllBtn">Отметить всё выполненное</button>` : ''}
    </div>`;

  if(perfectDays > 0){
    html += `<div class="rhythm-perfect"><div class="rp-icon">${STAR_ICON}</div><div class="rp-text"><div class="rp-title">${perfectDays} идеальных ${perfectDays===1?'день':perfectDays<5?'дня':'дней'} за месяц</div><div class="rp-sub">Когда все привычки выполнены — день считается идеальным</div></div></div>`;
  }

  html += `<div class="day-tasks">
    <div class="day-tasks-head">
      <h4><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg> Задачи на сегодня (${dayTasks.length})</h4>
      <button class="btn sm" onclick="openAddDayTask()">+ Добавить</button>
    </div>
    ${tasksHtml}
  </div>`;

  html += `<div class="rhythm-add"><h4>Добавить привычку</h4><div class="rhythm-add-row"><input id="rhythmHabitText" placeholder="Название привычки"><select id="rhythmHabitSect">${SECTORS.map(s => `<option value="${s.id}">${s.n}</option>`).join('')}</select><button class="btn circle" id="rhythmHabitAdd">+</button></div></div>`;

  html += `<div class="rhythm-week"><div class="rhythm-week-head"><h4>Неделя</h4><span class="hint">тап по точке — отметить</span></div><div class="week-grid"><div class="week-row"><div></div>${weekDays.map(d => `<div class="wh ${d.isToday?'today':''}">${d.label}</div>`).join('')}</div>${S.habits.map(h => `<div class="week-row"><div class="wh-name" title="${h.text}">${h.text}</div>${weekDays.map(d => { const done = h.completedDates.includes(d.key); const classes = ['week-dot']; if(done) classes.push('done'); if(d.isToday) classes.push('today'); if(h.frozen && d.key === getDayKey(-1) && !done) classes.push('frozen'); return `<div class="${classes.join(' ')}" data-habit="${h.id}" data-day="${d.key}"></div>`; }).join('')}</div>`).join('')}</div></div>`;

  const sortedHabits = [...S.habits].sort((a,b) => (b.streak||0) - (a.streak||0));
  const maxStreak = Math.max(1, ...S.habits.map(h => h.bestStreak || h.streak || 0));
  html += `<div class="rhythm-streaks"><h4>Серии</h4>${sortedHabits.length ? sortedHabits.map(h => { const pct = maxStreak > 0 ? Math.min(100, (h.streak / maxStreak) * 100) : 0; return `<div class="streak-item"><div class="streak-head"><div class="streak-name">${h.text}${h.frozen ? ' <span style="font-size:11px;color:#7a6b8a;font-weight:400">· заморожена</span>' : ''}</div><div class="streak-num">${h.streak} дн.</div></div><div class="streak-bar"><div class="streak-bar-fill" style="width:${pct}%"></div></div></div>`; }).join('') : '<div style="text-align:center;color:var(--ink-soft)">Нет привычек</div>'}</div>`;

  container.innerHTML = html;
  container.querySelectorAll('.rhythm-habit').forEach(el => { el.addEventListener('click', () => toggleHabitToday(el.dataset.habit)); });
  container.querySelectorAll('.week-dot').forEach(el => { el.addEventListener('click', () => toggleHabitOnDate(el.dataset.habit, el.dataset.day)); });
  const markAllBtn = document.getElementById('markAllBtn');
  if(markAllBtn){ markAllBtn.addEventListener('click', () => {
    S.habits.forEach(h => { if(!h.completedDates.includes(today)){ h.completedDates.push(today); if(h.frozen){ h.frozen = false; h.frozenUntil = null; } recalcStreak(h); } });
    checkPerfectDay(); save(); renderDayToday();
  }); }
  const addBtn = document.getElementById('rhythmHabitAdd');
  if(addBtn){ addBtn.addEventListener('click', () => {
    const text = document.getElementById('rhythmHabitText').value.trim(); const sect = document.getElementById('rhythmHabitSect').value;
    if(!text) return;
    S.habits.push({id:'h'+Date.now(), text, sect, streak:0, lastDone:'', completedDates:[], bestStreak:0});
    save(); renderDayToday();
  }); }
}

window.toggleDayTask = (taskId) => {
  const today = getTodayKey();
  if(!S.dayTasks || !S.dayTasks[today]) return;
  const task = S.dayTasks[today].find(t => t.id === taskId);
  if(task){ task.done = !task.done; save(); renderDayToday(); }
};

window.openAddDayTask = () => {
  const today = getTodayKey();
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новая задача на сегодня</h3>
    <div class="modal-field">
      <label class="hint">Текст задачи</label>
      <input id="newTaskText" placeholder="Что нужно сделать?" style="margin-top:6px">
    </div>
    <div class="modal-field">
      <label class="hint">Размер</label>
      <div class="toggle-group" id="newTaskSize" style="margin-top:6px">
        <button class="on" data-val="big">Большая</button>
        <button data-val="medium">Средняя</button>
        <button data-val="small">Мелкая</button>
      </div>
    </div>
    <div class="modal-field">
      <label class="hint">Привязать к цели (опционально)</label>
      <select id="newTaskGoal" style="margin-top:6px">
        <option value="">— не привязана —</option>
        ${S.goals.map(g => `<option value="${g.id}">${g.text}</option>`).join('')}
      </select>
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="addDayTask()">Добавить</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#newTaskSize button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#newTaskSize button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
    };
  });
};

window.addDayTask = () => {
  const today = getTodayKey();
  const text = document.getElementById('newTaskText').value.trim();
  if(!text){ alert('Введи текст задачи'); return; }
  const size = document.querySelector('#newTaskSize button.on').dataset.val;
  const goalId = document.getElementById('newTaskGoal').value || null;
  if(!S.dayTasks) S.dayTasks = {};
  if(!S.dayTasks[today]) S.dayTasks[today] = [];
  S.dayTasks[today].push({
    id: 'dt' + Date.now(),
    text: text,
    size: size,
    done: false,
    goalId: goalId,
    sourceTool: 'manual',
    createdAt: Date.now()
  });
  save();
  closeModal();
  renderDayToday();
};

window.openEditDayTask = (taskId) => {
  const today = getTodayKey();
  const task = S.dayTasks && S.dayTasks[today] ? S.dayTasks[today].find(t => t.id === taskId) : null;
  if(!task) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать задачу</h3>
    <div class="modal-field">
      <label class="hint">Текст</label>
      <input id="editTaskText" value="${task.text.replace(/"/g,'&quot;')}" style="margin-top:6px">
    </div>
    <div class="modal-field">
      <label class="hint">Размер</label>
      <div class="toggle-group" id="editTaskSize" style="margin-top:6px">
        <button class="${task.size==='big'?'on':''}" data-val="big">Большая</button>
        <button class="${task.size==='medium'?'on':''}" data-val="medium">Средняя</button>
        <button class="${task.size==='small'?'on':''}" data-val="small">Мелкая</button>
      </div>
    </div>
    <div class="modal-field">
      <label class="hint">Привязать к цели</label>
      <select id="editTaskGoal" style="margin-top:6px">
        <option value="">— не привязана —</option>
        ${S.goals.map(g => `<option value="${g.id}" ${task.goalId===g.id?'selected':''}>${g.text}</option>`).join('')}
      </select>
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveDayTask('${taskId}')">Сохранить</button>
      <button class="btn ghost" onclick="deleteDayTask('${taskId}')">Удалить</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#editTaskSize button').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('#editTaskSize button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
    };
  });
};

window.saveDayTask = (taskId) => {
  const today = getTodayKey();
  const task = S.dayTasks[today].find(t => t.id === taskId);
  if(!task) return;
  const text = document.getElementById('editTaskText').value.trim();
  if(!text){ alert('Введи текст'); return; }
  task.text = text;
  task.size = document.querySelector('#editTaskSize button.on').dataset.val;
  task.goalId = document.getElementById('editTaskGoal').value || null;
  save();
  closeModal();
  renderDayToday();
};

window.deleteDayTask = (taskId) => {
  if(!confirm('Удалить задачу?')) return;
  const today = getTodayKey();
  S.dayTasks[today] = S.dayTasks[today].filter(t => t.id !== taskId);
  save();
  closeModal();
  renderDayToday();
};

// ===== ДНЕВНИК =====
function renderDayDiary(){
  const container = document.getElementById('dayDiaryContent');
  if(!container) return;

  const totalEntries = S.diary.length;
  const moods = S.diary.filter(e=>e.mood).map(e=>e.mood);
  const avgMood = moods.length ? Math.round(moods.reduce((s,m)=>s+m,0)/moods.length) : 0;
  const thisWeek = S.diary.filter(e => (Date.now() - e.date) < 7*864e5).length;

  let html = `
    <div class="diary-stats">
      <h4><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg> Статистика</h4>
      <div class="diary-stats-grid">
        <div class="diary-stat"><div class="num">${totalEntries}</div><div class="lbl">Записей</div></div>
        <div class="diary-stat"><div class="num">${avgMood||'—'}</div><div class="lbl">Среднее настроение</div></div>
        <div class="diary-stat"><div class="num">${thisWeek}</div><div class="lbl">На этой неделе</div></div>
      </div>
      <button class="btn ghost" onclick="showDiarySummary()" style="margin-top:12px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:6px"><span class="icon-inline">${iconSvg('barChart', 16)}</span> Подвести итог</button>
    </div>

    <div class="diary-form">
      <h4><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Новая запись</h4>
      <div class="diary-field">
        <label>Инсайты</label>
        <textarea id="diary-insights" placeholder="Что я поняла сегодня..."></textarea>
      </div>
      <div class="diary-field">
        <label>Проблемы / тревоги</label>
        <textarea id="diary-problems" placeholder="Что беспокоит..."></textarea>
      </div>
      <div class="diary-field">
        <label>Благодарности</label>
        <textarea id="diary-gratitude" placeholder="За что я благодарна сегодня..."></textarea>
      </div>
      <div class="diary-field">
        <label>Награды себе</label>
        <textarea id="diary-rewards" placeholder="Чем я себя порадовала..."></textarea>
      </div>
      <div class="diary-field">
        <label>Настроение</label>
        <div class="diary-mood" id="diary-mood">
          ${[1,2,3,4,5,6,7,8,9,10].map(n => `<button class="${getMoodClass(n)}" data-mood="${n}" title="${n}/10">${n}</button>`).join('')}
        </div>
      </div>
      <div class="diary-field">
        <label>Сфера (опционально)</label>
        <select id="diary-sect">
          <option value="">—</option>
          ${SECTORS.map(s => `<option value="${s.id}">${s.n}</option>`).join('')}
        </select>
      </div>
      <div class="diary-actions">
        <button class="btn" onclick="saveDiaryEntry()">Сохранить запись</button>
      </div>
    </div>

    <div class="sec"><div class="sec-head"><h2>История записей</h2></div><div id="diary-list"></div></div>
  `;

  container.innerHTML = html;

  container.querySelectorAll('#diary-mood button').forEach(btn => {
    btn.onclick = () => {
      container.querySelectorAll('#diary-mood button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
    };
  });

  renderDiaryList();
}

function renderDiaryList(){
  const list = document.getElementById('diary-list');
  if(!list) return;

  if(S.diary.length === 0){
    list.innerHTML = '<div class="card empty"><h3>Пока пусто</h3><p>Запиши свой первый инсайт выше</p></div>';
    return;
  }

  list.innerHTML = S.diary.slice().reverse().map(e => {
    const s = SECTORS.find(x => x.id === e.s);
    const moodHtml = e.mood ? `<div class="diary-entry-mood ${getMoodClass(e.mood)}">${e.mood}</div>` : '';
    const sectHtml = s ? `<div class="diary-entry-sect">${s.n}</div>` : '';
    const analysisHtml = e.problemAnalysis ? `
      <div class="diary-entry-analysis">
        <div class="diary-entry-block-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg> Разобрано через ${e.problemAnalysis.tool === 'descartes' ? 'Квадрат Декарта' : '5 Почему'}</div>
        <div class="diary-entry-block-text">${e.problemAnalysis.summary || 'Смотри детали в Практиках'}</div>
      </div>
    ` : '';

    return `
      <div class="diary-entry ${e.mood ? getMoodClass(e.mood) : ''}">
        <div class="diary-entry-header">
          <div>
            <div class="diary-entry-date">${new Date(e.date).toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'})}</div>
            ${sectHtml}
          </div>
          ${moodHtml}
        </div>
        ${e.insights ? `<div class="diary-entry-body"><strong>Инсайты:</strong> ${e.insights}</div>` : ''}
        ${e.problems ? `<div class="diary-entry-problems"><div class="diary-entry-block-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> Проблемы</div><div class="diary-entry-block-text">${e.problems}</div></div>` : ''}
        ${e.gratitude ? `<div class="diary-entry-block"><div class="diary-entry-block-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg> Благодарности</div><div class="diary-entry-block-text">${e.gratitude}</div></div>` : ''}
        ${e.rewards ? `<div class="diary-entry-block"><div class="diary-entry-block-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg> Награды</div><div class="diary-entry-block-text">${e.rewards}</div></div>` : ''}
        ${analysisHtml}
        <div class="diary-entry-footer">
          ${e.problems ? `<button class="btn-analysis" onclick="analyzeProblem('${e.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> Разобрать</button>` : ''}
          <button class="btn-edit" onclick="openEditDiaryEntry('${e.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> Редактировать</button>
          <button class="btn-del" onclick="deleteDiaryEntry('${e.id}')">Удалить</button>
        </div>
      </div>
    `;
  }).join('');
}

window.saveDiaryEntry = () => {
  const insights = document.getElementById('diary-insights').value.trim();
  const problems = document.getElementById('diary-problems').value.trim();
  const gratitude = document.getElementById('diary-gratitude').value.trim();
  const rewards = document.getElementById('diary-rewards').value.trim();
  const moodBtn = document.querySelector('#diary-mood button.on');
  const mood = moodBtn ? parseInt(moodBtn.dataset.mood) : null;
  const s = document.getElementById('diary-sect').value;

  if(!insights && !problems && !gratitude && !rewards){
    alert('Заполни хотя бы одно поле');
    return;
  }

  S.diary.push({
    id: 'd' + Date.now(),
    date: Date.now(),
    insights, problems, gratitude, rewards, mood, s,
    problemAnalysis: null,
    createdAt: Date.now()
  });

  save();
  renderDayDiary();
};

window.deleteDiaryEntry = (entryId) => {
  if(!confirm('Удалить запись?')) return;
  S.diary = S.diary.filter(e => e.id !== entryId);
  save();
  renderDayDiary();
};

window.openEditDiaryEntry = (entryId) => {
  const e = S.diary.find(x => x.id === entryId);
  if(!e) return;

  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать запись</h3>
    <div class="diary-field" style="margin-top:14px">
      <label>Инсайты</label>
      <textarea id="edit-insights" placeholder="Что я поняла сегодня...">${e.insights || ''}</textarea>
    </div>
    <div class="diary-field">
      <label>Проблемы / тревоги</label>
      <textarea id="edit-problems" placeholder="Что беспокоит...">${e.problems || ''}</textarea>
    </div>
    <div class="diary-field">
      <label>Благодарности</label>
      <textarea id="edit-gratitude" placeholder="За что я благодарна сегодня...">${e.gratitude || ''}</textarea>
    </div>
    <div class="diary-field">
      <label>Награды себе</label>
      <textarea id="edit-rewards" placeholder="Чем я себя порадовала...">${e.rewards || ''}</textarea>
    </div>
    <div class="diary-field">
      <label>Настроение</label>
      <div class="diary-mood" id="edit-mood">
        ${[1,2,3,4,5,6,7,8,9,10].map(n => `<button class="${getMoodClass(n)} ${e.mood===n?'on':''}" data-mood="${n}" title="${n}/10">${n}</button>`).join('')}
      </div>
    </div>
    <div class="diary-field">
      <label>Сфера (опционально)</label>
      <select id="edit-sect">
        <option value="">—</option>
        ${SECTORS.map(s => `<option value="${s.id}" ${e.s===s.id?'selected':''}>${s.n}</option>`).join('')}
      </select>
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveEditDiaryEntry('${e.id}')">Сохранить</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>
  `;
  document.getElementById('modalOverlay').classList.add('on');

  m.querySelectorAll('#edit-mood button').forEach(btn => {
    btn.onclick = () => {
      m.querySelectorAll('#edit-mood button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
    };
  });
};

window.saveEditDiaryEntry = (entryId) => {
  const e = S.diary.find(x => x.id === entryId);
  if(!e) return;

  const insights = document.getElementById('edit-insights').value.trim();
  const problems = document.getElementById('edit-problems').value.trim();
  const gratitude = document.getElementById('edit-gratitude').value.trim();
  const rewards = document.getElementById('edit-rewards').value.trim();
  const moodBtn = document.querySelector('#edit-mood button.on');
  const mood = moodBtn ? parseInt(moodBtn.dataset.mood) : null;
  const s = document.getElementById('edit-sect').value;

  if(!insights && !problems && !gratitude && !rewards){
    alert('Заполни хотя бы одно поле');
    return;
  }

  e.insights = insights;
  e.problems = problems;
  e.gratitude = gratitude;
  e.rewards = rewards;
  e.mood = mood;
  e.s = s;
  e.updatedAt = Date.now();

  save();
  closeModal();
  renderDayDiary();
};

window.analyzeProblem = (entryId) => {
  const entry = S.diary.find(e => e.id === entryId);
  if(!entry || !entry.problems) return;

  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Разобрать проблему</h3>
    <p class="hint" style="margin-bottom:14px">Выбери инструмент для анализа:</p>
    <p style="font-size:13px;color:var(--ink-soft);margin-bottom:14px;padding:10px;background:var(--bg);border-radius:8px"><strong>Проблема:</strong> ${entry.problems}</p>
    <div class="modal-actions" style="flex-direction:column;gap:8px">
      <button class="btn" onclick="openPracticeFromDiary('descartes','${entryId}')">Квадрат Декарта (Free)</button>
      <button class="btn ghost" onclick="openPracticeFromDiary('why5','${entryId}')">5 Почему (PRO)</button>
    </div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

window.openPracticeFromDiary = (practiceId, entryId) => {
  closeModal();
  openPracticeWithProblem(practiceId, entryId);
};

function openPracticeWithProblem(practiceId, entryId){
  const entry = S.diary.find(e => e.id === entryId);
  if(!entry) return;

  if(practiceId === 'descartes'){
    openDescartesWithProblem(entry.problems, entryId);
  } else if(practiceId === 'why5'){
    if(!isPro()){ showPaywallModal('diag'); return; }
    openWhy5WithProblem(entry.problems, entryId);
  }
}

window.showDiarySummary = () => {
  const period = diarySummaryPeriod;
  const now = Date.now();
  const cutoff = period === 'week' ? 7*864e5 : 30*864e5;
  const entries = S.diary.filter(e => (now - e.date) < cutoff);

  if(entries.length === 0){
    const m = document.getElementById('modalContent');
    m.innerHTML = `
      <div class="modal-handle"></div>
      <button class="modal-close" onclick="closeModal()">✕</button>
      <h3>Итог за ${period === 'week' ? 'неделю' : 'месяц'}</h3>
      <p class="hint" style="margin-top:14px">Нет записей за этот период. Начни вести дневник!</p>
      <button class="btn" onclick="closeModal()" style="margin-top:16px">Понятно</button>
    `;
    document.getElementById('modalOverlay').classList.add('on');
    return;
  }

  const moods = entries.filter(e=>e.mood).map(e=>e.mood);
  const avgMood = moods.length ? Math.round(moods.reduce((s,m)=>s+m,0)/moods.length) : 0;
  const sectCount = {};
  entries.forEach(e => { if(e.s) sectCount[e.s] = (sectCount[e.s]||0)+1; });
  const topSect = Object.entries(sectCount).sort((a,b)=>b[1]-a[1])[0];
  const topSectName = topSect ? SECTORS.find(s=>s.id===topSect[0])?.n : '—';
  const problemsCount = entries.filter(e=>e.problems).length;
  const analyzedCount = entries.filter(e=>e.problemAnalysis).length;
  const gratitudes = entries.filter(e=>e.gratitude).map(e=>e.gratitude).slice(0,5);
  const rewards = entries.filter(e=>e.rewards).map(e=>e.rewards).slice(0,5);

  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Итог за ${period === 'week' ? 'неделю' : 'месяц'}</h3>
    <div class="diary-summary" style="margin-top:14px">
      <p><strong>Записей:</strong> ${entries.length}</p>
      <p><strong>Среднее настроение:</strong> ${avgMood}/10</p>
      <p><strong>Топ сфера:</strong> ${topSectName} (${topSect?topSect[1]:0} записей)</p>
      <p><strong>Проблем записано:</strong> ${problemsCount}</p>
      <p><strong>Разобрано через инструменты:</strong> ${analyzedCount}</p>
    </div>
    ${gratitudes.length ? `<div class="diary-summary"><h4>Благодарности</h4><ul>${gratitudes.map(g=>`<li>${g}</li>`).join('')}</ul></div>` : ''}
    ${rewards.length ? `<div class="diary-summary"><h4>Награды</h4><ul>${rewards.map(r=>`<li>${r}</li>`).join('')}</ul></div>` : ''}
    <div style="display:flex;gap:8px;margin-top:14px">
      <button class="btn ghost" onclick="diarySummaryPeriod='week';showDiarySummary()">Неделя</button>
      <button class="btn ghost" onclick="diarySummaryPeriod='month';showDiarySummary()">Месяц</button>
    </div>
    <button class="btn" onclick="closeModal()" style="margin-top:8px">Закрыть</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

// ===== ДЕРЕВО ЦЕЛЕЙ =====
function renderDayTree(){
  const container = document.getElementById('dayTreeContent');
  if(!container) return;

  if(S.goals.length === 0){
    container.innerHTML = '<div class="card empty"><h3>Нет целей</h3><p>Добавь первую цель в План → Цели</p></div>';
    return;
  }

  let html = '<div class="goal-tree"><h4><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg> Дерево целей</h4>';

  S.goals.forEach(g => {
    const s = SECTORS.find(x => x.id === g.sect);
    const progress = g.progress || 0;
    const tasks = g.tasks || [];
    const subgoals = g.subgoals || [];
    const isOpen = S._treeOpen && S._treeOpen[g.id];

    html += `
      <div class="goal-node root">
        <div class="goal-node-head">
          <div class="goal-node-toggle ${isOpen?'open':''}" onclick="toggleGoalNode('${g.id}')">${isOpen?'−':'+'}</div>
          <div class="goal-node-icon root"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>
          <div class="goal-node-title" onclick="openEditGoalModal('${g.id}')">${g.text}</div>
          <div class="goal-node-priority ${g.priority||'medium'}">${g.priority==='high'?'Высокий':g.priority==='low'?'Низкий':'Средний'}</div>
          <button class="goal-node-add" onclick="openAddGoalTask('${g.id}')" title="Добавить задачу">+</button>
        </div>
        <div class="goal-node-meta">
          <span>${s?s.n:''}</span>
          <span>${progress}%</span>
          ${g.deadline ? `<span>до ${g.deadline}</span>` : ''}
          ${tasks.length ? `<span>${tasks.filter(t=>t.done).length}/${tasks.length} задач</span>` : ''}
        </div>
        <div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${progress}%"></div></div>
    `;

    if(isOpen){
      if(tasks.length){
        html += '<div class="goal-node-children">';
        tasks.forEach(t => {
          html += `
            <div class="goal-task ${t.done?'done':''}">
              <div class="goal-task-check ${t.done?'done':''}" onclick="toggleGoalTask('${g.id}','${t.id}')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>
              </div>
              <div class="goal-task-text" onclick="openEditGoalTask('${g.id}','${t.id}')">${t.text}</div>
              ${t.deadline ? `<span class="goal-task-deadline">до ${t.deadline}</span>` : ''}
              <button class="goal-task-edit" onclick="openEditGoalTask('${g.id}','${t.id}')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
            </div>
          `;
        });
        html += '</div>';
      }

      if(subgoals.length){
        subgoals.forEach(sg => {
          const sgOpen = S._treeOpen && S._treeOpen['sg_'+sg.id];
          html += `
            <div class="goal-node sub">
              <div class="goal-node-head">
                <div class="goal-node-toggle ${sgOpen?'open':''}" onclick="toggleGoalNode('sg_${sg.id}')">${sgOpen?'−':'+'}</div>
                <div class="goal-node-icon sub"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg></div>
                <div class="goal-node-title">${sg.text}</div>
                <button class="goal-node-add" onclick="openAddSubgoalTask('${g.id}','${sg.id}')" title="Добавить задачу">+</button>
              </div>
              <div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${sg.progress||0}%"></div></div>
          `;
          if(sgOpen && sg.tasks && sg.tasks.length){
            html += '<div class="goal-node-children">';
            sg.tasks.forEach(t => {
              html += `<div class="goal-task ${t.done?'done':''}">
                <div class="goal-task-check ${t.done?'done':''}" onclick="toggleSubgoalTask('${g.id}','${sg.id}','${t.id}')">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>
                </div>
                <div class="goal-task-text">${t.text}</div>
              </div>`;
            });
            html += '</div>';
          }
          html += '</div>';
        });
      }

      if(!tasks.length && !subgoals.length){
        html += '<div style="padding:12px;text-align:center;color:var(--ink-soft);font-size:var(--font-caption)">Нет задач. Нажми "+" чтобы добавить.</div>';
      }
    }

    html += '</div>';
  });

  html += '</div>';
  container.innerHTML = html;
}

window.toggleGoalNode = (id) => {
  if(!S._treeOpen) S._treeOpen = {};
  S._treeOpen[id] = !S._treeOpen[id];
  save();
  renderDayTree();
};

window.toggleSubgoalTask = (goalId, sgId, tId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const sg = (g.subgoals||[]).find(x => x.id === sgId);
  if(!sg) return;
  const t = (sg.tasks||[]).find(x => x.id === tId);
  if(!t) return;
  t.done = !t.done;
  recalcSubgoalProgress(sg);
  recalcGoalProgress(goalId);
  save();
  renderDayTree();
};

window.openAddSubgoalTask = (goalId, sgId) => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новая задача в подцели</h3>
    <div class="modal-field">
      <label class="hint">Текст задачи</label>
      <input id="subgoalTaskText" placeholder="Что нужно сделать?" style="margin-top:6px">
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="addSubgoalTask('${goalId}','${sgId}')">Добавить</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.addSubgoalTask = (goalId, sgId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const sg = (g.subgoals||[]).find(x => x.id === sgId);
  if(!sg) return;
  const text = document.getElementById('subgoalTaskText').value.trim();
  if(!text){ alert('Введи текст задачи'); return; }
  if(!sg.tasks) sg.tasks = [];
  sg.tasks.push({id:'sgt'+Date.now(), text, done:false});
  recalcSubgoalProgress(sg);
  recalcGoalProgress(goalId);
  save();
  closeModal();
  renderDayTree();
};

function recalcSubgoalProgress(sg){
  const tasks = sg.tasks || [];
  if(!tasks.length){ sg.progress = 0; return; }
  const done = tasks.filter(t => t.done).length;
  sg.progress = Math.round((done / tasks.length) * 100);
}

// ===== КАЛЕНДАРЬ =====
function renderDayCalendar(){
  const container = document.getElementById('dayCalendarContent');
  if(!container) return;

  const year = goalsCalendarMonth.getFullYear();
  const month = goalsCalendarMonth.getMonth();
  const monthNames = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  let startWeekday = firstDay.getDay() - 1;
  if(startWeekday < 0) startWeekday = 6;
  const today = new Date();
  const todayKey = dateKey(today);

  const byDate = {};
  const addEntry = (date, type, data) => {
    if(!byDate[date]) byDate[date] = [];
    byDate[date].push({type, data});
  };

  if(calendarFilter === 'all' || calendarFilter === 'goals'){
    S.goals.forEach(g => {
      if(g.deadline) addEntry(g.deadline, 'goal', g);
      (g.tasks||[]).forEach(t => {
        if(t.deadline) addEntry(t.deadline, 'goal-task', {...t, goalId: g.id, goalText: g.text});
      });
    });
  }
  if(calendarFilter === 'all' || calendarFilter === 'daytasks'){
    Object.keys(S.dayTasks||{}).forEach(date => {
      S.dayTasks[date].forEach(t => addEntry(date, 'daytask', t));
    });
  }
  if(calendarFilter === 'all' || calendarFilter === 'habits'){
    S.habits.forEach(h => {
      (h.completedDates||[]).forEach(dk => addEntry(dk, 'habit', h));
    });
  }
  if(calendarFilter === 'all' || calendarFilter === 'diary'){
    S.diary.forEach(e => {
      const dk = dateKey(new Date(e.date));
      addEntry(dk, 'diary', e);
    });
  }

  let daysHtml = '';
  for(let i=0;i<startWeekday;i++){ daysHtml += '<div class="goals-cal-day empty"></div>'; }
  for(let d=1;d<=daysInMonth;d++){
    const date = new Date(year, month, d);
    const dk = dateKey(date);
    const isToday = dk === todayKey;
    const isFuture = date > today;
    const entries = byDate[dk] || [];
    const classes = ['goals-cal-day'];
    if(isToday) classes.push('today');
    if(isFuture) classes.push('future');
    if(entries.length) classes.push('has-entries');

    const typeColors = {goal:'#c47a5a', 'goal-task':'#b89860', daytask:'#5a6b4f', habit:'#8a9a7b', diary:'#7a6b8a'};
    const shownTypes = [...new Set(entries.map(e=>e.type))].slice(0,4);
    const dotsHtml = shownTypes.map(t => `<div class="dot" style="background:${typeColors[t]||'#a89f95'}"></div>`).join('');
    const countHtml = entries.length > 4 ? `<div class="dot-count">+${entries.length-4}</div>` : '';

    daysHtml += `<div class="${classes.join(' ')}" data-day="${dk}" onclick="openDayEntries('${dk}')">${d}${dotsHtml?`<div class="dots">${dotsHtml}</div>`:''}${countHtml}</div>`;
  }

  const filters = [
    {key:'all', label:'Все'},
    {key:'goals', label:'Цели'},
    {key:'daytasks', label:'Задачи'},
    {key:'habits', label:'Привычки'},
    {key:'diary', label:'Дневник'}
  ];

  container.innerHTML = `
    <div class="goals-calendar">
      <h4><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg> Календарь</h4>
      <div class="calendar-filters">
        ${filters.map(f => `<button class="cal-filter ${calendarFilter===f.key?'on':''}" data-cf="${f.key}">${f.label}</button>`).join('')}
      </div>
      <div class="goals-cal-head">
        <div class="goals-cal-nav"><button onclick="changeGoalsMonth(-1)">‹</button></div>
        <div class="goals-cal-title">${monthNames[month]} ${year}</div>
        <div class="goals-cal-nav"><button onclick="changeGoalsMonth(1)">›</button></div>
      </div>
      <div class="goals-cal-weekdays"><div>Пн</div><div>Вт</div><div>Ср</div><div>Чт</div><div>Пт</div><div>Сб</div><div>Вс</div></div>
      <div class="goals-cal-days">${daysHtml}</div>
      <div class="goals-cal-legend">
        <span><span class="cdot" style="background:#c47a5a"></span>Цель</span>
        <span><span class="cdot" style="background:#b89860"></span>Задача цели</span>
        <span><span class="cdot" style="background:#5a6b4f"></span>Задача дня</span>
        <span><span class="cdot" style="background:#8a9a7b"></span>Привычка</span>
        <span><span class="cdot" style="background:#7a6b8a"></span>Дневник</span>
      </div>
    </div>
  `;

  container.querySelectorAll('.cal-filter').forEach(btn => {
    btn.onclick = () => { calendarFilter = btn.dataset.cf; renderDayCalendar(); };
  });
}

window.changeGoalsMonth = (dir) => {
  goalsCalendarMonth.setMonth(goalsCalendarMonth.getMonth() + dir);
  renderDayCalendar();
};

window.openDayEntries = (dk) => {
  const entries = [];
  const typeLabels = {goal:'Цель', 'goal-task':'Задача цели', daytask:'Задача дня', habit:'Привычка', diary:'Дневник'};
  const typeColors = {goal:'#c47a5a', 'goal-task':'#b89860', daytask:'#5a6b4f', habit:'#8a9a7b', diary:'#7a6b8a'};

  S.goals.forEach(g => {
    if(g.deadline === dk) entries.push({type:'goal', label:`Цель: ${g.text}`, data:g, color:typeColors.goal});
    (g.tasks||[]).forEach(t => {
      if(t.deadline === dk) entries.push({type:'goal-task', label:`Задача: ${t.text} (${g.text})`, data:{...t, goalId:g.id}, color:typeColors['goal-task']});
    });
  });

  (S.dayTasks[dk]||[]).forEach(t => {
    entries.push({type:'daytask', label:`Задача: ${t.text}`, data:t, color:typeColors.daytask});
  });

  S.habits.forEach(h => {
    if((h.completedDates||[]).includes(dk)){
      const s = SECTORS.find(x=>x.id===h.sect);
      entries.push({type:'habit', label:`${h.text}${s?' ('+s.n+')':''}`, data:h, color:typeColors.habit});
    }
  });

  S.diary.forEach(e => {
    if(dateKey(new Date(e.date)) === dk){
      entries.push({type:'diary', label:`Запись: ${(e.insights||'').slice(0,40)}${(e.insights||'').length>40?'...':''}`, data:e, color:typeColors.diary});
    }
  });

  const dateFormatted = new Date(dk+'T00:00:00').toLocaleDateString('ru-RU', {day:'numeric', month:'long', year:'numeric'});

  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${dateFormatted}</h3>
    <p class="hint" style="margin-bottom:14px">${entries.length} ${entries.length===1?'запись':entries.length<5?'записи':'записей'} за этот день</p>
    ${entries.length ? entries.map((e, i) => `
      <div class="day-entry-item" style="border-left:3px solid ${e.color};padding:10px 12px;margin-bottom:8px;background:var(--bg);border-radius:0 10px 10px 0">
        <div style="font-size:var(--font-tiny);color:${e.color};font-weight:600;text-transform:uppercase;letter-spacing:.06em;margin-bottom:4px">${e.type==='goal'?'Цель':e.type==='goal-task'?'Задача цели':e.type==='daytask'?'Задача дня':e.type==='habit'?'Привычка':'Дневник'}</div>
        <div style="font-size:var(--font-body-sm);color:var(--ink);margin-bottom:8px">${e.label}</div>
        <button class="btn sm" onclick="openEntryFromCalendar('${e.type}','${e.data.id||e.data.goalId||''}','${dk}')" style="width:auto;padding:4px 10px;font-size:var(--font-tiny)">Открыть</button>
      </div>
    `).join('') : '<div class="card empty"><p>Нет записей за этот день</p></div>'}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn ghost" onclick="closeModal()">Закрыть</button>
    </div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
};

window.openEntryFromCalendar = (type, id, dk) => {
  closeModal();
  if(type === 'diary'){
    openEditDiaryEntry(id);
  } else if(type === 'goal-task'){
    const entry = S.dayTasks[dk]?.find(t => t.id === id);
    if(entry) openEditDayTask(entry.id);
    else {
      S.goals.forEach(g => {
        const t = (g.tasks||[]).find(x => x.id === id);
        if(t) openEditGoalTask(g.id, id);
      });
    }
  } else if(type === 'daytask'){
    openEditDayTask(id);
  } else if(type === 'goal'){
    openEditGoalModal(id);
  } else if(type === 'habit'){
    openEditHabitModal(id);
  }
};

// ===== ТРЕКЕР =====
function getTodayProgress(){ const today = getTodayKey(); const done = S.habits.filter(h => h.completedDates.includes(today)).length; const total = S.habits.length; return { done, total, pct: total ? Math.round(done/total*100) : 0 }; }
function getWeekGrid(){ const days = []; const dayNames = ['Вс','Пн','Вт','Ср','Чт','Пт','Сб']; for(let i=6;i>=0;i--){ const d = new Date(); d.setDate(d.getDate()-i); days.push({ key: dateKey(d), label: dayNames[d.getDay()], isToday: i === 0 }); } return days; }
function getPerfectDaysCount(){ let count = 0; for(let i=0;i<30;i++){ const dk = getDayKey(-i); if(S.habits.length > 0 && S.habits.every(h => h.completedDates.includes(dk))) count++; } return count; }

function toggleHabitToday(habitId){
  const h = S.habits.find(x => x.id === habitId);
  if(!h) return;
  const today = getTodayKey();
  const idx = h.completedDates.indexOf(today);
  if(idx >= 0){ h.completedDates.splice(idx, 1); }
  else { h.completedDates.push(today); if(h.frozen){ h.frozen = false; h.frozenUntil = null; } }
  recalcStreak(h); checkPerfectDay(); save(); renderDayToday();
}
function toggleHabitOnDate(habitId, dayKey){
  const h = S.habits.find(x => x.id === habitId);
  if(!h) return;
  const idx = h.completedDates.indexOf(dayKey);
  if(idx >= 0){ h.completedDates.splice(idx, 1); } else { h.completedDates.push(dayKey); }
  recalcStreak(h); save(); renderDayToday();
}
function recalcStreak(h){
  let streak = 0;
  const today = new Date(); today.setHours(0,0,0,0);
  let d = new Date(today);
  if(!h.completedDates.includes(dateKey(d))){ d.setDate(d.getDate()-1); }
  while(true){ const dk = dateKey(d); if(h.completedDates.includes(dk)){ streak++; d.setDate(d.getDate()-1); } else break; if(streak > 1000) break; }
  h.streak = streak;
  if(streak > (h.bestStreak || 0)) h.bestStreak = streak;
}
function checkPerfectDay(){
  const today = getTodayKey();
  if(S.habits.length === 0) return;
  const allDone = S.habits.every(h => h.completedDates.includes(today));
  if(!allDone) return;
  if(!S.rewards) S.rewards = [];
  if(S.rewards.some(r => r.perfectDay === today)) return;
  S.rewards.push({ id: 'r' + Date.now(), date: Date.now(), text: 'Идеальный день — все привычки выполнены', perfectDay: today });
}

// ===== ПЛАН =====
function renderPlan(){renderActions();renderHabits();renderGoals();renderWishes();}
function renderActions(){
  document.getElementById('actionSect').innerHTML=SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('');
  document.getElementById('actionCount').textContent=S.actions.length;
  document.getElementById('actionList').innerHTML=S.actions.length?S.actions.map(a=>{
    const s=SECTORS.find(x=>x.id===a.sect);const fuel=determineFuel(a);
    return `<div class="item"><div class="item-head"><div style="width:28px;color:var(--ink-soft)">${icon(s?s.ic:'leaf')}</div><div class="item-grow"><div class="item-text">${a.text}<span class="fuel-badge fuel-${fuel}">${FUEL_LABELS[fuel]}</span></div><div class="item-meta">${s?s.n:''} · ${a.pleasant?'Приятное (+1)':'Неприятное (−1)'} · ${a.active?'Активное':'Пассивное'} · ${a.social?'Социальное':'Индивидуальное'}</div></div></div><div class="item-actions"><button class="item-btn" data-edit-action="${a.id}">Редактировать</button><button class="item-btn" data-del-action="${a.id}" style="color:#7a6b8a">Удалить</button></div></div>`;
  }).join(''):'<div class="card empty"><h3>Нет действий</h3><p>Добавьте регулярные действия</p></div>';
  document.querySelectorAll('[data-edit-action]').forEach(b=>b.onclick=()=>openEditActionModal(b.dataset.editAction));
  document.querySelectorAll('[data-del-action]').forEach(b=>b.onclick=()=>{const id=b.dataset.delAction;if(confirm('Удалить?')){S.actions=S.actions.filter(x=>x.id!==id);save();renderActions();renderState();}});
}
function openEditActionModal(actionId){
  const a = S.actions.find(x => x.id === actionId);
  if(!a) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать действие</h3>
    <label class="hint">Текст</label>
    <input id="editActionText" value="${a.text.replace(/"/g,'&quot;')}" style="margin:6px 0 10px">
    <label class="hint">Сфера</label>
    <select id="editActionSect" style="margin-bottom:12px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===a.sect?'selected':''}>${s.n}</option>`).join('')}</select>
    <div class="hint" style="margin-bottom:6px">Приятное / Неприятное</div>
    <div class="toggle-group" id="editPleasantToggle"><button class="${a.pleasant?'on':''}" data-val="true">Приятное (+1)</button><button class="${!a.pleasant?'on':''}" data-val="false">Неприятное (−1)</button></div>
    <div class="hint" style="margin:10px 0 6px">Активное / Пассивное</div>
    <div class="toggle-group" id="editActiveToggle"><button class="${a.active?'on':''}" data-val="true">Активное</button><button class="${!a.active?'on':''}" data-val="false">Пассивное</button></div>
    <div class="hint" style="margin:10px 0 6px">Индивидуальное / Социальное</div>
    <div class="toggle-group" id="editSocialToggle"><button class="${!a.social?'on':''}" data-val="false">Индивидуальное</button><button class="${a.social?'on':''}" data-val="true">Социальное</button></div>
    <div class="modal-actions" style="margin-top:16px"><button class="btn" onclick="saveEditAction('${a.id}')">Сохранить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#editPleasantToggle button, #editActiveToggle button, #editSocialToggle button').forEach(btn => { btn.onclick = () => { const group = btn.parentElement; group.querySelectorAll('button').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });
}
function saveEditAction(actionId){
  const a = S.actions.find(x => x.id === actionId);
  if(!a) return;
  const text = document.getElementById('editActionText').value.trim();
  if(!text){alert('Введи текст');return;}
  a.text = text; a.sect = document.getElementById('editActionSect').value; a.pleasant = document.querySelector('#editPleasantToggle button.on').dataset.val === 'true'; a.active = document.querySelector('#editActiveToggle button.on').dataset.val === 'true'; a.social = document.querySelector('#editSocialToggle button.on').dataset.val === 'true';
  save(); closeModal(); renderActions(); renderState();
}
document.getElementById('addActionBtn').onclick=()=>{const t=document.getElementById('actionText').value.trim();if(!t)return;const pleasant=document.querySelector('#pleasantToggle button.on').dataset.val==='true';const active=document.querySelector('#activeToggle button.on').dataset.val==='true';const social=document.querySelector('#socialToggle button.on').dataset.val==='true';S.actions.push({id:'a'+Date.now(),text:t,sect:document.getElementById('actionSect').value,pleasant,active,social});document.getElementById('actionText').value='';save();renderActions();renderState();};
document.querySelectorAll('.toggle-group').forEach(group=>{group.querySelectorAll('button').forEach(b=>b.onclick=()=>{group.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');});});

function renderHabits(){
  document.getElementById('habitSect').innerHTML=SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('');
  document.getElementById('habitList').innerHTML=S.habits.length?S.habits.map(h=>{const s=SECTORS.find(x=>x.id===h.sect);return `<div class="item"><div class="item-head"><div style="width:28px;color:var(--ink-soft)">${icon(s?s.ic:'leaf')}</div><div class="item-grow"><div class="item-text">${h.text}</div><div class="item-meta">${s?s.n:''} · <span style="display:inline-flex;align-items:center;gap:3px;vertical-align:middle">${STREAK_ICON} ${h.streak} дн.</span></div></div></div><div class="item-actions"><button class="item-btn" data-edit-habit="${h.id}">Редактировать</button><button class="item-btn" data-del-habit="${h.id}" style="color:#7a6b8a">Удалить</button></div></div>`;}).join(''):'<div class="card empty"><h3>Нет привычек</h3><p>Добавьте повторяющиеся действия</p></div>';
  document.querySelectorAll('[data-edit-habit]').forEach(b=>b.onclick=()=>openEditHabitModal(b.dataset.editHabit));
  document.querySelectorAll('[data-del-habit]').forEach(b=>b.onclick=()=>{const id=b.dataset.delHabit;if(confirm('Удалить?')){S.habits=S.habits.filter(x=>x.id!==id);save();renderHabits();renderDayToday();}});
}
function openEditHabitModal(habitId){
  const h = S.habits.find(x => x.id === habitId);
  if(!h) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать привычку</h3>
    <label class="hint">Текст</label>
    <input id="editHabitText" value="${h.text.replace(/"/g,'&quot;')}" style="margin:6px 0 10px">
    <label class="hint">Сфера</label>
    <select id="editHabitSect" style="margin-bottom:12px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===h.sect?'selected':''}>${s.n}</option>`).join('')}</select>
    <div class="modal-actions" style="margin-top:16px"><button class="btn" onclick="saveEditHabit('${h.id}')">Сохранить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
}
function saveEditHabit(habitId){
  const h = S.habits.find(x => x.id === habitId);
  if(!h) return;
  const text = document.getElementById('editHabitText').value.trim();
  if(!text){alert('Введи текст');return;}
  h.text = text; h.sect = document.getElementById('editHabitSect').value;
  save(); closeModal(); renderHabits(); renderDayToday();
}
document.getElementById('addHabitBtn').onclick=()=>{const t=document.getElementById('habitText').value.trim();if(!t)return;S.habits.push({id:'h'+Date.now(),text:t,sect:document.getElementById('habitSect').value,streak:0,lastDone:'',completedDates:[],bestStreak:0});document.getElementById('habitText').value='';save();renderHabits();};

function renderGoals(){
  document.getElementById('goalSect').innerHTML=SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('');
  const goalList = document.getElementById('goalList');
  goalList.innerHTML = S.goals.length ? S.goals.map(g=>{
    const s=SECTORS.find(x=>x.id===g.sect);
    const tasks = g.tasks || [];
    const tasksHtml = tasks.length ? `
      <div class="goal-tasks">
        ${tasks.map(t => `
          <div class="goal-task ${t.done?'done':''}">
            <div class="goal-task-check ${t.done?'done':''}" onclick="toggleGoalTask('${g.id}','${t.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>
            </div>
            <div class="goal-task-text" onclick="openEditGoalTask('${g.id}','${t.id}')">${t.text}</div>
            ${t.deadline ? `<span class="goal-task-deadline">до ${t.deadline}</span>` : ''}
            <button class="goal-task-edit" onclick="openEditGoalTask('${g.id}','${t.id}')">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
            </button>
          </div>
        `).join('')}
      </div>
    ` : '';

    return `<div class="item">
      <div class="item-head">
        <div style="width:28px;color:var(--ink-soft)">${icon(s?s.ic:'leaf')}</div>
        <div class="item-grow">
          <div class="item-text">${g.text}</div>
          <div class="item-meta">${s?s.n:''} · ${g.progress||0}% · до ${g.deadline||'—'}${tasks.length ? ` · ${tasks.filter(t=>t.done).length}/${tasks.length} задач` : ''}</div>
        </div>
      </div>
      ${tasksHtml}
      <div class="item-actions">
        <button class="item-btn" onclick="openAddSubgoal('${g.id}')">+ Подцель</button>
        <button class="item-btn" onclick="openAddGoalTask('${g.id}')">+ Задача</button>
        <button class="item-btn" data-edit-goal="${g.id}">Редактировать</button>
        <button class="item-btn" data-del-goal="${g.id}" style="color:#7a6b8a">Удалить</button>
      </div>
    </div>`;
  }).join('') : '<div class="card empty"><h3>Нет целей</h3><p>Оформите желания в цели</p></div>';
  goalList.onclick = (e) => {
    const editBtn = e.target.closest('[data-edit-goal]');
    const delBtn = e.target.closest('[data-del-goal]');
    if(editBtn){ openEditGoalModal(editBtn.dataset.editGoal); }
    if(delBtn){ const id = delBtn.dataset.delGoal; if(confirm('Удалить цель?')){ S.goals = S.goals.filter(x => x.id !== id); save(); renderGoals(); } }
  };
}
function openEditGoalModal(goalId){
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать цель</h3>
    <div class="modal-field"><label class="hint">Текст цели</label><input id="editGoalText" value="${g.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
    <div class="modal-field"><label class="hint">Сфера</label><select id="editGoalSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===g.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
    <div class="modal-field"><label class="hint">Дедлайн</label><input id="editGoalDeadline" type="date" value="${g.deadline||''}" style="margin-top:6px"></div>
    <div class="modal-field"><label class="hint">Критерий достижения</label><textarea id="editGoalCriterion" style="margin-top:6px">${g.criterion||''}</textarea></div>
    <div class="modal-field"><label class="hint">Приоритет</label><select id="editGoalPriority" style="margin-top:6px">
      <option value="low" ${g.priority==='low'?'selected':''}>Низкий</option>
      <option value="medium" ${g.priority==='medium'?'selected':''}>Средний</option>
      <option value="high" ${g.priority==='high'?'selected':''}>Высокий</option>
    </select></div>
    <div class="modal-field"><label class="hint">Прогресс: <span id="editGoalProgressVal">${g.progress||0}</span>%</label><input id="editGoalProgress" type="range" min="0" max="100" value="${g.progress||0}" style="margin-top:6px;width:100%"></div>
    <div class="modal-actions" style="margin-top:16px"><button class="btn" onclick="saveEditGoal('${g.id}')">Сохранить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.getElementById('editGoalProgress').addEventListener('input', (e) => { document.getElementById('editGoalProgressVal').textContent = e.target.value; });
}
window.saveEditGoal = (goalId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const text = document.getElementById('editGoalText').value.trim();
  if(!text){alert('Введи текст цели');return;}
  g.text = text; g.sect = document.getElementById('editGoalSect').value; g.deadline = document.getElementById('editGoalDeadline').value; g.criterion = document.getElementById('editGoalCriterion').value.trim(); g.priority = document.getElementById('editGoalPriority').value; g.progress = parseInt(document.getElementById('editGoalProgress').value) || 0;
  save(); closeModal(); renderGoals();
};
document.getElementById('addGoalBtn').onclick=()=>{const t=document.getElementById('goalText').value.trim();if(!t)return;S.goals.push({id:'g'+Date.now(),text:t,sect:document.getElementById('goalSect').value,deadline:document.getElementById('goalDeadline').value,criterion:document.getElementById('goalCriterion').value,progress:0,priority:'medium',subgoals:[],tasks:[],createdAt:Date.now(),completedAt:null});document.getElementById('goalText').value='';document.getElementById('goalDeadline').value='';document.getElementById('goalCriterion').value='';save();renderGoals();};

window.openAddSubgoal = (goalId) => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новая подцель</h3>
    <div class="modal-field">
      <label class="hint">Текст подцели</label>
      <input id="subgoalText" placeholder="Промежуточный результат" style="margin-top:6px">
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="addSubgoal('${goalId}')">Добавить</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.addSubgoal = (goalId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const text = document.getElementById('subgoalText').value.trim();
  if(!text){ alert('Введи текст подцели'); return; }
  if(!g.subgoals) g.subgoals = [];
  g.subgoals.push({id:'sg'+Date.now(), text, progress:0, tasks:[]});
  save();
  closeModal();
  renderGoals();
  renderDayTree();
};

window.openAddGoalTask = (goalId) => {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новая задача</h3>
    <div class="modal-field">
      <label class="hint">Текст задачи</label>
      <input id="goalTaskText" placeholder="Что нужно сделать?" style="margin-top:6px">
    </div>
    <div class="modal-field">
      <label class="hint">Дедлайн (опционально)</label>
      <input id="goalTaskDeadline" type="date" style="margin-top:6px">
    </div>
    <div class="modal-field">
      <label class="hint">Приоритет</label>
      <select id="goalTaskPriority" style="margin-top:6px">
        <option value="low">Низкий</option>
        <option value="medium" selected>Средний</option>
        <option value="high">Высокий</option>
      </select>
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="addGoalTask('${goalId}')">Добавить</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.addGoalTask = (goalId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const text = document.getElementById('goalTaskText').value.trim();
  if(!text){ alert('Введи текст задачи'); return; }
  const deadline = document.getElementById('goalTaskDeadline').value;
  const priority = document.getElementById('goalTaskPriority').value;
  if(!g.tasks) g.tasks = [];
  g.tasks.push({
    id: 'gt' + Date.now(),
    text: text,
    done: false,
    deadline: deadline,
    priority: priority
  });
  recalcGoalProgress(goalId);
  save();
  closeModal();
  renderGoals();
  renderDayTree();
};

window.openEditGoalTask = (goalId, taskId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const task = (g.tasks || []).find(t => t.id === taskId);
  if(!task) return;
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Редактировать задачу</h3>
    <div class="modal-field">
      <label class="hint">Текст</label>
      <input id="editGoalTaskText" value="${task.text.replace(/"/g,'&quot;')}" style="margin-top:6px">
    </div>
    <div class="modal-field">
      <label class="hint">Дедлайн</label>
      <input id="editGoalTaskDeadline" type="date" value="${task.deadline||''}" style="margin-top:6px">
    </div>
    <div class="modal-field">
      <label class="hint">Приоритет</label>
      <select id="editGoalTaskPriority" style="margin-top:6px">
        <option value="low" ${task.priority==='low'?'selected':''}>Низкий</option>
        <option value="medium" ${task.priority==='medium'?'selected':''}>Средний</option>
        <option value="high" ${task.priority==='high'?'selected':''}>Высокий</option>
      </select>
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveGoalTask('${goalId}','${taskId}')">Сохранить</button>
      <button class="btn ghost" onclick="deleteGoalTask('${goalId}','${taskId}')">Удалить</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.saveGoalTask = (goalId, taskId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const task = g.tasks.find(t => t.id === taskId);
  if(!task) return;
  const text = document.getElementById('editGoalTaskText').value.trim();
  if(!text){ alert('Введи текст'); return; }
  task.text = text;
  task.deadline = document.getElementById('editGoalTaskDeadline').value;
  task.priority = document.getElementById('editGoalTaskPriority').value;
  recalcGoalProgress(goalId);
  save();
  closeModal();
  renderGoals();
  renderDayTree();
};

window.deleteGoalTask = (goalId, taskId) => {
  if(!confirm('Удалить задачу?')) return;
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  g.tasks = (g.tasks || []).filter(t => t.id !== taskId);
  recalcGoalProgress(goalId);
  save();
  closeModal();
  renderGoals();
  renderDayTree();
};

window.toggleGoalTask = (goalId, taskId) => {
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const task = (g.tasks || []).find(t => t.id === taskId);
  if(!task) return;
  task.done = !task.done;
  recalcGoalProgress(goalId);
  save();
  renderGoals();
  renderDayTree();
};

function recalcGoalProgress(goalId){
  const g = S.goals.find(x => x.id === goalId);
  if(!g) return;
  const tasks = g.tasks || [];
  const subgoals = g.subgoals || [];
  let total = 0, count = 0;
  if(tasks.length){
    const done = tasks.filter(t => t.done).length;
    total += (done / tasks.length) * 100;
    count++;
  }
  if(subgoals.length){
    const avg = subgoals.reduce((sum, sg) => sum + (sg.progress || 0), 0) / subgoals.length;
    total += avg;
    count++;
  }
  if(count > 0){
    g.progress = Math.round(total / count);
  }
}

function renderWishes(){
  document.getElementById('wishSect').innerHTML=SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('');
  document.getElementById('wishCount').textContent=S.wishes.length;
  document.getElementById('wishList').innerHTML=S.wishes.length?S.wishes.map(w=>{const s=SECTORS.find(x=>x.id===w.sect);return `<div class="item"><div class="item-head"><div style="width:28px;color:var(--ink-soft)">${icon(s?s.ic:'leaf')}</div><div class="item-grow"><div class="item-text">${w.text}</div><div class="item-meta">${s?s.n:''} · ${w.status==='fulfilled'?'Исполнено':w.status==='goal'?'В цели':'Мечта'}</div></div></div><div class="item-actions"><button class="item-btn" data-edit-wish="${w.id}">Редактировать</button><button class="item-btn" data-del-wish="${w.id}" style="color:#7a6b8a">Удалить</button></div></div>`;}).join(''):'<div class="card empty"><h3>Нет желаний</h3><p>Добавьте сырые мысли</p></div>';
  document.querySelectorAll('[data-edit-wish]').forEach(b=>b.onclick=()=>openEditWishModal(b.dataset.editWish));
  document.querySelectorAll('[data-del-wish]').forEach(b=>b.onclick=()=>{const id=b.dataset.delWish;if(confirm('Удалить?')){S.wishes=S.wishes.filter(x=>x.id!==id);save();renderWishes();renderWishMap();}});
}
document.getElementById('addWishBtn').onclick=()=>{const t=document.getElementById('wishText').value.trim();if(!t)return;S.wishes.push({id:'w'+Date.now(),text:t,sect:document.getElementById('wishSect').value,status:'active',createdAt:Date.now(),note:'',maslowLevel:null});document.getElementById('wishText').value='';save();renderWishes();renderWishMap();};

// ===== ПРОГРАММЫ =====
function renderPrograms(){
  if(curSub.programs === 'quests') renderQuests();
  if(curSub.programs === 'modules') renderModules();
  if(curSub.programs === 'practices') renderPractices();
}
function questDoneCount(q){ const p = S.questProgress[q.id] || {}; return q.steps.filter(st => p[st.num]).length; }
function renderQuests(){
  const c = document.getElementById('progQuests');
  const hero = `<div class="tips-hero"><div class="th-icon">${ROUTE_ICON}</div><div><h3>Квесты</h3><p>Пошаговые маршруты задач. Тапните квест — откроется список шагов</p></div><button class="help-btn dark" onclick="showOnb('quests')">?</button></div>`;
  const cards = QUESTS.map(q => {
    const locked = !canView(q);
    const done = questDoneCount(q);
    const pct = Math.round(done / q.steps.length * 100);
    return `<div class="quest-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('program')`:`openQuest('${q.id}')`}">
      <div class="quest-ic">${ROUTE_ICON}</div>
      <div class="quest-meta">
        <div class="quest-title">${q.title}</div>
        <div class="quest-desc">${q.description}</div>
        <div class="quest-steps-count"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>${done} из ${q.steps.length} шагов</div>
        <div class="quest-progress"><div class="quest-progress-fill" style="width:${pct}%"></div></div>
      </div>
      ${locked ? '<span class="quest-badge pro">PRO</span>' : ''}
    </div>`;
  }).join('');
  c.innerHTML = hero + cards;
}
function openQuest(id){
  const q = QUESTS.find(x => x.id === id);
  if(!q) return;
  if(!canView(q)) { showPaywallModal('program'); return; }
  currentQuest = id;
  document.getElementById('guideTopTitle').textContent = 'Квест';
  const p = S.questProgress[id] || {};
  const stepsHtml = q.steps.map(st => {
    const done = !!p[st.num];
    return `<div class="guide-step ${done?'qstep-done':''}">
      <div class="qstep-check ${done?'done':''}" data-qstep="${st.num}" style="background:${done?'var(--accent)':'var(--card)'};border-color:${done?'var(--accent)':'var(--accent-light)'};color:${done?'#fff':'var(--accent-soft)'}">${done ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style="stroke:#fff"><path d="M20 6L9 17l-5-5"/></svg>' : st.num}</div>
      <div class="guide-step-body">
        <div class="guide-step-title">${st.title}</div>
        <div class="guide-step-text">${st.task}</div>
      </div>
    </div>`;
  }).join('');
  const done = questDoneCount(q);
  document.getElementById('guideBody').innerHTML = `
    <div class="guide-hero">
      <div class="guide-hero-top"><span class="guide-hero-cat">Квест</span><span class="guide-hero-time">${done} из ${q.steps.length}</span></div>
      <div class="guide-hero-ic">${ROUTE_ICON}</div>
      <h2>${q.title}</h2>
      <p>${q.description}</p>
    </div>
    <div class="guide-section-title">Шаги квеста</div>
    <p class="hint" style="margin:-6px 0 12px">Тапни кружок — отметить шаг выполненным. Пройденные зачёркиваются.</p>
    ${stepsHtml}`;
  document.getElementById('guideOverlay').classList.add('on');
  document.getElementById('guideOverlay').scrollTop = 0;
  document.querySelectorAll('#guideBody .qstep-check').forEach(el => {
    el.onclick = () => toggleQuestStep(id, parseInt(el.dataset.qstep));
  });
}
function toggleQuestStep(qid, num){
  if(!S.questProgress) S.questProgress = {};
  const p = S.questProgress[qid] = S.questProgress[qid] || {};
  p[num] = !p[num];
  save();
  if(currentQuest === qid) openQuest(qid);
  renderQuests();
}
function renderModules() {
  const c = document.getElementById('progModules');
  const hero = `<div class="tips-hero"><div class="th-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div><div><h3>Модули</h3><p>Большие темы программы наставника. Здесь полные тексты и материалы</p></div><button class="help-btn dark" onclick="showOnb('modules')">?</button></div>`;
  const cards = MODULES.map(m => {
    const locked = !canViewPremium(m);
    const label = m.isLibrary ? iconSvg('bookOpen', 20) : m.n;
    return `<div class="module-item ${locked?'locked':''}" onclick="${locked?`showPaywallModal('modules')`:`openModule('${m.n}')`}">
      <div class="module-num">${label}</div>
      <div class="module-info"><div class="module-title">${m.t}</div><div class="module-desc">${m.d}</div></div>
      ${locked ? '<span class="module-badge pro">Premium</span>' : ''}
    </div>`;
  }).join('');
  c.innerHTML = hero + cards;
}
function openModule(n){
  const nn = parseInt(n, 10);
  const m = MODULES.find(x => x.n === nn);
  if(!m) return;
  if(!canViewPremium(m)) { showPaywallModal('modules'); return; }
  document.getElementById('guideTopTitle').textContent = 'Модуль';
  const hasLink = !!m.link;
  const openBtn = hasLink
    ? `<button class="guide-cta" onclick="window.open('${m.link}','_blank')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14L21 3"/></svg>Открыть на платформе</button>`
    : `<div class="card empty" style="margin-top:8px"><div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div><h3>Модуль готовится</h3><p>Ссылка на этот модуль появится в ближайшее время.</p></div>`;
  const regBox = hasLink ? `
    <div class="reg-box">
      <div class="reg-box-title">Как открыть модуль</div>
      <div class="reg-step"><span class="rn">1</span><span>Нажми «Открыть на платформе» — откроется wiki-страница наставника.</span></div>
      <div class="reg-step"><span class="rn">2</span><span>Если доступ не открылся, напиши в бот <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft);font-weight:600">@romanistkasecret_bot</a> или на почту <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft);font-weight:600">romanistka.secret@yandex.ru</a> фразу: «Хочу бесплатный доступ к Платформе».</span></div>
      <div class="reg-step"><span class="rn">3</span><span>После получения доступа модуль и Библиотека откроются автоматически.</span></div>
    </div>` : '';
  document.getElementById('guideBody').innerHTML = `
    <div class="guide-hero">
      <div class="guide-hero-top"><span class="guide-hero-cat">${m.isLibrary ? 'Материалы' : 'Модуль ' + m.n}</span><span class="guide-hero-time">Тема</span></div>
      <h2>${m.t}</h2>
      <p>${m.d}</p>
    </div>
    <div class="guide-section-title">О модуле</div>
    <div class="guide-step"><div class="guide-step-body"><div class="guide-step-text" style="margin-bottom:0">${m.text}</div></div></div>
    ${regBox}
    ${openBtn}`;
  document.getElementById('guideOverlay').classList.add('on');
  document.getElementById('guideOverlay').scrollTop = 0;
}

// ===== ПРАКТИКИ =====
function renderPractices(){
  const c = document.getElementById('progPractices');
  const hero = `<div class="tips-hero"><div class="th-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div><div><h3>Практики</h3><p>Глубокая работа с собой: анализ решений, поиск корневых причин, работа с потребностями</p></div><button class="help-btn dark" onclick="showOnb('practices')">?</button></div>`;

  const cards = PRACTICES.map(p => {
    const locked = !canView(p);
    const badge = locked ? (p.requiredPlan === 'pro' ? 'pro' : 'premium') : '';
    const badgeText = locked ? (p.requiredPlan === 'pro' ? 'PRO' : 'Premium') : '';
    return `<div class="practice-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('diag')`:`openPractice('${p.id}')`}">
      <div class="practice-card-head">
        <div class="practice-card-ic">${p.iconSvg}</div>
        <div style="flex:1">
          <div class="practice-card-title">${p.title}</div>
          <div class="practice-card-desc">${p.desc}</div>
        </div>
        ${badge ? `<span class="practice-card-badge ${badge}">${badgeText}</span>` : ''}
      </div>
    </div>`;
  }).join('');

  c.innerHTML = hero + cards;
}

function openPractice(practiceId){
  const p = PRACTICES.find(x => x.id === practiceId);
  if(!p) return;
  if(!canView(p)) { showPaywallModal('diag'); return; }

  if(practiceId === 'descartes') return openDescartes();
  if(practiceId === 'why5') return openWhy5();
  if(practiceId === 'maslow') return openMaslowQuest();
}

// ===== ПРАКТИКА: КВЕСТ «ПУТЬ ВВЕРХ» =====
function openMaslowQuest(){
  document.getElementById('guideTopTitle').textContent = 'Путь вверх';
  const questId = 'maslow-quest';
  if(!S.questProgress[questId]) S.questProgress[questId] = { startedAt: Date.now(), levels: {} };
  const qp = S.questProgress[questId];

  // Считаем прогресс
  const totalLevels = MASLOW_LEVELS.length;
  const completedLevels = MASLOW_LEVELS.filter(lv => qp.levels[lv.key] && qp.levels[lv.key].completed).length;
  const progressPct = Math.round((completedLevels / totalLevels) * 100);

  let html = `
    <div class="maslow-quest-header">
      <h2>Путь вверх</h2>
      <p>7 уровней потребностей: от тела к духу. Пройди по каждому уровню — заполни желания, ожидания и действия.</p>
    </div>
    <div class="maslow-quest-progress">
      <div class="maslow-quest-progress-head">
        <div class="maslow-quest-progress-label">Прогресс</div>
        <div class="maslow-quest-progress-pct">${completedLevels} / ${totalLevels} · ${progressPct}%</div>
      </div>
      <div class="maslow-quest-progress-bar"><div class="maslow-quest-progress-fill" style="width:${progressPct}%"></div></div>
    </div>
  `;

  MASLOW_LEVELS.forEach((lv, idx) => {
    const levelData = qp.levels[lv.key] || {};
    const isCompleted = levelData.completed;
    const isFirstLevel = idx === 0;
    const isAccessible = isFirstLevel || isPremium() || isCompleted;
    const isCurrent = !isCompleted && isAccessible && (idx === 0 || qp.levels[MASLOW_LEVELS[idx-1].key]?.completed);

    html += `
      <div class="maslow-quest-level ${isCurrent?'current':''} ${isCompleted?'completed':''} ${!isAccessible?'locked-level':''}" 
           onclick="${!isAccessible ? `showPaywallModal('diag')` : `renderMaslowQuestStep(${idx})`}">
        <div class="maslow-quest-level-head">
          <div class="maslow-quest-level-num" style="background:${lv.color}">${idx+1}</div>
          <div class="maslow-quest-level-title">${lv.label}</div>
          ${isCompleted ? '<span style="color:var(--accent-soft);font-size:18px">✓</span>' : ''}
          ${!isAccessible ? '<span style="color:var(--ink-light);font-size:18px">🔒</span>' : ''}
        </div>
        <div class="maslow-quest-level-desc">${lv.desc}</div>
      </div>
    `;
  });

  if(completedLevels === totalLevels){
    html += renderMaslowDiagnosis();
  }

  html += `
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn ghost" onclick="closeGuide()">Закрыть</button>
    </div>
  `;

  document.getElementById('guideBody').innerHTML = html;
  document.getElementById('guideOverlay').classList.add('on');
  document.getElementById('guideOverlay').scrollTop = 0;
}

window.renderMaslowQuestStep = (levelIdx) => {
  currentMaslowStep = levelIdx;
  const lv = MASLOW_LEVELS[levelIdx];
  const questId = 'maslow-quest';
  const qp = S.questProgress[questId] || { levels: {} };
  const levelData = qp.levels[lv.key] || {};

  const html = `
    <div class="guide-hero" style="background:linear-gradient(135deg,${lv.color},${lv.color}dd)">
      <div class="guide-hero-top">
        <span class="guide-hero-cat">Уровень ${levelIdx+1} из ${MASLOW_LEVELS.length}</span>
        <span class="guide-hero-time">${iconSvg(lv.icon, 14)} ${lv.label}</span>
      </div>
      <h2>${lv.label}</h2>
      <p>${lv.desc}</p>
    </div>

    <div class="guide-section-title">Шаг 1. Чего я хочу на этом уровне?</div>
    <p class="hint" style="margin:-6px 0 12px">${lv.wantPrompt}</p>
    <div class="card" style="margin-bottom:14px">
      <textarea id="mq-want" placeholder="Запиши 1-3 желания..." style="min-height:80px">${levelData.want || ''}</textarea>
      <button class="btn sm" onclick="addMaslowWish(${levelIdx})" style="margin-top:8px;width:auto">+ Добавить как желание</button>
    </div>

    <div class="guide-section-title">Шаг 2. Чего я жду от других?</div>
    <p class="hint" style="margin:-6px 0 12px">${lv.expectPrompt}</p>
    <div class="card" style="margin-bottom:14px">
      <textarea id="mq-expect" placeholder="Чего я жду от других / мира на этом уровне?" style="min-height:80px">${levelData.expect || ''}</textarea>
    </div>

    <div class="guide-section-title">Шаг 3. Как я дам это себе сама?</div>
    <p class="hint" style="margin:-6px 0 12px">${lv.givePrompt}</p>
    <div class="card" style="margin-bottom:14px">
      <textarea id="mq-give" placeholder="Как я могу дать это себе сама?" style="min-height:80px">${levelData.give || ''}</textarea>
    </div>

    <div class="guide-section-title">Самооценка уровня</div>
    <p class="hint" style="margin:-6px 0 12px">${lv.scaleQuestion}</p>
    <div class="card" style="margin-bottom:14px">
      <div class="maslow-quest-scale">
        ${[1,2,3,4,5,6,7,8,9,10].map(n => `<button class="${getMoodClass(n)} ${levelData.scale===n?'on':''}" data-scale="${n}" onclick="selectMaslowScale(${n})">${n}</button>`).join('')}
      </div>
    </div>

    <div class="guide-section-title">Рефлексия перехода</div>
    <p class="hint" style="margin:-6px 0 12px">Что ты поняла о себе на этом уровне?</p>
    <div class="card" style="margin-bottom:14px">
      <textarea id="mq-reflection" placeholder="Моя рефлексия..." style="min-height:80px">${levelData.reflection || ''}</textarea>
    </div>

    <div class="modal-actions" style="margin-top:16px">
      <button class="btn ghost" onclick="closeGuide()">← Назад к пирамиде</button>
      <button class="btn" onclick="saveMaslowQuestStep(${levelIdx})">${levelIdx < MASLOW_LEVELS.length - 1 ? 'Сохранить и дальше ↑' : 'Завершить квест'}</button>
    </div>
  `;

  document.getElementById('guideBody').innerHTML = html;
  document.getElementById('guideOverlay').scrollTop = 0;
};

window.selectMaslowScale = (n) => {
  document.querySelectorAll('.maslow-quest-scale button').forEach(b => b.classList.remove('on'));
  document.querySelector(`.maslow-quest-scale button[data-scale="${n}"]`).classList.add('on');
};

window.addMaslowWish = (levelIdx) => {
  const lv = MASLOW_LEVELS[levelIdx];
  const text = document.getElementById('mq-want').value.trim().split('\n')[0];
  if(!text){ alert('Сначала запиши желание'); return; }
  S.wishes.push({
    id: 'w' + Date.now(),
    text: text,
    sect: 'grow',
    status: 'active',
    createdAt: Date.now(),
    note: '',
    maslowLevel: lv.key
  });
  save();
  alert('Желание добавлено в План → Желания с уровнем «' + lv.label + '»');
};

window.saveMaslowQuestStep = (levelIdx) => {
  const lv = MASLOW_LEVELS[levelIdx];
  const questId = 'maslow-quest';
  if(!S.questProgress[questId]) S.questProgress[questId] = { startedAt: Date.now(), levels: {} };
  const qp = S.questProgress[questId];

  const want = document.getElementById('mq-want').value.trim();
  const expect = document.getElementById('mq-expect').value.trim();
  const give = document.getElementById('mq-give').value.trim();
  const scaleBtn = document.querySelector('.maslow-quest-scale button.on');
  const scale = scaleBtn ? parseInt(scaleBtn.dataset.scale) : null;
  const reflection = document.getElementById('mq-reflection').value.trim();

  if(!want || !expect || !give){
    if(!confirm('Не все шаги заполнены. Сохранить как есть?')) return;
  }

  qp.levels[lv.key] = {
    completed: true,
    completedAt: Date.now(),
    want, expect, give, scale, reflection
  };

  // Создаём запись в дневнике
  S.diary.push({
    id: 'd' + Date.now(),
    date: Date.now(),
    insights: `Уровень Маслоу «${lv.label}»:\nХочу: ${want}\nЖду от других: ${expect}\nДаю себе: ${give}`,
    problems: '',
    gratitude: '',
    rewards: '',
    mood: scale,
    s: 'grow',
    problemAnalysis: null,
    createdAt: Date.now(),
    sourceTool: 'maslow-quest',
    sourceData: { level: lv.key, levelLabel: lv.label }
  });

  save();

  if(levelIdx < MASLOW_LEVELS.length - 1){
    renderMaslowQuestStep(levelIdx + 1);
  } else {
    openMaslowQuest();
  }
};

function renderMaslowDiagnosis(){
  const questId = 'maslow-quest';
  const qp = S.questProgress[questId] || { levels: {} };

  const empty = MASLOW_LEVELS.filter(lv => !qp.levels[lv.key]);
  const stuck = MASLOW_LEVELS.filter(lv => {
    const d = qp.levels[lv.key];
    return d && d.scale && d.scale <= 4;
  });
  const strong = MASLOW_LEVELS.filter(lv => {
    const d = qp.levels[lv.key];
    return d && d.scale && d.scale >= 7;
  });

  let html = `<div class="maslow-quest-diagnosis">
    <h4>📊 Диагноз</h4>`;

  MASLOW_LEVELS.forEach(lv => {
    const d = qp.levels[lv.key];
    const scale = d ? d.scale : 0;
    const color = getMoodColor(scale);
    html += `
      <div class="maslow-quest-diagnosis-row">
        <div class="maslow-quest-diagnosis-dot" style="background:${lv.color}"></div>
        <div class="maslow-quest-diagnosis-label">${lv.label}</div>
        <div class="maslow-quest-diagnosis-bar"><div class="maslow-quest-diagnosis-fill" style="width:${scale*10}%;background:${color}"></div></div>
        <div class="maslow-quest-diagnosis-pct">${scale?scale+'/10':'—'}</div>
      </div>
    `;
  });

  if(strong.length){
    html += `<p style="margin-top:12px;font-size:var(--font-body-sm);color:var(--accent-soft)"><strong>Сила:</strong> ${strong.map(l=>l.label).join(', ')}</p>`;
  }
  if(stuck.length){
    html += `<p style="font-size:var(--font-body-sm);color:#c47a5a"><strong>Зона роста:</strong> ${stuck.map(l=>l.label).join(', ')}</p>`;
  }
  if(empty.length){
    html += `<p style="font-size:var(--font-body-sm);color:#7a6b8a"><strong>Не проработано:</strong> ${empty.map(l=>l.label).join(', ')}</p>`;
  }

  const recommendation = stuck.length ? stuck[0] : (empty.length ? empty[0] : null);
  if(recommendation){
    html += `<p style="margin-top:12px;font-size:var(--font-body-sm);color:var(--ink)"><strong>🎯 Рекомендация:</strong> Начни с уровня «${recommendation.label}» — ${recommendation.desc.toLowerCase()}.</p>`;
    html += `<button class="btn" onclick="createGoalFromMaslowRecommendation('${recommendation.key}')" style="margin-top:10px">Создать цель из рекомендации</button>`;
  }

  html += `</div>`;
  return html;
}

window.createGoalFromMaslowRecommendation = (levelKey) => {
  const lv = MASLOW_LEVELS.find(l => l.key === levelKey);
  if(!lv) return;
  const questId = 'maslow-quest';
  const levelData = S.questProgress[questId]?.levels[levelKey];
  const give = levelData?.give || `Проработать уровень «${lv.label}»`;
  S.goals.push({
    id: 'g' + Date.now(),
    text: give,
    sect: 'grow',
    deadline: '',
    criterion: '',
    progress: 0,
    priority: 'high',
    sourceTool: 'maslow-quest',
    sourceNote: `Уровень: ${lv.label} — ${lv.desc}`,
    subgoals: [],
    tasks: [],
    createdAt: Date.now(),
    completedAt: null
  });
  save();
  alert('Цель добавлена в раздел «План → Цели»');
  closeGuide();
  go('plan');
  document.querySelector('[data-s=goals]').click();
};

// ===== ДИАГНОСТИКА =====
function renderDiag() {
  const sub = curSub.diag || 'tests';
  if(!hasAccess('diag')) {
    document.getElementById('diagTests').innerHTML = showPaywall('diag', 'Диагностика', 'Тесты, отчёты и инструменты для глубокой работы с собой.');
    document.getElementById('diagTools').innerHTML = '';
    return;
  }
  if(sub === 'tests') { renderTests(); }
  else if(sub === 'tools') { renderTools(); }
}

// ===== ТЕСТЫ =====
function renderTests() {
  const c = document.getElementById('diagTests');
  const hero = `<div class="tips-hero"><div class="th-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></div><div><h3>Тесты</h3><p>Честный взгляд на своё состояние</p></div><button class="help-btn dark" onclick="showOnb('tests')">?</button></div>`;
  
  const r = S.testResults || {};
  const fmtD = d => new Date(d).toLocaleDateString('ru-RU');

  let burnoutRes = '';
  if (r.burnout) {
    const l = BURNOUT_LEVELS.find(x => r.burnout.score <= x.max);
    burnoutRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Результат: <b style="color:${l.color}">${l.label}</b> · ${fmtD(r.burnout.date)}</div>`;
  }
  let hormoneRes = '';
  if (r.hormone) {
    const info = HORMONE_RESULTS.find(x => x.label === r.hormone.label) || {};
    hormoneRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Результат: <b style="color:${info.color || '#4a9a8a'}">${r.hormone.label}</b> · ${fmtD(r.hormone.date)}</div>`;
  }
  let resourceRes = '';
  if (r.resource) {
    const l = RESOURCE_LEVELS.find(x => r.resource.score <= x.max);
    resourceRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Результат: <b style="color:${l.color}">${l.label}</b> · ${fmtD(r.resource.date)}</div>`;
  }

  const locked = !canView({isFree:false});

  c.innerHTML = hero + `
    <div class="test-card" onclick="startTest('burnout')">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/><path d="M9 18h6M10 22h4"/></svg></div>
      <div class="test-meta">
        <div class="test-title">Тест на выгорание</div>
        <div class="test-desc">10 вопросов · 3 минуты · покажет твой уровень энергии</div>
        ${burnoutRes}
      </div>
    </div>
    <div class="test-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('diag')`:`startTest('hormone')`}">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>
      <div class="test-meta">
        <div class="test-title">Тест на доминирующий гормон</div>
        <div class="test-desc">5 вопросов · покажет, какое топливо питает твою жизнь</div>
        ${hormoneRes}
      </div>
      ${locked ? '<span class="test-badge pro">PRO</span>' : ''}
    </div>
    <div class="test-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('diag')`:`startTest('resource')`}">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg></div>
      <div class="test-meta">
        <div class="test-title">Тест на уровень ресурса</div>
        <div class="test-desc">8 вопросов · тело, эмоции, мышление, дух</div>
        ${resourceRes}
      </div>
      ${locked ? '<span class="test-badge pro">PRO</span>' : ''}
    </div>`;
}

function startTest(testId) {
  if(!canView({isFree:false}) && testId !== 'burnout') { showPaywallModal('diag'); return; }
  currentTest = testId;
  currentQuestion = 0;
  testAnswers = [];
  renderTestQuestion();
}
function renderTestQuestion() {
  let q, total;
  if (currentTest === 'burnout') { q = BURNOUT_QUESTIONS[currentQuestion]; total = BURNOUT_QUESTIONS.length; }
  else if (currentTest === 'hormone') { q = HORMONE_QUESTIONS[currentQuestion]; total = HORMONE_QUESTIONS.length; }
  else if (currentTest === 'resource') { q = RESOURCE_QUESTIONS[currentQuestion]; total = RESOURCE_QUESTIONS.length; }
  
  const pct = ((currentQuestion) / total) * 100;
  const selected = testAnswers[currentQuestion];
  
  const testTitles = { burnout: 'Тест на выгорание', hormone: 'Тест на гормон', resource: 'Тест на ресурс' };
  document.getElementById('guideTopTitle').textContent = testTitles[currentTest] || 'Тест';
  
  document.getElementById('guideBody').innerHTML = `
    <div class="test-screen">
      <div class="test-progress"><div class="test-progress-fill" style="width:${pct}%"></div></div>
      <div class="test-qnum">Вопрос ${currentQuestion + 1} из ${total}</div>
      <div class="test-qtext">${q.q}</div>
      <div class="test-options">
        ${q.opts.map((o, i) => `<div class="test-option ${selected === i ? 'selected' : ''}" onclick="answerQuestion(${i})">${o.t}</div>`).join('')}
      </div>
      <div class="test-nav">
        ${currentQuestion > 0 ? '<button class="btn outline" onclick="prevQuestion()">← Назад</button>' : '<div style="flex:1"></div>'}
        <button class="btn" onclick="nextQuestion()" ${selected === undefined ? 'disabled style="opacity:.5;cursor:not-allowed"' : ''}>${currentQuestion === total - 1 ? 'Завершить' : 'Далее →'}</button>
      </div>
    </div>`;
  document.getElementById('guideOverlay').classList.add('on');
  document.getElementById('guideOverlay').scrollTop = 0;
}
function answerQuestion(i) { testAnswers[currentQuestion] = i; renderTestQuestion(); }
function nextQuestion() {
  if(testAnswers[currentQuestion] === undefined) return;
  const total = currentTest === 'burnout' ? BURNOUT_QUESTIONS.length : currentTest === 'hormone' ? HORMONE_QUESTIONS.length : RESOURCE_QUESTIONS.length;
  if(currentQuestion < total - 1) { currentQuestion++; renderTestQuestion(); }
  else { finishTest(); }
}
function prevQuestion() { if(currentQuestion > 0) { currentQuestion--; renderTestQuestion(); } }
function finishTest() {
  if (currentTest === 'burnout') {
    let score = 0;
    testAnswers.forEach((a, i) => { score += BURNOUT_QUESTIONS[i].opts[a].s; });
    const level = BURNOUT_LEVELS.find(l => score <= l.max);
    if(!S.testResults) S.testResults = {};
    S.testResults.burnout = { score, date: Date.now(), level: level.label };
    save();
    renderBurnoutResult(score, level);
  } else if (currentTest === 'hormone') {
    const totals = { dopamine:0, serotonin:0, oxytocin:0, cortisol:0, adrenaline:0 };
    testAnswers.forEach((a, i) => {
      const scores = HORMONE_QUESTIONS[i].opts[a].scores;
      Object.keys(scores).forEach(k => { totals[k] += scores[k]; });
    });
    const dominant = Object.entries(totals).sort((a,b) => b[1]-a[1])[0][0];
    const result = HORMONE_RESULTS.find(r => r.hormone === dominant);
    if(!S.testResults) S.testResults = {};
    S.testResults.hormone = { dominant, scores: totals, date: Date.now(), label: result.label };
    save();
    renderHormoneResult(result, totals);
  } else if (currentTest === 'resource') {
    let score = 0;
    testAnswers.forEach((a, i) => { score += RESOURCE_QUESTIONS[i].opts[a].s; });
    const level = RESOURCE_LEVELS.find(l => score <= l.max);
    if(!S.testResults) S.testResults = {};
    S.testResults.resource = { score, date: Date.now(), level: level.label };
    save();
    renderResourceResult(score, level);
  }
}
function renderTestHistoryBlock() {
  const titles = { burnout: 'Выгорание', hormone: 'Гормон', resource: 'Ресурс' };
  return Object.keys(S.testResults || {}).map(k => {
    const r = S.testResults[k];
    let scoreText = '';
    if (k === 'burnout') {
      const l = BURNOUT_LEVELS.find(x => r.score <= x.max);
      scoreText = `${r.score}/30 · ${l.label}`;
    } else if (k === 'hormone') {
      scoreText = r.label;
    } else if (k === 'resource') {
      const l = RESOURCE_LEVELS.find(x => r.score <= x.max);
      scoreText = `${r.score}/24 · ${l.label}`;
    }
    return `<div class="test-history-item"><span>${titles[k] || k} · ${new Date(r.date).toLocaleDateString('ru-RU')}</span><span class="score">${scoreText}</span></div>`;
  }).join('');
}
function renderBurnoutResult(score, level) {
  document.getElementById('guideBody').innerHTML = `
    <div class="test-result">
      <div class="test-result-icon" style="background:${level.color}22;color:${level.color}">${iconSvg(level.icon, 40)}</div>
      <div class="test-result-level" style="color:${level.color}">${level.label}</div>
      <div class="test-result-score">${score} из 30 баллов</div>
      <div class="test-result-desc">${level.desc}</div>
      <div class="test-result-tips">
        <h4>Что поможет сейчас</h4>
        <ul>${level.tips.map(t => `<li>${t}</li>`).join('')}</ul>
      </div>
      <div class="test-history">
        <h4>История тестов</h4>
        ${renderTestHistoryBlock()}
      </div>
      <div class="modal-actions" style="margin-top:16px">
        <button class="btn" onclick="startTest('burnout')">Пройти ещё раз</button>
        <button class="btn ghost" onclick="closeGuide()">Закрыть</button>
      </div>
    </div>`;
  document.getElementById('guideOverlay').scrollTop = 0;
}
function renderHormoneResult(result, totals) {
  const maxPossible = 15;
  document.getElementById('guideBody').innerHTML = `
    <div class="test-result">
      <div class="test-result-icon" style="background:${result.color}22;color:${result.color}">${iconSvg(result.icon, 40)}</div>
      <div class="test-result-level" style="color:${result.color}">${result.label}</div>
      <div class="test-result-score">Доминирующий гормон</div>
      <div class="test-result-desc">${result.desc}</div>
      <div class="test-result-tips">
        <h4>Распределение гормонов</h4>
        <div style="margin-bottom:12px">
          ${Object.entries(totals).map(([k, v]) => {
            const pct = Math.round((v / maxPossible) * 100);
            const info = HORMONE_RESULTS.find(r => r.hormone === k);
            return `<div style="margin-bottom:6px">
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">
                <span>${iconSvg(info.icon, 14)} ${info.label}</span>
                <span style="color:${info.color};font-weight:600">${v} балл.</span>
              </div>
              <div style="height:6px;background:var(--line);border-radius:99px;overflow:hidden">
                <div style="height:100%;width:${pct}%;background:${info.color};border-radius:99px"></div>
              </div>
            </div>`;
          }).join('')}
        </div>
        <h4>Что поможет сейчас</h4>
        <ul>${result.tips.map(t => `<li>${t}</li>`).join('')}</ul>
      </div>
      <div class="test-history">
        <h4>История тестов</h4>
        ${renderTestHistoryBlock()}
      </div>
      <div class="modal-actions" style="margin-top:16px">
        <button class="btn" onclick="startTest('hormone')">Пройти ещё раз</button>
        <button class="btn ghost" onclick="closeGuide()">Закрыть</button>
      </div>
    </div>`;
  document.getElementById('guideOverlay').scrollTop = 0;
}
function renderResourceResult(score, level) {
  document.getElementById('guideBody').innerHTML = `
    <div class="test-result">
      <div class="test-result-icon" style="background:${level.color}22;color:${level.color}">${iconSvg(level.icon, 40)}</div>
      <div class="test-result-level" style="color:${level.color}">${level.label}</div>
      <div class="test-result-score">${score} из 24 баллов</div>
      <div class="test-result-desc">${level.desc}</div>
      <div class="test-result-tips">
        <h4>Что поможет сейчас</h4>
        <ul>${level.tips.map(t => `<li>${t}</li>`).join('')}</ul>
      </div>
      <div class="test-history">
        <h4>История тестов</h4>
        ${renderTestHistoryBlock()}
      </div>
      <div class="modal-actions" style="margin-top:16px">
        <button class="btn" onclick="startTest('resource')">Пройти ещё раз</button>
        <button class="btn ghost" onclick="closeGuide()">Закрыть</button>
      </div>
    </div>`;
  document.getElementById('guideOverlay').scrollTop = 0;
}

function showPaywall(feature, title, description) {
  const features = {
    diag: ['Тесты на выгорание и стресс', 'Диагностика доминирующего гормона', 'Инструменты (SMART, HARD…)'],
    base: ['12 гайдов по сферам жизни', 'Персональные советы наставника'],
    program: ['Квесты и маршруты', 'Практики и задания', 'Обратная связь'],
    modules: ['15 модулей программы', 'Библиотека материалов', 'Практики и задания'],
    diary: ['Записи и инсайты', 'Недельные и месячные итоги', 'Список наград']
  };
  const list = features[feature] || [];
  const isPrem = (feature === 'modules' || feature === 'diary');
  const phrase = 'Хочу Карту жизни. Уровень ' + (isPrem ? 'Premium' : 'такой-то');
  return `
    <div class="paywall-card">
      <div class="lock-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
      <h3>${title}</h3>
      <p>${description}</p>
      <ul class="paywall-features">${list.map(f => `<li>${f}</li>`).join('')}</ul>
      <button class="btn pro" onclick="showUpgradeModal()">Подключить ${isPrem ? 'Premium' : 'уровень'}</button>
      <button class="btn ghost" onclick="showTariffComparison()" style="margin-top:8px">Уровни доступа</button>
      <p class="paywall-contact">
        Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br>
        Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a><br>
        С фразой: «${phrase}»
      </p>
    </div>`;
}

// ===== ИНСТРУМЕНТЫ =====
function renderTools() {
  const c = document.getElementById('diagTools');
  const hero = `<div class="tips-hero"><div class="th-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg></div><div><h3>Инструменты</h3><p>5 техник постановки целей</p></div><button class="help-btn dark" onclick="showOnb('tools')">?</button></div>`;

  const r = S.toolsResults || {};
  const fmtD = d => new Date(d).toLocaleDateString('ru-RU');

  let smartRes = '';
  if (r.smart) {
    smartRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Последний: <b>${(r.smart.S||'').slice(0,40)}${(r.smart.S||'').length>=40?'…':''}</b> · ${fmtD(r.smart.date)}</div>`;
  }
  let hardRes = '';
  if (r.hard) {
    const filledCount = TOOLS.find(t=>t.id==='hard').fields.filter(f => r.hard[f.key]).length;
    const charge = Math.round((filledCount / 4) * 100);
    hardRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Заряд: <b style="color:${charge<50?'#c47a5a':'#6b7f6b'}">${charge}%</b> · ${fmtD(r.hard.date)}</div>`;
  }
  let eisenhowerRes = '';
  if (r.eisenhower) {
    const ctx = r.eisenhower.context || '';
    eisenhowerRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Контекст: <b>${ctx.slice(0,40)}${ctx.length>=40?'…':''}</b> · ${fmtD(r.eisenhower.date)}</div>`;
  }
  let rule135Res = '';
  if (r.rule135) {
    const big = r.rule135.big_0 || '';
    rule135Res = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Главная: <b>${big.slice(0,40)}${big.length>=40?'…':''}</b> · ${fmtD(r.rule135.date)}</div>`;
  }
  let decomposeRes = '';
  if (r.decompose) {
    const goal = r.decompose.goal || '';
    decomposeRes = `<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">Цель: <b>${goal.slice(0,40)}${goal.length>=40?'…':''}</b> · ${fmtD(r.decompose.date)}</div>`;
  }

  const locked = !canView({isFree:false});

  c.innerHTML = hero + `
    <div class="test-card" onclick="openTool('smart')">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg></div>
      <div class="test-meta">
        <div class="test-title">SMART-цель</div>
        <div class="test-desc">Преврати размытое желание в чёткую цель по 5 критериям</div>
        ${smartRes}
      </div>
    </div>
    <div class="test-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('diag')`:`openTool('hard')`}">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/></svg></div>
      <div class="test-meta">
        <div class="test-title">HARD-метод</div>
        <div class="test-desc">Цель, которая зажигает: от сердца, с картинкой, с причиной и вызовом</div>
        ${hardRes}
      </div>
      ${locked ? '<span class="test-badge pro">PRO</span>' : ''}
    </div>
    <div class="test-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('diag')`:`openTool('eisenhower')`}">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18M3 12h18"/></svg></div>
      <div class="test-meta">
        <div class="test-title">Матрица Эйзенхауэра</div>
        <div class="test-desc">Расставь приоритеты по срочности и важности</div>
        ${eisenhowerRes}
      </div>
      ${locked ? '<span class="test-badge pro">PRO</span>' : ''}
    </div>
    <div class="test-card" onclick="openTool('rule135')">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 6h18M3 12h18M3 18h18"/></svg></div>
      <div class="test-meta">
        <div class="test-title">Правило 1-3-5</div>
        <div class="test-desc">1 большая задача + 3 средних + 5 мелких на день</div>
        ${rule135Res}
      </div>
    </div>
    <div class="test-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('diag')`:`openTool('decompose')`}">
      <div class="test-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg></div>
      <div class="test-meta">
        <div class="test-title">Декомпозиция цели</div>
        <div class="test-desc">Разбей большую цель на подцели и задачи</div>
        ${decomposeRes}
      </div>
      ${locked ? '<span class="test-badge pro">PRO</span>' : ''}
    </div>`;
}

// ===== ПРИВЯЗКА ИНСТРУМЕНТОВ К ЗАПИСЯМ =====
function getGoalsForSelect(){
  return S.goals.map(g => ({id:g.id, text:g.text}));
}
function getProblemsForSelect(){
  return S.diary.filter(e => e.problems && e.problems.trim()).map(e => ({id:e.id, text:e.problems}));
}
function getDayTasksForSelect(){
  const today = getTodayKey();
  return (S.dayTasks[today]||[]).map(t => ({id:t.id, text:t.text, done:t.done}));
}

function buildSourceSelect(toolId, kind, selectedId, onchange){
  const opts = kind==='goal' ? getGoalsForSelect() : kind==='problem' ? getProblemsForSelect() : getDayTasksForSelect();
  const label = kind==='goal' ? 'цели' : kind==='problem' ? 'проблемы из дневника' : 'задачи дня';
  let html = `<div class="tool-source">
    <label class="hint">Источник</label>
    <select id="tool-source-${toolId}" onchange="${onchange}">
      <option value="">— Новая ${kind==='goal'?'цель':kind==='problem'?'проблема':'задача'} —</option>
      ${opts.map(o => `<option value="${o.id}" ${o.id===selectedId?'selected':''}>${o.text.slice(0,50)}${o.text.length>50?'…':''}</option>`).join('')}
    </select>
    <div class="hint" style="margin-top:4px">Выбери существующую ${label}, чтобы обработать её этим инструментом</div>
  </div>`;
  return html;
}

function applyToolToLinked(toolId, result){
  if(result.linkedType === 'goal' && result.linkedId){
    const g = S.goals.find(x => x.id === result.linkedId);
    if(g){
      if(!g.toolData) g.toolData = {};
      g.toolData[toolId] = result;
      if(toolId === 'hard' && result.H) g.text = result.H;
      if(toolId === 'smart' && result.S) g.text = result.S;
      if(toolId === 'descartes' && result.topic) g.text = result.topic;
      if(toolId === 'why5' && result.why5) g.text = 'Решить: ' + result.why5;
      if(result.M) g.criterion = result.M;
      if(result.T) g.deadline = result.T;
      g.sourceTool = toolId;
      recalcGoalProgress(g.id);
      return true;
    }
  }
  if(result.linkedType === 'problem' && result.linkedId){
    const e = S.diary.find(x => x.id === result.linkedId);
    if(e){
      e.problemAnalysis = {
        tool: toolId,
        result: result,
        summary: toolId === 'descartes'
          ? `Тема: ${result.topic||'—'}. Плюсы: ${result.Q1||'—'}. Минусы бездействия: ${result.Q2||'—'}. Потери: ${result.Q3||'—'}. Сохранится: ${result.Q4||'—'}.`
          : `Проблема: ${result.problem||'—'}. Корень: ${result.why5||'—'}.`
      };
      return true;
    }
  }
  return false;
}

window.selectToolSource = (toolId, kind, id) => {
  if(!id){
    const tool = TOOLS.find(t=>t.id===toolId) || PRACTICES.find(t=>t.id===toolId);
    if(tool && tool.fields){
      tool.fields.forEach(f => { const el = document.getElementById('tool-'+f.key); if(el) el.value=''; });
    }
    if(toolId==='descartes'){ const t=document.getElementById('tool-topic'); if(t) t.value=''; }
    if(toolId==='hard') updateHardCharge();
    return;
  }
  let data = null;
  if(kind==='goal'){
    const g = S.goals.find(x=>x.id===id);
    if(g && g.toolData && g.toolData[toolId]) data = g.toolData[toolId];
    else if(g) data = {H:g.text, R:g.criterion, T:g.deadline, linkedId:id, linkedType:'goal'};
  } else if(kind==='problem'){
    const e = S.diary.find(x=>x.id===id);
    if(e && e.problemAnalysis && e.problemAnalysis.tool===toolId) data = e.problemAnalysis.result;
    else if(e) data = {problem:e.problems, linkedId:id, linkedType:'problem'};
  }
  if(!data) return;
  const tool = TOOLS.find(t=>t.id===toolId) || PRACTICES.find(t=>t.id===toolId);
  if(tool && tool.fields){
    tool.fields.forEach(f => { const el=document.getElementById('tool-'+f.key); if(el && data[f.key]!==undefined) el.value=data[f.key]; });
  }
  if(toolId==='descartes'){ const t=document.getElementById('tool-topic'); if(t && data.topic) t.value=data.topic; }
  if(toolId==='hard') updateHardCharge();
  const btn = document.getElementById(toolId+'-save-btn') || document.querySelector('.modal-actions .btn');
  if(btn) btn.textContent = kind==='goal' ? 'Обновить цель' : 'Сохранить в запись';
};

function openTool(toolId) {
  const tool = TOOLS.find(t => t.id === toolId);
  if (!tool) return;
  if (!canView(tool)) { showPaywallModal('diag'); return; }

  if (toolId === 'smart') return openSmart();
  if (toolId === 'hard') return openHard();
  if (toolId === 'eisenhower') return openEisenhower();
  if (toolId === 'rule135') return openRule135();
  if (toolId === 'decompose') return openDecompose();
}

function openSmart() {
  const tool = TOOLS.find(t => t.id === 'smart');
  const existing = (S.toolsResults && S.toolsResults.smart) || {};
  const m = document.getElementById('modalContent');

  let fieldsHtml = tool.fields.map(f => {
    const val = existing[f.key] || '';
    return `
      <div class="modal-field">
        <label class="hint">${f.label}</label>
        <input id="tool-${f.key}" value="${val.replace(/"/g,'&quot;')}" placeholder="${f.placeholder}" style="margin-top:6px">
        <div class="hint" style="margin-top:4px;font-size:11px">${f.hint}</div>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    ${buildSourceSelect('smart','goal', existing.linkedId || '', "selectToolSource('smart','goal',this.value)")}
    ${fieldsHtml}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" id="smart-save-btn" onclick="saveTool('smart')">Сохранить</button>
      <button class="btn ghost" onclick="transferSmartToGoal()">Перенести в цели</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

function openHard() {
  const tool = TOOLS.find(t => t.id === 'hard');
  const existing = (S.toolsResults && S.toolsResults.hard) || {};
  const m = document.getElementById('modalContent');

  const filledCount = tool.fields.filter(f => existing[f.key]).length;
  const charge = Math.round((filledCount / tool.fields.length) * 100);
  const chargeColor = charge < 25 ? '#a89f95' : charge < 50 ? '#b89860' : charge < 75 ? '#c47a5a' : '#6b7f6b';
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (charge / 100) * circumference;

  let fieldsHtml = tool.fields.map(f => {
    const val = existing[f.key] || '';
    const letter = f.key;
    const letterColors = {H:'#c47a5a', A:'#8a6a1a', R:'#7a6b8a', D:'#5a6b4f'};
    const letterBg = {H:'#fbeee9', A:'#f5f0e3', R:'#f0ecf5', D:'#eef5ee'};
    return `
      <div class="hard-field-card" style="border-color:${letterColors[letter]}40; background:${letterBg[letter]}">
        <div class="hard-field-header">
          <div class="hard-field-letter" style="background:${letterColors[letter]}">${letter}</div>
          <div class="hard-field-title">${f.label}</div>
        </div>
        <div class="hard-field-hint">${f.hint}</div>
        <textarea id="tool-${f.key}" class="hard-field-textarea" placeholder="Ваш ответ..." oninput="updateHardCharge()">${val}</textarea>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    ${buildSourceSelect('hard','goal', existing.linkedId || '', "selectToolSource('hard','goal',this.value)")}
    <div class="hard-charge-wrap">
      <svg class="hard-charge-svg" width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r="54" fill="none" stroke="#e4ddd3" stroke-width="8"/>
        <circle id="hard-charge-circle" cx="70" cy="70" r="54" fill="none" stroke="${chargeColor}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}" transform="rotate(-90 70 70)" style="transition:stroke-dashoffset 0.4s, stroke 0.4s"/>
      </svg>
      <div class="hard-charge-text">
        <div class="hard-charge-num" id="hard-charge-num" style="color:${chargeColor}">${charge}%</div>
        <div class="hard-charge-label">заряд</div>
      </div>
    </div>
    <div class="hard-charge-title">Заряженность цели</div>
    ${fieldsHtml}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" id="hard-save-btn" onclick="saveTool('hard')">Сохранить</button>
      <button class="btn ghost" onclick="transferHardToGoal()">Создать цель</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

window.updateHardCharge = function() {
  const tool = TOOLS.find(t => t.id === 'hard');
  const filledCount = tool.fields.filter(f => {
    const el = document.getElementById(`tool-${f.key}`);
    return el && el.value.trim().length > 0;
  }).length;
  const charge = Math.round((filledCount / tool.fields.length) * 100);
  const chargeColor = charge < 25 ? '#a89f95' : charge < 50 ? '#b89860' : charge < 75 ? '#c47a5a' : '#6b7f6b';
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (charge / 100) * circumference;

  const circle = document.getElementById('hard-charge-circle');
  const num = document.getElementById('hard-charge-num');
  if (circle) {
    circle.setAttribute('stroke-dashoffset', offset);
    circle.setAttribute('stroke', chargeColor);
  }
  if (num) {
    num.textContent = charge + '%';
    num.style.color = chargeColor;
  }
};

function openEisenhower() {
  const tool = TOOLS.find(t => t.id === 'eisenhower');
  const existing = (S.toolsResults && S.toolsResults.eisenhower) || {};
  const m = document.getElementById('modalContent');

  const context = existing.context || '';
  const today = new Date().toISOString().split('T')[0];
  const dateVal = existing.saveDate || today;
  const dayTasks = getDayTasksForSelect();

  let quadsHtml = tool.quadrants.map(q => {
    const val = existing[q.key] || '';
    const colorMap = {
      red: {bg:'#fbeee9', border:'#c47a5a', text:'#8a4a3a'},
      green: {bg:'#eef5ee', border:'#8a9a7b', text:'#5a6b4f'},
      beige: {bg:'#f5f0e3', border:'#b89860', text:'#7a5a10'},
      gray: {bg:'#f0f0f0', border:'#a89f95', text:'#7a7068'}
    };
    const c = colorMap[q.color];
    let pickHtml = '';
    if((q.key==='do'||q.key==='plan') && dayTasks.length){
      pickHtml = `<div class="eq-pick"><div class="eq-pick-label">Выбрать из задач дня:</div>
        ${dayTasks.map(t => `<label class="eq-pick-item"><input type="checkbox" data-eq="${q.key}" value="${t.text.replace(/"/g,'&quot;')}" ${val.split('\n').includes(t.text)?'checked':''}> ${t.text}</label>`).join('')}
      </div>`;
    }
    return `
      <div class="eisenhower-quad" style="background:${c.bg}; border-color:${c.border}">
        <div class="eisenhower-quad-label" style="color:${c.text}">${q.label}</div>
        <div class="eisenhower-quad-sublabel">${q.sublabel}</div>
        ${pickHtml}
        <textarea id="quad-${q.key}" class="eisenhower-quad-textarea" placeholder="Задача (каждая с новой строки)...">${val}</textarea>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    <div class="eisenhower-context">
      <div class="eisenhower-context-label">КОНТЕКСТ</div>
      <input id="eisenhower-context" value="${context.replace(/"/g,'&quot;')}" placeholder="${tool.context}">
    </div>
    <div class="eisenhower-date-row">
      <div class="eisenhower-date-label">ДАТА</div>
      <input id="eisenhower-date" type="date" value="${dateVal}">
    </div>
    <div class="eisenhower-grid">
      ${quadsHtml}
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveEisenhower()">Сохранить в историю</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
  m.querySelectorAll('input[data-eq]').forEach(cb => {
    cb.onchange = () => {
      const key = cb.dataset.eq;
      const ta = document.getElementById('quad-'+key);
      const lines = ta.value.split('\n').map(x=>x.trim()).filter(Boolean);
      const idx = lines.indexOf(cb.value);
      if(cb.checked && idx<0) lines.push(cb.value);
      if(!cb.checked && idx>=0) lines.splice(idx,1);
      ta.value = lines.join('\n');
    };
  });
}

window.saveEisenhower = () => {
  const tool = TOOLS.find(t => t.id === 'eisenhower');
  const context = document.getElementById('eisenhower-context').value.trim();
  const date = document.getElementById('eisenhower-date').value || new Date().toISOString().split('T')[0];
  const result = { date: Date.now(), context: context, saveDate: date };

  tool.quadrants.forEach(q => {
    const el = document.getElementById(`quad-${q.key}`);
    const raw = el ? el.value.trim() : '';
    result[q.key] = raw;
  });

  if (!context && !result.do && !result.plan && !result.delegate && !result.delete) {
    alert('Заполни хотя бы контекст или один квадрант');
    return;
  }

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults.eisenhower = result;

  if (!S.dayTasks) S.dayTasks = {};
  if (!S.dayTasks[date]) S.dayTasks[date] = [];

  const addTasks = (raw, size) => {
    if (!raw) return;
    raw.split('\n').forEach(line => {
      const text = line.trim();
      if (!text) return;
      S.dayTasks[date].push({
        id: 'dt' + Date.now() + Math.random().toString(36).slice(2,6),
        text: text,
        size: size,
        done: false,
        goalId: null,
        sourceTool: 'eisenhower',
        createdAt: Date.now()
      });
    });
  };

  addTasks(result.do, 'big');
  addTasks(result.plan, 'medium');
  addTasks(result.delegate, 'small');

  save();
  closeModal();
  renderTools();
};

function openRule135() {
  const tool = TOOLS.find(t => t.id === 'rule135');
  const existing = (S.toolsResults && S.toolsResults.rule135) || {};
  const m = document.getElementById('modalContent');

  const today = new Date().toISOString().split('T')[0];
  const dateVal = existing.saveDate || today;

  let sectionsHtml = tool.sections.map(sec => {
    const colorMap = {
      '#c47a5a': {bg:'#fbeee9', border:'#c47a5a', text:'#8a4a3a'},
      '#b89860': {bg:'#f5f0e3', border:'#b89860', text:'#7a5a10'},
      '#5a8a7a': {bg:'#eef5ee', border:'#5a8a7a', text:'#4a6b5a'}
    };
    const c = colorMap[sec.color] || {bg:'#f5f0e3', border:sec.color, text:'#7a5a10'};
    const inputs = [];
    for (let i = 0; i < sec.count; i++) {
      const key = `${sec.key}_${i}`;
      const val = existing[key] || '';
      inputs.push(`<input id="rule-${key}" class="rule-input" value="${val.replace(/"/g,'&quot;')}" placeholder="${i===0?sec.placeholder:`Задача ${i+1}...`}">`);
    }
    return `
      <div class="rule-section" style="border-color:${sec.color}">
        <div class="rule-section-header">
          <div class="rule-section-num" style="background:${sec.color}">${sec.count}</div>
          <div>
            <div class="rule-section-title" style="color:${sec.color}">${sec.label}</div>
            <div class="rule-section-sub">${sec.sublabel}</div>
          </div>
        </div>
        <div class="rule-inputs">
          ${inputs.join('')}
        </div>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    <div class="eisenhower-date-row">
      <div class="eisenhower-date-label">ДАТА</div>
      <input id="rule-date" type="date" value="${dateVal}">
    </div>
    ${sectionsHtml}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveRule135()">Сохранить на день</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

window.saveRule135 = () => {
  const tool = TOOLS.find(t => t.id === 'rule135');
  const date = document.getElementById('rule-date').value || new Date().toISOString().split('T')[0];
  const result = { date: Date.now(), saveDate: date };

  tool.sections.forEach(sec => {
    for (let i = 0; i < sec.count; i++) {
      const key = `${sec.key}_${i}`;
      const el = document.getElementById(`rule-${key}`);
      const val = el ? el.value.trim() : '';
      result[key] = val;
    }
  });

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults.rule135 = result;

  if (!S.dayTasks) S.dayTasks = {};
  if (!S.dayTasks[date]) S.dayTasks[date] = [];

  tool.sections.forEach(sec => {
    const sizeMap = {big:'big', medium:'medium', small:'small'};
    const size = sizeMap[sec.key] || 'small';
    for (let i = 0; i < sec.count; i++) {
      const key = `${sec.key}_${i}`;
      const val = result[key];
      if (!val) continue;
      S.dayTasks[date].push({
        id: 'dt' + Date.now() + Math.random().toString(36).slice(2,6),
        text: val,
        size: size,
        done: false,
        goalId: null,
        sourceTool: 'rule135',
        createdAt: Date.now()
      });
    }
  });

  save();
  closeModal();
  renderTools();
};

// ===== ДЕКОМПОЗИЦИЯ =====
var decomposeState = { goal: '', subgoals: [] };

function openDecompose() {
  const existing = (S.toolsResults && S.toolsResults.decompose) || {};
  decomposeState = {
    goal: existing.goal || '',
    subgoals: existing.subgoals ? JSON.parse(JSON.stringify(existing.subgoals)) : []
  };
  renderDecompose();
}

function renderDecompose() {
  const m = document.getElementById('modalContent');
  const s = decomposeState;

  let subgoalsHtml = s.subgoals.map((sg, idx) => `
    <div class="decompose-subgoal">
      <div class="decompose-subgoal-head">
        <div class="decompose-subgoal-num">${idx+1}</div>
        <input class="decompose-subgoal-input" value="${sg.text.replace(/"/g,'&quot;')}" placeholder="Подцель ${idx+1}..." onchange="updateDecomposeSubgoal(${idx}, this.value)">
        <button class="decompose-subgoal-remove" onclick="removeDecomposeSubgoal(${idx})">✕</button>
      </div>
      <div class="decompose-subgoal-tasks">
        ${(sg.tasks||[]).map((t, tidx) => `
          <div class="decompose-task">
            <input value="${t.replace(/"/g,'&quot;')}" placeholder="Задача..." onchange="updateDecomposeTask(${idx}, ${tidx}, this.value)">
            <button class="decompose-task-remove" onclick="removeDecomposeTask(${idx}, ${tidx})">✕</button>
          </div>
        `).join('')}
        <button class="btn sm ghost" onclick="addDecomposeTask(${idx})" style="width:auto;margin-top:6px">+ Задача</button>
      </div>
    </div>
  `).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Декомпозиция цели</h3>
    <p class="hint" style="margin-bottom:14px">Разбей большую цель на подцели и задачи</p>
    <div class="decompose-goal-input">
      <label class="hint">Большая цель</label>
      <input id="decompose-goal" value="${s.goal.replace(/"/g,'&quot;')}" placeholder="Например: Выучить английский до B1" onchange="decomposeState.goal=this.value">
    </div>
    ${subgoalsHtml}
    <div class="decompose-add-subgoal" onclick="addDecomposeSubgoal()">+ Добавить подцель</div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveDecompose()">Сохранить как цель</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}

window.addDecomposeSubgoal = () => {
  decomposeState.subgoals.push({ text: '', tasks: [] });
  renderDecompose();
};

window.updateDecomposeSubgoal = (idx, val) => {
  decomposeState.subgoals[idx].text = val;
};

window.removeDecomposeSubgoal = (idx) => {
  decomposeState.subgoals.splice(idx, 1);
  renderDecompose();
};

window.addDecomposeTask = (sgIdx) => {
  if(!decomposeState.subgoals[sgIdx].tasks) decomposeState.subgoals[sgIdx].tasks = [];
  decomposeState.subgoals[sgIdx].tasks.push('');
  renderDecompose();
};

window.updateDecomposeTask = (sgIdx, tIdx, val) => {
  decomposeState.subgoals[sgIdx].tasks[tIdx] = val;
};

window.removeDecomposeTask = (sgIdx, tIdx) => {
  decomposeState.subgoals[sgIdx].tasks.splice(tIdx, 1);
  renderDecompose();
};

window.saveDecompose = () => {
  const s = decomposeState;
  if(!s.goal.trim()){ alert('Введи большую цель'); return; }
  if(s.subgoals.length === 0){ alert('Добавь хотя бы одну подцель'); return; }

  const goal = {
    id: 'g' + Date.now(),
    text: s.goal.trim(),
    sect: 'grow',
    deadline: '',
    criterion: '',
    progress: 0,
    priority: 'medium',
    sourceTool: 'decompose',
    sourceNote: '',
    subgoals: s.subgoals.filter(sg => sg.text.trim()).map(sg => ({
      id: 'sg' + Date.now() + Math.random().toString(36).slice(2,6),
      text: sg.text.trim(),
      progress: 0,
      tasks: (sg.tasks||[]).filter(t => t.trim()).map(t => ({
        id: 't' + Date.now() + Math.random().toString(36).slice(2,6),
        text: t.trim(),
        done: false
      }))
    })),
    tasks: [],
    createdAt: Date.now(),
    completedAt: null
  };

  S.goals.push(goal);

  if(!S.toolsResults) S.toolsResults = {};
  S.toolsResults.decompose = { date: Date.now(), goal: s.goal, subgoals: s.subgoals };

  save();
  closeModal();
  alert('Цель с подцелями добавлена в «План → Цели»');
  go('plan');
  document.querySelector('[data-s=goals]').click();
};

// ===== ПРАКТИКИ: ДЕКАРТ, 5 ПОЧЕМУ =====
function openDescartes() {
  const tool = PRACTICES.find(t => t.id === 'descartes');
  const existing = (S.toolsResults && S.toolsResults.descartes) || {};
  const m = document.getElementById('modalContent');

  const topic = existing.topic || '';

  let blocksHtml = tool.blocks.map(b => {
    const val = existing[b.key] || '';
    const colorMap = {
      green: {bg:'#eef5ee', border:'#8a9a7b', text:'#5a6b4f'},
      red: {bg:'#fbeee9', border:'#c47a5a', text:'#8a4a3a'},
      beige: {bg:'#f5f0e3', border:'#b89860', text:'#7a5a10'}
    };
    const c = colorMap[b.color];
    return `
      <div class="descartes-block" style="background:${c.bg}; border-color:${c.border}">
        <div class="descartes-block-label" style="color:${c.text}">${b.label}</div>
        <div class="descartes-block-sublabel">${b.sublabel}</div>
        <textarea id="tool-${b.key}" class="descartes-block-textarea" placeholder="Ответ...">${val}</textarea>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    ${buildSourceSelect('descartes','problem', existing.linkedId || '', "selectToolSource('descartes','problem',this.value)")}
    <div class="descartes-topic">
      <div class="descartes-topic-label">ТЕМА РЕШЕНИЯ</div>
      <input id="tool-topic" value="${topic.replace(/"/g,'&quot;')}" placeholder="${tool.topic}">
    </div>
    <div class="descartes-grid">
      ${blocksHtml}
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" id="descartes-save-btn" onclick="saveDescartes()">Сохранить в историю</button>
      <button class="btn ghost" onclick="transferDescartesToGoal()">Создать цель</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

function openDescartesWithProblem(problem, entryId){
  const tool = PRACTICES.find(t => t.id === 'descartes');
  const m = document.getElementById('modalContent');

  let blocksHtml = tool.blocks.map(b => {
    const colorMap = {
      green: {bg:'#eef5ee', border:'#8a9a7b', text:'#5a6b4f'},
      red: {bg:'#fbeee9', border:'#c47a5a', text:'#8a4a3a'},
      beige: {bg:'#f5f0e3', border:'#b89860', text:'#7a5a10'}
    };
    const c = colorMap[b.color];
    return `
      <div class="descartes-block" style="background:${c.bg}; border-color:${c.border}">
        <div class="descartes-block-label" style="color:${c.text}">${b.label}</div>
        <div class="descartes-block-sublabel">${b.sublabel}</div>
        <textarea id="tool-${b.key}" class="descartes-block-textarea" placeholder="Ответ..."></textarea>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    <div class="descartes-topic">
      <div class="descartes-topic-label">ТЕМА РЕШЕНИЯ</div>
      <input id="tool-topic" value="${problem.replace(/"/g,'&quot;')}" placeholder="${tool.topic}">
    </div>
    <div class="descartes-grid">
      ${blocksHtml}
    </div>
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveDescartesToDiary('${entryId}')">Сохранить в дневник</button>
      <button class="btn ghost" onclick="transferDescartesToGoal()">Создать цель</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

window.saveDescartes = () => {
  const tool = PRACTICES.find(t => t.id === 'descartes');
  const topic = document.getElementById('tool-topic').value.trim();
  const result = { date: Date.now(), topic: topic };
  const sourceSel = document.getElementById('tool-source-descartes');
  if(sourceSel && sourceSel.value){ result.linkedId = sourceSel.value; result.linkedType = 'problem'; }

  tool.blocks.forEach(b => {
    const el = document.getElementById(`tool-${b.key}`);
    const val = el ? el.value.trim() : '';
    result[b.key] = val;
  });

  if (!topic) { alert('Заполни тему решения'); return; }

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults.descartes = result;
  if(result.linkedId) applyToolToLinked('descartes', result);
  save();
  closeModal();
  renderPractices();
  if(curTab==='day') renderDay();
};

window.saveDescartesToDiary = (entryId) => {
  const tool = PRACTICES.find(t => t.id === 'descartes');
  const topic = document.getElementById('tool-topic').value.trim();
  const result = { date: Date.now(), topic: topic };

  tool.blocks.forEach(b => {
    const el = document.getElementById(`tool-${b.key}`);
    const val = el ? el.value.trim() : '';
    result[b.key] = val;
  });

  if (!topic) { alert('Заполни тему решения'); return; }

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults.descartes = result;

  const entry = S.diary.find(e => e.id === entryId);
  if(entry){
    entry.problemAnalysis = {
      tool: 'descartes',
      result: result,
      summary: `Тема: ${topic}. Плюсы: ${result.Q1||'—'}. Минусы бездействия: ${result.Q2||'—'}. Потери: ${result.Q3||'—'}. Сохранится: ${result.Q4||'—'}.`
    };
  }

  save();
  closeModal();
  renderDayDiary();
};

window.transferDescartesToGoal = () => {
  const result = S.toolsResults && S.toolsResults.descartes;
  if (!result || !result.topic) {
    alert('Сначала заполни и сохрани Квадрат Декарта');
    return;
  }
  const note = `Q1: ${result.Q1 || ''}\nQ2: ${result.Q2 || ''}\nQ3: ${result.Q3 || ''}\nQ4: ${result.Q4 || ''}`;
  S.goals.push({
    id: 'g' + Date.now(),
    text: result.topic,
    sect: 'grow',
    deadline: '',
    criterion: '',
    progress: 0,
    priority: 'medium',
    sourceTool: 'descartes',
    sourceNote: note,
    subgoals: [],
    tasks: [],
    createdAt: Date.now(),
    completedAt: null
  });
  save();
  alert('Цель добавлена в раздел «План → Цели»');
  closeModal();
  go('plan');
  document.querySelector('[data-s=goals]').click();
};

function openWhy5() {
  const tool = PRACTICES.find(t => t.id === 'why5');
  const existing = (S.toolsResults && S.toolsResults.why5) || {};
  const m = document.getElementById('modalContent');

  let fieldsHtml = tool.fields.map((f, idx) => {
    const val = existing[f.key] || '';
    const colors = ['#c47a5a', '#b89860', '#7a9ab8', '#7a6b8a', '#5a6b4f', '#8a5a5a'];
    const color = colors[idx] || '#8a9a7b';
    const isRoot = idx === tool.fields.length - 1;
    return `
      <div class="why5-field" style="border-left:4px solid ${color}; padding-left:12px; margin-bottom:12px">
        <label class="hint" style="color:${color}; font-weight:600">${f.label}</label>
        <div class="hint" style="font-size:11px; margin-bottom:6px">${f.hint}</div>
        <textarea id="tool-${f.key}" class="why5-textarea" placeholder="${f.placeholder}" style="${isRoot?'border-color:'+color+';font-weight:500;':''}">${val}</textarea>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    ${buildSourceSelect('why5','problem', existing.linkedId || '', "selectToolSource('why5','problem',this.value)")}
    ${fieldsHtml}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" id="why5-save-btn" onclick="saveWhy5()">Сохранить</button>
      <button class="btn ghost" onclick="transferWhy5ToGoal()">Создать цель из корня</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

function openWhy5WithProblem(problem, entryId){
  const tool = PRACTICES.find(t => t.id === 'why5');
  const m = document.getElementById('modalContent');

  let fieldsHtml = tool.fields.map((f, idx) => {
    const colors = ['#c47a5a', '#b89860', '#7a9ab8', '#7a6b8a', '#5a6b4f', '#8a5a5a'];
    const color = colors[idx] || '#8a9a7b';
    const isRoot = idx === tool.fields.length - 1;
    const val = idx === 0 ? problem : '';
    return `
      <div class="why5-field" style="border-left:4px solid ${color}; padding-left:12px; margin-bottom:12px">
        <label class="hint" style="color:${color}; font-weight:600">${f.label}</label>
        <div class="hint" style="font-size:11px; margin-bottom:6px">${f.hint}</div>
        <textarea id="tool-${f.key}" class="why5-textarea" placeholder="${f.placeholder}" style="${isRoot?'border-color:'+color+';font-weight:500;':''}">${val}</textarea>
      </div>`;
  }).join('');

  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>${tool.title}</h3>
    <p class="hint" style="margin-bottom:14px">${tool.desc}</p>
    ${fieldsHtml}
    <div class="modal-actions" style="margin-top:16px">
      <button class="btn" onclick="saveWhy5ToDiary('${entryId}')">Сохранить в дневник</button>
      <button class="btn ghost" onclick="transferWhy5ToGoal()">Создать цель из корня</button>
    </div>`;

  document.getElementById('modalOverlay').classList.add('on');
}

window.saveWhy5 = () => {
  const tool = PRACTICES.find(t => t.id === 'why5');
  const result = { date: Date.now() };
  const sourceSel = document.getElementById('tool-source-why5');
  if(sourceSel && sourceSel.value){ result.linkedId = sourceSel.value; result.linkedType = 'problem'; }
  let allFilled = true;

  tool.fields.forEach(f => {
    const el = document.getElementById(`tool-${f.key}`);
    const val = el ? el.value.trim() : '';
    if (!val) allFilled = false;
    result[f.key] = val;
  });

  if (!allFilled) {
    if (!confirm('Не все поля заполнены. Сохранить как есть?')) return;
  }

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults.why5 = result;
  if(result.linkedId) applyToolToLinked('why5', result);
  save();
  closeModal();
  renderPractices();
  if(curTab==='day') renderDay();
};

window.saveWhy5ToDiary = (entryId) => {
  const tool = PRACTICES.find(t => t.id === 'why5');
  const result = { date: Date.now() };

  tool.fields.forEach(f => {
    const el = document.getElementById(`tool-${f.key}`);
    const val = el ? el.value.trim() : '';
    result[f.key] = val;
  });

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults.why5 = result;

  const entry = S.diary.find(e => e.id === entryId);
  if(entry){
    entry.problemAnalysis = {
      tool: 'why5',
      result: result,
      summary: `Проблема: ${result.problem||'—'}. Корень: ${result.why5||'—'}.`
    };
  }

  save();
  closeModal();
  renderDayDiary();
};

window.transferWhy5ToGoal = () => {
  const result = S.toolsResults && S.toolsResults.why5;
  if (!result || !result.why5) {
    alert('Сначала заполни и сохрани «5 Почему», особенно корневую причину');
    return;
  }
  const problem = result.problem || '';
  const root = result.why5;
  const chain = [result.problem, result.why1, result.why2, result.why3, result.why4, result.why5]
    .filter(x => x)
    .map((x, i) => `${i+1}. ${x}`)
    .join('\n');
  S.goals.push({
    id: 'g' + Date.now(),
    text: `Решить: ${root}`,
    sect: 'grow',
    deadline: '',
    criterion: '',
    progress: 0,
    priority: 'high',
    sourceTool: 'why5',
    sourceNote: `Проблема: ${problem}\n\nЦепочка:\n${chain}`,
    subgoals: [],
    tasks: [],
    createdAt: Date.now(),
    completedAt: null
  });
  save();
  alert('Цель создана из корневой причины. Проверь раздел «План → Цели»');
  closeModal();
  go('plan');
  document.querySelector('[data-s=goals]').click();
};

// ===== ОБЩИЙ saveTool =====
window.saveTool = (toolId) => {
  const tool = TOOLS.find(t => t.id === toolId);
  if (!tool) return;

  const result = { date: Date.now() };
  let allFilled = true;

  const sourceSel = document.getElementById('tool-source-'+toolId);
  if(sourceSel && sourceSel.value){
    result.linkedId = sourceSel.value;
    result.linkedType = 'goal';
  }

  if (tool.fields) {
    tool.fields.forEach(f => {
      const el = document.getElementById(`tool-${f.key}`);
      const val = el ? el.value.trim() : '';
      if (!val) allFilled = false;
      result[f.key] = val;
    });
  }

  if (!allFilled) {
    if (!confirm('Не все поля заполнены. Сохранить как есть?')) return;
  }

  if (!S.toolsResults) S.toolsResults = {};
  S.toolsResults[toolId] = result;
  if(result.linkedId) applyToolToLinked(toolId, result);
  save();
  closeModal();
  renderTools();
};

// ===== ПЕРЕНОС В ЦЕЛИ =====
window.transferSmartToGoal = () => {
  const result = S.toolsResults && S.toolsResults.smart;
  if (!result || !result.S) {
    alert('Сначала заполни и сохрани SMART-цель');
    return;
  }
  S.goals.push({
    id: 'g' + Date.now(),
    text: result.S,
    sect: 'grow',
    deadline: result.T || '',
    criterion: result.M || '',
    progress: 0,
    priority: 'medium',
    sourceTool: 'smart',
    sourceNote: `A: ${result.A || ''}\nR: ${result.R || ''}`,
    subgoals: [],
    tasks: [],
    createdAt: Date.now(),
    completedAt: null
  });
  save();
  alert('Цель добавлена в раздел «План → Цели»');
  closeModal();
  go('plan');
  document.querySelector('[data-s=goals]').click();
};

window.transferHardToGoal = () => {
  const result = S.toolsResults && S.toolsResults.hard;
  if (!result || !result.H) {
    alert('Сначала заполни и сохрани HARD-цель');
    return;
  }
  S.goals.push({
    id: 'g' + Date.now(),
    text: result.H,
    sect: 'grow',
    deadline: '',
    criterion: result.R || '',
    progress: 0,
    priority: 'high',
    sourceTool: 'hard',
    sourceNote: `A: ${result.A || ''}\nR: ${result.R || ''}\nD: ${result.D || ''}`,
    subgoals: [],
    tasks: [],
    createdAt: Date.now(),
    completedAt: null
  });
  save();
  alert('Цель добавлена в раздел «План → Цели»');
  closeModal();
  go('plan');
  document.querySelector('[data-s=goals]').click();
};

// ===== БАЗА =====
function renderBase() {
  const sub = curSub.base || 'guides';
  if(sub === 'guides') renderGuides();
  else if(sub === 'tips') renderTips();
  else if(sub === 'products') renderProducts();
}
function renderGuides() {
  const c = document.getElementById('baseGuides');
  const hero = `<div class="tips-hero"><div class="th-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg></div><div><h3>Гайды</h3><p>Простые инструкции для осознанного роста</p></div><button class="help-btn dark" onclick="showOnb('guides')">?</button></div>`;
  let filtersHtml = `<button class="tip-filter ${guideFilter==='all'?'on':''}" style="${guideFilter==='all'?'background:var(--accent)':''}" data-gf="all">Все</button>`;
  filtersHtml += SECTORS.map(s => {
    const col = SECTOR_COLORS[s.id];
    const on = guideFilter === s.id ? 'on' : '';
    const style = guideFilter === s.id ? `background:${col}` : '';
    return `<button class="tip-filter ${on}" style="${style}" data-gf="${s.id}">${s.n}</button>`;
  }).join('');
  const visible = guideFilter === 'all' ? GUIDES : GUIDES.filter(g => g.sector === guideFilter);
  const cards = visible.map(g => {
    const s = SECTORS.find(x => x.id === g.sector);
    const col = SECTOR_COLORS[g.sector] || '#8a9a7b';
    const locked = !canView(g);
    return `<div class="guide-card ${locked?'locked':''}" onclick="${locked?`showPaywallModal('base')`:`openGuide('${g.id}')`}">
      <div class="guide-card-ic" style="background:${col}18;color:${col}">${icon(s.ic)}</div>
      <div class="guide-card-meta">
        <div class="guide-card-cat" style="color:${col}">${g.cat}</div>
        <div class="guide-card-title">${g.title}</div>
        <div class="guide-card-desc">${g.description}</div>
      </div>
      <div class="guide-card-right">
        <span class="guide-card-time">${g.duration}</span>
        ${locked ? '<span class="guide-lock-badge">PRO</span>' : '<span class="guide-card-arrow">›</span>'}
      </div>
    </div>`;
  }).join('');
  c.innerHTML = hero + `<div class="tips-filters">${filtersHtml}</div>` + cards;
  c.querySelectorAll('.tip-filter').forEach(b => { b.onclick = () => { guideFilter = b.dataset.gf; renderGuides(); }; });
}
function openGuide(id) {
  const g = GUIDES.find(x => x.id === id);
  if(!g) return;
  if(!canView(g)) { showPaywallModal('base'); return; }
  const s = SECTORS.find(x => x.id === g.sector);
  document.getElementById('guideTopTitle').textContent = 'Гайд';
  const stepsHtml = g.steps.map(st => `
    <div class="guide-step">
      <div class="guide-step-num">${st.num}</div>
      <div class="guide-step-body">
        <div class="guide-step-title">${st.title}</div>
        <div class="guide-step-text">${st.text}</div>
        <div class="guide-example"><div class="guide-example-label">Пример</div><div class="guide-example-text">${st.example}</div></div>
      </div>
    </div>`).join('');
  const checkHtml = g.checklist ? `
    <div class="guide-check">
      <div class="guide-check-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>Проверьте себя</div>
      ${g.checklist.map((c, i) => {
        const key = `${g.id}_${i}`;
        const done = S.guideProgress[key] || false;
        return `<div class="guide-check-item" onclick="toggleGuideCheck('${key}','${g.id}')">
          <span class="ck ${done?'done':''}" style="background:${done?'var(--accent)':'var(--line)'};border-color:${done?'var(--accent)':'var(--line)'}">${done?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>':''}</span>
          <span style="${done?'text-decoration:line-through;color:var(--ink-soft)':''}">${c}</span>
        </div>`;
      }).join('')}
    </div>` : '';
  const ctaHtml = g.cta ? `<button class="guide-cta" onclick="${g.cta.action}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 5v14M5 12h14"/></svg>${g.cta.text}</button>` : '';
  document.getElementById('guideBody').innerHTML = `
    <div class="guide-hero">
      <div class="guide-hero-top"><span class="guide-hero-cat">${g.cat}</span><span class="guide-hero-time"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>${g.duration}</span></div>
      <div class="guide-hero-ic">${icon(s.ic)}</div>
      <h2>${g.title}</h2>
      <p>${g.intro}</p>
    </div>
    <div class="guide-section-title">Пошаговый план</div>
    ${stepsHtml}
    ${checkHtml}
    ${ctaHtml}`;
  document.getElementById('guideOverlay').classList.add('on');
  document.getElementById('guideOverlay').scrollTop = 0;
}
function closeGuide() { document.getElementById('guideOverlay').classList.remove('on'); currentQuest = null; currentTest = null; }
function toggleGuideCheck(key, guideId) {
  if(!S.guideProgress) S.guideProgress = {};
  S.guideProgress[key] = !S.guideProgress[key];
  save();
  openGuide(guideId);
}
function renderTips() {
  const container = document.getElementById('baseTips');
  const visible = tipFilter === 'all' ? TIPS : TIPS.filter(t => t.sector === tipFilter);
  const freeCount = visible.filter(t => canView(t)).length;
  let filtersHtml = `<button class="tip-filter ${tipFilter==='all'?'on':''}" style="${tipFilter==='all'?'background:var(--accent)':''}" data-tf="all">Все</button>`;
  filtersHtml += SECTORS.map(s => {
    const c = SECTOR_COLORS[s.id];
    const on = tipFilter === s.id ? 'on' : '';
    const style = tipFilter === s.id ? `background:${c}` : '';
    return `<button class="tip-filter ${on}" style="${style}" data-tf="${s.id}">${s.n}</button>`;
  }).join('');
  let cardsHtml = visible.map(t => {
    const s = SECTORS.find(x => x.id === t.sector);
    const c = SECTOR_COLORS[t.sector] || '#8a9a7b';
    const isOpen = tipOpen === t.id;
    const locked = !canView(t);
    const catStyle = `background:${c}22;color:${c}`;
    let bodyHtml;
    if(locked) { bodyHtml = `<div class="tip-lock"><span>Совет доступен в уровне PRO</span><button onclick="showPaywallModal('base')">Открыть</button></div>`; }
    else { bodyHtml = `<div class="tip-text">${t.text}</div><button class="tip-add" onclick="addTipToHabit('${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M12 5v14M5 12h14"/></svg> В привычки</button>`; }
    return `<div class="tip-card ${isOpen?'open':''} ${locked?'locked':''}" data-tip="${t.id}">
      <div class="tip-head" onclick="toggleTip('${t.id}')">
        <div class="tip-ic">${BULB_ICON}</div>
        <div class="tip-meta"><span class="tip-cat" style="${catStyle}">${t.cat}</span><div class="tip-title">${t.title}</div></div>
        <div class="tip-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 9l6 6 6-6"/></svg></div>
      </div>
      <div class="tip-body">${bodyHtml}<div class="tip-sphere"><span class="dot" style="background:${c}"></span>${s?s.n:''}</div></div>
    </div>`;
  }).join('');
  container.innerHTML = `
    <div class="tips-hero"><div class="th-icon">${BULB_ICON}</div><div><h3>Советы для роста</h3><p>${freeCount} ${freeCount===1?'совет':freeCount<5?'совета':'советов'} для вас</p></div><button class="help-btn dark" onclick="showOnb('tips')">?</button></div>
    <div class="tips-filters">${filtersHtml}</div>
    ${cardsHtml}`;
  container.querySelectorAll('.tip-filter').forEach(b => { b.onclick = () => { tipFilter = b.dataset.tf; tipOpen = null; renderTips(); }; });
}
function toggleTip(id) { tipOpen = tipOpen === id ? null : id; renderTips(); }
function addTipToHabit(id) {
  const t = TIPS.find(x => x.id === id);
  if(!t) return;
  if(S.habits.some(h => h.text === t.habit)) { alert('Такая привычка уже есть в трекере'); return; }
  S.habits.push({ id:'h'+Date.now(), text:t.habit, sect:t.sector, streak:0, lastDone:'', completedDates:[], bestStreak:0 });
  save();
  alert('Добавлено в привычки ✓');
}

function renderProducts(){
  const c = document.getElementById('baseProducts');
  const hero = `<div class="tips-hero"><div class="th-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></div><div><h3>Продукты</h3><p>Программы и материалы от наставника</p></div></div>`;

  const typeLabels = {checklist:'Чек-лист', guide:'Гайд', intensive:'Интенсив', channel:'ТГ-канал', course:'Курс', session:'Сессия'};
  const types = ['all','checklist','guide','intensive','channel','course','session'];

  let filtersHtml = `<button class="product-filter ${productFilter==='all'?'on':''}" data-pf="all">Все</button>`;
  types.slice(1).forEach(t => {
    filtersHtml += `<button class="product-filter ${productFilter===t?'on':''}" data-pf="${t}">${typeLabels[t]||t}</button>`;
  });

  const visible = productFilter === 'all' ? PRODUCTS : PRODUCTS.filter(p => p.type === productFilter);

  const cards = visible.map(p => {
    const badgeHtml = p.badge ? `<span class="product-badge ${p.badge==='NEW'?'new':'hit'}">${p.badge}</span>` : '';
    const priceHtml = p.price ? `<div class="product-price">${p.price}</div>` : '';
    return `
      <div class="product-card">
        <div class="product-ic">${iconSvg(p.icon, 24)}</div>
        <div class="product-meta">
          <div class="product-type">${p.typeLabel}</div>
          <div class="product-title">${p.title}</div>
          <div class="product-desc">${p.desc}</div>
          <div class="product-footer">
            ${badgeHtml}
            ${priceHtml}
            <button class="product-btn" onclick="window.open('${p.link}','_blank')">Открыть <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14L21 3"/></svg></button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  c.innerHTML = hero + `<div class="product-filters">${filtersHtml}</div>` + cards;
  c.querySelectorAll('.product-filter').forEach(b => { b.onclick = () => { productFilter = b.dataset.pf; renderProducts(); }; });
}

function showMentor(){
  if(!hasAccess('mentor')) { showPaywallModal('diag'); return; }
  const drains=SECTORS.filter(s=>S.sectors[s.id].score<=-5).map(s=>s.n);
  const highEnergy=SECTORS.filter(s=>S.sectors[s.id].score>=5).map(s=>s.n);
  let msg;
  if(drains.length>=2)msg='Сначала энергетические дыры: '+drains.join(', ');
  else if(highEnergy.length<=1)msg='Начни со Здоровья и фундамента';
  else if(highEnergy.length>=3)msg='Баланс положительный. Добавь пустые источники с желаниями в фокус';
  else msg='В работе';
  const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Совет наставника</h3><p style="font-size:14px;line-height:1.6;color:var(--ink-soft);margin-bottom:16px">${msg}</p><p class="hint" style="margin-bottom:16px">Подсказка, не приказ. Руль — у тебя.</p><button class="btn ghost" onclick="closeModal()">Понятно</button>`;document.getElementById('modalOverlay').classList.add('on');
}
function closeModal(){document.getElementById('modalOverlay').classList.remove('on');}

// ===== ПРОФИЛЬ =====
function renderMe(){
  document.getElementById('inName').value = S.name || '';
  updateAvatar(); updateProfileEmail(); updatePlanInfo();
  renderProfileTariffInfo();
}
function updateAvatar(){
  const name = (S.name || 'Я').trim();
  const initial = name.charAt(0).toUpperCase() || 'М';
  document.getElementById('profileAvatar').textContent = initial;
}
function updateProfileEmail(){ document.getElementById('profileEmail').textContent = userEmail || '—'; }
function updatePlanInfo() {
  const planInfo = document.getElementById('planInfo');
  const planNames = { free: 'Free', pro: 'PRO', premium: 'Premium' };
  const planName = planNames[userPlan] || 'Free';
  const planClass = userPlan || 'free';
  const taglines = {
    free: 'Колесо баланса, карта желаний, трекер привычек, планировщик целей и желаний, дневник, тест на выгорание, SMART-цель, Правило 1-3-5, Квадрат Декарта и вводные материалы программы.',
    pro: 'Всё из Free плюс полная база знаний (24 гайда и 24 совета), диагностика (тесты на гормон и ресурс), инструменты (HARD, Эйзенхауэр, Декомпозиция), практика «5 Почему» и совет наставника.',
    premium: 'Всё из PRO плюс 15 модулей программы наставника с библиотекой материалов, дневник рефлексии с итогами и наградами, практика «Путь вверх» (7 уровней Маслоу) и обратная связь от наставника.'
  };
  planInfo.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
      <span class="profile-plan-badge ${planClass}">${planName}${isAdmin() ? ' · Админ' : ''}</span>
      ${userPlan === 'free' && !isAdmin() ? '<button class="btn sm pro" onclick="showTariffComparison()" style="width:auto">Изменить уровень</button>' : ''}
      ${userPlan === 'pro' && !isAdmin() ? '<button class="btn sm pro" onclick="showTariffComparison()" style="width:auto">Перейти на Premium</button>' : ''}
    </div>
    <div class="profile-plan-tagline">${taglines[userPlan] || taglines.free}</div>
    <div class="hint">
      ${isAdmin() ? 'Полный доступ ко всем разделам (администратор).' :
        userPlan === 'free' ? 'Базовые функции. PRO открывает полную диагностику, базу и инструменты, Premium — модули, дневник и практику «Путь вверх».' :
        userPlan === 'pro' ? 'Диагностика, база и инструменты разблокированы. Premium добавит модули, дневник и практику «Путь вверх».' :
        'Максимальный доступ ко всем разделам.'}
    </div>`;
}
document.getElementById('saveMe').onclick = () => {
  S.name = document.getElementById('inName').value.trim() || 'Моя карта';
  save(); updateAvatar(); alert('Сохранено');
};

function renderProfileTariffInfo() {
  const container = document.getElementById('profileTariffInfo');
  if (!container) return;

  const createdAt = S._createdAt;
  const lastSignIn = S._lastSignInAt;
  const planExpiresAt = S.planExpiresAt;
  const planHistory = S.planHistory || [];

  const isExpired = (str) => {
    if (!str) return false;
    const t = new Date(str).getTime();
    return !isNaN(t) && t < Date.now();
  };

  const daysLeft = (() => {
    if (!planExpiresAt) return null;
    const t = new Date(planExpiresAt).getTime();
    if (isNaN(t)) return null;
    return Math.ceil((t - Date.now()) / 864e5);
  })();

  let html = '<div class="profile-info-card">';

  if (createdAt) {
    html += `
      <div class="profile-info-row">
        <span class="profile-info-label">Дата регистрации</span>
        <span class="profile-info-value">${fmtDate(createdAt)}</span>
      </div>`;
  }
  if (lastSignIn) {
    html += `
      <div class="profile-info-row">
        <span class="profile-info-label">Последний вход</span>
        <span class="profile-info-value">${fmtDate(lastSignIn)}</span>
      </div>`;
  }
  if (planExpiresAt) {
    const expired = isExpired(planExpiresAt);
    html += `
      <div class="profile-info-row">
        <span class="profile-info-label">Срок уровня</span>
        <span class="profile-info-value" style="color:${expired ? '#c47a5a' : '#6b7f6b'}">
          ${expired ? 'Истёк' : 'Действует до'}: ${fmtDate(planExpiresAt)}
        </span>
      </div>`;
    if (!expired && daysLeft !== null && daysLeft <= 7) {
      const word = plural(daysLeft, ['день', 'дня', 'дней']);
      const msg = daysLeft <= 0
        ? 'Уровень истекает сегодня. Если не продлить, аккаунт перейдёт на Free.'
        : `Уровень истекает через ${daysLeft} ${word}. Если не продлить, аккаунт перейдёт на Free.`;
      html += `<div class="profile-warning"><strong>⚠️ ${msg}</strong></div>`;
    }
  } else {
    html += `
      <div class="profile-info-row">
        <span class="profile-info-label">Срок уровня</span>
        <span class="profile-info-value" style="color:#6b7f6b">Бессрочно</span>
      </div>`;
  }

  if (planHistory.length > 0) {
    html += '<div class="profile-section-title">История уровней</div><div style="max-height:220px;overflow-y:auto">';
    planHistory.slice().reverse().slice(0, 5).forEach(h => {
      const expired = h.expiresAt ? isExpired(h.expiresAt) : false;
      html += `
        <div class="profile-history-item">
          <div class="profile-history-date">${fmtDate(h.date)}</div>
          <div class="profile-history-change">
            <span class="profile-plan-badge ${h.from}">${(h.from || '—').toUpperCase()}</span>
            <span class="arrow">→</span>
            <span class="profile-plan-badge ${h.to}">${(h.to || '—').toUpperCase()}</span>
          </div>
          <div class="profile-history-exp ${expired ? 'expired' : ''}">${h.expiresAt ? (expired ? 'Истёк: ' : 'До: ') + fmtDate(h.expiresAt) : 'Бессрочно'}</div>
          ${h.note ? `<div class="profile-history-note">«${h.note}»</div>` : ''}
          <div class="profile-history-exp" style="color:var(--ink-light)">Изменил: ${h.changedBy || 'admin'}</div>
        </div>`;
    });
    html += '</div>';
  }

  html += '</div>';
  container.innerHTML = html;
}

// ===== ПАРОЛЬ И УДАЛЕНИЕ =====
function openPasswordModal(){
  const m = document.getElementById('modalContent');
  m.innerHTML = `<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Сменить пароль</h3><p class="hint" style="margin-bottom:14px">Введи текущий пароль и новый (минимум 6 символов).</p><label class="hint">Текущий пароль</label><input id="oldPass" type="password" style="margin:6px 0 10px"><label class="hint">Новый пароль</label><input id="newPass" type="password" style="margin:6px 0 10px"><div id="passStatus" class="hint" style="margin-bottom:10px"></div><button class="btn" onclick="doChangePassword()">Сменить пароль</button>`;
  document.getElementById('modalOverlay').classList.add('on');
}
async function doChangePassword(){
  const oldP = document.getElementById('oldPass').value;
  const newP = document.getElementById('newPass').value;
  const status = document.getElementById('passStatus');
  if(!oldP || !newP){status.textContent='Заполни оба поля';return;}
  if(newP.length<6){status.textContent='Минимум 6 символов';return;}
  status.textContent='Меняем…';
  try {
    const user = window.firebaseAuth.currentUser;
    const cred = window.firebaseEmailCred.credential(userEmail, oldP);
    await window.firebaseReauthenticate(user, cred);
    await window.firebaseUpdatePassword(user, newP);
    status.textContent='Пароль изменён ✓'; setTimeout(closeModal, 1200);
  } catch(err){
    status.textContent = 'Ошибка: ' + (err.code==='auth/wrong-password' ? 'Неверный текущий пароль' : err.code==='auth/invalid-credential' ? 'Неверный пароль' : err.message);
  }
}
function openDeleteModal(){
  const m = document.getElementById('modalContent');
  m.innerHTML = `<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Удалить аккаунт</h3><p class="hint" style="margin-bottom:14px">Это действие необратимо. Будут удалены:</p><ul style="font-size:13px;color:var(--ink-soft);margin:0 0 14px 20px;line-height:1.6"><li>Все данные в облаке (действия, цели, дневник)</li><li>Аккаунт ${userEmail || ''}</li></ul><p class="hint" style="margin-bottom:14px">Для подтверждения введи пароль:</p><input id="delPass" type="password" placeholder="Пароль" style="margin-bottom:10px"><div id="delStatus" class="hint" style="margin-bottom:10px"></div><button class="btn" style="background:#c47a5a" onclick="doDeleteAccount()">Удалить навсегда</button>`;
  document.getElementById('modalOverlay').classList.add('on');
}
async function doDeleteAccount(){
  const pass = document.getElementById('delPass').value;
  const status = document.getElementById('delStatus');
  if(!pass){status.textContent='Введи пароль';return;}
  status.textContent='Удаляем…';
  try {
    const user = window.firebaseAuth.currentUser;
    const cred = window.firebaseEmailCred.credential(userEmail, pass);
    await window.firebaseReauthenticate(user, cred);
    await window.firebaseDeleteDoc(window.firebaseDoc(window.firebaseDb, 'users', userId));
    await user.delete();
    status.textContent='Аккаунт удалён'; setTimeout(() => { closeModal(); location.reload(); }, 1500);
  } catch(err){
    let msg = err.message;
    if(err.code === 'auth/wrong-password') msg = 'Неверный пароль';
    else if(err.code === 'auth/invalid-credential') msg = 'Неверный пароль';
    else if(err.code === 'auth/requires-recent-login') msg = 'Выйди и войди заново, потом повтори удаление';
    else if(err.code === 'auth/credential-in-use') msg = 'Этот аккаунт привязан к другому способу входа';
    status.textContent = 'Ошибка: ' + msg;
  }
}
async function doLogout(){
  if(!confirm('Выйти из аккаунта? Данные останутся в облаке.')) return;
  await window.firebaseSignOut(window.firebaseAuth);
}

function setAuthStatus(text, type){
  const el = document.getElementById('authStatus');
  el.textContent = text; el.className = 'auth-status' + (type ? ' ' + type : '');
}
document.getElementById('authSignInBtn').onclick = async () => {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if(!email || !password){setAuthStatus('Введи email и пароль','error');return;}
  setAuthStatus('Вход…','');
  try { await window.firebaseSignInEmail(window.firebaseAuth, email, password); setAuthStatus('Вход выполнен','success'); }
  catch(err){ setAuthStatus('Ошибка: ' + (err.code === 'auth/user-not-found' ? 'Пользователь не найден. Проверь email.' : err.code === 'auth/wrong-password' ? 'Неверный пароль.' : err.code === 'auth/invalid-credential' ? 'Неверный email или пароль.' : err.message),'error'); }
};
document.getElementById('authSignUpBtn').onclick = async () => {
  const email = document.getElementById('authEmail').value.trim();
  const password = document.getElementById('authPassword').value;
  if(!email || !password){setAuthStatus('Введи email и пароль','error');return;}
  if(password.length < 6){setAuthStatus('Пароль минимум 6 символов','error');return;}
  setAuthStatus('Регистрация…','');
  try {
    await window.firebaseCreateUser(window.firebaseAuth, email, password);
    setAuthStatus('Аккаунт создан','success');
  }
  catch(err){ setAuthStatus('Ошибка: ' + (err.code === 'auth/email-already-in-use' ? 'Email уже зарегистрирован. Войди.' : err.message),'error'); }
};

// ===== ОНБОРДИНГ =====
function showOnb(key){
  currentOnbKey = key || 'wheel';
  onbStep = 0;
  renderOnbStep();
  document.getElementById('onbOverlay').classList.add('on');
}
function renderOnbStep(){
  const steps = ONBOARDS[currentOnbKey] || ONBOARDS.wheel;
  const s = steps[onbStep];
  document.getElementById('onbTag').textContent = s.tag;
  document.getElementById('onbTitle').textContent = s.title;
  document.getElementById('onbText').textContent = s.text;
  document.getElementById('onbDots').innerHTML = steps.map((_,i)=>`<span class="${i===onbStep?'on':''}"></span>`).join('');
  document.getElementById('onbNext').textContent = onbStep===steps.length-1?'Понятно →':'Далее →';
}
document.getElementById('onbNext').onclick=()=>{
  const steps = ONBOARDS[currentOnbKey] || ONBOARDS.wheel;
  if(onbStep<steps.length-1){onbStep++;renderOnbStep();}
  else{
    if(typeof S.onbDone !== 'object' || S.onbDone === null) S.onbDone = {};
    S.onbDone[currentOnbKey] = true; save(); closeOnb();
  }
};
function closeOnb(){document.getElementById('onbOverlay').classList.remove('on');}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>go(t.dataset.t));

// ===== FIREBASE LISTENER =====
function startFirebaseListener(){
  if(!window.firebaseOnAuth) return;
  window.firebaseOnAuth(window.firebaseAuth, (user) => {
    if(user){
      userId = user.uid;
      userEmail = user.email || null;
      window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb, 'users', userId))
        .then(snapshot => {
          if(snapshot.exists()){
            const cloudData = snapshot.data().data;
            if(cloudData && cloudData.sectors){ S = cloudData; localStorage.setItem(KEY, JSON.stringify(S)); }
            const userData = snapshot.data();
            userPlan = userData.plan || 'free';

            if (user.metadata) {
              const patch = { email: user.email };
              if (!userData.createdAt && user.metadata.creationTime) {
                patch.createdAt = user.metadata.creationTime;
              }
              if (user.metadata.lastSignInTime) {
                patch.lastSignInAt = user.metadata.lastSignInTime;
              }
              window.firebaseSetDoc(
                window.firebaseDoc(window.firebaseDb, 'users', userId),
                patch,
                { merge: true }
              ).catch(err => console.error('Auth metadata sync:', err));
            }

            if (userData.planExpiresAt) S.planExpiresAt = userData.planExpiresAt;
            if (userData.planHistory) S.planHistory = userData.planHistory;
            S._createdAt = userData.createdAt || (user.metadata && user.metadata.creationTime) || null;
            S._lastSignInAt = (user.metadata && user.metadata.lastSignInTime) || userData.lastSignInAt || null;
          } else {
            userPlan = 'free';
            if (user.metadata) {
              const initialDoc = {
                email: user.email,
                plan: 'free',
                createdAt: user.metadata.creationTime,
                lastSignInAt: user.metadata.lastSignInTime,
                updatedAt: Date.now(),
                data: {
                  name: 'Моя карта',
                  motto: '',
                  sectors: {},
                  actions: [],
                  habits: [],
                  goals: [],
                  wishes: [],
                  diary: [],
                  dayTasks: {},
                  history: {},
                  questProgress: {},
                  guideProgress: {},
                  testResults: {},
                  toolsResults: {},
                  today: new Date().toDateString(),
                  onbDone: {}
                }
              };
              window.firebaseSetDoc(
                window.firebaseDoc(window.firebaseDb, 'users', userId),
                initialDoc
              ).catch(err => console.error('Initial doc creation error:', err));
              S._createdAt = user.metadata.creationTime;
              S._lastSignInAt = user.metadata.lastSignInTime;
            }
          }
          if(typeof S.onbDone === 'boolean'){ S.onbDone = S.onbDone ? {wheel:true} : {}; }
          showApp();
          checkPlanExpiry();
          if(!S.onbDone || !S.onbDone.wheel) setTimeout(() => showOnb('wheel'), 400);
        })
        .catch(err => {
          console.error('Cloud load error:', err);
          userPlan = 'free'; showApp();
          checkPlanExpiry();
          if(!S.onbDone || !S.onbDone.wheel) setTimeout(() => showOnb('wheel'), 400);
        });
    } else {
      userId = null; userEmail = null; userPlan = 'free'; hideApp(); setAuthStatus('','');
    }
  });
}

if(window.firebaseReady){ startFirebaseListener(); } else { window.onFirebaseReady = startFirebaseListener; }

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('SW registered:', reg.scope))
      .catch((err) => console.log('SW failed:', err));
  });
}

rollDay();
