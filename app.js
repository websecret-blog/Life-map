// app.js v5.4
var KEY = 'space_v54';
var activeFilter = 'all';
var onbStep = 0, currentOnbKey = 'wheel';
var userId = null, userEmail = null, userPlan = 'free';
var saveDebounce = null, appReady = false;
var wishFilter = 'all', wishMaslowFilter = 'all', wishMapFilter = 'all';
var goalsCalendarMonth = new Date();
var productFilter = 'all', diarySummaryPeriod = 'month';
var calendarFilter = 'all', currentMaslowStep = 0;
var eisenhowerMode = 'all', eisenhowerDate = new Date().toISOString().split('T')[0];
var decomposeState = { goal:'', subgoals:[], mode:'new', linkedGoalId:null, freeTaskIds:[] };
var tipOpen = null, tipFilter = 'all', guideFilter = 'all';
var currentTest = null, currentQuestion = 0, testAnswers = [];
var currentQuest = null;
var treeFilter = 'all', treeSort = 'deadline'; // v5.4 п.35
var ADMIN_UID = 'Ky8RVPWU6RcnvMN8awqFuWxskvr1';
function isAdmin(){ return userId === ADMIN_UID; }

// ===== ОГРАНИЧЕНИЕ ДОСТУПА ПО УРОВНЯМ =====
var PLAN_ACCESS = {
  free: ['state','focus','plan','reflection','programs','base','me','wheel','wmap','monitor','tracker','calendar','tree','tools_smart','tools_rule135','tests_burnout','diary','quotes','quests_free','guides_free','tips_free'],
  pro: ['state','focus','plan','reflection','programs','base','me','wheel','wmap','monitor','tracker','calendar','tree','tools_smart','tools_hard','tools_eisenhower','tools_rule135','tools_decompose','tests_burnout','tests_hormone','tests_resource','analysis_descartes','analysis_why5','diary','quotes','quests_free','quests_pro','guides_all','tips_all'],
  premium: ['state','focus','plan','reflection','programs','base','me','wheel','wmap','monitor','tracker','calendar','tree','tools_smart','tools_hard','tools_eisenhower','tools_rule135','tools_decompose','tests_burnout','tests_hormone','tests_resource','analysis_descartes','analysis_why5','diary','quotes','quests_free','quests_pro','quests_premium','guides_all','tips_all','modules_all','practices_maslow']
};

function hasAccess(feature){ if(isAdmin()) return true; return (PLAN_ACCESS[userPlan] || PLAN_ACCESS.free).includes(feature); }
function canView(item){ if(isAdmin()) return true; if(item.isFree) return true; if(item.requiredPlan==='pro') return userPlan==='pro'||userPlan==='premium'; if(item.requiredPlan==='premium') return userPlan==='premium'; return userPlan==='pro'||userPlan==='premium'; }
function canViewPremium(item){ if(isAdmin()||item.isFree) return true; return userPlan==='premium'; }
function isPremium(){ return isAdmin()||userPlan==='premium'; }
function isPro(){ return isAdmin()||userPlan==='pro'||userPlan==='premium'; }

// ===== ВСПОМОГАТЕЛЬНЫЕ =====
function plural(n,forms){ const a=n%10,b=n%100; if(a===1&&b!==11)return forms[0]; if(a>=2&&a<=4&&(b<10||b>=20))return forms[1]; return forms[2]; }
function fmtDate(d){ if(!d)return '—'; const x=new Date(d); return isNaN(x.getTime())?'—':x.toLocaleString('ru-RU'); }
function todayStr(){ return new Date().toDateString(); }
function dateKey(d){ return d.toISOString().split('T')[0]; }
function getTodayKey(){ return dateKey(new Date()); }
function getDayKey(o){ const d=new Date(); d.setDate(d.getDate()+o); return dateKey(d); }
function getMoodClass(m){ if(!m)return ''; if(m<=3)return 'mood-low'; if(m<=5)return 'mood-mid-low'; if(m<=7)return 'mood-mid'; if(m<=9)return 'mood-mid-high'; return 'mood-high'; }
function getMoodColor(m){ if(!m)return '#a89f95'; if(m<=3)return '#c47a5a'; if(m<=5)return '#b89860'; if(m<=7)return '#d4a843'; if(m<=9)return '#8a9a7b'; return '#5a6b4f'; }
function getFrequentWord(){
  if(!S.diary||!S.diary.length) return {word:'—',count:0};
  const stop=new Set(['что','как','это','быть','мне','себя','очень','когда','где','все','весь','потому','поэтому','тоже','еще','уже','только','может','нужно','надо','хочу','хочется','день','сегодня','было','была','были','буду','будет','который','самая','самый','сами','себе','того','тоже','также','только','чтобы','хотя','если','или','и','в','не','на','я','он','она','они','мы','вы','ты','но','а','по','к','у','с','за','о','об','для','там','тут','здесь','сейчас','потом','тогда','много','мало','чуть','почти','совсем','полностью','всегда','никогда','иногда','часто','редко','обычно','так','вот','же','бы','да','нет','мой','твой','наш','ваш','свой','этот','тот','такой','какой','чей','сколько','столько','больше','меньше']);
  const text=S.diary.map(e=>e.insights||'').join(' ').toLowerCase();
  const words=text.match(/[а-яёa-z]+/g)||[];
  const freq={};
  words.forEach(w=>{ if(w.length>3&&!stop.has(w)) freq[w]=(freq[w]||0)+1; });
  const sorted=Object.entries(freq).sort((a,b)=>b[1]-a[1]);
  return sorted.length?{word:sorted[0][0],count:sorted[0][1]}:{word:'—',count:0};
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
        history.push({ from: oldPlan, to: 'free', date: now, changedBy: 'system', note: 'Автоматический сброс: срок истёк', expiresAt: null });
        await window.firebaseSetDoc(ref, { plan: 'free', planExpiresAt: null, planHistory: history, updatedAt: Date.now() }, { merge: true });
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

// v5.4 п.3: PAYWALL с описаниями из PAYWALL_INFO
function showPaywallModal(f){
  const info = PAYWALL_INFO[f] || {title:'Раздел', what:'Доступен в платном уровне.', where:'', plan:'PRO'};
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <div style="text-align:center;margin-bottom:16px">
      <div style="width:56px;height:56px;border-radius:50%;background:var(--accent-soft);color:#fff;display:grid;place-items:center;margin:0 auto 14px">${iconSvg('lock',28)}</div>
      <h3>${info.title}</h3>
      <p class="hint" style="margin-bottom:16px">${info.what}</p>
    </div>
    ${info.where ? `<div class="paywall-nav">→ ${info.where}</div>` : ''}
    <div class="paywall-contact">
      <p>Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br>
      Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a></p>
      <p class="paywall-phrase">«Хочу Карту жизни. Уровень ${info.plan}»</p>
    </div>
    <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Уровни доступа</button>
    <button class="btn ghost" onclick="closeModal()">Понятно</button>`;
  document.getElementById('modalOverlay').classList.add('on');
}

// v5.4 п.2: формат «Вкладка: функции — зачем»
function showTariffComparison(){
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
    <h3 style="text-align:center">Что входит в каждый уровень</h3>
    <div class="tariff-cards">
      <div class="tariff-card">
        <h4>Free</h4>
        <div class="tariff-desc">Всё для старта</div>
        <ul>
          <li><b>Состояние:</b> Колесо баланса и Карта желаний — видно, где 12 сфер дают энергию, а где пустые зоны</li>
          <li><b>Фокус:</b> Монитор, Трекер привычек, Календарь — ежедневный ритм и фокус дня</li>
          <li><b>План:</b> Дерево целей, SMART, Правило 1-3-5 — ставить цели и планировать день</li>
          <li><b>Рефлексия:</b> Тест на выгорание, Дневник — честный взгляд на состояние</li>
          <li><b>Программы:</b> Вводный квест «Карта ресурсов» — знакомство с приложением</li>
          <li><b>База:</b> 1 гайд и 1 совет в каждой сфере — база для старта</li>
        </ul>
      </div>
      <div class="tariff-card featured">
        <h4>PRO</h4>
        <div class="tariff-desc">Осознанная работа</div>
        <ul>
          <li>Всё из Free</li>
          <li><b>План:</b> HARD, Матрица Эйзенхауэра, Декомпозиция — формулировать зажигающие цели и раскладывать их</li>
          <li><b>Рефлексия:</b> Тесты на гормон и ресурс, Анализ (Декарт, 5 Почему) — глубже понимать себя</li>
          <li><b>База:</b> Все 24 гайда и 24 совета — полное покрытие 12 сфер</li>
          <li><b>Программы:</b> Квесты PRO — «30 дней ритма», «Неделя без выгорания»</li>
          <li class="no">Модули программы и практика «Путь вверх» (Premium)</li>
        </ul>
      </div>
      <div class="tariff-card premium-card">
        <h4>Premium</h4>
        <div class="tariff-desc">Полное сопровождение</div>
        <ul>
          <li>Всё из PRO</li>
          <li><b>Программы:</b> Все 15 модулей программы наставника + Библиотека материалов</li>
          <li><b>Программы:</b> Практика «Путь вверх» — работа с 7 уровнями Маслоу</li>
          <li><b>Программы:</b> Все квесты</li>
        </ul>
      </div>
    </div>
    <div class="tariff-contact">
      Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br>
      Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a>
      <p class="paywall-phrase">«Хочу Карту жизни. Уровень такой-то»</p>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
}

// v5.4 п.1: «Переход на другой уровень»
function showUpgradeModal() {
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Переход на другой уровень</h3>
    <p class="hint" style="margin-bottom:14px">Чтобы изменить уровень, напиши:</p>
    <p style="font-size:14px;line-height:1.7;color:var(--ink);margin-bottom:14px">
      Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft);font-weight:500">@romanistkasecret_bot</a><br>
      Почта: <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft);font-weight:500">romanistka.secret@yandex.ru</a>
    </p>
    <p class="hint" style="margin-bottom:14px">С фразой: «Хочу Карту жизни. Уровень такой-то» (Free / PRO / Premium)</p>
    <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Посмотреть уровни доступа</button>
    <button class="btn ghost" onclick="closeModal()">Понятно</button>
  `;
  document.getElementById('modalOverlay').classList.add('on');
}

// ===== ДАННЫЕ =====
var S = fresh(), curTab='state', curSub={state:'wheel',focus:'monitor',plan:'tree',reflection:'tests',programs:'quests',base:'guides'};

function fresh(){
  const sec={};SECTORS.forEach(s=>sec[s.id]={sign:'empty',score:0,dominantFuel:null});
  return {name:'Моя карта',motto:'',sectors:sec,
    actions:[{id:'a1',text:'Бегать 3 раза в неделю',sect:'health',pleasant:true,active:true,social:false},{id:'a2',text:'Смотреть кино',sect:'pleasure',pleasant:true,active:false,social:false},{id:'a3',text:'Сдавать отчёты',sect:'work',pleasant:false,active:false,social:false},{id:'a4',text:'Встречи с друзьями',sect:'friends',pleasant:true,active:false,social:true}],
    habits:[{id:'h1',text:'Зарядка 5 мин',sect:'health',streak:12,lastDone:new Date().toDateString(),completedDates:[],bestStreak:12},{id:'h2',text:'Учить 5 слов',sect:'learn',streak:7,lastDone:new Date().toDateString(),completedDates:[],bestStreak:7}],
    goals:[{id:'g1',text:'Английский до B1',sect:'learn',deadline:'2026-09-01',criterion:'Сдать тест B1',progress:33,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null}],
    wishes:[{id:'w1',text:'Хочу на море',sect:'pleasure',status:'active',createdAt:Date.now()-864e5*30,note:'',maslowLevel:null,resolveBy:null},{id:'w2',text:'Хочу новую работу',sect:'work',status:'active',createdAt:Date.now()-864e5*10,note:'',maslowLevel:null,resolveBy:null}],
    tasks:[], diary:[], dayPlan:null,
    history:{},questProgress:{},guideProgress:{},testResults:{},toolsResults:{},
    today:new Date().toDateString(),onbDone:{},lastQuoteDate:null,lastQuoteIndex:0,mentorSeen:{},planHistory:[]};
}

function migrateHabits(){ if(!S.habits)S.habits=[]; S.habits.forEach(h=>{ if(!h.completedDates)h.completedDates=[]; if(!h.bestStreak)h.bestStreak=h.streak||0; if(!h.frozen)h.frozen=false; if(!h.frozenUntil)h.frozenUntil=null; }); }
function migrateWishes(){ if(!S.wishes)S.wishes=[]; S.wishes.forEach(w=>{ if(!w.status)w.status='active'; if(!w.createdAt)w.createdAt=Date.now(); if(!w.note)w.note=''; if(!w.maslowLevel)w.maslowLevel=null; if(!w.resolveBy)w.resolveBy=null; }); }
function migrateGoals(){ if(!S.goals)S.goals=[]; S.goals.forEach(g=>{ if(!g.priority)g.priority='medium'; if(!g.subgoals)g.subgoals=[]; if(!g.createdAt)g.createdAt=Date.now(); if(!g.sourceTool)g.sourceTool='manual'; if(!g.toolData)g.toolData={}; g.subgoals.forEach(sg=>{ if(!sg.tasks)sg.tasks=[]; }); }); }
function migrateTasks(){
  if(!S.tasks)S.tasks=[];
  if(S._tasksMigrated) return;
  S.goals.forEach(g=>{
    if(g.tasks&&g.tasks.length){ g.tasks.forEach(t=>{ S.tasks.push({id:t.id||('gt'+Date.now()+Math.random()),text:t.text,goalId:g.id,subgoalId:null,date:t.deadline||null,quadrant:'',size:'',done:t.done||false,priority:t.priority||'medium',createdAt:t.createdAt||Date.now()}); }); g.tasks=[]; }
  });
  if(S.dayTasks){ Object.keys(S.dayTasks).forEach(date=>{ S.dayTasks[date].forEach(t=>{ S.tasks.push({id:t.id||('dt'+Date.now()+Math.random()),text:t.text,goalId:t.goalId||null,subgoalId:null,date:date,quadrant:'',size:t.size||'',done:t.done||false,priority:'medium',createdAt:t.createdAt||Date.now()}); }); }); S.dayTasks={}; }
  S._tasksMigrated=true;
}
function migrateAll(){ migrateHabits(); migrateWishes(); migrateGoals(); migrateTasks(); if(!S.dayPlan)S.dayPlan=null; if(!S.mentorSeen)S.mentorSeen={}; if(!S.planHistory)S.planHistory=[]; recalcAllGoalPriorities(); }

function save(){
  localStorage.setItem(KEY,JSON.stringify(S));
  if(userId&&window.firebaseDb){
    clearTimeout(saveDebounce);
    saveDebounce=setTimeout(()=>{ S.updatedAt=Date.now(); const p={data:S,updatedAt:S.updatedAt,email:userEmail,plan:userPlan}; if(S._createdAt)p.createdAt=S._createdAt; if(S._lastSignInAt)p.lastSignInAt=S._lastSignInAt; window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),p,{merge:true}).catch(e=>console.error(e)); },1000);
  }
}

function showApp(){ document.getElementById('authOverlay').classList.remove('on'); document.getElementById('mainWrap').style.display='block'; document.getElementById('mainTabs').style.display='flex'; appReady=true; migrateAll(); if(!S.questProgress)S.questProgress={}; if(!S.guideProgress)S.guideProgress={}; if(!S.testResults)S.testResults={}; if(!S.toolsResults)S.toolsResults={}; if(!S._treeOpen)S._treeOpen={}; updateTabLocks(); show(); checkDailyQuote(); }
function hideApp(){ document.getElementById('authOverlay').classList.add('on'); document.getElementById('mainWrap').style.display='none'; document.getElementById('mainTabs').style.display='none'; appReady=false; }
function updateTabLocks(){}

function rollDay(){
  if(S.today!==todayStr()){
    const y=new Date(Date.now()-864e5).toDateString();
    S.habits.forEach(h=>{ if(h.frozen&&h.frozenUntil&&h.frozenUntil<todayStr()){h.streak=0;h.frozen=false;h.frozenUntil=null;} else if(!h.completedDates.includes(y)&&h.streak>0){ if(!h.frozen){h.frozen=true;h.frozenUntil=todayStr();} else {h.streak=0;h.frozen=false;h.frozenUntil=null;} } });
    S.today=todayStr(); save();
  }
}

function determineFuel(a){ if(a.pleasant&&a.social)return 'oxytocin'; if(a.pleasant&&a.active)return 'endorphin'; if(a.pleasant&&!a.active)return 'dopamine'; if(!a.pleasant&&a.active)return 'adrenaline'; return 'cortisol'; }
function getVerdict(s){ if(s<=-5)return{label:'Энергетический дефицит',cls:'verdict-drain'}; if(s<0)return{label:'Отрицательный баланс',cls:'verdict-negative'}; if(s===0)return{label:'Нейтральный баланс',cls:'verdict-neutral'}; if(s<=5)return{label:'Положительный баланс',cls:'verdict-positive'}; return{label:'Высокий баланс',cls:'verdict-high'}; }

var TITLES={state:'Состояние',focus:'Фокус',plan:'План',reflection:'Рефлексия',programs:'Программы',base:'База',me:'Профиль'};

// v5.4 п.18: programs доступен на free, проверка внутри
function go(t){
  if(t==='reflection' && !hasAccess('diary')){showPaywallModal('diary');return;}
  curTab=t; show();
}

function show(){
  if(!appReady)return;
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.dataset.p===curTab));
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('on',t.dataset.t===curTab));
  document.getElementById('headerTitle').textContent=TITLES[curTab]||'';
  if(curTab==='reflection' && !hasAccess('diary')){ renderPaywallForTab('diary'); return; }
  if(curTab==='state')renderState();
  if(curTab==='focus')renderFocus();
  if(curTab==='plan')renderPlan();
  if(curTab==='reflection')renderReflection();
  if(curTab==='programs')renderPrograms();
  if(curTab==='base')renderBase();
  if(curTab==='me')renderMe();
}

function renderPaywallForTab(feature){
  const panel=document.querySelector(`.panel[data-p="${curTab}"]`);
  if(!panel)return;
  panel.querySelectorAll('.sub').forEach(s=>s.classList.remove('on'));
  const first=panel.querySelector('.sub');
  if(first)first.classList.add('on');
  const container=first?.firstElementChild;
  if(container){
    container.innerHTML=`<div class="paywall-card" style="margin-top:20px">
      <div class="lock-icon">${iconSvg('lock',28)}</div>
      <h3>Раздел недоступен</h3>
      <p class="hint" style="margin-bottom:16px">Этот раздел доступен в платном уровне.</p>
      <button class="btn" onclick="showUpgradeModal()" style="margin-bottom:8px">Перейти на другой уровень</button>
      <button class="btn ghost" onclick="showTariffComparison()">Уровни доступа</button>
    </div>`;
  }
}

document.querySelectorAll('.seg').forEach(seg=>{
  seg.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    const g=seg.dataset.group; curSub[g]=b.dataset.s;
    seg.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
    const panel=document.querySelector(`.panel[data-p="${g}"]`);
    panel.querySelectorAll('.sub').forEach(s=>s.classList.toggle('on',s.dataset.s===b.dataset.s));
    if(g==='base'){tipOpen=null;}
    show();
  });
});

// ===== СОСТОЯНИЕ =====
function computeFilteredScores(){
  const scores={},fuels={};
  SECTORS.forEach(s=>{
    let actions=S.actions.filter(a=>a.sect===s.id);
    if(activeFilter==='energy')actions=actions.filter(a=>a.pleasant);
    else if(activeFilter==='drain')actions=actions.filter(a=>!a.pleasant);
    else if(activeFilter!=='all'&&FUEL_COLORS[activeFilter])actions=actions.filter(a=>determineFuel(a)===activeFilter);
    const score=actions.reduce((sum,a)=>sum+(a.pleasant?1:-1),0);
    const fc={endorphin:0,dopamine:0,oxytocin:0,cortisol:0,adrenaline:0};
    actions.forEach(a=>{fc[determineFuel(a)]++;});
    scores[s.id]=score; fuels[s.id]=actions.length?Object.entries(fc).sort((a,b)=>b[1]-a[1])[0][0]:null;
  });
  return {scores,fuels};
}
function renderState(){
  const {scores,fuels}=computeFilteredScores();
  SECTORS.forEach(s=>{S.sectors[s.id].score=scores[s.id];S.sectors[s.id].dominantFuel=fuels[s.id];});
  renderBalance(); renderRadar(); renderSectList(); renderFilters(); renderWishMap();
}
function renderFilters(){
  const filters=[{id:'all',label:'Всё',color:null},{id:'energy',label:'Источник',color:'#b89860'},{id:'drain',label:'Дыра',color:'#7a6b8a'},{id:'endorphin',label:'Эндорфин',color:'#6b7f6b'},{id:'dopamine',label:'Дофамин',color:'#4a9a8a'},{id:'oxytocin',label:'Окситоцин',color:'#7a9ab8'},{id:'cortisol',label:'Кортизол',color:'#c47a5a'},{id:'adrenaline',label:'Адреналин',color:'#8a5a5a'}];
  const row=document.getElementById('filterRow');
  row.innerHTML=filters.map(f=>`<button class="chip ${activeFilter===f.id?'on':''}" data-filter="${f.id}">${f.color?`<span class="dot" style="background:${f.color}"></span>`:''}${f.label}</button>`).join('');
  row.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{activeFilter=c.dataset.filter;renderState();});
  const lg=document.getElementById('radarLegend');
  if(activeFilter==='all')lg.innerHTML=`<span><i style="background:var(--energy-soft)"></i>Источник</span><span><i style="background:#7a6b8a"></i>Дыра</span>`;
  else if(activeFilter==='energy')lg.innerHTML=`<span><i style="background:var(--energy-soft)"></i>Источник энергии</span>`;
  else if(activeFilter==='drain')lg.innerHTML=`<span><i style="background:#7a6b8a"></i>Энергетическая дыра</span>`;
  else lg.innerHTML=`<span><i style="background:${FUEL_COLORS[activeFilter]}"></i>${FUEL_LABELS[activeFilter]}</span>`;
}
function renderBalance(){
  const total=SECTORS.reduce((s,x)=>s+S.sectors[x.id].score,0);
  const pct=Math.round((total/120)*100); const sign=pct>0?'+':'';
  const v=getVerdict(total); let lvl='Средний',lc='#a89f95';
  if(pct>30){lvl='Высокий';lc='var(--energy-soft)';} else if(pct<-30){lvl='Низкий';lc='#5a4b6a';}
  let pc='#a89f95'; if(total>0)pc='var(--energy-soft)'; else if(total<0)pc='#7a6b8a';
  document.getElementById('balanceCard').innerHTML=`<div class="metric-label">Общий баланс энергии${activeFilter!=='all'?' · '+getFilterLabel():''}</div><div class="metric-big"><span class="sign">${sign}</span><span style="color:${pc}">${Math.abs(pct)}%</span></div><div class="metric-sub">${total>0?'+':''}${total} из 120</div><div class="metric-scale"><div class="metric-scale-marker" style="left:${50+(pct/2)}%"></div></div><div class="metric-scale-labels"><span>−100%</span><span>0</span><span>+100%</span></div><div class="metric-footer"><div class="metric-level" style="color:${lc}"><span class="dot" style="background:${lc}"></span>${lvl} уровень</div><span class="metric-verdict ${v.cls}">${v.label}</span></div>`;
}
function getFilterLabel(){ if(activeFilter==='energy')return 'приятные'; if(activeFilter==='drain')return 'неприятные'; if(FUEL_LABELS[activeFilter])return FUEL_LABELS[activeFilter]; return ''; }
function polar(cx,cy,r,a){ const rad=(a-90)*Math.PI/180; return [cx+r*Math.cos(rad),cy+r*Math.sin(rad)]; }
function wedge(cx,cy,r0,r1,a0,a1){ const[x0,y0]=polar(cx,cy,r1,a0),[x1,y1]=polar(cx,cy,r1,a1),[x2,y2]=polar(cx,cy,r0,a1),[x3,y3]=polar(cx,cy,r0,a0); return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`; }
function renderRadar(){
  const cx=290,cy=290,R=170,step=30,MAX=10; let out='';
  for(let i=1;i<=10;i++){const r=R*(i/10);out+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e4ddd3" stroke-width="0.5"/>`;}
  SECTORS.forEach((s,i)=>{const a=i*step;const[x,y]=polar(cx,cy,R,a);out+=`<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#d4cdc4" stroke-width="0.7"/>`;});
  let gp='',rp='';
  SECTORS.forEach((s,i)=>{const sc=S.sectors[s.id].score;const df=S.sectors[s.id].dominantFuel;const a0=i*step,a1=(i+1)*step; if(sc>0&&df)gp+=wedge(cx,cy,0,(sc/MAX)*R,a0,a1); if(sc<0&&df)rp+=wedge(cx,cy,0,(Math.abs(sc)/MAX)*R,a0,a1);});
  if(gp)out+=`<path d="${gp}" fill="var(--energy-soft)" opacity="0.3" stroke="var(--energy-soft)" stroke-width="2.5" stroke-linejoin="round"/>`;
  if(rp)out+=`<path d="${rp}" fill="#7a6b8a" opacity="0.35" stroke="#7a6b8a" stroke-width="2.5" stroke-linejoin="round"/>`;
  out+=`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#5a6b4f" stroke-width="2"/>`;
  SECTORS.forEach((s,i)=>{const mid=i*step+step/2;const mr=(mid-90)*Math.PI/180;const ac=Math.abs(Math.cos(mr));const[ix,iy]=polar(cx,cy,R+28,mid);out+=`<g transform="translate(${ix-9},${iy-9})" style="color:#5a6b4f"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></g>`;const[tx,ty]=polar(cx,cy,ac>0.7?R+75:R+55,mid);out+=`<text x="${tx}" y="${ty+4}" text-anchor="middle" font-size="${s.n.length>8?8:10}" fill="#4a4540" font-family="Inter" font-weight="500">${s.n}</text>`;});
  document.getElementById('radar').innerHTML=out;
}

// v5.4 п.7: модалка сферы с разбивкой по 5 гормонам
function renderSectList(){
  document.getElementById('sectList').innerHTML=SECTORS.map(s=>{const st=S.sectors[s.id];const sc=st.score;const v=getVerdict(sc);const fw=(Math.abs(sc)/10)*50;const fl=sc<0?(50-fw):50;const fc=sc>0?'var(--energy-soft)':sc<0?'#7a6b8a':'#a89f95';const ac=S.actions.filter(a=>a.sect===s.id).length;return `<div class="sect-list-item" onclick="openSectorModal('${s.id}')"><div class="sect-list-head"><div class="sect-list-ic">${icon(s.ic)}</div><div class="sect-list-name">${s.n}</div><div class="sect-list-score" style="color:${fc}">${sc>0?'+':''}${sc}</div></div><div class="sect-list-bar"><div class="sect-list-bar-center"></div><div class="sect-list-bar-fill" style="left:${fl}%;width:${Math.max(fw,2)}%;background:${fc}"></div></div><div style="font-size:10px;color:var(--ink-soft);margin-top:4px">${v.label} · ${ac} действий</div></div>`;}).join('');
}

function openSectorModal(id){
  const s=SECTORS.find(x=>x.id===id);const st=S.sectors[id];const acts=S.actions.filter(a=>a.sect===id);const sc=st.score;const v=getVerdict(sc);const df=st.dominantFuel;const dc=df?FUEL_COLORS[df]:'#a89f95';const dl=df?FUEL_LABELS[df]:'—';
  
  // v5.4 п.7: разбивка по 5 гормонам
  const fc={endorphin:0,dopamine:0,oxytocin:0,cortisol:0,adrenaline:0};
  acts.forEach(a=>{fc[determineFuel(a)]++;});
  const total=acts.length||1;
  const hormoneBars=Object.entries(fc).map(([k,v])=>{
    const pct=Math.round((v/total)*100);
    return `<div class="hormone-bar"><div class="hormone-bar-header"><span>${FUEL_LABELS[k]}</span><span>${pct}%</span></div><div class="hormone-bar-track"><div class="hormone-bar-fill" style="width:${pct}%;background:${FUEL_COLORS[k]}"></div></div></div>`;
  }).join('');
  
  let ah='';
  if(acts.length){
    ah=`<div style="margin-top:16px"><div style="font-size:11px;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">Действия (${acts.length})</div>
    ${acts.map(a=>{const f=determineFuel(a);return `<div class="action-card" onclick="openEditActionModal('${a.id}')">
      <div class="action-card-icon">${iconSvg('edit',16)}</div>
      <div class="action-card-content">
        <div class="action-card-title"><span class="action-card-title-text">${a.text}</span><span class="fuel-badge fuel-${f}" style="margin:0">${FUEL_LABELS[f]}</span></div>
        <div class="action-card-details">${a.pleasant?'+1':'−1'} · ${a.active?'активное':'пассивное'}${a.social?' · социальное':''}</div>
      </div>
      <button class="action-card-delete" onclick="event.stopPropagation();deleteAction('${a.id}')">✕</button>
    </div>`;}).join('')}</div>`;
  } else ah=`<div style="margin-top:16px;text-align:center;color:var(--ink-light);font-size:13px;padding:14px;background:var(--bg);border-radius:12px">Нет действий. Добавь ниже.</div>`;
  
  const scColor=sc>0?'var(--energy-soft)':sc<0?'#7a6b8a':'#a89f95';
  document.getElementById('sectorModalBody').innerHTML=`
    <div style="text-align:center"><div style="width:48px;height:48px;border-radius:12px;background:var(--bg);display:grid;place-items:center;margin:0 auto 12px;color:${dc}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></div><h3>${s.n}</h3><div style="font-size:11px;color:var(--ink-soft)">Гормон: ${dl}</div></div>
    <div class="modal-score" style="color:${scColor}">${sc>0?'+':''}${sc}</div>
    <div class="modal-verdict" style="color:${dc}">${v.label}</div>
    ${acts.length?`<div class="hormone-bars"><div class="hormone-bar-title">Гормональное топливо</div>${hormoneBars}</div>`:''}
    ${ah}
    <div style="margin-top:16px;padding:14px;background:var(--bg);border-radius:12px;border:1px solid var(--line)">
      <div style="font-size:11px;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">Новое действие</div>
      <input id="newActionText" placeholder="Например: Прогулка 20 мин">
      <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Приятное / Неприятное</div>
      <div class="toggle-group" id="newActionPleasant"><button class="on" data-val="true">Приятное (+1)</button><button data-val="false">Неприятное (−1)</button></div>
      <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Активное / Пассивное</div>
      <div class="toggle-group" id="newActionActive"><button class="on" data-val="true">Активное</button><button data-val="false">Пассивное</button></div>
      <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Индивидуальное / Социальное</div>
      <div class="toggle-group" id="newActionSocial"><button class="on" data-val="false">Индивидуальное</button><button data-val="true">Социальное</button></div>
      <button class="btn" onclick="addActionToSector('${id}')" style="margin-top:12px">Добавить действие</button>
    </div>
    <div class="modal-actions"><button class="btn ghost" onclick="closeSectorModal()">Закрыть</button></div>`;
  document.getElementById('sectorModal').classList.add('on');
  document.querySelectorAll('#newActionPleasant button, #newActionActive button, #newActionSocial button').forEach(b=>b.onclick=()=>{const g=b.parentElement;g.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');});
}
function closeSectorModal(){document.getElementById('sectorModal').classList.remove('on');}
window.addActionToSector=(id)=>{
  const t=document.getElementById('newActionText').value.trim();if(!t)return;
  const p=document.querySelector('#newActionPleasant button.on').dataset.val==='true';
  const ac=document.querySelector('#newActionActive button.on').dataset.val==='true';
  const so=document.querySelector('#newActionSocial button.on').dataset.val==='true';
  S.actions.push({id:'a'+Date.now(),text:t,sect:id,pleasant:p,active:ac,social:so});
  save();closeSectorModal();renderState();
};
window.openEditActionModal=(id)=>{
  const a=S.actions.find(x=>x.id===id);if(!a)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать действие</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="editActionText" value="${a.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="editActionSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===a.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
  <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Приятное / Неприятное</div>
  <div class="toggle-group" id="editPleasantToggle"><button class="${a.pleasant?'on':''}" data-val="true">Приятное (+1)</button><button class="${!a.pleasant?'on':''}" data-val="false">Неприятное (−1)</button></div>
  <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Активное / Пассивное</div>
  <div class="toggle-group" id="editActiveToggle"><button class="${a.active?'on':''}" data-val="true">Активное</button><button class="${!a.active?'on':''}" data-val="false">Пассивное</button></div>
  <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Индивидуальное / Социальное</div>
  <div class="toggle-group" id="editSocialToggle"><button class="${!a.social?'on':''}" data-val="false">Индивидуальное</button><button class="${a.social?'on':''}" data-val="true">Социальное</button></div>
  <div class="modal-actions"><button class="btn" onclick="saveEditAction('${a.id}')">Сохранить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#editPleasantToggle button, #editActiveToggle button, #editSocialToggle button').forEach(b=>b.onclick=()=>{const g=b.parentElement;g.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');});
};
window.saveEditAction=(id)=>{
  const a=S.actions.find(x=>x.id===id);if(!a)return;
  const t=document.getElementById('editActionText').value.trim();if(!t){alert('Введи текст');return;}
  a.text=t;a.sect=document.getElementById('editActionSect').value;
  a.pleasant=document.querySelector('#editPleasantToggle button.on').dataset.val==='true';
  a.active=document.querySelector('#editActiveToggle button.on').dataset.val==='true';
  a.social=document.querySelector('#editSocialToggle button.on').dataset.val==='true';
  save();closeModal();renderState();
};
window.deleteAction=(id)=>{
  if(!confirm('Удалить действие?'))return;
  S.actions=S.actions.filter(x=>x.id!==id);save();closeModal();renderState();
};

// ===== КАРТА ЖЕЛАНИЙ =====
// v5.4 п.10: 4 подписи в легенде
function renderWishMap(){
  migrateWishes();
  const by={};SECTORS.forEach(s=>by[s.id]=S.wishes.filter(w=>w.sect===s.id));
  const mf=[{id:'all',label:'Все',icon:'<circle cx="12" cy="12" r="10"/>'},{id:'active',label:'Мечта',icon:'<circle cx="12" cy="12" r="4"/>'},{id:'goal',label:'В цели',icon:'<path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z"/>'},{id:'fulfilled',label:'Исполнено',icon:'<path d="M20 6L9 17l-5-5"/>'}];
  const fr=document.getElementById('wishMapFilter');
  fr.innerHTML=mf.map(f=>`<button class="chip-dark ${wishMapFilter===f.id?'on':''}" data-wf="${f.id}"><span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${f.icon}</svg></span>${f.label}</button>`).join('');
  fr.querySelectorAll('.chip-dark').forEach(c=>c.onclick=()=>{wishMapFilter=c.dataset.wf;renderWishMap();});
  const vis=w=>wishMapFilter==='all'?w:w.filter(x=>x.status===wishMapFilter);
  const total=S.wishes.filter(w=>w.status!=='fulfilled').length;
  const ful=S.wishes.filter(w=>w.status==='fulfilled').length;
  const empty=SECTORS.filter(s=>vis(by[s.id]).length===0);
  const bright=SECTORS.filter(s=>vis(by[s.id].filter(w=>w.status!=='fulfilled')).length>=3);
  const cx=200,cy=200,R=140,step=30;let svg='';
  svg+=`<circle cx="${cx}" cy="${cy}" r="${R+30}" fill="#1a1520"/><circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#2a2035" stroke-width="0.5" opacity="0.4"/><circle cx="${cx}" cy="${cy}" r="${R*0.65}" fill="none" stroke="#2a2035" stroke-width="0.5" opacity="0.3"/>`;
  for(let i=0;i<12;i++){const a=i*step;const[x1,y1]=polar(cx,cy,R,a);svg+=`<line x1="${cx}" y1="${cy}" x2="${x1}" y2="${y1}" stroke="#2a2035" stroke-width="0.5" opacity="0.5"/>`;}
  SECTORS.forEach((s,i)=>{const mid=i*step+step/2;const vw=vis(by[s.id]);const aw=vw.filter(w=>w.status!=='fulfilled');const fw=vw.filter(w=>w.status==='fulfilled');const emp=aw.length===0&&fw.length===0;const[tx,ty]=polar(cx,cy,R-22,mid);svg+=`<text x="${tx}" y="${ty+3}" text-anchor="middle" font-size="${s.n.length>10?6:8}" fill="#c8bfb5" font-family="Inter" font-weight="500">${s.n}</text>`;
    if(emp){const[ix,iy]=polar(cx,cy,R+22,mid);svg+=`<g transform="translate(${ix-7},${iy-7})" style="opacity:0.35;color:#5a5068"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></g>`;}
    else{aw.forEach((w,j)=>{const sr=50+(j%3)*25;const jt=(j*17)%16-8;const sa=mid+jt;const[sx,sy]=polar(cx,cy,sr,sa);const sz=2.5+(j%2);svg+=`<circle cx="${sx}" cy="${sy}" r="${sz*2}" fill="var(--energy-soft)" opacity="0.18"/><circle cx="${sx}" cy="${sy}" r="${sz}" fill="#e8d090" style="cursor:pointer" onclick="showWishModal('${w.id}')"/>`;});
      fw.forEach((w,j)=>{const sr=50+(j%3)*25;const jt=(j*17)%16-8;const sa=mid+jt+5;const[sx,sy]=polar(cx,cy,sr,sa);svg+=`<circle cx="${sx}" cy="${sy}" r="2" fill="var(--energy-soft)" opacity="0.2"/><circle cx="${sx}" cy="${sy}" r="2.5" fill="#a8b898" style="cursor:pointer" onclick="showWishModal('${w.id}')"/>`;});
      const[ix,iy]=polar(cx,cy,R+22,mid);svg+=`<g transform="translate(${ix-7},${iy-7})" style="color:#8a9a7b"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></g>`;}
  });
  svg+=`<circle cx="${cx}" cy="${cy}" r="22" fill="#2a2035" stroke="#3a3045" stroke-width="1"/><g transform="translate(${cx-10},${cy-10})" style="color:#8a9a7b"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></g>`;
  document.getElementById('starMap').innerHTML=svg;
  // v5.4 п.10: 4 подписи
  document.getElementById('starMapLegend').innerHTML=`<span><span class="dot" style="background:var(--energy-soft)"></span>Мечта</span><span><span class="dot" style="background:#d4a843"></span>В цели</span><span><span class="dot" style="background:#a8b898"></span>Исполнено</span><span><span class="dot" style="background:#55505e"></span>Пусто</span>`;
  document.getElementById('wMapDetail').innerHTML=`<div class="wish-summary"><div class="wish-stat"><div class="num" style="color:var(--accent-soft)">${total}</div><div class="lbl">Активных</div></div><div class="wish-stat"><div class="num" style="color:#a8b898">${ful}</div><div class="lbl">Исполнено</div></div><div class="wish-stat"><div class="num" style="color:#7a6b8a">${empty.length}</div><div class="lbl">Пустых сфер</div></div><div class="wish-stat"><div class="num" style="color:var(--energy-soft)">${bright.length}</div><div class="lbl">Ярких</div></div></div>${empty.length?`<div class="hint" style="margin-top:10px">Слепые зоны: ${empty.map(s=>s.n).join(', ')}</div>`:''}`;
  renderWishListSection();
}

// v5.4 п.11, п.23, п.24: кнопка «+ Добавить желание», «создано N дней назад»
function renderWishListSection(){
  const c=document.getElementById('wMapList');
  let fw=wishFilter==='all'?S.wishes:S.wishes.filter(w=>w.sect===wishFilter);
  if(wishMaslowFilter!=='all')fw=fw.filter(w=>w.maslowLevel===wishMaslowFilter);
  const sorted=[...fw].sort((a,b)=>{if(a.status==='fulfilled'&&b.status!=='fulfilled')return 1;if(a.status!=='fulfilled'&&b.status==='fulfilled')return -1;return (b.createdAt||0)-(a.createdAt||0);});
  const sl={active:'Мечта',goal:'В цели',fulfilled:'Исполнено'};
  function age(t){if(!t)return '';const d=Math.floor((Date.now()-t)/864e5);if(d<1)return 'создано сегодня';if(d===1)return 'создано 1 день назад';if(d<5)return 'создано '+d+' дня назад';if(d<21)return 'создано '+d+' дней назад';if(d<30)return 'создано '+Math.floor(d/7)+' нед. назад';return 'создано '+Math.floor(d/30)+' мес. назад';}
  c.innerHTML=`<div class="wish-list-section"><h4>Сферы</h4><div class="wish-filter-row"><button class="wish-filter-chip ${wishFilter==='all'?'on':''}" data-sect="all">Все (${S.wishes.length})</button>${SECTORS.map(s=>`<button class="wish-filter-chip ${wishFilter===s.id?'on':''}" data-sect="${s.id}">${s.n} (${S.wishes.filter(w=>w.sect===s.id).length})</button>`).join('')}</div><h4>Уровни Маслоу</h4><div class="wish-maslow-filter"><button class="wish-maslow-chip ${wishMaslowFilter==='all'?'on':''}" data-ml="all" style="${wishMaslowFilter==='all'?'background:var(--accent);color:#fff':''}">Все</button>${MASLOW_LEVELS.map(l=>`<button class="wish-maslow-chip ${wishMaslowFilter===l.key?'on':''}" data-ml="${l.key}" style="${wishMaslowFilter===l.key?'background:'+l.color+';color:#fff':''}">${iconSvg(l.icon,12)} ${l.label}</button>`).join('')}</div><h4>Желания</h4>${sorted.length?sorted.map(w=>{const s=SECTORS.find(x=>x.id===w.sect);const ml=MASLOW_LEVELS.find(l=>l.key===w.maslowLevel);return `<div class="wish-list-item ${w.status==='fulfilled'?'fulfilled':''}" data-wish="${w.id}"><div class="w-icon ${w.status==='fulfilled'?'fulfilled':''}">${w.status==='fulfilled'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>':icon(s?s.ic:'leaf')}</div><div style="flex:1;min-width:0"><div class="w-text ${w.status==='fulfilled'?'fulfilled':''}">${w.text}</div><div class="w-age">${s?s.n:''}${ml?' · '+ml.label:''} · ${age(w.createdAt)}</div></div><span class="w-status ${w.status}">${sl[w.status]||w.status}</span></div>`;}).join(''):'<div class="card empty"><p>Нет желаний</p></div>'}<button class="btn" onclick="openAddWishModal()" style="margin-top:12px">+ Добавить желание</button></div>`;
  c.querySelectorAll('.wish-filter-chip').forEach(b=>b.onclick=()=>{wishFilter=b.dataset.sect;renderWishListSection();});
  c.querySelectorAll('.wish-maslow-chip').forEach(b=>b.onclick=()=>{wishMaslowFilter=b.dataset.ml;renderWishListSection();});
  c.querySelectorAll('.wish-list-item').forEach(it=>it.onclick=()=>openEditWishModal(it.dataset.wish));
}

// v5.4 п.11: модалка добавления желания
window.openAddWishModal=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новое желание</h3>
  <div class="modal-field"><label class="hint">Чего хочется?</label><input id="newWishText" placeholder="Например: Хочу на море" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="newWishSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('')}</select></div>
  <div class="modal-field"><label class="hint">Уровень Маслоу (необязательно)</label><select id="newWishMaslow" style="margin-top:6px"><option value="">Не указан</option>${MASLOW_LEVELS.map(l=>`<option value="${l.key}">${l.label}</option>`).join('')}</select></div>
  <div class="modal-field"><label class="hint">Заметка (необязательно)</label><textarea id="newWishNote" style="margin-top:6px" placeholder="Детали..."></textarea></div>
  <div class="modal-actions"><button class="btn" onclick="addWish()">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.addWish=()=>{
  const t=document.getElementById('newWishText').value.trim();if(!t){alert('Введи текст');return;}
  S.wishes.push({id:'w'+Date.now(),text:t,sect:document.getElementById('newWishSect').value,status:'active',createdAt:Date.now(),note:document.getElementById('newWishNote').value.trim(),maslowLevel:document.getElementById('newWishMaslow').value||null,resolveBy:null});
  save();closeModal();renderWishMap();
};

// v5.4 п.23: «создано N дней назад»
function showWishModal(id){
  const w=S.wishes.find(x=>x.id===id);if(!w)return;
  const s=SECTORS.find(x=>x.id===w.sect);
  const sl={active:'Мечта',goal:'В цели',fulfilled:'Исполнено'};
  const ageText=w.createdAt?(()=>{const d=Math.floor((Date.now()-w.createdAt)/864e5);if(d<1)return 'создано сегодня';if(d===1)return 'создано 1 день назад';if(d<5)return 'создано '+d+' дня назад';if(d<21)return 'создано '+d+' дней назад';if(d<30)return 'создано '+Math.floor(d/7)+' нед. назад';return 'создано '+Math.floor(d/30)+' мес. назад';})():'';
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <div style="text-align:center;margin-bottom:16px">
    <div style="width:48px;height:48px;border-radius:12px;background:${w.status==='fulfilled'?'var(--accent-deep)':'var(--bg)'};display:grid;place-items:center;margin:0 auto 12px;color:${w.status==='fulfilled'?'#fff':'var(--accent-soft)'}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s?s.ic:'leaf']||''}</svg></div>
    <h3>${w.text}</h3>
    <div style="font-size:12px;color:var(--ink-soft)">${s?s.n:''} · ${sl[w.status]} · ${ageText}</div>
  </div>
  <div class="modal-actions">
    ${w.status!=='goal'?`<button class="btn ghost" onclick="changeWishStatus('${w.id}','goal')">→ В цель</button>`:''}
    ${w.status!=='fulfilled'?`<button class="btn ghost" onclick="changeWishStatus('${w.id}','fulfilled')">✓ Исполнилось</button>`:''}
  </div>
  <div class="modal-actions"><button class="btn" onclick="openEditWishModal('${w.id}');closeModal()">Редактировать</button><button class="btn ghost" onclick="closeModal()">Закрыть</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
}

window.changeWishStatus=(id,st)=>{
  const w=S.wishes.find(x=>x.id===id);if(!w)return;
  if(st==='goal'){
    S.goals.push({id:'g'+Date.now(),text:w.text,sect:w.sect,deadline:'',criterion:'',progress:0,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null});
    S.wishes=S.wishes.filter(x=>x.id!==id);
  } else w.status=st;
  save();closeModal();renderWishMap();
};

// v5.4 п.22 (баг), п.25 (поле «Хочу решить до»)
function openEditWishModal(id){
  const w=S.wishes.find(x=>x.id===id);if(!w)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать желание</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="editWishText" value="${w.text.replace(/"/g,'&quot;')}" style="margin:6px 0 10px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="editWishSect" style="margin-bottom:10px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===w.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
  <div class="modal-field"><label class="hint">Уровень Маслоу</label><select id="editWishMaslow" style="margin-bottom:10px"><option value="">Не указан</option>${MASLOW_LEVELS.map(l=>`<option value="${l.key}" ${w.maslowLevel===l.key?'selected':''}>${l.label}</option>`).join('')}</select></div>
  <div class="modal-field"><label class="hint">Заметка</label><textarea id="editWishNote" style="margin-bottom:10px">${w.note||''}</textarea></div>
  <div class="wish-deadline-field"><label>Хочу решить до (необязательно)</label><input type="date" id="editWishResolveBy" value="${w.resolveBy||''}"></div>
  <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Статус</div>
  <div class="toggle-group" id="editWishStatusToggle" style="margin-bottom:14px">
    <button class="${w.status==='active'?'on':''}" data-val="active">Мечта</button>
    <button class="${w.status==='goal'?'on':''}" data-val="goal">В цели</button>
    <button class="${w.status==='fulfilled'?'on':''}" data-val="fulfilled">Исполнено</button>
  </div>
  <div class="modal-actions">
    <button class="btn" onclick="saveEditWish('${w.id}')">Сохранить</button>
    <button class="btn danger" onclick="deleteWish('${w.id}')">Удалить</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#editWishStatusToggle button').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('#editWishStatusToggle button').forEach(x=>x.classList.remove('on'));
    b.classList.add('on');
  });
}

window.saveEditWish=id=>{
  const w=S.wishes.find(x=>x.id===id);if(!w)return;
  const t=document.getElementById('editWishText').value.trim();if(!t){alert('Введи текст');return;}
  w.text=t;w.sect=document.getElementById('editWishSect').value;
  w.maslowLevel=document.getElementById('editWishMaslow').value||null;
  w.note=document.getElementById('editWishNote').value.trim();
  w.resolveBy=document.getElementById('editWishResolveBy').value||null;
  w.status=document.querySelector('#editWishStatusToggle button.on').dataset.val;
  save();closeModal();renderWishMap();
};
window.deleteWish=id=>{if(!confirm('Удалить?'))return;S.wishes=S.wishes.filter(x=>x.id!==id);save();closeModal();renderWishMap();};

// ===== ФОКУС =====
function renderFocus(){ if(curSub.focus==='monitor')renderMonitor(); else if(curSub.focus==='tracker')renderTracker(); else if(curSub.focus==='calendar')renderCalendar(); }

// v5.4 п.13, п.14: 2 метрики (Задачи + Ритм), динамическая кнопка
function renderMonitor(){
  const c=document.getElementById('focusMonitorContent');if(!c)return;
  const today=getTodayKey();
  
  // Цель дня
  let goalHtml='';
  if(S.dayPlan&&S.dayPlan.date===today){
    const g=S.goals.find(x=>x.id===S.dayPlan.goalId);
    goalHtml=`<div class="monitor-goal-day"><div class="mgd-label">${iconSvg('target',14)} ЦЕЛЬ ДНЯ</div><div class="mgd-title">${g?g.text:'—'}</div>${S.dayPlan.taskIds&&S.dayPlan.taskIds.length?`<div class="mgd-subgoals">Задач: ${S.dayPlan.taskIds.length}</div>`:''}</div>`;
  } else {
    goalHtml=`<div class="monitor-goal-day" style="text-align:center;color:var(--ink-soft)"><div class="mgd-label">План на сегодня не составлен</div></div>`;
  }
  
  // Метрики: только Задачи и Ритм
  const last7=Array.from({length:7},(_,i)=>getDayKey(-i)).reverse();
  const d7=S.diary.filter(e=>last7.includes(dateKey(new Date(e.date))));
  const tTasks=S.tasks.filter(t=>t.date===today);
  const doneT=tTasks.filter(t=>t.done).length;
  
  // v5.4 п.15, п.16, п.17, п.20, п.21: 12 правил рекомендаций + апсейл
  const recs=getRecommendations();
  
  // v5.4 п.13: динамическая кнопка
  let actionBtn='';
  if(tTasks.length===0){
    actionBtn=`<button class="monitor-action-btn" onclick="openAddGoalModal()">${iconSvg('plus',18)} Создать цель</button>`;
  } else if(tTasks.length===1 && !S.dayPlan){
    actionBtn=`<button class="monitor-action-btn" onclick="openAddGoalTask('${S.goals[0]?.id||''}')">${iconSvg('plus',18)} Добавить задачу</button>`;
  } else {
    actionBtn=`<button class="monitor-action-btn" onclick="open135Modal()">${iconSvg('list',18)} Расставить приоритеты на день</button>`;
  }
  
  c.innerHTML=`${goalHtml}
  <div class="monitor-dashboard v2">
    <div class="monitor-card"><div class="mc-label">Задачи</div><div class="mc-value">${doneT}/${tTasks.length}</div><div class="mc-sub">сегодня</div></div>
    <div class="monitor-card"><div class="mc-label">Ритм</div><div class="mc-value">${d7.length}/7</div><div class="mc-sub">дней с записью</div></div>
  </div>
  <div class="recommendations-block">
    <div class="rec-header">${iconSvg('edit',18)}<h4>Рекомендации</h4></div>
    ${recs.length?`<ul class="rec-list">${recs.slice(0,3).map(r=>`<li onclick="${r.action}">${iconSvg(r.icon,14)} <span>${r.text}</span>${r.badge?`<span class="rec-badge ${r.badge.cls}">${r.badge.text}</span>`:''}</li>`).join('')}</ul>${recs.length>3?`<div class="rec-show-more"><button onclick="showRecommendationsModal()">Показать ещё ${recs.length-3}</button></div>`:''}`:'<div class="rec-empty">Пока всё ровно 💪</div>'}
  </div>
  ${actionBtn}`;
}

// v5.4 п.28, п.29: тап = редактирование, кнопка «+ Добавить привычку» → модалка, убрать бейдж серии
function renderTracker(){
  const c=document.getElementById('focusTrackerContent');if(!c)return;
  const today=getTodayKey();const prog=getTodayProgress();
  const radius=62,circ=2*Math.PI*radius,off=circ-(prog.pct/100)*circ;
  const comp=prog.pct===100&&prog.total>0;
  const week=getWeekGrid();
  c.innerHTML=`
  <div class="rhythm-today">
    <div class="rhythm-date">${new Date().toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'}).toUpperCase()}</div>
    <div class="rhythm-circle-wrap"><svg class="rhythm-circle" width="160" height="160" viewBox="0 0 160 160"><circle class="rhythm-circle-bg" cx="80" cy="80" r="${radius}"/><circle class="rhythm-circle-fill ${comp?'complete':''}" cx="80" cy="80" r="${radius}" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/></svg><div class="rhythm-circle-text"><div class="rhythm-circle-num">${prog.pct}%</div></div></div>
    <div class="rhythm-habit-list">${S.habits.length?S.habits.map(h=>{
      const done=h.completedDates.includes(today);
      const s=SECTORS.find(x=>x.id===h.sect);
      // v5.4 п.29: убран бейдж серии из карточки
      return `<div class="rhythm-habit clickable ${done?'done':''}" onclick="openEditHabitModal('${h.id}')">
        <div class="rh-check" data-habit="${h.id}" onclick="event.stopPropagation();toggleHabitToday('${h.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div>
        <div class="rh-body"><div class="rh-text">${h.text}</div><div class="rh-sect">${s?s.n:''}</div></div>
      </div>`;
    }).join(''):'<div style="padding:20px;text-align:center;color:var(--ink-soft)">Нет привычек</div>'}</div>
    ${prog.total>0&&prog.done<prog.total?`<button class="rhythm-mark-all" id="markAllBtn">Отметить всё выполненное</button>`:''}
  </div>
  <button class="btn" onclick="openAddHabitModal()" style="margin-bottom:10px">+ Добавить привычку</button>
  <div class="rhythm-week"><div class="rhythm-week-head"><h4>Неделя</h4><span class="hint">тап по точке — отметить</span></div><div class="week-grid"><div class="week-row"><div></div>${week.map(d=>`<div class="wh ${d.isToday?'today':''}">${d.label}</div>`).join('')}</div>${S.habits.map(h=>`<div class="week-row"><div class="wh-name">${h.text}</div>${week.map(d=>{const done=h.completedDates.includes(d.key);const cl=['week-dot'];if(done)cl.push('done');if(d.isToday)cl.push('today');if(h.frozen&&d.key===getDayKey(-1)&&!done)cl.push('frozen');return `<div class="${cl.join(' ')}" data-habit="${h.id}" data-day="${d.key}"></div>`;}).join('')}</div>`).join('')}</div></div>
  <div class="rhythm-streaks"><h4>Серии</h4>${[...S.habits].sort((a,b)=>(b.streak||0)-(a.streak||0)).map(h=>{const mx=Math.max(1,...S.habits.map(x=>x.bestStreak||x.streak||0));const p=Math.min(100,((h.streak||0)/mx)*100);return `<div class="streak-item"><div class="streak-head"><div class="streak-name">${h.text}</div><div class="streak-num">${h.streak} дн.</div></div><div class="streak-bar"><div class="streak-bar-fill" style="width:${p}%"></div></div></div>`;}).join('')||'<div style="text-align:center;color:var(--ink-soft)">Нет привычек</div>'}</div>`;
  c.querySelectorAll('.rh-check').forEach(el=>el.onclick=(e)=>{e.stopPropagation();toggleHabitToday(el.dataset.habit);});
  c.querySelectorAll('.week-dot').forEach(el=>el.onclick=()=>toggleHabitOnDate(el.dataset.habit,el.dataset.day));
  const ma=document.getElementById('markAllBtn');if(ma)ma.onclick=()=>{S.habits.forEach(h=>{if(!h.completedDates.includes(today)){h.completedDates.push(today);if(h.frozen){h.frozen=false;h.frozenUntil=null;}recalcStreak(h);}});save();renderTracker();};
}

// v5.4 п.28: модалка добавления привычки
window.openAddHabitModal=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новая привычка</h3>
  <div class="modal-field"><label class="hint">Название</label><input id="newHabitText" placeholder="Например: Медитация 10 мин" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="newHabitSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('')}</select></div>
  <div class="modal-actions"><button class="btn" onclick="addHabit()">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.addHabit=()=>{
  const t=document.getElementById('newHabitText').value.trim();if(!t){alert('Введи текст');return;}
  S.habits.push({id:'h'+Date.now(),text:t,sect:document.getElementById('newHabitSect').value,streak:0,lastDone:'',completedDates:[],bestStreak:0});
  save();closeModal();renderTracker();
};

// v5.4 п.32: добавить «Удалить» в модалку редактирования привычки
window.openEditHabitModal=(id)=>{
  const h=S.habits.find(x=>x.id===id);if(!h)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать привычку</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="editHabitText" value="${h.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="editHabitSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===h.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
  <div style="font-size:12px;color:var(--ink-soft);margin:10px 0">Серия: ${h.streak} дн. · Рекорд: ${h.bestStreak||h.streak} дн.</div>
  <div class="modal-actions">
    <button class="btn" onclick="saveEditHabit('${h.id}')">Сохранить</button>
    <button class="btn danger" onclick="deleteHabit('${h.id}')">Удалить</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveEditHabit=(id)=>{
  const h=S.habits.find(x=>x.id===id);if(!h)return;
  const t=document.getElementById('editHabitText').value.trim();if(!t){alert('Введи текст');return;}
  h.text=t;h.sect=document.getElementById('editHabitSect').value;
  save();closeModal();renderTracker();
};
window.deleteHabit=(id)=>{
  if(!confirm('Удалить привычку?'))return;
  S.habits=S.habits.filter(x=>x.id!==id);save();closeModal();renderTracker();
};

function getTodayProgress(){const t=getTodayKey();const d=S.habits.filter(h=>h.completedDates.includes(t)).length;const tot=S.habits.length;return{done:d,total:tot,pct:tot?Math.round(d/tot*100):0};}
function getWeekGrid(){const days=[];const dn=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push({key:dateKey(d),label:dn[d.getDay()],isToday:i===0});}return days;}
function toggleHabitToday(id){const h=S.habits.find(x=>x.id===id);if(!h)return;const t=getTodayKey();const i=h.completedDates.indexOf(t);if(i>=0)h.completedDates.splice(i,1);else{h.completedDates.push(t);if(h.frozen){h.frozen=false;h.frozenUntil=null;}}recalcStreak(h);save();renderTracker();}
function toggleHabitOnDate(id,dk){const h=S.habits.find(x=>x.id===id);if(!h)return;const i=h.completedDates.indexOf(dk);if(i>=0)h.completedDates.splice(i,1);else h.completedDates.push(dk);recalcStreak(h);save();renderTracker();}
function recalcStreak(h){let s=0;const t=new Date();t.setHours(0,0,0,0);let d=new Date(t);if(!h.completedDates.includes(dateKey(d)))d.setDate(d.getDate()-1);while(true){const dk=dateKey(d);if(h.completedDates.includes(dk)){s++;d.setDate(d.getDate()-1);}else break;if(s>1000)break;}h.streak=s;if(s>(h.bestStreak||0))h.bestStreak=s;}

// v5.4 п.30, п.31: модалка дня — только «Открыть», без дублирования типа
function renderCalendar(){
  const c=document.getElementById('focusCalendarContent');if(!c)return;
  const y=goalsCalendarMonth.getFullYear(),m=goalsCalendarMonth.getMonth();
  const mn=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
  const first=new Date(y,m,1),last=new Date(y,m+1,0),dim=last.getDate();
  let sw=first.getDay()-1;if(sw<0)sw=6;
  const today=new Date(),tk=dateKey(today);
  const byDate={};const add=(d,t,dt)=>{if(!byDate[d])byDate[d]=[];byDate[d].push({type:t,data:dt});};
  if(calendarFilter==='all'||calendarFilter==='goals'){S.goals.forEach(g=>{if(g.deadline)add(g.deadline,'goal',g);});}
  if(calendarFilter==='all'||calendarFilter==='tasks'){S.tasks.forEach(t=>{if(t.date)add(t.date,'task',t);});}
  if(calendarFilter==='all'||calendarFilter==='habits'){S.habits.forEach(h=>{(h.completedDates||[]).forEach(dk=>add(dk,'habit',h));});}
  if(calendarFilter==='all'||calendarFilter==='diary'){S.diary.forEach(e=>add(dateKey(new Date(e.date)),'diary',e));}
  let dh='';for(let i=0;i<sw;i++)dh+='<div class="goals-cal-day empty"></div>';
  for(let d=1;d<=dim;d++){const dt=new Date(y,m,d);const dk=dateKey(dt);const it=dk===tk,if2=dt>today;const en=byDate[dk]||[];const cl=['goals-cal-day'];if(it)cl.push('today');if(if2)cl.push('future');if(en.length)cl.push('has-entries');const tc={goal:'#c47a5a',task:'#5a6b4f',habit:'#8a9a7b',diary:'#7a6b8a'};const sh=[...new Set(en.map(e=>e.type))].slice(0,4);const dots=sh.map(t=>`<div class="dot" style="background:${tc[t]||'#a89f95'}"></div>`).join('');const cnt=en.length>4?`<div class="dot-count">+${en.length-4}</div>`:'';dh+=`<div class="${cl.join(' ')}" onclick="openDayEntries('${dk}')">${d}${dots?`<div class="dots">${dots}</div>`:''}${cnt}</div>`;}
  const filters=[{key:'all',label:'Все'},{key:'goals',label:'Цели'},{key:'tasks',label:'Задачи'},{key:'habits',label:'Привычки'},{key:'diary',label:'Дневник'}];
  c.innerHTML=`<div class="goals-calendar"><h4>${iconSvg('calendar',20)} Календарь</h4><div class="calendar-filters">${filters.map(f=>`<button class="cal-filter ${calendarFilter===f.key?'on':''}" data-cf="${f.key}">${f.label}</button>`).join('')}</div><div class="goals-cal-head"><div class="goals-cal-nav"><button onclick="changeGoalsMonth(-1)">‹</button></div><div class="goals-cal-title">${mn[m]} ${y}</div><div class="goals-cal-nav"><button onclick="changeGoalsMonth(1)">›</button></div></div><div class="goals-cal-weekdays"><div>Пн</div><div>Вт</div><div>Ср</div><div>Чт</div><div>Пт</div><div>Сб</div><div>Вс</div></div><div class="goals-cal-days">${dh}</div><div class="goals-cal-legend"><span><span class="cdot" style="background:#c47a5a"></span>Цель</span><span><span class="cdot" style="background:#5a6b4f"></span>Задача</span><span><span class="cdot" style="background:#8a9a7b"></span>Привычка</span><span><span class="cdot" style="background:#7a6b8a"></span>Дневник</span></div></div>`;
  c.querySelectorAll('.cal-filter').forEach(b=>b.onclick=()=>{calendarFilter=b.dataset.cf;renderCalendar();});
}
window.changeGoalsMonth=d=>{goalsCalendarMonth.setMonth(goalsCalendarMonth.getMonth()+d);renderCalendar();};

window.openDayEntries=dk=>{
  const entries=[];const tc={goal:'#c47a5a',task:'#5a6b4f',habit:'#8a9a7b',diary:'#7a6b8a'};
  S.goals.forEach(g=>{if(g.deadline===dk)entries.push({type:'goal',label:g.text,data:g,color:tc.goal});});
  S.tasks.forEach(t=>{if(t.date===dk)entries.push({type:'task',label:t.text,data:t,color:tc.task});});
  S.habits.forEach(h=>{if((h.completedDates||[]).includes(dk))entries.push({type:'habit',label:h.text,data:h,color:tc.habit});});
  S.diary.forEach(e=>{if(dateKey(new Date(e.date))===dk)entries.push({type:'diary',label:(e.insights||'').slice(0,40)||'Без содержания',data:e,color:tc.diary});});
  const df=new Date(dk+'T00:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>${df}</h3>
  <p class="hint" style="margin-bottom:14px">${entries.length} записей</p>
  ${entries.length?entries.map(e=>`
    <div class="day-entry-item" style="border-left:3px solid ${e.color}">
      <div class="day-entry-type" style="color:${e.color}">${e.type==='goal'?'Цель':e.type==='task'?'Задача':e.type==='habit'?'Привычка':'Дневник'}</div>
      <div class="day-entry-label">${e.label}</div>
      <div style="display:flex;gap:6px;margin-top:6px">
        <button class="btn sm" onclick="openEntryFromCalendar('${e.type}','${e.data.id}','${dk}')" style="width:auto">Открыть</button>
      </div>
    </div>
  `).join(''):'<div class="card empty"><p>Нет записей</p></div>'}
  <div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Закрыть</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.openEntryFromCalendar=(type,id,dk)=>{closeModal();if(type==='diary')openEditDiaryEntry(id);else if(type==='task')openEditTaskModal(id);else if(type==='goal')openEditGoalModal(id);else if(type==='habit')openEditHabitModal(id);};

// ===== ПЛАН =====
function renderPlan(){ if(curSub.plan==='tree')renderTree(); else if(curSub.plan==='tools')renderTools(); }

// v5.4 п.26, п.33, п.34, п.35, п.36: цвет по сфере, авто-приоритет, фильтры/сортировка, бейджи матрицы
function renderTree(){
  const c=document.getElementById('planTreeContent');if(!c)return;
  if(!S.goals.length){c.innerHTML=`<div class="card empty"><div class="ic">${iconSvg('target',30)}</div><h3>Нет целей</h3><p>Добавь первую цель</p><button class="btn sm" onclick="openAddGoalModal()">+ Добавить цель</button></div>`;return;}
  
  // v5.4 п.35: фильтры и сортировка
  let filtered=[...S.goals];
  if(treeFilter==='hot')filtered=filtered.filter(g=>{const today=getTodayKey();return g.deadline&&g.deadline<today&&g.progress<100;});
  else if(treeFilter==='active')filtered=filtered.filter(g=>g.progress>0&&g.progress<100);
  else if(treeFilter==='stuck')filtered=filtered.filter(g=>g.progress===0&&(Date.now()-(g.createdAt||0))>30*864e5);
  else if(treeFilter==='done')filtered=filtered.filter(g=>g.progress>=100);
  
  if(treeSort==='deadline')filtered.sort((a,b)=>{if(!a.deadline&&!b.deadline)return 0;if(!a.deadline)return 1;if(!b.deadline)return -1;return a.deadline.localeCompare(b.deadline);});
  else if(treeSort==='priority'){const ord={high:0,medium:1,low:2};filtered.sort((a,b)=>(ord[a.priority]||1)-(ord[b.priority]||1));}
  else if(treeSort==='sector')filtered.sort((a,b)=>(a.sect||'').localeCompare(b.sect||''));
  else if(treeSort==='progress')filtered.sort((a,b)=>(a.progress||0)-(b.progress||0));
  
  let html='<div class="goal-tree"><h4>'+iconSvg('gitBranch',20)+' Дерево целей</h4>';
  html+=`<div class="goal-tree-filters">
    <button class="goal-tree-filter ${treeFilter==='all'?'on':''}" onclick="treeFilter='all';renderTree()">Все</button>
    <button class="goal-tree-filter ${treeFilter==='hot'?'on':''}" onclick="treeFilter='hot';renderTree()">Горящие</button>
    <button class="goal-tree-filter ${treeFilter==='active'?'on':''}" onclick="treeFilter='active';renderTree()">В работе</button>
    <button class="goal-tree-filter ${treeFilter==='stuck'?'on':''}" onclick="treeFilter='stuck';renderTree()">Без движения</button>
    <button class="goal-tree-filter ${treeFilter==='done'?'on':''}" onclick="treeFilter='done';renderTree()">Завершённые</button>
  </div>`;
  
  filtered.forEach(g=>{
    const s=SECTORS.find(x=>x.id===g.sect);
    const pr=g.progress||0;
    const tasks=S.tasks.filter(t=>t.goalId===g.id);
    const subs=g.subgoals||[];
    const open=S._treeOpen&&S._treeOpen[g.id];
    // v5.4 п.33: цвет карточки по сфере
    const sectClass='sect-'+g.sect;
    // v5.4 п.34: авто-приоритет
    const prLabel=g.priority==='high'?'Высокий':g.priority==='low'?'Низкий':'Средний';
    
    html+=`<div class="goal-node root ${sectClass}"><div class="goal-node-head"><div class="goal-node-toggle ${open?'open':''}" onclick="toggleGoalNode('${g.id}')">${open?'−':'+'}</div><div class="goal-node-icon root"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div><div class="goal-node-title" onclick="openEditGoalModal('${g.id}')">${g.text}</div><div class="goal-node-priority ${g.priority||'medium'}">${prLabel}</div><button class="goal-node-add" onclick="openAddGoalTask('${g.id}')">+</button></div><div class="goal-node-meta"><span>${s?s.n:''}</span><span>${pr}%</span>${g.deadline?`<span>до ${g.deadline}</span>`:''}${tasks.length?`<span>${tasks.filter(t=>t.done).length}/${tasks.length} задач</span>`:''}</div><div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${pr}%"></div></div>`;
    if(open){
      if(tasks.length){
        // v5.4 п.36: сортировка задач по матрице + бейджи
        const sorted=[...tasks].sort((a,b)=>{
          const qo={do:0,plan:1,delegate:2,delete:3,'':4};
          return (qo[a.quadrant]||4)-(qo[b.quadrant]||4);
        });
        html+='<div class="goal-node-children">';
        sorted.forEach(t=>{
          const qBadge=t.quadrant?`<span class="goal-task-badge ${t.quadrant}">${t.quadrant==='do'?'Сделать':t.quadrant==='plan'?'Запланировать':t.quadrant==='delegate'?'Делегировать':'Удалить'}</span>`:'';
          html+=`<div class="goal-task ${t.done?'done':''}"><div class="goal-task-check ${t.done?'done':''}" onclick="toggleGoalTask('${g.id}','${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div><div class="goal-task-text" onclick="openEditGoalTask('${g.id}','${t.id}')">${t.text}${qBadge}</div>${t.date?`<span class="goal-task-deadline">до ${t.date}</span>`:''}<button class="goal-task-edit" onclick="openEditGoalTask('${g.id}','${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button></div>`;
        });
        html+='</div>';
      }
      if(subs.length){subs.forEach(sg=>{const so=S._treeOpen&&S._treeOpen['sg_'+sg.id];html+=`<div class="goal-node sub"><div class="goal-node-head"><div class="goal-node-toggle ${so?'open':''}" onclick="toggleGoalNode('sg_${sg.id}')">${so?'−':'+'}</div><div class="goal-node-icon sub"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg></div><div class="goal-node-title">${sg.text}</div><button class="goal-node-add" onclick="openAddSubgoalTask('${g.id}','${sg.id}')">+</button></div><div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${sg.progress||0}%"></div></div>`;if(so&&sg.tasks&&sg.tasks.length){html+='<div class="goal-node-children">';sg.tasks.forEach(t=>{html+=`<div class="goal-task ${t.done?'done':''}"><div class="goal-task-check ${t.done?'done':''}" onclick="toggleSubgoalTask('${g.id}','${sg.id}','${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div><div class="goal-task-text">${t.text}</div></div>`;});html+='</div>';}html+='</div>';});}
      if(!tasks.length&&!subs.length)html+='<div style="padding:12px;text-align:center;color:var(--ink-soft);font-size:var(--font-caption)">Нет задач. Нажми "+" чтобы добавить.</div>';
    }
    html+='</div>';
  });
  html+='</div><button class="btn" onclick="openAddGoalModal()">+ Добавить цель</button>';
  c.innerHTML=html;
}

window.toggleGoalNode=id=>{if(!S._treeOpen)S._treeOpen={};S._treeOpen[id]=!S._treeOpen[id];save();renderTree();};

// v5.4 п.26: убрать поле «Приоритет» из модалки создания цели (авто-расчёт)
window.openAddGoalModal=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новая цель</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="newGoalText" placeholder="Чего ты хочешь достичь?" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="newGoalSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('')}</select></div>
  <div class="modal-field"><label class="hint">Дедлайн (необязательно)</label><input id="newGoalDeadline" type="date" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Критерий</label><textarea id="newGoalCriterion" style="margin-top:6px" placeholder="Как поймёшь, что достигла?"></textarea></div>
  <div class="modal-actions"><button class="btn" onclick="addGoal()">Создать</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.addGoal=()=>{
  const t=document.getElementById('newGoalText').value.trim();if(!t){alert('Введи текст');return;}
  const gid='g'+Date.now();
  S.goals.push({id:gid,text:t,sect:document.getElementById('newGoalSect').value,deadline:document.getElementById('newGoalDeadline').value,criterion:document.getElementById('newGoalCriterion').value.trim(),progress:0,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null});
  recalcGoalPriority(gid);
  save();closeModal();renderPlan();
};

// v5.4 п.26: убрать поле «Приоритет», добавить «Удалить»
window.openEditGoalModal=id=>{
  const g=S.goals.find(x=>x.id===id);if(!g)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать цель</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="editGoalText" value="${g.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Сфера</label><select id="editGoalSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===g.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
  <div class="modal-field"><label class="hint">Дедлайн</label><input id="editGoalDeadline" type="date" value="${g.deadline||''}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Критерий</label><textarea id="editGoalCriterion" style="margin-top:6px">${g.criterion||''}</textarea></div>
  <div class="modal-field"><label class="hint">Прогресс: <span id="editGoalProgressVal">${g.progress||0}</span>%</label><input id="editGoalProgress" type="range" min="0" max="100" value="${g.progress||0}" style="margin-top:6px;width:100%"></div>
  <div class="modal-actions">
    <button class="btn" onclick="saveEditGoal('${g.id}')">Сохранить</button>
    <button class="btn danger" onclick="deleteGoal('${g.id}')">Удалить</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.getElementById('editGoalProgress').addEventListener('input',e=>{document.getElementById('editGoalProgressVal').textContent=e.target.value;});
};

window.saveEditGoal=id=>{
  const g=S.goals.find(x=>x.id===id);if(!g)return;
  const t=document.getElementById('editGoalText').value.trim();if(!t){alert('Введи текст');return;}
  g.text=t;g.sect=document.getElementById('editGoalSect').value;
  g.deadline=document.getElementById('editGoalDeadline').value;
  g.criterion=document.getElementById('editGoalCriterion').value.trim();
  g.progress=parseInt(document.getElementById('editGoalProgress').value)||0;
  recalcGoalPriority(g.id);
  save();closeModal();renderPlan();
};

// v5.4 п.26: удаление цели
window.deleteGoal=id=>{
  if(!confirm('Удалить цель? Связанные задачи тоже удалятся.'))return;
  S.goals=S.goals.filter(x=>x.id!==id);
  S.tasks=S.tasks.filter(t=>t.goalId!==id);
  if(S.dayPlan&&S.dayPlan.goalId===id)S.dayPlan=null;
  save();closeModal();renderPlan();
};

window.openAddGoalTask=gid=>{const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Новая задача</h3><div class="modal-field"><label class="hint">Текст</label><input id="goalTaskText" placeholder="Что нужно сделать?" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Дедлайн</label><input id="goalTaskDeadline" type="date" style="margin-top:6px"></div><div class="modal-actions"><button class="btn" onclick="addGoalTask('${gid}')">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;document.getElementById('modalOverlay').classList.add('on');};
window.addGoalTask=gid=>{const t=document.getElementById('goalTaskText').value.trim();if(!t){alert('Введи текст');return;}S.tasks.push({id:'gt'+Date.now(),text:t,goalId:gid,subgoalId:null,date:document.getElementById('goalTaskDeadline').value||null,quadrant:'',size:'',done:false,priority:'medium',createdAt:Date.now()});recalcGoalPriority(gid);save();closeModal();renderPlan();};

window.openEditGoalTask=(gid,tid)=>{
  const t=S.tasks.find(x=>x.id===tid);if(!t)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать задачу</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="editGoalTaskText" value="${t.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Дедлайн</label><input id="editGoalTaskDeadline" type="date" value="${t.date||''}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Цель</label><select id="editGoalTaskGoal" style="margin-top:6px"><option value="">— не привязана —</option>${S.goals.map(g=>`<option value="${g.id}" ${t.goalId===g.id?'selected':''}>${g.text}</option>`).join('')}</select></div>
  <div class="modal-actions">
    <button class="btn" onclick="saveGoalTask('${gid}','${tid}')">Сохранить</button>
    <button class="btn danger" onclick="deleteGoalTask('${gid}','${tid}')">Удалить</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};

window.saveGoalTask=(gid,tid)=>{const t=S.tasks.find(x=>x.id===tid);if(!t)return;const txt=document.getElementById('editGoalTaskText').value.trim();if(!txt){alert('Введи текст');return;}t.text=txt;t.date=document.getElementById('editGoalTaskDeadline').value||null;t.goalId=document.getElementById('editGoalTaskGoal').value||null;recalcGoalPriority(gid);save();closeModal();renderPlan();};
window.deleteGoalTask=(gid,tid)=>{if(!confirm('Удалить?'))return;S.tasks=S.tasks.filter(t=>t.id!==tid);recalcGoalProgress(gid);save();closeModal();renderPlan();};
window.toggleGoalTask=(gid,tid)=>{const t=S.tasks.find(x=>x.id===tid);if(!t)return;t.done=!t.done;recalcGoalProgress(gid);recalcGoalPriority(gid);save();renderPlan();};

window.openAddSubgoalTask=(gid,sgid)=>{const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Новая задача в подцели</h3><div class="modal-field"><input id="subgoalTaskText" placeholder="Что нужно сделать?" style="margin-top:6px"></div><div class="modal-actions"><button class="btn" onclick="addSubgoalTask('${gid}','${sgid}')">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;document.getElementById('modalOverlay').classList.add('on');};
window.addSubgoalTask=(gid,sgid)=>{const g=S.goals.find(x=>x.id===gid);if(!g)return;const sg=g.subgoals.find(x=>x.id===sgid);if(!sg)return;const t=document.getElementById('subgoalTaskText').value.trim();if(!t)return;sg.tasks.push({id:'sgt'+Date.now(),text:t,done:false});recalcSubgoalProgress(sg);recalcGoalProgress(gid);save();closeModal();renderPlan();};
window.toggleSubgoalTask=(gid,sgid,tid)=>{const g=S.goals.find(x=>x.id===gid);if(!g)return;const sg=g.subgoals.find(x=>x.id===sgid);if(!sg)return;const t=sg.tasks.find(x=>x.id===tid);if(!t)return;t.done=!t.done;recalcSubgoalProgress(sg);recalcGoalProgress(gid);save();renderPlan();};

function recalcSubgoalProgress(sg){const t=sg.tasks||[];if(!t.length){sg.progress=0;return;}sg.progress=Math.round((t.filter(x=>x.done).length/t.length)*100);}
function recalcGoalProgress(gid){const g=S.goals.find(x=>x.id===gid);if(!g)return;const tasks=S.tasks.filter(t=>t.goalId===gid);const subs=g.subgoals||[];let tot=0,cnt=0;if(tasks.length){tot+=(tasks.filter(t=>t.done).length/tasks.length)*100;cnt++;}if(subs.length){tot+=subs.reduce((s,x)=>s+(x.progress||0),0)/subs.length;cnt++;}if(cnt)g.progress=Math.round(tot/cnt);}

function renderTools(){
  const c=document.getElementById('planToolsContent');if(!c)return;
  const r=S.toolsResults||{};const fd=d=>new Date(d).toLocaleDateString('ru-RU');
  const tools=[
    {id:'smart',title:'SMART-цель',desc:'Конкретная, измеримая цель по 5 критериям',icon:'checkSquare',feature:'tools_smart',res:r.smart?`Последний: <b>${(r.smart.S||'').slice(0,30)}…</b> · ${fd(r.smart.date)}`:''},
    {id:'hard',title:'HARD-метод',desc:'Цель, которая зажигает: от сердца, с картинкой',icon:'zap',feature:'tools_hard',res:r.hard?`Заряд: <b>${Math.round((['H','A','R','D'].filter(k=>r.hard[k]).length/4)*100)}%</b> · ${fd(r.hard.date)}`:''},
    {id:'eisenhower',title:'Матрица Эйзенхауэра',desc:'Сортировка задач по срочности и важности',icon:'target',feature:'tools_eisenhower',res:r.eisenhower?`Контекст: <b>${(r.eisenhower.context||'').slice(0,30)}…</b> · ${fd(r.eisenhower.date)}`:''},
    {id:'rule135',title:'Правило 1-3-5',desc:'1 цель + 3 подцели + 5 задач на день',icon:'list',feature:'tools_rule135',res:S.dayPlan&&S.dayPlan.date===getTodayKey()?`План на сегодня составлен`:(r.rule135?`Последний: ${fd(r.rule135.date)}`:'')},
    {id:'decompose',title:'Декомпозиция',desc:'Разбить большую цель на подцели и задачи',icon:'layers',feature:'tools_decompose',res:r.decompose?`Цель: <b>${(r.decompose.goal||'').slice(0,30)}…</b> · ${fd(r.decompose.date)}`:''}
  ];
  c.innerHTML=`<div class="tips-hero"><div class="th-icon">${iconSvg('checkSquare',26)}</div><div><h3>Инструменты</h3><p>Мастера формулировки целей и планирования дня</p></div><button class="help-btn dark" onclick="showOnb('tools')">?</button></div>${tools.map(t=>{const lk=!hasAccess(t.feature);return `<div class="test-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('${t.feature}')`:`openTool('${t.id}')`}"><div class="test-ic">${iconSvg(t.icon,24)}</div><div class="test-meta"><div class="test-title">${t.title}</div><div class="test-desc">${t.desc}</div>${t.res?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${t.res}</div>`:''}</div>${lk?'<span class="test-badge pro">PRO</span>':''}</div>`;}).join('')}`;
}

function openTool(id){const tool=TOOLS.find(t=>t.id===id);if(!tool)return;if(!canView(tool)){showPaywallModal(tool.feature||'tools_pro');return;}if(id==='smart')return openSmart();if(id==='hard')return openHard();if(id==='eisenhower')return openEisenhower();if(id==='rule135')return open135Modal();if(id==='decompose')return openDecompose();}

// ===== ПРИВЯЗКА ИСТОЧНИКА =====
function getGoalsForSelect(){return S.goals.map(g=>({id:g.id,text:g.text}));}
function getProblemsForSelect(){return S.diary.filter(e=>e.problems&&e.problems.trim()).map(e=>({id:e.id,text:e.problems}));}
function getTasksForSelect(){return S.tasks.filter(t=>!t.done).map(t=>({id:t.id,text:t.text}));}
function buildSourceSelect(toolId,kind,sel,onch){const opts=kind==='goal'?getGoalsForSelect():kind==='problem'?getProblemsForSelect():getTasksForSelect();const lbl=kind==='goal'?'цели':kind==='problem'?'проблемы из дневника':'задачи';return `<div class="tool-source"><label class="hint">Источник</label><select id="tool-source-${toolId}" onchange="${onch}"><option value="">— Новая ${kind==='goal'?'цель':kind==='problem'?'проблема':'задача'} —</option>${opts.map(o=>`<option value="${o.id}" ${o.id===sel?'selected':''}>${o.text.slice(0,50)}${o.text.length>50?'…':''}</option>`).join('')}</select><div class="hint" style="margin-top:4px">Выбери существующую ${lbl}, чтобы обработать её</div></div>`;}
function applyToolToLinked(toolId,result){if(result.linkedType==='goal'&&result.linkedId){const g=S.goals.find(x=>x.id===result.linkedId);if(g){if(!g.toolData)g.toolData={};g.toolData[toolId]=result;if(toolId==='hard'&&result.H)g.text=result.H;if(toolId==='smart'&&result.S)g.text=result.S;if(toolId==='descartes'&&result.topic)g.text=result.topic;if(toolId==='why5'&&result.why5)g.text='Решить: '+result.why5;if(result.M)g.criterion=result.M;if(result.T)g.deadline=result.T;g.sourceTool=toolId;recalcGoalProgress(g.id);return true;}}if(result.linkedType==='problem'&&result.linkedId){const e=S.diary.find(x=>x.id===result.linkedId);if(e){e.problemAnalysis={tool:toolId,result,summary:toolId==='descartes'?`Тема: ${result.topic||'—'}. Плюсы: ${result.Q1||'—'}. Минусы: ${result.Q2||'—'}. Потери: ${result.Q3||'—'}. Сохранится: ${result.Q4||'—'}.`:`Проблема: ${result.problem||'—'}. Корень: ${result.why5||'—'}.`};return true;}}return false;}
window.selectToolSource=(toolId,kind,id)=>{if(!id){const tool=TOOLS.find(t=>t.id===toolId)||PRACTICES.find(t=>t.id===toolId);if(tool&&tool.fields)tool.fields.forEach(f=>{const el=document.getElementById('tool-'+f.key);if(el)el.value='';});if(toolId==='descartes'){const t=document.getElementById('tool-topic');if(t)t.value='';}if(toolId==='hard')updateHardCharge();return;}let data=null;if(kind==='goal'){const g=S.goals.find(x=>x.id===id);if(g&&g.toolData&&g.toolData[toolId])data=g.toolData[toolId];else if(g)data={H:g.text,R:g.criterion,T:g.deadline,linkedId:id,linkedType:'goal'};}else if(kind==='problem'){const e=S.diary.find(x=>x.id===id);if(e&&e.problemAnalysis&&e.problemAnalysis.tool===toolId)data=e.problemAnalysis.result;else if(e)data={problem:e.problems,linkedId:id,linkedType:'problem'};}if(!data)return;const tool=TOOLS.find(t=>t.id===toolId)||PRACTICES.find(t=>t.id===toolId);if(tool&&tool.fields)tool.fields.forEach(f=>{const el=document.getElementById('tool-'+f.key);if(el&&data[f.key]!==undefined)el.value=data[f.key];});if(toolId==='descartes'){const t=document.getElementById('tool-topic');if(t&&data.topic)t.value=data.topic;}if(toolId==='hard')updateHardCharge();const btn=document.getElementById(toolId+'-save-btn')||document.querySelector('.modal-actions .btn');if(btn)btn.textContent=kind==='goal'?'Обновить цель':'Сохранить в запись';};

function openSmart(){const tool=TOOLS.find(t=>t.id==='smart');const ex=(S.toolsResults&&S.toolsResults.smart)||{};const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p>${buildSourceSelect('smart','goal',ex.linkedId||'',"selectToolSource('smart','goal',this.value)")}<div class="modal-field"><label class="hint">Конкретная (S)</label><input id="tool-S" value="${(ex.S||'').replace(/"/g,'&quot;')}" placeholder="Что именно?" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Измеримая (M)</label><input id="tool-M" value="${(ex.M||'').replace(/"/g,'&quot;')}" placeholder="Как поймёшь?" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Достижимая (A)</label><input id="tool-A" value="${(ex.A||'').replace(/"/g,'&quot;')}" placeholder="Реально?" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Значимая (R)</label><input id="tool-R" value="${(ex.R||'').replace(/"/g,'&quot;')}" placeholder="Зачем?" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Срок (T)</label><input id="tool-T" type="date" value="${ex.T||''}" style="margin-top:6px"></div><div class="modal-actions"><button class="btn" id="smart-save-btn" onclick="saveTool('smart')">Сохранить</button><button class="btn ghost" onclick="transferSmartToGoal()">Создать цель</button></div>`;document.getElementById('modalOverlay').classList.add('on');}

function openHard(){const tool=TOOLS.find(t=>t.id==='hard');const ex=(S.toolsResults&&S.toolsResults.hard)||{};const m=document.getElementById('modalContent');const fc=tool.fields.filter(f=>ex[f.key]).length;const ch=Math.round((fc/4)*100);const cc=ch<25?'#a89f95':ch<50?'#b89860':ch<75?'#c47a5a':'#6b7f6b';const circ=2*Math.PI*54,off=circ-(ch/100)*circ;const lc={H:'#c47a5a',A:'#8a6a1a',R:'#7a6b8a',D:'#5a6b4f'};const lb={H:'#fbeee9',A:'#f5f0e3',R:'#f0ecf5',D:'#eef5ee'};let fh=tool.fields.map(f=>`<div class="hard-field-card" style="border-color:${lc[f.key]}40;background:${lb[f.key]}"><div class="hard-field-header"><div class="hard-field-letter" style="background:${lc[f.key]}">${f.key}</div><div class="hard-field-title">${f.label}</div></div><div class="hard-field-hint">${f.hint}</div><textarea id="tool-${f.key}" class="hard-field-textarea" oninput="updateHardCharge()">${ex[f.key]||''}</textarea></div>`).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p>${buildSourceSelect('hard','goal',ex.linkedId||'',"selectToolSource('hard','goal',this.value)")}<div class="hard-charge-wrap"><svg class="hard-charge-svg" width="140" height="140" viewBox="0 0 140 140"><circle cx="70" cy="70" r="54" fill="none" stroke="#e4ddd3" stroke-width="8"/><circle id="hard-charge-circle" cx="70" cy="70" r="54" fill="none" stroke="${cc}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${circ}" stroke-dashoffset="${off}" transform="rotate(-90 70 70)" style="transition:stroke-dashoffset 0.4s,stroke 0.4s"/></svg><div class="hard-charge-text"><div class="hard-charge-num" id="hard-charge-num" style="color:${cc}">${ch}%</div><div class="hard-charge-label">заряд</div></div></div><div class="hard-charge-title">Заряженность цели</div>${fh}<div class="modal-actions"><button class="btn" id="hard-save-btn" onclick="saveTool('hard')">Сохранить</button><button class="btn ghost" onclick="transferHardToGoal()">Создать цель</button></div>`;document.getElementById('modalOverlay').classList.add('on');}

window.updateHardCharge=function(){const tool=TOOLS.find(t=>t.id==='hard');const fc=tool.fields.filter(f=>{const el=document.getElementById('tool-'+f.key);return el&&el.value.trim().length>0;}).length;const ch=Math.round((fc/4)*100);const cc=ch<25?'#a89f95':ch<50?'#b89860':ch<75?'#c47a5a':'#6b7f6b';const circ=2*Math.PI*54,off=circ-(ch/100)*circ;const c=document.getElementById('hard-charge-circle'),n=document.getElementById('hard-charge-num');if(c){c.setAttribute('stroke-dashoffset',off);c.setAttribute('stroke',cc);}if(n){n.textContent=ch+'%';n.style.color=cc;}};

window.saveTool=toolId=>{const tool=TOOLS.find(t=>t.id===toolId);if(!tool)return;const result={date:Date.now()};const ss=document.getElementById('tool-source-'+toolId);if(ss&&ss.value){result.linkedId=ss.value;result.linkedType='goal';}let af=true;if(tool.fields)tool.fields.forEach(f=>{const el=document.getElementById('tool-'+f.key);const v=el?el.value.trim():'';if(!v)af=false;result[f.key]=v;});if(!af){if(!confirm('Не все поля заполнены. Сохранить?'))return;}if(!S.toolsResults)S.toolsResults={};S.toolsResults[toolId]=result;if(result.linkedId)applyToolToLinked(toolId,result);save();closeModal();renderPlan();};

window.transferSmartToGoal=()=>{const r=S.toolsResults&&S.toolsResults.smart;if(!r||!r.S){alert('Заполни SMART');return;}S.goals.push({id:'g'+Date.now(),text:r.S,sect:'grow',deadline:r.T||'',criterion:r.M||'',progress:0,priority:'medium',subgoals:[],toolData:{smart:r},createdAt:Date.now(),completedAt:null});save();alert('Цель добавлена');closeModal();go('plan');document.querySelector('[data-s=tree]').click();};
window.transferHardToGoal=()=>{const r=S.toolsResults&&S.toolsResults.hard;if(!r||!r.H){alert('Заполни HARD');return;}S.goals.push({id:'g'+Date.now(),text:r.H,sect:'grow',deadline:'',criterion:r.R||'',progress:0,priority:'high',subgoals:[],toolData:{hard:r},createdAt:Date.now(),completedAt:null});save();alert('Цель добавлена');closeModal();go('plan');document.querySelector('[data-s=tree]').click();};

function openEisenhower(){const tool=TOOLS.find(t=>t.id==='eisenhower');const ex=(S.toolsResults&&S.toolsResults.eisenhower)||{};const m=document.getElementById('modalContent');const ctx=ex.context||'';const tasks=S.tasks.filter(t=>!t.done);const cm={red:{bg:'#fbeee9',b:'#c47a5a',t:'#8a4a3a'},green:{bg:'#eef5ee',b:'#8a9a7b',t:'#5a6b4f'},beige:{bg:'#f5f0e3',b:'#b89860',t:'#7a5a10'},gray:{bg:'#f0f0f0',b:'#a89f95',t:'#7a7068'}};let qh=tool.quadrants.map(q=>{const c=cm[q.color];const qTasks=tasks.filter(t=>t.quadrant===q.key);const un=tasks.filter(t=>!t.quadrant);return `<div class="eisenhower-quad" style="background:${c.bg};border-color:${c.b}"><div class="eisenhower-quad-label" style="color:${c.t}">${q.label}</div><div class="eisenhower-quad-sublabel">${q.sublabel}</div><ul class="task-list">${qTasks.map(t=>`<li onclick="moveTaskToQuadrant('${t.id}','')"><span class="task-check checked"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></span><span class="task-text">${t.text}</span></li>`).join('')}${un.length?`<div class="unassigned"><div class="unassigned-label">Нераспределённые:</div>${un.map(t=>`<li onclick="moveTaskToQuadrant('${t.id}','${q.key}')"><span class="task-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></span><span class="task-text">${t.text}</span></li>`).join('')}</div>`:''}</ul></div>`;}).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p><div class="eisenhower-mode-switch"><button class="${eisenhowerMode==='all'?'on':''}" onclick="eisenhowerMode='all';openEisenhower()">Все</button><button class="${eisenhowerMode==='date'?'on':''}" onclick="eisenhowerMode='date';openEisenhower()">По дате</button></div>${eisenhowerMode==='date'?`<div class="eisenhower-date-picker"><input type="date" value="${eisenhowerDate}" onchange="eisenhowerDate=this.value;openEisenhower()"></div>`:''}<div class="eisenhower-grid">${qh}</div><p class="hint" style="margin-top:14px">Тап по задаче — переместить в этот квадрат. Отмеченная = уже здесь.</p>`;document.getElementById('modalOverlay').classList.add('on');}

window.moveTaskToQuadrant=(tid,q)=>{const t=S.tasks.find(x=>x.id===tid);if(!t)return;t.quadrant=q;if(!S.toolsResults)S.toolsResults={};S.toolsResults.eisenhower={date:Date.now(),context:S.toolsResults.eisenhower?.context||'',saveDate:getTodayKey()};save();openEisenhower();};

// v5.4 п.37: декомпозиция — два режима
function openDecompose(){
  const ex=(S.toolsResults&&S.toolsResults.decompose)||{};
  decomposeState={goal:ex.goal||'',subgoals:ex.subgoals?JSON.parse(JSON.stringify(ex.subgoals)):[],mode:'new',linkedGoalId:null,freeTaskIds:[]};
  renderDecompose();
}

function renderDecompose(){
  const m=document.getElementById('modalContent');
  const s=decomposeState;
  const freeTasks=S.tasks.filter(t=>!t.done&&!t.goalId);
  
  let sh=s.subgoals.map((sg,i)=>`<div class="decompose-subgoal"><div class="decompose-subgoal-head"><div class="decompose-subgoal-num">${i+1}</div><input class="decompose-subgoal-input" value="${sg.text.replace(/"/g,'&quot;')}" placeholder="Подцель ${i+1}..." onchange="updateDecomposeSubgoal(${i},this.value)"><button class="decompose-subgoal-remove" onclick="removeDecomposeSubgoal(${i})">✕</button></div><div class="decompose-subgoal-tasks">${(sg.tasks||[]).map((t,j)=>`<div class="decompose-task"><input value="${t.replace(/"/g,'"')}" placeholder="Задача..." onchange="updateDecomposeTask(${i},${j},this.value)"><button class="decompose-task-remove" onclick="removeDecomposeTask(${i},${j})">✕</button></div>`).join('')}<button class="btn sm ghost" onclick="addDecomposeTask(${i})" style="width:auto;margin-top:6px">+ Задача</button></div></div>`).join('');
  
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Декомпозиция цели</h3>
  <p class="hint" style="margin-bottom:14px">Разбей большую цель на подцели и задачи</p>
  <div class="decompose-mode-switch">
    <button class="${s.mode==='new'?'on':''}" onclick="decomposeState.mode='new';decomposeState.linkedGoalId=null;renderDecompose()">Новая цель</button>
    <button class="${s.mode==='existing'?'on':''}" onclick="decomposeState.mode='existing';renderDecompose()">Существующая</button>
  </div>
  ${s.mode==='existing'?`<div class="decompose-existing-goal"><label class="hint">Выбери цель</label><select onchange="decomposeState.linkedGoalId=this.value;renderDecompose()"><option value="">— Выбрать —</option>${S.goals.map(g=>`<option value="${g.id}" ${s.linkedGoalId===g.id?'selected':''}>${g.text}</option>`).join('')}</select></div>`:`<div class="decompose-goal-input"><label class="hint">Большая цель</label><input id="decompose-goal" value="${s.goal.replace(/"/g,'&quot;')}" placeholder="Например: Выучить английский" onchange="decomposeState.goal=this.value"></div>`}
  ${sh}
  <div class="decompose-add-subgoal" onclick="addDecomposeSubgoal()">+ Добавить подцель</div>
  ${freeTasks.length?`<div class="decompose-free-tasks"><div class="decompose-free-tasks-label">Свободные задачи (можно привязать)</div>${freeTasks.map(t=>`<div class="decompose-free-task-item ${s.freeTaskIds.includes(t.id)?'selected':''}" onclick="toggleFreeTask('${t.id}')"><div class="task-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div><div class="task-text">${t.text}</div></div>`).join('')}</div>`:''}
  <div class="modal-actions">
    <button class="btn" onclick="saveDecompose()">${s.mode==='new'?'Сохранить как цель':'Сохранить структуру'}</button>
    <button class="btn ghost" onclick="closeModal()">Отмена</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
}

window.toggleFreeTask=tid=>{
  const i=decomposeState.freeTaskIds.indexOf(tid);
  if(i>=0)decomposeState.freeTaskIds.splice(i,1);
  else decomposeState.freeTaskIds.push(tid);
  renderDecompose();
};

window.addDecomposeSubgoal=()=>{decomposeState.subgoals.push({text:'',tasks:[]});renderDecompose();};
window.updateDecomposeSubgoal=(i,v)=>{decomposeState.subgoals[i].text=v;};
window.removeDecomposeSubgoal=i=>{decomposeState.subgoals.splice(i,1);renderDecompose();};
window.addDecomposeTask=i=>{if(!decomposeState.subgoals[i].tasks)decomposeState.subgoals[i].tasks=[];decomposeState.subgoals[i].tasks.push('');renderDecompose();};
window.updateDecomposeTask=(i,j,v)=>{decomposeState.subgoals[i].tasks[j]=v;};
window.removeDecomposeTask=(i,j)=>{decomposeState.subgoals[i].tasks.splice(j,1);renderDecompose();};

// v5.4 п.37: сохранение с учётом режима
window.saveDecompose=()=>{
  const s=decomposeState;
  let gid;
  if(s.mode==='new'){
    if(!s.goal.trim()){alert('Введи цель');return;}
    if(!s.subgoals.length){alert('Добавь подцель');return;}
    gid='g'+Date.now();
    const subs=s.subgoals.filter(sg=>sg.text.trim()).map(sg=>({id:'sg'+Date.now()+Math.random().toString(36).slice(2,6),text:sg.text.trim(),progress:0,tasks:(sg.tasks||[]).filter(t=>t.trim()).map(t=>({id:'sgt'+Date.now()+Math.random().toString(36).slice(2,6),text:t.trim(),done:false}))}));
    S.goals.push({id:gid,text:s.goal.trim(),sect:'grow',deadline:'',criterion:'',progress:0,priority:'medium',subgoals:subs,toolData:{},createdAt:Date.now(),completedAt:null});
    subs.forEach(sg=>{(sg.tasks||[]).forEach(t=>{S.tasks.push({id:t.id,text:t.text,goalId:gid,subgoalId:sg.id,date:null,quadrant:'',size:'',done:false,priority:'medium',createdAt:Date.now()});});});
    // Привязать свободные задачи
    s.freeTaskIds.forEach(tid=>{const t=S.tasks.find(x=>x.id===tid);if(t){t.goalId=gid;}});
  } else {
    gid=s.linkedGoalId;
    if(!gid){alert('Выбери цель');return;}
    const g=S.goals.find(x=>x.id===gid);
    if(!g)return;
    const subs=s.subgoals.filter(sg=>sg.text.trim()).map(sg=>({id:'sg'+Date.now()+Math.random().toString(36).slice(2,6),text:sg.text.trim(),progress:0,tasks:(sg.tasks||[]).filter(t=>t.trim()).map(t=>({id:'sgt'+Date.now()+Math.random().toString(36).slice(2,6),text:t.trim(),done:false}))}));
    g.subgoals=subs;
    s.freeTaskIds.forEach(tid=>{const t=S.tasks.find(x=>x.id===tid);if(t){t.goalId=gid;}});
  }
  if(!S.toolsResults)S.toolsResults={};
  S.toolsResults.decompose={date:Date.now(),goal:s.goal,subgoals:s.subgoals};
  save();closeModal();alert('Сохранено');go('plan');document.querySelector('[data-s=tree]').click();
};

// ===== 1-3-5 ПЛАН ДНЯ =====
window.open135Modal=()=>{const m=document.getElementById('modalContent');const today=getTodayKey();const dp=S.dayPlan&&S.dayPlan.date===today?S.dayPlan:{goalId:null,subgoalIds:[],taskIds:[]};const g=S.goals.find(x=>x.id===dp.goalId);const unTasks=S.tasks.filter(t=>!t.done&&t.date!==today);m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>План на сегодня (1-3-5)</h3><div class="modal-field"><label class="hint">1 Цель дня</label><select id="p135-goal" onchange="renderP135Subgoals()"><option value="">— Выбрать цель —</option>${S.goals.map(x=>`<option value="${x.id}" ${dp.goalId===x.id?'selected':''}>${x.text}</option>`).join('')}</select></div><div class="modal-field"><label class="hint">3 Подцели</label><div id="p135-subgoals" style="display:flex;flex-wrap:wrap;gap:6px">${(dp.subgoalIds||[]).map(sgid=>{const sg=g?.subgoals?.find(s=>s.id===sgid);return sg?`<span class="chip on" data-sg="${sgid}">${sg.text}<span onclick="remove135Subgoal('${sgid}')" style="margin-left:6px;cursor:pointer">✕</span></span>`:'';}).join('')}</div><select id="p135-subgoal-select" onchange="add135Subgoal(this.value)" style="margin-top:6px"><option value="">+ Добавить подцель</option>${(g?.subgoals||[]).map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join('')}</select></div><div class="modal-field"><label class="hint">5 Задач</label><div id="p135-tasks" style="display:flex;flex-wrap:wrap;gap:6px">${(dp.taskIds||[]).map(tid=>{const t=S.tasks.find(x=>x.id===tid);return t?`<span class="chip on" data-t="${tid}">${t.text}<span onclick="remove135Task('${tid}')" style="margin-left:6px;cursor:pointer">✕</span></span>`:'';}).join('')}</div><select id="p135-task-select" onchange="add135Task(this.value)" style="margin-top:6px"><option value="">+ Добавить задачу</option>${unTasks.map(t=>`<option value="${t.id}">${t.text}</option>`).join('')}</select></div><div class="modal-actions"><button class="btn" onclick="save135Plan()">Сохранить план</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.renderP135Subgoals=()=>{const gid=document.getElementById('p135-goal').value;const g=S.goals.find(x=>x.id===gid);const sel=document.getElementById('p135-subgoal-select');if(sel)sel.innerHTML='<option value="">+ Добавить подцель</option>'+(g?.subgoals||[]).map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join('');document.getElementById('p135-subgoals').innerHTML='';};
window.add135Subgoal=sgid=>{if(!sgid)return;const dp=S.dayPlan&&S.dayPlan.date===getTodayKey()?S.dayPlan:{date:getTodayKey(),goalId:document.getElementById('p135-goal').value,subgoalIds:[],taskIds:[]};if(!dp.subgoalIds.includes(sgid))dp.subgoalIds.push(sgid);S.dayPlan=dp;open135Modal();};
window.remove135Subgoal=sgid=>{if(S.dayPlan)S.dayPlan.subgoalIds=S.dayPlan.subgoalIds.filter(id=>id!==sgid);open135Modal();};
window.add135Task=tid=>{if(!tid)return;const dp=S.dayPlan&&S.dayPlan.date===getTodayKey()?S.dayPlan:{date:getTodayKey(),goalId:document.getElementById('p135-goal').value,subgoalIds:[],taskIds:[]};if(!dp.taskIds.includes(tid))dp.taskIds.push(tid);S.dayPlan=dp;open135Modal();};
window.remove135Task=tid=>{if(S.dayPlan)S.dayPlan.taskIds=S.dayPlan.taskIds.filter(id=>id!==tid);open135Modal();};
window.save135Plan=()=>{const gid=document.getElementById('p135-goal').value;S.dayPlan={date:getTodayKey(),goalId:gid||null,subgoalIds:S.dayPlan?.subgoalIds||[],taskIds:S.dayPlan?.taskIds||[]};S.dayPlan.taskIds.forEach(tid=>{const t=S.tasks.find(x=>x.id===tid);if(t)t.date=getTodayKey();});if(!S.toolsResults)S.toolsResults={};S.toolsResults.rule135={date:Date.now(),saveDate:getTodayKey(),goalId:gid||null,subgoalCount:S.dayPlan.subgoalIds.length,taskCount:S.dayPlan.taskIds.length};save();closeModal();renderFocus();};

// ===== РЕФЛЕКСИЯ =====
function renderReflection(){ if(curSub.reflection==='tests')renderTests(); else if(curSub.reflection==='analysis')renderAnalysis(); else if(curSub.reflection==='diary')renderDiary(); }

function renderTests(){const c=document.getElementById('reflectionTestsContent');if(!c)return;const r=S.testResults||{};const fd=d=>new Date(d).toLocaleDateString('ru-RU');let br='',hr='',rr='';if(r.burnout){const l=BURNOUT_LEVELS.find(x=>r.burnout.score<=x.max);br=`Результат: <b style="color:${l.color}">${l.label}</b> · ${fd(r.burnout.date)}`;}if(r.hormone){const i=HORMONE_RESULTS.find(x=>x.label===r.hormone.label)||{};hr=`Результат: <b style="color:${i.color}">${r.hormone.label}</b> · ${fd(r.hormone.date)}`;}if(r.resource){const l=RESOURCE_LEVELS.find(x=>r.resource.score<=x.max);rr=`Результат: <b style="color:${l.color}">${l.label}</b> · ${fd(r.resource.date)}`;}c.innerHTML=`<div class="tips-hero"><div class="th-icon">${iconSvg('checkSquare',26)}</div><div><h3>Диагностика</h3><p>Честный взгляд на своё состояние</p></div><button class="help-btn dark" onclick="showOnb('tests')">?</button></div><div class="test-card" onclick="startTest('burnout')"><div class="test-ic">${iconSvg('alertCircle',24)}</div><div class="test-meta"><div class="test-title">Тест на выгорание</div><div class="test-desc">10 вопросов · 3 минуты</div>${br?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${br}</div>`:''}</div></div><div class="test-card ${!hasAccess('tests_hormone')?'locked':''}" onclick="${!hasAccess('tests_hormone')?`showPaywallModal('tests_pro')`:`startTest('hormone')`}"><div class="test-ic">${iconSvg('target',24)}</div><div class="test-meta"><div class="test-title">Тест на гормон</div><div class="test-desc">5 вопросов · какое топливо питает жизнь</div>${hr?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${hr}</div>`:''}</div>${!hasAccess('tests_hormone')?'<span class="test-badge pro">PRO</span>':''}</div><div class="test-card ${!hasAccess('tests_resource')?'locked':''}" onclick="${!hasAccess('tests_resource')?`showPaywallModal('tests_pro')`:`startTest('resource')`}"><div class="test-ic">${iconSvg('heart',24)}</div><div class="test-meta"><div class="test-title">Тест на ресурс</div><div class="test-desc">8 вопросов · тело, эмоции, мышление, дух</div>${rr?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${rr}</div>`:''}</div>${!hasAccess('tests_resource')?'<span class="test-badge pro">PRO</span>':''}</div>`;}

function renderAnalysis(){const c=document.getElementById('reflectionAnalysisContent');if(!c)return;c.innerHTML=`<div class="tips-hero"><div class="th-icon">${iconSvg('edit',26)}</div><div><h3>Анализ</h3><p>Разбор проблем и решений</p></div><button class="help-btn dark" onclick="showOnb('practices')">?</button></div><div class="test-card" onclick="openDescartesModal()"><div class="test-ic">${iconSvg('grid',24)}</div><div class="test-meta"><div class="test-title">Квадрат Декарта</div><div class="test-desc">Принятие решений через 4 вопроса</div></div></div><div class="test-card ${!hasAccess('analysis_why5')?'locked':''}" onclick="${!hasAccess('analysis_why5')?`showPaywallModal('analysis_why5')`:`openWhy5Modal()`}"><div class="test-ic">${iconSvg('search',24)}</div><div class="test-meta"><div class="test-title">5 Почему</div><div class="test-desc">Найди корневую причину</div></div>${!hasAccess('analysis_why5')?'<span class="test-badge pro">PRO</span>':''}</div>`;}

window.openDescartesModal=()=>{const tool=PRACTICES.find(t=>t.id==='descartes');const ex=(S.toolsResults&&S.toolsResults.descartes)||{};const m=document.getElementById('modalContent');const cm={green:{bg:'#eef5ee',b:'#8a9a7b',t:'#5a6b4f'},red:{bg:'#fbeee9',b:'#c47a5a',t:'#8a4a3a'},beige:{bg:'#f5f0e3',b:'#b89860',t:'#7a5a10'}};let bh=tool.blocks.map(b=>{const c=cm[b.color];return `<div class="descartes-block" style="background:${c.bg};border-color:${c.b}"><div class="descartes-block-label" style="color:${c.t}">${b.label}</div><div class="descartes-block-sublabel">${b.sublabel}</div><textarea id="tool-${b.key}" class="descartes-block-textarea">${ex[b.key]||''}</textarea></div>`;}).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p>${buildSourceSelect('descartes','problem',ex.linkedId||'',"selectToolSource('descartes','problem',this.value)")}<div class="descartes-topic"><div class="descartes-topic-label">ТЕМА</div><input id="tool-topic" value="${(ex.topic||'').replace(/"/g,'&quot;')}" placeholder="${tool.topic}"></div><div class="descartes-grid">${bh}</div><div class="modal-actions"><button class="btn" id="descartes-save-btn" onclick="saveDescartesModal()">Сохранить</button><button class="btn ghost" onclick="transferDescartesToGoal()">Создать цель</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.saveDescartesModal=()=>{const tool=PRACTICES.find(t=>t.id==='descartes');const topic=document.getElementById('tool-topic').value.trim();const result={date:Date.now(),topic};const ss=document.getElementById('tool-source-descartes');if(ss&&ss.value){result.linkedId=ss.value;result.linkedType='problem';}tool.blocks.forEach(b=>{const el=document.getElementById('tool-'+b.key);result[b.key]=el?el.value.trim():'';});if(!topic){alert('Заполни тему');return;}if(!S.toolsResults)S.toolsResults={};S.toolsResults.descartes=result;if(result.linkedId)applyToolToLinked('descartes',result);save();closeModal();renderReflection();};
window.transferDescartesToGoal=()=>{const r=S.toolsResults&&S.toolsResults.descartes;if(!r||!r.topic){alert('Заполни Декарт');return;}S.goals.push({id:'g'+Date.now(),text:r.topic,sect:'grow',deadline:'',criterion:'',progress:0,priority:'medium',subgoals:[],toolData:{descartes:r},createdAt:Date.now(),completedAt:null});save();alert('Цель добавлена');closeModal();go('plan');document.querySelector('[data-s=tree]').click();};

window.openWhy5Modal=()=>{const tool=PRACTICES.find(t=>t.id==='why5');const ex=(S.toolsResults&&S.toolsResults.why5)||{};const m=document.getElementById('modalContent');const cols=['#c47a5a','#b89860','#7a9ab8','#7a6b8a','#5a6b4f','#8a5a5a'];let fh=tool.fields.map((f,i)=>`<div class="why5-field" style="border-left:4px solid ${cols[i]||'#8a9a7b'}"><label class="hint" style="color:${cols[i]};font-weight:600">${f.label}</label><div class="hint" style="font-size:11px;margin-bottom:6px">${f.hint}</div><textarea id="tool-${f.key}" class="why5-textarea" placeholder="${f.placeholder}">${ex[f.key]||''}</textarea></div>`).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p>${buildSourceSelect('why5','problem',ex.linkedId||'',"selectToolSource('why5','problem',this.value)")}<div class="modal-field"><label class="hint">Проблема</label><textarea id="tool-problem" class="why5-textarea" placeholder="Что случилось?">${ex.problem||''}</textarea></div>${fh}<div class="modal-actions"><button class="btn" id="why5-save-btn" onclick="saveWhy5Modal()">Сохранить</button><button class="btn ghost" onclick="transferWhy5ToGoal()">Создать цель из корня</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.saveWhy5Modal=()=>{const tool=PRACTICES.find(t=>t.id==='why5');const result={date:Date.now()};const ss=document.getElementById('tool-source-why5');if(ss&&ss.value){result.linkedId=ss.value;result.linkedType='problem';}let af=true;tool.fields.forEach(f=>{const el=document.getElementById('tool-'+f.key);const v=el?el.value.trim():'';if(!v)af=false;result[f.key]=v;});if(!af){if(!confirm('Не все поля заполнены. Сохранить?'))return;}if(!S.toolsResults)S.toolsResults={};S.toolsResults.why5=result;if(result.linkedId)applyToolToLinked('why5',result);save();closeModal();renderReflection();};
window.transferWhy5ToGoal=()=>{const r=S.toolsResults&&S.toolsResults.why5;if(!r||!r.why5){alert('Заполни 5 Почему');return;}S.goals.push({id:'g'+Date.now(),text:'Решить: '+r.why5,sect:'grow',deadline:'',criterion:'',progress:0,priority:'high',subgoals:[],toolData:{why5:r},createdAt:Date.now(),completedAt:null});save();alert('Цель создана');closeModal();go('plan');document.querySelector('[data-s=tree]').click();};

function renderDiary(){
  const c=document.getElementById('reflectionDiaryContent');if(!c)return;
  const last7=Array.from({length:7},(_,i)=>getDayKey(-i)).reverse();
  const d7=S.diary.filter(e=>last7.includes(dateKey(new Date(e.date))));
  const moods=d7.map(e=>e.mood).filter(Boolean);
  const avg=moods.length?(moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1):'—';
  const analyzed=S.diary.filter(e=>e.problemAnalysis).length;
  const fw=getFrequentWord();
  const spark=last7.map(dk=>{const e=S.diary.find(x=>dateKey(new Date(x.date))===dk);return e&&e.mood?e.mood:0;});
  const sparkHtml=spark.map(m=>`<div class="bar" style="height:${(m/10)*100}%;background:${getMoodColor(m)}"></div>`).join('');
  c.innerHTML=`
  <div class="diary-stats"><h4>${iconSvg('barChart',20)} Статистика (7 дней)</h4><div class="diary-stats-grid"><div class="diary-stat"><div class="num">${d7.length}/7</div><div class="lbl">Ритм</div></div><div class="diary-stat"><div class="num">${avg}</div><div class="lbl">Настроение</div><div class="sparkline">${sparkHtml}</div></div><div class="diary-stat"><div class="num">${analyzed}</div><div class="lbl">Разобрано</div></div><div class="diary-stat"><div class="num" style="color:var(--energy-soft)">${fw.word}</div><div class="lbl">${fw.count} раз</div></div></div><button class="diary-summary-btn" onclick="openSummaryScreen()">${iconSvg('barChart',18)} Подвести итог</button></div>
  <div class="diary-form"><h4>${iconSvg('edit',20)} Новая запись</h4><div class="diary-field"><label>Инсайты</label><textarea id="diary-insights" placeholder="Что я поняла сегодня..."></textarea></div><div class="diary-field"><label>Проблемы / тревоги</label><textarea id="diary-problems" placeholder="Что беспокоит..."></textarea></div><div class="diary-field"><label>Благодарности</label><textarea id="diary-gratitude" placeholder="За что благодарна..."></textarea></div><div class="diary-field"><label>Награды себе</label><textarea id="diary-rewards" placeholder="Чем порадовала..."></textarea></div><div class="diary-field"><label>Настроение</label><div class="diary-mood" id="diary-mood">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="${getMoodClass(n)}" data-mood="${n}">${n}</button>`).join('')}</div></div><div class="diary-actions"><button class="btn" onclick="saveDiaryEntry()">Сохранить</button></div></div>
  <div class="sec"><div class="sec-head"><h2>История</h2></div><div id="diary-list"></div></div>`;
  c.querySelectorAll('#diary-mood button').forEach(b=>b.onclick=()=>{c.querySelectorAll('#diary-mood button').forEach(x=>x.classList.remove('on'));b.classList.add('on');});
  renderDiaryList();
}

function renderDiaryList(){const l=document.getElementById('diary-list');if(!l)return;if(!S.diary.length){l.innerHTML='<div class="card empty"><h3>Пока пусто</h3><p>Запиши первый инсайт</p></div>';return;}l.innerHTML=S.diary.slice().reverse().map(e=>{const mh=e.mood?`<div class="diary-entry-mood ${getMoodClass(e.mood)}">${e.mood}</div>`:'';const ah=e.problemAnalysis?`<div class="diary-entry-analysis"><div class="diary-entry-block-title">${iconSvg('paperclip',14)} Разобрано через ${e.problemAnalysis.tool==='descartes'?'Декарта':'5 Почему'}</div><div class="diary-entry-block-text">${e.problemAnalysis.summary||''}</div></div>`:'';return `<div class="diary-entry ${e.mood?getMoodClass(e.mood):''}"><div class="diary-entry-header"><div class="diary-entry-date">${new Date(e.date).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})}</div>${mh}</div>${e.insights?`<div class="diary-entry-body"><strong>Инсайты:</strong> ${e.insights}</div>`:''}${e.problems?`<div class="diary-entry-problems"><div class="diary-entry-block-title">${iconSvg('alertCircle',14)} Проблемы</div><div class="diary-entry-block-text">${e.problems}</div></div>`:''}${e.gratitude?`<div class="diary-entry-block"><div class="diary-entry-block-title">${iconSvg('heart',14)} Благодарности</div><div class="diary-entry-block-text">${e.gratitude}</div></div>`:''}${e.rewards?`<div class="diary-entry-block"><div class="diary-entry-block-title">${iconSvg('star',14)} Награды</div><div class="diary-entry-block-text">${e.rewards}</div></div>`:''}${ah}<div class="diary-entry-footer">${e.problems?`<button class="btn-analysis" onclick="analyzeProblem('${e.id}')">${iconSvg('search',12)} Разобрать</button>`:''}<button class="btn-edit" onclick="openEditDiaryEntry('${e.id}')">${iconSvg('edit',12)} Редактировать</button><button class="btn-del" onclick="deleteDiaryEntry('${e.id}')">Удалить</button></div></div>`;}).join('');}

window.saveDiaryEntry=()=>{const ins=document.getElementById('diary-insights').value.trim();const pr=document.getElementById('diary-problems').value.trim();const gr=document.getElementById('diary-gratitude').value.trim();const rw=document.getElementById('diary-rewards').value.trim();const mb=document.querySelector('#diary-mood button.on');const mood=mb?parseInt(mb.dataset.mood):null;if(!ins&&!pr&&!gr&&!rw){alert('Заполни хотя бы одно поле');return;}S.diary.push({id:'d'+Date.now(),date:Date.now(),insights:ins,problems:pr,gratitude:gr,rewards:rw,mood,problemAnalysis:null,createdAt:Date.now()});save();renderDiary();};
window.deleteDiaryEntry=id=>{if(!confirm('Удалить?'))return;S.diary=S.diary.filter(e=>e.id!==id);save();renderDiary();};

// v5.4 п.32: добавить «Удалить» в модалку редактирования дневника
window.openEditDiaryEntry=id=>{
  const e=S.diary.find(x=>x.id===id);if(!e)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать запись</h3>
  <div class="diary-field"><label>Инсайты</label><textarea id="edit-insights">${e.insights||''}</textarea></div>
  <div class="diary-field"><label>Проблемы</label><textarea id="edit-problems">${e.problems||''}</textarea></div>
  <div class="diary-field"><label>Благодарности</label><textarea id="edit-gratitude">${e.gratitude||''}</textarea></div>
  <div class="diary-field"><label>Награды</label><textarea id="edit-rewards">${e.rewards||''}</textarea></div>
  <div class="diary-field"><label>Настроение</label><div class="diary-mood" id="edit-mood">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="${getMoodClass(n)} ${e.mood===n?'on':''}" data-mood="${n}">${n}</button>`).join('')}</div></div>
  <div class="modal-actions">
    <button class="btn" onclick="saveEditDiaryEntry('${e.id}')">Сохранить</button>
    <button class="btn danger" onclick="deleteDiaryEntry('${e.id}')">Удалить</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  m.querySelectorAll('#edit-mood button').forEach(b=>b.onclick=()=>{m.querySelectorAll('#edit-mood button').forEach(x=>x.classList.remove('on'));b.classList.add('on');});
};

window.saveEditDiaryEntry=id=>{const e=S.diary.find(x=>x.id===id);if(!e)return;e.insights=document.getElementById('edit-insights').value.trim();e.problems=document.getElementById('edit-problems').value.trim();e.gratitude=document.getElementById('edit-gratitude').value.trim();e.rewards=document.getElementById('edit-rewards').value.trim();const mb=document.querySelector('#edit-mood button.on');e.mood=mb?parseInt(mb.dataset.mood):null;e.updatedAt=Date.now();save();closeModal();renderDiary();};

window.analyzeProblem=id=>{const e=S.diary.find(x=>x.id===id);if(!e||!e.problems)return;const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Разобрать проблему</h3><p style="font-size:13px;color:var(--ink-soft);margin-bottom:14px;padding:10px;background:var(--bg);border-radius:8px"><strong>Проблема:</strong> ${e.problems}</p><div class="modal-actions" style="flex-direction:column;gap:8px"><button class="btn" onclick="openDescartesFromDiary('${id}')">Квадрат Декарта (Free)</button><button class="btn ghost" onclick="openWhy5FromDiary('${id}')">5 Почему (PRO)</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.openDescartesFromDiary=id=>{const e=S.diary.find(x=>x.id===id);if(!e)return;const tool=PRACTICES.find(t=>t.id==='descartes');const m=document.getElementById('modalContent');const cm={green:{bg:'#eef5ee',b:'#8a9a7b',t:'#5a6b4f'},red:{bg:'#fbeee9',b:'#c47a5a',t:'#8a4a3a'},beige:{bg:'#f5f0e3',b:'#b89860',t:'#7a5a10'}};let bh=tool.blocks.map(b=>{const c=cm[b.color];return `<div class="descartes-block" style="background:${c.bg};border-color:${c.b}"><div class="descartes-block-label" style="color:${c.t}">${b.label}</div><div class="descartes-block-sublabel">${b.sublabel}</div><textarea id="tool-${b.key}" class="descartes-block-textarea"></textarea></div>`;}).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><div class="descartes-topic"><div class="descartes-topic-label">ТЕМА</div><input id="tool-topic" value="${e.problems.replace(/"/g,'&quot;')}"></div><div class="descartes-grid">${bh}</div><div class="modal-actions"><button class="btn" onclick="saveDescartesToDiary('${id}')">Сохранить в дневник</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.saveDescartesToDiary=id=>{const tool=PRACTICES.find(t=>t.id==='descartes');const topic=document.getElementById('tool-topic').value.trim();const result={date:Date.now(),topic};tool.blocks.forEach(b=>{const el=document.getElementById('tool-'+b.key);result[b.key]=el?el.value.trim():'';});if(!topic){alert('Заполни тему');return;}if(!S.toolsResults)S.toolsResults={};S.toolsResults.descartes=result;const e=S.diary.find(x=>x.id===id);if(e)e.problemAnalysis={tool:'descartes',result,summary:`Тема: ${topic}. Плюсы: ${result.Q1||'—'}. Минусы: ${result.Q2||'—'}. Потери: ${result.Q3||'—'}. Сохранится: ${result.Q4||'—'}.`};save();closeModal();renderDiary();};

window.openWhy5FromDiary=id=>{const e=S.diary.find(x=>x.id===id);if(!e)return;if(!hasAccess('analysis_why5')){showPaywallModal('analysis_why5');return;}const tool=PRACTICES.find(t=>t.id==='why5');const m=document.getElementById('modalContent');const cols=['#c47a5a','#b89860','#7a9ab8','#7a6b8a','#5a6b4f','#8a5a5a'];let fh=tool.fields.map((f,i)=>`<div class="why5-field" style="border-left:4px solid ${cols[i]}"><label class="hint" style="color:${cols[i]};font-weight:600">${f.label}</label><textarea id="tool-${f.key}" class="why5-textarea" placeholder="${f.placeholder}">${i===0?e.problems:''}</textarea></div>`).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3>${fh}<div class="modal-actions"><button class="btn" onclick="saveWhy5ToDiary('${id}')">Сохранить в дневник</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.saveWhy5ToDiary=id=>{const tool=PRACTICES.find(t=>t.id==='why5');const result={date:Date.now()};tool.fields.forEach(f=>{const el=document.getElementById('tool-'+f.key);result[f.key]=el?el.value.trim():'';});if(!S.toolsResults)S.toolsResults={};S.toolsResults.why5=result;const e=S.diary.find(x=>x.id===id);if(e)e.problemAnalysis={tool:'why5',result,summary:`Проблема: ${result.problem||'—'}. Корень: ${result.why5||'—'}.`};save();closeModal();renderDiary();};

window.openSummaryScreen=()=>{const period=diarySummaryPeriod;const now=Date.now();const cut=period==='week'?7*864e5:period==='month'?30*864e5:90*864e5;const entries=S.diary.filter(e=>(now-e.date)<cut);const moods=entries.map(e=>e.mood).filter(Boolean);const avg=moods.length?(moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1):'—';const fw=getFrequentWord();const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Итог за ${period==='week'?'неделю':period==='month'?'месяц':'квартал'}</h3><div class="summary-period-switch" style="margin-top:14px"><button class="${period==='week'?'on':''}" onclick="diarySummaryPeriod='week';openSummaryScreen()">Неделя</button><button class="${period==='month'?'on':''}" onclick="diarySummaryPeriod='month';openSummaryScreen()">Месяц</button><button class="${period==='quarter'?'on':''}" onclick="diarySummaryPeriod='quarter';openSummaryScreen()">Квартал</button></div>${entries.length?`<div class="summary-chart"><h4>Настроение</h4><div class="chart-area">${entries.slice(-14).map(e=>`<div class="bar" style="height:${(e.mood||0)*10}%;background:${getMoodColor(e.mood)}"></div>`).join('')}</div><div style="text-align:center;margin-top:8px;font-size:24px;font-weight:700;color:var(--accent-soft)">${avg}</div></div><div class="summary-word"><h4>Частое слово</h4><div class="word">${fw.word}</div><div class="freq">${fw.count} раз</div></div><div class="summary-section"><h4>Инсайты</h4><ul>${entries.filter(e=>e.insights).map(e=>`<li>${e.insights}</li>`).join('')||'<li>Нет</li>'}</ul></div><div class="summary-section"><h4>Благодарности</h4><ul>${entries.filter(e=>e.gratitude).map(e=>`<li>${e.gratitude}</li>`).join('')||'<li>Нет</li>'}</ul></div>`:'<div class="card empty"><p>Нет записей за период</p></div>'}<button class="btn" onclick="closeModal()" style="margin-top:8px">Закрыть</button>`;document.getElementById('modalOverlay').classList.add('on');};

// ===== ТЕСТЫ =====
function startTest(id){if(!hasAccess('tests_'+id)){showPaywallModal('tests_pro');return;}currentTest=id;currentQuestion=0;testAnswers=[];renderTestQuestion();}
function renderTestQuestion(){let q,total;if(currentTest==='burnout'){q=BURNOUT_QUESTIONS[currentQuestion];total=BURNOUT_QUESTIONS.length;}else if(currentTest==='hormone'){q=HORMONE_QUESTIONS[currentQuestion];total=HORMONE_QUESTIONS.length;}else{q=RESOURCE_QUESTIONS[currentQuestion];total=RESOURCE_QUESTIONS.length;}const pct=(currentQuestion/total)*100;const sel=testAnswers[currentQuestion];const tt={burnout:'Выгорание',hormone:'Гормон',resource:'Ресурс'};document.getElementById('guideTopTitle').textContent=tt[currentTest]||'Тест';document.getElementById('guideBody').innerHTML=`<div class="test-screen"><div class="test-progress"><div class="test-progress-fill" style="width:${pct}%"></div></div><div class="test-qnum">Вопрос ${currentQuestion+1} из ${total}</div><div class="test-qtext">${q.q}</div><div class="test-options">${q.opts.map((o,i)=>`<div class="test-option ${sel===i?'selected':''}" onclick="answerQuestion(${i})">${o.t}</div>`).join('')}</div><div class="test-nav">${currentQuestion>0?'<button class="btn outline" onclick="prevQuestion()">← Назад</button>':'<div style="flex:1"></div>'}<button class="btn" onclick="nextQuestion()" ${sel===undefined?'disabled style="opacity:.5"':''}>${currentQuestion===total-1?'Завершить':'Далее →'}</button></div></div>`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;}
function answerQuestion(i){testAnswers[currentQuestion]=i;renderTestQuestion();}
function nextQuestion(){if(testAnswers[currentQuestion]===undefined)return;const total=currentTest==='burnout'?BURNOUT_QUESTIONS.length:currentTest==='hormone'?HORMONE_QUESTIONS.length:RESOURCE_QUESTIONS.length;if(currentQuestion<total-1){currentQuestion++;renderTestQuestion();}else finishTest();}
function prevQuestion(){if(currentQuestion>0){currentQuestion--;renderTestQuestion();}}
function renderTestHistoryBlock(){const titles={burnout:'Выгорание',hormone:'Гормон',resource:'Ресурс'};return Object.keys(S.testResults||{}).map(k=>{const r=S.testResults[k];let st='';if(k==='burnout'){const l=BURNOUT_LEVELS.find(x=>r.score<=x.max);st=`${r.score}/30 · ${l.label}`;}else if(k==='hormone')st=r.label;else if(k==='resource'){const l=RESOURCE_LEVELS.find(x=>r.score<=x.max);st=`${r.score}/24 · ${l.label}`;}return `<div class="test-history-item"><span>${titles[k]||k} · ${new Date(r.date).toLocaleDateString('ru-RU')}</span><span class="score">${st}</span></div>`;}).join('');}
function finishTest(){if(currentTest==='burnout'){let s=0;testAnswers.forEach((a,i)=>{s+=BURNOUT_QUESTIONS[i].opts[a].s;});const l=BURNOUT_LEVELS.find(x=>s<=x.max);if(!S.testResults)S.testResults={};S.testResults.burnout={score:s,date:Date.now(),level:l.label};save();document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${l.color}22;color:${l.color}">${iconSvg(l.icon,40)}</div><div class="test-result-level" style="color:${l.color}">${l.label}</div><div class="test-result-score">${s} из 30</div><div class="test-result-desc">${l.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${l.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('burnout')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;document.getElementById('guideOverlay').scrollTop=0;}else if(currentTest==='hormone'){const tot={dopamine:0,serotonin:0,oxytocin:0,cortisol:0,adrenaline:0};testAnswers.forEach((a,i)=>{const sc=HORMONE_QUESTIONS[i].opts[a].scores;Object.keys(sc).forEach(k=>{tot[k]+=sc[k];});});const dom=Object.entries(tot).sort((a,b)=>b[1]-a[1])[0][0];const res=HORMONE_RESULTS.find(r=>r.hormone===dom);if(!S.testResults)S.testResults={};S.testResults.hormone={dominant:dom,scores:tot,date:Date.now(),label:res.label};save();document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${res.color}22;color:${res.color}">${iconSvg(res.icon,40)}</div><div class="test-result-level" style="color:${res.color}">${res.label}</div><div class="test-result-desc">${res.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${res.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('hormone')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;document.getElementById('guideOverlay').scrollTop=0;}else{let s=0;testAnswers.forEach((a,i)=>{s+=RESOURCE_QUESTIONS[i].opts[a].s;});const l=RESOURCE_LEVELS.find(x=>s<=x.max);if(!S.testResults)S.testResults={};S.testResults.resource={score:s,date:Date.now(),level:l.label};save();document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${l.color}22;color:${l.color}">${iconSvg(l.icon,40)}</div><div class="test-result-level" style="color:${l.color}">${l.label}</div><div class="test-result-score">${s} из 24</div><div class="test-result-desc">${l.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${l.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('resource')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;document.getElementById('guideOverlay').scrollTop=0;}}
function closeGuide(){document.getElementById('guideOverlay').classList.remove('on');currentQuest=null;currentTest=null;}

// ===== ПРОГРАММЫ =====
// v5.4 п.18: programs доступен на free, проверка внутри
function renderPrograms(){ if(curSub.programs==='quests')renderQuests(); else if(curSub.programs==='modules')renderModules(); else if(curSub.programs==='practices')renderPractices(); }

function questDone(q){const p=S.questProgress[q.id]||{};return q.steps.filter(st=>p[st.num]).length;}

function renderQuests(){
  const c=document.getElementById('progQuests');
  const hero=`<div class="tips-hero"><div class="th-icon">${ROUTE_ICON}</div><div><h3>Квесты</h3><p>Пошаговые маршруты задач</p></div><button class="help-btn dark" onclick="showOnb('quests')">?</button></div>`;
  const cards=QUESTS.map(q=>{
    const lk=!canView(q);
    const dn=questDone(q);
    const pct=Math.round(dn/q.steps.length*100);
    return `<div class="quest-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('program')`:`openQuest('${q.id}')`}"><div class="quest-ic">${ROUTE_ICON}</div><div class="quest-meta"><div class="quest-title">${q.title}</div><div class="quest-desc">${q.description}</div><div class="quest-steps-count">${dn} из ${q.steps.length}</div><div class="quest-progress"><div class="quest-progress-fill" style="width:${pct}%"></div></div></div>${lk?'<span class="quest-badge pro">PRO</span>':''}</div>`;
  }).join('');
  c.innerHTML=hero+cards;
}

function openQuest(id){const q=QUESTS.find(x=>x.id===id);if(!q)return;if(!canView(q)){showPaywallModal('program');return;}currentQuest=id;document.getElementById('guideTopTitle').textContent='Квест';const p=S.questProgress[id]||{};const sh=q.steps.map(st=>{const dn=!!p[st.num];return `<div class="guide-step ${dn?'qstep-done':''}"><div class="qstep-check ${dn?'done':''}" data-qstep="${st.num}">${dn?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style="stroke:#fff"><path d="M20 6L9 17l-5-5"/></svg>':st.num}</div><div class="guide-step-body"><div class="guide-step-title">${st.title}</div><div class="guide-step-text">${st.task}</div></div></div>`;}).join('');const dn=questDone(q);document.getElementById('guideBody').innerHTML=`<div class="guide-hero"><div class="guide-hero-top"><span class="guide-hero-cat">Квест</span><span class="guide-hero-time">${dn} из ${q.steps.length}</span></div><div class="guide-hero-ic">${ROUTE_ICON}</div><h2>${q.title}</h2><p>${q.description}</p></div><div class="guide-section-title">Шаги</div>${sh}`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;document.querySelectorAll('#guideBody .qstep-check').forEach(el=>el.onclick=()=>toggleQuestStep(id,parseInt(el.dataset.qstep)));}

function toggleQuestStep(qid,num){if(!S.questProgress)S.questProgress={};const p=S.questProgress[qid]=S.questProgress[qid]||{};p[num]=!p[num];save();if(currentQuest===qid)openQuest(qid);renderQuests();}

function renderModules(){const c=document.getElementById('progModules');const hero=`<div class="tips-hero"><div class="th-icon">${iconSvg('bookOpen',26)}</div><div><h3>Модули</h3><p>Большие темы программы наставника</p></div><button class="help-btn dark" onclick="showOnb('modules')">?</button></div>`;const cards=MODULES.map(m=>{const lk=!canViewPremium(m);const lbl=m.isLibrary?iconSvg('bookOpen',20):m.n;return `<div class="module-item ${lk?'locked':''}" onclick="${lk?`showPaywallModal('modules')`:`openModule('${m.n}')`}"><div class="module-num">${lbl}</div><div class="module-info"><div class="module-title">${m.t}</div><div class="module-desc">${m.d}</div></div>${lk?'<span class="module-badge pro">Premium</span>':''}</div>`;}).join('');c.innerHTML=hero+cards;}

function openModule(n){const nn=parseInt(n,10);const m=MODULES.find(x=>x.n===nn);if(!m)return;if(!canViewPremium(m)){showPaywallModal('modules');return;}document.getElementById('guideTopTitle').textContent='Модуль';const hl=!!m.link;const ob=hl?`<button class="guide-cta" onclick="window.open('${m.link}','_blank')">${iconSvg('arrowRight',18)} Открыть на платформе</button>`:`<div class="card empty" style="margin-top:8px"><h3>Модуль готовится</h3></div>`;const rb=hl?`<div class="reg-box"><div class="reg-box-title">Как открыть модуль</div><div class="reg-step"><span class="rn">1</span><span>Нажми «Открыть на платформе».</span></div><div class="reg-step"><span class="rn">2</span><span>Если доступ не открылся, напиши в бот <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft)">@romanistkasecret_bot</a> фразу: «Хочу бесплатный доступ к Платформе».</span></div></div>`:'';document.getElementById('guideBody').innerHTML=`<div class="guide-hero"><div class="guide-hero-top"><span class="guide-hero-cat">${m.isLibrary?'Материалы':'Модуль '+m.n}</span><span class="guide-hero-time">Тема</span></div><h2>${m.t}</h2><p>${m.d}</p></div><div class="guide-section-title">О модуле</div><div class="guide-step"><div class="guide-step-body"><div class="guide-step-text" style="margin-bottom:0">${m.text}</div></div></div>${rb}${ob}`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;}

function renderPractices(){const c=document.getElementById('progPractices');const hero=`<div class="tips-hero"><div class="th-icon">${iconSvg('layers',26)}</div><div><h3>Практики</h3><p>Глубокая работа с собой</p></div><button class="help-btn dark" onclick="showOnb('practices')">?</button></div>`;const cards=PRACTICES.filter(p=>p.isMaslow).map(p=>{const lk=!canView(p);const bt=lk?(p.requiredPlan==='pro'?'PRO':'Premium'):'';return `<div class="practice-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('practices_maslow')`:`openMaslowQuest()`}"><div class="practice-card-head"><div class="practice-card-ic">${p.iconSvg}</div><div style="flex:1"><div class="practice-card-title">${p.title}</div><div class="practice-card-desc">${p.desc}</div></div>${lk?`<span class="practice-card-badge ${p.requiredPlan}">${bt}</span>`:''}</div></div>`;}).join('');c.innerHTML=hero+cards;}

function openPractice(id){const p=PRACTICES.find(x=>x.id===id);if(!p)return;if(!canView(p)){showPaywallModal('practices_maslow');return;}if(id==='maslow')openMaslowQuest();}

function openMaslowQuest(){document.getElementById('guideTopTitle').textContent='Путь вверх';const qid='maslow-quest';if(!S.questProgress[qid])S.questProgress[qid]={startedAt:Date.now(),levels:{}};const qp=S.questProgress[qid];const total=MASLOW_LEVELS.length;const comp=MASLOW_LEVELS.filter(lv=>qp.levels[lv.key]&&qp.levels[lv.key].completed).length;const pp=Math.round((comp/total)*100);let html=`<div class="maslow-quest-header"><h2>Путь вверх</h2><p>7 уровней потребностей: от тела к духу. Механика «хочу → жду → даю себе».</p></div><div class="maslow-quest-progress"><div class="maslow-quest-progress-head"><div class="maslow-quest-progress-label">Прогресс</div><div class="maslow-quest-progress-pct">${comp}/${total} · ${pp}%</div></div><div class="maslow-quest-progress-bar"><div class="maslow-quest-progress-fill" style="width:${pp}%"></div></div></div>`;MASLOW_LEVELS.forEach((lv,i)=>{const ld=qp.levels[lv.key]||{};const ic=ld.completed;const first=i===0;const acc=first||isPremium()||ic;const cur=!ic&&acc&&(i===0||qp.levels[MASLOW_LEVELS[i-1].key]?.completed);html+=`<div class="maslow-quest-level ${cur?'current':''} ${ic?'completed':''} ${!acc?'locked-level':''}" onclick="${!acc?`showPaywallModal('practices_maslow')`:`renderMaslowQuestStep(${i})`}"><div class="maslow-quest-level-head"><div class="maslow-quest-level-num" style="background:${lv.color}">${i+1}</div><div class="maslow-quest-level-title">${lv.label}</div>${ic?'<span style="color:var(--accent-soft);font-size:18px">✓</span>':''}${!acc?'<span style="color:var(--ink-light);font-size:18px">🔒</span>':''}</div><div class="maslow-quest-level-desc">${lv.desc}</div></div>`;});if(comp===total)html+=renderMaslowDiagnosis();html+=`<div class="modal-actions" style="margin-top:16px"><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div>`;document.getElementById('guideBody').innerHTML=html;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;}

window.renderMaslowQuestStep=i=>{currentMaslowStep=i;const lv=MASLOW_LEVELS[i];const qid='maslow-quest';const qp=S.questProgress[qid]||{levels:{}};const ld=qp.levels[lv.key]||{};const lw=S.wishes.filter(w=>w.maslowLevel===lv.key);const html=`<div class="guide-hero" style="background:linear-gradient(135deg,${lv.color},${lv.color}dd)"><div class="guide-hero-top"><span class="guide-hero-cat">Уровень ${i+1}/${MASLOW_LEVELS.length}</span><span class="guide-hero-time">${iconSvg(lv.icon,14)} ${lv.label}</span></div><h2>${lv.label}</h2><p>${lv.desc}</p></div><div class="guide-section-title">Шаг 1. Чего я хочу?</div><p class="hint" style="margin:-6px 0 12px">${lv.wantPrompt}</p><div class="card" style="margin-bottom:14px"><textarea id="mq-want" placeholder="Запиши желания..." style="min-height:80px">${ld.want||''}</textarea>${lw.length?`<div class="maslow-wishes"><div class="maslow-reflection-label">Желания уровня (${lw.length})</div>${lw.map(w=>`<div class="maslow-wish-item" onclick="openEditWishModal('${w.id}')"><span>${w.text}</span></div>`).join('')}</div>`:''}</div><div class="guide-section-title">Шаг 2. Чего я жду от других?</div><p class="hint" style="margin:-6px 0 12px">${lv.expectPrompt}</p><div class="card" style="margin-bottom:14px"><textarea id="mq-expect" placeholder="Чего жду от других/мира?" style="min-height:80px">${ld.expect||''}</textarea></div><div class="guide-section-title">Шаг 3. Как я дам это себе сама?</div><p class="hint" style="margin:-6px 0 12px">${lv.givePrompt}</p><div class="card" style="margin-bottom:14px"><textarea id="mq-give" placeholder="Как дам это себе сама?" style="min-height:80px">${ld.give||''}</textarea></div><div class="guide-section-title">Самооценка</div><p class="hint" style="margin:-6px 0 12px">${lv.scaleQuestion}</p><div class="card" style="margin-bottom:14px"><div class="maslow-quest-scale">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="${getMoodClass(n)} ${ld.scale===n?'on':''}" data-scale="${n}" onclick="selectMaslowScale(${n})">${n}</button>`).join('')}</div></div><div class="modal-actions"><button class="btn ghost" onclick="openMaslowQuest()">← К пирамиде</button><button class="btn" onclick="saveMaslowQuestStep(${i})">${i<MASLOW_LEVELS.length-1?'Сохранить и дальше ↑':'Завершить'}</button></div>`;document.getElementById('guideBody').innerHTML=html;document.getElementById('guideOverlay').scrollTop=0;};

window.selectMaslowScale=n=>{document.querySelectorAll('.maslow-quest-scale button').forEach(b=>b.classList.remove('on'));document.querySelector(`.maslow-quest-scale button[data-scale="${n}"]`).classList.add('on');};
window.saveMaslowQuestStep=i=>{const lv=MASLOW_LEVELS[i];const qid='maslow-quest';if(!S.questProgress[qid])S.questProgress[qid]={startedAt:Date.now(),levels:{}};const qp=S.questProgress[qid];const want=document.getElementById('mq-want').value.trim();const expect=document.getElementById('mq-expect').value.trim();const give=document.getElementById('mq-give').value.trim();const sb=document.querySelector('.maslow-quest-scale button.on');const scale=sb?parseInt(sb.dataset.scale):null;if(!want||!expect||!give){if(!confirm('Не все шаги заполнены. Сохранить?'))return;}qp.levels[lv.key]={completed:true,completedAt:Date.now(),want,expect,give,scale};S.diary.push({id:'d'+Date.now(),date:Date.now(),insights:`Уровень «${lv.label}»:\nХочу: ${want}\nЖду: ${expect}\nДам себе: ${give}`,problems:'',gratitude:'',rewards:'',mood:scale,problemAnalysis:null,createdAt:Date.now(),sourceTool:'maslow-quest'});save();if(i<MASLOW_LEVELS.length-1)renderMaslowQuestStep(i+1);else openMaslowQuest();};

function renderMaslowDiagnosis(){const qid='maslow-quest';const qp=S.questProgress[qid]||{levels:{}};const empty=MASLOW_LEVELS.filter(lv=>!qp.levels[lv.key]);const stuck=MASLOW_LEVELS.filter(lv=>{const d=qp.levels[lv.key];return d&&d.scale&&d.scale<=4;});const strong=MASLOW_LEVELS.filter(lv=>{const d=qp.levels[lv.key];return d&&d.scale&&d.scale>=7;});let html=`<div class="maslow-quest-diagnosis"><h4>Диагноз</h4>`;MASLOW_LEVELS.forEach(lv=>{const d=qp.levels[lv.key];const sc=d?d.scale:0;html+=`<div class="maslow-quest-diagnosis-row"><div class="maslow-quest-diagnosis-dot" style="background:${lv.color}"></div><div class="maslow-quest-diagnosis-label">${lv.label}</div><div class="maslow-quest-diagnosis-bar"><div class="maslow-quest-diagnosis-fill" style="width:${sc*10}%;background:${getMoodColor(sc)}"></div></div><div class="maslow-quest-diagnosis-pct">${sc?sc+'/10':'—'}</div></div>`;});if(strong.length)html+=`<p style="margin-top:12px;font-size:var(--font-body-sm);color:var(--accent-soft)"><strong>Сила:</strong> ${strong.map(l=>l.label).join(', ')}</p>`;if(stuck.length)html+=`<p style="font-size:var(--font-body-sm);color:#c47a5a"><strong>Зона роста:</strong> ${stuck.map(l=>l.label).join(', ')}</p>`;const rec=stuck[0]||empty[0];if(rec)html+=`<p style="margin-top:12px;font-size:var(--font-body-sm)"><strong>Рекомендация:</strong> начни с «${rec.label}».</p><button class="btn" onclick="createGoalFromMaslow('${rec.key}')" style="margin-top:10px">Создать цель</button>`;html+=`</div>`;return html;}

window.createGoalFromMaslow=k=>{const lv=MASLOW_LEVELS.find(l=>l.key===k);if(!lv)return;const qid='maslow-quest';const ld=S.questProgress[qid]?.levels[k];const give=ld?.give||`Проработать «${lv.label}»`;S.goals.push({id:'g'+Date.now(),text:give,sect:'grow',deadline:'',criterion:'',progress:0,priority:'high',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null});save();alert('Цель добавлена');closeGuide();go('plan');document.querySelector('[data-s=tree]').click();};

// ===== ЗАДАЧИ (единые) =====
window.openEditTaskModal=id=>{const t=S.tasks.find(x=>x.id===id);if(!t)return;const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Редактировать задачу</h3><div class="modal-field"><label class="hint">Текст</label><input id="editTaskText" value="${t.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Дата</label><input id="editTaskDate" type="date" value="${t.date||''}" style="margin-top:6px"></div><div class="modal-field"><label class="hint">Цель</label><select id="editTaskGoal" style="margin-top:6px"><option value="">— не привязана —</option>${S.goals.map(g=>`<option value="${g.id}" ${t.goalId===g.id?'selected':''}>${g.text}</option>`).join('')}</select></div><div class="modal-actions"><button class="btn" onclick="saveTask('${t.id}')">Сохранить</button><button class="btn danger" onclick="deleteTask('${t.id}')">Удалить</button></div>`;document.getElementById('modalOverlay').classList.add('on');};

window.saveTask=id=>{const t=S.tasks.find(x=>x.id===id);if(!t)return;const txt=document.getElementById('editTaskText').value.trim();if(!txt){alert('Введи текст');return;}t.text=txt;t.date=document.getElementById('editTaskDate').value||null;t.goalId=document.getElementById('editTaskGoal').value||null;save();closeModal();show();};
window.deleteTask=id=>{if(!confirm('Удалить?'))return;S.tasks=S.tasks.filter(t=>t.id!==id);save();closeModal();show();};

// v5.4 п.15, п.16, п.17, п.20, п.21: 12 правил + апсейл + квесты
function getRecommendations(){
  const recs=[];
  const today=getTodayKey();
  const seen=S.mentorSeen||{};
  
  // 1. Критическое выгорание
  const br=S.testResults&&S.testResults.burnout;
  if(br){
    const l=BURNOUT_LEVELS.find(x=>br.score<=x.max);
    if(l.label.includes('Критическ')){
      recs.push({id:'burnout_crit',priority:1,icon:'alertTriangle',text:'Критическое выгорание. Сначала — сон и еда, всё остальное подождёт.',action:"go('reflection');curSub.reflection='tests';show();"});
    } else if(l.label.includes('начинается')||l.label.includes('Выгорание')){
      recs.push({id:'burnout_start',priority:2,icon:'alertTriangle',text:'Выгорание начинается. Верни режим сна и добавь 10 минут движения.',action:"go('reflection');curSub.reflection='tests';show();"});
    }
  }
  
  // 2. Просроченные цели
  const overdue=S.goals.filter(g=>g.deadline&&g.deadline<today&&g.progress<100);
  if(overdue.length){
    const g=overdue[0];
    const days=Math.floor((Date.now()-parseDate(g.deadline).getTime())/864e5);
    recs.push({id:'overdue',priority:3,icon:'calendar',text:`Цель "${g.text}" просрочена на ${days} ${plural(days,['день','дня','дней'])}. Сдвинуть дедлайн или закрыть?`,action:`go('plan');curSub.plan='tree';show();openEditGoalModal('${g.id}');`});
  }
  
  // 3. Прерванная серия
  const frozen=S.habits.filter(h=>h.frozen);
  if(frozen.length){
    const h=frozen[0];
    recs.push({id:'frozen',priority:4,icon:'flame',text:`Серия по "${h.text}" прервалась. Одна точка сегодня вернёт ритм.`,action:`go('focus');curSub.focus='tracker';show();`});
  }
  
  // 4. Сфера ≤ −1
  const lowSectors=SECTORS.filter(s=>S.sectors[s.id].score<=-1);
  if(lowSectors.length){
    const s=lowSectors[0];
    recs.push({id:'low_sector',priority:5,icon:'leaf',text:`${s.n} просела на ${S.sectors[s.id].score}. Добавь одно приятное действие.`,action:`go('state');curSub.state='wheel';show();openSectorModal('${s.id}');`});
  }
  
  // 5. Желание >30 дней
  const oldWishes=S.wishes.filter(w=>w.status==='active'&&(Date.now()-(w.createdAt||0))>30*864e5);
  if(oldWishes.length){
    const w=oldWishes[0];
    recs.push({id:'old_wish',priority:6,icon:'star',text:`"${w.text}" создано больше месяца назад. В цель или отпустить?`,action:`go('state');curSub.state='wmap';show();openEditWishModal('${w.id}');`});
  }
  
  // 6. Пустые сферы в карте желаний
  const bySect={};SECTORS.forEach(s=>bySect[s.id]=S.wishes.filter(w=>w.sect===s.id));
  const emptySectors=SECTORS.filter(s=>bySect[s.id].length===0);
  if(emptySectors.length){
    recs.push({id:'empty_wish',priority:7,icon:'star',text:`В ${emptySectors.length} ${plural(emptySectors.length,['сфере','сферах','сферах'])} нет ни одного желания — слепые зоны.`,action:`go('state');curSub.state='wmap';show();`});
  }
  
  // 7. Цель без прогресса >30 дней
  const stuckGoals=S.goals.filter(g=>g.progress===0&&(Date.now()-(g.createdAt||0))>30*864e5);
  if(stuckGoals.length){
    const g=stuckGoals[0];
    const months=Math.floor((Date.now()-(g.createdAt||0))/(30*864e5));
    recs.push({id:'stuck_goal',priority:8,icon:'target',text:`"${g.text}" стоит на месте ${months} ${plural(months,['месяц','месяца','месяцев'])}. Двинуть или закрыть?`,action:`go('plan');curSub.plan='tree';show();openEditGoalModal('${g.id}');`});
  }
  
  // 8. Проблема без анализа
  const unan=S.diary.filter(e=>e.problems&&!e.problemAnalysis);
  if(unan.length){
    recs.push({id:'unan',priority:9,icon:'search',text:`${unan.length} ${plural(unan.length,['неразобранная проблема','неразобранные проблемы','неразобранных проблем'])} в дневнике.`,action:`go('reflection');curSub.reflection='diary';show();`});
  }
  
  // 9. Нет записей >3 дней
  const lastDiary=S.diary.length?Math.max(...S.diary.map(e=>e.date)):0;
  const daysSinceDiary=Math.floor((Date.now()-lastDiary)/864e5);
  if(daysSinceDiary>3){
    recs.push({id:'no_diary',priority:10,icon:'edit',text:`Ты ${daysSinceDiary} ${plural(daysSinceDiary,['день','дня','дней'])} не вёл дневник. Запиши один инсайт.`,action:`go('reflection');curSub.reflection='diary';show();`});
  }
  
  // 10. Не пройден ни один тест
  if(!S.testResults||!Object.keys(S.testResults).length){
    recs.push({id:'no_test',priority:11,icon:'checkSquare',text:'Пройди тест на выгорание — займёт 3 минуты.',action:`go('reflection');curSub.reflection='tests';show();`});
  }
  
  // 11. Квест начат и не доделан
  const activeQuests=Object.keys(S.questProgress||{}).filter(qid=>{
    const q=QUESTS.find(x=>x.id===qid);
    if(!q)return false;
    const p=S.questProgress[qid]||{};
    const dn=q.steps.filter(st=>p[st.num]).length;
    return dn>0&&dn<q.steps.length;
  });
  if(activeQuests.length){
    const qid=activeQuests[0];
    const q=QUESTS.find(x=>x.id===qid);
    const p=S.questProgress[qid]||{};
    const dn=q.steps.filter(st=>p[st.num]).length;
    recs.push({id:'quest_active',priority:2,icon:'route',text:`Квест "${q.title}" — ${dn} из ${q.steps.length} шагов. Продолжи.`,action:`go('programs');curSub.programs='quests';show();openQuest('${qid}');`});
  }
  
  // 12. Квест не начат
  if(!Object.keys(S.questProgress||{}).length){
    const freeQuest=QUESTS.find(q=>q.isFree);
    if(freeQuest){
      recs.push({id:'quest_new',priority:12,icon:'route',text:`Начни вводный квест "${freeQuest.title}".`,action:`go('programs');curSub.programs='quests';show();openQuest('${freeQuest.id}');`});
    }
  }
  
  // v5.4 п.16: апсейл-рекомендации
  if(!isPro()){
    recs.push({id:'upsell_pro',priority:99,icon:'lock',text:'Разбери проблему через «5 Почему» — найди корень',action:`showPaywallModal('analysis_why5');`,badge:{text:'PRO',cls:'pro'}});
    recs.push({id:'upsell_pro2',priority:100,icon:'lock',text:`Примени HARD-метод к цели`,action:`showPaywallModal('tools_pro');`,badge:{text:'PRO',cls:'pro'}});
  }
  if(!isPremium()){
    recs.push({id:'upsell_prem',priority:101,icon:'lock',text:'Пройди модуль «Ресурс Здоровья» — он про твой случай',action:`showPaywallModal('modules');`,badge:{text:'Premium',cls:'premium'}});
  }
  
  // Сортировка по приоритету
  recs.sort((a,b)=>a.priority-b.priority);
  
  // Убрать уже показанные
  return recs.filter(r=>!seen[r.id]);
}

window.showRecommendationsModal=()=>{
  const recs=getRecommendations();
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Рекомендации</h3>
  <ul class="rec-list" style="margin-top:14px">
    ${recs.map(r=>`<li onclick="closeModal();${r.action}">${iconSvg(r.icon,14)} <span>${r.text}</span>${r.badge?`<span class="rec-badge ${r.badge.cls}">${r.badge.text}</span>`:''}</li>`).join('')||'<li style="border:0">Пока всё ровно 💪</li>'}
  </ul>`;
  document.getElementById('modalOverlay').classList.add('on');
  // Пометить как увиденные
  recs.forEach(r=>{if(!S.mentorSeen)S.mentorSeen={};S.mentorSeen[r.id]=true;});
  save();
};

// ===== БАЗА =====
function renderBase(){ if(curSub.base==='guides')renderGuides(); else if(curSub.base==='tips')renderTips(); else if(curSub.base==='products')renderProducts(); }

function renderGuides(){const c=document.getElementById('baseGuides');const hero=`<div class="tips-hero"><div class="th-icon">${iconSvg('bookOpen',26)}</div><div><h3>Гайды</h3><p>Инструкции для осознанного роста</p></div><button class="help-btn dark" onclick="showOnb('guides')">?</button></div>`;let fh=`<button class="tip-filter ${guideFilter==='all'?'on':''}" style="${guideFilter==='all'?'background:var(--accent)':''}" data-gf="all">Все</button>`+SECTORS.map(s=>`<button class="tip-filter ${guideFilter===s.id?'on':''}" style="${guideFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}" data-gf="${s.id}">${s.n}</button>`).join('');const vis=guideFilter==='all'?GUIDES:GUIDES.filter(g=>g.sector===guideFilter);const cards=vis.map(g=>{const s=SECTORS.find(x=>x.id===g.sector);const col=SECTOR_COLORS[g.sector]||'#8a9a7b';const lk=!canView(g);return `<div class="guide-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('base')`:`openGuide('${g.id}')`}"><div class="guide-card-ic" style="background:${col}18;color:${col}">${icon(s.ic)}</div><div class="guide-card-meta"><div class="guide-card-cat" style="color:${col}">${g.cat}</div><div class="guide-card-title">${g.title}</div><div class="guide-card-desc">${g.description}</div></div><div class="guide-card-right"><span class="guide-card-time">${g.duration}</span>${lk?'<span class="guide-lock-badge">PRO</span>':'<span class="guide-card-arrow">›</span>'}</div></div>`;}).join('');c.innerHTML=hero+`<div class="tips-filters">${fh}</div>`+cards;c.querySelectorAll('.tip-filter').forEach(b=>b.onclick=()=>{guideFilter=b.dataset.gf;renderGuides();});}

function openGuide(id){const g=GUIDES.find(x=>x.id===id);if(!g)return;if(!canView(g)){showPaywallModal('base');return;}const s=SECTORS.find(x=>x.id===g.sector);document.getElementById('guideTopTitle').textContent='Гайд';const sh=g.steps.map(st=>`<div class="guide-step"><div class="guide-step-num">${st.num}</div><div class="guide-step-body"><div class="guide-step-title">${st.title}</div><div class="guide-step-text">${st.text}</div><div class="guide-example"><div class="guide-example-label">Пример</div><div class="guide-example-text">${st.example}</div></div></div></div>`).join('');const ch=g.checklist?`<div class="guide-check"><div class="guide-check-title">${iconSvg('checkSquare',18)}Проверьте себя</div>${g.checklist.map((c,i)=>{const k=`${g.id}_${i}`;const dn=S.guideProgress[k]||false;return `<div class="guide-check-item" onclick="toggleGuideCheck('${k}','${g.id}')"><span class="ck ${dn?'done':''}" style="background:${dn?'var(--accent)':'var(--line)'};border-color:${dn?'var(--accent)':'var(--line)'}">${dn?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>':''}</span><span style="${dn?'text-decoration:line-through;color:var(--ink-soft)':''}">${c}</span></div>`;}).join('')}</div>`:'';const ct=g.cta?`<button class="guide-cta" onclick="${g.cta.action}">${iconSvg('arrowRight',18)}${g.cta.text}</button>`:'';document.getElementById('guideBody').innerHTML=`<div class="guide-hero"><div class="guide-hero-top"><span class="guide-hero-cat">${g.cat}</span><span class="guide-hero-time">${g.duration}</span></div><div class="guide-hero-ic">${icon(s.ic)}</div><h2>${g.title}</h2><p>${g.intro}</p></div><div class="guide-section-title">Пошаговый план</div>${sh}${ch}${ct}`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;}

function toggleGuideCheck(k,gid){if(!S.guideProgress)S.guideProgress={};S.guideProgress[k]=!S.guideProgress[k];save();openGuide(gid);}

function renderTips(){const c=document.getElementById('baseTips');const vis=tipFilter==='all'?TIPS:TIPS.filter(t=>t.sector===tipFilter);const fc=vis.filter(t=>canView(t)).length;let fh=`<button class="tip-filter ${tipFilter==='all'?'on':''}" style="${tipFilter==='all'?'background:var(--accent)':''}" data-tf="all">Все</button>`+SECTORS.map(s=>`<button class="tip-filter ${tipFilter===s.id?'on':''}" style="${tipFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}" data-tf="${s.id}">${s.n}</button>`).join('');let ch=vis.map(t=>{const s=SECTORS.find(x=>x.id===t.sector);const col=SECTOR_COLORS[t.sector]||'#8a9a7b';const io=tipOpen===t.id;const lk=!canView(t);const cs=`background:${col}22;color:${col}`;let bh;if(lk)bh=`<div class="tip-lock"><span>Совет в уровне PRO</span><button onclick="showPaywallModal('base')">Открыть</button></div>`;else bh=`<div class="tip-text">${t.text}</div><button class="tip-add" onclick="addTipToHabit('${t.id}')">${iconSvg('arrowRight',14)} В привычки</button>`;return `<div class="tip-card ${io?'open':''} ${lk?'locked':''}" data-tip="${t.id}"><div class="tip-head" onclick="toggleTip('${t.id}')"><div class="tip-ic">${BULB_ICON}</div><div class="tip-meta"><span class="tip-cat" style="${cs}">${t.cat}</span><div class="tip-title">${t.title}</div></div><div class="tip-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 9l6 6 6-6"/></svg></div></div><div class="tip-body">${bh}<div class="tip-sphere"><span class="dot" style="background:${col}"></span>${s?s.n:''}</div></div></div>`;}).join('');c.innerHTML=`<div class="tips-hero"><div class="th-icon">${BULB_ICON}</div><div><h3>Советы для роста</h3><p>${fc} ${plural(fc,['совет','совета','советов'])} для вас</p></div><button class="help-btn dark" onclick="showOnb('tips')">?</button></div><div class="tips-filters">${fh}</div>${ch}`;c.querySelectorAll('.tip-filter').forEach(b=>b.onclick=()=>{tipFilter=b.dataset.tf;tipOpen=null;renderTips();});}

function toggleTip(id){tipOpen=tipOpen===id?null:id;renderTips();}
function addTipToHabit(id){const t=TIPS.find(x=>x.id===id);if(!t)return;if(S.habits.some(h=>h.text===t.habit)){alert('Уже есть');return;}S.habits.push({id:'h'+Date.now(),text:t.habit,sect:t.sector,streak:0,lastDone:'',completedDates:[],bestStreak:0});save();alert('Добавлено в привычки ✓');}

function renderProducts(){const c=document.getElementById('baseProducts');const hero=`<div class="tips-hero"><div class="th-icon">${iconSvg('gift',26)}</div><div><h3>Продукты</h3><p>Программы и материалы от наставника</p></div></div>`;const tl={checklist:'Чек-лист',guide:'Гайд',intensive:'Интенсив',channel:'ТГ-канал',course:'Курс',session:'Сессия'};const types=['all','checklist','guide','intensive','channel'];let fh=`<button class="product-filter ${productFilter==='all'?'on':''}" data-pf="all">Все</button>`+types.slice(1).map(t=>`<button class="product-filter ${productFilter===t?'on':''}" data-pf="${t}">${tl[t]}</button>`).join('');const vis=productFilter==='all'?PRODUCTS:PRODUCTS.filter(p=>p.type===productFilter);const cards=vis.map(p=>{const bh=p.badge?`<span class="product-badge ${p.badge==='NEW'?'new':'hit'}">${p.badge}</span>`:'';return `<div class="product-card"><div class="product-ic">${iconSvg(p.icon,24)}</div><div class="product-meta"><div class="product-type">${p.typeLabel}</div><div class="product-title">${p.title}</div><div class="product-desc">${p.desc}</div><div class="product-footer">${bh}<button class="product-btn" onclick="window.open('${p.link}','_blank')">Открыть ${iconSvg('arrowRight',12)}</button></div></div></div>`;}).join('');c.innerHTML=hero+`<div class="product-filters">${fh}</div>`+cards;c.querySelectorAll('.product-filter').forEach(b=>b.onclick=()=>{productFilter=b.dataset.pf;renderProducts();});}

function closeModal(){document.getElementById('modalOverlay').classList.remove('on');}

// ===== ЦИТАТЫ =====
function checkDailyQuote(){const today=getTodayKey();if(S.lastQuoteDate!==today){showQuoteModal();S.lastQuoteDate=today;S.lastQuoteIndex=(S.lastQuoteIndex+1)%QUOTES.length;save();}}
function showQuoteModal(){const q=QUOTES[S.lastQuoteIndex%QUOTES.length];const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><div class="quote-modal"><div class="quote-icon">❝</div><div class="quote-text">${q.text}</div>${q.author?`<div class="quote-author">— ${q.author}</div>`:''}<div class="quote-actions"><button class="btn ghost" onclick="nextQuote()">Другая</button><button class="btn" onclick="closeModal()">Понятно</button></div></div>`;document.getElementById('modalOverlay').classList.add('on');}
window.nextQuote=()=>{S.lastQuoteIndex=(S.lastQuoteIndex+1)%QUOTES.length;save();showQuoteModal();};

// v5.4 п.4, п.5: профиль с предупреждением и вводной фразой
function renderMe(){document.getElementById('inName').value=S.name||'';document.getElementById('profileAvatar').textContent=(S.name||'Я').trim().charAt(0).toUpperCase()||'М';document.getElementById('profileEmail').textContent=userEmail||'—';updatePlanInfo();renderProfileTariffInfo();}

function updatePlanInfo(){
  const pn={free:'Free',pro:'PRO',premium:'Premium'};
  const nm=pn[userPlan]||'Free';
  const intros={
    free:'На уровне Free доступен базовый функционал для старта — колесо баланса, карта желаний, трекер привычек, цели и инструменты SMART/1-3-5, диагностика и дневник.',
    pro:'На уровне PRO — расширенный функционал для осознанной работы: все инструменты постановки целей (HARD, Эйзенхауэр, Декомпозиция), тесты на гормон и ресурс, анализ через Декарта и 5 Почему, полная база знаний.',
    premium:'На уровне Premium — полное сопровождение с программой наставника: все 15 модулей, практика «Путь вверх» по Маслоу, все квесты и материалы платформы.'
  };
  
  const pe=S.planExpiresAt;
  const daysLeft=pe?Math.ceil((new Date(pe).getTime()-Date.now())/864e5):null;
  const isExpiring=daysLeft!==null&&daysLeft<=7&&daysLeft>0;
  const isExpired=daysLeft!==null&&daysLeft<=0;
  
  document.getElementById('planInfo').innerHTML=`
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap">
      <span class="profile-plan-badge ${userPlan}">${nm}${isAdmin()?' · Админ':''}</span>
      ${userPlan==='free'&&!isAdmin()?`<button class="btn sm pro" onclick="showUpgradeModal()" style="width:auto">Изменить уровень</button>`:''}
      ${userPlan==='pro'&&!isAdmin()?`<button class="btn sm pro" onclick="showUpgradeModal()" style="width:auto">Перейти на Premium</button>`:''}
      ${!isAdmin()?`<button class="btn sm ghost" onclick="showTariffComparison()" style="width:auto">Сравнить уровни</button>`:''}
    </div>
    <div class="profile-plan-tagline">${intros[userPlan]||intros.free}</div>
    ${pe?`<div style="font-size:var(--font-caption-sm);color:var(--ink-soft);margin-top:4px">Срок: ${fmtDate(pe)}</div>`:''}
    ${isExpiring?`<div class="profile-warning"><strong>${iconSvg('alertTriangle',14)} Уровень истекает через ${daysLeft} ${plural(daysLeft,['день','дня','дней'])}.</strong> Если не продлить, аккаунт автоматически перейдёт на Free.</div>`:''}
    ${isExpired?`<div class="profile-warning" style="background:#fbeee9;border-color:#c47a5a"><strong>${iconSvg('alertTriangle',14)} Уровень истёк.</strong> Аккаунт переведён на Free.</div>`:''}
  `;
}

function renderProfileTariffInfo(){
  const c=document.getElementById('profileTariffInfo');if(!c)return;
  const ca=S._createdAt,ls=S._lastSignInAt,pe=S.planExpiresAt,ph=S.planHistory||[];
  const isExp=s=>{if(!s)return false;const t=new Date(s).getTime();return !isNaN(t)&&t<Date.now();};
  let html='<div class="profile-info-card">';
  if(ca)html+=`<div class="profile-info-row"><span class="profile-info-label">Дата регистрации</span><span class="profile-info-value">${fmtDate(ca)}</span></div>`;
  if(ls)html+=`<div class="profile-info-row"><span class="profile-info-label">Последний вход</span><span class="profile-info-value">${fmtDate(ls)}</span></div>`;
  if(pe){const ex=isExp(pe);html+=`<div class="profile-info-row"><span class="profile-info-label">Срок уровня</span><span class="profile-info-value" style="color:${ex?'#c47a5a':'#6b7f6b'}">${ex?'Истёк':'Действует до'}: ${fmtDate(pe)}</span></div>`;}
  else html+=`<div class="profile-info-row"><span class="profile-info-label">Срок уровня</span><span class="profile-info-value" style="color:#6b7f6b">Бессрочно</span></div>`;
  html+='</div>';
  if(ph.length){
    html+='<div class="profile-section-title">История уровней</div><div style="max-height:220px;overflow-y:auto">';
    ph.slice().reverse().slice(0,5).forEach(h=>{
      const ex=h.expiresAt?isExp(h.expiresAt):false;
      html+=`<div class="profile-history-item"><div class="profile-history-date">${fmtDate(h.date)}</div><div class="profile-history-change"><span class="profile-plan-badge ${h.from}">${(h.from||'—').toUpperCase()}</span><span class="arrow">→</span><span class="profile-plan-badge ${h.to}">${(h.to||'—').toUpperCase()}</span></div><div class="profile-history-exp ${ex?'expired':''}">${h.expiresAt?(ex?'Истёк: ':'До: ')+fmtDate(h.expiresAt):'Бессрочно'}</div>${h.note?`<div class="profile-history-note">«${h.note}»</div>`:''}<div class="profile-history-exp" style="color:var(--ink-light)">Изменил: ${h.changedBy||'admin'}</div></div>`;
    });
    html+='</div>';
  }
  c.innerHTML=html;
}

document.getElementById('saveMe').onclick=()=>{S.name=document.getElementById('inName').value.trim()||'Моя карта';save();renderMe();alert('Сохранено');};

// ===== ПАРОЛЬ И УДАЛЕНИЕ =====
function openPasswordModal(){const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Сменить пароль</h3><label class="hint">Текущий</label><input id="oldPass" type="password" style="margin:6px 0 10px"><label class="hint">Новый</label><input id="newPass" type="password" style="margin:6px 0 10px"><div id="passStatus" class="hint" style="margin-bottom:10px"></div><button class="btn" onclick="doChangePassword()">Сменить</button>`;document.getElementById('modalOverlay').classList.add('on');}
async function doChangePassword(){const o=document.getElementById('oldPass').value,n=document.getElementById('newPass').value,s=document.getElementById('passStatus');if(!o||!n){s.textContent='Заполни оба поля';return;}if(n.length<6){s.textContent='Минимум 6 символов';return;}s.textContent='Меняем…';try{const u=window.firebaseAuth.currentUser;const c=window.firebaseEmailCred.credential(userEmail,o);await window.firebaseReauthenticate(u,c);await window.firebaseUpdatePassword(u,n);s.textContent='Изменён ✓';setTimeout(closeModal,1200);}catch(e){s.textContent='Ошибка: '+(e.code==='auth/wrong-password'?'Неверный текущий пароль':e.code==='auth/invalid-credential'?'Неверный пароль':e.message);}}
function openDeleteModal(){const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Удалить аккаунт</h3><p class="hint" style="margin-bottom:14px">Необратимо. Данные в облаке будут удалены.</p><input id="delPass" type="password" placeholder="Пароль" style="margin-bottom:10px"><div id="delStatus" class="hint" style="margin-bottom:10px"></div><button class="btn" style="background:#c47a5a" onclick="doDeleteAccount()">Удалить навсегда</button>`;document.getElementById('modalOverlay').classList.add('on');}
async function doDeleteAccount(){const p=document.getElementById('delPass').value,s=document.getElementById('delStatus');if(!p){s.textContent='Введи пароль';return;}s.textContent='Удаляем…';try{const u=window.firebaseAuth.currentUser;const c=window.firebaseEmailCred.credential(userEmail,p);await window.firebaseReauthenticate(u,c);await window.firebaseDeleteDoc(window.firebaseDoc(window.firebaseDb,'users',userId));await u.delete();s.textContent='Удалён';setTimeout(()=>{closeModal();location.reload();},1500);}catch(e){s.textContent='Ошибка: '+(e.code==='auth/wrong-password'?'Неверный пароль':e.code==='auth/requires-recent-login'?'Выйди и войди заново':e.message);}}
async function doLogout(){if(!confirm('Выйти? Данные останутся в облаке.'))return;await window.firebaseSignOut(window.firebaseAuth);}

// ===== АВТОРИЗАЦИЯ =====
function setAuthStatus(t,ty){const e=document.getElementById('authStatus');e.textContent=t;e.className='auth-status'+(ty?' '+ty:'');}
document.getElementById('authSignInBtn').onclick=async()=>{const em=document.getElementById('authEmail').value.trim(),pw=document.getElementById('authPassword').value;if(!em||!pw){setAuthStatus('Введи email и пароль','error');return;}setAuthStatus('Вход…','');try{await window.firebaseSignInEmail(window.firebaseAuth,em,pw);setAuthStatus('Вход выполнен','success');}catch(e){setAuthStatus('Ошибка: '+(e.code==='auth/user-not-found'?'Пользователь не найден':e.code==='auth/wrong-password'?'Неверный пароль':e.code==='auth/invalid-credential'?'Неверный email или пароль':e.message),'error');}};
document.getElementById('authSignUpBtn').onclick=async()=>{const em=document.getElementById('authEmail').value.trim(),pw=document.getElementById('authPassword').value;if(!em||!pw){setAuthStatus('Введи email и пароль','error');return;}if(pw.length<6){setAuthStatus('Минимум 6 символов','error');return;}setAuthStatus('Регистрация…','');try{await window.firebaseCreateUser(window.firebaseAuth,em,pw);setAuthStatus('Аккаунт создан','success');}catch(e){setAuthStatus('Ошибка: '+(e.code==='auth/email-already-in-use'?'Email уже зарегистрирован':e.message),'error');}};

// ===== ОНБОРДИНГ =====
function showOnb(key){currentOnbKey=key||'wheel';onbStep=0;renderOnbStep();document.getElementById('onbOverlay').classList.add('on');}
function renderOnbStep(){const steps=ONBOARDS[currentOnbKey]||ONBOARDS.wheel;const s=steps[onbStep];document.getElementById('onbTag').textContent=s.tag;document.getElementById('onbTitle').textContent=s.title;document.getElementById('onbText').textContent=s.text;document.getElementById('onbDots').innerHTML=steps.map((_,i)=>`<span class="${i===onbStep?'on':''}"></span>`).join('');document.getElementById('onbNext').textContent=onbStep===steps.length-1?'Понятно →':'Далее →';}
document.getElementById('onbNext').onclick=()=>{const steps=ONBOARDS[currentOnbKey]||ONBOARDS.wheel;if(onbStep<steps.length-1){onbStep++;renderOnbStep();}else{if(typeof S.onbDone!=='object'||S.onbDone===null)S.onbDone={};S.onbDone[currentOnbKey]=true;save();closeOnb();}};
function closeOnb(){document.getElementById('onbOverlay').classList.remove('on');}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>go(t.dataset.t));

// ===== FIREBASE =====
function startFirebaseListener(){if(!window.firebaseOnAuth)return;window.firebaseOnAuth(window.firebaseAuth,user=>{if(user){userId=user.uid;userEmail=user.email||null;window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb,'users',userId)).then(snap=>{if(snap.exists()){const cd=snap.data().data;if(cd&&cd.sectors){S=cd;localStorage.setItem(KEY,JSON.stringify(S));}const ud=snap.data();userPlan=ud.plan||'free';if(user.metadata){const p={email:user.email};if(!ud.createdAt&&user.metadata.creationTime)p.createdAt=user.metadata.creationTime;if(user.metadata.lastSignInTime)p.lastSignInAt=user.metadata.lastSignInTime;window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),p,{merge:true}).catch(()=>{});}if(ud.planExpiresAt)S.planExpiresAt=ud.planExpiresAt;if(ud.planHistory)S.planHistory=ud.planHistory;S._createdAt=ud.createdAt||(user.metadata&&user.metadata.creationTime)||null;S._lastSignInAt=(user.metadata&&user.metadata.lastSignInTime)||ud.lastSignInAt||null;}else{userPlan='free';if(user.metadata){window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),{email:user.email,plan:'free',createdAt:user.metadata.creationTime,lastSignInAt:user.metadata.lastSignInTime,updatedAt:Date.now(),data:fresh()}).catch(()=>{});S._createdAt=user.metadata.creationTime;S._lastSignInAt=user.metadata.lastSignInTime;}}if(typeof S.onbDone==='boolean')S.onbDone=S.onbDone?{wheel:true}:{};showApp();checkPlanExpiry();if(!S.onbDone||!S.onbDone.wheel)setTimeout(()=>showOnb('wheel'),400);}).catch(()=>{userPlan='free';showApp();checkPlanExpiry();if(!S.onbDone||!S.onbDone.wheel)setTimeout(()=>showOnb('wheel'),400);});}else{userId=null;userEmail=null;userPlan='free';hideApp();setAuthStatus('','');}});}
if(window.firebaseReady)startFirebaseListener();else window.onFirebaseReady=startFirebaseListener;
if('serviceWorker'in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').then(r=>console.log('SW:',r.scope)).catch(e=>console.log('SW fail:',e));});}
rollDay();
