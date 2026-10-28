/* ═══════════ قدرات — محرك المنصة ═══════════ */
"use strict";

/* ───── أدوات ───── */
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const AR_DIGITS = ["٠","١","٢","٣","٤","٥","٦","٧","٨","٩"];
const toAr = (n) => String(n).replace(/\d/g, d => AR_DIGITS[+d]);
const LETTERS = ["أ","ب","جـ","د"];
const norm = (s) => (s||"").replace(/ا|أ|إ|آ/g,"ا").replace(/\s+/g," ").trim();

function shuffle(arr, seed){
  const a = arr.slice();
  let rnd = seed ? mulberry32(seed) : Math.random;
  for(let i=a.length-1;i>0;i--){
    const j = Math.floor(rnd()*(i+1));
    [a[i],a[j]] = [a[j],a[i]];
  }
  return a;
}
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function toast(msg){
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(t._tm); t._tm = setTimeout(()=>{t.hidden = true;}, 2200);
}
function todayKey(){ return new Date().toISOString().slice(0,10); }

/* ───── التخزين ───── */
const SKEY = "qudurat_stats_v2";
let STATS = loadStats();
function loadStats(){
  try{ return JSON.parse(localStorage.getItem(SKEY)) || freshStats(); }
  catch(e){ return freshStats(); }
}
function freshStats(){
  return {solved:0, correct:0, days:{}, banks:{}, types:{}, sessions:0, best:0, streak:0, lastDay:null};
}
function saveStats(){ localStorage.setItem(SKEY, JSON.stringify(STATS)); }
function bankStat(sid){ if(!STATS.banks[sid]) STATS.banks[sid] = {a:{}}; return STATS.banks[sid]; }
function recordAnswer(sid, idx, ok){
  const b = bankStat(sid); const prev = b.a[idx];
  if(prev === undefined){ STATS.solved++; }
  else if(prev === 1 && !ok){ STATS.correct--; }
  if(ok && prev !== 1) STATS.correct++;
  b.a[idx] = ok ? 1 : 0;
  const t = STATS.types[_curType] || (STATS.types[_curType] = {s:0,c:0});
  if(prev === undefined){ t.s++; if(ok) t.c++; }
  else if(prev !== 1 && ok) t.c++;
  const d = todayKey();
  STATS.days[d] = (STATS.days[d]||0) + 1;
  // سلسلة الأيام
  if(STATS.lastDay !== d){
    const y = new Date(Date.now()-864e5).toISOString().slice(0,10);
    STATS.streak = (STATS.lastDay === y) ? STATS.streak + 1 : 1;
    STATS.lastDay = d;
  }
  saveStats();
}
let _curType = null;

/* ───── البيانات ───── */
const DATA = {};   // sid → {label, passages, questions}
function loadBank(sid, cb){
  if(DATA[sid]){ cb && cb(); return; }
  const s = document.createElement("script");
  s.src = "data/" + sid + ".js";
  s.onload = () => { DATA[sid] = window.QDATA[sid]; cb && cb(); };
  s.onerror = () => toast("تعذر تحميل البنك: " + sid);
  document.body.appendChild(s);
}

/* ───── التنقل ───── */
function show(id){
  $$(".screen").forEach(x => x.classList.remove("active"));
  $("#" + id).classList.add("active");
  window.scrollTo(0,0);
}
function goHome(){ renderHome(); show("screen-home"); }
function goSetup(){ show("screen-setup"); }
function goStats(){ renderStats(); show("screen-stats"); }

/* ───── الرئيسية ───── */
function renderHome(){
  // badges
  const total = QMETA.total;
  $("#hero-badges").innerHTML =
    `<span class="hbadge">📚 ${toAr(total)} سؤال</span>
     <span class="hbadge">🔀 خلط ذكي للأسئلة والخيارات</span>
     <span class="hbadge">💡 شرح بسيط ومفصل</span>
     <span class="hbadge">📈 تتبع تقدمك</span>`;
  // البنوك — مجمّعة حسب الفئة
  const grid = $("#bank-grid");
  const cats = {};
  QMETA.banks.forEach(b => { (cats[b.cat || "بنوك"] = cats[b.cat || "بنوك"] || []).push(b); });
  grid.innerHTML = "";
  Object.entries(cats).forEach(([cat, banks]) => {
    const h = document.createElement("div");
    h.className = "cat-title";
    h.textContent = cat === "لفظي أساسي" ? "📖 اللفظي" : cat === "كمي" ? "🧮 الكمي" :
                    cat === "بنوك 2025" ? "🔥 بنوك 2025" : "📚 بنوك 2024";
    grid.appendChild(h);
    banks.forEach(b => grid.appendChild(bankCard(b)));
  });
  // الأنواع
  const tg = $("#type-grid"); tg.innerHTML = "";
  Object.entries(QMETA.types).forEach(([t,c]) => {
    const el = document.createElement("div");
    el.className = "type-card";
    el.innerHTML = `<h4>${TYPE_ICONS[t]||"❓"} ${typeLabel(t)}</h4><p>${(QINTROS[t]||["",""])[0].slice(0,80)}…</p><div class="t-count">${toAr(c)} سؤال</div>`;
    tg.appendChild(el);
  });
  // مصغرات الإحصائيات
  const acc = STATS.solved ? Math.round(STATS.correct/STATS.solved*100) : 0;
  $("#mini-stats").innerHTML = `
    <div class="mini-stat"><b>${toAr(STATS.solved)}</b><span>سؤال حللته</span></div>
    <div class="mini-stat"><b>${toAr(acc)}٪</b><span>نسبة الإتقان</span></div>
    <div class="mini-stat"><b>${toAr(STATS.streak)}</b><span>أيام متتالية 🔥</span></div>
    <div class="mini-stat"><b>${toAr(Object.values(STATS.days).reduce((a,b)=>a+b,0))}</b><span>إجمالي المحاولات</span></div>`;
}
function bankCard(b){
  const bs = STATS.banks[b.sid] || {a:{}};
  const done = Object.keys(bs.a).length;
  const pct = Math.min(100, Math.round(done/b.count*100));
  const el = document.createElement("div");
  el.className = "bank-card";
  el.innerHTML = `
    <div class="b-icon">${b.cat==="كمي"?"🧮":"📖"}</div>
    <h3>${b.label}</h3>
    <div class="b-meta">${toAr(b.count)} سؤال</div>
    <div class="b-bar"><div style="width:${pct}%"></div></div>
    <div class="b-pct">${pct>0 ? "أنجزت "+toAr(pct)+"٪" : "لم تبدأ بعد"}</div>`;
  el.onclick = () => { SEL.banks = [b.sid]; goSetup(); renderSetup(); };
  return el;
}
const TYPE_ICONS = {تناظر:"🔗", خطأ:"❌", اكمال:"✍️", قطع:"📄", كمي:"🧮", شاذة:"🚫"};
const TYPE_NAMES = {تناظر:"التناظر اللفظي", خطأ:"الخطأ السياقي", اكمال:"إكمال الجمل", قطع:"استيعاب المقروء", كمي:"الكمي", شاذة:"المفردة الشاذة"};
function typeLabel(t){ return TYPE_NAMES[t] || t; }

/* ───── الإعداد ───── */
const SEL = {banks:[], types:[], count:20, mode:"practice", timer:0};
function renderSetup(){
  // البنوك — مجمّعة حسب الفئة
  const bw = $("#setup-banks");
  const cats = {};
  QMETA.banks.forEach(b => { (cats[b.cat || "بنوك"] = cats[b.cat || "بنوك"] || []).push(b); });
  bw.innerHTML = "";
  Object.entries(cats).forEach(([cat, banks]) => {
    const h = document.createElement("div");
    h.className = "cat-title";
    h.textContent = cat;
    bw.appendChild(h);
    banks.forEach(b => {
      const btn = document.createElement("button");
      btn.innerHTML = `<b>${b.label}</b><br><small>${toAr(b.count)} سؤال — اضغط للدمج ✓</small>`;
      btn.className = SEL.banks.includes(b.sid) ? "on" : "";
      btn.onclick = () => {
        const i = SEL.banks.indexOf(b.sid);
        if(i >= 0) SEL.banks.splice(i,1); else SEL.banks.push(b.sid);
        renderSetup();
      };
      bw.appendChild(btn);
    });
  });
  // الأنواع
  const tw = $("#setup-types"); tw.innerHTML = "";
  Object.keys(QMETA.types).forEach(t => {
    const btn = document.createElement("button");
    btn.innerHTML = `${TYPE_ICONS[t]||"❓"} ${typeLabel(t)}<br><small>${toAr(QMETA.types[t])} سؤال</small>`;
    btn.className = SEL.types.includes(t) ? "on" : "";
    btn.onclick = () => {
      const i = SEL.types.indexOf(t);
      if(i >= 0) SEL.types.splice(i,1); else SEL.types.push(t);
      renderSetup();
    };
  });
  // العدد
  $$("#setup-count button").forEach(b => {
    b.className = +b.dataset.n === SEL.count ? "on" : "";
    b.onclick = () => { SEL.count = +b.dataset.n; renderSetup(); };
  });
  // الوضع
  $$("#setup-mode button").forEach(b => {
    b.className = b.dataset.m === SEL.mode ? "on" : "";
    b.onclick = () => { SEL.mode = b.dataset.m; renderSetup(); };
  });
  // المؤقت
  $$("#setup-timer button").forEach(b => {
    b.className = +b.dataset.t === SEL.timer ? "on" : "";
    b.onclick = () => { SEL.timer = +b.dataset.t; renderSetup(); };
  });
  $("#btn-start").disabled = SEL.banks.length === 0;
}

/* ───── الاختبار ───── */
let QUIZ = null;
function startQuiz(){
  let loaded = 0;
  SEL.banks.forEach(sid => loadBank(sid, () => {
    loaded++;
    if(loaded === SEL.banks.length) beginSession();
  }));
}
function beginSession(){
  let pool = [];
  SEL.banks.forEach(sid => {
    DATA[sid].questions.forEach((q,i) => {
      pool.push(Object.assign({__sid: sid, __i: i}, q));
    });
  });
  if(SEL.types.length) pool = pool.filter(q => SEL.types.includes(q.t));
  if(!pool.length){ toast("لا توجد أسئلة بهذه الاختيارات"); return; }
  const seed = Date.now();
  pool = shuffle(pool, seed);
  if(SEL.count > 0) pool = pool.slice(0, SEL.count);
  QUIZ = {
    qs: pool, n: 0, score: 0, answered: 0,
    mode: SEL.mode, timer: SEL.timer, tleft: SEL.timer,
    results: [], started: Date.now()
  };
  // تحميل القطع من أول بنك موجودة فيه
  QUIZ.passages = {};
  SEL.banks.forEach(sid => Object.assign(QUIZ.passages, DATA[sid].passages || {}));
  $("#quiz-total").textContent = toAr(pool.length);
  $("#quiz-timer").hidden = !SEL.timer;
  if(SEL.timer) startTimer();
  show("screen-quiz");
  renderQuestion();
}
function startTimer(){
  clearInterval(QUIZ._tmr);
  QUIZ._tmr = setInterval(() => {
    QUIZ.tleft--;
    const m = String(Math.floor(QUIZ.tleft/60)).padStart(2,"0");
    const s = String(QUIZ.tleft%60).padStart(2,"0");
    const el = $("#timer-text"); el.textContent = m + ":" + s;
    $("#quiz-timer").classList.toggle("low", QUIZ.tleft <= 15);
    if(QUIZ.tleft <= 0){ clearInterval(QUIZ._tmr); finishQuiz(true); }
  }, 1000);
}

function renderQuestion(){
  const q = QUIZ.qs[QUIZ.n];
  _curType = q.t;
  $("#quiz-pos").textContent = toAr(QUIZ.n + 1);
  $("#quiz-fill").style.width = (QUIZ.n / QUIZ.qs.length * 100) + "%";
  $("#quiz-score").textContent = QUIZ.answered ? `✓ ${toAr(QUIZ.score)}/${toAr(QUIZ.answered)}` : "";
  const card = $("#qcard");
  let html = `<div class="q-type">${TYPE_ICONS[q.t]||""} ${typeLabel(q.t)}${q.g ? '<span class="tag-gen">خيارات مولّدة</span>' : ""}</div>`;
  if(q.p && QUIZ.passages[q.p]){
    const ps = QUIZ.passages[q.p];
    html += `<div class="q-passage"><h4>📄 ${ps.title || "النص"}</h4>${ps.text}</div>`;
  }
  html += `<div class="q-stem">${q.s}</div>`;
  if(q.m === "mcq"){
    html += `<div class="q-opts" id="opts"></div>`;
  } else {
    html += `<div class="q-actions"><button class="btn btn-primary" onclick="revealAnswer()">💡 أظهر الإجابة</button></div>
             <div id="reveal-slot"></div>`;
  }
  html += `<div class="q-actions">
      <button class="btn btn-ghost" onclick="showIntro()">📖 شرح بسيط</button>
      <button class="btn btn-ghost" onclick="showIntro(true)">📖 شرح مفصل</button>
    </div>
    <div id="intro-slot"></div>`;
  card.innerHTML = html;

  if(q.m === "mcq"){
    const wrap = $("#opts");
    let entries;
    if(q.o && Object.keys(q.o).length >= 3){
      entries = Object.entries(q.o).map(([k,v]) => ({txt: v, correct: k === q.a}));
    } else {
      const texts = [q.at, ...(q.go || [])].filter(Boolean);
      entries = texts.map(t => ({txt: t, correct: t === q.at}));
    }
    entries = shuffle(entries);
    if(entries.length && !entries.some(e => e.correct)) entries[0].correct = true;
    entries.forEach((e, i) => {
      const b = document.createElement("button");
      b.className = "q-opt";
      b.innerHTML = `<span class="l">${LETTERS[i]}</span><span>${e.txt}</span>`;
      b._txt = e.txt;
      b.onclick = () => pickOption(b, e.correct, entries);
      wrap.appendChild(b);
    });
  }
  $("#btn-next").style.visibility = "hidden";
}

function pickOption(btn, correct, entries){
  const q = QUIZ.qs[QUIZ.n];
  $$("#opts .q-opt").forEach(b => b.disabled = true);
  entries.forEach((e,i) => {
    const b = $$("#opts .q-opt")[i];
    if(e.correct) b.classList.add("correct");
    else if(b === btn) b.classList.add("wrong");
    else b.classList.add("dim");
  });
  QUIZ.answered++;
  const ok = correct;
  if(ok) QUIZ.score++;
  recordAnswer(q.__sid, q.__i, ok);
  QUIZ.results.push({q, ok, picked: btn ? btn._txt : "", mode:"mcq"});
  if(QUIZ.mode === "practice"){
    showFeedback(ok, q);
  } else {
    $("#btn-next").style.visibility = "visible";
  }
  if(QUIZ.answered === QUIZ.qs.length) $("#btn-next").textContent = "النتيجة ←";
  else $("#btn-next").textContent = "التالي ←";
}

function revealAnswer(){
  const q = QUIZ.qs[QUIZ.n];
  $("#reveal-slot").innerHTML = `
    <div class="reveal-box">
      <h5>✅ الإجابة الصحيحة</h5>
      <div style="font-size:16px;font-weight:700;color:var(--brand-dark)">${q.at || q.o?.[q.a] || "—"}</div>
      ${q.e ? `<div class="q-expl" style="margin-top:10px"><h5>💡 الشرح</h5>${q.e}</div>` : ""}
      <div class="reveal-actions">
        <button class="btn btn-primary" onclick="selfGrade(true)">✓ عرفتها</button>
        <button class="btn btn-ghost" onclick="selfGrade(false)">✗ لم أعرفها</button>
      </div>
    </div>`;
}
function selfGrade(ok){
  const q = QUIZ.qs[QUIZ.n];
  QUIZ.answered++;
  if(ok) QUIZ.score++;
  recordAnswer(q.__sid, q.__i, ok);
  QUIZ.results.push({q, ok, picked:"—", mode:"reveal"});
  advance();
}
function showFeedback(ok, q){
  const qTypeIntro = (QINTROS[q.t] || ["",""]);
  const box = document.createElement("div");
  box.className = "q-feedback " + (ok ? "ok" : "bad");
  box.innerHTML = `
    <b>${ok ? "🎉 إجابة صحيحة!" : "❌ إجابة خاطئة"}</b>
    ${ok ? "" : `الإجابة الصحيحة: <b style="display:inline">${q.at || q.o?.[q.a] || ""}</b>`}
    ${q.e ? `<div class="q-expl"><h5>💡 الشرح المفصّل</h5>${q.e}</div>` : ""}`;
  $("#qcard").appendChild(box);
  $("#btn-next").style.visibility = "visible";
}
function showIntro(detailed){
  const q = QUIZ.qs[QUIZ.n];
  const intro = (QINTROS[q.t] || ["لا يوجد شرح",""])[detailed ? 1 : 0];
  $("#intro-slot").innerHTML = `<div class="q-expl"><h5>${detailed ? "📖 الشرح المفصل" : "📖 الشرح البسيط"}</h5>${intro}</div>`;
}
function nextQuestion(){
  const q = QUIZ.qs[QUIZ.n];
  if(QUIZ.mode === "practice" && q.m === "mcq" && !QUIZ.results.some(r => r.q === q)){
    toast("اختر إجابة أولاً");
    return;
  }
  if(q.m === "reveal" && !QUIZ.results.some(r => r.q === q)){
    toast("اضغط «أظهر الإجابة» ثم قيّم نفسك");
    return;
  }
  advance();
}
function advance(){
  QUIZ.n++;
  if(QUIZ.n >= QUIZ.qs.length){ finishQuiz(); return; }
  renderQuestion();
  $("#btn-next").textContent = "التالي ←";
}
function quitQuiz(){
  if(QUIZ && QUIZ._tmr) clearInterval(QUIZ._tmr);
  if(confirm("هل تريد إنهاء الاختبار؟ سيتم احتساب ما حللته فقط.")){
    if(QUIZ && QUIZ.answered > 0) finishQuiz(true);
    else goHome();
  } else if(QUIZ && QUIZ.timer){ startTimer(); }
}
function finishQuiz(early){
  clearInterval(QUIZ._tmr);
  STATS.sessions++;
  saveStats();
  const total = QUIZ.answered || 1;
  const score = QUIZ.score;
  const pct = Math.round(score/total*100);
  const msgs = pct >= 90 ? "ممتاز! مستوى احترافي 🏆" : pct >= 75 ? "رائع! قريب من الكمال 💪" :
               pct >= 50 ? "جيد — واصل التدريب 📈" : "لا بأس، التدريب يصنع الفرق 🌱";
  $("#result-hero").innerHTML = `
    <div class="r-score">${toAr(pct)}٪</div>
    <div class="r-msg">${msgs}</div>
    <div class="r-details">
      <div><b>${toAr(score)}</b><span>صحيحة</span></div>
      <div><b>${toAr(total-score)}</b><span>خاطئة</span></div>
      <div><b>${toAr(QUIZ.qs.length)}</b><span>إجمالي الأسئلة</span></div>
      <div><b>${Math.round((Date.now()-QUIZ.started)/1000)}ث</b><span>الزمن</span></div>
    </div>`;
  show("screen-result");
  $("#review-list").innerHTML = "";
}
function reviewQuiz(){
  const list = $("#review-list");
  list.innerHTML = QUIZ.results.map((r, i) => {
    const q = r.q;
    return `<div class="review-item">
      <div class="ri-stem">${toAr(i+1)}. ${q.s}</div>
      ${q.p && QUIZ.passages[q.p] ? "" : ""}
      <div class="ri-line">الإجابة الصحيحة: <span class="ok">${q.at || q.o?.[q.a] || "—"}</span></div>
      ${r.mode === "mcq" ? `<div class="ri-line">اخترت: <span class="${r.ok?"ok":"bad"}">${r.picked}</span> ${r.ok?"✓":"✗"}</div>` : `<div class="ri-line">تقييمك لنفسك: <span class="${r.ok?"ok":"bad"}">${r.ok?"عرفتها":"لم أعرفها"}</span></div>`}
      ${q.e ? `<div class="ri-expl">💡 ${q.e}</div>` : ""}
    </div>`;
  }).join("");
  list.scrollIntoView({behavior:"smooth"});
}

/* ───── الإحصائيات ───── */
function renderStats(){
  const acc = STATS.solved ? Math.round(STATS.correct/STATS.solved*100) : 0;
  const daysArr = [];
  for(let i=13;i>=0;i--){
    const d = new Date(Date.now()-i*864e5).toISOString().slice(0,10);
    daysArr.push({d, n: STATS.days[d]||0});
  }
  const maxN = Math.max(1, ...daysArr.map(x=>x.n));
  const banksDone = QMETA.banks.filter(b => {
    const bs = STATS.banks[b.sid]; return bs && Object.keys(bs.a).length >= b.count;
  }).length;
  $("#stats-grid").innerHTML = `
    <div class="stat-box"><b>${toAr(STATS.solved)}</b><span>سؤال حللته</span></div>
    <div class="stat-box"><b>${toAr(acc)}٪</b><span>نسبة الإتقان</span></div>
    <div class="stat-box"><b>${toAr(STATS.correct)}</b><span>إجابات صحيحة</span></div>
    <div class="stat-box"><b>${toAr(banksDone)}/${toAr(QMETA.banks.length)}</b><span>أقسام أكملتها</span></div>
    <div class="stat-box"><b>${toAr(STATS.sessions)}</b><span>اختبارات</span></div>
    <div class="stat-box"><b>${toAr(STATS.streak)} 🔥</b><span>أيام متتالية</span></div>`;
  $("#chart-days").innerHTML = daysArr.map(x =>
    `<div class="bar-wrap"><div class="bar" style="height:${Math.max(3, x.n/maxN*100)}%" title="${x.n}"></div><div class="bar-label">${x.d.slice(8)}</div></div>`).join("");
  // البنوك
  $("#stats-banks").innerHTML = QMETA.banks.map(b => {
    const bs = STATS.banks[b.sid] || {a:{}};
    const done = Object.keys(bs.a).length;
    const pct = Math.min(100, done/b.count*100);
    const complete = done >= b.count;
    return `<div class="bank-progress ${complete?"done":""}">
      <h4><span>${b.label}</span><small>${toAr(done)}/${toAr(b.count)} • ${toAr(Math.round(pct))}٪</small></h4>
      <div class="bp-track"><div class="bp-fill" style="width:${pct}%"></div></div>
      ${complete ? '<div class="bp-done">✓ أكملت هذا القسم بالكامل — أحسنت!</div>' : ""}
    </div>`;
  }).join("");
  // الأنواع
  const rows = Object.entries(QMETA.types).map(([t,c]) => {
    const st = STATS.types[t] || {s:0,c:0};
    const pct = c ? Math.round(st.s/c*100) : 0;
    return `<div class="type-row">
      <div class="tr-name">${TYPE_ICONS[t]||""} ${typeLabel(t)}</div>
      <div class="tr-bar"><div style="width:${pct}%"></div></div>
      <div class="tr-num">${toAr(st.s)}/${toAr(c)} • صواب ${toAr(st.s? Math.round(st.c/st.s*100):0)}٪</div>
    </div>`;
  }).join("");
  $("#stats-types").innerHTML = rows;
}
function resetStats(){
  if(confirm("سيتم مسح كل إحصائياتك نهائياً. متأكد؟")){
    STATS = freshStats(); saveStats(); renderStats(); toast("تم التصفير");
  }
}

/* ───── لوحة المفاتيح ───── */
document.addEventListener("keydown", e => {
  if(!$("#screen-quiz").classList.contains("active")) return;
  if(e.key >= "1" && e.key <= "4"){
    const opts = $$("#opts .q-opt");
    const i = +e.key - 1;
    if(opts[i] && !opts[i].disabled) opts[i].click();
  }
  if(e.key === "Enter"){
    const nx = $("#btn-next");
    if(nx && nx.style.visibility !== "hidden") nx.click();
  }
});

/* ───── الإقلاع ───── */
window.QDATA = window.QDATA || {};
renderHome();
