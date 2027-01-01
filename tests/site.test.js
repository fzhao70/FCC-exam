/* Browser test of the whole site. Needs Playwright. Usage: node tests/site.test.js [screenshot folder] */
const { chromium } = require("playwright"), path = require("path"), assert = require("assert"), fs = require("fs");
const URL = "file://" + path.resolve(__dirname, "..", "index.html"), shots = process.argv[2];
(async () => {
  const b = await chromium.launch(), tests = [], errors = [];
  const open = async (o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 860 }, ...o }); const p = await c.newPage();
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => shots ? r.continue() : r.abort()); p.on("pageerror", e => errors.push(e.message)); await p.goto(URL); await p.waitForSelector("h1"); return p; };
  const go = (p, h) => p.evaluate(h => { location.hash = h; }, h).then(() => p.waitForTimeout(60));
  const key = (p, id) => p.evaluate(id => { for (const e in FCC) for (const t of FCC[e].topics) for (const q of t.q) if (q.id === id) return q.a; }, id);
  const select = async (p, els) => { await p.evaluate(els => { Store.set("els", els); Store.set("el", els[0]); }, els); await p.reload(); await p.waitForSelector("h1"); };
  const quizId = p => p.evaluate(() => { const z = Store.local().quiz; return z.ids[z.i]; });
  const test = (n, f) => tests.push([n, f]);

  test("practice records right and wrong answers and survives a reload", async () => {
    const p = await open(); await go(p, "practice"); await p.selectOption("#pn", "10"); await p.click("#pform .hot");
    for (let i = 0; i < 10; i++) { const id = await quizId(p), a = await key(p, id), want = i < 7 ? a : (a + 1) % 4;
      await p.click(`.answers [data-k="${want}"]`); const t = await p.textContent(".why h2"); assert.equal(t, i < 7 ? "Correct" : "Not correct");
      assert.equal(await p.locator(".answers .ok").getAttribute("data-k"), String(a)); if (i === 4) { await p.reload(); await p.waitForSelector("#next"); } await p.click("#next"); }
    assert.equal(await p.textContent("h1"), "7 of 10 correct"); assert.equal(await p.locator(".pool > li").count(), 3);
    await p.reload(); await go(p, "progress"); const s = await p.evaluate(() => Object.values(Store.s.q).map(r => [r[0], r[1]])); assert.equal(s.length, 10); assert.equal(s.filter(r => r[1]).length, 7);
    await go(p, "practice"); await p.click('input[value="miss"]'); assert.equal(await p.textContent("#pform .hot"), "Start 3 questions");
  });
  for (const [e, n, need] of [["1", 24, 18], ["3", 100, 75], ["6", 100, 75], ["7", 100, 75], ["7R", 50, 38], ["8", 50, 38], ["9", 50, 38]]) test(`mock exam element ${e}: right questions, scored at the pass mark`, async () => {
    const p = await open(); await select(p, ["1", e]); await go(p, "exam"); await p.click(`.tabs [data-v="${e}"]`); await p.click("#eform .hot"); await p.waitForSelector(".grid-nav");
    const items = await p.evaluate(() => Store.s.active.exam.items); assert.equal(items.length, n); assert.equal(new Set(items.map(i => e === "6" ? i[0] : i[0].replace(/[A-Z]\d$/, ""))).size, n); assert(items.every(i => i[0].startsWith(e === "6" ? "6A" : e + "-")));
    for (let i = 0; i < n; i++) { const a = await key(p, items[i][0]); await p.click(`.answers [data-k="${i < need ? a : (a + 1) % 4}"]`); if (i === 3) { await p.reload(); await p.waitForSelector(".grid-nav"); } if (i < n - 1) await p.click('[data-act="move"][data-v="1"]'); }
    await p.click('[data-act="submit"]'); await p.click('dialog [value="yes"]'); await p.waitForSelector(".rows");
    assert.equal(await p.textContent("h1"), `Passed: ${need} of ${n}`); assert.equal(await p.locator(".pool > li").count(), n - need);
    await go(p, "exam"); assert.equal(await p.locator("tbody tr").count(), 1);
  });
  test("one below the pass mark fails, unanswered counts as wrong", async () => {
    const p = await open(); await go(p, "exam"); await p.click('.tabs [data-v="1"]'); await p.click("#eform .hot"); await p.waitForSelector(".grid-nav"); const items = await p.evaluate(() => Store.s.active.exam.items);
    for (let i = 0; i < 17; i++) { await p.click(`.answers [data-k="${await key(p, items[i][0])}"]`); await p.keyboard.press("ArrowRight"); }
    await p.click('[data-act="submit"]'); assert.match(await p.textContent("dialog"), /7 questions not answered/); await p.click('dialog [value="yes"]'); await p.waitForSelector(".rows"); assert.equal(await p.textContent("h1"), "Not passed: 17 of 24");
    assert.equal(await p.evaluate(() => Object.keys(Store.s.q).length), 17);
  });
  test("time limit ends the exam", async () => {
    const p = await open(); await go(p, "exam"); await p.selectOption("#limit", "30"); await p.click("#eform .hot"); await p.waitForSelector(".grid-nav");
    await p.evaluate(() => { Store.s.active.exam.used = 1799; }); await p.waitForSelector(".rows", { timeout: 5000 }); assert.match(await p.textContent("h1"), /Not passed: 0 of 100/);
  });
  test("options keep their text when shuffled; fixed ones keep their order", async () => {
    const p = await open(), r = await p.evaluate(() => { let moved = 0, bad = 0; for (let i = 0; i < 40; i++) { location.hash = ""; } return { moved, bad }; }); assert.equal(r.bad, 0);
    await go(p, "practice"); await p.selectOption("#pn", "all"); await p.click('input[value="all"]'); await p.click("#pform .hot");
    const z = await p.evaluate(() => { const z = Store.local().quiz, fx = {}; for (const e in FCC) for (const t of FCC[e].topics) for (const q of t.q) fx[q.id] = q.fix; return z.ids.map((id, i) => [!!fx[id], z.o[i].join("")]); });
    assert.equal(z.length, 600); assert(z.filter(x => x[0]).every(x => x[1] === "0123")); assert(new Set(z.map(x => x[1])).size > 20); assert(z.every(x => [...x[1]].sort().join("") === "0123"));
  });
  test("export, erase, import restores progress; a bad file changes nothing", async () => {
    const p = await open(); await p.evaluate(() => { Store.record("3-1A1", true); Store.record("1-1A1", false); Store.star("3-1A1"); Store.save(); }); await go(p, "progress");
    await p.click('[data-act="export"]'); const t = await p.inputValue("#xt"); await p.click("dialog .btns:last-child .btn"); await p.click('[data-act="erase"]'); await p.click('dialog [value="yes"]'); assert.equal(await p.evaluate(() => Object.keys(Store.s.q).length), 0);
    await p.click('[data-act="import"]'); await p.fill("#im", '{"x":1}'); await p.click("#imb"); assert.match(await p.textContent("#imm"), /Nothing was changed/); await p.fill("#im", t); await p.click("#imb"); assert.match(await p.textContent("#imm"), /Merged 2 questions, 2 of them new/);
    await p.reload(); assert.deepEqual(await p.evaluate(() => [Object.keys(Store.s.q).length, Store.s.star["3-1A1"][0]]), [2, 1]);
  });
  test("merge is commutative and idempotent, erase wins over old copies", async () => {
    const p = await open(); const r = await p.evaluate(() => { const c = x => JSON.stringify(x, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
      const A = Store.blank(), B = Store.blank(); A.q = { a: [2, 1, 0, 50, 0], b: [1, 1, 1, 10, 1] }; B.q = { a: [3, 3, 3, 40, 1], c: [1, 0, 0, 5, 0] }; A.days = { "2026-12-30": { x: [3, 2] } }; B.days = { "2026-12-30": { y: [4, 1], x: [1, 1] } };
      const m = Store.merge(A, B), n = Store.merge(B, A), E = Store.blank(9); return [c(m) === c(n), c(Store.merge(m, B)) === c(m), m.q.a, m.days["2026-12-30"], Object.keys(Store.merge(E, A).q).length, Object.keys(Store.merge(A, E).q).length]; });
    assert.deepEqual(r, [true, true, [3, 3, 0, 50, 0], { x: [3, 2], y: [4, 1] }, 0, 0]);
  });
  test("syncs two devices through the artifact database", async () => {
    const c = await b.newContext(); const rows = {}, subs = [];
    await c.exposeFunction("dbSet", (k, v) => { rows[k] = JSON.parse(v); subs.forEach(p => p.evaluate(() => window.__fire()).catch(() => {})); }); await c.exposeFunction("dbAll", () => JSON.stringify(rows));
    await c.addInitScript(() => { const ns = { user: { id: async () => "u1" }, db: { collection: path => ({ doc: n => ({ set: v => dbSet(path + "/" + n, JSON.stringify(v)) }), onSnapshot: f => { window.__fire = async () => { const r = JSON.parse(await dbAll()); f({ metadata: { fromCache: false }, docs: Object.entries(r).map(([k, v]) => ({ id: k.split("/").pop(), data: () => v })) }); }; window.__fire(); } }) } }; window.claude = { use: async n => ns[n] || null };
      if (sessionStorage.dev !== "1") { localStorage.clear(); sessionStorage.dev = "1"; } });
    const p1 = await c.newPage(); subs.push(p1); await p1.goto(URL); await p1.evaluate(() => { Store.record("3-5A1", true); Store.save(); }); await p1.waitForTimeout(2200); assert(rows["data/users/u1/q3"].q["3-5A1"]);
    const p2 = await c.newPage(); subs.push(p2); await p2.goto(URL); await p2.waitForTimeout(700); assert.equal(await p2.evaluate(() => Object.keys(Store.s.q).join()), "3-5A1");
    await p2.evaluate(() => { Store.record("8-1A1", false); Store.save(); }); await p2.waitForTimeout(2200); assert.equal(await p1.evaluate(() => Object.keys(Store.s.q).sort().join()), "3-5A1,8-1A1"); assert.match(await p1.textContent("#sync"), /syncs/);
  });
  test("every topic and figure renders, search and reference work, no sideways scroll on a phone", async () => {
    const p = await open({ viewport: { width: 360, height: 740 } }), wide = [], all = ["1", "3", "6", "7", "7R", "8", "9"]; await select(p, all); const topics = await p.evaluate(a => a.flatMap(e => FCC[e].topics.map(t => t.id)), all);
    await p.evaluate(() => { Store.local().showAnswers = 1; });
    const bad = await p.evaluate(async ts => { const o = []; for (const h of ["home", "practice", "exam", "progress", "search", ...["1", "3", "6", "7", "7R", "8", "9"].flatMap(e => ["study-" + e, "reference-" + e]), ...ts.map(t => "topic-" + t)]) { location.hash = h; await new Promise(r => setTimeout(r, 6)); const m = document.querySelector("#main"); if (!m.querySelector("h1") || /NaN|\[object|>undefined/.test(m.innerHTML)) o.push(h + " text"); if (document.documentElement.scrollWidth > 361) o.push(h + " wide"); if (h.startsWith("topic") && m.querySelectorAll(".pool>li .why p").length < m.querySelectorAll(".pool>li").length) o.push(h + " answers"); } return o; }, topics);
    assert.deepEqual(bad, []); await go(p, "search"); await p.fill("#sq", "3-12B6"); assert.match(await p.textContent("#hits"), /1 question found/); await p.click("#hits a"); await p.waitForSelector(".hl .fig svg"); await go(p, "reference-3"); await p.fill("#rf", "zzzz"); assert(await p.isVisible("#rnone"));
    await go(p, "nothing-here"); assert.equal(await p.textContent("h1"), "Page not found");
  });
  test("elements can be selected, by tick box and by license", async () => {
    const p = await open(); assert.deepEqual(await p.evaluate(() => Object.keys(FCC)), ["1", "3"]); await p.click('[data-act="choose"]'); assert.equal(await p.locator('[name="ce"]').count(), 7);
    for (const e of ["1", "3"]) await p.uncheck(`[name="ce"][value="${e}"]`); assert(await p.isDisabled('dialog [value="save"]')); for (const e of ["7", "9"]) await p.check(`[name="ce"][value="${e}"]`); await p.click('dialog [value="save"]');
    await p.waitForSelector('.tabs [data-v="7"][aria-pressed="true"]'); assert.deepEqual(await p.locator(".tabs [data-v]").evaluateAll(b => b.map(x => x.dataset.v)), ["7", "9"]);
    await p.reload(); await p.waitForSelector("h1"); assert.equal(await p.locator(".tabs [data-v]").count(), 2); await go(p, "practice"); await p.check('[name="els"][value="9"]'); await p.selectOption("#pn", "all"); await p.click('input[value="all"]'); await p.click("#pform .hot");
    assert.deepEqual(await p.evaluate(() => { const c = {}; Store.local().quiz.ids.forEach(i => { const k = i.split("-")[0]; c[k] = (c[k] || 0) + 1; }); return c; }), { 7: 600, 9: 300 });
    await go(p, "home"); await p.click('[data-act="license"][data-v="4"]'); await p.waitForSelector('.tabs [data-v="7R"]'); assert.deepEqual(await p.evaluate(() => Store.s.set.els), ["1", "7R"]);
    await go(p, "question-8-10A1"); await p.waitForSelector(".hl .fig svg"); assert.deepEqual(await p.evaluate(() => Store.s.set.els), ["1", "7R"]);
  });
  test("exam date gives a daily target", async () => {
    const p = await open(); const d = await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 32); return Store.today(d); }); await p.fill("#examDate", d); await p.dispatchEvent("#examDate", "change"); assert.match(await p.textContent("main"), /32 days to go\. About 40 correct answers a day/);
  });
  if (shots) test("screenshots", async () => {
    fs.mkdirSync(shots, { recursive: true });
    for (const [n, o] of [["light", {}], ["dark", { colorScheme: "dark" }], ["phone", { viewport: { width: 390, height: 844 } }]]) { const p = await open(o);
      await p.evaluate(() => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (const e of ["1", "3"]) FCC[e].topics.forEach((t, i) => t.q.forEach(q => { const k = e === "1" ? 3 : i < 60 ? 2 : 0; for (let j = 0; j < k; j++) Store.record(q.id, r() < 0.78, Date.now() - 864e5 * 3); }));
        for (let i = 0; i < 6; i++) { const items = FCC[3].topics.map(t => [t.q[i].id, r() < 0.6 + i * 0.05 ? t.q[i].a : (t.q[i].a + 1) % 4]); Store.addExam({ id: "s" + i, el: "3", end: Date.now() - 864e5 * (12 - 2 * i), used: 4000, n: 100, pass: 75, score: items.filter(([id, a], j) => a === FCC[3].topics[j].q[i].a).length, items }); } Store.save(); });
      for (const h of ["home", "study-3", "topic-3-20", "practice", "exam", "result-s5", "progress", "reference-3"]) { await go(p, h); if (h === "home") await p.evaluate(() => { location.hash = "progress"; location.hash = "home"; }); await p.waitForTimeout(250); await p.screenshot({ path: `${shots}/${n}-${h}.png` }); }
      await go(p, "practice"); await p.click("#pform .hot"); await p.click(".answers button"); await p.waitForTimeout(150); await p.screenshot({ path: `${shots}/${n}-quiz.png` }); await go(p, "home"); await p.click('[data-act="choose"]'); await p.waitForTimeout(100); await p.screenshot({ path: `${shots}/${n}-choose.png` }); await p.click('dialog [value=""]'); await select(p, ["1", "3", "6", "7", "7R", "8", "9"]); await p.evaluate(() => Store.set("el", "6")); await p.reload(); await p.waitForTimeout(300); await p.screenshot({ path: `${shots}/${n}-all.png` }); }
  });
  let fail = 0; await Promise.all(tests.map(async ([n, f]) => { try { await f(); console.log("ok   " + n); } catch (e) { fail++; console.log("FAIL " + n + "\n     " + String(e.message).slice(0, 700)); } }));
  if (errors.length) { fail++; console.log("page errors:", [...new Set(errors)]); }
  await b.close(); console.log(fail ? `${fail} failed` : "all passed"); process.exit(fail ? 1 : 0);
})();
