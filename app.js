/* ═══════════ قدرات — محرك المنصة (تحكم كامل) ═══════════ */
"use strict";

/* ───── أدوات ───── */
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const AR_DIGITS = ["٠","١","٢","٣","٤","٥","٦","٧","٨","٩"];
const toAr = (n) => String(n).replace(/\d/g, d => AR_DIGITS[+d]);
const LETTERS = ["أ","ب","جـ","د"];
const norm = (s) => (s || "").replace(/[أإآ]/g, "ا").replace(/جـ/g, "ج").replace(/\s+/g, " ").trim();

function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shuffle(arr, seed){
  const a = arr.slice();
  const rnd = seed ? mulberry32(seed) : Math.random;
  for(let i = a.length - 1; i > 0; i--){
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function toast(msg){
  const t = $("#toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(t._tm); t._tm = setTimeout(() => { t.hidden = true; }, 2200);
}
function todayKey(){ return new Date().toISOString().slice(0, 10); }

/* ───── التخزين ───── */
const SKEY = "qudurat_stats_v4";
let STATS = loadStats();
function freshStats(){
  return {solved:0, correct:0, days:{}, banks:{}, types:{}, subtypes:{}, bankAcc:{},
          sessions:0, best:0, streak:0, lastDay:null, fav:{}, wrong:{}, seen:{},
          history:[], totalMs:0, byMode:{practice:{s:0,c:0}, exam:{s:0,c:0}, sim:{s:0,c:0}}};
}
function loadStats(){
  try{
    const s = JSON.parse(localStorage.getItem(SKEY));
    if(!s) return freshStats();
    const f = freshStats();
    const m = Object.assign(f, s, {
      fav: s.fav || {}, wrong: s.wrong || {}, seen: s.seen || {},
      banks: s.banks || {}, types: s.types || {}, days: s.days || {},
      subtypes: s.subtypes || {}, bankAcc: s.bankAcc || {}, history: s.history || [],
      byMode: Object.assign({practice:{s:0,c:0}, exam:{s:0,c:0}, sim:{s:0,c:0}}, s.byMode || {})
    });
    return m;
  }catch(e){ return freshStats(); }
}
function saveStats(){ try{ localStorage.setItem(SKEY, JSON.stringify(STATS)); }catch(e){} }
function bankStat(sid){ if(!STATS.banks[sid]) STATS.banks[sid] = {a:{}}; return STATS.banks[sid]; }
function isFav(sid, i){ return !!(STATS.fav[sid] && STATS.fav[sid][i]); }
function isWrong(sid, i){ return !!(STATS.wrong[sid] && STATS.wrong[sid][i]); }
function isSeen(sid, i){ return !!(STATS.seen[sid] && STATS.seen[sid][i]); }
function toggleFavAt(sid, i){
  if(!STATS.fav[sid]) STATS.fav[sid] = {};
  if(STATS.fav[sid][i]) delete STATS.fav[sid][i]; else STATS.fav[sid][i] = 1;
  saveStats();
  return !!STATS.fav[sid][i];
}
let _curType = null, _curQ = null;

function recordAnswer(sid, idx, ok, ms, subtype, mode){
  const b = bankStat(sid);
  const prev = b.a[idx];
  if(prev === undefined) STATS.solved++;
  if(ok && prev !== 1) STATS.correct++;
  if(prev === 1 && !ok) STATS.correct--;
  b.a[idx] = ok ? 1 : 0;
  if(!STATS.seen[sid]) STATS.seen[sid] = {};
  STATS.seen[sid][idx] = 1;
  if(!STATS.wrong[sid]) STATS.wrong[sid] = {};
  if(ok) delete STATS.wrong[sid][idx]; else STATS.wrong[sid][idx] = 1;
  const t = STATS.types[_curType] || (STATS.types[_curType] = {s:0, c:0, ms:0});
  if(prev === undefined){ t.s++; if(ok) t.c++; }
  else if(prev !== 1 && ok) t.c++;
  if(ms) { t.ms = (t.ms || 0) + ms; STATS.totalMs = (STATS.totalMs || 0) + ms; }
  if(subtype){
    const st = STATS.subtypes[subtype] || (STATS.subtypes[subtype] = {s:0, c:0, ms:0});
    if(prev === undefined){ st.s++; if(ok) st.c++; } else if(prev !== 1 && ok) st.c++;
    if(ms) st.ms = (st.ms || 0) + ms;
  }
  const ba = STATS.bankAcc[sid] || (STATS.bankAcc[sid] = {s:0, c:0});
  if(prev === undefined){ ba.s++; if(ok) ba.c++; } else if(prev !== 1 && ok) ba.c++;
  const md = STATS.byMode[mode || "practice"] || (STATS.byMode[mode || "practice"] = {s:0, c:0});
  if(prev === undefined){ md.s++; if(ok) md.c++; } else if(prev !== 1 && ok) md.c++;
  const d = todayKey();
  STATS.days[d] = (STATS.days[d] || 0) + 1;
  if(STATS.lastDay !== d){
    const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    STATS.streak = (STATS.lastDay === y) ? STATS.streak + 1 : 1;
    STATS.lastDay = d;
  }
  saveStats();
}

/* ───── البيانات ───── */
const DATA = {};
function loadBank(sid, cb){
  if(DATA[sid]){ cb && cb(); return; }
  const s = document.createElement("script");
  s.src = "data/" + sid + ".js";
  s.onload = () => { DATA[sid] = window.QDATA[sid]; cb && cb(); };
  s.onerror = () => toast("تعذر تحميل البنك: " + sid);
  document.body.appendChild(s);
}
function loadAllBanks(cb){
  let n = 0;
  if(!QMETA.banks.length){ cb && cb(); return; }
  QMETA.banks.forEach(b => loadBank(b.sid, () => { if(++n === QMETA.banks.length) cb && cb(); }));
}
function bankLabel(sid){
  const b = QMETA.banks.find(x => x.sid === sid);
  return b ? b.label : sid;
}

/* ───── التنقل ───── */
const ROUTES = {
  "": "screen-home", "/": "screen-home", "/home": "screen-home", "/index.html": "screen-home",
  "/statistics": "screen-stats", "/stats": "screen-stats", "/statistics.html": "screen-stats",
  "/browse": "screen-browse", "/exam": "screen-exam", "/setup": "screen-setup"
};
function currentPath(){
  // يدعم الرابط النظيف (/statistics) والهاش (#/statistics)
  let p = "";
  try{ p = (location.pathname || "").replace(/\/+$/, ""); }catch(e){}
  // لو كنا داخل مجلد فرعي (مثل GitHub Pages) خذ آخر مقطع
  if(p && !ROUTES[p]){
    const seg = p.split("/").filter(Boolean).pop();
    if(seg) p = "/" + seg;
  }
  if(!p || p === "/index.html"){
    const h = (location.hash || "").replace(/^#/, "");
    if(h) p = h;
  }
  return p || "/";
}
function setRoute(path){
  try{
    if(location.hash !== "#" + path) location.hash = path;
  }catch(e){}
}
function show(id){
  $$(".screen").forEach(x => x.classList.remove("active"));
  const el = $("#" + id);
  if(el) el.classList.add("active");
  window.scrollTo(0, 0);
}
function goHome(){ setRoute("/"); renderHome(); show("screen-home"); }
function goSetup(){ setRoute("/setup"); show("screen-setup"); renderSetup(); }
function goStats(){ setRoute("/statistics"); show("screen-stats"); renderStats(); }
function goExam(){ setRoute("/exam"); show("screen-exam"); renderExam(); }
function goBrowse(){ setRoute("/browse"); show("screen-browse"); renderBrowseFilters(); browseReset(); }
function routeFromHash(){
  const p = currentPath();
  const id = ROUTES[p];
  if(id === "screen-home"){ renderHome(); show(id); return; }
  if(id === "screen-stats"){ show(id); renderStats(); return; }
  if(id === "screen-browse"){ show(id); renderBrowseFilters(); browseReset(); return; }
  if(id === "screen-exam"){ show(id); renderExam(); return; }
  if(id === "screen-setup"){ show(id); renderSetup(); return; }
  renderHome(); show("screen-home");
}
window.addEventListener("hashchange", () => {
  if($("#screen-quiz").classList.contains("active")) return;
  routeFromHash();
});

/* ───── الرئيسية ───── */
const TYPE_ICONS = {تناظر:"🔗", خطأ:"❌", اكمال:"✍️", قطع:"📄", كمي:"🧮", شاذة:"🚫"};
const TYPE_NAMES = {تناظر:"التناظر اللفظي", خطأ:"الخطأ السياقي", اكمال:"إكمال الجمل",
                    قطع:"استيعاب المقروء", كمي:"الكمي", شاذة:"المفردة الشاذة"};
function typeLabel(t){ return TYPE_NAMES[t] || t; }

function renderHome(){
  const favN = Object.values(STATS.fav).reduce((a, o) => a + Object.keys(o).length, 0);
  $("#hero-badges").innerHTML =
    `<span class="hbadge">📚 ${toAr(QMETA.total)} سؤال</span>
     <span class="hbadge">📚 ${toAr(QMETA.banks.length)} بنك وتجميع</span>
     <span class="hbadge">✅ ٤ خيارات لكل سؤال</span>
     <span class="hbadge">⭐ ${toAr(favN)} مفضلة</span>`;

  const grid = $("#bank-grid");
  grid.innerHTML = "";
  const cats = {};
  QMETA.banks.forEach(b => { (cats[b.cat || "بنوك"] = cats[b.cat || "بنوك"] || []).push(b); });
  const CAT_ICON = {"لفظي أساسي":"📖 اللفظي", "كمي":"🧮 الكمي", "بنوك 2025":"🔥 بنوك 2025",
    "بنوك 2024":"📚 بنوك 2024", "أوراق الأقسام":"🗂️ أوراق الأقسام (الأكثر تكراراً)"};
  Object.entries(cats).forEach(([cat, banks]) => {
    const h = document.createElement("div");
    h.className = "cat-title";
    h.textContent = CAT_ICON[cat] || cat;
    grid.appendChild(h);
    banks.forEach(b => grid.appendChild(bankCard(b)));
  });

  const tg = $("#type-grid"); tg.innerHTML = "";
  Object.entries(QMETA.types).forEach(([t, c]) => {
    const el = document.createElement("div");
    el.className = "type-card clickable";
    el.innerHTML = `<h4>${TYPE_ICONS[t] || "❓"} ${typeLabel(t)}</h4>
      <p>${(QINTROS[t] || ["", ""])[0].slice(0, 78)}…</p>
      <div class="t-count">${toAr(c)} سؤال — اضغط للتصفح</div>`;
    el.onclick = () => { goBrowse(); FLT.types = [t]; renderBrowseFilters(); browseReset(); };
    tg.appendChild(el);
  });

  const acc = STATS.solved ? Math.round(STATS.correct / STATS.solved * 100) : 0;
  $("#mini-stats").innerHTML = `
    <div class="mini-stat"><b>${toAr(STATS.solved)}</b><span>سؤال حللته</span></div>
    <div class="mini-stat"><b>${toAr(acc)}٪</b><span>نسبة الإتقان</span></div>
    <div class="mini-stat"><b>${toAr(STATS.streak)}</b><span>أيام متتالية 🔥</span></div>
    <div class="mini-stat"><b>${toAr(favN)}</b><span>⭐ مفضلاتك</span></div>`;
}
function bankCard(b){
  const bs = STATS.banks[b.sid] || {a:{}};
  const done = Object.keys(bs.a).length;
  const pct = Math.min(100, Math.round(done / b.count * 100));
  const el = document.createElement("div");
  el.className = "bank-card";
  el.innerHTML = `
    <div class="b-icon">${(b.cat === "كمي") ? "🧮" : (b.cat === "بنوك 2025") ? "🔥" : "📖"}</div>
    <h3>${b.label}</h3>
    <div class="b-meta">${toAr(b.count)} سؤال • ٤ خيارات</div>
    <div class="b-bar"><div style="width:${pct}%"></div></div>
    <div class="b-pct">${pct > 0 ? "أنجزت " + toAr(pct) + "٪ (" + toAr(done) + ")" : "لم تبدأ بعد"}</div>`;
  el.onclick = () => { SEL.banks = [b.sid]; goSetup(); };
  return el;
}

/* ───── الإعداد ───── */
const SEL = {banks:[], types:[], source:"all", count:20, order:"random", mode:"practice", timer:0};
function selAllBanks(v){ SEL.banks = v ? QMETA.banks.map(b => b.sid) : []; renderSetup(); }
function selAllTypes(v){ SEL.types = v ? Object.keys(QMETA.types) : []; renderSetup(); }

function renderSetup(){
  // البنوك
  const bw = $("#setup-banks");
  const cats = {};
  QMETA.banks.forEach(b => { (cats[b.cat || "بنوك"] = cats[b.cat || "بنوك"] || []).push(b); });
  bw.innerHTML = "";
  Object.entries(cats).forEach(([cat, banks]) => {
    const h = document.createElement("div");
    h.className = "cat-title"; h.textContent = cat;
    bw.appendChild(h);
    banks.forEach(b => {
      const btn = document.createElement("button");
      btn.innerHTML = `<b>${b.label}</b><br><small>${toAr(b.count)} سؤال</small>`;
      btn.className = SEL.banks.includes(b.sid) ? "on" : "";
      btn.onclick = () => {
        const i = SEL.banks.indexOf(b.sid);
        if(i >= 0) SEL.banks.splice(i, 1); else SEL.banks.push(b.sid);
        renderSetup();
      };
      bw.appendChild(btn);
    });
  });
  // الأنواع
  const tw = $("#setup-types"); tw.innerHTML = "";
  Object.entries(QMETA.types).forEach(([t, c]) => {
    const btn = document.createElement("button");
    btn.innerHTML = `${TYPE_ICONS[t] || "❓"} ${typeLabel(t)}<br><small>${toAr(c)} سؤال</small>`;
    btn.className = SEL.types.includes(t) ? "on" : "";
    btn.onclick = () => {
      const i = SEL.types.indexOf(t);
      if(i >= 0) SEL.types.splice(i, 1); else SEL.types.push(t);
      renderSetup();
    };
    tw.appendChild(btn);
  });
  bindRow("#setup-source", "s", "source");
  bindRow("#setup-count", "n", "count", true);
  bindRow("#setup-order", "o", "order");
  bindRow("#setup-mode", "m", "mode");
  bindRow("#setup-timer", "t", "timer", true);

  const nBanks = SEL.banks.length;
  const label = nBanks === 0 ? "لم تختر بنكاً" :
    (nBanks === 1 ? bankLabel(SEL.banks[0]) : toAr(nBanks) + " بنوك مدمجة");
  $("#setup-summary").textContent = label;
  $("#btn-start").disabled = nBanks === 0;
}
function bindRow(sel, dataKey, prop, numeric){
  $$(sel + " button").forEach(b => {
    const v = b.dataset[dataKey];
    b.className = (numeric ? +v === SEL[prop] : v === SEL[prop]) ? "on" : "";
    b.onclick = () => { SEL[prop] = numeric ? +v : v; renderSetup(); };
  });
}

/* ───── بناء مجموعة الأسئلة ───── */
function collectPool(sids, types, source){
  let pool = [];
  sids.forEach(sid => {
    const d = DATA[sid];
    if(!d) return;
    d.questions.forEach((q, i) => {
      if(types.length && !types.includes(q.t)) return;
      if(source === "new" && isSeen(sid, i)) return;
      if(source === "wrong" && !isWrong(sid, i)) return;
      if(source === "fav" && !isFav(sid, i)) return;
      pool.push(Object.assign({__sid: sid, __i: i}, q));
    });
  });
  return pool;
}

let QUIZ = null;
function startQuiz(){
  if(!SEL.banks.length){ toast("اختر بنكاً واحداً على الأقل"); return; }
  loadAllBanks(() => launchQuiz(collectPool(SEL.banks, SEL.types, SEL.source), {
    mode: SEL.mode, timer: SEL.timer, order: SEL.order, count: SEL.count
  }));
}
function launchQuiz(pool, opt){
  if(!pool.length){ toast("لا توجد أسئلة بهذه الاختيارات"); return; }
  if(opt.order === "random") pool = shuffle(pool, Date.now());
  if(opt.count > 0) pool = pool.slice(0, opt.count);
  QUIZ = {
    qs: pool, n: 0, score: 0, answered: 0,
    mode: opt.mode, timer: opt.timer, tleft: opt.timer,
    results: [], started: Date.now(), passages: {},
    kind: opt.kind || opt.mode, label: opt.label || "",
    sections: opt.sections || null, sIdx: 0, qStart: Date.now()
  };
  SEL.banks.forEach(sid => Object.assign(QUIZ.passages, (DATA[sid] || {}).passages || {}));
  $("#quiz-total").textContent = toAr(pool.length);
  $("#quiz-timer").hidden = !opt.timer;
  $("#jump-panel").hidden = true;
  if(opt.timer) startTimer(); else { clearInterval(QUIZ._tmr); }
  show("screen-quiz");
  renderQuestion();
}
function startTimer(){
  clearInterval(QUIZ._tmr);
  const upd = () => {
    const m = String(Math.floor(Math.max(0, QUIZ.tleft) / 60)).padStart(2, "0");
    const s = String(Math.max(0, QUIZ.tleft) % 60).padStart(2, "0");
    $("#timer-text").textContent = m + ":" + s;
    $("#quiz-timer").classList.toggle("low", QUIZ.tleft <= 15);
  };
  upd();
  QUIZ._tmr = setInterval(() => {
    QUIZ.tleft--; upd();
    if(QUIZ.tleft <= 0){ clearInterval(QUIZ._tmr); finishQuiz(true); }
  }, 1000);
}

/* ───── عرض السؤال ───── */
function renderQuestion(){
  const q = QUIZ.qs[QUIZ.n];
  _curType = q.t; _curQ = q;
  QUIZ.qStart = Date.now();
  const isSim = !!(QUIZ.sections);
  const secB = $("#sec-banner");
  if(secB){
    secB.hidden = !isSim;
    if(isSim){
      const s = QUIZ.sections[QUIZ.sIdx];
      const inSec = QUIZ.results.filter(r => {
        const i = QUIZ.qs.indexOf(r.q);
        return i >= s.start && i <= s.end;
      }).length;
      secB.innerHTML = `<span class="sb-name">${s.name}</span>
        <span class="sb-meta">${toAr(QUIZ.sIdx + 1)} من ${toAr(QUIZ.sections.length)} •
        القسم: ${toAr(inSec)}/${toAr(s.end - s.start + 1)} سؤال</span>`;
    }
  }
  const secBtn = $("#btn-secnext");
  if(secBtn) secBtn.hidden = !isSim;
  if(QUIZ.sections){
    const s = QUIZ.sections[QUIZ.sIdx];
    $("#quiz-pos").textContent = toAr(QUIZ.n - s.start + 1);
    $("#quiz-total").textContent = toAr(s.end - s.start + 1);
    $("#quiz-fill").style.width = ((QUIZ.n - s.start + 1) / (s.end - s.start + 1) * 100) + "%";
  } else {
    $("#quiz-pos").textContent = toAr(QUIZ.n + 1);
    $("#quiz-fill").style.width = (QUIZ.n / QUIZ.qs.length * 100) + "%";
  }
  $("#quiz-score").textContent = QUIZ.answered ? `✓ ${toAr(QUIZ.score)}/${toAr(QUIZ.answered)}` : "";
  $("#btn-fav").textContent = isFav(q.__sid, q.__i) ? "★" : "☆";
  $("#btn-fav").classList.toggle("on", isFav(q.__sid, q.__i));
  const done = QUIZ.results.find(r => r.q === q);

  const card = $("#qcard");
  let html = `<div class="q-top">
      <span class="q-type">${TYPE_ICONS[q.t] || ""} ${typeLabel(q.t)}</span>
      ${q.st ? `<span class="q-sub">${q.st}</span>` : ""}
      <span class="q-src">${bankLabel(q.__sid)}</span>
      ${q.pad ? '<span class="tag-pad">خيار مكتمل</span>' : ""}
    </div>`;
  if(q.p && QUIZ.passages[q.p]){
    const ps = QUIZ.passages[q.p];
    html += `<div class="q-passage"><h4>📄 ${ps.title || "النص"}</h4>${ps.text}</div>`;
  }
  html += `<div class="q-stem">${q.s}</div>`;
  if(q.m === "mcq" || q.o){
    html += `<div class="q-opts" id="opts"></div>`;
  } else {
    html += `<div class="q-actions"><button class="btn btn-primary" onclick="revealAnswer()">💡 أظهر الإجابة</button></div>
             <div id="reveal-slot"></div>`;
  }
  html += `<div class="q-actions">
      <button class="btn btn-ghost" onclick="showIntro(false)">📖 شرح بسيط</button>
      <button class="btn btn-ghost" onclick="showIntro(true)">📖 شرح مفصل</button>
      <button class="btn btn-ghost" onclick="toggleFav();renderQuestion()">${isFav(q.__sid, q.__i) ? "★ إزالة من المفضلة" : "☆ أضف للمفضلة"}</button>
    </div>
    <div id="intro-slot"></div>`;
  card.innerHTML = html;

  if(q.m === "mcq" || q.o){
    const entries = optionEntries(q);
    q.__entries = entries;
    const wrap = $("#opts");
    entries.forEach((e, i) => {
      const b = document.createElement("button");
      b.className = "q-opt";
      b.innerHTML = `<span class="l">${LETTERS[i]}</span><span>${e.txt}</span>`;
      b._txt = e.txt;
      b.onclick = () => pickOption(b, e.correct, entries);
      if(done){
        b.disabled = true;
        if(e.correct) b.classList.add("correct");
        else if(done.pickedIdx === i) b.classList.add("wrong");
        else b.classList.add("dim");
      }
      wrap.appendChild(b);
    });
  }
  if(done){
    if(done.mode === "mcq") showFeedback(done.ok, q);
    else $("#reveal-slot").innerHTML = revealHtml(q);
  }
  if(QUIZ.sections){
    const s = QUIZ.sections[QUIZ.sIdx];
    const lastOfSec = QUIZ.n >= s.end;
    const lastAll = QUIZ.sIdx >= QUIZ.sections.length - 1;
    $("#btn-next").textContent = lastOfSec
      ? (lastAll ? "النتيجة النهائية ←" : "القسم التالي ←") : "التالي ←";
    $("#btn-prev").disabled = QUIZ.n <= s.start;
  } else {
    $("#btn-next").textContent = (QUIZ.n === QUIZ.qs.length - 1) ? "النتيجة ←" : "التالي ←";
    $("#btn-prev").disabled = QUIZ.n === 0;
  }
  buildJump();
}
function optionEntries(q){
  // ضمان 4 خيارات في الواجهة أيضاً (احتياط)
  let opts = q.o ? Object.entries(q.o).filter(([k, v]) => v) : [];
  const ans = q.at || (q.o ? (q.o[q.a] || "") : "");
  if(opts.length < 4){
    const have = opts.map(([, v]) => v);
    const gens = ["لا شيء ممّا ذُكر", "جميع ما ذُكر", "لا يمكن التحديد", "غير ذلك"];
    for(const g of gens){
      if(opts.length >= 4) break;
      if(!have.includes(g)){ opts.push(["؟", g]); have.push(g); }
    }
  }
  let entries = opts.map(([k, v]) => ({txt: v, correct: k === q.a || (ans && norm(v) === norm(ans))}));
  // لو ما فيه صحيح محدد، اعتبر نص الإجابة هو الصحيح
  if(!entries.some(e => e.correct)){
    const i = entries.findIndex(e => norm(e.txt) === norm(ans));
    if(i >= 0) entries[i].correct = true;
    else if(entries.length) entries[0].correct = true;
  }
  return shuffle(entries, (q.__sid.length * 131 + q.__i * 17) || 7);
}
function pickOption(btn, correct, entries){
  const q = QUIZ.qs[QUIZ.n];
  if(QUIZ.results.some(r => r.q === q)) return;
  const idx = entries.indexOf(entries.find(e => e.txt === btn._txt));
  $$("#opts .q-opt").forEach(b => b.disabled = true);
  entries.forEach((e, i) => {
    const b = $$("#opts .q-opt")[i];
    if(e.correct) b.classList.add("correct");
    else if(b === btn) b.classList.add("wrong");
    else b.classList.add("dim");
  });
  QUIZ.answered++;
  if(correct) QUIZ.score++;
  const _ms = QUIZ.qStart ? (Date.now() - QUIZ.qStart) : 0;
  recordAnswer(q.__sid, q.__i, correct, _ms, q.st, QUIZ.kind || QUIZ.mode);
  QUIZ.results.push({q, ok: correct, picked: btn._txt, pickedIdx: idx, mode: "mcq", ms: _ms});
  if(QUIZ.mode === "practice") showFeedback(correct, q);
  $("#btn-next").textContent = (QUIZ.n === QUIZ.qs.length - 1) ? "النتيجة ←" : "التالي ←";
  buildJump();
}
function revealHtml(q){
  return `<div class="reveal-box">
      <h5>✅ الإجابة الصحيحة</h5>
      <div style="font-size:16px;font-weight:700;color:#7dd3fc">${q.at || (q.o ? q.o[q.a] : "") || "—"}</div>
      ${q.e ? `<div class="q-expl"><h5>💡 الشرح</h5>${q.e}</div>` : ""}
    </div>`;
}
function revealAnswer(){
  const q = QUIZ.qs[QUIZ.n];
  const done = QUIZ.results.find(r => r.q === q);
  if(done) return;
  $("#reveal-slot").innerHTML = revealHtml(q) +
    `<div class="reveal-actions">
       <button class="btn btn-primary" onclick="selfGrade(true)">✓ عرفتها</button>
       <button class="btn btn-ghost" onclick="selfGrade(false)">✗ لم أعرفها</button>
     </div>`;
}
function selfGrade(ok){
  const q = QUIZ.qs[QUIZ.n];
  if(QUIZ.results.some(r => r.q === q)) return;
  QUIZ.answered++;
  if(ok) QUIZ.score++;
  const _ms = QUIZ.qStart ? (Date.now() - QUIZ.qStart) : 0;
  recordAnswer(q.__sid, q.__i, ok, _ms, q.st, QUIZ.kind || QUIZ.mode);
  QUIZ.results.push({q, ok, picked: "—", pickedIdx: -1, mode: "reveal", ms: _ms});
  toast(ok ? "أحسنت ✓" : "راجعها لاحقاً");
  buildJump();
}
function showFeedback(ok, q){
  if($("#qcard .q-feedback")) return;
  const box = document.createElement("div");
  box.className = "q-feedback " + (ok ? "ok" : "bad");
  box.innerHTML = `<b>${ok ? "🎉 إجابة صحيحة!" : "❌ إجابة خاطئة"}</b>
    ${ok ? "" : `الإجابة الصحيحة: <b style="display:inline">${q.at || (q.o ? q.o[q.a] : "") || ""}</b>`}
    ${q.e ? `<div class="q-expl"><h5>💡 الشرح المفصّل</h5>${q.e}</div>` : ""}`;
  $("#qcard").appendChild(box);
}
function showIntro(detailed){
  const q = QUIZ.qs[QUIZ.n];
  const intro = (QINTROS[q.t] || ["لا يوجد شرح", ""])[detailed ? 1 : 0];
  $("#intro-slot").innerHTML = `<div class="q-expl"><h5>${detailed ? "📖 الشرح المفصل" : "📖 الشرح البسيط"}</h5>${intro}</div>`;
}
function toggleFav(){
  const q = _curQ || (QUIZ && QUIZ.qs[QUIZ.n]);
  if(!q) return;
  const on = toggleFavAt(q.__sid, q.__i);
  const b = $("#btn-fav");
  if(b){ b.textContent = on ? "★" : "☆"; b.classList.toggle("on", on); }
  toast(on ? "⭐ أُضيفت للمفضلة" : "أُزيلت من المفضلة");
}

/* ───── التنقل الحر ───── */
function toggleJump(){ const p = $("#jump-panel"); p.hidden = !p.hidden; if(!p.hidden) buildJump(); }
function buildJump(){
  if(!QUIZ || $("#jump-panel").hidden) return;
  const g = $("#jump-grid");
  const map = {};
  QUIZ.results.forEach(r => { map[QUIZ.qs.indexOf(r.q)] = r.ok ? "ok" : "no"; });
  const range = QUIZ.sections ? QUIZ.sections[QUIZ.sIdx] : {start:0, end:QUIZ.qs.length-1};
  const idxs = [];
  for(let i = range.start; i <= range.end; i++) idxs.push(i);
  g.innerHTML = idxs.map(i => {
    const q = QUIZ.qs[i];
    const cls = ["jump-cell"];
    if(i === QUIZ.n) cls.push("cur");
    else if(map[i] === "ok") cls.push("ok");
    else if(map[i] === "no") cls.push("no");
    if(i !== QUIZ.n && isFav(q.__sid, q.__i)) cls.push("fav");
    return `<button class="${cls.join(" ")}" onclick="jumpTo(${i})">${toAr(i - range.start + 1)}</button>`;
  }).join("");
}
function jumpTo(i){
  QUIZ.n = i;
  renderQuestion();
}
function nextQuestion(){
  const q = QUIZ.qs[QUIZ.n];
  if(QUIZ.mode === "practice" && !QUIZ.results.some(r => r.q === q)){
    toast("أجب عن السؤال أولاً — أو استخدم «التالي» في وضع الاختبار");
    return;
  }
  advance();
}
function advance(){
  if(QUIZ.sections){
    const s = QUIZ.sections[QUIZ.sIdx];
    if(QUIZ.n >= s.end){
      const un = QUIZ.qs.filter((q, i) => i >= s.start && i <= s.end
        && !QUIZ.results.some(r => r.q === q)).length;
      if(un > 0){ toast(`بقي ${un} سؤالاً في هذا القسم — أجب عنها أو اضغط «إنهاء القسم»`); return; }
      nextSection(); return;
    }
    QUIZ.n++; renderQuestion(); return;
  }
  if(QUIZ.n >= QUIZ.qs.length - 1){ finishQuiz(); return; }
  QUIZ.n++;
  renderQuestion();
}
function prevQuestion(){
  if(QUIZ.sections){
    const s = QUIZ.sections[QUIZ.sIdx];
    if(QUIZ.n > s.start){ QUIZ.n--; renderQuestion(); }
    else toast("لا يمكن الرجوع للقسم السابق في المحاكي");
    return;
  }
  if(QUIZ.n > 0){ QUIZ.n--; renderQuestion(); }
}
function exportStats(){
  try{
    const blob = new Blob([JSON.stringify(STATS, null, 1)], {type:"application/json"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "qudurat-stats-" + todayKey() + ".json";
    a.click();
    toast("تم تصدير إحصائياتك");
  }catch(e){ toast("تعذّر التصدير"); }
}
function quitQuiz(){
  if(QUIZ && QUIZ._tmr) clearInterval(QUIZ._tmr);
  if(confirm("إنهاء الجلسة؟ سيُحتسب ما أجبت عنه فقط.")){
    if(QUIZ && QUIZ.answered > 0) finishQuiz(true); else goHome();
  } else if(QUIZ && QUIZ.timer){ startTimer(); }
}

/* ───── النتيجة ───── */
function finishQuiz(early){
  if(QUIZ._tmr) clearInterval(QUIZ._tmr);
  STATS.sessions++;
  const total = QUIZ.answered || 1;
  const score = QUIZ.score;
  const pct = Math.round(score / total * 100);
  if(pct > STATS.best) STATS.best = pct;
  const secs = Math.round((Date.now() - QUIZ.started) / 1000);
  const byType = {};
  QUIZ.results.forEach(r => {
    const k = r.q.t;
    byType[k] = byType[k] || {s:0, c:0};
    byType[k].s++; if(r.ok) byType[k].c++;
  });
  STATS.history.push({
    ts: Date.now(), n: QUIZ.results.length, ok: score,
    mode: QUIZ.kind === "sim" ? "sim" : QUIZ.mode,
    secs, label: QUIZ.label || "", byType
  });
  if(STATS.history.length > 120) STATS.history = STATS.history.slice(-120);
  saveStats();
  const msgs = pct >= 90 ? "ممتاز! مستوى احترافي 🏆" : pct >= 75 ? "رائع! قريب من الكمال 💪" :
               pct >= 50 ? "جيد — واصل التدريب 📈" : "لا بأس، التدريب يصنع الفرق 🌱";
  const wrongN = QUIZ.results.filter(r => !r.ok).length;
  $("#result-hero").innerHTML = `
    <div class="r-score">${toAr(pct)}٪</div>
    <div class="r-msg">${msgs}</div>
    <div class="r-details">
      <div><b>${toAr(score)}</b><span>صحيحة</span></div>
      <div><b>${toAr(wrongN)}</b><span>خاطئة</span></div>
      <div><b>${toAr(QUIZ.qs.length)}</b><span>إجمالي الأسئلة</span></div>
      <div><b>${toAr(Math.round((Date.now() - QUIZ.started) / 1000))}ث</b><span>الزمن</span></div>
    </div>`;
  // ── تفصيل الأقسام للمحاكي
  if(QUIZ.sections){
    const rows = QUIZ.sections.map((s, i) => {
      const rs = QUIZ.results.filter(r => {
        const k = QUIZ.qs.indexOf(r.q);
        return k >= s.start && k <= s.end;
      });
      const ok = rs.filter(r => r.ok).length;
      const p = rs.length ? Math.round(ok / rs.length * 100) : 0;
      const L = strengthLabel(p);
      const types = {};
      rs.forEach(r => { types[r.q.t] = types[r.q.t] || {s:0,c:0}; types[r.q.t].s++; if(r.ok) types[r.q.t].c++; });
      const detail = Object.entries(types).map(([k, v]) =>
        `${TYPE_ICONS[k]||""}${typeLabel(k)} ${toAr(v.c)}/${toAr(v.s)}`).join(" • ");
      return `<div class="bank-progress">
        <h4><span>${s.name}</span><small style="color:${L.c}">${toAr(p)}٪ (${toAr(ok)}/${toAr(rs.length)})</small></h4>
        <div class="bp-track"><div class="bp-fill" style="width:${p}%;background:${L.c}"></div></div>
        <div class="bp-meta"><span>${detail}</span></div>
      </div>`;
    }).join("");
    $("#review-list").innerHTML = `<div class="stats-section"><h3>📋 تفصيل الأقسام</h3>${rows}</div>`;
  } else {
    $("#review-list").innerHTML = "";
  }
  window._lastWrong = QUIZ.results.filter(r => !r.ok).map(r => r.q);
}
function reviewQuiz(){
  const list = $("#review-list");
  if(!QUIZ.results.length){ toast("لم تجب عن أي سؤال"); return; }
  const secSummary = QUIZ.sections ? list.innerHTML : "";
  list.innerHTML = secSummary + QUIZ.results.map((r, i) => {
    const q = r.q;
    const opts = q.o ? Object.entries(q.o).filter(([, v]) => v)
      .map(([k, v]) => `<span class="qi-opt ${k === q.a ? "ok" : ""}">${k}) ${v}</span>`).join("") : "";
    return `<div class="review-item">
      <div class="ri-stem">${toAr(i + 1)}. ${q.s}</div>
      ${opts ? `<div class="qi-opts">${opts}</div>` : ""}
      <div class="ri-line">الإجابة: <span class="ok">${q.at || (q.o ? q.o[q.a] : "") || "—"}</span></div>
      <div class="ri-line">${r.mode === "mcq"
        ? `اخترت: <span class="${r.ok ? "ok" : "bad"}">${r.picked}</span> ${r.ok ? "✓" : "✗"}`
        : `تقييمك: <span class="${r.ok ? "ok" : "bad"}">${r.ok ? "عرفتها" : "لم أعرفها"}</span>`}</div>
      ${q.e ? `<div class="ri-expl">💡 ${q.e}</div>` : ""}
    </div>`;
  }).join("");
  list.scrollIntoView({behavior: "smooth"});
}
function retryWrong(){
  const w = window._lastWrong || [];
  if(!w.length){ toast("لا توجد أخطاء في هذه الجلسة 🎉"); return; }
  const sid = w[0].__sid;
  SEL.banks = Array.from(new Set(w.map(q => q.__sid)));
  loadAllBanks(() => launchQuiz(shuffle(w.slice()), {mode: "practice", timer: 0, order: "seq", count: 0}));
}

/* ───── المتصفح ───── */
const FLT = {banks: [], types: [], status: "all", q: ""};
let BROWSE = {list: [], shown: 0, sel: new Set(), page: 40};

function renderBrowseFilters(){
  const bw = $("#flt-banks"); bw.innerHTML = "";
  QMETA.banks.forEach(b => {
    const c = document.createElement("button");
    c.className = "chip" + (FLT.banks.includes(b.sid) ? " on" : "");
    c.textContent = `${b.label} (${toAr(b.count)})`;
    c.onclick = () => { toggleIn(FLT.banks, b.sid); renderBrowseFilters(); browseReset(); };
    bw.appendChild(c);
  });
  const tw = $("#flt-types"); tw.innerHTML = "";
  Object.entries(QMETA.types).forEach(([t, n]) => {
    const c = document.createElement("button");
    c.className = "chip" + (FLT.types.includes(t) ? " on" : "");
    c.textContent = `${TYPE_ICONS[t] || ""} ${typeLabel(t)} (${toAr(n)})`;
    c.onclick = () => { toggleIn(FLT.types, t); renderBrowseFilters(); browseReset(); };
    tw.appendChild(c);
  });
  $$("#flt-status .chip").forEach(c => {
    c.className = "chip" + (c.dataset.st === FLT.status ? " on" : "");
    c.onclick = () => { FLT.status = c.dataset.st; renderBrowseFilters(); browseReset(); };
  });
}
function toggleIn(arr, v){
  const i = arr.indexOf(v);
  if(i >= 0) arr.splice(i, 1); else arr.push(v);
}
let _searchTimer = null;
function onSearch(v){
  clearTimeout(_searchTimer);
  _searchTimer = setTimeout(() => { FLT.q = norm(v); browseReset(); }, 260);
}
function clearFilters(){
  FLT.banks = []; FLT.types = []; FLT.status = "all"; FLT.q = "";
  $("#flt-search").value = "";
  renderBrowseFilters(); browseReset();
}
function selectAllVisible(v){
  if(v) BROWSE.list.slice(0, BROWSE.shown).forEach(q => BROWSE.sel.add(q.__sid + ":" + q.__i));
  else BROWSE.sel.clear();
  renderBrowseList();
}
function browseReset(){
  BROWSE.page = 40;
  BROWSE.shown = 0;
  BROWSE.sel.clear();
  show("screen-browse");
  $("#browse-list").innerHTML = '<div class="browse-count" style="text-align:center;padding:30px">⏳ جارٍ تحميل الأسئلة…</div>';
  loadAllBanks(() => {
    BROWSE.list = collectPool(
      FLT.banks.length ? FLT.banks : QMETA.banks.map(b => b.sid),
      FLT.types, FLT.status
    );
    if(FLT.q){
      BROWSE.list = BROWSE.list.filter(q =>
        norm(q.s).includes(FLT.q) || norm(q.at || "").includes(FLT.q) ||
        (q.o && Object.values(q.o).some(v => norm(v).includes(FLT.q))) ||
        norm(q.e || "").includes(FLT.q));
    }
    $("#browse-count").textContent = `${toAr(BROWSE.list.length)} سؤال مطابق`;
    renderBrowseList();
  });
}
function renderBrowseList(){
  const list = $("#browse-list");
  const slice = BROWSE.list.slice(0, BROWSE.page);
  BROWSE.shown = slice.length;
  list.innerHTML = slice.map((q, i) => {
    const key = q.__sid + ":" + q.__i;
    const sel = BROWSE.sel.has(key);
    const opts = q.o ? Object.entries(q.o).filter(([, v]) => v)
      .map(([k, v]) => `<span class="qi-opt ${k === q.a ? "ok" : ""}">${k}) ${v}</span>`).join("") : "";
    return `<div class="q-item ${sel ? "sel" : ""}">
      <div class="qi-head">
        <div class="qi-check ${sel ? "on" : ""}" onclick="toggleSel('${key}')"></div>
        <div class="qi-body">
          <div class="qi-meta">
            <span class="q-type">${TYPE_ICONS[q.t] || ""} ${typeLabel(q.t)}</span>
            ${q.st ? `<span class="q-sub">${q.st}</span>` : ""}
            <span>${bankLabel(q.__sid)}</span>
            ${isFav(q.__sid, q.__i) ? "<span>⭐</span>" : ""}
            ${isSeen(q.__sid, q.__i) ? (isWrong(q.__sid, q.__i) ? "<span style='color:#f87171'>✗ أخطأت فيها</span>" : "<span style='color:#34d399'>✓ حللتها</span>") : ""}
          </div>
          <div class="qi-stem">${q.s}</div>
          ${opts ? `<div class="qi-opts">${opts}</div>` : `<div class="qi-opts"><span class="qi-opt ok">${q.at || ""}</span></div>`}
          ${q.e ? `<div class="qi-expl">💡 ${q.e.slice(0, 220)}</div>` : ""}
        </div>
        <div class="qi-actions">
          <button class="btn btn-ghost btn-sm" onclick="quizSingle('${q.__sid}',${q.__i})" title="اختبر هذا السؤال">▶</button>
          <button class="btn btn-ghost btn-sm" onclick="favBrowse('${q.__sid}',${q.__i})" title="مفضلة">${isFav(q.__sid, q.__i) ? "★" : "☆"}</button>
        </div>
      </div>
    </div>`;
  }).join("") || '<div class="browse-count" style="text-align:center;padding:30px">لا نتائج مطابقة — جرّب تغيير الفلاتر</div>';
  $("#btn-more").hidden = BROWSE.page >= BROWSE.list.length;
  const n = BROWSE.sel.size;
  $("#btn-quiz-sel").disabled = n === 0;
  $("#btn-quiz-sel").textContent = n ? `اختبر المحدد (${toAr(n)})` : "اختبر المحدد";
}
function toggleSel(key){
  if(BROWSE.sel.has(key)) BROWSE.sel.delete(key); else BROWSE.sel.add(key);
  renderBrowseList();
}
function favBrowse(sid, i){ toggleFavAt(sid, i); renderBrowseList(); }
function browseMore(){ BROWSE.page += 40; renderBrowseList(); }
function quizSingle(sid, i){
  loadBank(sid, () => {
    const q = Object.assign({__sid: sid, __i: i}, DATA[sid].questions[i]);
    launchQuiz([q], {mode: "practice", timer: 0, order: "seq", count: 1});
  });
}
function quizFromSelection(){
  if(!BROWSE.sel.size){ toast("حدد أسئلة أولاً"); return; }
  const picked = [];
  BROWSE.sel.forEach(k => {
    const [sid, i] = k.split(":");
    const q = DATA[sid] && DATA[sid].questions[+i];
    if(q) picked.push(Object.assign({__sid: sid, __i: +i}, q));
  });
  if(!picked.length){ toast("لم يتم العثور على الأسئلة"); return; }
  launchQuiz(shuffle(picked), {mode: SEL.mode || "practice", timer: SEL.timer || 0, order: "seq", count: 0});
}

/* ═══════════ محاكي اختبار القدرات المحوسب ═══════════ */
const SIM_PRESETS = {
  full: {name:"محاكي الاختبار الكامل", desc:"لفظي + كمي كما في الاختبار المحوسب", minutes:50,
    sections:[
      {name:"القسم اللفظي", minutes:25,
       mix:[["تناظر",8],["اكمال",6],["خطأ",4],["قطع",6]]},
      {name:"القسم الكمي", minutes:25,
       mix:[["مقارنات",6],["هندسة",6],["جبر",6],["حرفية",6]]}
    ]},
  verbal: {name:"محاكاة القسم اللفظي", desc:"٢٤ سؤالاً لفظياً بتوزيع الاختبار", minutes:25,
    sections:[{name:"القسم اللفظي", minutes:25,
      mix:[["تناظر",8],["اكمال",6],["خطأ",4],["قطع",6]]}]},
  quant: {name:"محاكاة القسم الكمي", desc:"٢٤ سؤالاً كمياً بتوزيع الاختبار", minutes:25,
    sections:[{name:"القسم الكمي", minutes:25,
      mix:[["مقارنات",6],["هندسة",6],["جبر",6],["حرفية",6]]}]},
  short: {name:"محاكاة سريعة", desc:"١٢ سؤالاً موزعة — للتدريب السريع", minutes:12,
    sections:[{name:"قسم مختلط", minutes:12,
      mix:[["تناظر",3],["اكمال",2],["خطأ",1],["قطع",2],["مقارنات",2],["كمي",2]]}]}
};
const QUANT_SUBTYPES = {
  "مقارنات": ["المقارنات"],
  "هندسة": ["الهندسة"],
  "جبر": ["الجبر"],
  "حرفية": ["المقالية", "الإحصاء"]
};

function simPool(all){
  // يرجّع دالة سحب عشوائي حسب النوع/النوع الفرعي
  const byType = {}, bySub = {};
  all.forEach(q => {
    (byType[q.t] = byType[q.t] || []).push(q);
    if(q.st) (bySub[q.st] = bySub[q.st] || []).push(q);
  });
  return {byType, bySub};
}
function pickSimQuestions(presetKey, all){
  const preset = SIM_PRESETS[presetKey];
  const {byType, bySub} = simPool(all);
  const used = new Set();
  const sections = [];
  preset.sections.forEach(sec => {
    const picked = [];
    sec.mix.forEach(([kind, cnt]) => {
      // توزيع عشوائي ±1 مع الحفاظ على المجموع تقريباً
      const jitter = cnt > 2 ? (Math.floor(Math.random() * 3) - 1) : 0;
      const want = Math.max(1, cnt + jitter);
      let source;
      if(QUANT_SUBTYPES[kind]) source = QUANT_SUBTYPES[kind].flatMap(s => bySub[s] || []);
      else source = byType[kind] || [];
      source = source.filter(q => !used.has(q.__sid + ":" + q.__i));
      shuffle(source).slice(0, want).forEach(q => {
        used.add(q.__sid + ":" + q.__i);
        picked.push(q);
      });
    });
    sections.push({
      name: sec.name, minutes: sec.minutes,
      qs: shuffle(picked)
    });
  });
  return sections;
}

let SIM = {preset:"full", running:false};
function goExam(){ show("screen-exam"); renderExam(); }
function renderExam(){
  const box = $("#exam-presets");
  if(!box) return;
  box.innerHTML = Object.entries(SIM_PRESETS).map(([k, p]) => {
    const total = p.sections.reduce((a, s) => a + s.mix.reduce((x, [, c]) => x + c, 0), 0);
    return `<button class="${SIM.preset === k ? "on" : ""}" onclick="SIM.preset='${k}';renderExam()">
      <b>${p.name}</b><br><small>${p.desc}</small><br>
      <small>${toAr(total)} سؤال • ${toAr(p.minutes)} دقيقة • ${toAr(p.sections.length)} أقسام</small></button>`;
  }).join("");
  const p = SIM_PRESETS[SIM.preset];
  $("#exam-summary").innerHTML = `
    <div class="exam-line"><span>الأقسام</span><b>${p.sections.map(s => s.name).join(" ← ")}</b></div>
    ${p.sections.map(s => `<div class="exam-line"><span>${s.name}</span>
      <b>${s.mix.map(([k, c]) => `${k} ${toAr(c)}`).join(" • ")} • ${toAr(s.minutes)} د</b></div>`).join("")}
    <div class="exam-note">🔒 كما في الاختبار الحقيقي: لا رجوع للقسم السابق، ولا تظهر الإجابة أثناء الاختبار،
    ولكل قسم مؤقّته الخاص. تظهر النتيجة التفصيلية في النهاية.</div>`;
}
function startSim(){
  loadAllBanks(() => {
    const all = collectPool(QMETA.banks.map(b => b.sid), [], "all");
    if(all.length < 20){ toast("لا توجد أسئلة كافية"); return; }
    const sections = pickSimQuestions(SIM.preset, all);
    const flat = [];
    const ranges = [];
    sections.forEach((s, i) => {
      const st = flat.length;
      s.qs.forEach(q => { q.__sec = i; flat.push(q); });
      ranges.push({start: st, end: flat.length - 1, name: s.name, minutes: s.minutes});
    });
    if(!flat.length){ toast("تعذّر بناء الاختبار"); return; }
    QUIZ = {
      qs: flat, n: 0, score: 0, answered: 0,
      mode: "exam", kind: "sim", timer: 0, tleft: 0,
      results: [], started: Date.now(), passages: {},
      sections: ranges, sIdx: 0, label: SIM_PRESETS[SIM.preset].name,
      qStart: Date.now()
    };
    QMETA.banks.forEach(b => Object.assign(QUIZ.passages, (DATA[b.sid] || {}).passages || {}));
    $("#quiz-total").textContent = toAr(flat.length);
    $("#quiz-timer").hidden = false;
    startSectionTimer();
    show("screen-quiz");
    renderQuestion();
  });
}
function startSectionTimer(){
  clearInterval(QUIZ._tmr);
  const sec = QUIZ.sections[QUIZ.sIdx];
  QUIZ.tleft = sec.minutes * 60;
  const upd = () => {
    const m = String(Math.floor(Math.max(0, QUIZ.tleft) / 60)).padStart(2, "0");
    const s = String(Math.max(0, QUIZ.tleft) % 60).padStart(2, "0");
    $("#timer-text").textContent = m + ":" + s;
    $("#quiz-timer").classList.toggle("low", QUIZ.tleft <= 30);
  };
  upd();
  QUIZ._tmr = setInterval(() => {
    QUIZ.tleft--; upd();
    if(QUIZ.tleft <= 0){
      clearInterval(QUIZ._tmr);
      toast("انتهى وقت " + sec.name);
      nextSection();
    }
  }, 1000);
}
function sectionOf(i){
  const r = QUIZ.sections || [];
  for(let k = 0; k < r.length; k++) if(i >= r[k].start && i <= r[k].end) return k;
  return 0;
}
function nextSection(){
  if(!QUIZ || !QUIZ.sections) return;
  const unanswered = QUIZ.qs.filter((q, i) => i >= QUIZ.sections[QUIZ.sIdx].start
    && i <= QUIZ.sections[QUIZ.sIdx].end && !QUIZ.results.some(r => r.q === q)).length;
  if(unanswered > 0 && QUIZ.tleft > 0){
    if(!confirm(`بقي ${unanswered} سؤالاً بلا إجابة في ${QUIZ.sections[QUIZ.sIdx].name}.\nالانتقال للقسم التالي نهائي ولا يمكن الرجوع — متابعة؟`)) return;
  }
  if(QUIZ.sIdx >= QUIZ.sections.length - 1){ finishQuiz(); return; }
  QUIZ.sIdx++;
  QUIZ.n = QUIZ.sections[QUIZ.sIdx].start;
  startSectionTimer();
  renderQuestion();
  toast("بدأ " + QUIZ.sections[QUIZ.sIdx].name);
}

/* ═══════════ الإحصائيات المتقدّمة ═══════════ */
let STAB = "overview";
function setTab(k){ STAB = k; renderStats(); }

function typeStatsRows(){
  return Object.keys(QMETA.types).map(t => {
    const st = STATS.types[t] || {s:0, c:0, ms:0};
    const acc = st.s ? Math.round(st.c / st.s * 100) : null;
    const total = QMETA.types[t] || 0;
    const done = Object.keys((STATS.banks && {})).length; // placeholder
    const avg = st.s && st.ms ? Math.round(st.ms / st.s / 1000) : 0;
    return {key:t, label:typeLabel(t), icon:TYPE_ICONS[t] || "❓",
            s:st.s, c:st.c, w:st.s - st.c, acc, total, avg, cov: total ? Math.round(st.s / total * 100) : 0};
  }).sort((a, b) => (a.acc === null ? 101 : a.acc) - (b.acc === null ? 101 : b.acc));
}
function subtypeStatsRows(){
  return Object.entries(STATS.subtypes).map(([k, v]) => ({
    key:k, label:k, icon:"🎯", s:v.s, c:v.c, w:v.s - v.c,
    acc: v.s ? Math.round(v.c / v.s * 100) : null,
    avg: v.s && v.ms ? Math.round(v.ms / v.s / 1000) : 0
  })).filter(r => r.s >= 2).sort((a, b) => a.acc - b.acc);
}
function strengthLabel(acc){
  if(acc === null) return {t:"لم يُجرَّب", c:"#8ba0bd", ic:"○"};
  if(acc >= 85) return {t:"نقطة قوة", c:"#34d399", ic:"💪"};
  if(acc >= 70) return {t:"جيد", c:"#38bdf8", ic:"👍"};
  if(acc >= 50) return {t:"يحتاج تدريباً", c:"#fbbf24", ic:"⚠️"};
  return {t:"نقطة ضعف", c:"#f87171", ic:"🔴"};
}
function mistakeList(){
  const out = [];
  QMETA.banks.forEach(b => {
    const w = STATS.wrong[b.sid];
    if(!w || !DATA[b.sid]) return;
    Object.keys(w).forEach(i => {
      const q = DATA[b.sid].questions[+i];
      if(q) out.push(Object.assign({__sid:b.sid, __i:+i}, q));
    });
  });
  return out;
}
function favList(){
  const out = [];
  QMETA.banks.forEach(b => {
    const f = STATS.fav[b.sid];
    if(!f || !DATA[b.sid]) return;
    Object.keys(f).forEach(i => {
      const q = DATA[b.sid].questions[+i];
      if(q) out.push(Object.assign({__sid:b.sid, __i:+i}, q));
    });
  });
  return out;
}

function renderStats(){
  const acc = STATS.solved ? Math.round(STATS.correct / STATS.solved * 100) : 0;
  const rows = typeStatsRows();
  const tried = rows.filter(r => r.acc !== null);
  const weakest = tried.slice(0, 3);
  const strongest = tried.slice().reverse().slice(0, 3);
  const wrongQs = mistakeList();
  const favs = favList();

  // ── شريط التبويبات
  const TABS = [
    ["overview", "نظرة عامة"], ["strength", "نقاط القوة والضعف"], ["types", "الأنواع"],
    ["banks", "البنوك"], ["mistakes", `أخطائي (${toAr(wrongQs.length)})`],
    ["history", "سجل الجلسات"], ["favs", `المفضلة (${toAr(favs.length)})`]
  ];
  $("#stats-tabs").innerHTML = TABS.map(([k, lbl]) =>
    `<button class="tab ${STAB === k ? "on" : ""}" onclick="setTab('${k}')">${lbl}</button>`).join("");

  const body = $("#stats-body");
  if(STAB === "overview"){
    const doneBanks = QMETA.banks.filter(b => {
      const bs = STATS.banks[b.sid];
      return bs && Object.keys(bs.a).length >= b.count;
    }).length;
    const avgSec = STATS.solved && STATS.totalMs ? Math.round(STATS.totalMs / STATS.solved / 1000) : 0;
    const totalH = Math.floor((STATS.totalMs || 0) / 3600000);
    const totalM = Math.round(((STATS.totalMs || 0) % 3600000) / 60000);
    const daysArr = [];
    for(let i = 29; i >= 0; i--){
      const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
      daysArr.push({d, n: STATS.days[d] || 0});
    }
    const maxN = Math.max(1, ...daysArr.map(x => x.n));
    const recent = STATS.history.slice(-10);
    const trend = recent.length >= 2
      ? Math.round(recent.slice(-5).reduce((a, h) => a + h.ok / Math.max(1, h.n), 0) / Math.min(5, recent.length) * 100) -
        Math.round(recent.slice(0, 5).reduce((a, h) => a + h.ok / Math.max(1, h.n), 0) / Math.min(5, recent.length) * 100)
      : 0;
    body.innerHTML = `
      <div class="stats-grid">
        <div class="stat-box"><b>${toAr(STATS.solved)}</b><span>سؤال حللته</span></div>
        <div class="stat-box"><b>${toAr(acc)}٪</b><span>نسبة الإتقان</span></div>
        <div class="stat-box"><b>${toAr(STATS.correct)}</b><span>إجابة صحيحة</span></div>
        <div class="stat-box"><b>${toAr(STATS.solved - STATS.correct)}</b><span>إجابة خاطئة</span></div>
        <div class="stat-box"><b>${toAr(doneBanks)}/${toAr(QMETA.banks.length)}</b><span>أقسام أكملتها</span></div>
        <div class="stat-box"><b>${toAr(STATS.sessions)}</b><span>جلسات تدريب</span></div>
        <div class="stat-box"><b>${toAr(STATS.streak)} 🔥</b><span>أيام متتالية</span></div>
        <div class="stat-box"><b>${toAr(STATS.best)}٪</b><span>أفضل نتيجة</span></div>
        <div class="stat-box"><b>${toAr(avgSec)}ث</b><span>متوسط زمن السؤال</span></div>
        <div class="stat-box"><b>${toAr(totalH)}س ${toAr(totalM)}د</b><span>إجمالي وقت التدريب</span></div>
        <div class="stat-box"><b>${toAr(favs.length)}</b><span>⭐ مفضلات</span></div>
        <div class="stat-box"><b>${trend >= 0 ? "+" : ""}${toAr(trend)}٪</b><span>${trend >= 0 ? "تحسّن 📈" : "تراجع 📉"}</span></div>
      </div>
      <div class="stats-section">
        <h3>📅 نشاطك آخر ٣٠ يوماً</h3>
        <div class="chart" id="chart-days">${daysArr.map(x =>
          `<div class="bar-wrap"><div class="bar" style="height:${Math.max(2, x.n / maxN * 100)}%" title="${x.n}"></div>
           <div class="bar-label">${x.d.slice(8)}</div></div>`).join("")}</div>
      </div>
      ${recent.length ? `<div class="stats-section"><h3>📈 أداؤك في آخر الجلسات</h3>
        ${recent.map(h => {
          const p = Math.round(h.ok / Math.max(1, h.n) * 100);
          return `<div class="sess-row">
            <span class="sr-date">${new Date(h.ts).toLocaleDateString("ar", {month:"short", day:"numeric"})}</span>
            <span class="sr-mode">${h.mode === "sim" ? "محاكي" : h.mode === "exam" ? "اختبار" : "تدريب"}</span>
            <div class="sr-bar"><div style="width:${p}%;background:${p >= 75 ? "var(--ok)" : p >= 50 ? "var(--accent)" : "var(--bad)"}"></div></div>
            <span class="sr-num">${toAr(p)}٪ (${toAr(h.ok)}/${toAr(h.n)})</span>
          </div>`;
        }).join("")}</div>` : ""}`;
  }
  else if(STAB === "strength"){
    if(!tried.length){ body.innerHTML = emptyStats(); return; }
    body.innerHTML = `
      <div class="stats-section">
        <h3>💪 أبرز نقاط قوتك</h3>
        <div class="ws-grid">${strongest.map(r => {
          const L = strengthLabel(r.acc);
          return `<div class="ws-card" style="border-color:${L.c}">
            <div class="ws-head">${r.icon} ${r.label}</div>
            <div class="ws-acc" style="color:${L.c}">${toAr(r.acc)}٪</div>
            <div class="ws-sub">${toAr(r.c)} صحيحة من ${toAr(r.s)} • ${L.ic} ${L.t}</div>
          </div>`;
        }).join("")}</div>
      </div>
      <div class="stats-section">
        <h3>🔴 أكثر ما تخطئ فيه — ركّز هنا</h3>
        <div class="ws-grid">${weakest.map(r => {
          const L = strengthLabel(r.acc);
          return `<div class="ws-card" style="border-color:${L.c}">
            <div class="ws-head">${r.icon} ${r.label}</div>
            <div class="ws-acc" style="color:${L.c}">${toAr(r.acc)}٪</div>
            <div class="ws-sub">${toAr(r.w)} خطأ من ${toAr(r.s)} • ${L.ic} ${L.t}</div>
            <button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="practiceType('${r.key}')">تدرّب عليه الآن</button>
          </div>`;
        }).join("")}</div>
      </div>
      <div class="stats-section">
        <h3>🎯 ترتيب كل الأنواع حسب إتقانك</h3>
        ${typeStatsRows().map(r => {
          const L = strengthLabel(r.acc);
          return `<div class="type-row">
            <div class="tr-name">${r.icon} ${r.label}</div>
            <div class="tr-bar"><div style="width:${r.acc || 0}%;background:${L.c}"></div></div>
            <div class="tr-num">${r.acc === null ? "—" : toAr(r.acc) + "٪"} • ${L.ic} ${L.t}</div>
          </div>`;
        }).join("")}
      </div>
      ${subtypeStatsRows().length ? `<div class="stats-section">
        <h3>📐 تفصيل الأقسام الكمية (جبر، هندسة…)</h3>
        ${subtypeStatsRows().map(r => {
          const L = strengthLabel(r.acc);
          return `<div class="type-row">
            <div class="tr-name">${r.label}</div>
            <div class="tr-bar"><div style="width:${r.acc}%;background:${L.c}"></div></div>
            <div class="tr-num">${toAr(r.acc)}٪ • ${toAr(r.c)}/${toAr(r.s)}</div>
          </div>`;
        }).join("")}</div>` : ""}`;
  }
  else if(STAB === "types"){
    body.innerHTML = `
      <div class="stats-section">
        <h3>🧠 تفصيل كامل حسب نوع السؤال</h3>
        <table class="stats-table">
          <tr><th>النوع</th><th>حللت</th><th>صحيحة</th><th>خاطئة</th><th>الإتقان</th>
              <th>متوسط الزمن</th><th>التغطية</th><th>التقييم</th><th></th></tr>
          ${typeStatsRows().map(r => {
            const L = strengthLabel(r.acc);
            return `<tr>
              <td class="r">${r.icon} ${r.label}</td>
              <td>${toAr(r.s)}</td><td>${toAr(r.c)}</td><td>${toAr(r.w)}</td>
              <td style="color:${L.c};font-weight:800">${r.acc === null ? "—" : toAr(r.acc) + "٪"}</td>
              <td>${r.avg ? toAr(r.avg) + "ث" : "—"}</td>
              <td>${toAr(r.cov)}٪ من ${toAr(r.total)}</td>
              <td style="color:${L.c}">${L.ic} ${L.t}</td>
              <td><button class="btn btn-ghost btn-sm" onclick="practiceType('${r.key}')">تدريب</button></td>
            </tr>`;
          }).join("")}
        </table>
      </div>
      ${subtypeStatsRows().length ? `<div class="stats-section">
        <h3>📐 الأنواع الفرعية (الكمي)</h3>
        <table class="stats-table">
          <tr><th>القسم</th><th>حللت</th><th>صحيحة</th><th>خاطئة</th><th>الإتقان</th><th>متوسط الزمن</th></tr>
          ${subtypeStatsRows().map(r => {
            const L = strengthLabel(r.acc);
            return `<tr><td class="r">${r.label}</td><td>${toAr(r.s)}</td><td>${toAr(r.c)}</td>
              <td>${toAr(r.w)}</td><td style="color:${L.c};font-weight:800">${toAr(r.acc)}٪</td>
              <td>${r.avg ? toAr(r.avg) + "ث" : "—"}</td></tr>`;
          }).join("")}
        </table></div>` : ""}`;
  }
  else if(STAB === "banks"){
    body.innerHTML = `<div class="stats-section"><h3>📚 تقدمك وأداؤك في كل بنك</h3>
      ${QMETA.banks.map(b => {
        const bs = STATS.banks[b.sid] || {a:{}};
        const done = Object.keys(bs.a).length;
        const pct = Math.min(100, done / b.count * 100);
        const complete = done >= b.count;
        const ba = STATS.bankAcc[b.sid] || {s:0, c:0};
        const accB = ba.s ? Math.round(ba.c / ba.s * 100) : null;
        const L = strengthLabel(accB);
        return `<div class="bank-progress ${complete ? "done" : ""}">
          <h4><span>${b.label}</span>
            <small>${toAr(done)}/${toAr(b.count)} • ${toAr(Math.round(pct))}٪ إنجاز</small></h4>
          <div class="bp-track"><div class="bp-fill" style="width:${pct}%"></div></div>
          <div class="bp-meta">
            <span>الإتقان: <b style="color:${L.c}">${accB === null ? "—" : toAr(accB) + "٪"}</b></span>
            <span>صحيحة ${toAr(ba.c)} • خاطئة ${toAr(ba.s - ba.c)}</span>
            <span>${L.ic} ${L.t}</span>
          </div>
          ${complete ? '<div class="bp-done">✓ أكملت هذا البنك بالكامل</div>' : ""}
          <div style="margin-top:8px"><button class="btn btn-ghost btn-sm"
            onclick="SEL.banks=['${b.sid}'];goSetup()">تدرّب عليه</button></div>
        </div>`;
      }).join("")}</div>`;
  }
  else if(STAB === "mistakes"){
    if(!wrongQs.length){ body.innerHTML = emptyStats("🎉 لا توجد أخطاء مسجّلة — أداء ممتاز!"); return; }
    const byType = {};
    wrongQs.forEach(q => { byType[q.t] = (byType[q.t] || 0) + 1; });
    const sorted = Object.entries(byType).sort((a, b) => b[1] - a[1]);
    body.innerHTML = `
      <div class="stats-section">
        <h3>📊 توزيع أخطائك</h3>
        <div class="chart" style="height:auto;flex-wrap:wrap;gap:12px;padding:18px">
          ${sorted.map(([t, n]) => `<div style="flex:1;min-width:110px;text-align:center">
            <div style="font-size:22px;font-weight:800;color:var(--bad)">${toAr(n)}</div>
            <div style="font-size:12.5px;color:var(--muted)">${TYPE_ICONS[t] || ""} ${typeLabel(t)}</div></div>`).join("")}
        </div>
        <div style="margin-top:14px;display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="retryAllWrong()">🔁 تدرّب على كل أخطائي (${toAr(wrongQs.length)})</button>
        </div>
      </div>
      <div class="stats-section">
        <h3>📝 الأسئلة التي أخطأت فيها — مع الإجابة والشرح</h3>
        ${wrongQs.slice(0, 120).map(q => {
          const opts = q.o ? Object.entries(q.o).filter(([, v]) => v)
            .map(([k, v]) => `<span class="qi-opt ${k === q.a ? "ok" : ""}">${k}) ${v}</span>`).join("") : "";
          return `<div class="q-item">
            <div class="qi-meta">
              <span class="q-type">${TYPE_ICONS[q.t] || ""} ${typeLabel(q.t)}</span>
              ${q.st ? `<span class="q-sub">${q.st}</span>` : ""}
              <span>${bankLabel(q.__sid)}</span>
            </div>
            <div class="qi-stem">${q.s}</div>
            ${opts ? `<div class="qi-opts">${opts}</div>` : ""}
            ${q.e ? `<div class="qi-expl">💡 ${q.e.slice(0, 200)}</div>` : ""}
            <div style="margin-top:8px;display:flex;gap:6px">
              <button class="btn btn-ghost btn-sm" onclick="quizSingle('${q.__sid}',${q.__i})">▶ أعد المحاولة</button>
              <button class="btn btn-ghost btn-sm" onclick="favBrowse('${q.__sid}',${q.__i});setTab('mistakes')">☆ مفضلة</button>
            </div>
          </div>`;
        }).join("")}
        ${wrongQs.length > 120 ? `<div class="browse-count" style="text-align:center;margin-top:12px">
          تُعرض أول ١٢٠ من ${toAr(wrongQs.length)} — تدرّب لتقليلها</div>` : ""}
      </div>`;
  }
  else if(STAB === "history"){
    const h = STATS.history.slice().reverse();
    if(!h.length){ body.innerHTML = emptyStats("لا يوجد سجل جلسات بعد"); return; }
    body.innerHTML = `<div class="stats-section"><h3>🕘 سجل جلساتك (${toAr(h.length)})</h3>
      <table class="stats-table">
        <tr><th>التاريخ</th><th>الوضع</th><th>الأسئلة</th><th>صحيحة</th><th>النتيجة</th><th>الزمن</th><th>أبرز الأنواع</th></tr>
        ${h.map(x => {
          const p = Math.round(x.ok / Math.max(1, x.n) * 100);
          const L = strengthLabel(p);
          const top = Object.entries(x.byType || {}).sort((a, b) => b[1].s - a[1].s).slice(0, 3)
            .map(([k, v]) => `${TYPE_ICONS[k] || ""}${typeLabel(k)} ${toAr(v.s)}`).join(" • ");
          return `<tr>
            <td>${new Date(x.ts).toLocaleString("ar", {month:"short", day:"numeric", hour:"2-digit", minute:"2-digit"})}</td>
            <td>${x.mode === "sim" ? "🎯 محاكي" : x.mode === "exam" ? "📝 اختبار" : "💪 تدريب"}</td>
            <td>${toAr(x.n)}</td><td>${toAr(x.ok)}</td>
            <td style="color:${L.c};font-weight:800">${toAr(p)}٪</td>
            <td>${Math.floor(x.secs / 60)}د ${toAr(x.secs % 60)}ث</td>
            <td style="font-size:12px;color:var(--muted)">${top}</td>
          </tr>`;
        }).join("")}
      </table></div>`;
  }
  else if(STAB === "favs"){
    if(!favs.length){ body.innerHTML = emptyStats("لم تُضف أي سؤال للمفضلة بعد — اضغط ☆ على أي سؤال"); return; }
    body.innerHTML = `<div class="stats-section">
      <h3>⭐ مفضلاتك (${toAr(favs.length)})</h3>
      <div style="margin-bottom:12px"><button class="btn btn-primary" onclick="retryFavs()">اختبر مفضلاتي</button></div>
      ${favs.map(q => {
        const opts = q.o ? Object.entries(q.o).filter(([, v]) => v)
          .map(([k, v]) => `<span class="qi-opt ${k === q.a ? "ok" : ""}">${k}) ${v}</span>`).join("") : "";
        return `<div class="q-item">
          <div class="qi-meta"><span class="q-type">${TYPE_ICONS[q.t] || ""} ${typeLabel(q.t)}</span>
            ${q.st ? `<span class="q-sub">${q.st}</span>` : ""}<span>${bankLabel(q.__sid)}</span></div>
          <div class="qi-stem">${q.s}</div>
          ${opts ? `<div class="qi-opts">${opts}</div>` : ""}
          ${q.e ? `<div class="qi-expl">💡 ${q.e.slice(0, 200)}</div>` : ""}
          <div style="margin-top:8px;display:flex;gap:6px">
            <button class="btn btn-ghost btn-sm" onclick="quizSingle('${q.__sid}',${q.__i})">▶ اختبر</button>
            <button class="btn btn-ghost btn-sm" onclick="favBrowse('${q.__sid}',${q.__i});setTab('favs')">★ إزالة</button>
          </div>
        </div>`;
      }).join("")}</div>`;
  }
}
function emptyStats(msg){
  return `<div class="stats-section" style="text-align:center;padding:50px 20px">
    <div style="font-size:44px;margin-bottom:10px">📊</div>
    <div style="font-size:16px;color:var(--muted)">${msg || "لا توجد بيانات كافية بعد — ابدأ التدريب لتظهر إحصائياتك"}</div>
    <button class="btn btn-primary" style="margin-top:18px" onclick="goSetup()">ابدأ التدريب</button>
  </div>`;
}
function practiceType(t){
  SEL.banks = QMETA.banks.map(b => b.sid);
  SEL.types = [t];
  SEL.source = "wrong";
  goSetup();
  toast("اخترت: " + typeLabel(t) + " من أخطائك — اضغط ابدأ");
}
function retryAllWrong(){
  const w = mistakeList();
  if(!w.length){ toast("لا توجد أخطاء 🎉"); return; }
  launchQuiz(shuffle(w), {mode:"practice", timer:0, order:"seq", count:0, label:"مراجعة أخطائي"});
}
function retryFavs(){
  const f = favList();
  if(!f.length){ toast("لا مفضلات"); return; }
  launchQuiz(shuffle(f), {mode:"practice", timer:0, order:"seq", count:0, label:"مفضللاتي"});
}

/* ───── لوحة المفاتيح ───── */
document.addEventListener("keydown", e => {
  if(!$("#screen-quiz").classList.contains("active")) return;
  if(e.target && e.target.tagName === "INPUT") return;
  if(e.key >= "1" && e.key <= "4"){
    const opts = $$("#opts .q-opt");
    const i = +e.key - 1;
    if(opts[i] && !opts[i].disabled) opts[i].click();
  }
  if(e.key === "ArrowLeft") nextQuestion();
  if(e.key === "ArrowRight") prevQuestion();
  if(e.key === "f") toggleFav();
});

/* ───── الإقلاع ───── */
window.QDATA = window.QDATA || {};
routeFromHash();
