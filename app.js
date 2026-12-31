// app.js v5.6.4
var KEY = 'space_v55';
var activeFilter = 'all';
var onbStep = 0, currentOnbKey = 'wheel';
var userId = null, userEmail = null, userPlan = 'free';
var saveDebounce = null, appReady = false, planPollTimer = null;
var wishFilter = 'all', wishMaslowFilter = 'all', wishMapFilter = 'all';
var goalsCalendarMonth = new Date();
var productFilter = 'all', diarySummaryPeriod = 'month';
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
var currentSettingsTab = 'account';
var ADMIN_UID = 'Ky8RVPWU6RcnvMN8awqFuWxskvr1';
function isAdmin(){ return userId === ADMIN_UID; }

var LIMITS_FREE = { diary:7, habits:7, wishes:12, actions:30, goals:5, tasks:20 };

var PLAN_ACCESS = {
free: ['state','focus','plan','reflection','programs','base','me','wheel','wmap','monitor','tracker','calendar','tree','tasks','tools_smart','tools_rule135','tests_burnout','diary','quotes','quests_free','guides_free','tips_free'],
pro: ['state','focus','plan','reflection','programs','base','me','wheel','wmap','monitor','tracker','calendar','tree','tasks','tools_smart','tools_hard','tools_eisenhower','tools_rule135','tools_decompose','tests_burnout','tests_hormone','tests_resource','analysis_descartes','analysis_why5','diary','quotes','quests_free','quests_pro','guides_all','tips_all'],
premium: ['state','focus','plan','reflection','programs','base','me','wheel','wmap','monitor','tracker','calendar','tree','tasks','tools_smart','tools_hard','tools_eisenhower','tools_rule135','tools_decompose','tests_burnout','tests_hormone','tests_resource','analysis_descartes','analysis_why5','diary','quotes','quests_free','quests_pro','quests_premium','guides_all','tips_all','modules_all','practices_maslow']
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
function getFrequentWord(){
if(!S.diary||!S.diary.length) return {word:'—',count:0};
const stop=new Set(['что','как','это','быть','мне','себя','очень','когда','где','все','весь','потому','поэтому','тоже','еще','уже','только','может','нужно','надо','хочу','хочется','день','сегодня','было','была','были','буду','будет','который','самая','самый','сами','себе','того','также','чтобы','хотя','если','или','и','в','не','на','я','он','она','они','мы','вы','ты','но','а','по','к','у','с','за','о','об','для','там','тут','здесь','сейчас','потом','тогда','много','мало','чуть','почти','совсем','полностью','всегда','никогда','иногда','часто','редко','обычно','так','вот','же','бы','да','нет','мой','твой','наш','ваш','свой','этот','тот','такой','какой','чей','сколько','столько','больше','меньше']);
const text=S.diary.map(e=>e.insights||'').join(' ').toLowerCase();
const words=text.match(/[а-яёa-z]+/g)||[];
const freq={};
words.forEach(w=>{ if(w.length>3&&!stop.has(w)) freq[w]=(freq[w]||0)+1; });
const sorted=Object.entries(freq).sort((a,b)=>b[1]-a[1]);
return sorted.length?{word:sorted[0][0],count:sorted[0][1]}:{word:'—',count:0};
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

// v5.6.4: Баннер вкладки
function renderTabBanner(title, subtitle, icon, onbKey){
return `<div class="tips-hero"><div class="th-icon">${iconSvg(icon,26)}</div><div><h3>${title}</h3><p>${subtitle}</p></div><button class="help-btn dark" onclick="showOnb('${onbKey}')">?</button></div>`;
}

function showOnb(key){
currentOnbKey=key||'wheel';
onbStep=0;
renderOnbStep();
document.getElementById('onbOverlay').classList.add('on');
}
function showOnbIfNeeded(key){
if(S.onbDone&&S.onbDone[key]) return;
showOnb(key);
}

async function refreshPlan(){
if(!userId||!window.firebaseGetDoc) return;
try{
const snap=await window.firebaseGetDoc(window.firebaseDoc(window.firebaseDb,'users',userId));
if(snap.exists()){
const ud=snap.data();
const newPlan=(ud.plan||'free').toLowerCase();
const newExpiry=ud.planExpiresAt||null;
const planChanged=newPlan!==userPlan;
const expiryChanged=newExpiry!==S.planExpiresAt;
if(planChanged||expiryChanged){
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
m.innerHTML=`<div class="modal-handle"></div><button class="modal-close" onclick="closeModal()">✕</button> <h3 style="text-align:center">Что входит в каждый уровень</h3> <div class="tariff-cards"> <div class="tariff-card"> <h4>Free</h4> <div class="tariff-desc">Всё для старта</div> <ul> <li><b>Состояние:</b> Колесо баланса и Карта желаний</li> <li><b>Фокус:</b> Монитор, Трекер, Календарь</li> <li><b>План:</b> Дерево целей, SMART, 1-3-5, Задачи</li> <li><b>Рефлексия:</b> Тест на выгорание, Дневник</li> <li><b>Программы:</b> Вводный квест</li> <li><b>База:</b> 1 гайд и 1 совет в сфере</li> </ul> </div> <div class="tariff-card featured"> <h4>PRO</h4> <div class="tariff-desc">Осознанная работа</div> <ul> <li>Всё из Free</li> <li><b>План:</b> HARD, Эйзенхауэр, Декомпозиция</li> <li><b>Рефлексия:</b> Тесты на гормон и ресурс, 5 Почему</li> <li><b>База:</b> Все 24 гайда и 24 совета</li> <li><b>Программы:</b> Квесты PRO</li> <li class="no">Модули и «Путь вверх» (Premium)</li> </ul> </div> <div class="tariff-card premium-card"> <h4>Premium</h4> <div class="tariff-desc">Полное сопровождение</div> <ul> <li>Всё из PRO</li> <li><b>Программы:</b> 15 модулей + Библиотека</li> <li><b>Программы:</b> «Путь вверх» по Маслоу</li> <li><b>Программы:</b> Все квесты</li> </ul> </div> </div> <div class="tariff-contact"> Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank">@romanistkasecret_bot</a><br> Почта: <a href="mailto:romanistka.secret@yandex.ru">romanistka.secret@yandex.ru</a> <p class="paywall-phrase">«Хочу Карту жизни. Уровень такой-то»</p> </div>`;
document.getElementById('modalOverlay').classList.add('on');
}
function showUpgradeModal() {
const m = document.getElementById('modalContent');
m.innerHTML = `<div class="modal-handle"></div> <button class="modal-close" onclick="closeModal()">✕</button> <h3>Переход на другой уровень</h3> <p class="hint" style="margin-bottom:14px">Чтобы изменить уровень, напиши:</p> <p style="font-size:14px;line-height:1.7;color:var(--ink);margin-bottom:14px"> Telegram: <a href="https://t.me/romanistkasecret_bot" target="_blank" style="color:var(--accent-soft);font-weight:500">@romanistkasecret_bot</a><br> Почта: <a href="mailto:romanistka.secret@yandex.ru" style="color:var(--accent-soft);font-weight:500">romanistka.secret@yandex.ru</a> </p> <p class="hint" style="margin-bottom:14px">С фразой: «Хочу Карту жизни. Уровень такой-то» (Free / PRO / Premium)</p> <button class="btn" onclick="showTariffComparison()" style="margin-bottom:8px">Посмотреть уровни доступа</button> <button class="btn ghost" onclick="closeModal()">Понятно</button>`;
document.getElementById('modalOverlay').classList.add('on');
}

// v5.6.4: Модалка "Как открыть модуль"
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

var S = fresh(), curTab='state', curSub={state:'wheel',focus:'monitor',plan:'tree',reflection:'tests',programs:'quests',base:'guides'};
function fresh(){
const sec={};SECTORS.forEach(s=>sec[s.id]={sign:'empty',score:0,dominantFuel:null});
return {name:'Моя карта',motto:'',sectors:sec,
actions:[{id:'a1',text:'Бегать 3 раза в неделю',sect:'health',pleasant:true,active:true,social:false},{id:'a2',text:'Смотреть кино',sect:'pleasure',pleasant:true,active:false,social:false},{id:'a3',text:'Сдавать отчёты',sect:'work',pleasant:false,active:false,social:false},{id:'a4',text:'Встречи с друзьями',sect:'friends',pleasant:true,active:false,social:true}],
habits:[{id:'h1',text:'Зарядка 5 мин',sect:'health',streak:12,lastDone:new Date().toDateString(),completedDates:[],bestStreak:12,periodicity:'daily'},{id:'h2',text:'Учить 5 слов',sect:'learn',streak:7,lastDone:new Date().toDateString(),completedDates:[],bestStreak:7,periodicity:'daily'}],
goals:[{id:'g1',text:'Английский до B1',sect:'learn',deadline:'2026-09-01',criterion:'Сдать тест B1',progress:33,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null}],
wishes:[{id:'w1',text:'Хочу на море',sect:'pleasure',status:'active',createdAt:Date.now()-864e5*30,note:'',maslowLevel:null,resolveBy:null},{id:'w2',text:'Хочу новую работу',sect:'work',status:'active',createdAt:Date.now()-864e5*10,note:'',maslowLevel:null,resolveBy:null}],
tasks:[], diary:[], dayPlan:null,
history:{},questProgress:{},guideProgress:{},testResults:{},toolsResults:{},
today:new Date().toDateString(),onbDone:{},lastQuoteDate:null,lastQuoteIndex:0,mentorSeen:{},planHistory:[],dailyRecs:null};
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
function migrateAll(){ migrateHabits(); migrateWishes(); migrateGoals(); migrateTasks(); if(!S.dayPlan)S.dayPlan=null; if(!S.mentorSeen)S.mentorSeen={}; if(!S.planHistory)S.planHistory=[]; if(!S.dailyRecs)S.dailyRecs=null; recalcAllGoalPriorities(); }

function save(){
localStorage.setItem(KEY,JSON.stringify(S));
if(userId&&window.firebaseDb){
clearTimeout(saveDebounce);
saveDebounce=setTimeout(()=>{ S.updatedAt=Date.now(); const p={data:S,updatedAt:S.updatedAt,email:userEmail}; if(S._createdAt)p.createdAt=S._createdAt; if(S._lastSignInAt)p.lastSignInAt=S._lastSignInAt; window.firebaseSetDoc(window.firebaseDoc(window.firebaseDb,'users',userId),p,{merge:true}).catch(e=>console.error(e)); },1000);
}
}

function showApp(){ document.getElementById('authOverlay').classList.remove('on'); document.getElementById('mainWrap').style.display='block'; document.getElementById('mainTabs').style.display='flex'; appReady=true; migrateAll(); if(!S.questProgress)S.questProgress={}; if(!S.guideProgress)S.guideProgress={}; if(!S.testResults)S.testResults={}; if(!S.toolsResults)S.toolsResults={}; if(!S._treeOpen)S._treeOpen={}; updateTabLocks(); show(); checkDailyQuote(); }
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
var TITLES={state:'Состояние',focus:'Фокус',plan:'План',reflection:'Рефлексия',programs:'Программы',base:'База',me:'Настройки'};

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

// v5.6.4: банер для Колеса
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
document.getElementById('sectList').innerHTML=SECTORS.map(s=>{const st=S.sectors[s.id];const sc=st.score;const v=getVerdict(sc);const fw=(Math.abs(sc)/10)*50;const fl=sc<0?(50-fw):50;const fc=sc>0?'var(--energy-soft)':sc<0?'#7a6b8a':'#a89f95';const ac=S.actions.filter(a=>a.sect===s.id).length;return `<div class="sect-list-item" onclick="openSectorModal('${s.id}')"><div class="sect-list-head"><div class="sect-list-ic">${icon(s.ic)}</div><div class="sect-list-name">${s.n}</div><div class="sect-list-score" style="color:${fc}">${sc>0?'+':''}${sc}</div></div><div class="sect-list-bar"><div class="sect-list-bar-center"></div><div class="sect-list-bar-fill" style="left:${fl}%;width:${Math.max(fw,2)}%;background:${fc}"></div></div><div style="font-size:10px;color:var(--ink-soft);margin-top:4px">${v.label} · ${ac} действий</div></div>`;}).join('');
}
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

// v5.6.4: банер для Карты желаний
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
// v5.6.4: "В цель" → переключает на Дерево целей
window.changeWishStatus=(id,st)=>{
const w=S.wishes.find(x=>x.id===id);if(!w)return;
if(st==='goal'){
S.goals.push({id:'g'+Date.now(),text:w.text,sect:w.sect,deadline:'',criterion:'',progress:0,priority:'medium',subgoals:[],toolData:{},createdAt:Date.now(),completedAt:null});
S.wishes=S.wishes.filter(x=>x.id!==id);
save();closeModal();renderWishMap();
// Переключаемся на Дерево целей
if(curTab!=='plan'){
  curTab='plan';
  curSub.plan='tree';
} else {
  curSub.plan='tree';
}
show();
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

// v5.6.4: Трекер — subtitle "Добавь из Советов", чип "Сбросить"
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

function renderHabitSection(title,subtitle,habits,sectionClass){
if(!habits.length) return '';
let html=`<div class="program-section-header ${sectionClass}"><h4>${title}</h4><p>${subtitle}</p></div>`;
html+=`<div class="rhythm-habit-list">`;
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

let html=`<div class="rhythm-today"><div class="rhythm-date">${new Date().toLocaleDateString('ru-RU',{weekday:'short',day:'numeric',month:'short'}).toUpperCase()}</div>${circleHtml}`;
if(showPro){
const last7=Array.from({length:7},(_,i)=>getDayKey(-i));
const weekData=last7.map(dk=>{const done=S.habits.filter(h=>h.completedDates.includes(dk)).length;const total=S.habits.length;return{key:dk,pct:total?Math.round(done/total*100):0,done:done===total&&total>0};});
const prevWeek=Array.from({length:7},(_,i)=>getDayKey(-i-7));
const prevDone=prevWeek.filter(dk=>S.habits.some(h=>h.completedDates.includes(dk))).length;
const currDone=last7.filter(dk=>S.habits.some(h=>h.completedDates.includes(dk))).length;
const trend=currDone-prevDone;
const trendPct=prevWeek.length?Math.round((trend/prevWeek.length)*100):0;
const trendClass=trend>0?'up':trend<0?'down':'flat';
const trendArrow=trend>0?'↑':trend<0?'↓':'→';
const trendText=trend>0?`+${trendPct}%`:trend<0?`${trendPct}%`:'без изменений';
const dayLabels=['Вс','Пн','Вт','Ср','Чт','Пт','Сб'];
html+=`<div class="rhythm-trend"><div class="rhythm-trend-head"><h4>Тренд за неделю</h4><span class="rhythm-trend-arrow ${trendClass}">${trendArrow} ${trendText}</span></div><div class="rhythm-trend-dots">${last7.map((dk,i)=>{const d=new Date(dk+'T00:00:00');const label=dayLabels[d.getDay()];const isToday=dk===today;const data=weekData[i];return`<div class="rhythm-trend-dot"><span class="day">${label}</span><div class="circle ${data.done?'done':''} ${isToday?'today':''}"></div><span class="pct">${data.pct}%</span></div>`;}).join('')}</div></div>`;
}
// v5.6.4: subtitle "Добавь из Советов"
html+=renderHabitSection('Программа-минимум · фундамент','Делается даже на нуле энергии. Добавь привычки из раздела «Советы».',freeHabits.filter(h=>getHabitLevel(h)==='free'),'');
if(showPro&&proHabits.length) html+=renderHabitSection('Шаги','Осознанные ритуалы. Делаются, когда есть ресурс.',proHabits,'steps');
if(showPrem&&premHabits.length) html+=renderHabitSection('Программа-максимум · если есть прилив сил','Не обязательна. Сделала — бонус, не сделала — не вини себя.',premHabits,'max');

if(!showPro){
html+=`<div class="tracker-upgrade-cta"><p>🔒 Ещё 8 привычек — в PRO и Premium</p><button class="btn sm pro" onclick="showUpgradeModal()">Получить PRO</button></div>`;
} else if(!showPrem){
html+=`<div class="tracker-upgrade-cta"><p>🔒 Ещё 4 привычки — в Premium</p><button class="btn sm pro" onclick="showUpgradeModal()">Получить Premium</button></div>`;
}

// v5.6.4: чип "Сбросить" вместо "Все", пояснение в банере
html+=`<div class="program-section-header" style="background:var(--accent-pale);color:var(--ink);margin-top:14px"><h4 style="color:var(--ink)">Фокусные сектора</h4><p style="color:var(--ink-soft);font-size:11px">Выбери сферы для фокуса — ниже отобразятся привычки по ним</p></div>`;
html+=`<div class="focus-sectors-row"><button class="focus-sector-chip ${trackerFocusSectors.length===0?'on':''}" onclick="clearTrackerFocus()">Сбросить</button>`;
SECTORS.forEach(s=>{
const isOn=trackerFocusSectors.includes(s.id);
html+=`<button class="focus-sector-chip ${isOn?'on':''}" onclick="toggleTrackerFocus('${s.id}')" style="${isOn?'background:'+SECTOR_COLORS[s.id]:''}">${s.n}</button>`;
});
html+=`</div>`;

if(trackerFocusSectors.length>0){
html+=renderHabitSection('Шаги по фокусным секторам','',filteredHabits.filter(h=>trackerFocusSectors.includes(h.sect)),'');
}

html+=`</div><button class="btn" onclick="openAddHabitModal()" style="margin-bottom:10px">+ Добавить привычку</button>`;
inner.innerHTML=html;
inner.querySelectorAll('.rh-check-btn').forEach(el=>el.onclick=(e)=>{e.stopPropagation();toggleHabitToday(el.dataset.habit);});
}
window.clearTrackerFocus=()=>{trackerFocusSectors=[];renderTracker();};
window.toggleTrackerFocus=(sid)=>{
if(trackerFocusSectors.includes(sid)){trackerFocusSectors=trackerFocusSectors.filter(x=>x!==sid);}
else{trackerFocusSectors.push(sid);}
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
function toggleHabitOnDate(id,dk){const h=S.habits.find(x=>x.id===id);if(!h)return;const i=h.completedDates.indexOf(dk);if(i>=0)h.completedDates.splice(i,1);else h.completedDates.push(dk);recalcStreak(h);save();renderTracker();}
function recalcStreak(h){let s=0;const t=new Date();t.setHours(0,0,0,0);let d=new Date(t);if(!h.completedDates.includes(dateKey(d)))d.setDate(d.getDate()-1);while(true){const dk=dateKey(d);if(h.completedDates.includes(dk)){s++;d.setDate(d.getDate()-1);}else break;if(s>1000)break;}h.streak=s;if(s>(h.bestStreak||0))h.bestStreak=s;}

function renderCalendar(){
const c=document.getElementById('focusCalendarContent');if(!c)return;
const y=goalsCalendarMonth.getFullYear(),m=goalsCalendarMonth.getMonth();
const mn=['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const first=new Date(y,m,1),last=new Date(y,m+1,0),dim=last.getDate();
let sw=first.getDay()-1;if(sw<0)sw=6;
const today=new Date(),tk=dateKey(today);
const byDate={};const add=(d,t,dt)=>{if(!byDate[d])byDate[d]=[];byDate[d].push({type:t,data:dt});};
