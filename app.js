// app.js v5.7.1 (с исправлением бага Уровни)
var KEY = 'space_v55';
var activeFilter = 'all';
var onbStep = 0, currentOnbKey = 'wheel';
var userId = null, userEmail = null, userPlan = 'free';
var saveDebounce = null, appReady = false, planPollTimer = null;
var wishFilter = 'all', wishMaslowFilter = 'all', wishMapFilter = 'all';
var goalsCalendarMonth = new Date();
var productFilter = 'all', productSectorFilter = 'all';
var diarySummaryPeriod = 'month';
var calendarFilter = 'all', currentMaslowStep = 0;
var eisenhowerMode = 'all', eisenhowerDate = new Date().toISOString().split('T')[0];
var decomposeState = { goal:'', subgoals:[], mode:'new', linkedGoalId:null, freeTaskIds:[] };
var tipOpen = null, tipFilter = 'all', tipModuleFilter = 'all', guideFilter = 'all';
var currentTest = null, currentQuestion = 0, testAnswers = [];
var currentQuest = null;
var treeFilter = 'all', treeSort = 'deadline', treeSectorFilter = 'all';
var taskSectorFilter = 'all';
var recFilter = 'all';
var trackerFocusSectors = [];
var settingsSection = 'account';
var faqOpenId = null;
var lastPlanChangeTime = 0;
var ADMIN_UID = 'Ky8RVPWU6RcnvMN8awqFuWxskvr1';
function isAdmin(){ return userId === ADMIN_UID; }

var LIMITS_FREE = { diary:7, habits:7, wishes:12, actions:30, goals:5, tasks:20 };

var PLAN_ACCESS = {
free: ['state','focus','plan','reflection','programs','base','settings','wheel','wmap','monitor','tracker','calendar','tree','tasks','tools_smart','tools_rule135','tests_burnout','diary','quotes','quests_free','guides_free','tips_free'],
pro: ['state','focus','plan','reflection','programs','base','settings','wheel','wmap','monitor','tracker','calendar','tree','tasks','tools_smart','tools_hard','tools_eisenhower','tools_rule135','tools_decompose','tests_burnout','tests_hormone','tests_resource','tests_health','analysis_descartes','analysis_why5','diary','quotes','quests_free','quests_pro','guides_all','tips_all'],
premium: ['state','focus','plan','reflection','programs','base','settings','wheel','wmap','monitor','tracker','calendar','tree','tasks','tools_smart','tools_hard','tools_eisenhower','tools_rule135','tools_decompose','tests_burnout','tests_hormone','tests_resource','tests_health','analysis_descartes','analysis_why5','diary','quotes','quests_free','quests_pro','quests_premium','guides_all','tips_all','modules_all','practices_maslow']
};
function hasAccess(feature){ if(isAdmin()) return true; return (PLAN_ACCESS[userPlan] || PLAN_ACCESS.free).includes(feature); }
function canView(item){ if(isAdmin()) return true; if(item.isFree) return true; if(item.requiredPlan==='pro') return userPlan==='pro'||userPlan==='premium'; if(item.requiredPlan==='premium') return userPlan==='premium'; return userPlan==='pro'||userPlan==='premium'; }
function canViewPremium(item){ if(isAdmin()||item.isFree) return true; return userPlan==='premium'; }
function isPremium(){ return isAdmin()||userPlan==='premium'; }
function isPro(){ return isAdmin()||userPlan==='pro'||userPlan==='premium'; }

function plural(n,forms){ const a=n%10,b=n%100; if(a===1&&b!==11)return forms[0]; if(a>=2&&a<=4&&(b<10||b>=20))return forms[1]; return forms[2]; }
function fmtDate(d){ if(!d)return '—'; const x=new Date(d); return isNaN(x.getTime())?'—':x.toLocaleString('ru-RU'); }
function todayStr() { return new Date().toDateString(); }
function dateKey(d){ return d.toISOString().split('T')[0]; }
function getTodayKey(){ return dateKey(new Date()); }
function getDayKey(o){ const d=new Date(); d.setDate(d.getDate()+o); return dateKey(d); }
function getMoodClass(m){ if(!m)return ''; if(m<=3)return 'mood-low'; if(m<=5)return 'mood-mid-low'; if(m<=7)return 'mood-mid'; if(m<=9)return 'mood-mid-high'; return 'mood-high'; }
function getMoodColor(m){ if(!m)return '#a89f95'; if(m<=3)return '#c47a5a'; if(m<=5)return '#b89860'; if(m<=7)return '#d4a843'; if(m<=9)return '#8a9a7b'; return '#5a6b4f'; }

function truncateWords(str, maxLen) {
  if (!str || str.length <= maxLen) return str;
  let truncated = str.slice(0, maxLen);
  let lastSpace = truncated.lastIndexOf(' ');
  if (lastSpace > maxLen * 0.5) {
    truncated = truncated.slice(0, lastSpace);
  }
  return truncated + '...';
}

function getFrequentWords(topN){
  topN = topN || 3;
  if(!S.diary||!S.diary.length) return [];
  const stop=new Set(['что','как','это','быть','мне','себя','очень','когда','где','все','весь','потому','поэтому','тоже','еще','уже','только','может','нужно','надо','хочу','хочется','день','сегодня','было','была','были','буду','будет','который','самая','самый','сами','себе','того','тоже','также','только','чтобы','хотя','если','или','и','в','не','на','я','он','она','они','мы','вы','ты','но','а','по','к','у','с','за','о','об','для','там','тут','здесь','сейчас','потом','тогда','много','мало','чуть','почти','совсем','полностью','всегда','никогда','иногда','часто','редко','обычно','так','вот','же','бы','да','нет','мой','твой','наш','ваш','свой','этот','тот','такой','какой','чей','сколько','столько','больше','меньше']);
  const text=S.diary.map(e=>e.insights||'').join(' ').toLowerCase();
  const words=text.match(/[а-яёa-z]+/g)||[];
  const freq={};
  words.forEach(w=>{ if(w.length>3&&!stop.has(w)) freq[w]=(freq[w]||0)+1; });
  const sorted=Object.entries(freq).sort((a,b)=>b[1]-a[1]);
  return sorted.slice(0,topN).map(([word,count])=>({word,count}));
}

function showToast(msg, duration){
  duration = duration || 2500;
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => { t.classList.add('show'); });
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, duration);
}

function renderTabBanner(title, subtitle, icon, onbKey){
  return `<div class="tips-hero"><div class="th-icon">${iconSvg(icon,26)}</div><div><h3>${title}</h3><p>${subtitle}</p></div><button class="help-btn dark" onclick="showOnb('${onbKey}')">?</button></div>`;
}

function getOnbDone(){
  try {
    const raw = localStorage.getItem(KEY + '_onbDone');
    return raw ? JSON.parse(raw) : {};
  } catch(e) { return {}; }
}
function setOnbDone(val){
  try { localStorage.setItem(KEY + '_onbDone', JSON.stringify(val)); } catch(e){}
  if(S) S.onbDone = val;
}

function showOnb(key){
  currentOnbKey=key||'wheel';
  onbStep=0;
  renderOnbStep();
  document.getElementById('onbOverlay').classList.add('on');
}
function showOnbIfNeeded(key){
  const onbDone = getOnbDone();
  if(onbDone && onbDone[key]) return;
  showOnb(key);
}

async function refreshPlan(){
  if(!userId||!window.firebaseGetDoc) return;
  const now = Date.now();
  if(now - lastPlanChangeTime < 5000) return;
  try{
    const snap=await window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb,'users',userId));
    if(snap.exists()){
      const ud=snap.data();
      const newPlan=(ud.plan||'free').toLowerCase();
      const newExpiry=ud.planExpiresAt||null;
      const planChanged=newPlan!==userPlan;
      const expiryChanged=newExpiry!==S.planExpiresAt;
      if(planChanged||expiryChanged){
        lastPlanChangeTime = now;
        const oldPlan=userPlan;
        userPlan=newPlan;
        S.planExpiresAt=newExpiry;
        if(ud.planHistory)S.planHistory=ud.planHistory;
        if(saveDebounce){clearTimeout(saveDebounce);saveDebounce=null;}
        localStorage.setItem(KEY,JSON.stringify(S));
        updateTabLocks();
        show();
        if(planChanged) showToast('Уровень: '+oldPlan.toUpperCase()+' → '+userPlan.toUpperCase());
      }
    }
  }catch(e){ console.error('refreshPlan error:',e); }
}
document.addEventListener('visibilitychange',()=>{ if(!document.hidden) refreshPlan(); });
window.addEventListener('pageshow',()=>{ refreshPlan(); });

async function checkPlanExpiry() {
  if (!userPlan || userPlan === 'free') return;
  if (!userId) return;
  let expiresAt = S.planExpiresAt;
  if(window.firebaseDb && window.firebaseDoc && window.firebaseGetDoc){
    try{
      const snap=await window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb,'users',userId));
      if(snap.exists()){
        const ud=snap.data();
        expiresAt = ud.planExpiresAt || null;
        S.planExpiresAt = expiresAt;
      }
    }catch(e){ console.error('checkPlanExpiry firebase error:',e); }
  }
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
        history.push({ from: oldPlan, to: 'free', date: now, changedBy: 'system', note: 'Автоматический сброс: срок истёк '+fmtDate(expiresAt), expiresAt: null });
        await window.firebaseSetDoc(ref, { plan: 'free', planExpiresAt: null, planHistory: history, updatedAt: Date.now() }, { merge: true });
      }
    } catch(err) { console.error('Auto-reset error:', err); }
  }
  save(); updateTabLocks(); show();
  showToast('⚠️ Уровень '+oldPlan.toUpperCase()+' истёк → Free');
}

function showPaywallModal(f){
  const info = PAYWALL_INFO[f] || {title:'Раздел', what:'Доступен в платном уровне.', where:'', plan:'PRO'};
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button> <div style="text-align:center;margin-bottom:16px"> <div style="width:56px;height:56px;border-radius:50%;background:var(--accent-soft);color:#fff;display:grid;place-items:center;margin:0 auto 14px">${iconSvg('lock',28)}</div> <h3>${info.title}</h3> <p class="hint" style="margin-bottom:16px">${info.what}</p> </div> ${info.where ?`<div class="paywall-nav">→ ${info.where}</div>`: ''} <div class="paywall-contact"> <p>Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br> Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a></p> <p class="paywall-phrase">«Хочу Карту жизни. Уровень ${info.plan}»</p> </div> <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Уровни доступа</button> <button class="btn ghost" onclick="closeModal()">Понятно</button>`;
  document.getElementById('modalOverlay').classList.add('on');
}
function showTariffComparison(){
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button> <h3 style="text-align:center">Что входит в каждый уровень</h3> <div class="tariff-cards"> <div class="tariff-card"> <h4>Free</h4> <div class="tariff-desc">Всё для старта</div> <ul> <li><b>Состояние:</b> Колесо баланса и Карта желаний</li> <li><b>Фокус:</b> Монитор, Трекер, Календарь</li> <li><b>План:</b> Дерево целей, SMART, 1-3-5, Задачи</li> <li><b>Рефлексия:</b> Тест на выгорание, Дневник</li> <li><b>Программы:</b> Вводный квест</li> <li><b>База:</b> 1 гайд и 1 совет в сфере</li> </ul> </div> <div class="tariff-card featured"> <h4>PRO</h4> <div class="tariff-desc">Осознанная работа</div> <ul> <li>Всё из Free</li> <li><b>План:</b> HARD, Эйзенхауэр, Декомпозиция</li> <li><b>Рефлексия:</b> Тесты на гормон, ресурс, здоровье, 5 Почему</li> <li><b>База:</b> Все 26 гайдов и 34 совета</li> <li><b>Программы:</b> Квесты PRO</li> <li class="no">Модули и «Путь вверх» (Premium)</li> </ul> </div> <div class="tariff-card premium-card"> <h4>Premium</h4> <div class="tariff-desc">Полное сопровождение</div> <ul> <li>Всё из PRO</li> <li><b>Программы:</b> 15 модулей + Библиотека</li> <li><b>Программы:</b> «Путь вверх» по Маслоу</li> <li><b>Программы:</b> Все квесты</li> </ul> </div> </div> <div class="tariff-contact"> Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br> Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a> <p class="paywall-phrase">«Хочу Карту жизни. Уровень такой-то»</p> </div>`;
  document.getElementById('modalOverlay').classList.add('on');
}
function showUpgradeModal() {
  const m = document.getElementById('modalContent');
  m.innerHTML = `<div class="modal-handle"></div> <button class="modal-close" onclick="closeModal()">✕</button> <h3>Переход на другой уровень</h3> <p class="hint" style="margin-bottom:14px">Чтобы изменить уровень, напиши:</p> <p style="font-size:14px;line-height:1.7;color:var(--ink);margin-bottom:14px"> Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft);font-weight:500">@romanistkasecret_bot</a><br> Почта: <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft);font-weight:500">romanistka.secret@yandex.ru</a> </p> <p class="hint" style="margin-bottom:14px">С фразой: «Хочу Карту жизни. Уровень такой-то» (Free / PRO / Premium)</p> <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Посмотреть уровни доступа</button> <button class="btn ghost" onclick="closeModal()">Понятно</button>`;
  document.getElementById('modalOverlay').classList.add('on');
}

function showPlatformAccessModal(){
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Как открыть модуль</h3>
  <div class="reg-box">
    <div class="reg-step"><span class="rn">1</span><span>Нажми «Перейти на платформу».</span></div>
    <div class="reg-step"><span class="rn">2</span><span>Введи логин и пароль от своего Yandex-аккаунта на платформе, пройди верификацию и читай материалы.</span></div>
    <div class="reg-step"><span class="rn">3</span><span>Если ты не регистрировалась на Платформе или доступ не открылся, или открылась пустая страница — напиши на почту <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft)">romanistka.secret@yandex.ru</a> фразу: «Хочу доступ к Платформе».</span></div>
  </div>
  <div class="modal-actions"><button class="btn ghost" onclick="closeModal()">Понятно</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
}

var S = fresh(), curTab='state', curSub={state:'wheel',focus:'monitor',plan:'tree',reflection:'tests',programs:'quests',base:'guides',settings:'account'};
function fresh(){
  const sec={};SECTORS.forEach(s=>sec[s.id]={sign:'empty',score:0,dominantFuel:null});
  return {name:'Моя карта',motto:'',sectors:sec,
  actions:[{id:'a1',text:'Бегать 3 раза в неделю',sect:'health',pleasant:true,active:true,social:false},{id:'a2',text:'Смотреть кино',sect:'pleasure',pleasant:true,active:false,social:false},{id:'a3',text:'Сдавать отчёты',sect:'work',pleasant:false,active:false,social:false},{id:'a4',text:'Встречи с друзьями',sect:'friends',pleasant:true,active:false,social:true}],
  habits:[{id:'h1',text:'Зарядка 5 мин',sect:'health',streak:12,lastDone:new Date().toDateString(),completedDates:[],bestStreak:12,periodicity:'daily'},{id:'h2',text:'Учить 5 слов',sect:'learn',streak:7,lastDone:new Date().toDateString(),completedDates:[],bestStreak:7,periodicity:'daily'}],
  goals:[{id:'g1',text:'Английский до B1',sect:'learn',deadline:'2026-09-01',criterion:'Сдать тест B1',progress:33,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null}],
  wishes:[{id:'w1',text:'Хочу на море',sect:'pleasure',status:'active',createdAt:Date.now()-864e5*30,note:'',maslowLevel:null,resolveBy:null},{id:'w2',text:'Хочу новую работу',sect:'work',status:'active',createdAt:Date.now()-864e5*10,note:'',maslowLevel:null,resolveBy:null}],
  tasks:[], diary:[], dayPlan:null,
  history:{},questProgress:{},guideProgress:{},testResults:{},toolsResults:{},
  today:new Date().toDateString(),onbDone:{},lastQuoteDate:null,lastQuoteIndex:0,mentorSeen:{},planHistory:[],dailyRecs:null,
  _seenProducts:false};
}
function migrateHabits(){ if(!S.habits)S.habits=[]; S.habits.forEach(h=>{ if(!h.completedDates)h.completedDates=[]; if(!h.bestStreak)h.bestStreak=h.streak||0; if(!h.frozen)h.frozen=false; if(!h.frozenUntil)h.frozenUntil=null; if(!h.periodicity)h.periodicity='daily'; }); }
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
function migrateAll(){ migrateHabits(); migrateWishes(); migrateGoals(); migrateTasks(); if(!S.dayPlan)S.dayPlan=null; if(!S.mentorSeen)S.mentorSeen={}; if(!S.planHistory)S.planHistory=[]; if(!S.dailyRecs)S.dailyRecs=null; if(typeof S._seenProducts==='undefined') S._seenProducts=false; recalcAllGoalPriorities(); }

function save(){
  localStorage.setItem(KEY,JSON.stringify(S));
  if(userId&&window.firebaseDb){
    clearTimeout(saveDebounce);
    saveDebounce=setTimeout(()=>{ S.updatedAt=Date.now(); const p={data:S,updatedAt:S.updatedAt,email:userEmail}; if(S._createdAt)p.createdAt=S._createdAt; if(S._lastSignInAt)p.lastSignInAt=S._lastSignInAt; window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),p,{merge:true}).catch(e=>console.error(e)); },1000);
  }
}

function showApp(){
  document.getElementById('authOverlay').classList.remove('on');
  document.getElementById('mainWrap').style.display='block';
  document.getElementById('mainTabs').style.display='flex';
  appReady=true;
  migrateAll();
  if(!S.questProgress)S.questProgress={};
  if(!S.guideProgress)S.guideProgress={};
  if(!S.testResults)S.testResults={};
  if(!S.toolsResults)S.toolsResults={};
  if(!S._treeOpen)S._treeOpen={};
  const onbDone = getOnbDone();
  if(onbDone && Object.keys(onbDone).length) S.onbDone = onbDone;
  updateTabLocks();
  show();
  checkDailyQuote();
}
function hideApp(){ document.getElementById('authOverlay').classList.add('on'); document.getElementById('mainWrap').style.display='none'; document.getElementById('mainTabs').style.display='none'; appReady=false; if(planPollTimer){clearInterval(planPollTimer);planPollTimer=null;} }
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
var TITLES={state:'Состояние',focus:'Фокус',plan:'План',reflection:'Рефлексия',programs:'Программы',base:'База',settings:'Настройки'};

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
  if(curTab==='settings')renderSettings();
}
function renderPaywallForTab(feature){
  const panel=document.querySelector(`.panel[data-p="${curTab}"]`);
  if(!panel)return;
  panel.querySelectorAll('.sub').forEach(s=>s.classList.remove('on'));
  const first=panel.querySelector('.sub');
  if(first)first.classList.add('on');
  const container=first?.firstElementChild;
  if(container){
    container.innerHTML=`<div class="paywall-card" style="margin-top:20px"> <div class="lock-icon">${iconSvg('lock',28)}</div> <h3>Раздел недоступен</h3> <p class="hint" style="margin-bottom:16px">Этот раздел доступен в платном уровне.</p> <button class="btn" onclick="showUpgradeModal()" style="margin-bottom:8px">Перейти на другой уровень</button> <button class="btn ghost" onclick="showTariffComparison()">Уровни доступа</button> </div>`;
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
  const wheelSub=document.querySelector('.sub[data-s="wheel"]');
  if(wheelSub && !wheelSub.querySelector('.tips-hero')){
    const banner=document.createElement('div');
    banner.innerHTML=renderTabBanner('Колесо баланса','12 сфер твоей жизни','target','wheel');
    wheelSub.insertBefore(banner, wheelSub.firstChild);
  }
  renderBalance(); renderRadar(); renderSectList(); renderFilters(); renderWishMap();
}
function renderFilters(){
  const filters=[{id:'all',label:'Всё',color:null},{id:'energy',label:'Источник',color:'#b89860'},{id:'drain',label:'Дыра',color:'#7a6b8a'},{id:'endorphin',label:'Эндорфин',color:'#6b7f6b'},{id:'dopamine',label:'Дофамин',color:'#4a9a8a'},{id:'oxytocin',label:'Окситоцин',color:'#7a9ab8'},{id:'cortisol',label:'Кортизол',color:'#c47a5a'},{id:'adrenaline',label:'Адреналин',color:'#8a5a5a'}];
  const row=document.getElementById('filterRow');
  row.innerHTML=filters.map(f=>`<button class="chip ${activeFilter===f.id?'on':''}" data-filter="${f.id}">${f.color?`<span class="dot" style="background:${f.color}"></span>`:''}${f.label}</button>`).join('');
  row.querySelectorAll('.chip').forEach(c=>c.onclick=()=>{activeFilter=c.dataset.filter;renderState();});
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
function renderSectList(){
  document.getElementById('sectList').innerHTML=SECTORS.map(s=>{const st=S.sectors[s.id];const sc=st.score;const v=getVerdict(sc);const fw=(Math.abs(sc)/10)*50;const fl=sc<0?(50-fw):50;const fc=sc>0?'var(--energy-soft)':sc<0?'#7a6b8a':'#a89f95';const ac=S.actions.filter(a=>a.sect===s.id).length;return `<div class="sect-list-item" onclick="openSectorModal('${s.id}')"><div class="sect-list-head"><div class="sect-list-ic">${icon(s.ic)}</div><div class="sect-list-name">${s.n}</div><div class="sect-list-score" style="color:${fc}">${sc>0?'+':''}${sc}</div></div><div class="sect-list-bar"><div class="sect-list-bar-center"></div><div class="sect-list-bar-fill" style="left:${fl}%;width:${Math.max(fw,2)}%;background:${fc}"></div></div><div style="font-size:10px;color:var(--ink-soft);margin-top:4px">${v.label} · ${ac} действий</div></div>`;}).join('') +
  `<button class="btn" onclick="openAddActionPicker()" style="margin-top:12px">+ Добавить действие</button>`;
}
window.openAddActionPicker=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Выбери сферу</h3>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px">
    ${SECTORS.map(s=>`<button class="btn ghost" onclick="closeModal();openAddActionModal('${s.id}')" style="width:auto">${icon(s.ic)} ${s.n}</button>`).join('')}
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
function openSectorModal(id){
  const s=SECTORS.find(x=>x.id===id);const st=S.sectors[id];const acts=S.actions.filter(a=>a.sect===id);const sc=st.score;const v=getVerdict(sc);const df=st.dominantFuel;const dc=df?FUEL_COLORS[df]:'#a89f95';const dl=df?FUEL_LABELS[df]:'—';
  const fc={endorphin:0,dopamine:0,oxytocin:0,cortisol:0,adrenaline:0};
  acts.forEach(a=>{fc[determineFuel(a)]++;});
  const total=acts.length||1;
  const hormoneBars=Object.entries(fc).map(([k,v])=>{
    const pct=Math.round((v/total)*100);
    return `<div class="hormone-bar"><div class="hormone-bar-header"><span>${FUEL_LABELS[k]}</span><span>${pct}%</span></div><div class="hormone-bar-track"><div class="hormone-bar-fill" style="width:${pct}%;background:${FUEL_COLORS[k]}"></div></div></div>`;
  }).join('');
  let ah='';
  if(acts.length){
    ah=`<div style="margin-top:16px"><div style="font-size:11px;color:var(--ink-soft);text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px">Действия (${acts.length})</div> ${acts.map(a=>{const f=determineFuel(a);return`<div class="action-card" onclick="openEditActionModal('${a.id}')">
     <div class="action-card-icon">${iconSvg('edit',16)}</div>
     <div class="action-card-content">
     <div class="action-card-title"><span class="action-card-title-text">${a.text}</span> <span class="fuel-badge fuel-${f}" style="margin:0">${FUEL_LABELS[f]}</span></div>
     <div class="action-card-details">${a.pleasant?'+1':'−1'} · ${a.active?'активное':'пассивное'}${a.social?' · социальное':''}</div>
     </div>
     </div>`;}).join('')}</div>`;
  } else ah=`<div style="margin-top:16px;text-align:center;color:var(--ink-light);font-size:13px;padding:14px;background:var(--bg);border-radius:12px">Нет действий. Добавь ниже.</div>`;
  const scColor=sc>0?'var(--energy-soft)':sc<0?'#7a6b8a':'#a89f95';
  document.getElementById('sectorModalBody').innerHTML=`<div style="text-align:center"><div style="width:48px;height:48px;border-radius:12px;background:var(--bg);display:grid;place-items:center;margin:0 auto 12px;color:${dc}"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${ICONS[s.ic]||''}</svg></div><h3>${s.n}</h3><div style="font-size:11px;color:var(--ink-soft)">Гормон: ${dl}</div></div> <div class="modal-score" style="color:${scColor}">${sc>0?'+':''}${sc}</div> <div class="modal-verdict" style="color:${dc}">${v.label}</div> ${acts.length?`<div class="hormone-bars"><div class="hormone-bar-title">Гормональное топливо</div>${hormoneBars}</div>`:''} ${ah} <button class="btn" onclick="openAddActionModal('${id}')" style="margin-top:16px">+ Добавить действие</button> <div class="modal-actions"><button class="btn ghost" onclick="closeSectorModal()">Закрыть</button></div>`;
  document.getElementById('sectorModal').classList.add('on');
}
function closeSectorModal(){document.getElementById('sectorModal').classList.remove('on');}

window.openAddActionModal = (sectorId) => {
  const s = SECTORS.find(x => x.id === sectorId);
  if (!s) return;
  closeSectorModal();
  const m = document.getElementById('modalContent');
  m.innerHTML = `
    <div class="modal-handle"></div>
    <button class="modal-close" onclick="closeModal()">✕</button>
    <h3>Новое действие</h3>
    <p class="hint" style="margin-bottom:14px">Сфера: <b>${s.n}</b></p>
    <div class="modal-field">
      <label class="hint">Текст действия</label>
      <input id="newActionText" placeholder="Например: Прогулка 20 мин" style="margin-top:6px">
    </div>
    <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Приятное / Неприятное</div>
    <div class="toggle-group" id="newActionPleasant">
      <button class="on" data-val="true">Приятное (+1)</button>
      <button data-val="false">Неприятное (−1)</button>
    </div>
    <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Активное / Пассивное</div>
    <div class="toggle-group" id="newActionActive">
      <button class="on" data-val="true">Активное</button>
      <button data-val="false">Пассивное</button>
    </div>
    <div style="font-size:11px;color:var(--ink-soft);margin:10px 0 4px">Индивидуальное / Социальное</div>
    <div class="toggle-group" id="newActionSocial">
      <button class="on" data-val="false">Индивидуальное</button>
      <button data-val="true">Социальное</button>
    </div>
    <div class="modal-actions">
      <button class="btn" onclick="saveNewAction('${sectorId}')">Добавить</button>
      <button class="btn ghost" onclick="closeModal()">Отмена</button>
    </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.querySelectorAll('#newActionPleasant button, #newActionActive button, #newActionSocial button').forEach(b => {
    b.onclick = () => {
      const g = b.parentElement;
      g.querySelectorAll('button').forEach(x => x.classList.remove('on'));
      b.classList.add('on');
    };
  });
};

window.saveNewAction = (sectorId) => {
  const t = document.getElementById('newActionText').value.trim();
  if (!t) { alert('Введи текст действия'); return; }
  if (userPlan === 'free' && S.actions.length >= LIMITS_FREE.actions) {
    showToast(`Лимит Free: максимум ${LIMITS_FREE.actions} действий`);
    return;
  }
  const p = document.querySelector('#newActionPleasant button.on').dataset.val === 'true';
  const ac = document.querySelector('#newActionActive button.on').dataset.val === 'true';
  const so = document.querySelector('#newActionSocial button.on').dataset.val === 'true';
  S.actions.push({ id: 'a' + Date.now(), text: t, sect: sectorId, pleasant: p, active: ac, social: so });
  save();
  closeModal();
  renderState();
  showToast('Действие добавлено ✓');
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
   <div class="modal-actions">
   <button class="btn" onclick="saveEditAction('${a.id}')">Сохранить</button>
   <button class="btn danger" onclick="deleteAction('${a.id}')">Удалить</button>
   </div>`;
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
function renderWishMap(){
  migrateWishes();
  const wmapSub=document.querySelector('.sub[data-s="wmap"]');
  if(wmapSub && !wmapSub.querySelector('.tips-hero')){
    const banner=document.createElement('div');
    banner.innerHTML=renderTabBanner('Карта желаний','Звёздное небо твоих мечт','star','wmap');
    wmapSub.insertBefore(banner, wmapSub.firstChild);
  }
  const by={};SECTORS.forEach(s=>by[s.id]=S.wishes.filter(w=>w.sect===s.id));
  const mf=[{id:'all',label:'Все',color:'#a89f95'},{id:'active',label:'Мечта',color:'#e8d090'},{id:'goal',label:'В цели',color:'#d4a843'},{id:'fulfilled',label:'Исполнено',color:'#a8b898'}];
  const fr=document.getElementById('wishMapFilter');
  fr.innerHTML=mf.map(f=>`<button class="chip-dark ${wishMapFilter===f.id?'on':''}" data-wf="${f.id}"><span class="dot" style="background:${f.color}"></span>${f.label}</button>`).join('');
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
  document.getElementById('wMapDetail').innerHTML=`<div class="wish-summary"><div class="wish-stat"><div class="num" style="color:var(--accent-soft)">${total}</div><div class="lbl">Активных</div></div><div class="wish-stat"><div class="num" style="color:#a8b898">${ful}</div><div class="lbl">Исполнено</div></div><div class="wish-stat"><div class="num" style="color:#7a6b8a">${empty.length}</div><div class="lbl">Пустых сфер</div></div><div class="wish-stat"><div class="num" style="color:var(--energy-soft)">${bright.length}</div><div class="lbl">Ярких</div></div></div>${empty.length?`<div class="hint" style="margin-top:10px">Слепые зоны: ${empty.map(s=>s.n).join(', ')}</div>`:''}`;
  renderWishListSection();
}
function renderWishListSection(){
  const c=document.getElementById('wMapList');
  let fw=wishFilter==='all'?S.wishes:S.wishes.filter(w=>w.sect===wishFilter);
  if(wishMaslowFilter!=='all')fw=fw.filter(w=>w.maslowLevel===wishMaslowFilter);
  if(wishMapFilter!=='all')fw=fw.filter(w=>w.status===wishMapFilter);
  const sorted=[...fw].sort((a,b)=>{if(a.status==='fulfilled'&&b.status!=='fulfilled')return 1;if(a.status!=='fulfilled'&&b.status==='fulfilled')return -1;return (b.createdAt||0)-(a.createdAt||0);});
  const sl={active:'Мечта',goal:'В цели',fulfilled:'Исполнено'};
  function age(t){if(!t)return '';const d=Math.floor((Date.now()-t)/864e5);if(d<1)return 'создано сегодня';if(d===1)return 'создано 1 день назад';if(d<5)return 'создано '+d+' дня назад';if(d<21)return 'создано '+d+' дней назад';if(d<30)return 'создано '+Math.floor(d/7)+' нед. назад';return 'создано '+Math.floor(d/30)+' мес. назад';}
  c.innerHTML=`<div class="wish-list-section"><h4>Сферы</h4><div class="wish-filter-row"><button class="wish-filter-chip ${wishFilter==='all'?'on':''}" data-sect="all">Все (${S.wishes.length})</button>${SECTORS.map(s=>`<button class="wish-filter-chip ${wishFilter===s.id?'on':''}" data-sect="${s.id}">${s.n} (${S.wishes.filter(w=>w.sect===s.id).length})</button>`).join('')}</div><h4>Уровни Маслоу</h4><div class="wish-maslow-filter"><button class="wish-maslow-chip ${wishMaslowFilter==='all'?'on':''}" data-ml="all" style="${wishMaslowFilter==='all'?'background:var(--accent);color:#fff':''}">Все</button>${MASLOW_LEVELS.map(l=>`<button class="wish-maslow-chip ${wishMaslowFilter===l.key?'on':''}" data-ml="${l.key}" style="${wishMaslowFilter===l.key?'background:'+l.color+';color:#fff':''}">${iconSvg(l.icon,12)} ${l.label}</button>`).join('')}</div><h4>Желания</h4>${sorted.length?sorted.map(w=>{const s=SECTORS.find(x=>x.id===w.sect);const ml=MASLOW_LEVELS.find(l=>l.key===w.maslowLevel);return`<div class="wish-list-item ${w.status==='fulfilled'?'fulfilled':''}" data-wish="${w.id}"><div class="w-icon ${w.status==='fulfilled'?'fulfilled':''}">${w.status==='fulfilled'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 6L9 17l-5-5"/></svg>':icon(s?s.ic:'leaf')}</div><div style="flex:1;min-width:0"><div class="w-text ${w.status==='fulfilled'?'fulfilled':''}">${w.text}</div><div class="w-age">${s?s.n:''}${ml?' · '+ml.label:''} · ${age(w.createdAt)}</div></div><span class="w-status ${w.status}">${sl[w.status]||w.status}</span></div>`;}).join(''):'<div class="card empty"><p>Нет желаний</p></div>'}<button class="btn" onclick="openAddWishModal()" style="margin-top:12px">+ Добавить желание</button></div>`;
  c.querySelectorAll('.wish-filter-chip').forEach(b=>b.onclick=()=>{wishFilter=b.dataset.sect;renderWishListSection();});
  c.querySelectorAll('.wish-maslow-chip').forEach(b=>b.onclick=()=>{wishMaslowFilter=b.dataset.ml;renderWishListSection();});
  c.querySelectorAll('.wish-list-item').forEach(it=>it.onclick=()=>openEditWishModal(it.dataset.wish));
}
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
  if(userPlan==='free' && S.wishes.length >= LIMITS_FREE.wishes){ showToast(`Лимит Free: максимум ${LIMITS_FREE.wishes} желаний`); return; }
  S.wishes.push({id:'w'+Date.now(),text:t,sect:document.getElementById('newWishSect').value,status:'active',createdAt:Date.now(),note:document.getElementById('newWishNote').value.trim(),maslowLevel:document.getElementById('newWishMaslow').value||null,resolveBy:null});
  save();closeModal();renderWishMap();
};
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
    save();closeModal();renderWishMap();
    if(curTab==='plan' && curSub.plan==='tree') renderTree();
    showToast('Желание превратилось в цель ✓');
  } else {
    w.status=st;
    save();closeModal();renderWishMap();
  }
};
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

function renderMonitor(){
  const c=document.getElementById('focusMonitorContent');if(!c)return;
  c.innerHTML=renderTabBanner('Монитор','Твои рекомендации на сегодня','star','monitor')+`<div id="monitor-inner"></div>`;
  const inner=document.getElementById('monitor-inner');
  const today=getTodayKey();
  if(!S.dailyRecs||S.dailyRecs.date!==today){
    S.dailyRecs={date:today,items:getRecommendations().map(r=>({id:r.id,status:'active'}))};
    save();
  }
  S.dailyRecs.items.forEach(item=>{
    if(item.status!=='active')return;
    const g=S.goals.find(g=>g.deadline&&g.deadline<=today&&g.progress<100);
    const h=S.habits.find(h=>h.completedDates.includes(today));
    if(g||h){item.status='done';item.doneAt=Date.now();}
  });
  save();
  const recs=getRecommendations();
  let filteredRecs=recs;
  if(recFilter==='urgent')filteredRecs=recs.filter(r=>r.priority<=3);
  else if(recFilter==='growth')filteredRecs=recs.filter(r=>r.priority>3&&r.priority<99);
  else if(recFilter==='done')filteredRecs=[];
  const topRec=filteredRecs[0];
  let topHtml='';
  if(topRec){
    topHtml=`<div class="rec-top">
     <div class="rec-top-label">${iconSvg('star',14)} Рекомендация дня</div>
     <div class="rec-top-text">${topRec.text}</div>
     <button class="rec-top-action" onclick="${topRec.action}">${iconSvg('arrowRight',14)} Перейти</button>
    </div>`;
  }
  let listHtml='';
  if(filteredRecs.length>1){
    listHtml=`<div class="recommendations-block">
     <div class="rec-header">${iconSvg('edit',18)}<h4>Все рекомендации</h4></div>
     <ul class="rec-list">${filteredRecs.slice(1).map(r=>`<li onclick="${r.action}">${iconSvg(r.icon,14)}<span>${r.text}</span>${r.badge?`<span class="rec-badge ${r.badge.cls}">${r.badge.text}</span>`:''}</li>`).join('')}</ul>
    </div>`;
  }
  const filterHtml=`<div class="rec-filters">
   <button class="rec-filter ${recFilter==='all'?'on':''}" onclick="recFilter='all';renderMonitor()">Все</button>
   <button class="rec-filter ${recFilter==='urgent'?'on':''}" onclick="recFilter='urgent';renderMonitor()">Срочные</button>
   <button class="rec-filter ${recFilter==='growth'?'on':''}" onclick="recFilter='growth';renderMonitor()">Рост</button>
   <button class="rec-filter ${recFilter==='done'?'on':''}" onclick="recFilter='done';renderMonitor()">✓ Проработано</button>
  </div>`;
  inner.innerHTML=`${topHtml}${listHtml}${filterHtml}`;
}

function getHabitLevel(h){
  const freeHabits=['Сон 8 часов','Стакан тёплой воды утром','Зарядка 5 мин','Ходить пешком'];
  const proHabits=['Медитация 5 мин','Сурья намаскар','Массаж сухой щёткой','День без сахара'];
  const premHabits=['День фокуса на ресурсе','Новая активность/нед','Дробное питание 6 раз в день','Ритуал тренировки'];
  if(freeHabits.includes(h.text)) return 'free';
  if(proHabits.includes(h.text)) return 'pro';
  if(premHabits.includes(h.text)) return 'premium';
  return 'custom';
}
function getPeriodicityLabel(p){ if(!p||p==='daily') return 'ежедневно'; if(p==='weekly') return 'по расписанию'; if(p==='scheduled') return 'по расписанию'; return p; }
function getPeriodicityClass(p){ if(!p||p==='daily') return 'daily'; if(p==='weekly') return 'weekly'; if(p==='scheduled') return 'scheduled'; return 'scheduled'; }

function renderHabitSection(title,subtitle,habits,sectionClass){
  let html=`<div class="program-section-header ${sectionClass}"><h4>${title}</h4><p>${subtitle}</p></div>`;
  if(!habits.length){
    html+=`<div style="padding:14px;text-align:center;color:var(--ink-soft);font-size:var(--font-caption-sm)">Пока пусто. Добавь привычки из <a href="#" onclick="event.preventDefault();go('base');curSub.base='tips';show()" style="color:var(--accent-soft)">Советов → Модуль 4</a>.</div>`;
    return html;
  }
  html+=`<div class="rhythm-habit-list">`;
  const today=getTodayKey();
  habits.forEach(h=>{
    const done=h.completedDates.includes(today);
    const s=SECTORS.find(x=>x.id===h.sect);
    const periodLabel=getPeriodicityLabel(h.periodicity);
    const periodClass=getPeriodicityClass(h.periodicity);
    html+=`<div class="rhythm-habit-row clickable ${done?'done':''}" onclick="openEditHabitModal('${h.id}')">
     <div class="rh-leaf sect-health-ic">${iconSvg('leaf',18)}</div>
     <div class="rh-body">
     <div class="rh-text-row"><span class="rh-text">${h.text}</span><span class="periodicity-badge ${periodClass}">${periodLabel}</span></div>
     <div class="rh-meta"><span class="sect-dot" style="background:${SECTOR_COLORS[h.sect]||'var(--accent)'}"></span>${s?s.n:''} · серия ${h.streak} дн.</div>
     </div>
     <button class="rh-check-btn ${done?'done':''}" data-habit="${h.id}" onclick="event.stopPropagation();toggleHabitToday('${h.id}')">${done?'✓':''}</button>
     </div>`;
  });
  html+=`</div>`;
  return html;
}

function renderTracker(){
  const c=document.getElementById('focusTrackerContent');if(!c)return;
  c.innerHTML=renderTabBanner('Трекер','Твой ежедневный ритм','flame','tracker')+`<div id="tracker-inner"></div>`;
  const inner=document.getElementById('tracker-inner');
  const today=getTodayKey();
  const prog=getTodayProgress();
  const radius=62,circ=2*Math.PI*radius,off=circ-(prog.pct/100)*circ;
  const comp=prog.pct===100&&prog.total>0;
  const freeHabits=S.habits.filter(h=>getHabitLevel(h)==='free'||getHabitLevel(h)==='custom');
  const proHabits=S.habits.filter(h=>getHabitLevel(h)==='pro');
  const premHabits=S.habits.filter(h=>getHabitLevel(h)==='premium');
  const showPro=isPro();
  const showPrem=isPremium();

  let filteredHabits = S.habits;
  if(trackerFocusSectors.length > 0){
    filteredHabits = S.habits.filter(h => trackerFocusSectors.includes(h.sect));
  }

  const circleHtml=`<div class="rhythm-progress-wrap">
   <div class="rhythm-progress-circle">
   <svg viewBox="0 0 160 160">
   <circle class="bg" cx="80" cy="80" r="62"/>
   <circle class="fill ${comp?'complete':''}" cx="80" cy="80" r="62" stroke-dasharray="${circ}" stroke-dashoffset="${off}"/>
   </svg>
   <div class="pct">${prog.pct}%</div>
   </div>
   <div class="rhythm-progress-info">
   <div class="label">Прогресс дня</div>
   <div class="value">${prog.done} из ${prog.total}</div>
   </div>
  </div>`;

  let weekHtml = '';
  if(showPro){
    const week=getWeekGrid();
    const last7=Array.from({length:7},(_,i)=>getDayKey(-i));
    const weekData=last7.map(dk=>{
      const done=S.habits.filter(h=>h.completedDates.includes(dk)).length;
      const total=S.habits.length;
      return {key:dk,pct:total?Math.round(done/total*100):0,done:done===total&&total>0};
    });
    const prevWeek=Array.from({length:7},(_,i)=>getDayKey(-i-7));
    const prevDone=prevWeek.filter(dk=>S.habits.some(h=>h.completedDates.includes(dk))).length;
    const currDone=last7.filter(dk=>S.habits.some(h=>h.completedDates.includes(dk))).length;
    const trend=currDone-prevDone;
    const trendPct=prevWeek.length?Math.round((trend/prevWeek.length)*100):0;
    const trendClass=trend>0?'up':trend<0?'down':'flat';
    const trendArrow=trend>0?'↑':trend<0?'↓':'→';
    const trendText=trend>0?`+${trendPct}%`:trend<0?`${trendPct}%`:'без изменений';
    const dayLabels=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
    weekHtml=`<div class="rhythm-week-block">
      <h4>Неделя</h4>
      <div class="rhythm-trend">
       <div class="rhythm-trend-head"><span class="rhythm-trend-arrow ${trendClass}">${trendArrow} ${trendText}</span></div>
       <div class="rhythm-trend-dots">
       ${last7.map((dk,i)=>{
         const d=new Date(dk+'T00:00:00');
         const label=dayLabels[d.getDay()];
         const isToday=dk===today;
         const data=weekData[i];
         return `<div class="rhythm-trend-dot">
           <span class="day">${label}</span>
           <div class="circle ${data.done?'done':''} ${isToday?'today':''}"></div>
           <span class="pct">${data.pct}%</span>
         </div>`;
       }).join('')}
       </div>
      </div>
    </div>`;
  }

  let html=`<div class="rhythm-today">
   <div class="rhythm-date">${new Date().toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'}).toUpperCase()}</div>
   ${circleHtml}
   ${weekHtml}
   ${renderHabitSection('Программа-минимум · фундамент','Делается даже на нуле энергии. Это то, что даёт силы на всё остальное.',freeHabits.filter(h=>getHabitLevel(h)==='free'),'')}
  `;

  html+=`<div class="program-minimum-hint">💡 Привычки в этом разделе появляются автоматически. Чтобы добавить свои — зайди в <a href="#" onclick="event.preventDefault();go('base');curSub.base='tips';show()">Советы → Модуль 4</a> и нажми «→ В привычки».</div>`;

  if(showPro&&proHabits.length) html+=renderHabitSection('Шаги','Осознанные ритуалы. Делаются, когда есть ресурс.',proHabits,'steps');

  if(showPrem&&premHabits.length){
    html+=renderHabitSection('Программа-максимум · если есть прилив сил','Не обязательна. Сделала — бонус, не сделала — не вини себя.',premHabits,'max');
  } else {
    html+=`<div class="program-maximum-paywall">
      <p>🔒 Программа-максимум доступна в Premium</p>
      <button class="btn sm pro" onclick="showUpgradeModal()">Открыть Premium</button>
    </div>`;
  }

  if(!showPro){
    html+=`<div class="tracker-upgrade-cta"><p>🔒 Ещё 8 привычек — в PRO и Premium</p><button class="btn sm pro" onclick="showUpgradeModal()">Получить PRO</button></div>`;
  } else if(!showPrem){
    html+=`<div class="tracker-upgrade-cta"><p>🔒 Ещё 4 привычки — в Premium</p><button class="btn sm pro" onclick="showUpgradeModal()">Получить Premium</button></div>`;
  }

  html+=`<div class="program-section-header" style="background:var(--accent-pale);color:var(--ink);margin-top:14px"><h4 style="color:var(--ink)">Фокусные сектора</h4><p style="color:var(--ink-soft);font-size:11px">Выбери сферы для фокуса. После выбора появятся привычки из Советов, или добавь свои по кнопке «+ Добавить привычку».</p></div>`;
  html+=`<div class="focus-sectors-row">`;
  html+=`<button class="focus-sector-chip ${trackerFocusSectors.length===0?'on':''}" onclick="clearTrackerFocus()">Сброс</button>`;
  SECTORS.forEach(s=>{
    const isOn=trackerFocusSectors.includes(s.id);
    html+=`<button class="focus-sector-chip ${isOn?'on':''}" onclick="toggleTrackerFocus('${s.id}')" style="${isOn?'background:'+SECTOR_COLORS[s.id]:''}">${s.n}</button>`;
  });
  html+=`</div>`;
  if(trackerFocusSectors.length>0){
    html+=renderHabitSection('Шаги по фокусным секторам','',filteredHabits.filter(h=>trackerFocusSectors.includes(h.sect)),'');
  }

  html+=`</div>
  <button class="btn" onclick="openAddHabitModal()" style="margin-bottom:10px">+ Добавить привычку</button>`;
  inner.innerHTML=html;
}
window.clearTrackerFocus=()=>{
  trackerFocusSectors=[];
  renderTracker();
};
window.toggleTrackerFocus=(sid)=>{
  if(trackerFocusSectors.includes(sid)){
    trackerFocusSectors=trackerFocusSectors.filter(x=>x!==sid);
  } else {
    trackerFocusSectors.push(sid);
  }
  renderTracker();
};

window.openAddHabitModal=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новая привычка</h3>
   <div class="modal-field"><label class="hint">Название</label><input id="newHabitText" placeholder="Например: Медитация 10 мин" style="margin-top:6px"></div>
   <div class="modal-field"><label class="hint">Сфера</label><select id="newHabitSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}">${s.n}</option>`).join('')}</select></div>
   <div class="modal-field"><label class="hint">Периодичность</label><select id="newHabitPeriodicity" style="margin-top:6px"><option value="daily">Каждый день</option><option value="weekly">Несколько раз в неделю</option><option value="scheduled">По расписанию</option></select></div>
   <div class="modal-actions"><button class="btn" onclick="addHabit()">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.addHabit=()=>{
  const t=document.getElementById('newHabitText').value.trim();if(!t){alert('Введи текст');return;}
  if(userPlan==='free' && S.habits.length >= LIMITS_FREE.habits){ showToast(`Лимит Free: максимум ${LIMITS_FREE.habits} привычек`); return; }
  const exists=S.habits.some(h=>h.text===t);
  if(exists){showToast('Эта привычка уже в трекере');return;}
  S.habits.push({id:'h'+Date.now(),text:t,sect:document.getElementById('newHabitSect').value,streak:0,lastDone:'',completedDates:[],bestStreak:0,periodicity:document.getElementById('newHabitPeriodicity').value||'daily'});
  save();closeModal();renderTracker();
};
window.openEditHabitModal=(id)=>{
  const h=S.habits.find(x=>x.id===id);if(!h)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать привычку</h3>
   <div class="modal-field"><label class="hint">Текст</label><input id="editHabitText" value="${h.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
   <div class="modal-field"><label class="hint">Сфера</label><select id="editHabitSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===h.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
   <div class="modal-field"><label class="hint">Периодичность</label><select id="editHabitPeriodicity" style="margin-top:6px"><option value="daily" ${h.periodicity==='daily'?'selected':''}>Каждый день</option><option value="weekly" ${h.periodicity==='weekly'?'selected':''}>Несколько раз в неделю</option><option value="scheduled" ${h.periodicity==='scheduled'?'selected':''}>По расписанию</option></select></div>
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
  h.periodicity=document.getElementById('editHabitPeriodicity').value||'daily';
  save();closeModal();renderTracker();
};
window.deleteHabit=(id)=>{
  if(!confirm('Удалить привычку?'))return;
  S.habits=S.habits.filter(x=>x.id!==id);save();closeModal();renderTracker();
};
function getTodayProgress(){const t=getTodayKey();const d=S.habits.filter(h=>h.completedDates.includes(t)).length;const tot=S.habits.length;return{done:d,total:tot,pct:tot?Math.round(d/tot*100):0};}
function getWeekGrid(){const days=[];const dn=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push({key:dateKey(d),label:dn[d.getDay()],isToday:i===0});}return days;}
function toggleHabitToday(id){const h=S.habits.find(x=>x.id===id);if(!h)return;const t=getTodayKey();const i=h.completedDates.indexOf(t);if(i>=0)h.completedDates.splice(i,1);else{h.completedDates.push(t);if(h.frozen){h.frozen=false;h.frozenUntil=null;}}recalcStreak(h);save();renderTracker();}
function recalcStreak(h){let s=0;const t=new Date();t.setHours(0,0,0,0);let d=new Date(t);if(!h.completedDates.includes(dateKey(d)))d.setDate(d.getDate()-1);while(true){const dk=dateKey(d);if(h.completedDates.includes(dk)){s++;d.setDate(d.getDate()-1);}else break;if(s>1000)break;}h.streak=s;if(s>(h.bestStreak||0))h.bestStreak=s;}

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
  c.innerHTML=renderTabBanner('Календарь','Все события в одном месте','calendar','calendar')+`<div class="goals-calendar"><div class="calendar-filters">${filters.map(f=>`<button class="cal-filter ${calendarFilter===f.key?'on':''}" data-cf="${f.key}">${f.label}</button>`).join('')}</div><div class="goals-cal-head"><div class="goals-cal-nav"><button onclick="changeGoalsMonth(-1)">‹</button></div><div class="goals-cal-title">${mn[m]} ${y}</div><div class="goals-cal-nav"><button onclick="changeGoalsMonth(1)">›</button></div></div><div class="goals-cal-weekdays"><div>Пн</div><div>Вт</div><div>Ср</div><div>Чт</div><div>Пт</div><div>Сб</div><div>Вс</div></div><div class="goals-cal-days">${dh}</div><div class="goals-cal-legend"><span><span class="cdot" style="background:#c47a5a"></span>Цель</span><span><span class="cdot" style="background:#5a6b4f"></span>Задача</span><span><span class="cdot" style="background:#8a9a7b"></span>Привычка</span><span><span class="cdot" style="background:#7a6b8a"></span>Дневник</span></div></div>`;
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
function renderPlan(){ if(curSub.plan==='tree')renderTree(); else if(curSub.plan==='tasks')renderTasks(); else if(curSub.plan==='tools')renderTools(); }

function renderTasks(){
  const c=document.getElementById('planTasksContent');if(!c)return;
  if(userPlan==='free' && S.tasks.length >= LIMITS_FREE.tasks){
    c.innerHTML=`<div class="limit-warning">${iconSvg('alertTriangle',16)} <strong>Лимит Free:</strong> максимум ${LIMITS_FREE.tasks} задач. Перейди на PRO для безлимита.</div>`;
    return;
  }
  let filtered=[...S.tasks];
  const taskFilter=window._taskFilter||'all';
  if(taskFilter==='done')filtered=filtered.filter(t=>t.done);
  else if(taskFilter==='active')filtered=filtered.filter(t=>!t.done);
  if(taskSectorFilter!=='all')filtered=filtered.filter(t=>{
    const g=S.goals.find(g=>g.id===t.goalId);
    return g && g.sect===taskSectorFilter;
  });
  const sorted=filtered.sort((a,b)=>{
    if(a.date&&b.date)return a.date.localeCompare(b.date);
    if(a.date)return -1;
    if(b.date)return 1;
    return b.createdAt-a.createdAt;
  });
  let html=`<div class="goal-tree">
  <div class="goal-tree-filters">
   <button class="goal-tree-filter ${taskFilter==='all'?'on':''}" onclick="window._taskFilter='all';renderTasks()">Все</button>
   <button class="goal-tree-filter ${taskFilter==='active'?'on':''}" onclick="window._taskFilter='active';renderTasks()">Активные</button>
   <button class="goal-tree-filter ${taskFilter==='done'?'on':''}" onclick="window._taskFilter='done';renderTasks()">✓ Выполненные</button>
  </div>
  <div class="goal-tree-filters" style="margin-top:8px">
   <button class="goal-tree-filter ${taskSectorFilter==='all'?'on':''}" onclick="taskSectorFilter='all';renderTasks()">Все сферы</button>
   ${SECTORS.map(s=>`<button class="goal-tree-filter ${taskSectorFilter===s.id?'on':''}" onclick="taskSectorFilter='${s.id}';renderTasks()" style="${taskSectorFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}">${s.n}</button>`).join('')}
  </div>`;
  if(sorted.length){
    html+=sorted.map(t=>{
      const g=S.goals.find(g=>g.id===t.goalId);
      const s=g?SECTORS.find(x=>x.id===g.sect):null;
      const sectIcon=s?ICONS[s.ic]:ICONS.target;
      const sectColor=s?SECTOR_COLORS[s.sect]||'#8a9a7b':'#8a9a7b';
      const qBadge=t.quadrant?`<span class="task-badge ${t.quadrant}">${t.quadrant==='do'?'Сделать':t.quadrant==='plan'?'Запланировать':t.quadrant==='delegate'?'Делегировать':'Удалить'}</span>`:'';
      const sg=t.subgoalId?(g?.subgoals||[]).find(sg=>sg.id===t.subgoalId):null;
      let hardBadge='';
      if(g && g.toolData && g.toolData.hard){
        const hc=['H','A','R','D'].filter(k=>g.toolData.hard[k]).length;
        const hp=Math.round((hc/4)*100);
        hardBadge=`<span class="task-hard-badge">${iconSvg('zap',10)} ${hp}%</span>`;
      }
      const sectName=s?s.n:'';
      return `<div class="goal-task ${t.done?'done':''}">
       <div class="goal-task-check ${t.done?'done':''}" onclick="toggleTask('${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div>
       <div class="goal-task-icon" style="background:${sectColor}20;color:${sectColor}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">${sectIcon}</svg></div>
       <div class="goal-task-body">
         <div class="goal-task-text" onclick="openEditTaskModal('${t.id}')">${t.text}${hardBadge}</div>
         ${g?`<div class="goal-task-goal"><span class="sect-dot" style="background:${sectColor}"></span><span class="sect-name">${sectName}</span> · ${g.text}${sg?' → '+sg.text:''}</div>`:''}
       </div>
       ${qBadge}
      </div>`;
    }).join('');
  } else {
    html+=`<div class="card empty"><div class="ic">${iconSvg('list',30)}</div><h3>Нет задач</h3><p>Добавь первую задачу</p><button class="btn sm" onclick="openAddTaskModal()">+ Добавить задачу</button></div>`;
  }
  html+=`</div><button class="btn" onclick="openAddTaskModal()" style="margin-top:10px">+ Добавить задачу</button>`;
  c.innerHTML=renderTabBanner('Задачи','Единый список дел','list','tasks')+`<div id="tasks-inner"></div>`;
  document.getElementById('tasks-inner').innerHTML=html;
}
window.openAddTaskModal=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новая задача</h3>
   <div class="modal-field"><label class="hint">Текст</label><input id="newTaskText" placeholder="Что нужно сделать?" style="margin-top:6px"></div>
   <div class="modal-field"><label class="hint">Дата (необязательно)</label><input id="newTaskDate" type="date" style="margin-top:6px"></div>
   <div class="modal-field"><label class="hint">Цель (необязательно)</label><select id="newTaskGoal" style="margin-top:6px" onchange="updateTaskSubgoalSelect()"><option value="">— не привязана —</option>${S.goals.map(g=>`<option value="${g.id}">${g.text}</option>`).join('')}</select></div>
   <div class="modal-field" id="taskSubgoalField" style="display:none"><label class="hint">Подцель (необязательно)</label><select id="newTaskSubgoal" style="margin-top:6px"><option value="">— без подцели —</option></select></div>
   <div class="modal-actions"><button class="btn" onclick="addTask()">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.updateTaskSubgoalSelect=()=>{
  const gid=document.getElementById('newTaskGoal').value;
  const field=document.getElementById('taskSubgoalField');
  const sel=document.getElementById('newTaskSubgoal');
  if(!gid){field.style.display='none';return;}
  const g=S.goals.find(x=>x.id===gid);
  const subs=g?.subgoals||[];
  if(subs.length===0){field.style.display='none';return;}
  field.style.display='block';
  sel.innerHTML='<option value="">— без подцели —</option>'+(g?.subgoals||[]).map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join('');
};
window.addTask=()=>{
  const t=document.getElementById('newTaskText').value.trim();if(!t){alert('Введи текст');return;}
  if(userPlan==='free' && S.tasks.length >= LIMITS_FREE.tasks){ showToast(`Лимит Free: максимум ${LIMITS_FREE.tasks} задач`); return; }
  S.tasks.push({id:'t'+Date.now(),text:t,date:document.getElementById('newTaskDate').value||null,goalId:document.getElementById('newTaskGoal').value||null,subgoalId:document.getElementById('newTaskSubgoal')?.value||null,quadrant:'',size:'',done:false,priority:'medium',createdAt:Date.now()});
  save();closeModal();renderTasks();
};
window.toggleTask=(id)=>{const t=S.tasks.find(x=>x.id===id);if(!t)return;t.done=!t.done;save();renderTasks();};

function renderTree(){
  const c=document.getElementById('planTreeContent');if(!c)return;
  if(!S.goals.length){c.innerHTML=`<div class="card empty"><div class="ic">${iconSvg('target',30)}</div><h3>Нет целей</h3><p>Добавь первую цель</p><button class="btn sm" onclick="openAddGoalModal()">+ Добавить цель</button></div>`;return;}
  let filtered=[...S.goals];
  if(treeFilter==='active_all')filtered=filtered.filter(g=>g.progress<100);
  else if(treeFilter==='hot')filtered=filtered.filter(g=>{const today=getTodayKey();return g.deadline&&g.deadline<today&&g.progress<100;});
  else if(treeFilter==='active')filtered=filtered.filter(g=>g.progress>0&&g.progress<100);
  else if(treeFilter==='stuck')filtered=filtered.filter(g=>g.progress===0&&(Date.now()-(g.createdAt||0))>30*864e5);
  else if(treeFilter==='done')filtered=filtered.filter(g=>g.progress>=100);
  if(treeSectorFilter!=='all')filtered=filtered.filter(g=>g.sect===treeSectorFilter);
  if(treeSort==='deadline')filtered.sort((a,b)=>{if(!a.deadline&&!b.deadline)return 0;if(!a.deadline)return 1;if(!b.deadline)return -1;return a.deadline.localeCompare(b.deadline);});
  else if(treeSort==='priority'){const ord={high:0,medium:1,low:2};filtered.sort((a,b)=>(ord[a.priority]||1)-(ord[b.priority]||1));}
  else if(treeSort==='sector')filtered.sort((a,b)=>(a.sect||'').localeCompare(b.sect||''));
  else if(treeSort==='progress')filtered.sort((a,b)=>(a.progress||0)-(b.progress||0));
  let html='<div class="goal-tree">';
  html+=`<div class="goal-tree-filters">
   <button class="goal-tree-filter ${treeFilter==='active_all'?'on':''}" onclick="treeFilter='active_all';renderTree()">Незавершённые</button>
   <button class="goal-tree-filter ${treeFilter==='all'?'on':''}" onclick="treeFilter='all';renderTree()">Все</button>
   <button class="goal-tree-filter ${treeFilter==='hot'?'on':''}" onclick="treeFilter='hot';renderTree()">Горящие</button>
   <button class="goal-tree-filter ${treeFilter==='active'?'on':''}" onclick="treeFilter='active';renderTree()">В работе</button>
   <button class="goal-tree-filter ${treeFilter==='stuck'?'on':''}" onclick="treeFilter='stuck';renderTree()">Без движения</button>
   <button class="goal-tree-filter ${treeFilter==='done'?'on':''}" onclick="treeFilter='done';renderTree()">Завершённые</button>
  </div>
  <div class="goal-tree-filters" style="margin-top:8px">
   <button class="goal-tree-filter ${treeSectorFilter==='all'?'on':''}" onclick="treeSectorFilter='all';renderTree()">Все сферы</button>
   ${SECTORS.map(s=>`<button class="goal-tree-filter ${treeSectorFilter===s.id?'on':''}" onclick="treeSectorFilter='${s.id}';renderTree()" style="${treeSectorFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}">${s.n}</button>`).join('')}
  </div>`;
  filtered.forEach(g=>{
    const s=SECTORS.find(x=>x.id===g.sect);
    const pr=g.progress||0;
    const tasks=S.tasks.filter(t=>t.goalId===g.id);
    const subs=g.subgoals||[];
    const open=S._treeOpen&&S._treeOpen[g.id];
    const sectClass='sect-'+g.sect;
    const prLabel=g.priority==='high'?'Высокий':g.priority==='low'?'Низкий':'Средний';
    const sectIcon=s?ICONS[s.ic]:ICONS.target;
    const completedClass=pr>=100?' completed':'';
    const completedMark=pr>=100?' ✓':'';
    const subgoalCounter=subs.length>0?`<span class="goal-subgoal-counter" onclick="event.stopPropagation();toggleGoalNode('${g.id}')">${iconSvg('layers',10)} ${subs.length}</span>`:'';
    html+=`<div class="goal-node root ${sectClass}"><div class="goal-node-head"><div class="goal-node-toggle ${open?'open':''}" onclick="toggleGoalNode('${g.id}')">${open?'−':'+'}</div><div class="goal-node-icon root"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor">${sectIcon}</svg></div><div class="goal-node-title${completedClass}" onclick="openEditGoalModal('${g.id}')">${g.text}${completedMark}</div>${subgoalCounter}<div class="goal-node-priority ${g.priority||'medium'}">${prLabel}</div><button class="goal-node-add" onclick="openAddGoalTask('${g.id}')" title="Добавить задачу">+</button><button class="goal-node-add" onclick="openAddSubgoalModal('${g.id}')" title="Добавить подцель">⊞</button></div><div class="goal-node-meta"><span>${s?s.n:''}</span><span>${pr}%</span>${g.deadline?`<span>до ${g.deadline}</span>`:''}${tasks.length?`<span>${tasks.filter(t=>t.done).length}/${tasks.length} задач</span>`:''}</div><div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${pr}%"></div></div>`;
    if(open){
      if(tasks.length){
        const sorted=[...tasks].sort((a,b)=>{
          const qo={do:0,plan:1,delegate:2,delete:3,'':4};
          return (qo[a.quadrant]||4)-(qo[b.quadrant]||4);
        });
        html+='<div class="goal-node-children">';
        sorted.forEach(t=>{
          html+=`<div class="goal-task ${t.done?'done':''}"><div class="goal-task-check ${t.done?'done':''}" onclick="toggleGoalTask('${g.id}','${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div><div class="goal-task-text" onclick="openEditGoalTask('${g.id}','${t.id}')">${t.text}</div><button class="goal-task-edit" onclick="openEditGoalTask('${g.id}','${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button></div>`;
        });
        html+='</div>';
      }
      if(subs.length){subs.forEach(sg=>{const so=S._treeOpen&&S._treeOpen['sg_'+sg.id];
        const sgCompleted=sg.progress>=100?' completed':'';
        const sgMark=sg.progress>=100?' ✓':'';
        html+=`<div class="goal-node sub"><div class="goal-node-head"><div class="goal-node-toggle ${so?'open':''}" onclick="toggleGoalNode('sg_${sg.id}')">${so?'−':'+'}</div><div class="goal-node-icon sub"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg></div><div class="goal-node-title${sgCompleted}" onclick="openEditSubgoalModal('${g.id}','${sg.id}')">${sg.text}${sgMark}</div><button class="goal-node-add" onclick="openAddSubgoalTask('${g.id}','${sg.id}')">+</button></div><div class="goal-node-progress"><div class="goal-node-progress-fill" style="width:${sg.progress||0}%"></div></div>`;if(so&&sg.tasks&&sg.tasks.length){html+='<div class="goal-node-children">';sg.tasks.forEach(t=>{html+=`<div class="goal-task ${t.done?'done':''}"><div class="goal-task-check ${t.done?'done':''}" onclick="toggleSubgoalTask('${g.id}','${sg.id}','${t.id}')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg></div><div class="goal-task-text">${t.text}</div></div>`;});html+='</div>';}html+='</div>';});}
      if(!tasks.length&&!subs.length)html+='<div style="padding:12px;text-align:center;color:var(--ink-soft);font-size:var(--font-caption)">Нет задач. Нажми "+" чтобы добавить задачу, или "⊞" чтобы добавить подцель.</div>';
    }
    html+='</div>';
  });
  html+='</div><button class="btn" onclick="openAddGoalModal()">+ Добавить цель</button>';
  c.innerHTML=renderTabBanner('Дерево целей','Твои цели и подцели','gitBranch','tree')+`<div id="tree-inner"></div>`;
  document.getElementById('tree-inner').innerHTML=html;
}
window.toggleGoalNode=id=>{if(!S._treeOpen)S._treeOpen={};S._treeOpen[id]=!S._treeOpen[id];save();renderTree();};

window.openAddSubgoalModal=(goalId)=>{
  const g=S.goals.find(x=>x.id===goalId);
  if(!g)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новая подцель</h3>
  <p class="hint" style="margin-bottom:14px">Для цели: <b>${g.text}</b></p>
  <div class="modal-field"><label class="hint">Текст подцели</label><input id="newSubgoalText" placeholder="Например: Пройти 3 урока" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Дедлайн (необязательно)</label><input id="newSubgoalDeadline" type="date" style="margin-top:6px"></div>
  <div class="modal-actions"><button class="btn" onclick="saveNewSubgoal('${goalId}')">Создать</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveNewSubgoal=(goalId)=>{
  const g=S.goals.find(x=>x.id===goalId);
  if(!g)return;
  const t=document.getElementById('newSubgoalText').value.trim();
  if(!t){alert('Введи текст подцели');return;}
  if(!g.subgoals)g.subgoals=[];
  g.subgoals.push({
    id:'sg'+Date.now(),
    text:t,
    deadline:document.getElementById('newSubgoalDeadline').value||null,
    progress:0,
    tasks:[]
  });
  recalcGoalProgress(goalId);
  save();closeModal();renderPlan();
};
window.openEditSubgoalModal=(goalId,subgoalId)=>{
  const g=S.goals.find(x=>x.id===goalId);
  if(!g)return;
  const sg=g.subgoals.find(x=>x.id===subgoalId);
  if(!sg)return;
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать подцель</h3>
  <div class="modal-field"><label class="hint">Текст</label><input id="editSubgoalText" value="${sg.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Дедлайн</label><input id="editSubgoalDeadline" type="date" value="${sg.deadline||''}" style="margin-top:6px"></div>
  <div class="modal-field"><label class="hint">Прогресс: <span id="editSubgoalProgressVal">${sg.progress||0}</span>%</label><input id="editSubgoalProgress" type="range" min="0" max="100" value="${sg.progress||0}" style="margin-top:6px;width:100%"></div>
  <div style="font-size:12px;color:var(--ink-soft);margin:10px 0">Задач: ${(sg.tasks||[]).length}</div>
  <div class="modal-actions">
    <button class="btn" onclick="saveEditSubgoal('${goalId}','${subgoalId}')">Сохранить</button>
    <button class="btn ghost" onclick="setSubgoalComplete('${goalId}','${subgoalId}')" style="width:auto">✓ Завершить</button>
    <button class="btn danger" onclick="deleteSubgoal('${goalId}','${subgoalId}')">Удалить</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
  document.getElementById('editSubgoalProgress').addEventListener('input',e=>{document.getElementById('editSubgoalProgressVal').textContent=e.target.value;});
};
window.saveEditSubgoal=(goalId,subgoalId)=>{
  const g=S.goals.find(x=>x.id===goalId);
  if(!g)return;
  const sg=g.subgoals.find(x=>x.id===subgoalId);
  if(!sg)return;
  const t=document.getElementById('editSubgoalText').value.trim();
  if(!t){alert('Введи текст');return;}
  sg.text=t;
  sg.deadline=document.getElementById('editSubgoalDeadline').value||null;
  sg.progress=parseInt(document.getElementById('editSubgoalProgress').value)||0;
  recalcGoalProgress(goalId);
  save();closeModal();renderPlan();
};
window.setSubgoalComplete=(goalId,subgoalId)=>{
  const g=S.goals.find(x=>x.id===goalId);
  if(!g)return;
  const sg=g.subgoals.find(x=>x.id===subgoalId);
  if(!sg)return;
  sg.progress=100;
  recalcGoalProgress(goalId);
  save();closeModal();renderPlan();
};
window.deleteSubgoal=(goalId,subgoalId)=>{
  if(!confirm('Удалить подцель и все её задачи?'))return;
  const g=S.goals.find(x=>x.id===goalId);
  if(!g)return;
  g.subgoals=g.subgoals.filter(x=>x.id!==subgoalId);
  recalcGoalProgress(goalId);
  save();closeModal();renderPlan();
};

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
  if(userPlan==='free' && S.goals.length >= LIMITS_FREE.goals){ showToast(`Лимит Free: максимум ${LIMITS_FREE.goals} целей`); return; }
  const gid='g'+Date.now();
  S.goals.push({id:gid,text:t,sect:document.getElementById('newGoalSect').value,deadline:document.getElementById('newGoalDeadline').value,criterion:document.getElementById('newGoalCriterion').value.trim(),progress:0,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null});
  recalcGoalPriority(gid);
  save();closeModal();renderPlan();
};
window.openEditGoalModal=id=>{
  const g=S.goals.find(x=>x.id===id);if(!g)return;
  const m=document.getElementById('modalContent');
  const subs=g.subgoals||[];
  const subsHtml=subs.length
    ? subs.map(sg=>`<div class="goal-subgoal-item" onclick="openEditSubgoalModal('${g.id}','${sg.id}')">
        <div class="goal-subgoal-text">${sg.text}</div>
        <div class="goal-subgoal-meta">
          <span>${sg.progress}%</span>
          ${sg.deadline?`<span>до ${sg.deadline}</span>`:''}
          <span>${(sg.tasks||[]).length} задач</span>
        </div>
        <div class="goal-subgoal-bar"><div class="goal-subgoal-bar-fill" style="width:${sg.progress}%"></div></div>
      </div>`).join('')
    : '<div style="font-size:13px;color:var(--ink-soft);text-align:center;padding:10px">Нет подцелей</div>';

  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Редактировать цель</h3>
   <div class="modal-field"><label class="hint">Текст</label><input id="editGoalText" value="${g.text.replace(/"/g,'&quot;')}" style="margin-top:6px"></div>
   <div class="modal-field"><label class="hint">Сфера</label><select id="editGoalSect" style="margin-top:6px">${SECTORS.map(s=>`<option value="${s.id}" ${s.id===g.sect?'selected':''}>${s.n}</option>`).join('')}</select></div>
   <div class="modal-field"><label class="hint">Дедлайн</label><div style="display:flex;gap:6px"><input id="editGoalDeadline" type="date" value="${g.deadline||''}" style="margin-top:6px;flex:1"><button class="btn-reset-date" onclick="document.getElementById('editGoalDeadline').value=''" style="margin-top:6px">Сбросить</button></div></div>
   <div class="modal-field"><label class="hint">Критерий</label><textarea id="editGoalCriterion" style="margin-top:6px">${g.criterion||''}</textarea></div>
   <div class="modal-field"><label class="hint">Прогресс: <span id="editGoalProgressVal">${g.progress||0}</span>%</label><input id="editGoalProgress" type="range" min="0" max="100" value="${g.progress||0}" style="margin-top:6px;width:100%"></div>
   <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line)">
     <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
       <label class="hint" style="margin:0;font-weight:600;text-transform:uppercase;letter-spacing:.06em">Подцели (${subs.length})</label>
       <button class="btn sm" onclick="openAddSubgoalModal('${g.id}');closeModal()" style="width:auto;padding:6px 12px">+ Подцель</button>
     </div>
     <div class="goal-subgoals-list">${subsHtml}</div>
   </div>
   <div class="modal-actions" style="margin-top:16px">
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
   <div class="modal-field"><label class="hint">Подцель</label><select id="editGoalTaskSubgoal" style="margin-top:6px"><option value="">— без подцели —</option>${(S.goals.find(g=>g.id===gid)?.subgoals||[]).map(sg=>`<option value="${sg.id}" ${t.subgoalId===sg.id?'selected':''}>${sg.text}</option>`).join('')}</select></div>
   <div class="modal-actions">
   <button class="btn" onclick="saveGoalTask('${gid}','${tid}')">Сохранить</button>
   <button class="btn danger" onclick="deleteGoalTask('${gid}','${tid}')">Удалить</button>
   </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.saveGoalTask=(gid,tid)=>{const t=S.tasks.find(x=>x.id===tid);if(!t)return;const txt=document.getElementById('editGoalTaskText').value.trim();if(!txt){alert('Введи текст');return;}t.text=txt;t.date=document.getElementById('editGoalTaskDeadline').value||null;t.goalId=document.getElementById('editGoalTaskGoal').value||null;t.subgoalId=document.getElementById('editGoalTaskSubgoal').value||null;recalcGoalPriority(gid);save();closeModal();renderPlan();};
window.deleteGoalTask=(gid,tid)=>{if(!confirm('Удалить?'))return;S.tasks=S.tasks.filter(t=>t.id!==tid);recalcGoalProgress(gid);save();closeModal();renderPlan();};
window.toggleGoalTask=(gid,tid)=>{const t=S.tasks.find(x=>x.id===tid);if(!t)return;t.done=!t.done;recalcGoalProgress(gid);recalcGoalPriority(gid);save();renderPlan();};
window.openAddSubgoalTask=(gid,sgid)=>{const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Новая задача в подцели</h3><div class="modal-field"><input id="subgoalTaskText" placeholder="Что нужно сделать?" style="margin-top:6px"></div><div class="modal-actions"><button class="btn" onclick="addSubgoalTask('${gid}','${sgid}')">Добавить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;document.getElementById('modalOverlay').classList.add('on');};
window.addSubgoalTask=(gid,sgid)=>{const g=S.goals.find(x=>x.id===gid);if(!g)return;const sg=g.subgoals.find(x=>x.id===sgid);if(!sg)return;const t=document.getElementById('subgoalTaskText').value.trim();if(!t)return;if(!sg.tasks)sg.tasks=[];sg.tasks.push({id:'sgt'+Date.now(),text:t,done:false});recalcSubgoalProgress(sg);recalcGoalProgress(gid);save();closeModal();renderPlan();};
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
  c.innerHTML=renderTabBanner('Инструменты','Мастера формулировки целей','checkSquare','tools')+`<div id="tools-inner"></div>`;
  document.getElementById('tools-inner').innerHTML=tools.map(t=>{const lk=!hasAccess(t.feature);return`<div class="test-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('${t.feature}')`:`openTool('${t.id}')`}"><div class="test-ic">${iconSvg(t.icon,24)}</div><div class="test-meta"><div class="test-title">${t.title}</div><div class="test-desc">${t.desc}</div>${t.res?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${t.res}</div>`:''}</div>${lk?'<span class="test-badge pro">PRO</span>':''}</div>`;}).join('');
}
function openTool(id){const tool=TOOLS.find(t=>t.id===id);if(!tool)return;if(!canView(tool)){showPaywallModal(tool.feature||'tools_pro');return;}if(id==='smart')return openSmart();if(id==='hard')return openHard();if(id==='eisenhower')return openEisenhower();if(id==='rule135')return open135Modal();if(id==='decompose')return openDecompose();}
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
    s.freeTaskIds.forEach(tid=>{const t=S.tasks.find(x=>x.id===tid);if(t){t.goalId=gid;}});
  } else {
    gid=s.linkedGoalId;
    if(!gid){alert('Выбери цель');return;}
    const g=S.goals.find(x=>x.id===gid);
    if(!g)return;
    const subs=s.subgoals.filter(sg=>sg.text.trim()).map(sg=>({id:'sg'+Date.now()+Math.random().toString(36).slice(2,6),text:sg.text.trim(),progress:0,tasks:(sg.tasks||[]).filter(t=>t.trim()).map(t=>({id:'sgt'+Date.now()+Math.random().toString(36).slice(2,6),text:t.trim(),done:false}))}));
    g.subgoals=subs;
    subs.forEach(sg=>{(sg.tasks||[]).forEach(t=>{S.tasks.push({id:t.id,text:t.text,goalId:gid,subgoalId:sg.id,date:null,quadrant:'',size:'',done:false,priority:'medium',createdAt:Date.now()});});});
    s.freeTaskIds.forEach(tid=>{const t=S.tasks.find(x=>x.id===tid);if(t){t.goalId=gid;}});
  }
  if(!S.toolsResults)S.toolsResults={};
  S.toolsResults.decompose={date:Date.now(),goal:s.goal,subgoals:s.subgoals};
  save();closeModal();alert('Сохранено');go('plan');
  if(curSub.plan==='tree') renderTree();
  else if(curSub.plan==='tasks') renderTasks();
};
window.open135Modal=()=>{
  const m=document.getElementById('modalContent');
  const today=getTodayKey();
  const dp=S.dayPlan&&S.dayPlan.date===today?S.dayPlan:{goalId:null,subgoalIds:[],taskIds:[]};
  const g=S.goals.find(x=>x.id===dp.goalId);
  const unTasks=S.tasks.filter(t=>!t.done&&t.date!==today);
  const subs=g?.subgoals||[];
  const subsHtml=(dp.subgoalIds||[]).map(sgid=>{
    const sg=subs.find(s=>s.id===sgid);
    return sg?`<span class="chip on" data-sg="${sgid}">${sg.text}<span onclick="remove135Subgoal('${sgid}')" style="margin-left:6px;cursor:pointer">✕</span></span>`:'';
  }).join('');
  const subsOptions=subs.length?subs.map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join(''):'<option value="">— нет подцелей —</option>';
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>План на сегодня (1-3-5)</h3>
  <div class="modal-field"><label class="hint">1 Цель дня</label>
    <select id="p135-goal" onchange="update135Subgoals()" style="margin-top:6px">
      <option value="">— Выбрать цель —</option>
      ${S.goals.map(x=>`<option value="${x.id}" ${dp.goalId===x.id?'selected':''}>${x.text}</option>`).join('')}
    </select></div>
  <div class="modal-field" id="p135-subgoal-field" style="${subs.length?'':'display:none'}">
    <label class="hint">3 Подцели</label>
    <div id="p135-subgoals" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${subsHtml}</div>
    <select id="p135-subgoal-select" onchange="add135Subgoal(this.value)" style="margin-top:6px">
      <option value="">+ Добавить подцель</option>
      ${subsOptions}
    </select></div>
  <div class="modal-field"><label class="hint">5 Задач</label>
    <div id="p135-tasks" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">
      ${(dp.taskIds||[]).map(tid=>{
        const t=S.tasks.find(x=>x.id===tid);
        return t?`<span class="chip on" data-t="${tid}">${t.text}<span onclick="remove135Task('${tid}')" style="margin-left:6px;cursor:pointer">✕</span></span>`:'';
      }).join('')}
    </div>
    <select id="p135-task-select" onchange="add135Task(this.value)" style="margin-top:6px">
      <option value="">+ Добавить задачу</option>
      ${unTasks.map(t=>`<option value="${t.id}">${t.text}</option>`).join('')}
    </select></div>
  <div class="modal-actions">
    <button class="btn" onclick="save135Plan()">Сохранить план</button>
    <button class="btn ghost" onclick="closeModal()">Отмена</button>
  </div>`;
  document.getElementById('modalOverlay').classList.add('on');
};
window.update135Subgoals=()=>{
  const gid=document.getElementById('p135-goal').value;
  const field=document.getElementById('p135-subgoal-field');
  const sel=document.getElementById('p135-subgoal-select');
  const list=document.getElementById('p135-subgoals');
  if(!gid){field.style.display='none';return;}
  const g=S.goals.find(x=>x.id===gid);
  const subs=g?.subgoals||[];
  if(subs.length===0){field.style.display='none';return;}
  field.style.display='block';
  sel.innerHTML='<option value="">+ Добавить подцель</option>'+subs.map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join('');
  list.innerHTML='';
};
window.renderP135Subgoals=()=>{const gid=document.getElementById('p135-goal').value;const g=S.goals.find(x=>x.id===gid);const sel=document.getElementById('p135-subgoal-select');if(sel)sel.innerHTML='<option value="">+ Добавить подцель</option>'+(g?.subgoals||[]).map(sg=>`<option value="${sg.id}">${sg.text}</option>`).join('');document.getElementById('p135-subgoals').innerHTML='';};
window.add135Subgoal=sgid=>{if(!sgid)return;const dp=S.dayPlan&&S.dayPlan.date===getTodayKey()?S.dayPlan:{date:getTodayKey(),goalId:document.getElementById('p135-goal').value,subgoalIds:[],taskIds:[]};if(!dp.subgoalIds.includes(sgid))dp.subgoalIds.push(sgid);S.dayPlan=dp;open135Modal();};
window.remove135Subgoal=sgid=>{if(S.dayPlan)S.dayPlan.subgoalIds=S.dayPlan.subgoalIds.filter(id=>id!==sgid);open135Modal();};
window.add135Task=tid=>{if(!tid)return;const dp=S.dayPlan&&S.dayPlan.date===getTodayKey()?S.dayPlan:{date:getTodayKey(),goalId:document.getElementById('p135-goal').value,subgoalIds:[],taskIds:[]};if(!dp.taskIds.includes(tid))dp.taskIds.push(tid);S.dayPlan=dp;open135Modal();};
window.remove135Task=tid=>{if(S.dayPlan)S.dayPlan.taskIds=S.dayPlan.taskIds.filter(id=>id!==tid);open135Modal();};
window.save135Plan=()=>{const gid=document.getElementById('p135-goal').value;S.dayPlan={date:getTodayKey(),goalId:gid||null,subgoalIds:S.dayPlan?.subgoalIds||[],taskIds:S.dayPlan?.taskIds||[]};S.dayPlan.taskIds.forEach(tid=>{const t=S.tasks.find(x=>x.id===tid);if(t)t.date=getTodayKey();});if(!S.toolsResults)S.toolsResults={};S.toolsResults.rule135={date:Date.now(),saveDate:getTodayKey(),goalId:gid||null,subgoalCount:S.dayPlan.subgoalIds.length,taskCount:S.dayPlan.taskIds.length};save();closeModal();renderFocus();};

// ===== РЕФЛЕКСИЯ =====
function renderReflection(){ if(curSub.reflection==='tests')renderTests(); else if(curSub.reflection==='analysis')renderAnalysis(); else if(curSub.reflection==='diary')renderDiary(); }
function renderTests(){
  const c=document.getElementById('reflectionTestsContent');if(!c)return;
  const r=S.testResults||{};const fd=d=>new Date(d).toLocaleDateString('ru-RU');
  let br='',hr='',rr='',hr2='';
  if(r.burnout){const l=BURNOUT_LEVELS.find(x=>r.burnout.score<=x.max);br=`Результат: <b style="color:${l.color}">${l.label}</b> · ${fd(r.burnout.date)}`;}
  if(r.hormone){const i=HORMONE_RESULTS.find(x=>x.label===r.hormone.label)||{};hr=`Результат: <b style="color:${i.color}">${r.hormone.label}</b> · ${fd(r.hormone.date)}`;}
  if(r.resource){const l=RESOURCE_LEVELS.find(x=>r.resource.score<=x.max);rr=`Результат: <b style="color:${l.color}">${l.label}</b> · ${fd(r.resource.date)}`;}
  if(r.health){const l=HEALTH_LEVELS.find(x=>r.health.score<=x.max);hr2=`Результат: <b style="color:${l.color}">${l.label}</b> · ${fd(r.health.date)}`;}
  c.innerHTML=renderTabBanner('Диагностика','Честный взгляд на своё состояние','checkSquare','tests')+`<div id="tests-inner"></div>`;
  document.getElementById('tests-inner').innerHTML=`
    <div class="test-card" onclick="startTest('burnout')"><div class="test-ic">${iconSvg('alertCircle',24)}</div><div class="test-meta"><div class="test-title">Тест на выгорание</div><div class="test-desc">10 вопросов · 3 минуты</div>${br?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${br}</div>`:''}</div></div>
    <div class="test-card ${!hasAccess('tests_hormone')?'locked':''}" onclick="${!hasAccess('tests_hormone')?`showPaywallModal('tests_pro')`:`startTest('hormone')`}"><div class="test-ic">${iconSvg('target',24)}</div><div class="test-meta"><div class="test-title">Тест на гормон</div><div class="test-desc">5 вопросов · какое топливо питает жизнь</div>${hr?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${hr}</div>`:''}</div>${!hasAccess('tests_hormone')?'<span class="test-badge pro">PRO</span>':''}</div>
    <div class="test-card ${!hasAccess('tests_resource')?'locked':''}" onclick="${!hasAccess('tests_resource')?`showPaywallModal('tests_pro')`:`startTest('resource')`}"><div class="test-ic">${iconSvg('heart',24)}</div><div class="test-meta"><div class="test-title">Тест на ресурс</div><div class="test-desc">8 вопросов · тело, эмоции, мышление, дух</div>${rr?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${rr}</div>`:''}</div>${!hasAccess('tests_resource')?'<span class="test-badge pro">PRO</span>':''}</div>
    <div class="test-card ${!hasAccess('tests_health')?'locked':''}" onclick="${!hasAccess('tests_health')?`showPaywallModal('tests_health')`:`startTest('health')`}"><div class="test-ic">${iconSvg('leaf',24)}</div><div class="test-meta"><div class="test-title">Тест на здоровье</div><div class="test-desc">5 вопросов · физическое и душевное состояние</div>${hr2?`<div style="font-size:var(--font-caption);color:var(--ink-soft);margin-top:6px">${hr2}</div>`:''}</div>${!hasAccess('tests_health')?'<span class="test-badge pro">PRO</span>':''}</div>`;
}
function renderAnalysis(){const c=document.getElementById('reflectionAnalysisContent');if(!c)return;c.innerHTML=renderTabBanner('Анализ','Разбор проблем и решений','edit','analysis')+`<div id="analysis-inner"></div>`;document.getElementById('analysis-inner').innerHTML=`<div class="test-card" onclick="openDescartesModal()"><div class="test-ic">${iconSvg('grid',24)}</div><div class="test-meta"><div class="test-title">Квадрат Декарта</div><div class="test-desc">Принятие решений через 4 вопроса</div></div></div><div class="test-card ${!hasAccess('analysis_why5')?'locked':''}" onclick="${!hasAccess('analysis_why5')?`showPaywallModal('analysis_why5')`:`openWhy5Modal()`}"><div class="test-ic">${iconSvg('search',24)}</div><div class="test-meta"><div class="test-title">5 Почему</div><div class="test-desc">Найди корневую причину</div></div>${!hasAccess('analysis_why5')?'<span class="test-badge pro">PRO</span>':''}</div>`;}
window.openDescartesModal=()=>{const tool=PRACTICES.find(t=>t.id==='descartes');const ex=(S.toolsResults&&S.toolsResults.descartes)||{};const m=document.getElementById('modalContent');const cm={green:{bg:'#eef5ee',b:'#8a9a7b',t:'#5a6b4f'},red:{bg:'#fbeee9',b:'#c47a5a',t:'#8a4a3a'},beige:{bg:'#f5f0e3',b:'#b89860',t:'#7a5a10'}};let bh=tool.blocks.map(b=>{const c=cm[b.color];return `<div class="descartes-block" style="background:${c.bg};border-color:${c.b}"><div class="descartes-block-label" style="color:${c.t}">${b.label}</div><div class="descartes-block-sublabel">${b.sublabel}</div><textarea id="tool-${b.key}" class="descartes-block-textarea">${ex[b.key]||''}</textarea></div>`;}).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p>${buildSourceSelect('descartes','problem',ex.linkedId||'',"selectToolSource('descartes','problem',this.value)")}<div class="descartes-topic"><div class="descartes-topic-label">ТЕМА</div><input id="tool-topic" value="${(ex.topic||'').replace(/"/g,'&quot;')}" placeholder="${tool.topic}"></div><div class="descartes-grid">${bh}</div><div class="modal-actions"><button class="btn" id="descartes-save-btn" onclick="saveDescartesModal()">Сохранить</button><button class="btn ghost" onclick="transferDescartesToGoal()">Создать цель</button></div>`;document.getElementById('modalOverlay').classList.add('on');};
window.saveDescartesModal=()=>{const tool=PRACTICES.find(t=>t.id==='descartes');const topic=document.getElementById('tool-topic').value.trim();const result={date:Date.now(),topic};const ss=document.getElementById('tool-source-descartes');if(ss&&ss.value){result.linkedId=ss.value;result.linkedType='problem';}tool.blocks.forEach(b=>{const el=document.getElementById('tool-'+b.key);result[b.key]=el?el.value.trim():'';});if(!topic){alert('Заполни тему');return;}if(!S.toolsResults)S.toolsResults={};S.toolsResults.descartes=result;if(result.linkedId)applyToolToLinked('descartes',result);save();closeModal();renderReflection();};
window.transferDescartesToGoal=()=>{const r=S.toolsResults&&S.toolsResults.descartes;if(!r||!r.topic){alert('Заполни Декарт');return;}S.goals.push({id:'g'+Date.now(),text:r.topic,sect:'grow',deadline:'',criterion:'',progress:0,priority:'medium',subgoals:[],toolData:{descartes:r},createdAt:Date.now(),completedAt:null});save();alert('Цель добавлена');closeModal();go('plan');document.querySelector('[data-s=tree]').click();};
window.openWhy5Modal=()=>{const tool=PRACTICES.find(t=>t.id==='why5');const ex=(S.toolsResults&&S.toolsResults.why5)||{};const m=document.getElementById('modalContent');const cols=['#c47a5a','#b89860','#7a9ab8','#7a6b8a','#5a6b4f','#8a5a5a'];let fh=tool.fields.map((f,i)=>`<div class="why5-field" style="border-left:4px solid ${cols[i]||'#8a9a7b'}"><label class="hint" style="color:${cols[i]};font-weight:600">${f.label}</label><div class="hint" style="font-size:11px;margin-bottom:6px">${f.hint}</div><textarea id="tool-${f.key}" class="why5-textarea" placeholder="${f.placeholder}">${ex[f.key]||''}</textarea></div>`).join('');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>${tool.title}</h3><p class="hint" style="margin-bottom:14px">${tool.desc}</p>${buildSourceSelect('why5','problem',ex.linkedId||'',"selectToolSource('why5','problem',this.value)")}<div class="modal-field"><label class="hint">Проблема</label><textarea id="tool-problem" class="why5-textarea" placeholder="Что случилось?">${ex.problem||''}</textarea></div>${fh}<div class="modal-actions"><button class="btn" id="why5-save-btn" onclick="saveWhy5Modal()">Сохранить</button><button class="btn ghost" onclick="transferWhy5ToGoal()">Создать цель из корня</button></div>`;document.getElementById('modalOverlay').classList.add('on');};
window.saveWhy5Modal=()=>{const tool=PRACTICES.find(t=>t.id==='why5');const result={date:Date.now()};const ss=document.getElementById('tool-source-why5');if(ss&&ss.value){result.linkedId=ss.value;result.linkedType='problem';}let af=true;tool.fields.forEach(f=>{const el=document.getElementById('tool-'+f.key);const v=el?el.value.trim():'';if(!v)af=false;result[f.key]=v;});if(!af){if(!confirm('Не все поля заполнены. Сохранить?'))return;}if(!S.toolsResults)S.toolsResults={};S.toolsResults.why5=result;if(result.linkedId)applyToolToLinked('why5',result);save();closeModal();renderReflection();};
window.transferWhy5ToGoal=()=>{const r=S.toolsResults&&S.toolsResults.why5;if(!r||!r.why5){alert('Заполни 5 Почему');return;}S.goals.push({id:'g'+Date.now(),text:'Решить: '+r.why5,sect:'grow',deadline:'',criterion:'',progress:0,priority:'high',subgoals:[],toolData:{why5:r},createdAt:Date.now(),completedAt:null});save();alert('Цель создана');closeModal();go('plan');document.querySelector('[data-s=tree]').click();};

function renderDiary(){
  const c=document.getElementById('reflectionDiaryContent');if(!c)return;
  if(userPlan==='free' && S.diary.length >= LIMITS_FREE.diary){
    c.innerHTML=`<div class="limit-warning">${iconSvg('alertTriangle',16)} <strong>Лимит Free:</strong> максимум ${LIMITS_FREE.diary} записей. Перейди на PRO для безлимита.</div>`;
    return;
  }
  const last7=Array.from({length:7},(_,i)=>getDayKey(-i)).reverse();
  const d7=S.diary.filter(e=>last7.includes(dateKey(new Date(e.date))));
  const moods=d7.map(e=>e.mood).filter(Boolean);
  const avg=moods.length?(moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1):'—';
  const analyzed=S.diary.filter(e=>e.problemAnalysis).length;
  const topWords=getFrequentWords(3);
  const spark=last7.map(dk=>{const e=S.diary.find(x=>dateKey(new Date(x.date))===dk);return e&&e.mood?e.mood:0;});
  const sparkHtml=spark.map(m=>`<div class="bar" style="height:${(m/10)*100}%;background:${getMoodColor(m)}"></div>`).join('');

  c.innerHTML=renderTabBanner('Дневник','Твои инсайты и рефлексия','edit','diary')+`
  <div class="diary-stats"><div class="diary-stats-grid"><div class="diary-stat"><div class="num">${d7.length}/7</div><div class="lbl">Ритм</div></div><div class="diary-stat"><div class="num">${avg}</div><div class="lbl">Настроение</div><div class="sparkline">${sparkHtml}</div></div><div class="diary-stat"><div class="num">${analyzed}</div><div class="lbl">Разобрано</div></div><div class="diary-stat"><div class="num" style="color:var(--energy-soft)">${topWords.length?topWords.map(w=>w.word).join(', '):'—'}</div><div class="lbl">${topWords.length?topWords[0].count+' раз':'частых слов'}</div></div></div><button class="diary-summary-btn" onclick="openSummaryScreen()">${iconSvg('barChart',18)} Подвести итог</button></div>
  <button class="btn" onclick="openNewDiaryEntryModal()" style="margin-bottom:14px">+ Новая запись</button>
  <div class="sec"><div id="diary-list"></div></div>`;
  renderDiaryList();
}

window.openNewDiaryEntryModal=()=>{
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Новая запись</h3>
  <div class="diary-field"><label>Инсайты</label><textarea id="diary-insights" placeholder="Что я поняла сегодня..."></textarea></div>
  <div class="diary-field"><label>Проблемы / тревоги</label><textarea id="diary-problems" placeholder="Что беспокоит..."></textarea></div>
  <div class="diary-field"><label>Благодарности</label><textarea id="diary-gratitude" placeholder="За что благодарна..."></textarea></div>
  <div class="diary-field"><label>Награды себе</label><textarea id="diary-rewards" placeholder="Чем порадовала..."></textarea></div>
  <div class="diary-field"><label>Настроение</label><div class="diary-mood" id="diary-mood">${[1,2,3,4,5,6,7,8,9,10].map(n=>`<button class="${getMoodClass(n)}" data-mood="${n}">${n}</button>`).join('')}</div></div>
  <div class="modal-actions"><button class="btn" onclick="saveDiaryEntryFromModal()">Сохранить</button><button class="btn ghost" onclick="closeModal()">Отмена</button></div>`;
  document.getElementById('modalOverlay').classList.add('on');
  m.querySelectorAll('#diary-mood button').forEach(b=>b.onclick=()=>{m.querySelectorAll('#diary-mood button').forEach(x=>x.classList.remove('on'));b.classList.add('on');});
};
window.saveDiaryEntryFromModal=()=>{
  const ins=document.getElementById('diary-insights').value.trim();
  const pr=document.getElementById('diary-problems').value.trim();
  const gr=document.getElementById('diary-gratitude').value.trim();
  const rw=document.getElementById('diary-rewards').value.trim();
  const mb=document.querySelector('#diary-mood button.on');
  const mood=mb?parseInt(mb.dataset.mood):null;
  if(!ins&&!pr&&!gr&&!rw){alert('Заполни хотя бы одно поле');return;}
  S.diary.push({id:'d'+Date.now(),date:Date.now(),insights:ins,problems:pr,gratitude:gr,rewards:rw,mood,problemAnalysis:null,createdAt:Date.now()});
  save();closeModal();renderDiary();
};

function renderDiaryList(){const l=document.getElementById('diary-list');if(!l)return;if(!S.diary.length){l.innerHTML='<div class="card empty"><h3>Пока пусто</h3><p>Запиши первый инсайт</p></div>';return;}l.innerHTML=S.diary.slice().reverse().map(e=>{const mh=e.mood?`<div class="diary-entry-mood ${getMoodClass(e.mood)}">${e.mood}</div>`:'';const ah=e.problemAnalysis?`<div class="diary-entry-analysis"><div class="diary-entry-block-title">${iconSvg('paperclip',14)} Разобрано через ${e.problemAnalysis.tool==='descartes'?'Декарта':'5 Почему'}</div><div class="diary-entry-block-text">${e.problemAnalysis.summary||''}</div></div>`:'';return `<div class="diary-entry ${e.mood?getMoodClass(e.mood):''}"><div class="diary-entry-header"><div class="diary-entry-date">${new Date(e.date).toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'})}</div>${mh}</div>${e.insights?`<div class="diary-entry-body"><strong>Инсайты:</strong> ${e.insights}</div>`:''}${e.problems?`<div class="diary-entry-problems"><div class="diary-entry-block-title">${iconSvg('alertCircle',14)} Проблемы</div><div class="diary-entry-block-text">${e.problems}</div></div>`:''}${e.gratitude?`<div class="diary-entry-block"><div class="diary-entry-block-title">${iconSvg('heart',14)} Благодарности</div><div class="diary-entry-block-text">${e.gratitude}</div></div>`:''}${e.rewards?`<div class="diary-entry-block"><div class="diary-entry-block-title">${iconSvg('star',14)} Награды</div><div class="diary-entry-block-text">${e.rewards}</div></div>`:''}${ah}<div class="diary-entry-footer">${e.problems?`<button class="btn-analysis" onclick="analyzeProblem('${e.id}')">${iconSvg('search',12)} Разобрать</button>`:''}<button class="btn-edit" onclick="openEditDiaryEntry('${e.id}')">${iconSvg('edit',12)} Редактировать</button><button class="btn-del" onclick="deleteDiaryEntry('${e.id}')">Удалить</button></div></div>`;}).join('');}
window.deleteDiaryEntry=id=>{if(!confirm('Удалить?'))return;S.diary=S.diary.filter(e=>e.id!==id);save();renderDiary();};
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
window.openSummaryScreen=()=>{const period=diarySummaryPeriod;const now=Date.now();const cut=period==='week'?7*864e5:period==='month'?30*864e5:90*864e5;const entries=S.diary.filter(e=>(now-e.date)<cut);const moods=entries.map(e=>e.mood).filter(Boolean);const avg=moods.length?(moods.reduce((a,b)=>a+b,0)/moods.length).toFixed(1):'—';const topWords=getFrequentWords(3);const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><h3>Итог за ${period==='week'?'неделю':period==='month'?'месяц':'квартал'}</h3><div class="summary-period-switch" style="margin-top:14px"><button class="${period==='week'?'on':''}" onclick="diarySummaryPeriod='week';openSummaryScreen()">Неделя</button><button class="${period==='month'?'on':''}" onclick="diarySummaryPeriod='month';openSummaryScreen()">Месяц</button><button class="${period==='quarter'?'on':''}" onclick="diarySummaryPeriod='quarter';openSummaryScreen()">Квартал</button></div>${entries.length?`<div class="summary-chart"><h4>Настроение</h4><div class="chart-area">${entries.slice(-14).map(e=>`<div class="bar" style="height:${(e.mood||0)*10}%;background:${getMoodColor(e.mood)}"></div>`).join('')}</div><div style="text-align:center;margin-top:8px;font-size:24px;font-weight:700;color:var(--accent-soft)">${avg}</div></div><div class="summary-word"><h4>Частые слова</h4><div class="word">${topWords.length?topWords.map(w=>w.word).join(' · '):'—'}</div><div class="freq">${topWords.length?topWords[0].count+' раз':'нет данных'}</div></div><div class="summary-section"><h4>Инсайты</h4><ul>${entries.filter(e=>e.insights).map(e=>`<li>${e.insights}</li>`).join('')||'<li>Нет</li>'}</ul></div><div class="summary-section"><h4>Благодарности</h4><ul>${entries.filter(e=>e.gratitude).map(e=>`<li>${e.gratitude}</li>`).join('')||'<li>Нет</li>'}</ul></div>`:'<div class="card empty"><p>Нет записей за период</p></div>'}<button class="btn" onclick="closeModal()" style="margin-top:8px">Закрыть</button>`;document.getElementById('modalOverlay').classList.add('on');};

// ===== ТЕСТЫ =====
function startTest(id){if(!hasAccess('tests_'+id)){showPaywallModal('tests_'+id);return;}currentTest=id;currentQuestion=0;testAnswers=[];renderTestQuestion();}
function renderTestQuestion(){let q,total;if(currentTest==='burnout'){q=BURNOUT_QUESTIONS[currentQuestion];total=BURNOUT_QUESTIONS.length;}else if(currentTest==='hormone'){q=HORMONE_QUESTIONS[currentQuestion];total=HORMONE_QUESTIONS.length;}else if(currentTest==='health'){q=HEALTH_QUESTIONS[currentQuestion];total=HEALTH_QUESTIONS.length;}else{q=RESOURCE_QUESTIONS[currentQuestion];total=RESOURCE_QUESTIONS.length;}const pct=(currentQuestion/total)*100;const sel=testAnswers[currentQuestion];const tt={burnout:'Выгорание',hormone:'Гормон',resource:'Ресурс',health:'Здоровье'};document.getElementById('guideTopTitle').textContent=tt[currentTest]||'Тест';document.getElementById('guideBody').innerHTML=`<div class="test-screen"><div class="test-progress"><div class="test-progress-fill" style="width:${pct}%"></div></div><div class="test-qnum">Вопрос ${currentQuestion+1} из ${total}</div><div class="test-qtext">${q.q}</div><div class="test-options">${q.opts.map((o,i)=>`<div class="test-option ${sel===i?'selected':''}" onclick="answerQuestion(${i})">${o.t}</div>`).join('')}</div><div class="test-nav">${currentQuestion>0?'<button class="btn outline" onclick="prevQuestion()">← Назад</button>':'<div style="flex:1"></div>'}<button class="btn" onclick="nextQuestion()" ${sel===undefined?'disabled style="opacity:.5"':''}>${currentQuestion===total-1?'Завершить':'Далее →'}</button></div></div>`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;}
function answerQuestion(i){testAnswers[currentQuestion]=i;renderTestQuestion();}
function nextQuestion(){if(testAnswers[currentQuestion]===undefined)return;let total;if(currentTest==='burnout')total=BURNOUT_QUESTIONS.length;else if(currentTest==='hormone')total=HORMONE_QUESTIONS.length;else if(currentTest==='health')total=HEALTH_QUESTIONS.length;else total=RESOURCE_QUESTIONS.length;if(currentQuestion<total-1){currentQuestion++;renderTestQuestion();}else finishTest();}
function prevQuestion(){if(currentQuestion>0){currentQuestion--;renderTestQuestion();}}
function renderTestHistoryBlock(){const titles={burnout:'Выгорание',hormone:'Гормон',resource:'Ресурс',health:'Здоровье'};return Object.keys(S.testResults||{}).map(k=>{const r=S.testResults[k];let st='';if(k==='burnout'){const l=BURNOUT_LEVELS.find(x=>r.score<=x.max);st=`${r.score}/30 · ${l.label}`;}else if(k==='hormone')st=r.label;else if(k==='resource'){const l=RESOURCE_LEVELS.find(x=>r.score<=x.max);st=`${r.score}/24 · ${l.label}`;}else if(k==='health'){const l=HEALTH_LEVELS.find(x=>r.score<=x.max);st=`${r.score}/15 · ${l.label}`;}return `<div class="test-history-item"><span>${titles[k]||k} · ${new Date(r.date).toLocaleDateString('ru-RU')}</span><span class="score">${st}</span></div>`;}).join('');}
function finishTest(){
  if(currentTest==='burnout'){
    let s=0;testAnswers.forEach((a,i)=>{s+=BURNOUT_QUESTIONS[i].opts[a].s;});
    const l=BURNOUT_LEVELS.find(x=>s<=x.max);
    if(!S.testResults)S.testResults={};
    S.testResults.burnout={score:s,date:Date.now(),level:l.label};
    save();
    document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${l.color}22;color:${l.color}">${iconSvg(l.icon,40)}</div><div class="test-result-level" style="color:${l.color}">${l.label}</div><div class="test-result-score">${s} из 30</div><div class="test-result-desc">${l.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${l.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('burnout')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;
    document.getElementById('guideOverlay').scrollTop=0;
  } else if(currentTest==='hormone'){
    const tot={dopamine:0,serotonin:0,oxytocin:0,cortisol:0,adrenaline:0};
    testAnswers.forEach((a,i)=>{const sc=HORMONE_QUESTIONS[i].opts[a].scores;Object.keys(sc).forEach(k=>{tot[k]+=sc[k];});});
    const dom=Object.entries(tot).sort((a,b)=>b[1]-a[1])[0][0];
    const res=HORMONE_RESULTS.find(r=>r.hormone===dom);
    if(!S.testResults)S.testResults={};
    S.testResults.hormone={dominant:dom,scores:tot,date:Date.now(),label:res.label};
    save();
    document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${res.color}22;color:${res.color}">${iconSvg(res.icon,40)}</div><div class="test-result-level" style="color:${res.color}">${res.label}</div><div class="test-result-desc">${res.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${res.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('hormone')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;
    document.getElementById('guideOverlay').scrollTop=0;
  } else if(currentTest==='health'){
    let s=0;testAnswers.forEach((a,i)=>{s+=HEALTH_QUESTIONS[i].opts[a].s;});
    const l=HEALTH_LEVELS.find(x=>s<=x.max);
    if(!S.testResults)S.testResults={};
    S.testResults.health={score:s,date:Date.now(),level:l.label};
    save();
    document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${l.color}22;color:${l.color}">${iconSvg(l.icon,40)}</div><div class="test-result-level" style="color:${l.color}">${l.label}</div><div class="test-result-score">${s} из 15</div><div class="test-result-desc">${l.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${l.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('health')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;
    document.getElementById('guideOverlay').scrollTop=0;
  } else {
    let s=0;testAnswers.forEach((a,i)=>{s+=RESOURCE_QUESTIONS[i].opts[a].s;});
    const l=RESOURCE_LEVELS.find(x=>s<=x.max);
    if(!S.testResults)S.testResults={};
    S.testResults.resource={score:s,date:Date.now(),level:l.label};
    save();
    document.getElementById('guideBody').innerHTML=`<div class="test-result"><div class="test-result-icon" style="background:${l.color}22;color:${l.color}">${iconSvg(l.icon,40)}</div><div class="test-result-level" style="color:${l.color}">${l.label}</div><div class="test-result-score">${s} из 24</div><div class="test-result-desc">${l.desc}</div><div class="test-result-tips"><h4>Что поможет</h4><ul>${l.tips.map(t=>`<li>${t}</li>`).join('')}</ul></div><div class="test-history"><h4>История тестов</h4>${renderTestHistoryBlock()}</div><div class="modal-actions"><button class="btn" onclick="startTest('resource')">Ещё раз</button><button class="btn ghost" onclick="closeGuide()">Закрыть</button></div></div>`;
    document.getElementById('guideOverlay').scrollTop=0;
  }
}
function closeGuide(){document.getElementById('guideOverlay').classList.remove('on');currentQuest=null;currentTest=null;}

// ===== ПРОГРАММЫ =====
function renderPrograms(){ if(curSub.programs==='quests')renderQuests(); else if(curSub.programs==='modules')renderModules(); else if(curSub.programs==='practices')renderPractices(); }
function questDone(q){const p=S.questProgress[q.id]||{};return q.steps.filter(st=>p[st.num]).length;}
function renderQuests(){
  const c=document.getElementById('progQuests');
  const cards=QUESTS.map(q=>{
    const lk=!canView(q);
    const dn=questDone(q);
    const pct=Math.round(dn/q.steps.length*100);
    const shortDesc=truncateWords(q.description,60);
    return `<div class="quest-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('program')`:`openQuest('${q.id}')`}"><div class="quest-ic">${ROUTE_ICON}</div><div class="quest-meta"><div class="quest-title">${q.title}</div><div class="quest-desc">${shortDesc}</div><div class="quest-steps-count">${dn} из ${q.steps.length}</div><div class="quest-progress"><div class="quest-progress-fill" style="width:${pct}%"></div></div></div>${lk?'<span class="quest-badge pro">PRO</span>':''}</div>`;
  }).join('');
  c.innerHTML=renderTabBanner('Квесты','Пошаговые маршруты задач','route','quests')+`<div id="quests-inner"></div>`;
  document.getElementById('quests-inner').innerHTML=cards;
}
function openQuest(id){const q=QUESTS.find(x=>x.id===id);if(!q)return;if(!canView(q)){showPaywallModal('program');return;}currentQuest=id;document.getElementById('guideTopTitle').textContent='Квест';const p=S.questProgress[id]||{};const sh=q.steps.map(st=>{const dn=!!p[st.num];return `<div class="guide-step ${dn?'qstep-done':''}"><div class="qstep-check ${dn?'done':''}" data-qstep="${st.num}">${dn?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" style="stroke:#fff"><path d="M20 6L9 17l-5-5"/></svg>':st.num}</div><div class="guide-step-body"><div class="guide-step-title">${st.title}</div><div class="guide-step-text">${st.task}</div></div></div>`;}).join('');const dn=questDone(q);
document.getElementById('guideBody').innerHTML=`<div class="guide-hero"><div class="guide-hero-top"><span class="guide-hero-cat">Квест</span><span class="guide-hero-time">${dn} из ${q.steps.length}</span></div><div class="guide-hero-ic">${ROUTE_ICON}</div><h2>${q.title}</h2><p>${q.description}</p></div><div class="guide-section-title">Шаги</div>${sh}`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;document.querySelectorAll('#guideBody .qstep-check').forEach(el=>el.onclick=()=>toggleQuestStep(id,parseInt(el.dataset.qstep)));}
function toggleQuestStep(qid,num){if(!S.questProgress)S.questProgress={};const p=S.questProgress[qid]=S.questProgress[qid]||{};p[num]=!p[num];save();if(currentQuest===qid)openQuest(qid);renderQuests();}

function renderModules(){
  const c=document.getElementById('progModules');
  const cards=MODULES.map(m=>{
    const lbl=m.isLibrary?iconSvg('bookOpen',20):m.n;
    return `<div class="module-item" onclick="openModule('${m.n}')"><div class="module-num">${lbl}</div><div class="module-info"><div class="module-title">${m.t}</div><div class="module-desc">${m.d}</div></div></div>`;
  }).join('');
  c.innerHTML=renderTabBanner('Модули','Большие темы программы наставника','bookOpen','modules')+`<div id="modules-inner"></div>`;
  document.getElementById('modules-inner').innerHTML=cards;
}

function openModule(n){
  const nn=parseInt(n,10);
  const m=MODULES.find(x=>x.n===nn);
  if(!m)return;
  document.getElementById('guideTopTitle').textContent='Модуль';
  const hl=!!m.link;
  let ob='';
  if(hl){
    if(m.n===1){
      ob=`<button class="guide-cta" onclick="window.open('${m.link}','_blank')">${iconSvg('arrowRight',18)} Перейти на платформу</button>`;
    } else if(isPremium()){
      ob=`<button class="guide-cta" onclick="window.open('${m.link}','_blank')">${iconSvg('arrowRight',18)} Перейти на платформу</button>`;
    } else {
      ob=`<button class="guide-cta" onclick="event.stopPropagation();showPlatformAccessModal()" style="background:var(--line);color:var(--ink-soft)">${iconSvg('lock',18)} Перейти на платформу (Premium)</button>`;
    }
  } else {
    ob=`<div class="card empty" style="margin-top:8px"><h3>Модуль готовится</h3></div>`;
  }
  const rb=hl?`<div class="reg-box"><div class="reg-box-title">Как открыть модуль</div><div class="reg-step"><span class="rn">1</span><span>Нажми «Перейти на платформу».</span></div><div class="reg-step"><span class="rn">2</span><span>Введи логин и пароль от своего Yandex-аккаунта на платформе, пройди верификацию и читай материалы.</span></div><div class="reg-step"><span class="rn">3</span><span>Если ты не регистрировалась на Платформе или доступ не открылся, или открылась пустая страница — напиши на почту <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft)">romanistka.secret@yandex.ru</a> фразу: «Хочу доступ к Платформе».</span></div></div>`:'';
  let contentHtml=`<div class="guide-section-title">О модуле</div><div class="guide-step"><div class="guide-step-body"><div class="guide-step-text" style="margin-bottom:0">${m.text}</div></div></div>`;
  if(m.n>=1 && m.n<=3 && m.linked){
    contentHtml+=getModuleLinkedButtons(m);
  }
  if(m.n>=2 && m.n<=15){
    contentHtml+=renderModuleTopicsGeneric(m);
  }
  if(m.n>=4 && m.n<=15 && m.sector){
    const sectorTips=TIPS.filter(t=>t.sector===m.sector && (t.isFree || isAdmin() || canView(t)));
    const sectorGuides=GUIDES.filter(g=>g.sector===m.sector && (g.isFree || isAdmin() || canView(g)));
    if(sectorTips.length || sectorGuides.length){
      contentHtml+=`<div class="guide-section-title">${iconSvg('bookOpen',18)} Материалы по сфере</div>`;
      if(sectorTips.length){
        contentHtml+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('bulb',20)}</div><div class="module-linked-info"><div class="module-linked-title">Советы по сфере</div><div class="module-linked-desc">${sectorTips.length} практик</div></div><button class="module-linked-btn" onclick="closeGuide();go('base');curSub.base='tips';tipFilter='${m.sector}';show()">Читать советы</button></div>`;
      }
      if(sectorGuides.length){
        contentHtml+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('bookOpen',20)}</div><div class="module-linked-info"><div class="module-linked-title">Гайды по сфере</div><div class="module-linked-desc">${sectorGuides.length} инструкций</div></div><button class="module-linked-btn" onclick="closeGuide();go('base');curSub.base='guides';guideFilter='${m.sector}';show()">Читать гайды</button></div>`;
      }
    }
  }
  if(m.n!==1 && !isPremium()){
    contentHtml+=`<div class="module-teaser"><div style="font-size:var(--font-caption-sm);color:var(--ink-soft);margin-bottom:10px">🔒 Полный контент модуля доступен в Premium</div><button class="module-premium-btn" onclick="event.stopPropagation();showUpgradeModal()">Открыть Premium</button></div>`;
  }
  document.getElementById('guideBody').innerHTML=`<div class="guide-hero"><div class="guide-hero-top"><span class="guide-hero-cat">${m.isLibrary?'Материалы':'Модуль '+m.n}</span><span class="guide-hero-time">Тема</span></div><h2>${m.t}</h2><p>${m.d}</p></div>${contentHtml}${rb}${ob}`;
  document.getElementById('guideOverlay').classList.add('on');
  document.getElementById('guideOverlay').scrollTop=0;
}

function getModuleLinkedButtons(m){
  if(!m.linked) return '';
  let html='';
  if(m.linked.quests && m.linked.quests.length){
    m.linked.quests.forEach(qid=>{
      const q=QUESTS.find(x=>x.id===qid);
      if(!q) return;
      const hasAccess = q.isFree || isPro();
      const btnClass = hasAccess ? '' : 'locked';
      const btnOnclick = hasAccess ? `onclick="closeGuide();go('programs');curSub.programs='quests';show();openQuest('${qid}')"` : `onclick="showPaywallModal('program')"`;
      html+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('route',20)}</div><div class="module-linked-info"><div class="module-linked-title">Квест «${q.title}»</div><div class="module-linked-desc">${truncateWords(q.description,50)}</div></div><button class="module-linked-btn ${btnClass}" ${btnOnclick}>${hasAccess?'Начать квест':iconSvg('lock',12)+' PRO'}</button></div>`;
    });
  }
  if(m.linked.tools && m.linked.tools.length){
    m.linked.tools.forEach(tid=>{
      const tool=TOOLS.find(t=>t.id===tid);
      if(!tool) return;
      const hasAccess = tool.isFree || isPro();
      const btnClass = hasAccess ? '' : 'locked';
      const btnOnclick = hasAccess ? `onclick="closeGuide();go('plan');curSub.plan='tools';show();openTool('${tid}')"` : `onclick="showPaywallModal('${tool.feature}')"`;
      html+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('wrench',20)}</div><div class="module-linked-info"><div class="module-linked-title">${tool.title}</div><div class="module-linked-desc">${tool.desc}</div></div><button class="module-linked-btn ${btnClass}" ${btnOnclick}>${hasAccess?'Открыть':iconSvg('lock',12)+' PRO'}</button></div>`;
    });
  }
  if(m.linked.tests && m.linked.tests.length){
    m.linked.tests.forEach(tid=>{
      const testName = tid==='burnout'?'Тест на выгорание':tid==='hormone'?'Тест на гормон':tid==='health'?'Тест на здоровье':'Тест на ресурс';
      const hasAccess = (tid==='burnout' || tid==='health') || isPro();
      const btnClass = hasAccess ? '' : 'locked';
      const btnOnclick = hasAccess ? `onclick="closeGuide();go('reflection');curSub.reflection='tests';show();startTest('${tid}')"` : `onclick="showPaywallModal('tests_pro')"`;
      html+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('barChart',20)}</div><div class="module-linked-info"><div class="module-linked-title">${testName}</div><div class="module-linked-desc">Определи свой стартовый уровень</div></div><button class="module-linked-btn ${btnClass}" ${btnOnclick}>${hasAccess?'Пройти тест':iconSvg('lock',12)+' PRO'}</button></div>`;
    });
  }
  if(m.linked.guides && m.linked.guides.length){
    m.linked.guides.forEach(gid=>{
      const g=GUIDES.find(x=>x.id===gid);
      if(!g) return;
      const hasAccess = g.isFree || isPro();
      const btnClass = hasAccess ? '' : 'locked';
      const btnOnclick = hasAccess ? `onclick="closeGuide();go('base');curSub.base='guides';show();openGuide('${gid}')"` : `onclick="showPaywallModal('base')"`;
      html+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('bookOpen',20)}</div><div class="module-linked-info"><div class="module-linked-title">${g.title}</div><div class="module-linked-desc">${g.description}</div></div><button class="module-linked-btn ${btnClass}" ${btnOnclick}>${hasAccess?'Читать':iconSvg('lock',12)+' PRO'}</button></div>`;
    });
  }
  if(m.linked.tips && m.linked.tips.length){
    const visibleTips = m.linked.tips.filter(tid=>{
      const t=TIPS.find(x=>x.id===tid);
      return t && (t.isFree || isAdmin() || canView(t));
    });
    if(visibleTips.length){
      html+=`<div class="module-linked-card"><div class="module-linked-icon">${iconSvg('bulb',20)}</div><div class="module-linked-info"><div class="module-linked-title">Советы по теме</div><div class="module-linked-desc">${visibleTips.length} практик</div></div><button class="module-linked-btn" onclick="closeGuide();go('base');curSub.base='tips';show()">Читать советы</button></div>`;
    }
  }
  return html ? `<div class="guide-section-title">${iconSvg('target',18)} Начни с этого</div>${html}` : '';
}

function renderModuleTopicsGeneric(m){
  if(!m.topics || !m.topics.length) return '';
  const isFreeUser=userPlan==='free';
  const isProUser=isPro()&&!isPremium();
  const isPremiumUser=isPremium();
  let html='<div class="guide-section-title">Содержание модуля</div>';
  m.topics.forEach((topic,idx)=>{
    const topicNum=idx+1;
    let contentVisible=false;
    let contentBlurred=false;
    let programVisible=false;
    let programBlurred=false;
    let buttonsLocked=true;
    if(isFreeUser){
      if(topicNum<=2){contentVisible=true;contentBlurred=true;programVisible=true;programBlurred=true;buttonsLocked=true;}
      else{contentVisible=false;contentBlurred=true;programVisible=false;programBlurred=false;}
    } else if(isProUser){
      if(topicNum<=3){contentVisible=true;contentBlurred=false;programVisible=true;programBlurred=false;buttonsLocked=true;}
      else{contentVisible=false;contentBlurred=true;programVisible=false;programBlurred=false;}
    } else if(isPremiumUser){
      contentVisible=true;contentBlurred=false;programVisible=true;programBlurred=false;buttonsLocked=false;
    }
    const linkedTips=(topic.program||[]).map(tid=>TIPS.find(t=>t.id===tid)).filter(Boolean);
    html+=`<div class="module-topic-card ${contentBlurred&&!contentVisible?'locked':''}">`;
    html+=`<div class="module-topic-head">`;
    html+=`<div class="module-topic-num">${topicNum}</div>`;
    html+=`<div class="module-topic-title">${topic.title}</div>`;
    if(contentVisible&&!contentBlurred){html+=`<div class="module-topic-check">✓</div>`;}
    html+=`</div>`;
    if(contentVisible){
      const lines=topic.content.split('\n').filter(l=>l.trim());
      const firstTwo=lines.slice(0,2).join('\n');
      const rest=lines.slice(2).join('\n');
      html+=`<div class="module-topic-text">${firstTwo}</div>`;
      if(rest&&contentBlurred){html+=`<div class="module-topic-text blurred">${rest}</div>`;}
      else if(rest){html+=`<div class="module-topic-text">${rest}</div>`;}
    } else if(contentBlurred){html+=`<div class="module-topic-text blurred">████████████████████████████████</div>`;}
    if(programVisible){
      html+=`<div class="module-program-block ${programBlurred?'blurred':''}">`;
      html+=`<div class="module-program-title">Программа-минимум</div>`;
      linkedTips.forEach(tip=>{
        const exists=S.habits.some(h=>h.text===(tip.habitText||tip.title));
        const btnClass=buttonsLocked?'locked':(exists?'done':'');
        const btnText=buttonsLocked?`${iconSvg('lock',12)} ${userPlan==='free'?'PRO':'Premium'}`:(exists?'✓ В трекере':'+ В трекер');
        const btnOnclick=buttonsLocked?'':(exists?'':`onclick="addHabitFromTip('${tip.id}')"`);
        html+=`<div class="module-habit-row">`;
        html+=`<div class="habit-ic">${iconSvg('leaf',18)}</div>`;
        html+=`<div class="habit-text">${tip.habitText||tip.title}</div>`;
        html+=`<button class="habit-btn ${btnClass}" ${btnOnclick}>${btnText}</button>`;
        html+=`</div>`;
      });
      html+=`</div>`;
    } else if(programBlurred){
      html+=`<div class="module-program-block blurred">`;
      html+=`<div class="module-program-title">Программа-минимум</div>`;
      html+=`<div class="module-habit-row"><div class="habit-text">████████████████████████████████</div></div>`;
      html+=`</div>`;
    }
    const freeTips=linkedTips.filter(t=>t.isFree);
    if(freeTips.length){
      html+=`<div class="module-tip-chips">`;
      html+=`<span style="font-size:var(--font-caption-sm);color:var(--ink-soft);margin-right:4px">💡 Связанные советы:</span>`;
      freeTips.forEach(tip=>{
        html+=`<button class="module-tip-chip" onclick="go('base');curSub.base='tips';tipOpen='${tip.id}';show()">`;
        html+=`${iconSvg('bulb',12)} ${tip.title}`;
        html+=`</button>`;
      });
      html+=`</div>`;
    }
    html+=`</div>`;
  });
  return html;
}

function renderModuleTopics(m){ return renderModuleTopicsGeneric(m); }

window.addHabitFromTip=(tipId)=>{
  const tip=TIPS.find(t=>t.id===tipId);
  if(!tip)return;
  const habitText=tip.habitText||tip.title;
  const exists=S.habits.some(h=>h.text===habitText);
  if(exists){showToast('Эта привычка уже в трекере');return;}
  if(userPlan==='free' && S.habits.filter(h=>getHabitLevel(h)==='free'||getHabitLevel(h)==='custom').length >= LIMITS_FREE.habits){
    showToast(`Лимит Free: максимум ${LIMITS_FREE.habits} базовых привычек`);
    return;
  }
  S.habits.push({id:'h'+Date.now(),text:habitText,sect:tip.sector||'health',streak:0,lastDone:'',completedDates:[],bestStreak:0,periodicity:tip.periodicity||'daily'});
  save();
  showToast('Привычка добавлена в трекер ✓');
  const m=MODULES.find(x=>x.n===4);
  if(m)openModule('4');
  if(curTab==='base'&&curSub.base==='tips'){renderTips();}
};
function renderPractices(){const c=document.getElementById('progPractices');const cards=PRACTICES.filter(p=>p.isMaslow).map(p=>{const lk=!canView(p);const bt=lk?(p.requiredPlan==='pro'?'PRO':'Premium'):'';return `<div class="practice-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('practices_maslow')`:`openMaslowQuest()`}"><div class="practice-card-head"><div class="practice-card-ic">${p.iconSvg}</div><div style="flex:1"><div class="practice-card-title">${p.title}</div><div class="practice-card-desc">${p.desc}</div></div>${lk?`<span class="practice-card-badge ${p.requiredPlan}">${bt}</span>`:''}</div></div>`;}).join('');c.innerHTML=renderTabBanner('Практики','Глубокая работа с собой','layers','practices')+`<div id="practices-inner"></div>`;document.getElementById('practices-inner').innerHTML=cards;}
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

function getRecommendations(){
  const recs=[];
  const today=getTodayKey();
  const br=S.testResults&&S.testResults.burnout;
  if(br){
    const l=BURNOUT_LEVELS.find(x=>br.score<=x.max);
    if(l.label.includes('Критическ')){
      recs.push({id:'burnout_crit',priority:1,icon:'alertTriangle',text:'Критическое выгорание. Сначала — сон и еда, всё остальное подождёт.',action:"go('reflection');curSub.reflection='tests';show();"});
    } else if(l.label.includes('начинается')||l.label.includes('Выгорание')){
      recs.push({id:'burnout_start',priority:2,icon:'alertTriangle',text:'Выгорание начинается. Верни режим сна и добавь 10 минут движения.',action:"go('reflection');curSub.reflection='tests';show();"});
    }
  }
  const overdue=S.goals.filter(g=>g.deadline and g.deadline<today&&g.progress<100);
  if(overdue.length){
    const g=overdue[0];
    const days=Math.floor((Date.now()-parseDate(g.deadline).getTime())/864e5);
    recs.push({id:'overdue',priority:3,icon:'calendar',text:`Цель "${g.text}" просрочена на ${days} ${plural(days,['день','дня','дней'])}. Сдвинуть дедлайн или закрыть?`,action:`go('plan');curSub.plan='tree';show();openEditGoalModal('${g.id}');`});
  }
  const frozen=S.habits.filter(h=>h.frozen);
  if(frozen.length){
    const h=frozen[0];
    recs.push({id:'frozen',priority:4,icon:'flame',text:`Серия по "${h.text}" прервалась. Одна точка сегодня вернёт ритм.`,action:`go('focus');curSub.focus='tracker';show();`});
  }
  const lowSectors=SECTORS.filter(s=>S.sectors[s.id].score<=-1);
  if(lowSectors.length){
    const s=lowSectors[0];
    recs.push({id:'low_sector',priority:5,icon:'leaf',text:`${s.n} просела на ${S.sectors[s.id].score}. Добавь одно приятное действие.`,action:`go('state');curSub.state='wheel';show();openSectorModal('${s.id}');`});
  }
  const oldWishes=S.wishes.filter(w=>w.status==='active'&&(Date.now()-(w.createdAt||0))>30*864e5);
  if(oldWishes.length){
    const w=oldWishes[0];
    recs.push({id:'old_wish',priority:6,icon:'star',text:`"${w.text}" создано больше месяца назад. В цель или отпустить?`,action:`go('state');curSub.state='wmap';show();openEditWishModal('${w.id}');`});
  }
  const bySect={};SECTORS.forEach(s=>bySect[s.id]=S.wishes.filter(w=>w.sect===s.id));
  const emptySectors=SECTORS.filter(s=>bySect[s.id].length===0);
  if(emptySectors.length){
    recs.push({id:'empty_wish',priority:7,icon:'star',text:`В ${emptySectors.length} ${plural(emptySectors.length,['сфере','сферах','сферах'])} нет ни одного желания — слепые зоны.`,action:`go('state');curSub.state='wmap';show();`});
  }
  const stuckGoals=S.goals.filter(g=>g.progress===0&&(Date.now()-(g.createdAt||0))>30*864e5);
  if(stuckGoals.length){
    const g=stuckGoals[0];
    const months=Math.floor((Date.now()-(g.createdAt||0))/(30*864e5));
    recs.push({id:'stuck_goal',priority:8,icon:'target',text:`"${g.text}" стоит на месте ${months} ${plural(months,['месяц','месяца','месяцев'])}. Двинуть или закрыть?`,action:`go('plan');curSub.plan='tree';show();openEditGoalModal('${g.id}');`});
  }
  const unan=S.diary.filter(e=>e.problems&&!e.problemAnalysis);
  if(unan.length){
    recs.push({id:'unan',priority:9,icon:'search',text:`${unan.length} ${plural(unan.length,['неразобранная проблема','неразобранные проблемы','неразобранных проблем'])} в дневнике.`,action:`go('reflection');curSub.reflection='diary';show();`});
  }
  const lastDiary=S.diary.length?Math.max(...S.diary.map(e=>e.date)):0;
  const daysSinceDiary=Math.floor((Date.now()-lastDiary)/864e5);
  if(daysSinceDiary>3){
    recs.push({id:'no_diary',priority:10,icon:'edit',text:`Ты ${daysSinceDiary} ${plural(daysSinceDiary,['день','дня','дней'])} не вёл дневник. Запиши один инсайт.`,action:`go('reflection');curSub.reflection='diary';show();`});
  }
  if(!S.testResults||!Object.keys(S.testResults).length){
    recs.push({id:'no_test',priority:11,icon:'checkSquare',text:'Пройди тест на выгорание — займёт 3 минуты.',action:`go('reflection');curSub.reflection='tests';show();`});
  }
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
  if(!Object.keys(S.questProgress||{}).length){
    const freeQuest=QUESTS.find(q=>q.isFree);
    if(freeQuest){
      recs.push({id:'quest_new',priority:12,icon:'route',text:`Начни вводный квест "${freeQuest.title}".`,action:`go('programs');curSub.programs='quests';show();openQuest('${freeQuest.id}');`});
    }
  }
  if(!S.toolsResults||!S.toolsResults.smart){
    recs.push({id:'no_smart',priority:13,icon:'checkSquare',text:'Заполни SMART-цель — это даст чёткость.',action:`go('plan');curSub.plan='tools';show();openTool('smart');`});
  }
  if(!isPro()){
    recs.push({id:'no_hard',priority:14,icon:'zap',text:'Примени HARD-метод к цели — она зажжёт',action:`showPaywallModal('tools_pro');`,badge:{text:'PRO',cls:'pro'}});
  } else if(!S.toolsResults||!S.toolsResults.hard){
    recs.push({id:'no_hard_pro',priority:14,icon:'zap',text:'Примени HARD-метод к цели — она зажжёт',action:`go('plan');curSub.plan='tools';show();openTool('hard');`});
  }
  if(!isPro()){
    recs.push({id:'no_decompose',priority:15,icon:'layers',text:'Разбей цель на подцели через Декомпозицию',action:`showPaywallModal('tools_pro');`,badge:{text:'PRO',cls:'pro'}});
  } else if(!S.toolsResults||!S.toolsResults.decompose){
    recs.push({id:'no_decompose_pro',priority:15,icon:'layers',text:'Разбей цель на подцели через Декомпозицию',action:`go('plan');curSub.plan='tools';show();openTool('decompose');`});
  }
  if(!S.dayPlan||S.dayPlan.date!==today){
    recs.push({id:'no_dayplan',priority:16,icon:'list',text:'Составь план на сегодня по правилу 1-3-5',action:`go('focus');curSub.focus='monitor';show();open135Modal();`});
  }
  if(!isPremium() && lowSectors.length){
    const lowSector=lowSectors[0];
    const relatedModule=MODULES.find(m=>m.sector===lowSector.id && m.n>=4 && m.n<=15);
    if(relatedModule){
      recs.push({id:'upsell_module_sector',priority:50,icon:'bookOpen',text:`Модуль «${relatedModule.t}» — работа с просевшей сферой ${lowSector.n}`,action:`showPaywallModal('modules');`,badge:{text:'Premium',cls:'premium'}});
    } else {
      recs.push({id:'upsell_mod4',priority:50,icon:'bookOpen',text:'Модуль 4 «Ресурс Здоровья» — основа программы',action:`showPaywallModal('modules');`,badge:{text:'Premium',cls:'premium'}});
    }
  } else if(!isPremium()){
    recs.push({id:'upsell_mod4',priority:50,icon:'bookOpen',text:'Модуль 4 «Ресурс Здоровья» — основа программы',action:`showPaywallModal('modules');`,badge:{text:'Premium',cls:'premium'}});
  }
  if(PRODUCTS.length && !S._seenProducts){
    recs.push({id:'upsell_prod',priority:51,icon:'gift',text:'Посмотри материалы наставника в разделе Продукты',action:`go('base');curSub.base='products';S._seenProducts=true;save();show();`});
  }
  const incompleteGuides=GUIDES.filter(g=>{
    if(!g.checklist) return false;
    const checks=g.checklist.map((_,i)=>S.guideProgress[`${g.id}_${i}`]);
    return checks.some(c=>!c) && checks.some(c=>c);
  });
  if(incompleteGuides.length){
    const g=incompleteGuides[0];
    const done=g.checklist.filter((_,i)=>S.guideProgress[`${g.id}_${i}`]).length;
    recs.push({id:'incomplete_guide',priority:52,icon:'bookOpen',text:`Продолжи гайд «${g.title}» (${done}/${g.checklist.length})`,action:`go('base');curSub.base='guides';show();openGuide('${g.id}');`});
  }
  if(!isPro()){
    recs.push({id:'upsell_pro',priority:99,icon:'lock',text:'Разбери проблему через «5 Почему» — найди корень',action:`showPaywallModal('analysis_why5');`,badge:{text:'PRO',cls:'pro'}});
    recs.push({id:'upsell_pro2',priority:100,icon:'lock',text:`Примени HARD-метод к цели`,action:`showPaywallModal('tools_pro');`,badge:{text:'PRO',cls:'pro'}});
  }
  recs.sort((a,b)=>a.priority-b.priority);
  return recs;
}
window.showRecommendationsModal=()=>{
  const recs=getRecommendations();
  const m=document.getElementById('modalContent');
  m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button>
  <h3>Рекомендации</h3>
   <ul class="rec-list" style="margin-top:14px">
  ${recs.map(r=>`<li onclick="closeModal();${r.action}">${iconSvg(r.icon,14)}<span>${r.text}</span>${r.badge?`<span class="rec-badge ${r.badge.cls}">${r.badge.text}</span>`:''}</li>`).join('')||'<li style="border:0">Пока всё ровно 💪</li>'}
   </ul>`;
  document.getElementById('modalOverlay').classList.add('on');
};

// ===== БАЗА =====
function renderBase(){ if(curSub.base==='guides')renderGuides(); else if(curSub.base==='tips')renderTips(); else if(curSub.base==='products')renderProducts(); }
function renderGuides(){const c=document.getElementById('baseGuides');let fh=`<button class="tip-filter ${guideFilter==='all'?'on':''}" style="${guideFilter==='all'?'background:var(--accent)':''}" data-gf="all">Все</button>`+SECTORS.map(s=>`<button class="tip-filter ${guideFilter===s.id?'on':''}" style="${guideFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}" data-gf="${s.id}">${s.n}</button>`).join('');const vis=guideFilter==='all'?GUIDES:GUIDES.filter(g=>g.sector===guideFilter);const cards=vis.map(g=>{const s=SECTORS.find(x=>x.id===g.sector);const col=SECTOR_COLORS[g.sector]||'#8a9a7b';const lk=!canView(g);return `<div class="guide-card ${lk?'locked':''}" onclick="${lk?`showPaywallModal('base')`:`openGuide('${g.id}')`}"><div class="guide-card-ic" style="background:${col}18;color:${col}">${icon(s.ic)}</div><div class="guide-card-meta"><div class="guide-card-cat" style="color:${col}">${g.cat}</div><div class="guide-card-title">${g.title}</div><div class="guide-card-desc">${g.description}</div></div><div class="guide-card-right"><span class="guide-card-time">${g.duration}</span>${lk?'<span class="guide-lock-badge">PRO</span>':'<span class="guide-card-arrow">›</span>'}</div></div>`;}).join('');c.innerHTML=renderTabBanner('Гайды','Инструкции для осознанного роста','bookOpen','guides')+`<div class="tips-filters">${fh}</div>`+cards;c.querySelectorAll('.tip-filter').forEach(b=>b.onclick=()=>{guideFilter=b.dataset.gf;renderGuides();});}
function openGuide(id){const g=GUIDES.find(x=>x.id===id);if(!g)return;if(!canView(g)){showPaywallModal('base');return;}const s=SECTORS.find(x=>x.id===g.sector);document.getElementById('guideTopTitle').textContent='Гайд';const sh=g.steps.map(st=>`<div class="guide-step"><div class="guide-step-num">${st.num}</div><div class="guide-step-body"><div class="guide-step-title">${st.title}</div><div class="guide-step-text">${st.text}</div><div class="guide-example"><div class="guide-example-label">Пример</div><div class="guide-example-text">${st.example}</div></div></div></div>`).join('');const ch=g.checklist?`<div class="guide-check"><div class="guide-check-title">${iconSvg('checkSquare',18)}Проверьте себя</div>${g.checklist.map((c,i)=>{const k=`${g.id}_${i}`;const dn=S.guideProgress[k]||false;return`<div class="guide-check-item" onclick="toggleGuideCheck('${k}','${g.id}')"><span class="ck ${dn?'done':''}" style="background:${dn?'var(--accent)':'var(--line)'};border-color:${dn?'var(--accent)':'var(--line)'}">${dn?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 6L9 17l-5-5"/></svg>':''}</span><span style="${dn?'text-decoration:line-through;color:var(--ink-soft)':''}">${c}</span></div>`;}).join('')}</div>`:'';const ct=g.cta?`<button class="guide-cta" onclick="${g.cta.action}">${iconSvg('arrowRight',18)}${g.cta.text}</button>`:'';document.getElementById('guideBody').innerHTML=`<div class="guide-hero"><div class="guide-hero-top"><span class="guide-hero-cat">${g.cat}</span><span class="guide-hero-time">${g.duration}</span></div><div class="guide-hero-ic">${icon(s.ic)}</div><h2>${g.title}</h2><p>${g.intro}</p></div><div class="guide-section-title">Пошаговый план</div>${sh}${ch}${ct}`;document.getElementById('guideOverlay').classList.add('on');document.getElementById('guideOverlay').scrollTop=0;}
function toggleGuideCheck(k,gid){if(!S.guideProgress)S.guideProgress={};S.guideProgress[k]=!S.guideProgress[k];save();openGuide(gid);}

function renderTips(){
  const c=document.getElementById('baseTips');
  const vis=tipFilter==='all'?TIPS:tipFilter==='module'?TIPS.filter(t=>t.module===parseInt(tipModuleFilter)):TIPS.filter(t=>t.sector===tipFilter);
  const fc=vis.filter(t=>isAdmin()||canView(t)).length;
  let fh=`<button class="tip-filter ${tipFilter==='all'?'on':''}" style="${tipFilter==='all'?'background:var(--accent)':''}" data-tf="all">Все</button>`+SECTORS.map(s=>`<button class="tip-filter ${tipFilter===s.id?'on':''}" style="${tipFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}" data-tf="${s.id}">${s.n}</button>`).join('');

  let moduleFilterHtml=`<div class="tips-filters" style="margin-top:8px"><button class="tip-filter ${tipModuleFilter==='all'?'on':''}" data-tmf="all">Все модули</button>`;
  for(let i=1;i<=15;i++){
    const m=MODULES.find(x=>x.n===i);
    if(m) moduleFilterHtml+=`<button class="tip-filter ${tipModuleFilter==String(i)?'on':''}" data-tmf="${i}">М${i}</button>`;
  }
  moduleFilterHtml+=`</div>`;

  let ch=vis.map(t=>{
    const s=SECTORS.find(x=>x.id===t.sector);
    const col=SECTOR_COLORS[t.sector]||'#8a9a7b';
    const io=tipOpen===t.id;
    const lk=!isAdmin()&&!canView(t);
    const cs=`background:${col}22;color:${col}`;
    let bh;
    if(lk){
      bh=`<div class="tip-lock"><span>Совет в уровне PRO</span><button onclick="showPaywallModal('base')">Открыть</button></div>`;
    } else {
      const exists=S.habits.some(h=>h.text===(t.habitText||t.habit));
      const btnClass=exists?'done':'';
      const btnText=exists?'✓ Уже в трекере':'→ В привычки';
      const btnOnclick=exists?'':`onclick="addHabitFromTip('${t.id}')"`;
      bh=`<div class="tip-text">${t.text}</div><button class="tip-add ${btnClass}" ${btnOnclick}>${iconSvg('arrowRight',14)} ${btnText}</button>`;
    }
    return `<div class="tip-card ${io?'open':''} ${lk?'locked':''}" data-tip="${t.id}"><div class="tip-head" onclick="toggleTip('${t.id}')"><div class="tip-ic" style="background:${col}20;color:${col}">${icon(s?s.ic:'bulb')}</div><div class="tip-meta"><span class="tip-cat" style="${cs}">${t.cat}</span><div class="tip-title">${t.title}</div></div><div class="tip-arrow"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M6 9l6 6 6-6"/></svg></div></div><div class="tip-body">${bh}<div class="tip-sphere"><span class="dot" style="background:${col}"></span>${s?s.n:''}</div></div></div>`;
  }).join('');
  c.innerHTML=renderTabBanner('Советы','Рабочие практики по сферам','bulb','tips')+`<div class="tips-filters">${fh}</div>${moduleFilterHtml}${ch}`;
  c.querySelectorAll('.tip-filter').forEach(b=>{
    b.onclick=()=>{
      if(b.dataset.tf){
        tipFilter=b.dataset.tf;
        if(tipFilter!=='module') tipModuleFilter='all';
      } else if(b.dataset.tmf){
        tipModuleFilter=b.dataset.tmf;
      }
      tipOpen=null;
      renderTips();
    };
  });
}
function toggleTip(id){tipOpen=tipOpen===id?null:id;renderTips();}
function addTipToHabit(id){
  const t=TIPS.find(x=>x.id===id);
  if(!t)return;
  const habitText=t.habitText||t.habit;
  const exists=S.habits.some(h=>h.text===habitText);
  if(exists){showToast('Эта привычка уже в трекере');return;}
  if(userPlan==='free' && S.habits.filter(h=>getHabitLevel(h)==='free'||getHabitLevel(h)==='custom').length >= LIMITS_FREE.habits){
    showToast(`Лимит Free: максимум ${LIMITS_FREE.habits} базовых привычек`);
    return;
  }
  S.habits.push({id:'h'+Date.now(),text:habitText,sect:t.sector||'health',streak:0,lastDone:'',completedDates:[],bestStreak:0,periodicity:t.periodicity||'daily'});
  save();
  showToast('Привычка добавлена в трекер ✓');
  const m=MODULES.find(x=>x.n===4);
  if(m)openModule('4');
  if(curTab==='base'&&curSub.base==='tips'){renderTips();}
}
function renderProducts(){
  const c=document.getElementById('baseProducts');
  const tl={checklist:'Чек-лист',guide:'Гайд',intensive:'Интенсив',channel:'ТГ-канал',course:'Курс',session:'Сессия'};
  const types=['all','checklist','guide','intensive','channel'];
  let fh=`<button class="product-filter ${productFilter==='all'?'on':''}" data-pf="all">Все</button>`+types.slice(1).map(t=>`<button class="product-filter ${productFilter===t?'on':''}" data-pf="${t}">${tl[t]}</button>`).join('');
  let sectorFh=`<button class="product-sector-chip ${productSectorFilter==='all'?'on':''}" onclick="productSectorFilter='all';renderProducts()">Все сферы</button>`;
  SECTORS.forEach(s=>{
    const count=PRODUCTS.filter(p=>p.sector===s.id).length;
    if(count>0){
      sectorFh+=`<button class="product-sector-chip ${productSectorFilter===s.id?'on':''}" onclick="productSectorFilter='${s.id}';renderProducts()" style="${productSectorFilter===s.id?'background:'+SECTOR_COLORS[s.id]:''}">${s.n}</button>`;
    }
  });
  let vis=productFilter==='all'?PRODUCTS:PRODUCTS.filter(p=>p.type===productFilter);
  if(productSectorFilter!=='all') vis=vis.filter(p=>p.sector===productSectorFilter);
  const cards=vis.map(p=>{const bh=p.badge?`<span class="product-badge ${p.badge==='NEW'?'new':'hit'}">${p.badge}</span>`:'';return `<div class="product-card"><div class="product-ic">${iconSvg(p.icon,24)}</div><div class="product-meta"><div class="product-type">${p.typeLabel}</div><div class="product-title">${p.title}</div><div class="product-desc">${p.desc}</div><div class="product-footer">${bh}<button class="product-btn" onclick="window.open('${p.link}','_blank')">Открыть ${iconSvg('arrowRight',12)}</button></div></div></div>`;}).join('');
  c.innerHTML=renderTabBanner('Продукты','Программы и материалы от наставника','gift','products')+`<div class="product-filters">${fh}</div><div class="product-sector-filters">${sectorFh}</div>`+cards;
  c.querySelectorAll('.product-filter').forEach(b=>b.onclick=()=>{productFilter=b.dataset.pf;renderProducts();});
}
function closeModal(){document.getElementById('modalOverlay').classList.remove('on');}

// ===== ЦИТАТЫ =====
function checkDailyQuote(){
  const today=getTodayKey();
  if(userPlan==='free'){
    if(S.lastQuoteDate!==today){showQuoteModal();S.lastQuoteDate=today;S.lastQuoteIndex=(S.lastQuoteIndex+1)%QUOTES.length;save();}
  } else {
    showQuoteModal();
    S.lastQuoteIndex=Math.floor(Math.random()*QUOTES.length);
    save();
  }
}
function showQuoteModal(){const q=QUOTES[S.lastQuoteIndex%QUOTES.length];const m=document.getElementById('modalContent');m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button><div class="quote-modal"><div class="quote-icon">❝</div><div class="quote-text">${q.text}</div>${q.author?`<div class="quote-author">— ${q.author}</div>`:''}<div class="quote-actions"><button class="btn ghost" onclick="nextQuote()">Другая</button><button class="btn" onclick="closeModal()">Понятно</button></div></div>`;document.getElementById('modalOverlay').classList.add('on');}
window.showQuoteOnClick=()=>{
  if(userPlan==='free'){
    const today=getTodayKey();
    if(S.lastQuoteDate===today){showToast('Цитата дня уже показана');}
    else{S.lastQuoteIndex=(S.lastQuoteIndex+1)%QUOTES.length;showQuoteModal();S.lastQuoteDate=today;save();}
  } else {
    S.lastQuoteIndex=Math.floor(Math.random()*QUOTES.length);
    showQuoteModal();
    save();
  }
};
window.nextQuote=()=>{S.lastQuoteIndex=(S.lastQuoteIndex+1)%QUOTES.length;save();showQuoteModal();};

// ===== v5.7.1: НАСТРОЙКИ (вместо Профиля) =====
function renderSettings(){
  refreshPlan();
  const c=document.querySelector('.panel[data-p="settings"]');
  if(!c)return;
  c.innerHTML=`
    <div class="sec"><div class="sec-head"><h2>Настройки</h2></div>
      <div class="card">
        <div class="profile-header">
          <div class="profile-avatar" id="profileAvatar">${(S.name||'Я').trim().charAt(0).toUpperCase()||'М'}</div>
          <div style="flex:1;min-width:0">
            <input class="profile-name-input" id="inName" value="${S.name||'Моя карта'}">
            <div class="profile-email" id="profileEmail">${userEmail||'—'}</div>
          </div>
        </div>
        <button class="btn" id="saveMe" style="margin-bottom:14px">Сохранить имя</button>
        <div class="settings-sections">
          <div class="settings-section" onclick="showSettingsSection('account')">
            <div class="settings-section-head">
              <div class="settings-section-icon">${iconSvg('settings',20)}</div>
              <div style="flex:1">
                <div class="settings-section-title">Аккаунт</div>
                <div class="settings-section-desc">Пароль, удаление, выход</div>
              </div>
            </div>
          </div>
          <div class="settings-section" onclick="showSettingsSection('levels')">
            <div class="settings-section-head">
              <div class="settings-section-icon">${iconSvg('trophy',20)}</div>
              <div style="flex:1">
                <div class="settings-section-title">Уровни</div>
                <div class="settings-section-desc">Тариф, срок, история</div>
              </div>
            </div>
          </div>
          <div class="settings-section" onclick="showSettingsSection('faq')">
            <div class="settings-section-head">
              <div class="settings-section-icon">${iconSvg('bookOpen',20)}</div>
              <div style="flex:1">
                <div class="settings-section-title">FAQ и помощь</div>
                <div class="settings-section-desc">Инструкции и связь с автором</div>
              </div>
            </div>
          </div>
        </div>
        <div class="app-footer">v5.7.1 · Карта жизни</div>
      </div>
    </div>`;
  document.getElementById('saveMe').onclick=()=>{S.name=document.getElementById('inName').value.trim()||'Моя карта';save();renderSettings();alert('Сохранено');};
}
window.showSettingsSection=(section)=>{
  settingsSection=section;
  const c=document.querySelector('.panel[data-p="settings"]');
  if(!c)return;
  if(section==='account') renderSettingsAccount();
  else if(section==='levels') renderSettingsLevels();
  else if(section==='faq') renderSettingsFaq();
};
function renderSettingsAccount(){
  const c=document.querySelector('.panel[data-p="settings"]');
  c.innerHTML=`
    <div class="sec"><div class="sec-head"><h2>Аккаунт</h2><span class="link" onclick="renderSettings()">← Назад</span></div>
      <div class="card">
        <div class="profile-section-title">Безопасность</div>
        <div class="profile-link" onclick="openPasswordModal()">Сменить пароль <span class="arrow">›</span></div>
        <div class="profile-link danger" onclick="openDeleteModal()">Удалить аккаунт <span class="arrow">›</span></div>
        <div class="profile-link" onclick="doLogout()">Выйти из аккаунта <span class="arrow">›</span></div>
      </div>
    </div>`;
}

// ===== v5.7.1-fix: защищённый рендер раздела Уровни =====
function renderSettingsLevels(){
  const c=document.querySelector('.panel[data-p="settings"]');
  if(!c) return;
  c.innerHTML=`
    <div class="sec"><div class="sec-head"><h2>Уровни</h2><span class="link" onclick="renderSettings()">← Назад</span></div>
      <div class="card">
        <div id="planInfo" style="margin-bottom:12px"></div>
        <div id="profileTariffInfo"></div>
      </div>
    </div>`;
  try { updatePlanInfo(); } catch(e) { console.error('updatePlanInfo error:', e); }
  try { renderProfileTariffInfo(); } catch(e) { console.error('renderProfileTariffInfo error:', e); }
}

// ===== v5.7.1-fix: updatePlanInfo с защитой =====
function updatePlanInfo(){
  const el=document.getElementById('planInfo');
  if(!el) return;
  try {
    const pn={free:'Free',pro:'PRO',premium:'Premium'};
    const nm=pn[userPlan]||'Free';
    const intros={
      free:'На уровне Free доступен базовый функционал для старта — колесо баланса, карта желаний, трекер привычек, цели и инструменты SMART/1-3-5, диагностика и дневник.',
      pro:'На уровне PRO — расширенный функционал для осознанной работы: все инструменты постановки целей (HARD, Эйзенхауэр, Декомпозиция), тесты на гормон и ресурс, анализ через Декарта и 5 Почему, полная база знаний.',
      premium:'На уровне Premium — полное сопровождение с программой наставника: все 15 модулей, практика «Путь вверх» по Маслоу, все квесты и материалы платформы.'
    };
    const pe=S&&S.planExpiresAt?S.planExpiresAt:null;
    const daysLeft=pe?Math.ceil((new Date(pe).getTime()-Date.now())/864e5):null;
    const isExpiring=daysLeft!==null&&daysLeft<=7&&daysLeft>0;
    const isExpired=daysLeft!==null&&daysLeft<=0;
    let badgesHtml=`<span class="profile-plan-badge ${userPlan}">${nm}</span>`;
    if(isAdmin())badgesHtml+=`<span class="profile-admin-badge">Админ</span>`;
    el.innerHTML=`<div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap"> ${badgesHtml} ${userPlan==='free'&&!isAdmin()?`<button class="btn sm pro" onclick="showUpgradeModal()" style="width:auto">Изменить уровень</button>`:''} ${userPlan==='pro'&&!isAdmin()?`<button class="btn sm pro" onclick="showUpgradeModal()" style="width:auto">Перейти на Premium</button>`:''} ${!isAdmin()?`<button class="btn sm ghost" onclick="showTariffComparison()" style="width:auto">Сравнить уровни</button>`:''} </div> <div class="profile-plan-tagline">${intros[userPlan]||intros.free}</div> ${pe?`<div style="font-size:var(--font-caption-sm);color:var(--ink-soft);margin-top:4px">Срок: ${fmtDate(pe)}</div>`:''} ${isExpiring?`<div class="profile-warning"><strong>${iconSvg('alertTriangle',14)} Уровень истекает через ${daysLeft} ${plural(daysLeft,['день','дня','дней'])}.</strong> Если не продлить, аккаунт автоматически перейдёт на Free.</div>`:''} ${isExpired?`<div class="profile-warning" style="background:#fbeee9;border-color:#c47a5a"><strong>${iconSvg('alertTriangle',14)} Уровень истёк.</strong> Аккаунт переведён на Free.</div>`:''}`;
  } catch(e) {
    el.innerHTML='<div style="color:var(--ink-soft);font-size:13px">Не удалось загрузить информацию об уровне</div>';
    console.error('updatePlanInfo:', e);
  }
}

// ===== v5.7.1-fix: renderProfileTariffInfo с защитой =====
function renderProfileTariffInfo(){
  const c=document.getElementById('profileTariffInfo');
  if(!c) return;
  try {
    const ca=S&&S._createdAt?S._createdAt:null;
    const ls=S&&S._lastSignInAt?S._lastSignInAt:null;
    const pe=S&&S.planExpiresAt?S.planExpiresAt:null;
    const ph=(S&&S.planHistory)||[];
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
  } catch(e) {
    c.innerHTML='<div style="color:var(--ink-soft);font-size:13px">Не удалось загрузить историю</div>';
    console.error('renderProfileTariffInfo:', e);
  }
}

function renderSettingsFaq(){
  const c=document.querySelector('.panel[data-p="settings"]');
  const faqItems=[
    {id:'intro',title:'Вводный онбординг',text:'Знакомство с приложением. 8 шагов по всем вкладкам.',onbKey:'intro'},
    {id:'wheel',title:'Колесо баланса',text:'12 сфер жизни, оценка от −10 до +10, фильтрация по гормональному топливу.',onbKey:'wheel'},
    {id:'wmap',title:'Карта желаний',text:'Звёздное небо желаний. Фильтры по статусу: Мечта / В цели / Исполнено.',onbKey:'wmap'},
    {id:'monitor',title:'Монитор',text:'Топ-рекомендация дня + полный список. Фильтры: Все / Срочные / Рост / Проработано.',onbKey:'monitor'},
    {id:'tracker',title:'Трекер',text:'Круг прогресса, Программа-минимум, Программа-максимум, Фокусные сектора.',onbKey:'tracker'},
    {id:'calendar',title:'Календарь',text:'Все события в одном месте. Фильтры по типу.',onbKey:'calendar'},
    {id:'tree',title:'Дерево целей',text:'Цели → подцели → задачи. Кнопка ⊞ для подцели. Счётчик подцелей снаружи.',onbKey:'tree'},
    {id:'tasks',title:'Задачи',text:'Единый список. Иконка сферы, бейдж Эйзенхауэра, бейдж HARD.',onbKey:'tasks'},
    {id:'tools',title:'Инструменты',text:'SMART, HARD, Эйзенхауэр, 1-3-5, Декомпозиция.',onbKey:'tools'},
    {id:'tests',title:'Диагностика',text:'Тесты на выгорание, гормон, ресурс, здоровье.',onbKey:'tests'},
    {id:'analysis',title:'Анализ',text:'Квадрат Декарта (Free) и 5 Почему (PRO).',onbKey:'analysis'},
    {id:'diary',title:'Дневник',text:'Записи, статистика, разбор проблем.',onbKey:'diary'},
    {id:'quests',title:'Квесты',text:'Пошаговые маршруты. Вводный квест — всем, остальные — PRO/Premium.',onbKey:'quests'},
    {id:'modules',title:'Модули',text:'15 тем программы наставника. Размытие по уровням.',onbKey:'modules'},
    {id:'practices',title:'Практики',text:'Путь вверх по Маслоу — Premium.',onbKey:'practices'},
    {id:'guides',title:'Гайды',text:'Пошаговые инструкции по 12 сферам.',onbKey:'guides'},
    {id:'tips',title:'Советы',text:'Два фильтра: Сферы и Модули.',onbKey:'tips'},
    {id:'products',title:'Продукты',text:'Интенсивы, гайды, чек-листы, ТГ-канал.',onbKey:'products'},
    {id:'how_diary_add',title:'Как добавить запись в дневник?',text:'Открой Рефлексия → Дневник. Нажми «+ Новая запись». Заполни поля: инсайты, проблемы, благодарности, награды. Выбери настроение от 1 до 10. Нажми «Сохранить».',onbKey:'diary'},
    {id:'how_diary_edit',title:'Как редактировать запись?',text:'В списке записей найди нужную. Нажми «Редактировать». Измени текст и настроение. Нажми «Со保存ить».',onbKey:'diary'},
    {id:'how_habit_add',title:'Как добавить привычку?',text:'Открой Фокус → Трекер. Нажми «+ Добавить привычку». Введи название, выбери сферу и периодичность. Нажми «Добавить».',onbKey:'tracker'},
    {id:'how_goal_add',title:'Как добавить цель?',text:'Открой План → Дерево целей. Нажми «+ Добавить цель». Заполни текст, сферу, дедлайн, критерий. Нажми «Создать».',onbKey:'tree'},
    {id:'how_subgoal_add',title:'Как добавить подцель?',text:'В Дереве целей нажми «⊞» у нужной цели. Введи текст подцели и дедлайн. Нажми «Создать».',onbKey:'tree'},
    {id:'how_task_add',title:'Как добавить задачу?',text:'В Дереве целей нажми «+» у цели или подцели. Или открой План → Задачи → «+ Добавить задачу».',onbKey:'tasks'},
    {id:'how_wish_add',title:'Как добавить желание?',text:'Открой Состояние → Карта желаний. Нажми «+ Добавить желание». Заполни текст, сферу, уровень Маслоу, заметку.',onbKey:'wmap'},
    {id:'how_action_add',title:'Как добавить действие в сферу?',text:'Открой Состояние → Колесо баланса. Нажми на сферу. В модалке нажми «+ Добавить действие».',onbKey:'wheel'},
    {id:'how_test',title:'Как пройти тест?',text:'Открой Рефлексия → Диагностика. Выбери тест. Отвечай честно. Результат покажется сразу.',onbKey:'tests'},
    {id:'how_guide',title:'Как открыть гайд?',text:'Открой База → Гайды. Выбери сферу. Нажми на гайд. Читай шаги и отмечай галочки.',onbKey:'guides'},
    {id:'how_tip',title:'Как открыть совет?',text:'Открой База → Советы. Выбери сферу или модуль. Нажми на совет — он раскроется.',onbKey:'tips'},
    {id:'how_home_screen',title:'Как добавить ярлык на экран Домой?',text:'В Safari нажми кнопку «Поделиться» (квадрат со стрелкой вверх). Выбери «На экран Домой». Нажми «Добавить».',onbKey:'intro'},
    {id:'how_plan_change',title:'Как изменить уровень доступа?',text:'Открой Настройки → Уровни. Нажми «Изменить уровень» или «Перейти на Premium». Напиши в Telegram-бот или на почту.',onbKey:'intro'},
    {id:'how_password',title:'Как сменить пароль?',text:'Открой Настройки → Аккаунт. Нажми «Сменить пароль». Введи текущий и новый пароль.',onbKey:'intro'},
    {id:'how_delete',title:'Как удалить аккаунт?',text:'Открой Настройки → Аккаунт. Нажми «Удалить аккаунт». Введи пароль для подтверждения.',onbKey:'intro'},
    {id:'what_program_min',title:'Что такое Программа-минимум?',text:'4 базовые привычки: Сон 8 часов, Стакан тёплой воды утром, Зарядка 5 мин, Ходить пешком. Они появляются автоматически у всех пользователей.',onbKey:'tracker'},
    {id:'what_program_max',title:'Что такое Программа-максимум?',text:'4 премиум-привычки: День фокуса на ресурсе, Новая активность/нед, Дробное питание 6 раз в день, Ритуал тренировки. Доступны только в Premium.',onbKey:'tracker'},
    {id:'what_focus_sectors',title:'Что такое фокусные сектора?',text:'Выбор сфер для фокуса сегодня. После выбора в трекере появятся привычки из этих сфер. Можно сбросить кнопкой «Сброс».',onbKey:'tracker'},
    {id:'what_sector_filter',title:'Как работает фильтр по сферам?',text:'В Дереве целей и Задачах есть чипы сфер. Выбери сферу — увидишь только цели/задачи этой сферы. Нажми «Все сферы» — сбросить.',onbKey:'tree'},
    {id:'what_module_filter',title:'Как работает фильтр по модулям?',text:'В Советах есть второй ряд чипов М1-М15. Выбери модуль — увидишь советы из этого модуля. Нажми «Все модули» — сбросить.',onbKey:'tips'}
  ];
  const contactItems=[
    {icon:'messageCircle',title:'Предложить идею',desc:'Напиши в Telegram-бот',link:'https://t.me/romanistkasecret_bot?text=Идея:+',linkText:'Открыть бот'},
    {icon:'alertCircle',title:'Сообщить об ошибке',desc:'Напиши на почту',link:'mailto:romanistka.secret@yandex.ru?subject=Ошибка+в+приложении',linkText:'Написать'},
    {icon:'mail',title:'Задать вопрос',desc:'Напиши на почту',link:'mailto:romanistka.secret@yandex.ru?subject=Вопрос',linkText:'Написать'}
  ];
  let html=`<div class="sec"><div class="sec-head"><h2>FAQ и помощь</h2><span class="link" onclick="renderSettings()">← Назад</span></div>
    <div class="card">
      <div class="faq-list">`;
  faqItems.forEach(item=>{
    const isOpen=faqOpenId===item.id;
    html+=`<div class="faq-item ${isOpen?'open':''}" onclick="toggleFaq('${item.id}')">
      <div class="faq-item-head">
        <div class="faq-item-title">${item.title}</div>
        <div class="faq-item-arrow">›</div>
      </div>
      <div class="faq-item-body">
        <div class="faq-item-text">${item.text}</div>
        <button class="btn sm" onclick="event.stopPropagation();showOnb('${item.onbKey}')" style="margin-top:8px;width:auto">Открыть инструкцию</button>
      </div>
    </div>`;
  });
  html+=`</div>
      <div class="contact-author">
        <h4>Связь с автором</h4>`;
  contactItems.forEach(item=>{
    html+=`<div class="contact-author-item">
      <div class="contact-author-icon">${iconSvg(item.icon,18)}</div>
      <div class="contact-author-text">
        <div class="contact-author-title">${item.title}</div>
        <div class="contact-author-desc">${item.desc}</div>
      </div>
      <a class="contact-author-link" href="${item.link}" target="_blank">${item.linkText}</a>
    </div>`;
  });
  html+=`</div>
    </div>
  </div>`;
  c.innerHTML=html;
}
window.toggleFaq=(id)=>{
  faqOpenId=faqOpenId===id?null:id;
  renderSettingsFaq();
};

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
function renderOnbStep(){const steps=ONBOARDS[currentOnbKey]||ONBOARDS.wheel;const s=steps[onbStep];document.getElementById('onbTag').textContent=s.tag;document.getElementById('onbTitle').textContent=s.title;document.getElementById('onbText').textContent=s.text;document.getElementById('onbDots').innerHTML=steps.map((_,i)=>`<span class="${i===onbStep?'on':''}"></span>`).join('');document.getElementById('onbNext').textContent=onbStep===steps.length-1?'Понятно →':'Далее →';}
document.getElementById('onbNext').onclick=()=>{const steps=ONBOARDS[currentOnbKey]||ONBOARDS.wheel;if(onbStep<steps.length-1){onbStep++;renderOnbStep();}else{const onbDone=getOnbDone();if(typeof onbDone!=='object'||onbDone===null){const newOnbDone={};newOnbDone[currentOnbKey]=true;setOnbDone(newOnbDone);}else{onbDone[currentOnbKey]=true;setOnbDone(onbDone);}closeOnb();}};
function closeOnb(){document.getElementById('onbOverlay').classList.remove('on');}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>go(t.dataset.t));

// ===== FIREBASE =====
function startFirebaseListener(){if(!window.firebaseOnAuth)return;window.firebaseOnAuth(window.firebaseAuth,user=>{if(user){userId=user.uid;userEmail=user.email||null;window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb,'users',userId)).then(snap=>{if(snap.exists()){const cd=snap.data().data;if(cd&&cd.sectors){S=cd;localStorage.setItem(KEY,JSON.stringify(S));}const ud=snap.data();userPlan=ud.plan||'free';S.planExpiresAt=ud.planExpiresAt||null;if(ud.planHistory)S.planHistory=ud.planHistory;if(user.metadata){const p={email:user.email};if(!ud.createdAt&&user.metadata.creationTime)p.createdAt=user.metadata.creationTime;if(user.metadata.lastSignInTime)p.lastSignInAt=user.metadata.lastSignInTime;window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),p,{merge:true}).catch(()=>{});}S._createdAt=ud.createdAt||(user.metadata&&user.metadata.creationTime)||null;S._lastSignInAt=(user.metadata&&user.metadata.lastSignInTime)||ud.lastSignInAt||null;}else{userPlan='free';S.planExpiresAt=null;if(user.metadata){window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),{email:user.email,plan:'free',createdAt:user.metadata.creationTime,lastSignInAt:user.metadata.lastSignInTime,updatedAt:Date.now(),data:fresh()}).catch(()=>{});S._createdAt=user.metadata.creationTime;S._lastSignInAt=user.metadata.lastSignInTime;}}showApp();checkPlanExpiry();setTimeout(()=>{showOnbIfNeeded('intro');},400);if(planPollTimer)clearInterval(planPollTimer);planPollTimer=setInterval(()=>{ if(userId) refreshPlan(); },30000);}).catch(()=>{userPlan='free';S.planExpiresAt=null;showApp();checkPlanExpiry();setTimeout(()=>{showOnbIfNeeded('intro');},400);});}else{userId=null;userEmail=null;userPlan='free';S.planExpiresAt=null;hideApp();setAuthStatus('','');}});}
if(window.firebaseReady)startFirebaseListener();else window.onFirebaseReady=startFirebaseListener;
if('serviceWorker'in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').then(r=>console.log('SW:',r.scope)).catch(e=>console.log('SW fail:',e));});}
rollDay();
