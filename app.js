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
const SKEY = "qudurat_stats_v3";
let STATS = loadStats();
function freshStats(){
  return {solved:0, correct:0, days:{}, banks:{}, types:{}, sessions:0, best:0, streak:0,
          lastDay:null, fav:{}, wrong:{}, seen:{}};
}
function loadStats(){
  try{
    const s = JSON.parse(localStorage.getItem(SKEY));
    if(!s) return freshStats();
    const f = freshStats();
    return Object.assign(f, s, {
      fav: s.fav || {}, wrong: s.wrong || {}, seen: s.seen || {},
      banks: s.banks || {}, types: s.types || {}, days: s.days || {}
    });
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

function recordAnswer(sid, idx, ok){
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
  const t = STATS.types[_curType] || (STATS.types[_curType] = {s:0, c:0});
  if(prev === undefined){ t.s++; if(ok) t.c++; }
  else if(prev !== 1 && ok) t.c++;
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
function show(id){
  $$(".screen").forEach(x => x.classList.remove("active"));
  const el = $("#" + id);
  if(el) el.classList.add("active");
  window.scrollTo(0, 0);
}
function goHome(){ renderHome(); show("screen-home"); }
function goSetup(){ show("screen-setup"); renderSetup(); }
function goStats(){ renderStats(); show("screen-stats"); }
function goBrowse(){ show("screen-browse"); renderBrowseFilters(); browseReset(); }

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
  const CAT_ICON = {"لفظي أساسي":"📖 اللفظي", "كمي":"🧮 الكمي", "بنوك 2025":"🔥 بنوك 2025", "بنوك 2024":"📚 بنوك 2024"};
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
    results: [], started: Date.now(), passages: {}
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
  $("#quiz-pos").textContent = toAr(QUIZ.n + 1);
  $("#quiz-fill").style.width = (QUIZ.n / QUIZ.qs.length * 100) + "%";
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
  $("#btn-next").textContent = (QUIZ.n === QUIZ.qs.length - 1) ? "النتيجة ←" : "التالي ←";
  $("#btn-prev").disabled = QUIZ.n === 0;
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
  recordAnswer(q.__sid, q.__i, correct);
  QUIZ.results.push({q, ok: correct, picked: btn._txt, pickedIdx: idx, mode: "mcq"});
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
  recordAnswer(q.__sid, q.__i, ok);
  QUIZ.results.push({q, ok, picked: "—", pickedIdx: -1, mode: "reveal"});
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
  g.innerHTML = QUIZ.qs.map((q, i) => {
    const cls = ["jump-cell"];
    if(i === QUIZ.n) cls.push("cur");
    else if(map[i] === "ok") cls.push("ok");
    else if(map[i] === "no") cls.push("no");
    if(i !== QUIZ.n && isFav(q.__sid, q.__i)) cls.push("fav");
    return `<button class="${cls.join(" ")}" onclick="jumpTo(${i})">${toAr(i + 1)}</button>`;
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
  if(QUIZ.n >= QUIZ.qs.length - 1){ finishQuiz(); return; }
  QUIZ.n++;
  renderQuestion();
}
function prevQuestion(){ if(QUIZ.n > 0){ QUIZ.n--; renderQuestion(); } }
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
  show("screen-result");
  $("#review-list").innerHTML = "";
  window._lastWrong = QUIZ.results.filter(r => !r.ok).map(r => r.q);
}
function reviewQuiz(){
  const list = $("#review-list");
  if(!QUIZ.results.length){ toast("لم تجب عن أي سؤال"); return; }
  list.innerHTML = QUIZ.results.map((r, i) => {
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

/* ───── الإحصائيات ───── */
function renderStats(){
  const acc = STATS.solved ? Math.round(STATS.correct / STATS.solved * 100) : 0;
  const daysArr = [];
  for(let i = 13; i >= 0; i--){
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    daysArr.push({d, n: STATS.days[d] || 0});
  }
  const maxN = Math.max(1, ...daysArr.map(x => x.n));
  const banksDone = QMETA.banks.filter(b => {
    const bs = STATS.banks[b.sid];
    return bs && Object.keys(bs.a).length >= b.count;
  }).length;
  const favN = Object.values(STATS.fav).reduce((a, o) => a + Object.keys(o).length, 0);
  const wrongN = Object.values(STATS.wrong).reduce((a, o) => a + Object.keys(o).length, 0);
  $("#stats-grid").innerHTML = `
    <div class="stat-box"><b>${toAr(STATS.solved)}</b><span>سؤال حللته</span></div>
    <div class="stat-box"><b>${toAr(acc)}٪</b><span>نسبة الإتقان</span></div>
    <div class="stat-box"><b>${toAr(banksDone)}/${toAr(QMETA.banks.length)}</b><span>أقسام أكملتها</span></div>
    <div class="stat-box"><b>${toAr(favN)}</b><span>⭐ مفضلات</span></div>
    <div class="stat-box"><b>${toAr(wrongN)}</b><span>تحتاج مراجعة</span></div>
    <div class="stat-box"><b>${toAr(STATS.sessions)}</b><span>جلسات</span></div>
    <div class="stat-box"><b>${toAr(STATS.streak)} 🔥</b><span>أيام متتالية</span></div>
    <div class="stat-box"><b>${toAr(STATS.best)}٪</b><span>أفضل نتيجة</span></div>`;
  $("#chart-days").innerHTML = daysArr.map(x =>
    `<div class="bar-wrap"><div class="bar" style="height:${Math.max(3, x.n / maxN * 100)}%" title="${x.n}"></div><div class="bar-label">${x.d.slice(8)}</div></div>`).join("");
  $("#stats-banks").innerHTML = QMETA.banks.map(b => {
    const bs = STATS.banks[b.sid] || {a:{}};
    const done = Object.keys(bs.a).length;
    const pct = Math.min(100, done / b.count * 100);
    const complete = done >= b.count;
    return `<div class="bank-progress ${complete ? "done" : ""}">
      <h4><span>${b.label}</span><small>${toAr(done)}/${toAr(b.count)} • ${toAr(Math.round(pct))}٪</small></h4>
      <div class="bp-track"><div class="bp-fill" style="width:${pct}%"></div></div>
      ${complete ? '<div class="bp-done">✓ أكملت هذا القسم بالكامل</div>' : ""}
    </div>`;
  }).join("");
  $("#stats-types").innerHTML = Object.entries(QMETA.types).map(([t, c]) => {
    const st = STATS.types[t] || {s:0, c:0};
    const pct = c ? Math.round(st.s / c * 100) : 0;
    return `<div class="type-row">
      <div class="tr-name">${TYPE_ICONS[t] || ""} ${typeLabel(t)}</div>
      <div class="tr-bar"><div style="width:${pct}%"></div></div>
      <div class="tr-num">${toAr(st.s)}/${toAr(c)} • صواب ${toAr(st.s ? Math.round(st.c / st.s * 100) : 0)}٪</div>
    </div>`;
  }).join("");
}
function resetStats(){
  if(confirm("سيتم مسح كل إحصائياتك ومفضلاتك نهائياً. متأكد؟")){
    STATS = freshStats(); saveStats(); renderStats(); toast("تم التصفير");
  }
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
renderHome();
