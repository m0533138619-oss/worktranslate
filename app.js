/* WorkTranslate — מנהל ועובד באותה אפליקציה. המנהל כותב בעברית, כל עובד קורא בשפה שלו. */
"use strict";
const CFG = window.WT_CONFIG || {};
const sb = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
             set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem(k); } catch {} } };
const ok = ({ data, error }) => { if (error) throw error; return data; };
const APP = location.origin + location.pathname.replace(/[^/]*$/, "");
const app = () => $("#app");
const toast = (m, bad) => { const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); };
const fmtT = d => new Date(d).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
const fmtD = d => new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
const today = () => new Date().toISOString().slice(0, 10);
const flagOf = c => ({ th: "🇹🇭", en: "🇬🇧", ru: "🇷🇺", ar: "🇸🇦", zh: "🇨🇳", hi: "🇮🇳", uk: "🇺🇦", ro: "🇷🇴", am: "🇪🇹", ti: "🇪🇷", fr: "🇫🇷", es: "🇪🇸", tl: "🇵🇭", ne: "🇳🇵", si: "🇱🇰", vi: "🇻🇳", my: "🇲🇲", tr: "🇹🇷", he: "🇮🇱", ka: "🇬🇪", mn: "🇲🇳", uz: "🇺🇿", pl: "🇵🇱", bg: "🇧🇬", id: "🇮🇩", ur: "🇵🇰", bn: "🇧🇩", fa: "🇮🇷", sw: "🇰🇪", km: "🇰🇭", lo: "🇱🇦", pt: "🇧🇷", de: "🇩🇪", it: "🇮🇹", md: "🇲🇩" }[c] || "🌐");
const langOpts = sel => LANGS.map(([c, n]) => `<option value="${c}" ${c === sel ? "selected" : ""}>${flagOf(c)} ${esc(n)}</option>`).join("");

/* ---------- תרגום (דרך המנהל המחובר) ---------- */
async function ai(action, body) {
  const call = sb.functions.invoke("ai", { body: { action, ...body } });
  const to = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 45000));
  const { data, error } = await Promise.race([call, to]);
  if (error) throw error; if (data?.error) throw new Error(data.error); return data;
}
async function trTo(text, langs, silent) {
  const targets = [...new Set(langs.filter(l => l && l !== "he"))];
  if (!targets.length || !text.trim()) return {};
  try { const r = await ai("translate", { text, targets, src_hint: "he" }); const o = {}; targets.forEach(l => { const v = r?.translations?.[l]; if (v) o[l] = v; }); return o; }
  catch (e) { if (!silent) toast("התרגום לא הצליח כרגע — ההודעה נשמרה בעברית ותתורגם שוב בהמשך", true); return {}; }
}

/* ======================================================================
   טקסטים לעובד — באנגלית; המנהל מתרגם פעם אחת לכל שפה ושומר לכולם
   ====================================================================== */
const W = {
  welcome: "Welcome", joinTitle: "Join your workplace", code: "Invitation code (6 digits)", yourName: "Your name", yourLang: "Your language",
  join: "Join", badCode: "Code not found. Ask your manager for a new code.", home: "Home", msgs: "Messages", tasks: "Tasks", docs: "Documents",
  clockIn: "Start work", clockOut: "End work", atWork: "At work since", notAtWork: "You are not clocked in", locating: "Getting location…",
  noLoc: "Location not available — saved without location", saved: "Saved", sos: "SOS", sosAsk: "Send an emergency alert to your manager?",
  sosSent: "Emergency alert sent! Your manager was notified.", yes: "Yes, send", cancel: "Cancel", write: "Write a message…", send: "Send",
  noMsgs: "No messages yet. Write to your manager in your own language.", fromMgr: "Manager", announce: "Announcement",
  noTasks: "No tasks for today 👍", done: "Done", markDone: "Mark as done", doneOk: "Great job! The manager can see it.",
  noDocs: "No documents yet", sign: "I read and understood", signed: "Signed", signName: "Type your full name to sign",
  procedure: "Procedure", document: "Document", needSign: "Waiting for your signature", lang: "Language", myHours: "My last days",
  translatedFrom: "Translated from Hebrew", original: "Show original", hello: "Hello", logout: "Leave this workplace", leaveAsk: "Leave this workplace on this phone?",
  install: "Add to home screen", offline: "No internet connection", due: "For",
};
const WV = Object.keys(W).length + ":" + JSON.stringify(W).length;
let WT = W, wLang = "en";
const t = k => WT[k] ?? W[k] ?? k;
async function loadWorkerUi(lang) {
  wLang = lang; document.documentElement.lang = lang; document.documentElement.dir = RTL.includes(lang) ? "rtl" : "ltr";
  if (lang === "en") { WT = W; return; }
  const c = ls.get("wtui_" + lang);
  if (c?.v === WV) { WT = { ...W, ...c.s }; return; }
  try { const r = ok(await sb.from("wt_ui").select("v,strings").eq("lang", lang).maybeSingle()); if (r) { WT = { ...W, ...r.strings }; if (r.v === WV) ls.set("wtui_" + lang, { v: r.v, s: r.strings }); } } catch {}
}
// המנהל מוודא שהממשק קיים בשפת העובד
async function ensureUi(lang) {
  if (!lang || lang === "en") return;
  try { const r = ok(await sb.from("wt_ui").select("v").eq("lang", lang).maybeSingle()); if (r?.v === WV) return;
    const out = await ai("ui", { lang, strings: W }); const s = {}; Object.keys(W).forEach(k => { if (typeof out?.[k] === "string") s[k] = out[k]; });
    if (Object.keys(s).length > Object.keys(W).length * .6) ok(await sb.from("wt_ui").upsert({ lang, v: WV, strings: s, updated_at: new Date().toISOString() })); } catch (e) { console.warn("ui", e); }
}

/* ======================================================================
   מסך פתיחה
   ====================================================================== */
async function boot() {
  const q = new URLSearchParams(location.search);
  const join = q.get("join"); const tok = ls.get("wt_tok");
  if (join && !tok) return workerJoin(join);
  if (tok && !q.has("mgr")) return workerApp(tok);
  const { data } = await sb.auth.getSession();
  if (data.session) return mgrStart();
  if (q.has("mgr")) return mgrLogin();
  chooser();
}
function chooser() {
  document.documentElement.dir = "rtl";
  app().innerHTML = `<div class="hero"><img src="icon-192.png" class="logo" alt=""><h1>WorkTranslate</h1><p class="sub">המנהל כותב בעברית — כל עובד קורא בשפה שלו</p>
    <button class="big pri" id="imMgr">👔 אני מנהל / בעל עסק</button>
    <button class="big" id="imW">👷 I am a worker / אני עובד</button>
    <a class="lnk" href="landing.html">מה זה WorkTranslate?</a></div>`;
  $("#imMgr").onclick = mgrLogin; $("#imW").onclick = () => workerJoin("");
}

/* ======================================================================
   מנהל
   ====================================================================== */
const M = { co: null, me: null, workers: [], view: "home", chatW: null, sub: null };
function mgrLogin() {
  document.documentElement.dir = "rtl";
  app().innerHTML = `<div class="card login"><img src="icon-192.png" class="logo sm" alt=""><h2>כניסת מנהלים</h2>
    <p class="muted">נכנסים עם קוד שנשלח למייל — בלי סיסמה.</p>
    <label>כתובת מייל<input id="em" type="email" dir="ltr" placeholder="name@gmail.com" value="${esc(ls.get("wt_em", ""))}"></label>
    <button class="pri" id="sendc">שלח לי קוד</button>
    <div id="codeBox" hidden><label>הקוד שקיבלת במייל<input id="cd" inputmode="numeric" dir="ltr" maxlength="10"></label><button class="pri" id="ver">כניסה</button></div>
    <button class="ghost" id="back">חזרה</button></div>`;
  $("#back").onclick = chooser;
  $("#sendc").onclick = async () => { const em = $("#em").value.trim(); if (!/\S+@\S+\.\S+/.test(em)) return toast("כתובת מייל לא תקינה", true);
    ls.set("wt_em", em); $("#sendc").disabled = true;
    try { ok(await sb.auth.signInWithOtp({ email: em, options: { shouldCreateUser: true, emailRedirectTo: APP + "?mgr" } })); $("#codeBox").hidden = false; toast("הקוד נשלח למייל"); $("#cd").focus(); }
    catch (e) { toast("שליחה נכשלה: " + e.message, true); } $("#sendc").disabled = false; };
  $("#ver").onclick = async () => { try { ok(await sb.auth.verifyOtp({ email: $("#em").value.trim(), token: $("#cd").value.trim(), type: "email" })); mgrStart(); } catch (e) { toast("הקוד לא נכון או שפג תוקפו", true); } };
}
async function mgrStart() {
  document.documentElement.dir = "rtl"; document.documentElement.lang = "he";
  const { data: { user } } = await sb.auth.getUser(); if (!user) return mgrLogin(); M.me = user;
  const mine = ok(await sb.from("wt_managers").select("company_id,name,role,wt_companies(id,name,mgr_code,plan)").eq("user_id", user.id));
  if (!mine.length) return mgrSetup();
  const pick = ls.get("wt_co"); const row = mine.find(r => r.company_id === pick) || mine[0];
  M.co = row.wt_companies; M.role = row.role; M.myName = row.name; M.all = mine;
  await loadWorkers(); subscribeMgr(); mgrRender(); backfill();
}
// השלמת תרגומים חסרים (עובד חדש או עובד שהחליף שפה) — רץ ברקע אצל המנהל
async function backfill() {
  const langs = actLangs().filter(l => l !== "he"); if (!langs.length) return;
  const since = new Date(Date.now() - 864e5 * 14).toISOString();
  try {
    const [ps, ts, ds] = await Promise.all([
      sb.from("wt_posts").select("id,text,translations,worker_id").eq("company_id", M.co.id).eq("from_worker", false).gte("created_at", since).then(ok),
      sb.from("wt_tasks").select("id,title,translations,worker_id").eq("company_id", M.co.id).gte("due", today()).then(ok),
      sb.from("wt_docs").select("id,title,body,translations,worker_id").eq("company_id", M.co.id).then(ok)]);
    const want = r => r.worker_id ? [wById(r.worker_id)?.lang].filter(l => l && l !== "he") : langs;
    for (const p of ps) { const miss = want(p).filter(l => !p.translations?.[l]); if (!miss.length) continue; const tr = await trTo(p.text, miss, 1); if (Object.keys(tr).length) await sb.from("wt_posts").update({ translations: { ...p.translations, ...tr } }).eq("id", p.id); }
    for (const x of ts) { const miss = want(x).filter(l => !x.translations?.[l]); if (!miss.length) continue; const tr = await trTo(x.title, miss, 1); if (Object.keys(tr).length) await sb.from("wt_tasks").update({ translations: { ...x.translations, ...tr } }).eq("id", x.id); }
    for (const d of ds) { const miss = want(d).filter(l => !d.translations?.[l]); if (!miss.length) continue; const a = await trTo(d.title, miss, 1), b = d.body ? await trTo(d.body, miss, 1) : {}; const tr = { ...d.translations }; miss.forEach(l => { if (a[l]) tr[l] = { title: a[l], body: b[l] || "" }; }); await sb.from("wt_docs").update({ translations: tr }).eq("id", d.id); }
    for (const l of langs) await ensureUi(l);
  } catch (e) { console.warn("backfill", e); }
}
function mgrSetup() {
  app().innerHTML = `<div class="card login"><h2>ברוך הבא! 👋</h2>
    <div class="seg"><button class="on" data-t="new">עסק חדש</button><button data-t="join">הצטרפות כמנהל נוסף</button></div>
    <div id="sNew"><label>שם העסק<input id="cn" placeholder="לדוגמה: פרדסי השרון"></label><label>השם שלך<input id="mn" placeholder="לדוגמה: יוסי"></label><button class="pri" id="mk">יצירת העסק</button></div>
    <div id="sJoin" hidden><label>קוד מנהלים (קיבלת מבעל העסק)<input id="mc" dir="ltr"></label><label>השם שלך<input id="mn2"></label><button class="pri" id="jn">הצטרפות</button></div>
    <button class="ghost" id="out">יציאה</button></div>`;
  $$(".seg button").forEach(b => b.onclick = () => { $$(".seg button").forEach(x => x.classList.toggle("on", x === b)); $("#sNew").hidden = b.dataset.t !== "new"; $("#sJoin").hidden = b.dataset.t !== "join"; });
  $("#mk").onclick = async () => { const cn = $("#cn").value.trim(), mn = $("#mn").value.trim(); if (!cn || !mn) return toast("מלא שם עסק ושם", true);
    try { const id = ok(await sb.rpc("wt_create_company", { cname: cn, mname: mn })); ls.set("wt_co", id); mgrStart(); } catch (e) { toast(e.message, true); } };
  $("#jn").onclick = async () => { try { const id = ok(await sb.rpc("wt_join_manager", { code: $("#mc").value, mname: $("#mn2").value.trim() || "מנהל" })); ls.set("wt_co", id); mgrStart(); } catch (e) { toast("קוד לא נמצא", true); } };
  $("#out").onclick = async () => { await sb.auth.signOut(); chooser(); };
}
async function loadWorkers() { M.workers = ok(await sb.from("wt_workers").select("*").eq("company_id", M.co.id).order("created_at")); }
const wById = id => M.workers.find(w => w.id === id);
const actLangs = () => [...new Set(M.workers.filter(w => w.active && w.lang).map(w => w.lang))];

function subscribeMgr() {
  if (M.sub) sb.removeChannel(M.sub);
  const f = `company_id=eq.${M.co.id}`;
  M.sub = sb.channel("wt-" + M.co.id)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "wt_posts", filter: f }, p => { const r = p.new;
      if (r.from_worker) { if (r.kind === "sos") sosAlert(r); else { beep(); if (!(M.view === "chat" && M.chatW === r.worker_id)) toast(`💬 ${r.author_name}: הודעה חדשה`); } }
      refreshView(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "wt_attendance", filter: f }, () => refreshView())
    .on("postgres_changes", { event: "*", schema: "public", table: "wt_tasks", filter: f }, () => refreshView())
    .subscribe();
  setInterval(() => { if (document.visibilityState === "visible") refreshView(true); }, 60000);
}
let refT; function refreshView(soft) { clearTimeout(refT); refT = setTimeout(() => { if (M.view === "chat") openChat(M.chatW, true); else if (!soft || ["home", "att", "msgs"].includes(M.view)) mgrRender(true); }, 400); }
function beep(sos) { try { const c = new (window.AudioContext || window.webkitAudioContext)(); const o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination);
  o.frequency.value = sos ? 880 : 660; g.gain.value = .15; o.start(); if (sos) { [0, .3, .6, .9].forEach(x => { g.gain.setValueAtTime(.2, c.currentTime + x); g.gain.setValueAtTime(0, c.currentTime + x + .2); }); o.stop(c.currentTime + 1.2); } else o.stop(c.currentTime + .15); } catch {} }
async function sosAlert(r) {
  beep(1); const w = wById(r.worker_id); const loc = r.meta?.lat ? `https://maps.google.com/?q=${r.meta.lat},${r.meta.lng}` : "";
  const d = document.createElement("div"); d.className = "sosbar";
  d.innerHTML = `<b>🆘 קריאת חירום מ${esc(r.author_name)}</b> · ${fmtT(r.created_at)} ${loc ? `<a href="${loc}" target="_blank">📍 מיקום</a>` : ""} ${w?.phone ? `<a href="tel:${esc(w.phone)}">📞 התקשר</a>` : ""}<button>סגור</button>`;
  d.querySelector("button").onclick = () => d.remove(); document.body.prepend(d);
  try { if (Notification.permission === "granted") new Notification("🆘 קריאת חירום", { body: r.author_name, icon: "icon-192.png" }); } catch {}
}

const TABS = [["home", "🏠", "ראשי"], ["workers", "👷", "עובדים"], ["msgs", "💬", "הודעות"], ["tasks", "✅", "משימות"], ["docs", "📄", "נהלים"], ["att", "🕒", "נוכחות"], ["set", "⚙️", "הגדרות"]];
async function mgrRender(keep) {
  const y = keep ? (app().querySelector(".main")?.scrollTop || 0) : 0;
  app().innerHTML = `<header class="top"><img src="icon-192.png" alt=""><div><b>${esc(M.co.name)}</b><small>${esc(M.myName || "")}</small></div><button class="ic" id="help" title="הוראות">❓</button></header>
    <main class="main" id="mv"><div class="spin"></div></main>
    <nav class="tabs">${TABS.map(([k, i, n]) => `<button data-v="${k}" class="${M.view === k || (M.view === "chat" && k === "msgs") ? "on" : ""}"><span>${i}</span>${n}</button>`).join("")}</nav>`;
  $$(".tabs button").forEach(b => b.onclick = () => { M.view = b.dataset.v; mgrRender(); });
  $("#help").onclick = showHelp;
  const v = $("#mv");
  try { await (VIEWS[M.view] || VIEWS.home)(v); } catch (e) { v.innerHTML = `<p class="err">שגיאה: ${esc(e.message)}</p>`; }
  v.scrollTop = y;
}
const VIEWS = {};
VIEWS.home = async v => {
  const since = new Date(Date.now() - 864e5 * 1.5).toISOString();
  const [att, posts, tasks, docs, signs] = await Promise.all([
    sb.from("wt_attendance").select("worker_id,kind,at").eq("company_id", M.co.id).gte("at", since).order("at").then(ok),
    sb.from("wt_posts").select("id,worker_id,kind,from_worker,created_at,meta").eq("company_id", M.co.id).eq("from_worker", true).gte("created_at", since).order("created_at", { ascending: false }).then(ok),
    sb.from("wt_tasks").select("id,status,due").eq("company_id", M.co.id).eq("due", today()).then(ok),
    sb.from("wt_docs").select("id,need_sign,worker_id").eq("company_id", M.co.id).then(ok),
    sb.from("wt_signs").select("doc_id,worker_id").then(ok)]);
  const last = {}; att.forEach(a => last[a.worker_id] = a);
  const act = M.workers.filter(w => w.active); const inNow = act.filter(w => last[w.id]?.kind === "in");
  const seen = ls.get("wt_seen_" + M.co.id, {}); const unread = {}; posts.forEach(p => { if (p.kind !== "sos" && new Date(p.created_at) > new Date(seen[p.worker_id] || 0)) unread[p.worker_id] = (unread[p.worker_id] || 0) + 1; });
  const sos = posts.filter(p => p.kind === "sos" && Date.now() - new Date(p.created_at) < 864e5);
  const tDone = tasks.filter(x => x.status === "done").length;
  const needSign = docs.filter(d => d.need_sign).reduce((n, d) => n + act.filter(w => !d.worker_id || d.worker_id === w.id).filter(w => w.joined_at && !signs.some(s => s.doc_id === d.id && s.worker_id === w.id)).length, 0);
  v.innerHTML = `${sos.length ? `<div class="alert">🆘 ${sos.length} קריאות חירום ב־24 השעות האחרונות: ${sos.map(s => esc(wById(s.worker_id)?.name || "")).join(", ")}</div>` : ""}
    <div class="stats"><div><b>${inNow.length}/${act.length}</b><span>בעבודה עכשיו</span></div><div><b>${Object.values(unread).reduce((a, b) => a + b, 0)}</b><span>הודעות חדשות</span></div>
      <div><b>${tDone}/${tasks.length}</b><span>משימות היום</span></div><div><b>${needSign}</b><span>חתימות חסרות</span></div></div>
    <div class="qa"><button class="pri" data-go="bcast">📢 הודעה לכולם</button><button data-go="addw">➕ עובד חדש</button><button data-go="task">✅ משימה</button></div>
    <h3>העובדים</h3>${act.length ? `<div class="list">${act.map(w => { const l = last[w.id]; return `<div class="row" data-w="${w.id}"><span class="av">${flagOf(w.lang)}</span><div class="grow"><b>${esc(w.name)}</b><small>${w.joined_at ? (l ? (l.kind === "in" ? `🟢 בעבודה מ־${fmtT(l.at)}` : `⚪ סיים ב־${fmtT(l.at)}`) : "⚪ לא החתים היום") : "⏳ עוד לא הצטרף — קוד " + w.invite_code}</small></div>${unread[w.id] ? `<span class="badge">${unread[w.id]}</span>` : ""}<span class="chev">‹</span></div>`; }).join("")}</div>`
      : `<div class="empty">עוד אין עובדים. לחץ "עובד חדש" כדי להוסיף את הראשון ולקבל קוד הזמנה.</div>`}`;
  $$("[data-w]", v).forEach(r => r.onclick = () => openChat(r.dataset.w));
  $$("[data-go]", v).forEach(b => b.onclick = () => ({ bcast: bcastSheet, addw: addWorkerSheet, task: () => taskSheet() })[b.dataset.go]());
};

/* ---------- עובדים ---------- */
VIEWS.workers = async v => {
  v.innerHTML = `<div class="bar"><h2>עובדים</h2><button class="pri sm" id="add">➕ עובד חדש</button></div>
    <div class="list">${M.workers.map(w => `<div class="row ${w.active ? "" : "off"}" data-w="${w.id}"><span class="av">${flagOf(w.lang)}</span><div class="grow"><b>${esc(w.name)}</b><small>${esc(langName(w.lang || "en"))}${w.job ? " · " + esc(w.job) : ""} · ${w.joined_at ? "הצטרף ✓" : "קוד הזמנה: " + w.invite_code}${w.active ? "" : " · לא פעיל"}</small></div><span class="chev">‹</span></div>`).join("") || `<div class="empty">עוד אין עובדים</div>`}</div>`;
  $("#add").onclick = addWorkerSheet; $$("[data-w]", v).forEach(r => r.onclick = () => workerSheet(wById(r.dataset.w)));
};
function sheet(html, onReady) {
  const o = document.createElement("div"); o.className = "ov"; o.innerHTML = `<div class="sheet">${html}</div>`;
  o.onclick = e => { if (e.target === o) o.remove(); }; document.body.appendChild(o); onReady?.(o, () => o.remove()); return o;
}
function addWorkerSheet() {
  sheet(`<h3>עובד חדש</h3><label>שם העובד<input id="wn" placeholder="לדוגמה: סומצ'אי"></label>
    <label>השפה שלו<select id="wl">${langOpts("th")}</select></label>
    <label>טלפון (רשות)<input id="wp" type="tel" dir="ltr"></label><label>תפקיד (רשות)<input id="wj" placeholder="לדוגמה: קוטף"></label>
    <button class="pri" id="sv">הוספה וקבלת קוד הזמנה</button>`, (o, close) => {
    $("#sv", o).onclick = async () => { const name = $("#wn", o).value.trim(); if (!name) return toast("חסר שם", true); $("#sv", o).disabled = true;
      try { const w = ok(await sb.from("wt_workers").insert({ company_id: M.co.id, name, lang: $("#wl", o).value, phone: $("#wp", o).value.trim() || null, job: $("#wj", o).value.trim() || null }).select().single());
        await loadWorkers(); close(); inviteSheet(w); ensureUi(w.lang); }
      catch (e) { toast(e.message, true); $("#sv", o).disabled = false; } };
  });
}
function inviteSheet(w) {
  const link = APP + "?join=" + w.invite_code;
  const msg = `${w.name}, join ${M.co.name} on WorkTranslate:\n${link}\nCode: ${w.invite_code}`;
  sheet(`<h3>ההזמנה של ${esc(w.name)} מוכנה</h3><p class="muted">שלח לעובד את הקישור. הוא יפתח אותו בטלפון, והאפליקציה תופיע אצלו בשפה שלו.</p>
    <div class="code">${w.invite_code}</div><div class="qr" id="qr"></div><input readonly dir="ltr" value="${esc(link)}" class="mono">
    <div class="qa"><a class="btn pri" target="_blank" href="https://wa.me/${(w.phone || "").replace(/\D/g, "").replace(/^0/, "972")}?text=${encodeURIComponent(msg)}">שליחה בוואטסאפ</a><button id="cp">העתקת קישור</button></div>`, o => {
    $("#cp", o).onclick = () => { navigator.clipboard?.writeText(link); toast("הקישור הועתק"); };
    try { const q = qrcode(0, "M"); q.addData(link); q.make(); $("#qr", o).innerHTML = q.createSvgTag(5, 8); } catch {}
  });
}
function workerSheet(w) {
  sheet(`<h3>${flagOf(w.lang)} ${esc(w.name)}</h3>
    <label>שם<input id="wn" value="${esc(w.name)}"></label><label>שפה<select id="wl">${langOpts(w.lang)}</select></label>
    <label>טלפון<input id="wp" dir="ltr" value="${esc(w.phone || "")}"></label><label>תפקיד<input id="wj" value="${esc(w.job || "")}"></label>
    <label class="chk"><input type="checkbox" id="wa" ${w.active ? "checked" : ""}> עובד פעיל</label>
    <div class="qa"><button class="pri" id="sv">שמירה</button><button id="ch">💬 צ'אט</button><button id="inv">🔗 הזמנה</button>${w.phone ? `<a class="btn" href="tel:${esc(w.phone)}">📞</a>` : ""}</div>`, (o, close) => {
    $("#ch", o).onclick = () => { close(); openChat(w.id); }; $("#inv", o).onclick = () => { close(); inviteSheet(w); };
    $("#sv", o).onclick = async () => { try { const lang = $("#wl", o).value; ok(await sb.from("wt_workers").update({ name: $("#wn", o).value.trim() || w.name, lang, phone: $("#wp", o).value.trim() || null, job: $("#wj", o).value.trim() || null, active: $("#wa", o).checked }).eq("id", w.id));
      await loadWorkers(); close(); toast("נשמר"); mgrRender(true); ensureUi(lang); } catch (e) { toast(e.message, true); } };
  });
}

/* ---------- הודעות ---------- */
VIEWS.msgs = async v => {
  const since = new Date(Date.now() - 864e5 * 30).toISOString();
  const [posts, ann] = await Promise.all([
    sb.from("wt_posts").select("worker_id,text,from_worker,created_at,translations,kind").eq("company_id", M.co.id).not("worker_id", "is", null).gte("created_at", since).order("created_at", { ascending: false }).limit(400).then(ok),
    sb.from("wt_posts").select("id,text,created_at").eq("company_id", M.co.id).eq("kind", "announce").order("created_at", { ascending: false }).limit(20).then(ok)]);
  const last = {}; posts.forEach(p => { if (!last[p.worker_id]) last[p.worker_id] = p; });
  const seen = ls.get("wt_seen_" + M.co.id, {});
  const ws = M.workers.filter(w => w.active).sort((a, b) => new Date(last[b.id]?.created_at || 0) - new Date(last[a.id]?.created_at || 0));
  const readsAll = ann.length ? ok(await sb.from("wt_reads").select("post_id,worker_id").in("post_id", ann.map(a => a.id))) : [];
  const joined = M.workers.filter(w => w.active && w.joined_at).length;
  v.innerHTML = `<div class="bar"><h2>הודעות</h2><button class="pri sm" id="bc">📢 הודעה לכולם</button></div>
    <div class="list">${ws.map(w => { const l = last[w.id]; const un = l && l.from_worker && new Date(l.created_at) > new Date(seen[w.id] || 0);
      return `<div class="row" data-w="${w.id}"><span class="av">${flagOf(w.lang)}</span><div class="grow"><b>${esc(w.name)}</b><small>${l ? (l.from_worker ? "" : "אתה: ") + esc((l.from_worker ? (l.translations?.he || l.text) : l.text).slice(0, 60)) : "<i>אין הודעות</i>"}</small></div>${l ? `<small class="tm">${fmtT(l.created_at)}</small>` : ""}${un ? `<span class="badge">●</span>` : ""}</div>`; }).join("") || `<div class="empty">עוד אין עובדים</div>`}</div>
    ${ann.length ? `<h3>הודעות לכולם</h3><div class="list">${ann.map(a => { const n = readsAll.filter(r => r.post_id === a.id).length;
      return `<div class="row" data-a="${a.id}"><span class="av">📢</span><div class="grow"><b>${esc(a.text.slice(0, 70))}</b><small>${fmtD(a.created_at)} ${fmtT(a.created_at)} · נקרא ע"י ${n}/${joined}</small></div><span class="chev">‹</span></div>`; }).join("")}</div>` : ""}`;
  $("#bc").onclick = bcastSheet; $$("[data-w]", v).forEach(r => r.onclick = () => openChat(r.dataset.w));
  $$("[data-a]", v).forEach(r => r.onclick = () => readsSheet(r.dataset.a, ann.find(a => a.id === r.dataset.a), readsAll));
};
function readsSheet(id, a, reads) {
  const act = M.workers.filter(w => w.active && w.joined_at);
  sheet(`<h3>📢 ${esc(a.text.slice(0, 80))}</h3><div class="list">${act.map(w => { const r = reads.find(x => x.post_id === id && x.worker_id === w.id);
    return `<div class="row"><span class="av">${flagOf(w.lang)}</span><div class="grow"><b>${esc(w.name)}</b></div>${r ? `<span class="ok">✓✓ נקרא</span>` : `<span class="muted">לא נקרא</span>`}</div>`; }).join("")}</div>`);
}
function bcastSheet() {
  const langs = actLangs();
  sheet(`<h3>📢 הודעה לכל העובדים</h3><p class="muted">כתוב בעברית. כל עובד יקבל אותה בשפה שלו: ${langs.map(l => flagOf(l) + " " + esc(langName(l))).join(", ") || "—"}</p>
    <textarea id="tx" rows="5" placeholder="לדוגמה: מחר מתחילים בשש בבוקר. להביא כובע ומים."></textarea><button class="pri" id="sd">שליחה ותרגום</button>`, (o, close) => {
    $("#sd", o).onclick = async () => { const text = $("#tx", o).value.trim(); if (!text) return; $("#sd", o).disabled = true; $("#sd", o).textContent = "מתרגם…";
      const tr = await trTo(text, langs);
      try { ok(await sb.from("wt_posts").insert({ company_id: M.co.id, kind: "announce", text, src_lang: "he", translations: tr, author: M.me.id, author_name: M.myName })); close(); toast("נשלח לכולם ✓"); M.view = "msgs"; mgrRender(); }
      catch (e) { toast(e.message, true); $("#sd", o).disabled = false; } };
  });
}
async function openChat(wid, keep) {
  const w = wById(wid); if (!w) return; M.view = "chat"; M.chatW = wid;
  const seen = ls.get("wt_seen_" + M.co.id, {}); seen[wid] = new Date().toISOString(); ls.set("wt_seen_" + M.co.id, seen);
  if (!keep || !$("#chatv")) {
    app().innerHTML = `<header class="top"><button class="ic" id="bk">→</button><span class="av">${flagOf(w.lang)}</span><div><b>${esc(w.name)}</b><small>כותב וקורא ב${esc(langName(w.lang || "en"))}</small></div>${w.phone ? `<a class="ic" href="tel:${esc(w.phone)}">📞</a>` : ""}</header>
      <main class="main chat" id="chatv"></main>
      <form class="composer" id="cf"><textarea id="ct" rows="1" placeholder="כתוב בעברית — ${esc(w.name)} יקבל ב${esc(langName(w.lang || "en"))}"></textarea><button class="pri" id="cs">➤</button></form>`;
    $("#bk").onclick = () => { M.view = "msgs"; M.chatW = null; mgrRender(); };
    const ta = $("#ct"); ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 140) + "px"; };
    ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !matchMedia("(pointer:coarse)").matches) { e.preventDefault(); $("#cf").requestSubmit(); } };
    $("#cf").onsubmit = async e => { e.preventDefault(); const text = ta.value.trim(); if (!text) return; ta.value = ""; ta.style.height = "auto"; $("#cs").disabled = true;
      const tr = await trTo(text, [w.lang]);
      try { ok(await sb.from("wt_posts").insert({ company_id: M.co.id, worker_id: wid, kind: "msg", text, src_lang: "he", translations: tr, author: M.me.id, author_name: M.myName })); } catch (er) { toast(er.message, true); ta.value = text; }
      $("#cs").disabled = false; openChat(wid, true); };
  }
  const posts = ok(await sb.from("wt_posts").select("*").eq("company_id", M.co.id).eq("worker_id", wid).order("created_at", { ascending: false }).limit(150)).reverse();
  const reads = posts.length ? ok(await sb.from("wt_reads").select("post_id").eq("worker_id", wid).in("post_id", posts.filter(p => !p.from_worker).map(p => p.id).slice(-100))) : [];
  const rs = new Set(reads.map(r => r.post_id));
  // הודעות של העובד שעוד לא תורגמו לעברית — מתרגמים עכשיו ושומרים
  const need = posts.filter(p => p.from_worker && !p.translations?.he && p.text && (p.src_lang || "") !== "he");
  const v = $("#chatv");
  v.innerHTML = posts.map(p => { const mine = !p.from_worker; const he = mine ? p.text : (p.translations?.he || p.text);
    return `<div class="msg ${mine ? "out" : "in"} ${p.kind === "sos" ? "sos" : ""}" data-p="${p.id}"><div class="bub">${p.kind === "sos" ? "🆘 <b>קריאת חירום</b><br>" : ""}<span class="tx">${esc(he)}</span>
      ${!mine && p.translations?.he ? `<details><summary>מקור (${esc(langName(p.src_lang || w.lang))})</summary><span dir="auto">${esc(p.text)}</span></details>` : ""}
      ${mine && p.translations?.[w.lang] ? `<details><summary>מה ${esc(w.name)} רואה</summary><span dir="auto">${esc(p.translations[w.lang])}</span></details>` : ""}
      ${p.meta?.lat ? `<a href="https://maps.google.com/?q=${p.meta.lat},${p.meta.lng}" target="_blank">📍 מיקום</a>` : ""}
      <small>${fmtD(p.created_at)} ${fmtT(p.created_at)}${mine ? (rs.has(p.id) ? ` <span class="ok">✓✓</span>` : " ✓") : ""}</small></div></div>`; }).join("") || `<div class="empty">אין עדיין הודעות. כתוב בעברית — ${esc(w.name)} יקבל בשפה שלו.</div>`;
  v.scrollTop = v.scrollHeight;
  for (const p of need) { try { const r = await ai("translate", { text: p.text, targets: ["he"], src_hint: w.lang }); const he = r?.translations?.he; if (!he) continue;
      const tr = { ...(p.translations || {}), he }; await sb.from("wt_posts").update({ translations: tr, src_lang: r.src_lang || p.src_lang }).eq("id", p.id);
      const b = v.querySelector(`[data-p="${p.id}"] .bub`); if (b) b.querySelector(".tx").textContent = he; } catch {} }
}

/* ---------- משימות ---------- */
VIEWS.tasks = async v => {
  const day = M.taskDay || today();
  const tasks = ok(await sb.from("wt_tasks").select("*").eq("company_id", M.co.id).eq("due", day).order("created_at"));
  v.innerHTML = `<div class="bar"><h2>משימות</h2><input type="date" id="dd" value="${day}"><button class="pri sm" id="nt">➕ משימה</button></div>
    <div class="list">${tasks.map(x => { const w = x.worker_id ? wById(x.worker_id) : null;
      return `<div class="row"><span class="av">${x.status === "done" ? "✅" : "⬜"}</span><div class="grow"><b>${esc(x.title)}</b><small>${w ? flagOf(w.lang) + " " + esc(w.name) : "👥 כל העובדים"}${x.status === "done" ? " · בוצע ב־" + fmtT(x.done_at) : ""}${x.note ? " · " + esc(x.note) : ""}</small></div><button class="ic" data-del="${x.id}">🗑️</button></div>`; }).join("") || `<div class="empty">אין משימות ליום הזה</div>`}</div>`;
  $("#dd").onchange = e => { M.taskDay = e.target.value; mgrRender(); };
  $("#nt").onclick = () => taskSheet(day);
  $$("[data-del]", v).forEach(b => b.onclick = async () => { if (!confirm("למחוק את המשימה?")) return; ok(await sb.from("wt_tasks").delete().eq("id", b.dataset.del)); mgrRender(true); });
};
function taskSheet(day = today()) {
  const act = M.workers.filter(w => w.active);
  sheet(`<h3>✅ משימה חדשה</h3><p class="muted">כתוב בעברית, כל שורה = משימה נפרדת. העובד יראה אותה בשפה שלו ויסמן "בוצע".</p>
    <textarea id="tt" rows="4" placeholder="לקטוף את שורה 4&#10;לשים את התפוזים בארגזים הכחולים"></textarea>
    <label>למי<select id="tw"><option value="">👥 כל העובדים</option>${act.map(w => `<option value="${w.id}">${flagOf(w.lang)} ${esc(w.name)}</option>`).join("")}</select></label>
    <label>תאריך<input type="date" id="td" value="${day}"></label><button class="pri" id="sv">שמירה ותרגום</button>`, (o, close) => {
    $("#sv", o).onclick = async () => { const lines = $("#tt", o).value.split("\n").map(s => s.trim()).filter(Boolean); if (!lines.length) return;
      const wid = $("#tw", o).value || null; const langs = wid ? [wById(wid).lang] : actLangs(); $("#sv", o).disabled = true; $("#sv", o).textContent = "מתרגם…";
      try { const rows = []; for (const title of lines) rows.push({ company_id: M.co.id, worker_id: wid, title, src_lang: "he", translations: await trTo(title, langs), due: $("#td", o).value });
        ok(await sb.from("wt_tasks").insert(rows)); close(); toast("המשימות נשלחו ✓"); M.view = "tasks"; M.taskDay = $("#td", o).value; mgrRender(); }
      catch (e) { toast(e.message, true); $("#sv", o).disabled = false; } };
  });
}

/* ---------- נהלים ומסמכים ---------- */
VIEWS.docs = async v => {
  const [docs, signs] = await Promise.all([sb.from("wt_docs").select("*").eq("company_id", M.co.id).order("created_at", { ascending: false }).then(ok), sb.from("wt_signs").select("*").then(ok)]);
  M._docs = docs; M._signs = signs;
  v.innerHTML = `<div class="bar"><h2>נהלים ומסמכים</h2><button class="pri sm" id="nd">➕ חדש</button></div>
    <div class="list">${docs.map(d => { const aud = M.workers.filter(w => w.active && w.joined_at && (!d.worker_id || d.worker_id === w.id)); const n = signs.filter(s => s.doc_id === d.id).length;
      return `<div class="row" data-d="${d.id}"><span class="av">${d.kind === "procedure" ? "📋" : "📄"}</span><div class="grow"><b>${esc(d.title)}</b><small>${d.kind === "procedure" ? "נוהל" : "מסמך"}${d.need_sign ? ` · חתמו ${n}/${aud.length}` : ""} · ${fmtD(d.created_at)}</small></div><span class="chev">‹</span></div>`; }).join("") || `<div class="empty">עוד אין נהלים. לדוגמה: נוהל בטיחות בסולם, נוהל עבודה בחום.</div>`}</div>`;
  $("#nd").onclick = docSheet; $$("[data-d]", v).forEach(r => r.onclick = () => docView(docs.find(d => d.id === r.dataset.d), signs));
};
function docSheet() {
  sheet(`<h3>📋 נוהל / מסמך חדש</h3><div class="seg"><button class="on" data-k="procedure">נוהל</button><button data-k="document">מסמך</button></div>
    <label>כותרת<input id="dt" placeholder="לדוגמה: בטיחות בעבודה עם סולם"></label><label>התוכן (בעברית)<textarea id="db" rows="8"></textarea></label>
    <label class="chk"><input type="checkbox" id="ns" checked> העובד צריך לחתום "קראתי והבנתי"</label>
    <label>למי<select id="dw"><option value="">👥 כל העובדים</option>${M.workers.filter(w => w.active).map(w => `<option value="${w.id}">${flagOf(w.lang)} ${esc(w.name)}</option>`).join("")}</select></label>
    <button class="pri" id="sv">שמירה ותרגום</button>`, (o, close) => {
    let kind = "procedure"; $$(".seg button", o).forEach(b => b.onclick = () => { kind = b.dataset.k; $$(".seg button", o).forEach(x => x.classList.toggle("on", x === b)); });
    $("#sv", o).onclick = async () => { const title = $("#dt", o).value.trim(), body = $("#db", o).value.trim(); if (!title) return toast("חסרה כותרת", true);
      const wid = $("#dw", o).value || null; const langs = wid ? [wById(wid).lang] : actLangs(); $("#sv", o).disabled = true; $("#sv", o).textContent = "מתרגם…";
      const tT = await trTo(title, langs), tB = body ? await trTo(body, langs) : {}; const tr = {}; langs.forEach(l => { if (tT[l]) tr[l] = { title: tT[l], body: tB[l] || "" }; });
      try { ok(await sb.from("wt_docs").insert({ company_id: M.co.id, worker_id: wid, kind, title, body, src_lang: "he", translations: tr, need_sign: $("#ns", o).checked })); close(); toast("נשמר ונשלח ✓"); mgrRender(); }
      catch (e) { toast(e.message, true); $("#sv", o).disabled = false; } };
  });
}
function docView(d, signs) {
  const aud = M.workers.filter(w => w.active && w.joined_at && (!d.worker_id || d.worker_id === w.id));
  sheet(`<h3>${d.kind === "procedure" ? "📋" : "📄"} ${esc(d.title)}</h3><div class="docbody">${esc(d.body).replace(/\n/g, "<br>")}</div>
    ${d.need_sign ? `<h4>חתימות</h4><div class="list">${aud.map(w => { const s = signs.find(x => x.doc_id === d.id && x.worker_id === w.id);
      return `<div class="row"><span class="av">${flagOf(w.lang)}</span><div class="grow"><b>${esc(w.name)}</b>${s ? `<small>חתם: "${esc(s.name)}" · ${fmtD(s.signed_at)} ${fmtT(s.signed_at)}</small>` : ""}</div>${s ? `<span class="ok">✍️ חתם</span>` : `<span class="muted">ממתין</span>`}</div>`; }).join("")}</div>` : ""}
    <div class="qa"><button id="pr">🖨️ הדפסה</button><button id="dl" class="danger">🗑️ מחיקה</button></div>`, (o, close) => {
    $("#dl", o).onclick = async () => { if (!confirm("למחוק את המסמך וכל החתימות שלו?")) return; ok(await sb.from("wt_docs").delete().eq("id", d.id)); close(); mgrRender(); };
    $("#pr", o).onclick = () => { const wv = window.open("", "_blank"); wv.document.write(`<html dir="rtl"><meta charset="utf-8"><title>${esc(d.title)}</title><body style="font-family:Arial;padding:30px"><h1>${esc(d.title)}</h1><p>${esc(d.body).replace(/\n/g, "<br>")}</p><h3>חתימות</h3><table border="1" cellpadding="6" style="border-collapse:collapse">${aud.map(w => { const s = signs.find(x => x.doc_id === d.id && x.worker_id === w.id); return `<tr><td>${esc(w.name)}</td><td>${s ? esc(s.name) : ""}</td><td>${s ? new Date(s.signed_at).toLocaleString("he-IL") : "לא חתם"}</td></tr>`; }).join("")}</table></body></html>`); wv.document.close(); wv.print(); };
  });
}

/* ---------- נוכחות ---------- */
VIEWS.att = async v => {
  const from = M.attFrom || new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
  const rows = ok(await sb.from("wt_attendance").select("*").eq("company_id", M.co.id).gte("at", from + "T00:00:00").order("at"));
  // חישוב שעות לפי זוגות כניסה/יציאה
  const per = {}; rows.forEach(r => { const k = r.worker_id + "|" + new Date(r.at).toLocaleDateString("en-CA"); (per[k] = per[k] || []).push(r); });
  const lines = Object.entries(per).map(([k, rs]) => { const [wid, day] = k.split("|"); let ms = 0, open = null;
    rs.forEach(r => { if (r.kind === "in") open = r; else if (open) { ms += new Date(r.at) - new Date(open.at); open = null; } });
    const ins = rs.filter(r => r.kind === "in"), outs = rs.filter(r => r.kind === "out");
    return { wid, day, first: ins[0], last: outs[outs.length - 1], hours: ms / 36e5, open: !!open, loc: rs.find(r => r.lat) }; }).sort((a, b) => b.day.localeCompare(a.day));
  M._att = lines;
  v.innerHTML = `<div class="bar"><h2>נוכחות</h2><label class="inl">מתאריך <input type="date" id="af" value="${from}"></label><button class="sm" id="csv">⬇️ אקסל</button></div>
    <table class="tbl"><tr><th>יום</th><th>עובד</th><th>כניסה</th><th>יציאה</th><th>שעות</th><th></th></tr>${lines.map(l => { const w = wById(l.wid);
      return `<tr><td>${fmtD(l.day)}</td><td>${w ? flagOf(w.lang) + " " + esc(w.name) : "?"}</td><td>${l.first ? fmtT(l.first.at) : "—"}</td><td>${l.open ? "🟢 עדיין" : l.last ? fmtT(l.last.at) : "—"}</td><td>${l.hours ? l.hours.toFixed(1) : "—"}</td><td>${l.loc ? `<a href="https://maps.google.com/?q=${l.loc.lat},${l.loc.lng}" target="_blank" title="מיקום ההחתמה">📍</a>` : ""}</td></tr>`; }).join("") || `<tr><td colspan="6" class="empty">אין החתמות בטווח הזה</td></tr>`}</table>
    <p class="muted">📍 = המיקום שבו העובד החתים. העובד מחתים בטלפון שלו בכפתור "התחלת עבודה".</p>`;
  $("#af").onchange = e => { M.attFrom = e.target.value; mgrRender(); };
  $("#csv").onclick = () => { const csv = "\ufeffיום,עובד,כניסה,יציאה,שעות\n" + lines.map(l => [l.day, wById(l.wid)?.name || "", l.first ? fmtT(l.first.at) : "", l.last ? fmtT(l.last.at) : "", l.hours.toFixed(2)].map(x => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `נוכחות-${from}.csv`; a.click(); };
};

/* ---------- הגדרות ---------- */
VIEWS.set = async v => {
  const mgrs = ok(await sb.from("wt_managers").select("name,role,user_id").eq("company_id", M.co.id));
  v.innerHTML = `<h2>הגדרות</h2>
    <div class="card"><h3>מנהלים נוספים</h3><p class="muted">כדי להוסיף מנהל, שלח לו את הקוד. הוא ייכנס עם המייל שלו ויבחר "הצטרפות כמנהל נוסף".</p><div class="code">${esc(M.co.mgr_code)}</div>
      <div class="list">${mgrs.map(m => `<div class="row"><span class="av">👔</span><div class="grow"><b>${esc(m.name || "")}</b><small>${m.role === "owner" ? "בעלים" : "מנהל"}${m.user_id === M.me.id ? " · אתה" : ""}</small></div></div>`).join("")}</div></div>
    <div class="card"><h3>העסק</h3><label>שם העסק<input id="cn" value="${esc(M.co.name)}"></label><button id="sv">שמירה</button>
      ${M.all.length > 1 ? `<label>מעבר לעסק אחר<select id="sw">${M.all.map(r => `<option value="${r.company_id}" ${r.company_id === M.co.id ? "selected" : ""}>${esc(r.wt_companies.name)}</option>`).join("")}</select></label>` : ""}
      <button id="newco">➕ פתיחת עסק נוסף</button></div>
    <div class="card"><h3>התראות</h3><button id="nt">🔔 הפעלת התראות בדפדפן (לקריאות חירום)</button><p class="muted">ההתראות פועלות כשהאפליקציה פתוחה. מומלץ להשאיר אותה פתוחה במחשב המשרד.</p></div>
    <div class="card"><button id="hp">❓ הוראות שימוש</button> <a class="btn" href="landing.html" target="_blank">🌐 דף ההסבר</a> <button id="out" class="danger">יציאה</button></div>
    <p class="muted">WorkTranslate · מסלול חינמי</p>`;
  $("#sv").onclick = async () => { ok(await sb.from("wt_companies").update({ name: $("#cn").value.trim() || M.co.name }).eq("id", M.co.id)); M.co.name = $("#cn").value.trim() || M.co.name; toast("נשמר"); mgrRender(true); };
  if ($("#sw")) $("#sw").onchange = e => { ls.set("wt_co", e.target.value); mgrStart(); };
  $("#newco").onclick = mgrSetup; $("#hp").onclick = showHelp;
  $("#nt").onclick = async () => { try { const p = await Notification.requestPermission(); toast(p === "granted" ? "ההתראות הופעלו" : "ההתראות לא אושרו בדפדפן", p !== "granted"); } catch { toast("הדפדפן לא תומך בהתראות", true); } };
  $("#out").onclick = async () => { await sb.auth.signOut(); location.href = APP; };
};

function showHelp() {
  sheet(`<h3>❓ הוראות שימוש — WorkTranslate</h3><div class="help">
  <h4>הרעיון</h4><p>אתה כותב בעברית, וכל עובד מקבל את ההודעה בשפה שלו (תאילנדית, רוסית, ערבית, אמהרית ועוד). כשהעובד עונה בשפה שלו, אתה רואה את התשובה בעברית.</p>
  <h4>1. הוספת עובד</h4><p>בלשונית "עובדים" לוחצים "עובד חדש", ממלאים שם ובוחרים את השפה שלו. מקבלים קוד הזמנה של 6 ספרות, קישור וקוד QR. שולחים לעובד בוואטסאפ. העובד פותח את הקישור בטלפון ולוחץ "הצטרפות", בלי סיסמה ובלי הרשמה.</p>
  <h4>2. הודעות</h4><p>בלשונית "הודעות" לוחצים על עובד כדי לפתוח צ'אט. ✓ אומר שההודעה נשלחה, ו־✓✓ ירוק אומר שהעובד קרא. "מה העובד רואה" מציג את התרגום שנשלח אליו.</p>
  <h4>3. הודעה לכולם</h4><p>"הודעה לכולם" נשלחת לכל העובדים, כל אחד בשפה שלו. לחיצה על ההודעה ברשימה מראה מי קרא ומי עוד לא.</p>
  <h4>4. משימות</h4><p>כותבים משימה בכל שורה, ובוחרים עובד מסוים או את כולם ותאריך. העובד מסמן "בוצע", ואתה רואה ✅ ואת השעה.</p>
  <h4>5. נהלים ומסמכים</h4><p>כותבים נוהל בעברית, למשל בטיחות או עבודה בחום. הוא מתורגם לכל עובד, והעובד חותם "קראתי והבנתי" עם השם שלו. בעמוד המסמך רואים מי חתם ומתי, ואפשר להדפיס דוח חתימות.</p>
  <h4>6. נוכחות</h4><p>העובד לוחץ בטלפון "התחלת עבודה" ו"סיום עבודה", וההחתמה נשמרת עם המיקום. בלשונית "נוכחות" רואים שעות לפי יום, 📍 פותח את המיקום במפה, ו"אקסל" מוריד קובץ.</p>
  <h4>7. כפתור חירום (SOS)</h4><p>לעובד יש כפתור אדום. כשהוא לוחץ עליו, אצלך מופיע פס אדום עם צליל, שם העובד, המיקום שלו וכפתור חיוג. כדי לקבל התראה גם כשאתה בלשונית אחרת, הפעל התראות בהגדרות.</p>
  <h4>8. כמה מנהלים</h4><p>בהגדרות יש "קוד מנהלים". מנהל נוסף נכנס עם המייל שלו, בוחר "הצטרפות כמנהל נוסף" ומקליד את הקוד.</p>
  <h4>9. התקנה כאפליקציה</h4><p>בטלפון: פותחים את האתר ובוחרים בתפריט "הוספה למסך הבית". במחשב: לוחצים על סמל ההתקנה בשורת הכתובת.</p>
  <h4>חשוב לדעת</h4><p>התרגום נעשה אוטומטית ועלול לטעות. בהוראות בטיחות חשובות, ודא בעל פה שהעובד הבין.</p></div>`);
}

/* ======================================================================
   עובד
   ====================================================================== */
async function workerJoin(code) {
  const dl = ls.get("wt_wlang") || (navigator.language || "en").slice(0, 2);
  let info = null; if (code) { try { info = ok(await sb.rpc("wt_invite_info", { code })); } catch {} }
  const lang = info?.lang || (LANGS.some(l => l[0] === dl) ? dl : "en");
  await loadWorkerUi(lang);
  app().innerHTML = `<div class="card login wk"><img src="icon-192.png" class="logo sm" alt=""><h2>${esc(t("joinTitle"))}</h2>${info ? `<p class="co">🏢 ${esc(info.company)}</p>` : ""}
    <label>${esc(t("yourLang"))}<select id="jl">${langOpts(lang)}</select></label>
    <label>${esc(t("code"))}<input id="jc" inputmode="numeric" dir="ltr" maxlength="6" value="${esc(code || "")}"></label>
    <label>${esc(t("yourName"))}<input id="jn" value="${esc(info?.name || "")}"></label>
    <button class="pri big" id="jb">${esc(t("join"))}</button>${!code ? `<button class="ghost" id="bk">←</button>` : ""}</div>`;
  $("#jl").onchange = async e => { ls.set("wt_wlang", e.target.value); workerJoin($("#jc").value.trim()); };
  if ($("#bk")) $("#bk").onclick = chooser;
  $("#jb").onclick = async () => { const c = $("#jc").value.trim(); if (!/^\d{6}$/.test(c)) return toast(t("badCode"), true); $("#jb").disabled = true;
    try { const r = ok(await sb.rpc("wt_join", { code: c, wname: $("#jn").value.trim(), wlang: $("#jl").value })); ls.set("wt_tok", r.token); history.replaceState(null, "", APP); workerApp(r.token); }
    catch (e) { toast(t("badCode"), true); $("#jb").disabled = false; } };
}
const K = { tok: null, me: null, feed: null, tab: "home", poll: null };
const rpc = async (fn, args = {}) => ok(await sb.rpc(fn, { tok: K.tok, ...args }));
async function workerApp(tok) {
  K.tok = tok;
  try { K.me = await rpc("wt_me"); } catch (e) { if (/bad token/.test(e.message)) { ls.del("wt_tok"); return workerJoin(""); } return workerOffline(); }
  await loadWorkerUi(K.me.lang || "en"); await loadFeed(); wRender();
  clearInterval(K.poll); K.poll = setInterval(async () => { if (document.visibilityState !== "visible") return; const before = JSON.stringify(K.feed); await loadFeed(); if (JSON.stringify(K.feed) !== before && !$(".ov")) wRender(true); }, 15000);
}
function workerOffline() { app().innerHTML = `<div class="empty">📡 ${esc(t("offline"))}<br><button class="pri" onclick="location.reload()">↻</button></div>`; }
async function loadFeed() { try { K.feed = await rpc("wt_feed"); } catch {} }
const trOf = (x, field) => { const v = x.translations?.[wLang]; if (!v || x.src_lang === wLang) return field ? x[field] : x.text; return field ? (typeof v === "object" ? v[field] || x[field] : (field === "title" ? v : x[field])) : (typeof v === "object" ? v.text || x.text : v); };
function wRender(keep) {
  const y = keep ? (app().querySelector(".main")?.scrollTop || 0) : 0;
  const f = K.feed || { posts: [], tasks: [], docs: [] };
  const unread = f.posts.filter(p => !p.from_worker && !p.read).length, openT = f.tasks.filter(x => x.status === "open").length, needS = f.docs.filter(d => d.need_sign && !d.signed_at).length;
  const tabs = [["home", "🏠", t("home"), 0], ["msgs", "💬", t("msgs"), unread], ["tasks", "✅", t("tasks"), openT], ["docs", "📄", t("docs"), needS]];
  app().innerHTML = `<header class="top"><img src="icon-192.png" alt=""><div><b>${esc(K.me.company)}</b><small>${esc(t("hello"))}, ${esc(K.me.name)}</small></div><select id="wl" class="lsel">${langOpts(wLang)}</select></header>
    <main class="main" id="wv"></main><nav class="tabs">${tabs.map(([k, i, n, c]) => `<button data-v="${k}" class="${K.tab === k ? "on" : ""}"><span>${i}${c ? `<i class="dot">${c}</i>` : ""}</span>${esc(n)}</button>`).join("")}</nav>`;
  $$(".tabs button").forEach(b => b.onclick = () => { K.tab = b.dataset.v; wRender(); });
  $("#wl").onchange = async e => { const l = e.target.value; await rpc("wt_set_lang", { wlang: l }); K.me.lang = l; await loadWorkerUi(l); wRender(); };
  const v = $("#wv"); WV_[K.tab](v, f); v.scrollTop = K.tab === "msgs" ? v.scrollHeight : y;
}
const WV_ = {};
WV_.home = async (v, f) => {
  const on = K.me.clocked === "in";
  v.innerHTML = `<div class="clock ${on ? "on" : ""}"><div class="st">${on ? `🟢 ${esc(t("atWork"))} ${fmtT(K.me.clocked_at)}` : `⚪ ${esc(t("notAtWork"))}`}</div>
      <button class="big ${on ? "" : "pri"}" id="ck">${on ? "⏹ " + esc(t("clockOut")) : "▶ " + esc(t("clockIn"))}</button></div>
    <button class="sosbtn" id="sos">🆘 ${esc(t("sos"))}</button>
    ${f.posts.filter(p => p.kind === "announce" && !p.read).slice(-3).map(p => `<div class="ann">📢 <b>${esc(t("announce"))}</b><p dir="auto">${esc(trOf(p))}</p></div>`).join("")}
    <h3>${esc(t("myHours"))}</h3><div id="hrs" class="muted">…</div>`;
  $("#ck").onclick = async () => { const k = on ? "out" : "in"; $("#ck").disabled = true; $("#ck").textContent = t("locating");
    const pos = await getPos(); if (!pos) toast(t("noLoc"));
    try { const at = await rpc("wt_clock", { k, la: pos?.lat ?? null, lo: pos?.lng ?? null }); K.me.clocked = k; K.me.clocked_at = at; toast("✓ " + t("saved")); } catch (e) { toast(e.message, true); }
    wRender(); };
  $("#sos").onclick = () => sheet(`<h3>🆘 ${esc(t("sosAsk"))}</h3><div class="qa"><button class="danger big" id="y">${esc(t("yes"))}</button><button id="n">${esc(t("cancel"))}</button></div>`, (o, close) => {
    $("#n", o).onclick = close;
    $("#y", o).onclick = async () => { $("#y", o).disabled = true; const pos = await getPos();
      try { await rpc("wt_send", { txt: "SOS", slang: wLang, trs: { he: "קריאת חירום!" }, k: "sos", m: pos ? { lat: pos.lat, lng: pos.lng } : {} }); close(); toast(t("sosSent")); } catch (e) { toast(e.message, true); } }; });
  const ann = f.posts.filter(p => p.kind === "announce" && !p.read).map(p => p.id); if (ann.length) rpc("wt_read", { pids: ann }).then(loadFeed);
  try { const a = await rpc("wt_my_att"); const per = {}; a.slice().reverse().forEach(r => { const d = new Date(r.at).toLocaleDateString("en-CA"); (per[d] = per[d] || []).push(r); });
    $("#hrs").innerHTML = Object.entries(per).reverse().slice(0, 7).map(([d, rs]) => { let ms = 0, op = null; rs.forEach(r => { if (r.kind === "in") op = r; else if (op) { ms += new Date(r.at) - new Date(op.at); op = null; } });
      return `<div class="row"><div class="grow"><b>${new Date(d).toLocaleDateString(wLang, { weekday: "short", day: "numeric", month: "numeric" })}</b><small>${rs.map(r => (r.kind === "in" ? "▶" : "⏹") + " " + new Date(r.at).toLocaleTimeString(wLang, { hour: "2-digit", minute: "2-digit" })).join("  ")}</small></div><b>${ms ? (ms / 36e5).toFixed(1) + "h" : ""}</b></div>`; }).join("") || "—"; } catch { $("#hrs").textContent = "—"; }
};
function getPos() { return new Promise(r => { if (!navigator.geolocation) return r(null); navigator.geolocation.getCurrentPosition(p => r({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }), () => r(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); }); }
WV_.msgs = (v, f) => {
  const ps = f.posts;
  v.classList.add("chat");
  v.innerHTML = ps.map(p => { const mine = p.from_worker; const txt = mine ? p.text : trOf(p); const tr = !mine && txt !== p.text;
    return `<div class="msg ${mine ? "out" : "in"} ${p.kind}"><div class="bub">${p.kind === "announce" ? `📢 <b>${esc(t("announce"))}</b><br>` : p.kind === "sos" ? "🆘 " : ""}<span class="tx" dir="auto">${esc(txt)}</span>
      ${tr ? `<details><summary>${esc(t("original"))}</summary><span dir="rtl">${esc(p.text)}</span></details>` : ""}<small>${!mine ? esc(p.author_name || t("fromMgr")) + " · " : ""}${new Date(p.created_at).toLocaleString(wLang, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}</small></div></div>`; }).join("") || `<div class="empty">${esc(t("noMsgs"))}</div>`;
  const comp = document.createElement("form"); comp.className = "composer"; comp.innerHTML = `<textarea rows="1" id="wt" placeholder="${esc(t("write"))}" dir="auto"></textarea><button class="pri">➤</button>`;
  app().insertBefore(comp, $(".tabs"));
  comp.onsubmit = async e => { e.preventDefault(); const txt = $("#wt").value.trim(); if (!txt) return; $("#wt").value = "";
    try { await rpc("wt_send", { txt, slang: wLang, trs: {}, k: "msg", m: {} }); await loadFeed(); wRender(); } catch (er) { toast(er.message, true); $("#wt").value = txt; } };
  const un = ps.filter(p => !p.from_worker && !p.read).map(p => p.id); if (un.length) rpc("wt_read", { pids: un }).then(loadFeed);
};
WV_.tasks = (v, f) => {
  v.innerHTML = f.tasks.map(x => `<div class="task ${x.status}"><button class="tick" data-t="${x.id}" ${x.status === "done" ? "disabled" : ""}>${x.status === "done" ? "✅" : "⬜"}</button>
    <div class="grow"><b dir="auto">${esc(trOf(x, "title"))}</b>${trOf(x, "title") !== x.title ? `<small dir="rtl" class="orig">${esc(x.title)}</small>` : ""}<small>${esc(t("due"))} ${new Date(x.due).toLocaleDateString(wLang, { weekday: "short", day: "numeric", month: "numeric" })}</small></div></div>`).join("") || `<div class="empty">${esc(t("noTasks"))}</div>`;
  $$("[data-t]", v).forEach(b => b.onclick = async () => { b.disabled = true; try { await rpc("wt_task_done", { tid: b.dataset.t, n: "" }); toast("✅ " + t("doneOk")); await loadFeed(); wRender(true); } catch (e) { toast(e.message, true); b.disabled = false; } });
};
WV_.docs = (v, f) => {
  v.innerHTML = f.docs.map(d => `<div class="row" data-d="${d.id}"><span class="av">${d.kind === "procedure" ? "📋" : "📄"}</span><div class="grow"><b dir="auto">${esc(trOf(d, "title"))}</b><small>${esc(t(d.kind))}${d.need_sign ? (d.signed_at ? " · ✍️ " + esc(t("signed")) : " · ⚠️ " + esc(t("needSign"))) : ""}</small></div><span class="chev">›</span></div>`).join("") || `<div class="empty">${esc(t("noDocs"))}</div>`;
  $$("[data-d]", v).forEach(r => r.onclick = () => { const d = f.docs.find(x => x.id === r.dataset.d);
    sheet(`<h3 dir="auto">${esc(trOf(d, "title"))}</h3><div class="docbody" dir="auto">${esc(trOf(d, "body")).replace(/\n/g, "<br>")}</div>
      ${d.need_sign ? (d.signed_at ? `<p class="ok">✍️ ${esc(t("signed"))} · ${new Date(d.signed_at).toLocaleString(wLang)}</p>` : `<label>${esc(t("signName"))}<input id="sn" value="${esc(K.me.name)}"></label><button class="pri big" id="sg">✍️ ${esc(t("sign"))}</button>`) : ""}`, (o, close) => {
      if ($("#sg", o)) $("#sg", o).onclick = async () => { const n = $("#sn", o).value.trim(); if (n.length < 2) return; $("#sg", o).disabled = true;
        try { await rpc("wt_sign", { did: d.id, n }); close(); toast("✍️ " + t("signed")); await loadFeed(); wRender(); } catch (e) { toast(e.message, true); } }; }); });
};

/* ---------- התחלה ---------- */
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
boot().catch(e => { app().innerHTML = `<p class="err">${esc(e.message)}</p>`; });
