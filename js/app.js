"use strict";
{
const $ = (q, r = document) => r.querySelector(q);
const esc = x => String(x ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const L = ["A", "B", "C", "D"];
/* every written element; tests/check_data.py compares these numbers with the data files */
const META = {
  1: { short: "Radio law", name: "Basic radio law and operating practice", exam: 24, pass: 18, pool: 144 },
  3: { short: "Radiotelephone", name: "General radiotelephone", exam: 100, pass: 75, pool: 600 },
  6: { short: "Radiotelegraph", name: "Advanced radiotelegraph", exam: 100, pass: 75, pool: 616, random: true },
  7: { short: "GMDSS operator", name: "GMDSS radio operating practices", exam: 100, pass: 75, pool: 600 },
  "7R": { short: "Restricted GMDSS", name: "Restricted GMDSS radio operating practices", exam: 50, pass: 38, pool: 300 },
  8: { short: "Ship radar", name: "Ship radar techniques", exam: 50, pass: 38, pool: 300 },
  9: { short: "GMDSS maintainer", name: "GMDSS radio maintenance practices and procedures", exam: 50, pass: 38, pool: 300 },
};
const ELS = ["1", "3", "6", "7", "7R", "8", "9"];
const LICENSES = [["Marine Radio Operator Permit", ["1"]], ["General Radiotelephone Operator License (GROL)", ["1", "3"]], ["GROL with Ship Radar Endorsement", ["1", "3", "8"]],
  ["GMDSS Radio Operator", ["1", "7"]], ["Restricted GMDSS Radio Operator", ["1", "7R"]], ["GMDSS Radio Maintainer", ["1", "3", "9"]], ["Radiotelegraph Operator", ["1", "6"]]];
const DB = {}, FIG = {};
const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

/* element files are loaded when they are first needed */
const Q = {}, T = {}, ORDER = {}, loading = {};
const elOf = id => String(id).match(/^(7R|[136789])/)?.[1];
function load(e) {
  return loading[e] ||= new Promise((ok, fail) => {
    const s = document.createElement("script"); s.src = `data/element${e}.js`;
    s.onload = () => {
      const d = DB[e] = window.FCC[e]; ORDER[e] = []; Object.assign(FIG, d.figs);
      d.topics.forEach((t, i, all) => {
        T[t.id] = { ...t, el: e, n: i + 1, prev: all[i - 1]?.id, next: all[i + 1]?.id };
        for (const q of t.q) { Q[q.id] = { ...q, el: e, topic: t.id, sub: t.sub }; ORDER[e].push(q.id); }
      });
      ok();
    };
    s.onerror = () => { delete loading[e]; s.remove(); fail(new Error("Element " + e)); };
    document.head.append(s);
  });
}

/* learning state of one question */
const DAY = 864e5, GAP = [0, 1, 3, 7, 16, 35];
const P = [0.25, 0.35, 0.7, 0.85, 0.95];
const stat = id => {
  const r = Store.s.q[id];
  if (!r || !r[0]) return { k: "new", p: P[0], due: Infinity };
  const k = !r[4] ? "miss" : r[2] >= 2 ? "done" : "part";
  return { k, p: !r[4] ? P[1] : P[Math.min(4, r[2] + 1)], due: r[3] + GAP[Math.min(5, r[2])] * DAY, r };
};
const RANK = { done: 0, part: 1, miss: 2, new: 3 };
const WORD = { done: "Mastered", part: "Right once", miss: "Missed last time", new: "Not tried" };
const count = ids => { const c = { done: 0, part: 0, miss: 0, new: 0 }; ids.forEach(i => c[stat(i).k]++); return c; };
const mean = ids => ids.reduce((s, i) => s + stat(i).p, 0) / ids.length;
const estimate = e => META[e].exam * (META[e].random ? mean(ORDER[e]) : DB[e].topics.reduce((s, t) => s + mean(t.q.map(q => q.id)), 0) / DB[e].topics.length);
const dueIds = ids => { const now = Date.now(); return ids.filter(i => { const s = stat(i); return s.k !== "new" && (s.k === "miss" || s.due <= now); }); };
const starred = id => !!Store.s.star[id]?.[0];
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const perm = id => Q[id].fix || !Store.s.set.shuffle ? [0, 1, 2, 3] : shuffle([0, 1, 2, 3]);
const chosen = () => { const c = ELS.filter(e => Store.s.set.els?.includes(e)); return c.length ? c : ["1", "3"]; };
const el = () => ELS.includes(Store.s.set.el) ? Store.s.set.el : chosen()[0];
const fmtT = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
const fmtD = t => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

/* shared pieces */
const tabs = (cur, hash) => `<div class="tabs" role="group" aria-label="Exam element">${ELS.filter(e => e === cur || chosen().includes(e)).map(e =>
  `<button data-act="el" data-v="${e}" data-go="${hash || ""}" aria-pressed="${e === cur}"><b>Element ${e}</b><span>${META[e].short}</span></button>`).join("")}<button class="more" data-act="choose"><b>Select</b><span>Change elements</span></button></div>`;
const figure = (f, cls = "") => f && FIG[f] ? `<figure class="fig ${cls}">${FIG[f]}</figure>` : "";
const star = id => `<button class="star" data-act="star" data-id="${id}" aria-pressed="${starred(id)}" aria-label="Star question ${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3l1.2-6.3L3 9.6l6.3-.8z"/></svg></button>`;
const cites = c => c?.length ? `<p class="cite">Rule: ${c.map(x => { const sec = x.replace(/\(.*/, ""); return `<a href="https://www.ecfr.gov/current/title-47/section-${sec}" target="_blank" rel="noopener">47 CFR ${esc(x)}</a>`; }).join(", ")}</p>` : "";
const explain = q => `<p>${esc(q.why)}</p>${q.flag ? `<p class="flag"><b>Check this one.</b> ${esc(q.flag)}</p>` : ""}${cites(q.cite)}`;
const cells = ids => { if (ids.length > 6) return `<span class="cells wide">${stack(ids)}</span>`; const k = ids.map(i => stat(i).k).sort((a, b) => RANK[a] - RANK[b]), c = count(ids);
  return `<span class="cells" role="img" aria-label="${c.done} mastered, ${c.part} right once, ${c.miss} missed, ${c.new} not tried">${k.map(x => `<i class="${x}"></i>`).join("")}</span>`; };
const legend = `<ul class="legend">${["done", "part", "miss", "new"].map(k => `<li><i class="${k}"></i>${WORD[k]}</li>`).join("")}</ul>`;
const stack = ids => { const c = count(ids), n = ids.length;
  return `<div class="stack-bar" role="img" aria-label="${c.done} mastered, ${c.part} right once, ${c.miss} missed, ${c.new} not tried, of ${n}">${["done", "part", "miss", "new"].map(k => c[k] ? `<i class="${k}" style="flex:${c[k]}" title="${WORD[k]}: ${c[k]}"></i>` : "").join("")}</div>`; };

/* the scope: one cell per question, one spoke per key topic */
function scope(e) {
  const ts = DB[e].topics, N = ts.length, subs = Object.keys(DB[e].subs), gap = 0.03, r0 = 66, r1 = 192;
  const step = (2 * Math.PI - gap * subs.length) / N, xy = (r, a) => `${(r * Math.sin(a)).toFixed(1)} ${(-r * Math.cos(a)).toFixed(1)}`;
  let a = gap / 2, out = "", lab = "", sub = ts[0].sub, from = a;
  const mark = (s, x, y) => lab += `<text x="${(205 * Math.sin((x + y) / 2)).toFixed(1)}" y="${(-205 * Math.cos((x + y) / 2) + 4).toFixed(1)}">${s}</text>`;
  ts.forEach((t, i) => {
    if (t.sub !== sub) { mark(sub, from, a); a += gap; sub = t.sub; from = a; }
    const b = a + step, w = Math.min(0.006, step * 0.08), dr = (r1 - r0) / t.q.length, ks = t.q.map(q => stat(q.id).k).sort((x, y) => RANK[x] - RANK[y]);
    const arcs = ks.map((k, j) => { const g = Math.min(0.8, dr * 0.1), p = r0 + j * dr + g, o = p + dr - 2 * g; return `<path class="${k}" d="M${xy(p, a + w)}L${xy(o, a + w)}A${o} ${o} 0 0 1 ${xy(o, b - w)}L${xy(p, b - w)}A${p} ${p} 0 0 0 ${xy(p, a + w)}Z"/>`; }).join("");
    out += `<g data-act="go" data-go="topic-${t.id}" data-tip="${esc(`${i + 1}. ${t.title}: ${ks.filter(k => k === "done").length} of ${ks.length} mastered`)}">${arcs}<path class="hit" d="M${xy(r0, a)}L${xy(r1, a)}A${r1} ${r1} 0 0 1 ${xy(r1, b)}L${xy(r0, b)}A${r0} ${r0} 0 0 0 ${xy(r0, a)}Z"/></g>`;
    a = b;
  });
  mark(sub, from, a);
  const c = count(ORDER[e]), n = ORDER[e].length;
  return `<div class="scope"><svg viewBox="-216 -216 432 432" role="img" aria-label="Element ${e}: ${c.done} of ${n} questions mastered, ${c.part} right once, ${c.miss} missed, ${c.new} not tried. The Study page lists the same topics."><g>${out}</g><g class="sub">${lab}</g>
    <text class="big" y="6">${pct(c.done, n)}%</text><text class="small" y="28">mastered</text></svg>
    <p class="tip" id="tip" aria-hidden="true">Each spoke is a key topic, each cell one question. Select a spoke to study it.</p>${legend}</div>`;
}

/* views */
const V = {};
V.home = () => {
  const e = el(), d = DB[e], m = META[e], ids = ORDER[e], c = count(ids), due = dueIds(ids).length, est = estimate(e), act = Store.s.active.exam;
  const last = Object.values(Store.s.exams).filter(x => x.el === e).sort((a, b) => b.end - a.end)[0], started = ids.length - c.new;
  const weak = d.topics.map(t => ({ t, p: mean(t.q.map(q => q.id)), tried: t.q.some(q => stat(q.id).k !== "new") }))
    .filter(x => x.tried && x.p < 0.8).sort((a, b) => a.p - b.p).slice(0, 6);
  return `<section class="band hero"><div class="two">
    <div><h1>FCC commercial radio exam</h1>${tabs(e, "home")}
      <p class="lede">${m.name}. The exam has ${m.exam} questions${m.random ? " from a pool of " + m.pool : ", one from each key topic"}, and ${m.pass} correct passes.</p>
      <dl class="figures">
        <div><dt>Mastered</dt><dd>${c.done}<small> of ${ids.length}</small></dd></div>
        <div><dt>Estimated score</dt><dd>${Math.round(est)}<small> of ${m.exam}, need ${m.pass}</small></dd></div>
        <div><dt>To review</dt><dd>${due}<small> due now</small></dd></div>
        <div><dt>Last mock exam</dt><dd>${last ? `${last.score}<small> of ${last.n}, ${last.score >= last.pass ? "pass" : "fail"}</small>` : `<small>None yet</small>`}</dd></div>
      </dl>
      <p class="btns">${act ? `<a class="btn hot" href="#exam-run">Resume mock exam</a>` : ""}
        <button class="btn ${act ? "" : "hot"}" data-act="smart">${started ? "Continue practice" : "Start practice"}</button>
        <a class="btn" href="#study">Read the lessons</a>${act ? "" : `<a class="btn" href="#exam">Take a mock exam</a>`}</p>
    </div>${scope(e)}</div></section>
  <section class="band"><div class="two">
    <div><h2>Weakest topics</h2>${weak.length ? `<ul class="rows">${weak.map(({ t, p }) => `<li><a href="#topic-${t.id}">${esc(t.title)}</a>${cells(t.q.map(q => q.id))}<span class="num">${Math.round(p * 100)}%</span></li>`).join("")}</ul><p class="note">The percentage is the estimated chance of a correct answer.</p>` : `<p>${started ? "No weak topics among the ones you have tried." : "Topics that need work appear here after you practice."}</p>`}</div>
    <div>${plan(e)}</div></div></section>
  <section class="band tint"><h2>Which elements you need</h2>
    <ul class="lic">${LICENSES.map(([n, x], i) => { const on = x.join() === chosen().join(); return `<li><span><b>${n}</b><small>Written ${x.length > 1 ? "elements" : "element"} ${x.join(", ").replace(/, (\w+)$/, " and $1")}${n.startsWith("Radiotelegraph") ? ", plus the two Morse code tests" : ""}</small></span><button class="btn" data-act="license" data-v="${i}" aria-pressed="${on}">${on ? "Selected" : "Select"}</button></li>`; }).join("")}</ul>
    <p>Exams are given by a Commercial Operator License Examination Manager (COLEM), not by the FCC. You apply on FCC Form 605 with a proof of passing certificate issued within the previous 365 days (<a href="https://www.ecfr.gov/current/title-47/section-13.201" target="_blank" rel="noopener">47 CFR 13.201</a>, <a href="https://www.ecfr.gov/current/title-47/section-13.9" target="_blank" rel="noopener">13.9</a>). Confirm the current question pool with your COLEM when you book. The Morse code tests, telegraphy elements 1 and 2, have no question pool, so they are not on this site.</p></section>`;
};
function plan(e) {
  const d = Store.s.set.examDate, left = ORDER[e].reduce((s, i) => { const x = stat(i); return s + (x.k === "done" ? 0 : x.k === "part" ? 1 : 2); }, 0);
  let msg = "Pick your exam date to get a daily target.";
  if (/^\d{4}-\d\d-\d\d$/.test(d)) {
    const [y, m, dd] = d.split("-").map(Number), [ty, tm, td] = Store.today().split("-").map(Number);
    const days = Math.round((Date.UTC(y, m - 1, dd) - Date.UTC(ty, tm - 1, td)) / DAY);
    const day = Object.values(Store.s.days[Store.today()] || {}).reduce((s, v) => s + v[0], 0), run = days > 4 ? days - 2 : Math.max(1, days);
    msg = days < 0 ? "That date has passed. Pick a new one." : !left ? `${pl(days, "day")} to go. Every Element ${e} question is mastered, so keep reviewing what is due.`
      : `${pl(days, "day")} to go. About <b>${Math.ceil(left / run)} correct answers a day</b> masters every Element ${e} question${days > 4 ? " two days early" : ""}. You have answered ${day} today.`;
  }
  return `<h2>Exam date</h2><p><label for="examDate">Date of your exam</label><input type="date" id="examDate" value="${esc(d)}"></p><p>${msg}</p>`;
}
V.study = a => {
  const e = ELS.includes(a) ? a : el(), d = DB[e], f = a => d.topics.filter(t => t.sub === a);
  return `<section class="band head"><h1>Study Element ${e}</h1>${tabs(e, "study")}<p class="lede">${META[e].name}. ${d.topics.length} ${META[e].random ? "study topics (this pool has no official ones)" : "key topics"}, ${ORDER[e].length} questions.</p>${legend}</section>
  <section class="band"><div class="subs">${Object.entries(d.subs).map(([s, name]) => `<div><h2>${s}. ${esc(name)}</h2><ol class="topics">${f(s).map(t =>
    `<li><a href="#topic-${t.id}"><span class="n">${T[t.id].n}</span><span>${esc(t.title)}</span></a>${Store.s.read[t.id] ? `<span class="read">Read</span>` : ""}${cells(t.q.map(q => q.id))}</li>`).join("")}</ol></div>`).join("")}</div></section>`;
};
V.topic = (a, hl) => {
  const t = T[a]; if (!t) return V.missing();
  const d = DB[t.el], open = !!Store.local().showAnswers || !!hl;
  return `<section class="band head"><p class="crumb"><a href="#study-${t.el}">Element ${t.el}</a> / ${t.sub}. ${esc(d.subs[t.sub])}</p><h1>${t.n}. ${esc(t.title)}</h1>
    <p class="btns"><button class="btn hot" data-act="quizTopic" data-id="${t.id}">Quiz these ${t.q.length} questions</button>
    <button class="btn" data-act="read" data-id="${t.id}" aria-pressed="${!!Store.s.read[t.id]}">${Store.s.read[t.id] ? "Lesson read" : "Mark lesson read"}</button></p></section>
  <section class="band"><div class="two lesson"><div><h2>Lesson</h2>${t.lesson.split(/\n\n+/).map(p => `<p>${esc(p)}</p>`).join("")}</div>
    <aside><h2>Remember</h2><ul class="key">${t.key.map(k => `<li>${esc(k)}</li>`).join("")}</ul></aside></div></section>
  <section class="band tint"><div class="bar"><h2>Pool questions</h2><button class="btn" data-act="answers" aria-pressed="${open}">${open ? "Hide answers" : "Show answers"}</button></div>
    <ol class="pool">${t.q.map(q => `<li id="q-${q.id}" class="${hl === q.id ? "hl" : ""}"><div class="qh"><span class="id">${q.id}</span><span class="st ${stat(q.id).k}">${WORD[stat(q.id).k]}</span>${star(q.id)}</div>
      <p class="stem">${esc(q.q)}</p>${figure(q.fig)}<ul class="opts ${open ? "open" : ""}">${q.o.map((o, i) => `<li class="${open && i === q.a ? "ok" : ""}"><b>${L[i]}</b><span>${esc(o)}</span>${open && i === q.a ? `<em>Correct</em>` : ""}</li>`).join("")}</ul>${open ? `<div class="why">${explain(q)}</div>` : ""}</li>`).join("")}</ol></section>
  <nav class="band pager" aria-label="Topics">${t.prev ? `<a class="btn" href="#topic-${t.prev}">Previous: ${esc(T[t.prev].title)}</a>` : "<span></span>"}${t.next ? `<a class="btn" href="#topic-${t.next}">Next: ${esc(T[t.next].title)}</a>` : ""}</nav>`;
};
V.question = a => Q[a] ? V.topic(Q[a].topic, a) : V.missing();
V.missing = () => `<section class="band head"><h1>Page not found</h1><p><a class="btn" href="#home">Go to the home page</a></p></section>`;

/* practice */
const SETS = [["smart", "Smart mix", "Due reviews first, then new questions"], ["new", "Not tried", "Questions you have not seen"], ["miss", "Missed", "Wrong on the last try"], ["star", "Starred", "Questions you marked"], ["all", "Everything", "Random order from the whole pool"]];
const pf = () => { const o = { mode: "smart", sub: "", n: "20", ...(Store.local().practice || {}) }; o.els = (o.els || []).filter(e => chosen().includes(e) && ORDER[e]); if (!o.els.length) o.els = [el()]; if (o.els.length > 1 || !DB[o.els[0]].subs[o.sub]) o.sub = ""; return o; };
const pool = ({ els, sub }) => els.flatMap(e => ORDER[e]).filter(i => !sub || Q[i].sub === sub);
function pick({ els, mode, sub, n }) {
  const ids = pool({ els, sub }), N = n === "all" ? ids.length : +n;
  const by = k => shuffle(ids.filter(i => stat(i).k === k));
  if (mode === "new") return by("new").slice(0, N);
  if (mode === "miss") return by("miss").slice(0, N);
  if (mode === "star") return shuffle(ids.filter(starred)).slice(0, N);
  if (mode === "all") return shuffle(ids).slice(0, N);
  const due = [...by("miss"), ...shuffle(dueIds(ids).filter(i => stat(i).k !== "miss")).sort((a, b) => stat(a).due - stat(b).due)], fresh = by("new");
  let r = due.slice(0, fresh.length ? Math.ceil(N * 0.6) : N);
  r = r.concat(fresh.slice(0, N - r.length));
  for (const extra of [due, ids.filter(i => stat(i).k !== "new").sort((a, b) => stat(a).p - stat(b).p || stat(a).due - stat(b).due)]) if (r.length < N) { const have = new Set(r); r = r.concat(extra.filter(i => !have.has(i)).slice(0, N - r.length)); }
  return shuffle(r);
}
V.practice = () => {
  const o = pf(), e = o.els[0], one = o.els.length === 1, ids = pool(o), c = count(ids);
  const have = { smart: ids.length, new: c.new, miss: c.miss, star: ids.filter(starred).length, all: ids.length }, run = Store.local().quiz;
  const n = o.n === "all" ? have[o.mode] : Math.min(+o.n, have[o.mode]);
  return `<section class="band head"><h1>Practice</h1><p class="lede">You see the answer and the reason after every question.</p>${run && run.i < run.ids.length ? `<p class="btns"><a class="btn hot" href="#quiz">Resume: question ${run.i + 1} of ${run.ids.length}</a></p>` : ""}</section>
  <section class="band"><form id="pform" class="form"><fieldset><legend>Elements</legend><div class="picks">${[...new Set([...chosen(), ...o.els])].map(x => `<label><input type="checkbox" name="els" value="${x}" ${o.els.includes(x) ? "checked" : ""}> <span><b>Element ${x}</b> ${META[x].short}</span></label>`).join("")}<button type="button" class="btn" data-act="choose">Change elements</button></div></fieldset><fieldset><legend>Questions</legend><div class="choices">${SETS.map(([k, t, s]) =>
    `<label><input type="radio" name="mode" value="${k}" ${o.mode === k ? "checked" : ""}><span><b>${t}</b><small>${s}</small><small class="num">${have[k]} available</small></span></label>`).join("")}</div></fieldset>
    <div class="row"><label for="psub">Subelement<select id="psub" name="sub" ${one ? "" : "disabled"}><option value="">${one ? `All of Element ${e}` : "All, for more than one element"}</option>${!one ? "" : Object.entries(DB[e].subs).map(([s, t]) => `<option value="${s}" ${o.sub === s ? "selected" : ""}>${s}. ${esc(t)}</option>`).join("")}</select></label>
    <label for="pn">Number of questions<select id="pn" name="n">${["10", "20", "50", "100", "all"].map(x => `<option value="${x}" ${o.n === x ? "selected" : ""}>${x === "all" ? "All" : x}</option>`).join("")}</select></label>
    <label class="check"><input type="checkbox" id="pshuf" ${Store.s.set.shuffle ? "checked" : ""}> Shuffle the order of the options</label></div>
    <p class="btns"><button class="btn hot" ${n ? "" : "disabled"}>${n ? `Start ${pl(n, "question")}` : "No questions in this set"}</button></p></form></section>`;
};
function startQuiz(ids, from) {
  if (!ids.length) return;
  Store.local().quiz = { ids, o: ids.map(perm), a: [], i: 0, from: from || "practice" }; Store.saveLocal(); go("quiz");
}
const optList = (q, o, chosen, show) => `<div class="answers" role="group" aria-label="Options">${o.map((k, j) => {
  const c = show ? (k === q.a ? "ok" : k === chosen ? "bad" : "") : k === chosen ? "sel" : "";
  return `<button data-act="ans" data-k="${k}" class="${c}" ${show ? "disabled" : ""} ${show ? "" : `aria-pressed="${k === chosen}"`}><b>${L[j]}</b><span>${esc(q.o[k])}</span>${show && k === q.a ? "<em>Correct</em>" : show && k === chosen ? "<em>Your answer</em>" : ""}</button>`; }).join("")}</div>`;
V.quiz = () => {
  const z = Store.local().quiz; if (!z) return V.practice();
  const n = z.ids.length, right = z.a.filter((x, i) => x === Q[z.ids[i]].a).length;
  if (z.i >= n) {
    const bad = z.ids.filter((id, i) => z.a[i] !== Q[id].a);
    return `<section class="band head"><h1>${right} of ${n} correct</h1><p class="lede">${bad.length ? `${pl(bad.length, "question")} to look at again.` : "Nothing missed in this set."}</p>
      <p class="btns">${bad.length ? `<button class="btn hot" data-act="redo">Retry the missed ones</button>` : ""}<button class="btn ${bad.length ? "" : "hot"}" data-act="smart">Practice more</button><a class="btn" href="#home">Home</a></p></section>
      ${bad.length ? `<section class="band">${review(bad.map(id => [id, z.a[z.ids.indexOf(id)]]))}</section>` : ""}`;
  }
  const q = Q[z.ids[z.i]], ch = z.a[z.i], show = ch !== undefined, t = T[q.topic];
  return `<section class="band run"><div class="meter" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${z.i}"><i style="width:${100 * z.i / n}%"></i></div>
    <div class="qh"><span>Question ${z.i + 1} of ${n}</span><span>${right} correct</span><a href="#topic-${t.id}">${q.id}, ${esc(t.title)}</a>${star(q.id)}</div>
    <h1 class="stem">${esc(q.q)}</h1>${figure(q.fig)}${optList(q, z.o[z.i], ch, show)}
    <div aria-live="polite">${show ? `<div class="why ${ch === q.a ? "ok" : "bad"}"><h2>${ch === q.a ? "Correct" : "Not correct"}</h2>${explain(q)}</div>` : ""}</div>
    <p class="btns">${show ? `<button class="btn hot" id="next" data-act="next">${z.i + 1 < n ? "Next question" : "See result"}</button>` : `<button class="btn" data-act="dunno">I do not know</button>`}<button class="btn" data-act="quit">End practice</button></p>
    <p class="note keys">Keys: 1 to 4 to answer, Enter for next, S to star.</p></section>`;
};
function answer(k) {
  const z = Store.local().quiz; if (!z || z.i >= z.ids.length || z.a[z.i] !== undefined) return;
  z.a[z.i] = k; Store.record(z.ids[z.i], k === Q[z.ids[z.i]].a); Store.save(); render(true); $("#next")?.focus({ preventScroll: true });
}
const review = list => `<ol class="pool">${list.map(([id, p]) => { const q = Q[id]; return `<li><div class="qh"><a class="id" href="#question-${id}">${id}</a><span>${esc(T[q.topic].title)}</span>${star(id)}</div><p class="stem">${esc(q.q)}</p>${figure(q.fig)}
  <ul class="opts open">${q.o.map((o, i) => `<li class="${i === q.a ? "ok" : i === p ? "bad" : ""}"><b>${L[i]}</b><span>${esc(o)}</span>${i === q.a ? "<em>Correct</em>" : i === p ? "<em>Your answer</em>" : ""}</li>`).join("")}</ul>${p === null || p === undefined || p < 0 ? `<p class="note">You did not answer this one.</p>` : ""}<div class="why">${explain(q)}</div></li>`; }).join("")}</ol>`;

/* mock exam */
let tick = 0;
V.exam = () => {
  const e = el(), d = DB[e], act = Store.s.active.exam, hist = Object.values(Store.s.exams).filter(x => x.el === e).sort((a, b) => b.end - a.end), lim = Store.local().limit ?? "0";
  return `<section class="band head"><h1>Mock exam</h1>${tabs(e, "exam")}<p class="lede">${d.exam} questions, ${META[e].random ? "drawn at random from the whole pool" : "one drawn at random from each key topic"}. You need ${d.pass} correct. Answers are shown at the end.</p>
    ${act ? `<div class="why"><h2>Exam in progress</h2><p>Element ${act.el}: ${Object.keys(act.ans).length} of ${act.items.length} answered, ${fmtT(act.used)} used.</p><p class="btns"><a class="btn hot" href="#exam-run">Resume</a><button class="btn" data-act="discard">Discard it</button></p></div>`
    : `<form id="eform" class="form"><div class="row"><label for="limit">Time limit<select id="limit">${[["0", "No limit"], ["30", "30 minutes"], ["60", "1 hour"], ["120", "2 hours"], ["180", "3 hours"]].map(([v, t]) => `<option value="${v}" ${v === String(lim) ? "selected" : ""}>${t}</option>`).join("")}</select></label></div><p class="btns"><button class="btn hot">Start Element ${e} exam</button></p></form>`}</section>
  <section class="band"><h2>Past exams</h2>${history(hist, d)}</section>`;
};
function history(h, d) {
  if (!h.length) return `<p>Finished exams are kept here with every answer.</p>`;
  const r = [...h].reverse().slice(-20), W = 640, H = 200, x = i => r.length === 1 ? W / 2 : 46 + i * (W - 70) / (r.length - 1), y = s => 16 + (1 - s) * (H - 40), need = d.pass / d.exam;
  const pts = r.map((a, i) => [x(i), y(a.score / a.n), a]);
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mock exam scores from oldest to newest: ${r.map(a => pct(a.score, a.n) + "%").join(", ")}. Passing is ${pct(d.pass, d.exam)}%.">${[0, 0.5, 1].map(g => `<line class="grid" x1="40" x2="${W}" y1="${y(g)}" y2="${y(g)}"/><text x="34" y="${y(g) + 4}" text-anchor="end">${g * 100}%</text>`).join("")}
    <line class="need" x1="40" x2="${W}" y1="${y(need)}" y2="${y(need)}"/><text x="44" y="${y(need) + 15}">Pass: ${d.pass} of ${d.exam}</text><polyline points="${pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ")}"/>${pts.map(([a, b, s]) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="5"><title>${fmtD(s.end)}: ${s.score} of ${s.n}</title></circle>`).join("")}</svg></figure>
  <div class="scroll"><table><thead><tr><th>Date</th><th>Score</th><th>Result</th><th>Time</th><th></th></tr></thead><tbody>${h.map(a => `<tr><td>${fmtD(a.end)}</td><td>${a.score} of ${a.n}</td><td>${a.score >= a.pass ? "Pass" : "Fail"}</td><td>${fmtT(a.used)}</td><td><a href="#result-${a.id}">Review</a></td></tr>`).join("")}</tbody></table></div>`;
}
V["exam-run"] = () => {
  const x = Store.s.active.exam; if (!x) return V.exam();
  const n = x.items.length, [id, o] = x.items[x.cur], q = Q[id], done = Object.keys(x.ans).length;
  return `<section class="band run"><div class="qh"><span>Element ${x.el} mock exam</span><span>${done} of ${n} answered</span><span id="clock">${clock(x)}</span></div>
    <p class="qn">Question ${x.cur + 1} of ${n}</p><h1 class="stem">${esc(q.q)}</h1>${figure(q.fig)}${optList(q, o, x.ans[x.cur], false)}
    <p class="btns"><button class="btn" data-act="move" data-v="-1" ${x.cur ? "" : "disabled"}>Previous</button><button class="btn hot" data-act="move" data-v="1" ${x.cur < n - 1 ? "" : "disabled"}>Next</button>
      <button class="btn" data-act="flag" aria-pressed="${!!x.flag[x.cur]}">${x.flag[x.cur] ? "Marked for review" : "Mark for review"}</button></p>
    <h2>All questions</h2><div class="grid-nav">${x.items.map((_, i) => `<button data-act="jump" data-v="${i}" class="${x.ans[i] !== undefined ? "a" : ""} ${x.flag[i] ? "f" : ""}" ${i === x.cur ? `aria-current="true"` : ""} aria-label="Question ${i + 1}, ${x.ans[i] !== undefined ? "answered" : "not answered"}${x.flag[i] ? ", marked" : ""}">${i + 1}</button>`).join("")}</div>
    <p class="btns"><button class="btn hot" data-act="submit">Finish and score</button><a class="btn" href="#home">Save and leave</a></p>
    <p class="note keys">Keys: 1 to 4 to answer, left and right arrows to move, M to mark.</p></section>`;
};
const clock = x => x.limit ? `${fmtT(x.limit * 60 - x.used)} left` : `${fmtT(x.used)} used`;
function startExam(limit) {
  const e = el(), last = Object.values(Store.s.exams).filter(x => x.el === e).sort((a, b) => b.end - a.end)[0], seen = new Set(last?.items.map(i => i[0]));
  const fresh = ids => [...shuffle(ids.filter(i => !seen.has(i))), ...shuffle(ids.filter(i => seen.has(i)))];
  const items = (META[e].random ? shuffle(fresh(ORDER[e]).slice(0, META[e].exam)) : DB[e].topics.map(t => fresh(t.q.map(q => q.id))[0])).map(id => [id, perm(id)]);
  Store.active({ id: Date.now().toString(36), el: e, limit, used: 0, items, ans: {}, flag: {}, cur: 0 }); go("exam-run");
}
function finish() {
  const x = Store.s.active.exam; if (!x) return;
  const t = Date.now(), items = x.items.map(([id], i) => [id, x.ans[i] ?? -1]);
  items.forEach(([id, p]) => { if (p >= 0) Store.record(id, p === Q[id].a, t); });
  Store.addExam({ id: x.id, el: x.el, end: t, used: Math.round(x.used), n: items.length, pass: DB[x.el].pass, score: items.filter(([id, p]) => p === Q[id].a).length, items });
  Store.active(null); go("result-" + x.id);
}
V.result = a => {
  const r = Store.s.exams[a]; if (!r) return V.missing();
  const ok = r.score >= r.pass, items = r.items.filter(([id]) => Q[id]), bad = items.filter(([id, p]) => p !== Q[id].a), all = !!Store.local().showAll, subs = {};
  items.forEach(([id, p]) => { const s = subs[Q[id].sub] ||= [0, 0]; s[1]++; if (p === Q[id].a) s[0]++; });
  return `<section class="band head"><p class="crumb"><a href="#exam">Mock exams</a> / ${fmtD(r.end)}</p><h1>${ok ? "Passed" : "Not passed"}: ${r.score} of ${r.n}</h1><p class="lede">Element ${r.el} needs ${r.pass} correct. ${ok ? `You had ${r.score - r.pass} to spare.` : `You were ${r.pass - r.score} short.`} Time used: ${fmtT(r.used)}.</p>
    <p class="btns">${bad.length ? `<button class="btn hot" data-act="redoExam" data-id="${esc(a)}">Practice the ${bad.length} missed</button>` : ""}<a class="btn" href="#exam">New mock exam</a></p></section>
  <section class="band"><h2>By subelement</h2><ul class="rows">${Object.entries(subs).map(([s, [c, n]]) => `<li><span>${s}. ${esc(DB[r.el].subs[s])}</span><span class="hbar" aria-hidden="true"><i style="width:${pct(c, n)}%"></i></span><span class="num">${c} of ${n}</span></li>`).join("")}</ul></section>
  <section class="band tint"><div class="bar"><h2>${all ? "All questions" : bad.length ? "Missed questions" : "Nothing missed"}</h2><button class="btn" data-act="showAll" aria-pressed="${all}">${all ? "Show only missed" : "Show all questions"}</button></div>${review(all ? items : bad)}</section>`;
};

/* progress */
V.progress = () => {
  const s = Store.s, days = [], now = new Date(); for (let i = 29; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i), v = Object.values(s.days[Store.today(d)] || {}); days.push([d, v.reduce((a, x) => a + x[0], 0), v.reduce((a, x) => a + x[1], 0)]); }
  const mx = Math.max(10, ...days.map(d => d[1])), tot = Object.values(s.q).reduce((a, r) => [a[0] + r[0], a[1] + r[1]], [0, 0]), e = el();
  let run = 0; for (let i = 29; i >= 0; i--) { if (days[i][1]) run++; else if (i < 29) break; }
  return `<section class="band head"><h1>Progress</h1><dl class="figures"><div><dt>Answers given</dt><dd>${tot[0].toLocaleString()}</dd></div><div><dt>Correct</dt><dd>${tot[0] ? pct(tot[1], tot[0]) + "%" : "<small>No answers yet</small>"}</dd></div><div><dt>Days in a row</dt><dd>${run}</dd></div><div><dt>Mock exams</dt><dd>${Object.keys(s.exams).length}</dd></div></dl></section>
  <section class="band"><h2>Every question by state</h2>${legend}${chosen().map(e => { const c = count(ORDER[e]), d = META[e]; return `<div class="elrow"><div><b>Element ${e}</b><span>${c.done} of ${ORDER[e].length} mastered, estimated score ${Math.round(estimate(e))} of ${d.exam} (need ${d.pass})</span></div>${stack(ORDER[e])}</div>`; }).join("")}
    <p class="note">Mastered means correct on the last two tries or more. The estimate counts a question you have not tried as a 25% guess, one you missed as 35%, then 70%, 85% and 95% after one, two and three correct answers in a row. It is a rough guide, and a mock exam is the better test.</p></section>
  <section class="band"><h2>Answers per day, last 30 days</h2><div class="days" role="img" aria-label="${days.filter(d => d[1]).length} active days, ${days.reduce((a, d) => a + d[1], 0)} answers">${days.map(([d, n, c]) => `<span title="${fmtD(d)}: ${n} answered, ${c} correct"><i style="height:${100 * n / mx}%"></i></span>`).join("")}</div><div class="axis"><span>${fmtD(days[0][0])}</span><span>Most in one day: ${Math.max(...days.map(d => d[1]))}</span><span>Today</span></div></section>
  <section class="band"><h2>By subelement</h2>${tabs(e, "progress")}<ul class="rows">${Object.entries(DB[e].subs).map(([k, n]) => { const ids = ORDER[e].filter(i => Q[i].sub === k), c = count(ids); return `<li><span>${k}. ${esc(n)}</span>${stack(ids)}<span class="num">${c.done} of ${ids.length}</span></li>`; }).join("")}</ul></section>
  <section class="band tint"><h2>Back up or move your progress</h2><p>Export gives you one block of text. Paste it into Import on another browser to merge it with the progress there.</p>
    <p class="btns"><button class="btn hot" data-act="export">Export</button><button class="btn" data-act="import">Import</button><button class="btn" data-act="erase">Erase all progress</button></p></section>`;
};
V.reference = a => {
  const e = ELS.includes(a) ? a : el();
  return `<section class="band head"><h1>Formulas and facts</h1>${tabs(e, "reference")}<p><label for="rf">Filter</label><input type="search" id="rf" placeholder="For example: 2182, zener, pulse" autocomplete="off"></p></section>
  <section class="band"><div class="ref" id="ref">${(DB[e].ref || []).map(s => `<div class="sheet"><h2>${esc(s.title)}</h2><dl>${s.rows.map(r => `<div data-t="${esc((r.k + " " + r.v).toLowerCase())}"><dt>${esc(r.k)}</dt><dd>${esc(r.v)} <span class="src">${r.ids.slice(0, 3).map(i => `<a href="#question-${i}">${i}</a>`).join(" ")}</span></dd></div>`).join("")}</dl></div>`).join("")}</div><p id="rnone" hidden>Nothing matches that filter.</p></section>`;
};
V.search = () => `<section class="band head"><h1>Search questions</h1><p><label for="sq">Words or question number</label><input type="search" id="sq" value="${esc(Store.local().find || "")}" placeholder="For example: SART, 3-12B6, flip-flop" autocomplete="off"></p></section><section class="band"><div id="hits" aria-live="polite">${hits(Store.local().find || "")}</div></section>`;
function hits(t) {
  const w = t.toLowerCase().split(/\s+/).filter(Boolean); if (!w.length) return `<p>Searches the questions, options and explanations of your selected elements: ${chosen().join(", ")}.</p>`;
  const r = chosen().flatMap(e => ORDER[e]).filter(i => { const q = Q[i], s = (i + " " + T[q.topic].title + " " + q.q + " " + q.o.join(" ") + " " + q.why).toLowerCase(); return w.every(x => s.includes(x)); });
  return `<p>${pl(r.length, "question")} found${r.length > 60 ? ", first 60 shown" : ""}.</p><ul class="found">${r.slice(0, 60).map(i => `<li><a href="#question-${i}"><b>${i}</b> ${esc(Q[i].q)}</a><span>${esc(Q[i].o[Q[i].a])}</span></li>`).join("")}</ul>`;
}

/* dialogs */
const dlg = $("#dlg");
function ask(title, body, buttons) { dlg.innerHTML = `<form method="dialog"><h2 id="dlg-t">${title}</h2>${body}<p class="btns">${buttons.map(([v, t, c]) => `<button class="btn ${c || ""}" value="${v}">${t}</button>`).join("")}</p></form>`; dlg.returnValue = ""; dlg.showModal(); return new Promise(r => dlg.addEventListener("close", () => r(dlg.returnValue), { once: true })); }
async function exportBox() {
  const text = Store.exportText(), name = `fcc-progress-${Store.today()}.json`, inClaude = !!window.claude?.use;
  const p = ask("Export progress", `<label for="xt">Your progress as text</label><textarea id="xt" rows="5" readonly>${esc(text)}</textarea><p id="xm" role="status"></p><p class="btns"><button type="button" class="btn hot" id="xc">Copy</button><button type="button" class="btn" id="xs" ${inClaude ? "hidden" : ""}>Save as file</button></p>`, [["", "Close"]]);
  $("#xc").onclick = async () => { try { await navigator.clipboard.writeText(text); $("#xm").textContent = "Copied."; } catch { $("#xt").select(); $("#xm").textContent = "Copy was blocked. The text is selected, so press Ctrl+C or Command+C."; } };
  let dl = null; if (inClaude) claude.use("downloads").then(d => { dl = d; const b = $("#xs"); if (d && b) b.hidden = false; });
  $("#xs").onclick = async () => {
    try { if (inClaude) await dl.save({ filename: name, data: text }); else { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "application/json" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); } $("#xm").textContent = "Saved as " + name + "."; }
    catch { $("#xm").textContent = "The file was not saved. Use Copy instead."; }
  };
  await p;
}
async function importBox() {
  const p = ask("Import progress", `<label for="im">Paste the exported text, or choose the file</label><textarea id="im" rows="5"></textarea><input type="file" id="imf" accept=".json,application/json" aria-label="Progress file"><p id="imm" role="status"></p><p class="btns"><button type="button" class="btn hot" id="imb">Merge into my progress</button></p>`, [["", "Close"]]);
  $("#imf").onchange = async ev => { const f = ev.target.files[0]; if (f) $("#im").value = await f.text(); };
  $("#imb").onclick = () => { try { const [n, add] = Store.importText($("#im").value); $("#imm").textContent = `Merged ${pl(n, "question")}, ${add} of them new here.`; } catch { $("#imm").textContent = "That text is not a progress export from this site. Nothing was changed."; } };
  await p; render(true);
}

function choose(els, stay) {
  Store.set("els", els); if (!els.includes(el())) Store.set("el", els.length > 1 && els[0] === "1" ? els[1] : els[0]);
  Store.local().practice = { ...Store.local().practice, els: [el()], sub: "" }; Store.saveLocal();
  const [v, a] = route(); if (["study", "reference"].includes(v) && a) go(v); else if (["topic", "question"].includes(v) && !els.includes(elOf(a))) go("study"); else render(stay);
}
async function chooseBox() {
  const now = chosen(), p = ask("Select your elements", `<p>Pages, practice and search use the elements you tick. Progress on the others is kept.</p><div class="picks col">${ELS.map(e =>
    `<label><input type="checkbox" name="ce" value="${e}" ${now.includes(e) ? "checked" : ""}> <span><b>Element ${e}</b> ${META[e].name}<small>${META[e].pool} questions, pass ${META[e].pass} of ${META[e].exam}</small></span></label>`).join("")}</div><p id="cm" role="status"></p>`, [["save", "Use these elements", "hot"], ["", "Cancel"]]);
  const box = () => $$('[name="ce"]').filter(x => x.checked).map(x => x.value), save = $('dialog [value="save"]');
  dlg.onchange = () => { save.disabled = !box().length; $("#cm").textContent = box().length ? "" : "Tick at least one element."; };
  let els = now; save.onclick = () => { els = box(); };
  if (await p === "save") choose(els, true); dlg.onchange = null;
}

/* actions */
const act = {
  el: b => { Store.set("el", b.dataset.v); Store.local().practice = { ...Store.local().practice, els: [b.dataset.v], sub: "" }; Store.saveLocal(); const h = b.dataset.go; if (h && location.hash.slice(1) !== h) go(h); else render(true); },
  go: b => go(b.dataset.go),
  star: b => { Store.star(b.dataset.id); document.querySelectorAll(`.star[data-id="${b.dataset.id}"]`).forEach(x => x.setAttribute("aria-pressed", starred(b.dataset.id))); },
  read: b => { Store.s.read[b.dataset.id] = Date.now(); Store.save(); render(true); },
  answers: () => { Store.local().showAnswers = $(".opts.open") ? 0 : 1; Store.saveLocal(); const y = scrollY; $("#main").innerHTML = V.topic(route()[0] === "question" ? Q[route()[1]].topic : route()[1]); scrollTo(0, y); },
  showAll: () => { Store.local().showAll = Store.local().showAll ? 0 : 1; Store.saveLocal(); render(true); },
  smart: () => startQuiz(pick({ els: [el()], mode: "smart", sub: "", n: "20" })),
  choose: chooseBox,
  license: b => choose(LICENSES[b.dataset.v][1], true),
  quizTopic: b => startQuiz(shuffle(T[b.dataset.id].q.map(q => q.id)), "topic-" + b.dataset.id),
  ans: b => { const k = +b.dataset.k, x = Store.s.active.exam; if (route()[0] === "exam-run" && x) { x.ans[x.cur] = k; Store.active(x); render(true); $(`.answers [data-k="${k}"]`)?.focus({ preventScroll: true }); } else answer(k); },
  dunno: () => answer(-1),
  next: () => { const z = Store.local().quiz; z.i++; Store.saveLocal(); render(); },
  quit: () => { const z = Store.local().quiz, n = z.a.filter(x => x !== undefined).length, f = z.from; if (!n) { delete Store.local().quiz; Store.saveLocal(); return go(f); } z.ids.length = z.o.length = z.a.length = n; z.i = n; Store.saveLocal(); render(); },
  redo: () => { const z = Store.local().quiz; startQuiz(shuffle(z.ids.filter((id, i) => z.a[i] !== Q[id].a)), z.from); },
  redoExam: b => startQuiz(shuffle(Store.s.exams[b.dataset.id].items.filter(([id, p]) => Q[id] && p !== Q[id].a).map(i => i[0])), "result-" + b.dataset.id),
  move: b => { const x = Store.s.active.exam, n = x.cur + +b.dataset.v; if (n >= 0 && n < x.items.length) { x.cur = n; Store.active(x); render(); } },
  jump: b => { const x = Store.s.active.exam; x.cur = +b.dataset.v; Store.active(x); render(); },
  flag: () => { const x = Store.s.active.exam; x.flag[x.cur] ? delete x.flag[x.cur] : x.flag[x.cur] = 1; Store.active(x); render(true); },
  submit: async () => { const x = Store.s.active.exam, n = x.items.length - Object.keys(x.ans).length, f = Object.keys(x.flag).length;
    if (await ask("Finish this exam?", `<p>${n ? `${pl(n, "question")} not answered. Each counts as wrong.` : "Every question is answered."}${f ? ` ${f} marked for review.` : ""}</p>`, [["yes", "Finish and score", "hot"], ["", "Keep working"]]) === "yes") finish(); },
  discard: async () => { if (await ask("Discard this exam?", "<p>Its answers will not be saved or scored.</p>", [["yes", "Discard", "hot"], ["", "Keep it"]]) === "yes") { Store.active(null); render(true); } },
  export: exportBox, import: importBox, retry: () => render(),
  erase: async () => { if (await ask("Erase all progress?", "<p>This removes every answer, star and mock exam, on synced devices too. Export first if you may want it back.</p>", [["yes", "Erase everything", "hot"], ["", "Cancel"]]) === "yes") { Store.erase(); render(); } },
};
document.addEventListener("click", ev => { const b = ev.target.closest("[data-act]"); if (b && act[b.dataset.act]) { ev.preventDefault(); act[b.dataset.act](b); } });
document.addEventListener("submit", ev => {
  if (ev.target.id === "pform") { ev.preventDefault(); startQuiz(pick(pf())); }
  if (ev.target.id === "eform") { ev.preventDefault(); Store.local().limit = $("#limit").value; Store.saveLocal(); startExam(+$("#limit").value); }
});
document.addEventListener("change", ev => {
  const t = ev.target;
  if (t.id === "examDate") { Store.set("examDate", t.value); render(true); }
  else if (t.id === "pshuf") Store.set("shuffle", t.checked);
  else if (t.name === "els") { const els = $$('[name="els"]').filter(x => x.checked).map(x => x.value), v = t.value; if (!els.length) { t.checked = true; return; } Store.local().practice = { ...pf(), els, sub: "" }; Store.saveLocal(); render(true); $(`[name="els"][value="${v}"]`)?.focus(); }
  else if (t.form?.id === "pform") { Store.local().practice = { ...pf(), [t.name]: t.value }; Store.saveLocal(); const id = t.id, v = t.value, nm = t.name; render(true); (id ? $("#" + id) : $(`[name="${nm}"][value="${v}"]`))?.focus(); }
});
document.addEventListener("input", ev => {
  if (ev.target.id === "sq") { Store.local().find = ev.target.value; Store.saveLocal(); $("#hits").innerHTML = hits(ev.target.value); }
  if (ev.target.id === "rf") { const w = ev.target.value.toLowerCase().trim(); let n = 0; document.querySelectorAll("#ref [data-t]").forEach(r => { r.hidden = !r.dataset.t.includes(w); n += !r.hidden; }); document.querySelectorAll(".sheet").forEach(s => s.hidden = !s.querySelector("[data-t]:not([hidden])")); $("#rnone").hidden = !!n; }
});
document.addEventListener("pointerover", ev => { const g = ev.target.closest?.("[data-tip]"), t = $("#tip"); if (g && t) t.textContent = g.dataset.tip; });
document.addEventListener("keydown", ev => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || dlg.open || /^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName)) return;
  const r = route()[0], k = ev.key.toLowerCase(), i = "1234".indexOf(k);
  if (r !== "quiz" && r !== "exam-run") return;
  if (i >= 0 && k) { $$(".answers button")[i]?.click(); ev.preventDefault(); }
  else if (r === "quiz") { if (k === "enter" && ev.target.tagName !== "BUTTON" && ev.target.tagName !== "A") $("#next")?.click(); if (k === "s") $(".run .star")?.click(); }
  else { if (k === "arrowright") $('[data-act="move"][data-v="1"]')?.click(); if (k === "arrowleft") $('[data-act="move"][data-v="-1"]')?.click(); if (k === "m") $('[data-act="flag"]')?.click(); }
});
const $$ = q => [...document.querySelectorAll(q)];

/* router */
function route() {
  const h = location.hash.slice(1);
  if (!h || h === "main") return ["home"];
  if (V[h] && h !== "missing") return [h];
  const m = h.match(/^(study|topic|question|result|reference)-(.+)$/); return m ? [m[1], m[2]] : ["missing"];
}
/* elements that a page needs before it can be drawn */
function needs(v, a) {
  const z = Store.local().quiz, x = Store.s.active.exam, ids = v === "quiz" && z ? z.ids : v === "exam-run" && x ? x.items.map(i => i[0]) : v === "result" && Store.s.exams[a] ? [Store.s.exams[a].el] : a ? [a] : [];
  return [...new Set([...chosen(), el(), ...ids.map(elOf).filter(Boolean)])];
}
let turn = 0;
const go = h => { if (location.hash === "#" + h) render(); else location.hash = h; };
async function render(stay) {
  const [v, a] = route(), m = $("#main"), me = ++turn, want = needs(v, a).filter(e => !DB[e]);
  if (want.length) {
    m.innerHTML = `<section class="band"><p role="status">Loading ${want.length > 1 ? "elements" : "element"} ${want.join(", ")}.</p></section>`;
    try { await Promise.all(want.map(load)); } catch (e) { if (me === turn) m.innerHTML = `<section class="band head"><h1>Could not load the questions</h1><p>${esc(e.message)} did not load. Check your connection, then try again.</p><p><button class="btn hot" data-act="retry">Try again</button></p></section>`; return; }
    if (me !== turn) return;
  }
  const y = scrollY;
  if ((v === "study" || v === "reference") && ELS.includes(a) && a !== el()) Store.set("el", a);
  m.innerHTML = V[v](a);
  const nav = { topic: "study", question: "study", quiz: "practice", "exam-run": "exam", result: "exam" }[v] || v;
  $$("#nav a").forEach(x => x.dataset.nav === nav ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current"));
  if (stay) scrollTo(0, y);
  else { const h = v === "question" && $("#q-" + a); if (h) h.scrollIntoView({ block: "start" }); else scrollTo(0, 0); m.focus({ preventScroll: true }); $("#nav [aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); if (h) h.scrollIntoView({ block: "start" }); }
  clearInterval(tick); tick = 0;
  if (v === "exam-run" && Store.s.active.exam) { let at = Date.now(); tick = setInterval(() => {
    const x = Store.s.active.exam; if (!x) return clearInterval(tick);
    const now = Date.now(), dt = (now - at) / 1000; at = now; if (!document.hidden && dt < 5) x.used += dt;
    const c = $("#clock"); if (c) c.textContent = clock(x);
    if (Math.round(x.used) % 10 === 0) Store.saveLocal();
    if (x.limit && x.used >= x.limit * 60) { clearInterval(tick); if (dlg.open) dlg.close(); finish(); } }, 1000); }
}
$("#skip").addEventListener("click", ev => { ev.preventDefault(); $("#main").focus(); });
addEventListener("hashchange", () => render());
addEventListener("pagehide", () => Store.saveLocal());
Store.init({ onStatus: t => $("#sync").textContent = t, onRemote: () => { if (["home", "study", "progress", "exam", "practice"].includes(route()[0]) && !dlg.open && !/^(INPUT|SELECT)$/.test(document.activeElement?.tagName)) render(true); } });
render();
}
