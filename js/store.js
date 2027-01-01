/* Progress storage.
   Always saved in this browser (localStorage). When the page runs as a Claude
   artifact it is also saved to the viewer's private database rows, so the same
   progress appears on every device. Both copies are merged, never overwritten.

   state.q[id] = [times answered, times correct, correct in a row, last answered (ms), last result 0|1]
   state.days[YYYY-MM-DD][device] = [answered, correct]
   state.epoch goes up on "erase": a copy with a lower epoch is ignored. */
"use strict";
const Store = (() => {
  const KEY = "fcc-study-v1", KEEP_EXAMS = 60;
  const blank = (epoch = 0) => ({
    v: 1, epoch, q: {}, days: {}, star: {}, read: {}, exams: {},
    set: { els: ["1", "3"], el: "3", shuffle: true, examDate: "", ts: 0 }, active: { exam: null, ts: 0 },
  });
  let s = blank(), local = {}, memoryOnly = false, onRemote = () => {}, onStatus = () => {};
  let col = null, ready = false, timer = 0, writing = false;
  const sent = {};

  const isObj = x => x && typeof x === "object" && !Array.isArray(x);
  const canon = x => Array.isArray(x) ? "[" + x.map(canon).join() + "]"
    : isObj(x) ? "{" + Object.keys(x).sort().map(k => JSON.stringify(k) + ":" + canon(x[k])).join() + "}"
    : JSON.stringify(x ?? null);
  const num = x => Number.isFinite(x) && x >= 0 ? x : 0;
  const later = (a, b) => num(b?.ts) > num(a?.ts) || (num(b?.ts) === num(a?.ts) && canon(b) > canon(a)) ? b : a;

  /* merge(a, b): commutative and idempotent, so devices settle on one result */
  function merge(a, b) {
    if (!isObj(b)) return a;
    const ea = num(a.epoch), eb = num(b.epoch);
    if (ea !== eb) return ea > eb ? a : merge(blank(eb), b);
    const out = { ...a, q: { ...a.q }, days: { ...a.days }, star: { ...a.star }, read: { ...a.read }, exams: { ...a.exams } };
    for (const [id, y] of Object.entries(isObj(b.q) ? b.q : {})) {
      if (!Array.isArray(y) || y.length < 5) continue;
      const r = y.slice(0, 5).map(num), x = out.q[id];
      if (!x) { out.q[id] = r; continue; }
      const w = r[3] > x[3] || (r[3] === x[3] && canon(r) > canon(x)) ? r : x;
      out.q[id] = [Math.max(x[0], r[0]), Math.max(x[1], r[1]), w[2], w[3], w[4]];
    }
    for (const [d, devs] of Object.entries(isObj(b.days) ? b.days : {})) {
      if (!/^\d{4}-\d\d-\d\d$/.test(d) || !isObj(devs)) continue;
      const m = { ...out.days[d] };
      for (const [k, v] of Object.entries(devs)) if (Array.isArray(v))
        m[k] = [Math.max(num(m[k]?.[0]), num(v[0])), Math.max(num(m[k]?.[1]), num(v[1]))];
      out.days[d] = m;
    }
    /* star: [on, ts]; read: ts */
    for (const [id, y] of Object.entries(isObj(b.star) ? b.star : {})) if (Array.isArray(y)) {
      const x = out.star[id], r = [y[0] ? 1 : 0, num(y[1])];
      if (!x || r[1] > x[1] || (r[1] === x[1] && r[0] > x[0])) out.star[id] = r;
    }
    for (const [id, y] of Object.entries(isObj(b.read) ? b.read : {})) out.read[id] = Math.max(num(out.read[id]), num(y));
    for (const [id, y] of Object.entries(isObj(b.exams) ? b.exams : {}))
      if (/^[a-z0-9]+$/.test(id) && isObj(y) && Array.isArray(y.items)) out.exams[id] = out.exams[id] || y;
    const ids = Object.keys(out.exams).sort((x, y) => num(out.exams[x].end) - num(out.exams[y].end) || (x < y ? -1 : 1));
    for (const id of ids.slice(0, Math.max(0, ids.length - KEEP_EXAMS))) delete out.exams[id];
    if (isObj(b.set)) out.set = { ...blank().set, ...later(a.set, b.set) };
    if (isObj(b.active)) out.active = later(a.active, b.active);
    return out;
  }

  /* the state split into documents, each well under the 256 KiB limit */
  const split = st => {
    const d = { core: { epoch: st.epoch, days: st.days, star: st.star, read: st.read, set: st.set, active: st.active }, exams: { epoch: st.epoch, exams: st.exams } };
    for (const e of ["1", "3", "6", "7", "7R", "8", "9"]) d["q" + e] = { epoch: st.epoch, q: Object.fromEntries(Object.entries(st.q).filter(([id]) => (id.startsWith("7R") ? "7R" : id[0]) === e)) };
    return d;
  };

  function readLocal() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (raw) { s = merge(blank(num(raw.state?.epoch)), raw.state); local = isObj(raw.local) ? raw.local : {}; }
    } catch { memoryOnly = true; }
    if (!local.device) local.device = "d" + Math.random().toString(36).slice(2, 8);
  }
  function writeLocal() {
    try { localStorage.setItem(KEY, JSON.stringify({ state: s, local })); memoryOnly = false; }
    catch { memoryOnly = true; }
  }
  function save() {
    writeLocal(); status();
    if (ready) { clearTimeout(timer); timer = setTimeout(push, 1200); }
  }
  async function push() {
    if (!ready || writing) return;
    writing = true;
    try {
      for (const [name, body] of Object.entries(split(s))) {
        const c = canon(body);
        if (sent[name] === c) continue;
        await col.doc(name).set(JSON.parse(JSON.stringify(body)));
        sent[name] = c;
      }
      status();
    } catch (e) {
      if (["invalid_argument", "revoked", "not_granted", "quota_exceeded", "capability_disabled"].includes(e?.code)) { ready = false; status("off"); }
      else { clearTimeout(timer); timer = setTimeout(push, 8000 + Math.random() * 4000); status("wait"); }
    } finally {
      writing = false;
      if (ready && Object.entries(split(s)).some(([n, b]) => sent[n] !== canon(b))) { clearTimeout(timer); timer = setTimeout(push, 1500); }
    }
  }
  function status(k) {
    if (k === "off") onStatus("Progress is saved in this browser only. Syncing is not available right now.");
    else if (k === "wait") onStatus("Saved in this browser. Syncing will retry.");
    else if (ready) onStatus("Progress is saved and syncs to your other devices.");
    else if (memoryOnly) onStatus("This browser blocks storage, so progress is lost when the page closes. Use Progress, Export to keep a copy.");
    else onStatus("Progress is saved in this browser. Use Progress, Export to back it up or move it.");
  }
  async function connect() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
      const id = db && user ? await user.id() : null;
      if (!id) return;
      col = db.collection("data/users/" + id);
      col.onSnapshot(snap => {
        let m = s;
        for (const d of snap.docs) { const b = d.data(); m = merge(m, b); if (!snap.metadata.fromCache) sent[d.id] = canon(b); }
        const changed = canon(m) !== canon(s);
        s = m;
        if (changed) { writeLocal(); onRemote(); }
        if (!snap.metadata.fromCache) { ready = true; clearTimeout(timer); timer = setTimeout(push, 400); }
        status();
      }, () => { ready = false; status("off"); });
    } catch { status("off"); }
  }

  const today = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  return {
    get s() { return s; }, local: () => local, saveLocal: writeLocal, save, today, merge, blank,
    init(o) { onRemote = o.onRemote; onStatus = o.onStatus; readLocal(); status(); connect(); },
    record(id, ok, t = Date.now()) {
      const x = s.q[id] || [0, 0, 0, 0, 0];
      s.q[id] = [x[0] + 1, x[1] + (ok ? 1 : 0), ok ? x[2] + 1 : 0, t, ok ? 1 : 0];
      const day = s.days[today()] ||= {}, v = day[local.device] || [0, 0];
      day[local.device] = [v[0] + 1, v[1] + (ok ? 1 : 0)];
    },
    star(id) { s.star[id] = [s.star[id]?.[0] ? 0 : 1, Date.now()]; save(); },
    set(k, v) { s.set = { ...s.set, [k]: v, ts: Date.now() }; save(); },
    active(exam) { s.active = { exam, ts: Date.now() }; save(); },
    addExam(e) { s.exams[e.id] = e; },
    exportText: () => JSON.stringify({ app: "fcc-study", saved: new Date().toISOString(), state: s }),
    importText(t) {
      const o = JSON.parse(t), st = o?.app === "fcc-study" ? o.state : null;
      if (!isObj(st) || !isObj(st.q)) throw new Error("not a progress file");
      const before = Object.keys(s.q).length;
      s = merge(s, { ...st, epoch: s.epoch });
      save();
      return [Object.keys(st.q).length, Object.keys(s.q).length - before];
    },
    erase() { s = blank(Date.now()); local = { device: local.device }; save(); },
  };
})();
