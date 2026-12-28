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
const toast = (m, bad) => { if (!bad && Date.now() < (window.offHush || 0) && ["sentOk", "quizDone", "nuOk"].some(k => m === t(k))) return; const el = document.createElement("div"); el.className = "toast" + (bad ? " bad" : ""); el.innerHTML = (bad ? I("alert") : I("check")) + `<span>${esc(m)}</span>`; document.body.appendChild(el); setTimeout(() => el.remove(), 3400); };
// שדה חסר: אומרים מה חסר ומסמנים אותו. כפתור שהפעולה שלו נכשלה חוזר לכיתוב הרגיל
const need = (el, m) => { el?.focus(); toast(m, true); };
const hold = b => { b.dataset.h0 = b.innerHTML; return b; }, unhold = b => { if (!b) return; b.disabled = false; if (b.dataset.h0) b.innerHTML = b.dataset.h0; };
const fmtT = d => new Date(d).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
const fmtD = d => new Date(d).toLocaleDateString("he-IL", { day: "numeric", month: "numeric" });
// תאריך לפי שעון המקום (לא UTC): אחרי חצות זה כבר היום החדש
const dayOf = d => new Date(d).toLocaleDateString("en-CA"), today = () => dayOf(new Date());
const dayStart = ymd => new Date(ymd + "T00:00:00");
// זוגות כניסה ויציאה. משמרת שעוברת את חצות נספרת במלואה ביום שבו התחילה; כניסה בלי יציאה 20 שעות נחשבת "לא הוחתמה יציאה"
const MAX_SHIFT = 20 * 36e5;
function shifts(rows) { const by = {}; rows.slice().sort((a, b) => new Date(a.at) - new Date(b.at)).forEach(r => (by[r.worker_id || "me"] ||= []).push(r)); const out = [];
  for (const [wid, rs] of Object.entries(by)) { let op = null; for (const r of rs) { if (r.kind === "in") { if (op) out.push({ wid, in: op, out: null }); op = r; } else if (op && new Date(r.at) - new Date(op.at) <= MAX_SHIFT) { out.push({ wid, in: op, out: r }); op = null; } else { if (op) out.push({ wid, in: op, out: null }); op = null; out.push({ wid, in: null, out: r }); } } if (op) out.push({ wid, in: op, out: null, open: Date.now() - new Date(op.at) <= MAX_SHIFT }); }
  const days = {}; for (const x of out) { const day = dayOf((x.in || x.out).at), d = days[x.wid + "|" + day] ||= { wid: x.wid, day, ms: 0, first: null, last: null, open: false, miss: false, loc: null, list: [] }; d.list.push(x);
    if (x.in && x.out) d.ms += new Date(x.out.at) - new Date(x.in.at); if (x.in && !d.first) d.first = x.in; if (x.out) d.last = x.out; if (x.open) d.open = true; else if (x.in && !x.out) d.miss = true; const l = [x.in, x.out].find(z => z?.lat != null); if (l && !d.loc) d.loc = l; }
  return Object.values(days).map(d => ({ ...d, hours: d.ms / 36e5 })); }
const csvCell = x => { let v = String(x ?? ""); if (/^[=+\-@\t]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
const langOpts = sel => LANGS.map(([c, n]) => `<option value="${c}" ${c === sel ? "selected" : ""}>${esc(n)}</option>`).join("");
// תווית שפה נקייה במקום דגלים
const lc = c => `<span class="lc">${esc((c || "en").toUpperCase())}</span>`;
const initials = n => esc(String(n || "?").trim().split(/\s+/).map(x => x[0]).slice(0, 2).join(""));
const avatar = (w, cls = "") => `<span class="av ${cls}">${initials(w?.name)}${w?.lang ? `<i>${esc(w.lang.toUpperCase())}</i>` : ""}</span>`;

/* ---------- אייקונים (קו דק, בסגנון אחיד) ---------- */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  msg: '<path d="M21 12a8.5 8.5 0 0 1-12.4 7.5L3 21l1.5-5.6A8.5 8.5 0 1 1 21 12z"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m8 12 3 3 5-6"/>',
  doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  megaphone: '<path d="m3 11 18-6v14L3 13z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  back: '<path d="M5 12h14M13 5l7 7-7 7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checks: '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
  chev: '<path d="m15 18-6-6 6-6"/>',
  building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 6-10 7L2 6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  wand: '<path d="m15 4 5 5L9 20l-5-5z"/><path d="M13 6l5 5M4 4l1 2M7 2v2M2 7h2"/>',
  save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
  speaker: '<path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  dict: '<rect x="7" y="2" width="5" height="9" rx="2.5"/><path d="M4 8a5.5 5.5 0 0 0 11 0M9.5 13.5V16M14 19h7M14 15.5h7M3 19h8"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
  hardhat: '<path d="M2 18h20v2H2z"/><path d="M4 18v-3a8 8 0 0 1 16 0v3"/><path d="M10 7V4h4v3"/>',
  report: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 17v-3M12 17v-6M16 17v-4"/>',
  wa: '<path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 20.5l1.6-5.4A8.5 8.5 0 1 1 21 11.5z"/><path d="M9 9.5c.5 2 2 3.5 4 4.3l1.2-1.1 2 1-.6 1.6c-3.4.2-7-3.4-6.8-6.8l1.6-.6 1 2z"/>',
};
const I = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;
const LOGO = `<svg class="mark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0b2545"/><path d="M9 13l4.2 14L18 15.5 22.8 27 27 13" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="31" cy="12" r="2.6" fill="#14b8a6"/></svg>`;
const brand = (sub = "") => `<div class="brand">${LOGO}<div><b>WorkTranslate</b>${sub ? `<small>${esc(sub)}</small>` : ""}</div></div>`;

const isNet = m => navigator.onLine === false || /fetch|network|timeout|load failed/i.test(m);
const errHe = e => { const m = String(e?.message || e || ""); return isNet(m) ? "אין חיבור כרגע. בדוק את האינטרנט ונסה שוב" : /[א-ת]/.test(m) ? m : "הפעולה לא הצליחה. נסה שוב"; };
const errW = e => isNet(String(e?.message || e || "")) ? t("offline") : t("failed");
addEventListener("unhandledrejection", e => { const m = String(e.reason?.message || e.reason || ""); if (/AbortError|play\(\)|ResizeObserver/i.test(m + (e.reason?.name || "")) || Date.now() - (window._errAt || 0) < 5000) return; window._errAt = Date.now(); if ($(".wapp")) toast(errW(e.reason), true); else if ($(".shell")) toast(errHe(e.reason), true); });

/* ---------- תרגום (דרך המנהל המחובר) ---------- */
async function ai(action, body) {
  const call = sb.functions.invoke("ai", { body: { action, ...body } });
  const to = new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 45000));
  const { data, error } = await Promise.race([call, to]);
  if (error) throw error; if (data?.error) throw new Error(data.error); return data;
}
// מילון העסק: מונחים שהמנהל תיקן, נשלחים עם כל תרגום
const gloss = () => (M.cfg?.glossary || []).filter(g => g?.term);
const SCRIPTS = { he: "Hebrew", yi: "Hebrew", ar: "Arabic", fa: "Arabic", ur: "Arabic", ps: "Arabic", ru: "Cyrillic", uk: "Cyrillic", bg: "Cyrillic", be: "Cyrillic", kk: "Cyrillic", mn: "Cyrillic", th: "Thai", hi: "Devanagari", ne: "Devanagari", mr: "Devanagari", am: "Ethiopic", ti: "Ethiopic", el: "Greek", ka: "Georgian", hy: "Armenian", bn: "Bengali", ta: "Tamil", te: "Telugu", my: "Myanmar", km: "Khmer", lo: "Lao", si: "Sinhala", ko: "Hangul", zh: "Han" };
const LATIN = "en es fr de it pt nl pl ro hu cs sk sv no da fi tr vi id ms tl fil sw ha yo so zu af sq hr sl et lv lt is ga ca eu".split(" ");
function inScript(text, lang) { const sc = SCRIPTS[lang] || (LATIN.includes(lang) ? "Latin" : null), all = String(text || "").match(/\p{L}/gu) || []; if (!sc || !all.length) return true;
  return (String(text).match(new RegExp(`\\p{Script=${sc}}`, "gu")) || []).length / all.length >= .5; }
const plain = x => String(x || "").replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
// תרגום שחזר בשפה אחרת נשלח שוב, ואם גם אז הוא לא נכון הוא לא נשמר ולא מגיע לעובד
async function aiTr(body) {
  const want = body.targets || [], src = String(body.text || ""), long = src.split(/\s+/).length >= 3 && !/https?:/.test(src), wrong = tr => want.filter(l => tr?.[l] && !inScript(tr[l], l) && (plain(tr[l]) !== plain(src) || long));
  const res = await ai("translate", body), w = wrong(res?.translations); if (!w.length) return res; const tr = { ...res.translations };
  try { const r2 = await ai("translate", { ...body, targets: w, context: `Write each translation only in its target language (${w.join(", ")}), in its own script.` }); w.forEach(l => { tr[l] = r2?.translations?.[l]; }); } catch { w.forEach(l => delete tr[l]); }
  wrong(tr).forEach(l => delete tr[l]); return { ...res, translations: tr };
}
const only = l => `The speaker speaks ONLY ${l === "he" ? "Hebrew" : langName(l)} (${l}). Transcribe exactly what was said, word for word, in that language only, in its normal script. Never translate and never output any other language, even if a word sounds similar to another language. If there is no clear speech, return an empty transcript and do not guess.`;
// תמלול נעול על שפת הדובר, עם תרגום. טקסט בכתב של שפה אחרת הוא רעש שהמנוע ניחש
async function hear(blob, lang, targets = []) {
  const wav = /wav/.test(blob.type) ? blob : await toWav(blob).catch(() => blob), data = await toB64(wav); let text = "", tr = {}, err = null;
  for (let n = 0; n < 2; n++) { try { const x = await ai("voice", { mime: (wav.type || "audio/webm").split(";")[0], data, targets, src_hint: lang, lang, force_lang: lang, context: only(lang), glossary: gloss() }); err = null; text = (x?.transcript || "").trim(); tr = x?.translations || {}; if (!text || inScript(text, lang)) break; text = ""; } catch (e) { err = e; } }
  if (err) throw err; if (!text) return { text: "", tr: {} }; const out = {}; targets.forEach(l => { if (l === lang) out[l] = text; else if (tr[l] && inScript(tr[l], l)) out[l] = tr[l]; });
  const miss = targets.filter(l => !out[l]); if (miss.length) { try { Object.assign(out, (await aiTr({ text, targets: miss, src_hint: lang, glossary: gloss() }))?.translations || {}); } catch (e) { console.warn(e); } }
  return { text, tr: out };
}
async function trTo(text, langs, silent) {
  const targets = [...new Set(langs.filter(l => l && l !== "he"))];
  if (!targets.length || !text.trim()) return {};
  try { const r = await aiTr({ text, targets, src_hint: "he", glossary: gloss() }); const o = {}; targets.forEach(l => { const v = r?.translations?.[l]; if (v) o[l] = v; }); return o; }
  catch (e) { if (!silent) toast("התרגום לא הצליח כרגע. ההודעה נשמרה בעברית ותתורגם שוב בהמשך", true); return {}; }
}

/* ---------- קול, תמונות והתראות ---------- */
const extOf = type => /wav/.test(type) ? "wav" : /mp4|m4a|aac/.test(type) ? "m4a" : /ogg/.test(type) ? "ogg" : /jpeg/.test(type) ? "jpg" : /png/.test(type) ? "png" : "webm";
const toB64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
// ממיר הקלטה ל-WAV מונו 16kHz — פורמט שהבינה המלאכותית מבינה תמיד ושכל טלפון מנגן
async function toWav(blob) {
  const ac = new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ac.decodeAudioData(await blob.arrayBuffer()); ac.close?.();
  const rate = 16000, len = Math.ceil(buf.duration * rate);
  const off = new OfflineAudioContext(1, len, rate); const src = off.createBufferSource(); src.buffer = buf; src.connect(off.destination); src.start();
  const pcm = levelPcm((await off.startRendering()).getChannelData(0));
  const dv = new DataView(new ArrayBuffer(44 + pcm.length * 2)); const w = (o, str) => [...str].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); dv.setUint32(4, 36 + pcm.length * 2, true); w(8, "WAVE"); w(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); w(36, "data"); dv.setUint32(40, pcm.length * 2, true);
  for (let i = 0; i < pcm.length; i++) dv.setInt16(44 + i * 2, Math.max(-1, Math.min(1, pcm[i])) * 0x7fff, true);
  return new Blob([dv], { type: "audio/wav" });
}
async function upMedia(blob) {
  const type = (blob.type || "audio/webm").split(";")[0]; // השרת נותן אישור חד פעמי להעלאה, רק לעובד או למנהל שמחוברים
  const slot = ok(await sb.rpc("wt_upload_slot", { tok: K.tok || null })), path = `${new Date().toISOString().slice(0, 7)}/${slot}.${extOf(type)}`;
  const { error } = await sb.storage.from("wt-media").upload(path, blob, { contentType: type, upsert: false }); if (error) throw error;
  return sb.storage.from("wt-media").getPublicUrl(path).data.publicUrl;
}
const ping = (kind, id) => { if (id) sb.functions.invoke("ai", { body: { action: "push", kind, id } }).catch(() => {}); };
// הגברה אוטומטית של קול חלש, בלי לעוות קול חזק
function boostMic(raw) { try { const ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume?.().catch?.(() => {});
  const src = ac.createMediaStreamSource(raw), hp = ac.createBiquadFilter(), g = ac.createGain(), lim = ac.createDynamicsCompressor(), out = ac.createMediaStreamDestination(), an = ac.createAnalyser(); hp.type = "highpass"; hp.frequency.value = 80; g.gain.value = 3; an.fftSize = 2048; lim.threshold.value = -8; lim.ratio.value = 20; lim.attack.value = .002; lim.release.value = .15;
  src.connect(hp); hp.connect(an); hp.connect(g); g.connect(lim); lim.connect(out); const buf = new Float32Array(2048); let noise = .001, gain = 3; const o = { stream: out.stream, level: 0, ok: () => ac.state === "running" };
  const iv = setInterval(() => { an.getFloatTimeDomainData(buf); let e = 0; for (const x of buf) e += x * x; const rms = Math.sqrt(e / buf.length); o.level = Math.min(1, rms * gain * 5); if (rms < noise * 2.5 || rms < .0012) { if (rms > 1e-6) noise = Math.max(.0003, Math.min(.02, noise * .95 + rms * .05)); return; }
    noise = Math.min(.02, noise * 1.01); const want = Math.max(1, Math.min(7, .11 / rms)); gain += (want - gain) * (want < gain ? .5 : .25); g.gain.setTargetAtTime(gain, ac.currentTime, .04); }, 80);
  o.stop = () => { clearInterval(iv); ac.close?.().catch?.(() => {}); }; return o; } catch { return null; } }
async function openMic() { const raw = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }), b = boostMic(raw); if (b && !b.ok()) await new Promise(r => setTimeout(r, 300));
  const use = b?.ok(); if (b && !use) b.stop(); return { stream: use ? b.stream : raw, level: () => use ? b.level : 0, stop: () => { raw.getTracks().forEach(x => x.stop()); if (use) b.stop(); } }; }
function levelPcm(pcm) { const a = [], st = Math.max(1, Math.floor(pcm.length / 8000)); for (let i = 0; i < pcm.length; i += st) a.push(Math.abs(pcm[i])); a.sort((x, y) => x - y); const top = a[Math.floor(a.length * .99)] || 0; if (top < .0015) return pcm; const g = Math.min(15, .7 / top); return g <= 1.05 ? pcm : pcm.map(x => Math.max(-1, Math.min(1, x * g))); }
// הקלטה או הכתבה פעילה, או טקסט שעוד לא נשלח: לא מציירים את המסך מחדש
const busyInput = () => !!(REC.r || MD.r || WDICT.r || MD.busy);
const REC = { r: null };
async function recToggle(btn, onDone, msgs) {
  if (REC.wait) return; if (REC.r) { REC.r.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast(msgs.noMic, true);
  let mic; REC.wait = true; try { mic = await openMic(); } catch { return toast(msgs.noMic, true); } finally { REC.wait = false; } const stream = mic.stream;
  const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(m => MediaRecorder.isTypeSupported?.(m)) || "";
  const r = new MediaRecorder(stream, mime ? { mimeType: mime } : {}); const ch = []; REC.r = r; REC.btn = btn; const t0 = Date.now();
  btn.classList.add("rec"); btn.dataset.t = "0:00"; btn.title = msgs.stop;
  const tick = setInterval(() => { const sec = Math.floor((Date.now() - t0) / 1000); btn.dataset.t = Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); btn.style.setProperty("--lv", mic.level().toFixed(2)); if (sec >= 120 && r.state !== "inactive") r.stop(); }, 150);
  r.ondataavailable = e => { if (e.data.size) ch.push(e.data); };
  r.onstop = () => { clearInterval(tick); mic.stop(); btn.style.removeProperty("--lv"); REC.r = null; REC.btn = null; btn.classList.remove("rec"); btn.title = msgs.rec;
    const blob = new Blob(ch, { type: (r.mimeType || mime || "audio/webm").split(";")[0] }); if (Date.now() - t0 < 800 || blob.size < 500) return;
    toWav(blob).then(onDone, () => onDone(blob)); };
  r.start(250);
}
// מתמלל: מקליטים, והבינה המלאכותית כותבת את הדיבור בתיבת הטקסט (אצל המנהל)
async function dictInto(ta, blob, lang) {
  const ph = ta.placeholder; ta.disabled = true; ta.placeholder = "מתמלל…";
  try { const { text } = await hear(blob, lang);
    if (!text) toast("לא נקלט דיבור. כדאי לנסות שוב, קרוב יותר למיקרופון", true);
    else ta.value = (ta.value.trim() ? ta.value.trim() + " " : "") + text;
  } catch { toast("התמלול לא הצליח כרגע. כדאי לנסות שוב", true); }
  ta.disabled = false; ta.placeholder = ph; ta.dispatchEvent(new Event("input")); ta.focus();
}
// מתמלל אצל המנהל: הדיבור נכתב בתיבה תוך כדי דיבור, נעול על עברית בלבד. אם המכשיר לא תומך, מקליטים ומתמללים בשרת
const MD = { r: null }, WDICT = { r: null };
const isPhone = () => /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const srBlocked = () => Date.now() - (+ls.get("wt_dict_at", 0) || 0) < 864e5;
// בטלפון אותו משפט חוזר כמה פעמים, כל פעם ארוך יותר — שומרים רק את הגרסה האחרונה
function mergeSpeech(results) { const norm = x => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), out = [];
  for (const x of results) { const s = (x[0]?.transcript || "").trim(); if (!s) continue; const p = out[out.length - 1], a = norm(s), b = p && norm(p);
    if (p && (a === b || a.startsWith(b + " ") || (isPhone() && a.startsWith(b)))) out[out.length - 1] = s; else if (p && isPhone() && (b.startsWith(a + " ") || b.endsWith(" " + a))) continue; else out.push(s); } return out.join(" "); }
// זיהוי דיבור רציף: הפסקה בדיבור לא מוחקת את מה שכבר נאמר
function speechWriter(box, btn, ta, lang, { onEnd, onFail, onDenied }) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, phone = isPhone(), r = new SR(); r.lang = lang; r.continuous = !phone; r.interimResults = true; const base = ta.value.trim() ? ta.value.trim() + " " : ""; let kept = "", live = "", got = false, empty = 0, over = false;
  const all = () => [kept, live].filter(Boolean).join(" "), end = f => { if (over) return; over = true; if (box.r === r) box.r = null; btn.classList.remove("rec"); f?.(base, all()); };
  r.onresult = e => { if (over) return; const s = mergeSpeech([...e.results]); if (!s) return; got = true; empty = 0; live = s; ta.value = base + all(); ta.dispatchEvent(new Event("input")); };
  r.onerror = e => { if (over || e.error === "no-speech" || e.error === "aborted") return; if (e.error === "not-allowed") { end(onDenied); return; } if (!got) end(onFail && (() => onFail(e.error))); };
  r.onend = () => { if (over) return; if (live) { kept = all(); live = ""; } else empty++; if (box.r === r) { if (!got && empty >= 2 && onFail) return end(() => onFail("silent")); setTimeout(() => { if (box.r !== r) return end(onEnd); try { r.start(); } catch { end(onEnd); } }, phone ? 60 : 0); return; } end(onEnd); };
  r.start(); box.r = r; btn.classList.add("rec"); btn.dataset.t = "";
}
function mgrDict(btn, ta) {
  if (MD.r) { const r = MD.r; MD.r = null; try { r.stop(); } catch {} return; }
  if (MD.busy) return; const noMic = "המיקרופון אינו זמין. יש לאשר גישה למיקרופון בדפדפן.", SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const server = () => recToggle(btn, blob => dictInto(ta, blob, "he"), { noMic, rec: "מתמלל", stop: "עצירה ותמלול" });
  if (REC.r || !SR || srBlocked()) return server(); let rec = null, dead = false;
  const drop = () => { dead = true; if (rec) { try { rec.mr.stop(); } catch {} rec.mic.stop(); rec = null; } };
  try { speechWriter(MD, btn, ta, "he-IL", { onDenied: () => { drop(); toast(noMic, true); },
    onFail: why => { drop(); if (why !== "silent") ls.set("wt_dict_at", Date.now()); else toast("עובר להקלטה. מדברים, ולחיצה נוספת עוצרת וכותבת"); setTimeout(server, 250); },
    onEnd: async (base, live) => { if (!rec) { dead = true; ta.focus(); return; } const R = rec; rec = null; MD.busy = true; await new Promise(res => { R.mr.onstop = res; try { R.mr.stop(); } catch { res(); } }); R.mic.stop();
      if (Date.now() - R.t0 > 900) { btn.disabled = true; ta.readOnly = true; ta.classList.add("refining"); try { const { text } = await hear(new Blob(R.ch, { type: (R.mr.mimeType || "audio/webm").split(";")[0] }), "he"); if (text && ta.value.trim() === (base + live).trim()) { ta.value = base + text; ta.dispatchEvent(new Event("input")); } } catch {} btn.disabled = false; ta.readOnly = false; ta.classList.remove("refining"); }
      MD.busy = false; ta.focus(); } }); } catch { MD.r = null; btn.classList.remove("rec"); return server(); }
  toast("מדברים עכשיו. לחיצה נוספת עוצרת");
  // במחשב מקליטים במקביל כדי לדייק בסוף. בטלפון רק אחד יכול להשתמש במיקרופון
  if (!isPhone()) openMic().then(mic => { if (dead || !MD.r) return mic.stop(); const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(m => window.MediaRecorder?.isTypeSupported?.(m)) || "", mr = new MediaRecorder(mic.stream, mime ? { mimeType: mime } : {}), ch = []; mr.ondataavailable = e => e.data.size && ch.push(e.data); mr.start(250); rec = { mr, mic, ch, t0: Date.now() }; }).catch(() => {});
}
// מתמלל אצל העובד: זיהוי הדיבור של הטלפון עצמו, בשפה של העובד
function workerDict(btn, ta) {
  if (WDICT.r) { const r0 = WDICT.r; WDICT.r = null; try { r0.stop(); } catch {} return; }
  if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) return toast(t("dictNo"), true);
  try { speechWriter(WDICT, btn, ta, wLang, { onEnd: () => ta.focus(), onFail: () => toast(t("dictNo"), true), onDenied: () => toast(t("noMic"), true) }); toast(t("speakNow")); } catch { WDICT.r = null; btn.classList.remove("rec"); toast(t("dictNo"), true); }
}
// הקראה בקול בשפת העובד (קול של הטלפון); לחיצה שנייה עוצרת
function say(text, lang) {
  if (!("speechSynthesis" in window) || !text) return toast(t("noVoice"), true);
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; const v = speechSynthesis.getVoices().find(x => { const l = x.lang.toLowerCase(); return l.startsWith(lang) || (lang === "he" && l.startsWith("iw")); }); if (v) u.voice = v;
  else if (speechSynthesis.getVoices().length) toast(t("noVoice"), true);
  speechSynthesis.speak(u);
}
const safeUrl = u => /^https?:/i.test(String(u || "").trim()) ? String(u).trim() : "", geo = m => `${+m.lat || 0},${+m.lng || 0}`;
const mediaHtml = m => `${m?.img ? `<a class="mimg" href="${esc(safeUrl(m.img))}" target="_blank" rel="noopener"><img src="${esc(safeUrl(m.img))}" loading="lazy" alt=""></a>` : ""}${m?.audio ? `<audio class="maud" controls preload="none" src="${esc(safeUrl(m.audio))}"></audio>` : ""}`;
// עורך תמונה: צילום או בחירה, סימון בעט אדום או בעיגול, ושליחה
function photoSheet(L, onSend) {
  sheet(esc(L.title), `<input type="file" id="pf" accept="image/*" hidden>
    <div class="ped"><canvas id="pcv" hidden></canvas><button class="btn wide big" id="pick">${I("camera")} ${esc(L.pick)}</button></div>
    <div class="seg ptools" id="ptl" hidden><button class="on" data-m="pen" title="${esc(L.pen)}">${I("pen")}<span>${esc(L.pen)}</span></button><button data-m="circle" title="${esc(L.circle)}">${I("circle")}<span>${esc(L.circle)}</span></button><button data-m="undo" title="${esc(L.undo)}">${I("undo")}<span>${esc(L.undo)}</span></button></div>
    <textarea id="pcap" rows="2" dir="auto" placeholder="${esc(L.cap)}"></textarea>
    <div class="sfoot"><button class="btn pri" id="psd" disabled>${I("send")} ${esc(L.send)}</button></div>`, (o, close) => {
    const cv = $("#pcv", o), cx = cv.getContext("2d"); let img = null, mode = "pen", shapes = [], cur = null;
    $("#pick", o).onclick = () => $("#pf", o).click();
    $("#pf", o).onchange = e => { const f = e.target.files[0]; if (!f) return; const im = new Image();
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)); cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); img = im; shapes = [];
        cv.hidden = false; $("#ptl", o).hidden = false; $("#psd", o).disabled = false; $("#pick", o).innerHTML = `${I("camera")} ${esc(L.again)}`; $("#pick", o).classList.remove("big"); draw(); };
      im.src = URL.createObjectURL(f); };
    function draw() { if (!img) return; cx.drawImage(img, 0, 0, cv.width, cv.height); cx.lineWidth = Math.max(5, cv.width / 150); cx.strokeStyle = "#ef4444"; cx.lineCap = "round"; cx.lineJoin = "round";
      [...shapes, cur].filter(Boolean).forEach(sh => { cx.beginPath();
        if (sh.t === "pen") sh.p.forEach(([x, y], i) => i ? cx.lineTo(x, y) : cx.moveTo(x, y));
        else { const [a, b] = sh.p; cx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2 + 1, Math.abs(b[1] - a[1]) / 2 + 1, 0, 0, Math.PI * 2); }
        cx.stroke(); }); }
    const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    cv.onpointerdown = e => { if (!img) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pt(e); cur = { t: mode, p: mode === "pen" ? [p] : [p, p] }; };
    cv.onpointermove = e => { if (!cur) return; const p = pt(e); if (cur.t === "pen") cur.p.push(p); else cur.p[1] = p; draw(); };
    cv.onpointerup = cv.onpointercancel = () => { if (cur) { shapes.push(cur); cur = null; draw(); } };
    $$("#ptl button", o).forEach(b => b.onclick = () => { if (b.dataset.m === "undo") { shapes.pop(); draw(); return; } mode = b.dataset.m; $$("#ptl button", o).forEach(x => x.classList.toggle("on", x === b)); });
    $("#psd", o).onclick = () => { if (!img) return; $("#psd", o).disabled = true; $("#psd", o).innerHTML = `<span class="sp"></span>`;
      cv.toBlob(async blob => { try { await onSend(blob, $("#pcap", o).value.trim()); close(); } catch (e) { toast(errHe(e), true); $("#psd", o).disabled = false; $("#psd", o).innerHTML = `${I("send")} ${esc(L.send)}`; } }, "image/jpeg", 0.85); };
  });
}
const u8key = k => { k = k.replace(/-/g, "+").replace(/_/g, "/"); while (k.length % 4) k += "="; return Uint8Array.from(atob(k), c => c.charCodeAt(0)); };
const pushAble = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function pushOn(save) {
  if (!pushAble()) return "unsupported";
  const perm = await Notification.requestPermission(); if (perm !== "granted") return "denied";
  const reg = await navigator.serviceWorker.ready; let sub = await reg.pushManager.getSubscription();
  if (!sub) { const { data, error } = await sb.functions.invoke("ai", { body: { action: "vapid" } }); if (error || !data?.key) throw error || new Error("push");
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8key(data.key) }); }
  await save(sub.toJSON()); return "ok";
}
const pushState = () => !pushAble() ? "unsupported" : Notification.permission;

/* ======================================================================
   טקסטים לעובד — באנגלית; המנהל מתרגם פעם אחת לכל שפה ושומר לכולם
   ====================================================================== */
const W = {
  welcome: "Welcome", joinTitle: "Join your workplace", code: "Invitation code (6 digits)", yourName: "Your name", yourLang: "Your language",
  join: "Join", badCode: "Code not found. Ask your manager for a new code.", home: "Home", msgs: "Messages", tasks: "Tasks", docs: "Documents",
  clockIn: "Start work", clockOut: "End work", atWork: "At work since", notAtWork: "You are not clocked in", locating: "Getting location…",
  noLoc: "Location not available — saved without location", saved: "Saved", sos: "Emergency", sosAsk: "Send an emergency alert to your manager?",
  sosSent: "Emergency alert sent. Your manager was notified.", yes: "Yes, send", cancel: "Cancel", write: "Write a message…", send: "Send",
  noMsgs: "No messages yet. Write to your manager in your own language.", fromMgr: "Manager", announce: "Announcement",
  noTasks: "No tasks for today", done: "Done", markDone: "Mark as done", doneOk: "Done. Your manager can see it.",
  noDocs: "No documents yet", sign: "I have read and understood", signed: "Signed", signName: "Type your full name to sign",
  procedure: "Procedure", document: "Document", needSign: "Waiting for your signature", lang: "Language", myHours: "Recent days",
  translatedFrom: "Translated from Hebrew", original: "Show original", hello: "Hello", logout: "Leave this workplace", leaveAsk: "Leave this workplace on this phone?",
  install: "Add to home screen", offline: "No internet connection", due: "Due", today: "Today", status: "Status", hours: "hours",
  forms: "Forms", submit: "Send", sentOk: "Sent. Thank you.", yesA: "Yes", noA: "No", required: "Please fill in all required fields", sentToday: "Sent today", noForms: "No forms",
  listen: "Listen", nu: "I didn't understand", nuText: "I didn't understand this message. Please explain more simply.", nuSent: "I didn't understand a message", nuOk: "Your manager was told. You will get a simpler message.", noVoice: "There is no voice for your language on this phone",
  dict: "Dictate: speak and the text is written for you", dictNo: "Dictation is not supported on this phone", speakNow: "Speak now…",
  rec: "Record a voice message", stopRec: "Stop and send", noMic: "The microphone is not available", voiceMsg: "Voice message", sending: "Sending…",
  photo: "Send a photo", pickPhoto: "Take or choose a photo", again: "Choose another photo", pen: "Draw", circle: "Circle", undo: "Undo", caption: "Add a few words (optional)",
  failed: "Something went wrong. Please try again.",
  notifOn: "Turn on notifications", notifOk: "Notifications are on", notifNo: "Notifications were not allowed", safety: "Safety training", mustRead: "Please read and confirm",
  leave: "Ask for time off", fromDay: "From", toDay: "Until", why: "Reason (optional)", fault: "Report a problem", faultWhat: "What is broken or not safe?", danger: "People are in danger", photoOpt: "Photo (optional)",
  myShifts: "My shifts", dayOff: "Day off", validTo: "Document valid until", expired: "Document expired on", ...(window.W_EXTRA || {}),
};
const WV = Object.keys(W).length + ":" + JSON.stringify(W).length;
let WT = W, wLang = "en";
const t = k => WT[k] ?? W[k] ?? k;
// שתי הודעות התקלה מוכנות מראש, כי בלי חיבור אי אפשר להביא תרגום
const WERR = Object.fromEntries(Object.entries({
  he: "אין חיבור לאינטרנט|משהו השתבש. נסה שוב.", ar: "لا يوجد اتصال بالإنترنت|حدث خطأ ما. حاول مرة أخرى.", ru: "Нет подключения к интернету|Что-то пошло не так. Попробуйте ещё раз.", uk: "Немає підключення до інтернету|Щось пішло не так. Спробуйте ще раз.",
  th: "ไม่มีการเชื่อมต่ออินเทอร์เน็ต|เกิดข้อผิดพลาด ลองอีกครั้ง", zh: "没有网络连接|出了点问题，请重试。", hi: "इंटरनेट कनेक्शन नहीं है|कुछ गड़बड़ हो गई। फिर से कोशिश करें।", es: "Sin conexión a internet|Algo salió mal. Inténtalo de nuevo.", fr: "Pas de connexion internet|Un problème est survenu. Réessayez.",
  ro: "Nu există conexiune la internet|Ceva nu a mers. Încearcă din nou.", tr: "İnternet bağlantısı yok|Bir sorun oluştu. Tekrar deneyin.", tl: "Walang koneksyon sa internet|May nangyaring mali. Subukan ulit." }).map(([l, s]) => { const [offline, failed] = s.split("|"); return [l, { offline, failed }]; }));
// מיידי, בלי רשת: מה ששמור במכשיר מהפעם הקודמת
function uiNow(lang) { wLang = lang; document.documentElement.lang = lang; document.documentElement.dir = RTL.includes(lang) ? "rtl" : "ltr"; const c = ls.get("wtui_" + lang); WT = lang === "en" ? W : { ...W, ...(WERR[lang] || {}), ...(c?.s || {}) }; return c; }
async function loadWorkerUi(lang) {
  const c = uiNow(lang); if (K.me) ls.set("wt_ulang", lang); if (lang === "en" || c?.v === WV) return;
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
  const { data, error } = await sb.auth.getSession(); if (!data.session && error && isNet(String(error.message || error))) throw error; // בלי חיבור: לא מציגים מסך כניסה
  if (data.session && (q.has("reset") || location.hash.includes("type=recovery"))) return mgrLogin("newpw");
  if (data.session) { if (location.hash.includes("access_token")) history.replaceState(null, "", APP); return mgrStart(); }
  if (q.has("mgr")) return mgrLogin();
  chooser();
}
const split = inner => `<div class="split"><aside class="sbrand"><div class="sbrand-in">${brand()}<h1>שפה אחת לניהול.<br>כל עובד בשפה שלו.</h1>
  <p>הודעות, משימות, נהלים, נוכחות וקריאות חירום. אתה כותב בעברית, והמערכת מעבירה לכל עובד בשפה שלו.</p>
  <ul><li>${I("check")}יותר מ־70 שפות</li><li>${I("check")}חתימה דיגיטלית על נהלים</li><li>${I("check")}נוכחות עם מיקום</li></ul></div></aside><section class="sform">${inner}</section></div>`;
function chooser() {
  document.documentElement.dir = "rtl"; document.documentElement.lang = "he";
  app().innerHTML = split(`<div class="fcard"><h2>כניסה למערכת</h2><p class="muted">בחר איך אתה נכנס</p>
    <button class="choice" id="imMgr"><span class="ci">${I("briefcase")}</span><span><b>מנהל או בעל עסק</b><small>ניהול עובדים, הודעות, משימות ונוכחות</small></span>${I("chev", "end")}</button>
    <button class="choice" id="imW"><span class="ci">${I("user")}</span><span><b>עובד · Worker</b><small>Join with an invitation code</small></span>${I("chev", "end")}</button>
    <a class="lnk" href="landing.html">${I("globe")} על WorkTranslate</a></div>`);
  $("#imMgr").onclick = () => mgrLogin("in"); $("#imW").onclick = () => workerJoin("");
}

/* ======================================================================
   מנהל
   ====================================================================== */
const M = { co: null, me: null, workers: [], view: "home", chatW: null, sub: null };
// כניסת מנהלים: מייל וסיסמה (בלי מייל אישור, כך שזה עובד לכל לקוח)
function mgrLogin(mode = "in") {
  document.documentElement.dir = "rtl";
  const T0 = { in: "כניסת מנהלים", up: "פתיחת חשבון מנהל", reset: "איפוס סיסמה", newpw: "בחירת סיסמה חדשה" }[mode];
  const sub = { in: "נכנסים עם המייל והסיסמה שבחרת.", up: "בוחרים מייל וסיסמה. אין צורך לאשר שום מייל.", reset: "נשלח אליך מייל עם קישור לבחירת סיסמה חדשה.", newpw: "מקלידים סיסמה חדשה, לפחות 6 תווים." }[mode];
  app().innerHTML = split(`<div class="fcard"><h2>${T0}</h2><p class="muted">${sub}</p>
    ${mode === "in" || mode === "up" ? `<div class="segtab"><button class="${mode === "in" ? "on" : ""}" id="tIn">כניסה</button><button class="${mode === "up" ? "on" : ""}" id="tUp">חשבון חדש</button></div>` : ""}
    ${mode !== "newpw" ? `<label>כתובת מייל<input id="em" type="email" dir="ltr" autocomplete="email" placeholder="name@company.co.il" value="${esc(ls.get("wt_em", ""))}"></label>` : ""}
    ${mode !== "reset" ? `<label>${mode === "in" ? "סיסמה" : "סיסמה (לפחות 6 תווים)"}<span class="pwrow"><input id="pw" type="password" dir="ltr" autocomplete="${mode === "in" ? "current-password" : "new-password"}"><button type="button" class="btn icon ghost" id="eye" title="הצגת הסיסמה">${I("eye")}</button></span></label>` : ""}
    ${mode === "up" || mode === "newpw" ? `<label>הסיסמה שוב<input id="pw2" type="password" dir="ltr" autocomplete="new-password"></label>` : ""}
    <button class="btn pri wide" id="go">${{ in: "כניסה", up: "פתיחת חשבון", reset: "שליחת קישור לאיפוס", newpw: "שמירת הסיסמה" }[mode]}</button>
    ${mode === "in" ? `<button class="btn ghost wide" id="fp">שכחתי סיסמה</button>` : ""}
    ${mode === "reset" ? `<button class="btn ghost wide" id="bin">${I("back")} חזרה לכניסה</button>` : mode !== "newpw" ? `<button class="btn ghost wide" id="back">${I("back")} חזרה</button>` : ""}</div>`);
  $("#back") && ($("#back").onclick = chooser); $("#bin") && ($("#bin").onclick = () => mgrLogin("in"));
  $("#tIn") && ($("#tIn").onclick = () => mgrLogin("in")); $("#tUp") && ($("#tUp").onclick = () => mgrLogin("up")); $("#fp") && ($("#fp").onclick = () => mgrLogin("reset"));
  $("#eye") && ($("#eye").onclick = () => { const x = $("#pw"); x.type = x.type === "password" ? "text" : "password"; });
  const go = $("#go"); const enter = e => { if (e.key === "Enter") go.click(); }; $$("input", app()).forEach(x => x.onkeydown = enter);
  go.onclick = async () => {
    const em = $("#em")?.value.trim(), pw = $("#pw")?.value || "", pw2 = $("#pw2")?.value;
    if (mode !== "newpw" && !/\S+@\S+\.\S+/.test(em)) return toast("כתובת המייל אינה תקינה", true);
    if (mode !== "reset" && pw.length < 6) return toast("הסיסמה צריכה להיות לפחות 6 תווים", true);
    if ((mode === "up" || mode === "newpw") && pw !== pw2) return toast("שתי הסיסמאות אינן זהות", true);
    if (em) ls.set("wt_em", em); go.disabled = true;
    try {
      if (mode === "in") { ok(await sb.auth.signInWithPassword({ email: em, password: pw })); return mgrStart(); }
      if (mode === "up") { const d = ok(await sb.auth.signUp({ email: em, password: pw }));
        if (!d.session) { try { ok(await sb.auth.signInWithPassword({ email: em, password: pw })); return mgrStart(); } catch { go.disabled = false; return toast("החשבון נפתח, אבל נדרש אישור במייל. אפשר לפנות אלינו לעזרה", true); } }
        return mgrStart(); }
      if (mode === "reset") { ok(await sb.auth.resetPasswordForEmail(em, { redirectTo: APP + "?mgr&reset" })); toast("אם המייל רשום אצלנו, נשלח אליו קישור. אם לא הגיע, אפשר לפנות אלינו"); go.disabled = false; return; }
      if (mode === "newpw") { ok(await sb.auth.updateUser({ password: pw })); toast("הסיסמה נשמרה"); history.replaceState(null, "", APP); return mgrStart(); }
    } catch (e) { go.disabled = false; const m = String(e.message || "");
      toast(/Invalid login/i.test(m) ? "המייל או הסיסמה שגויים" : /already registered|already exists/i.test(m) ? "המייל הזה כבר רשום. אפשר להיכנס, או ללחוץ \"שכחתי סיסמה\"" : /rate limit/i.test(m) ? "יותר מדי ניסיונות. כדאי לנסות שוב בעוד כמה דקות" : errHe(e), true); }
  };
}
async function mgrStart() {
  document.documentElement.dir = "rtl"; document.documentElement.lang = "he";
  const { data: { user }, error: ue } = await sb.auth.getUser(); if (!user && ue && (isNet(String(ue.message || ue)) || ue.status >= 500)) throw ue; if (!user) return mgrLogin(); M.me = user;
  const mine = ok(await sb.from("wt_managers").select("company_id,name,role,wt_companies(id,name,mgr_code,plan,config,paid_until,rem,plan_max)").eq("user_id", user.id));
  if (!mine.length) return mgrSetup();
  const pick = ls.get("wt_co"); const row = mine.find(r => r.company_id === pick) || mine[0];
  M.co = row.wt_companies; M.role = row.role; M.myName = row.name; M.all = mine; M.cfg = M.co.config || {};
  try { M.admin = !!ok(await sb.rpc("wt_is_admin")); } catch { M.admin = false; } applyBrand(M.cfg);
  M.site = ls.get("wt_site_" + M.co.id, ""); await Promise.all([loadWorkers(), loadPlan()]); subscribeMgr(); mgrRender(); backfill(); if (pushState() === "granted") mgrPush(false);
}
// השלמת תרגומים חסרים (עובד חדש או עובד שהחליף שפה) — רץ ברקע אצל המנהל
async function mgrPush(say) {
  try { const r = await pushOn(sub => sb.from("wt_push").upsert({ endpoint: sub.endpoint, sub, company_id: M.co.id, user_id: M.me.id, worker_id: null, lang: "he" }).then(ok));
    if (say) toast({ ok: "ההתראות פעילות במכשיר הזה", denied: "הדפדפן לא אישר התראות. אפשר לאשר בהגדרות האתר בדפדפן", unsupported: "הדפדפן הזה אינו תומך בהתראות" }[r], r !== "ok"); if (say) mgrRender(true); }
  catch (e) { if (say) console.warn(e), toast("לא הצלחתי להפעיל התראות. " + errHe(e), true); }
}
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
    await translateCfg();
  } catch (e) { console.warn("backfill", e); }
}
function mgrSetup() {
  app().innerHTML = split(`<div class="fcard"><h2>הגדרת העסק</h2><p class="muted">פותחים עסק חדש, או מצטרפים כמנהל לעסק קיים.</p>
    <div class="seg"><button class="on" data-t="new">עסק חדש</button><button data-t="join">הצטרפות כמנהל</button></div>
    <div id="sNew"><label>שם העסק<input id="cn" placeholder="לדוגמה: פרדסי השרון בע״מ"></label><label>השם שלך<input id="mn"></label><button class="btn pri wide" id="mk">יצירת העסק</button></div>
    <div id="sJoin" hidden><label>קוד מנהלים (מבעל העסק)<input id="mc" dir="ltr"></label><label>השם שלך<input id="mn2"></label><button class="btn pri wide" id="jn">הצטרפות</button></div>
    <button class="btn ghost wide" id="out">${I("logout")} יציאה</button></div>`);
  $$(".seg button").forEach(b => b.onclick = () => { $$(".seg button").forEach(x => x.classList.toggle("on", x === b)); $("#sNew").hidden = b.dataset.t !== "new"; $("#sJoin").hidden = b.dataset.t !== "join"; });
  $("#mk").onclick = async () => { const cn = $("#cn").value.trim(), mn = $("#mn").value.trim(); if (!cn || !mn) return toast("יש למלא שם עסק ושם", true);
    try { const id = ok(await sb.rpc("wt_create_company", { cname: cn, mname: mn })); ls.set("wt_co", id); mgrStart(); } catch (e) { toast(errHe(e), true); } };
  $("#jn").onclick = async () => { try { const id = ok(await sb.rpc("wt_join_manager", { code: $("#mc").value, mname: $("#mn2").value.trim() || "מנהל" })); ls.set("wt_co", id); mgrStart(); } catch (e) { toast("הקוד לא נמצא", true); } };
  $("#out").onclick = async () => { await sb.auth.signOut({ scope: "local" }); chooser(); };
}
async function loadWorkers() {
  const [ws, sites] = await Promise.all([sb.from("wt_workers").select("*").eq("company_id", M.co.id).order("created_at").then(ok), sb.from("wt_sites").select("*").eq("company_id", M.co.id).order("created_at").then(ok).catch(() => [])]);
  M.allW = ws; M.sites = sites; if (M.site && !sites.some(x => x.id === M.site)) M.site = "";
  M.workers = M.site ? ws.filter(w => w.site_id === M.site) : ws;
}
const wById = id => (M.allW || M.workers).find(w => w.id === id);
const siteName = id => (M.sites || []).find(x => x.id === id)?.name || "";
const siteOpts = sel => `<option value="">ללא אתר</option>${(M.sites || []).map(x => `<option value="${x.id}" ${x.id === sel ? "selected" : ""}>${esc(x.name)}</option>`).join("")}`;
const isPaid = () => M.co?.plan === "pro" && (!M.co.paid_until || M.co.paid_until >= today());
const tiers = () => (M.planCfg?.tiers || []).slice().sort((a, b) => (a.max ?? 1e9) - (b.max ?? 1e9));
const tierFor = n => tiers().find(t => t.max == null || n <= t.max) || tiers().slice(-1)[0];
const tierName = t => !t ? "" : t.max == null ? `מעל ${tiers().filter(x => x.max != null).slice(-1)[0]?.max ?? 0} עובדים` : `עד ${t.max} עובדים`;
const freeN = () => M.planCfg?.free_workers ?? 2;
const capNow = () => isPaid() ? (M.co.plan_max ?? Infinity) : freeN();
const activeN = () => (M.allW || M.workers || []).filter(w => w.active).length;
async function loadPlan() { try { M.planCfg = (ok(await sb.from("wt_settings").select("val").eq("key", "plan")))[0]?.val || {}; } catch { M.planCfg = {}; } }
const actLangs = () => [...new Set(M.workers.filter(w => w.active && w.lang).map(w => w.lang))];

function subscribeMgr() {
  if (M.sub) sb.removeChannel(M.sub);
  const f = `company_id=eq.${M.co.id}`;
  M.sub = sb.channel("wt-" + M.co.id)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "wt_posts", filter: f }, p => { const r = p.new;
      if (r.from_worker) { if (r.kind === "sos") sosAlert(r); else { beep(); if (!(M.view === "chat" && M.chatW === r.worker_id)) toast(`הודעה חדשה מ${r.author_name}`); } }
      refreshView(); })
    .on("postgres_changes", { event: "*", schema: "public", table: "wt_attendance", filter: f }, () => refreshView())
    .on("postgres_changes", { event: "*", schema: "public", table: "wt_tasks", filter: f }, () => refreshView())
    .subscribe(s => { if (s === "SUBSCRIBED" && M.wasUp) refreshView(true); if (s === "SUBSCRIBED") M.wasUp = true; });
  clearInterval(M.poll); M.poll = setInterval(() => { if (document.visibilityState === "visible") refreshView(true); }, 60000);
  if (!M.vis) { M.vis = true; document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && M.co) refreshView(true); }); addEventListener("online", () => M.co && refreshView(true)); }
}
let refT; function refreshView(soft) { clearTimeout(refT); refT = setTimeout(() => { if ($(".ov") || (M.view !== "chat" && (busyInput() || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || "")))) return; if (M.view === "chat") openChat(M.chatW, true); else if (!soft || ["home", "att", "msgs"].includes(M.view)) mgrRender(true); }, 400); }
function beep(sos) { try { const c = new (window.AudioContext || window.webkitAudioContext)(); const o = c.createOscillator(), g = c.createGain(); o.connect(g); g.connect(c.destination);
  o.frequency.value = sos ? 880 : 660; g.gain.value = .15; o.start(); if (sos) { [0, .3, .6, .9].forEach(x => { g.gain.setValueAtTime(.2, c.currentTime + x); g.gain.setValueAtTime(0, c.currentTime + x + .2); }); o.stop(c.currentTime + 1.2); } else o.stop(c.currentTime + .15); } catch {} }
async function sosAlert(r) {
  beep(1); const w = wById(r.worker_id); const loc = r.meta?.lat ? `https://maps.google.com/?q=${geo(r.meta)}` : "";
  const d = document.createElement("div"); d.className = "sosbar";
  d.innerHTML = `${I("alert")}<b>קריאת חירום: ${esc(r.author_name)}</b><span>${fmtT(r.created_at)}</span>${loc ? `<a href="${loc}" target="_blank" rel="noopener">${I("pin")} מיקום</a>` : ""}${w?.phone ? `<a href="tel:${esc(w.phone)}">${I("phone")} חיוג</a>` : ""}<button class="btn sm">סגירה</button>`;
  d.querySelector("button").onclick = () => d.remove(); document.body.prepend(d);
  try { if (Notification.permission === "granted") new Notification("קריאת חירום", { body: r.author_name, icon: "icon-192.png" }); } catch {}
}

const TABS0 = [["home", "home", "סקירה"], ["workers", "users", "עובדים"], ["msgs", "msg", "הודעות"], ["tasks", "tasks", "משימות"], ["docs", "doc", "נהלים"], ["att", "clock", "נוכחות"], ["ops", "briefcase", "תפעול"], ["set", "settings", "הגדרות"]];
const TITLES0 = { home: "סקירה כללית", workers: "עובדים", msgs: "הודעות", tasks: "משימות", docs: "נהלים ומסמכים", att: "נוכחות", ops: "תפעול", set: "הגדרות" };
/* ---------- התאמה ללקוח (מצב בונה) ---------- */
const MODS = { tasks: "tasks", docs: "docs", att: "attendance", ops: "ops" };
const modOn = (cfg, k) => (cfg?.modules?.[k] ?? true) !== false;
function applyBrand(cfg) { const r = document.documentElement.style; const b = cfg?.brand || {};
  if (/^#[0-9a-f]{6}$/i.test(b.color || "")) { r.setProperty("--navy", b.color); r.setProperty("--navy2", b.color); } else { r.removeProperty("--navy"); r.removeProperty("--navy2"); }
  if (/^#[0-9a-f]{6}$/i.test(b.accent || "")) { r.setProperty("--acc", b.accent); r.setProperty("--acc2", b.accent); } else { r.removeProperty("--acc"); r.removeProperty("--acc2"); } }
const lbl = (k, def) => (M.cfg?.labels?.[k] || "").trim() || def;
const TABS_ = () => { const c = M.cfg || {}; const out = TABS0.filter(([k]) => !MODS[k] || modOn(c, MODS[k])).map(([k, i, n]) => [k, i, lbl(k, n)]);
  if (modOn(c, "forms") && (c.forms || []).length) out.splice(out.length - 1, 0, ["forms", "form", lbl("forms", "טפסים")]);
  if (M.admin) out.push(["builder", "wand", "בונה"]); return out; };
const TITLE = k => ({ ...TITLES0, forms: "טפסים", builder: "בונה התאמה ללקוח" })[k] && (k === "builder" ? "בונה התאמה ללקוח" : lbl(k, { ...TITLES0, forms: "טפסים" }[k]));
function shell(main, title, actions = "") {
  const TABS = TABS_();
  const navOn = k => M.view === k || (M.view === "chat" && k === "msgs");
  return `<div class="shell"><aside class="side">${brand(M.co.name)}<nav>${TABS.map(([k, i, n]) => `<button data-v="${k}" class="${navOn(k) ? "on" : ""}">${I(i)}<span>${n}</span></button>`).join("")}</nav>
    <div class="side-foot"><button id="help2">${I("help")}<span>הוראות שימוש</span></button><div class="me">${avatar({ name: M.myName })}<div><b>${esc(M.myName || "")}</b><small>${M.role === "owner" ? "בעלים" : "מנהל"}</small></div></div></div></aside>
    <div class="body"><header class="bar">${title}<div class="acts">${actions}<button class="btn icon ghost mob" id="help" title="הוראות">${I("help")}</button></div></header>
    <main class="main" id="mv">${main}</main></div>
    <nav class="tabs">${TABS.map(([k, i, n]) => `<button data-v="${k}" class="${navOn(k) ? "on" : ""}">${I(i)}<span>${n}</span></button>`).join("")}</nav></div>`;
}
const ACTIONS = { home: `<button class="btn pri" data-go="bcast">${I("megaphone")}<span>הודעה לכולם</span></button>`, workers: `<button class="btn pri" data-go="addw">${I("plus")}<span>עובד חדש</span></button>`,
  msgs: `<button class="btn pri" data-go="bcast">${I("megaphone")}<span>הודעה לכולם</span></button>`, tasks: `<button class="btn pri" data-go="task">${I("plus")}<span>משימה</span></button>`,
  docs: `<button class="btn pri" data-go="doc">${I("plus")}<span>הדרכה או נוהל</span></button>`, att: "", ops: "", set: "", forms: "", builder: "" };
function bindShell() {
  $$(".side nav button, .tabs button").forEach(b => b.onclick = () => { M.view = b.dataset.v; M.chatW = null; mgrRender(); });
  $("#help") && ($("#help").onclick = showHelp); $("#help2") && ($("#help2").onclick = showHelp);
  $$("[data-go]").forEach(b => b.onclick = () => ({ bcast: bcastSheet, addw: addWorkerSheet, task: () => taskSheet(M.taskDay), doc: docSheet })[b.dataset.go]());
}
async function mgrRender(keep) {
  const y = keep ? ($(".main")?.scrollTop || 0) : 0;
  const view = VIEWS[M.view] && TABS_().some(x => x[0] === M.view) ? M.view : "home"; if (view !== "builder") applyBrand(M.cfg);
  const siteSel = (M.sites || []).length && ["home", "workers", "msgs", "tasks", "att", "ops"].includes(view) ? `<label class="sitef">${I("pin")}<select id="sitef"><option value="">כל האתרים</option>${M.sites.map(x => `<option value="${x.id}" ${x.id === M.site ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : "";
  app().innerHTML = shell(`<div class="spin"></div>`, `<div class="ttl"><h1>${esc(TITLE(view))}</h1><small>${esc(M.co.name)}${M.site ? " · " + esc(siteName(M.site)) : ""}</small></div>`, siteSel + ACTIONS[view]);
  bindShell();
  if ($("#sitef")) $("#sitef").onchange = async e => { M.site = e.target.value; ls.set("wt_site_" + M.co.id, M.site); await loadWorkers(); mgrRender(); };
  const v = $("#mv");
  try { await VIEWS[view](v); } catch (e) { v.innerHTML = `<div class="empty">${I("alert")}<p>${esc(errHe(e))}</p><button class="btn" id="again">ניסיון נוסף</button></div>`; $("#again", v).onclick = () => mgrRender(); }
  v.scrollTop = y;
}
const VIEWS = {};
const kpi = (icon, val, label, tone = "") => `<div class="kpi ${tone}"><span class="ki">${I(icon)}</span><div><b>${val}</b><small>${label}</small></div></div>`;
const empty = (icon, text, btn = "") => `<div class="empty">${I(icon)}<p>${text}</p>${btn}</div>`;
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
  const st = w => { const l = last[w.id]; if (!w.joined_at) return `<span class="pill wait">ממתין להצטרפות · ${w.invite_code}</span>`;
    if (!l) return `<span class="pill">לא החתים</span>`; return l.kind === "in" ? `<span class="pill on">בעבודה מ־${fmtT(l.at)}</span>` : `<span class="pill">סיים ב־${fmtT(l.at)}</span>`; };
  v.innerHTML = `${sos.length ? `<div class="alert">${I("alert")}<div><b>${sos.length} קריאות חירום ב־24 השעות האחרונות</b><small>${sos.map(s => esc(wById(s.worker_id)?.name || "")).join(", ")}</small></div></div>` : ""}
    ${M.co.plan === "pro" && !isPaid() ? `<div class="note nbar warnb">${I("alert")}<div><b>המנוי הסתיים</b><small>העובדים הקיימים ממשיכים לעבוד. כדי להוסיף עובדים מעבר ל־${freeN()}, יש לחדש את המנוי.</small></div><button class="btn pri sm" id="renew">חידוש</button></div>` : ""}
    ${pushState() === "default" && !ls.get("wt_nb_hide") ? `<div class="note nbar">${I("bell")}<div><b>הפעלת התראות</b><small>קבל התראה על כל הודעה מעובד וקריאת חירום, גם כשהמערכת סגורה.</small></div><button class="btn pri sm" id="nbon">הפעלה</button><button class="btn ghost icon sm" id="nbx" title="סגירה">${I("x")}</button></div>` : ""}
    <div class="kpis">${kpi("users", `${inNow.length}<i>/${act.length}</i>`, "בעבודה עכשיו", "teal")}${kpi("msg", Object.values(unread).reduce((a, b) => a + b, 0), "הודעות שלא נקראו")}
      ${kpi("tasks", `${tDone}<i>/${tasks.length}</i>`, "משימות שבוצעו היום")}${kpi("pen", needSign, "חתימות חסרות", needSign ? "warn" : "")}</div>
    <section class="panel"><div class="ph"><h2>צוות העובדים</h2><button class="btn ghost sm" data-go="week">${I("calendar")} סיכום שבועי</button><button class="btn ghost sm" data-go="addw">${I("plus")} עובד חדש</button></div>
    ${act.length ? `<table class="grid"><thead><tr><th>עובד</th><th class="hide-s">שפה</th><th>סטטוס</th><th class="hide-s">תפקיד</th><th></th></tr></thead><tbody>${act.map(w => `<tr data-w="${w.id}"><td><div class="who">${avatar(w)}<b>${esc(w.name)}</b>${unread[w.id] ? `<span class="badge">${unread[w.id]}</span>` : ""}</div></td><td class="hide-s">${esc(langName(w.lang || "en"))}</td><td>${st(w)}</td><td class="hide-s muted">${esc(w.job || "")}</td><td class="end">${I("chev")}</td></tr>`).join("")}</tbody></table>`
      : empty("users", "עוד אין עובדים. הוסף את העובד הראשון כדי לקבל קוד הזמנה.", `<button class="btn pri" data-go="addw">${I("plus")} עובד חדש</button>`)}</section>`;
  $$("[data-w]", v).forEach(r => r.onclick = () => openChat(r.dataset.w));
  $$("[data-go]", v).forEach(b => b.onclick = () => ({ bcast: bcastSheet, addw: addWorkerSheet, week: weeklySheet })[b.dataset.go]());
  const wk = weekKey(); if (act.length && ls.get("wt_week_" + M.co.id) !== wk && new Date().getDay() <= 2) { ls.set("wt_week_" + M.co.id, wk); weeklySheet(); }
  if ($("#renew")) $("#renew").onclick = () => upgradeSheet();
  if ($("#nbon")) { $("#nbon").onclick = () => mgrPush(true); $("#nbx").onclick = () => { ls.set("wt_nb_hide", 1); mgrRender(true); }; }
};

/* ---------- עובדים ---------- */
VIEWS.workers = async v => {
  v.innerHTML = `<section class="panel">${M.workers.length ? `<table class="grid"><thead><tr><th>עובד</th><th>שפה</th><th class="hide-s">טלפון</th><th class="hide-s">תפקיד</th>${(M.sites || []).length ? `<th class="hide-s">אתר</th>` : ""}<th>מצב</th><th></th></tr></thead><tbody>${M.workers.map(w => `<tr data-w="${w.id}" class="${w.active ? "" : "off"}">
      <td><div class="who">${avatar(w)}<b>${esc(w.name)}</b></div></td><td>${esc(langName(w.lang || "en"))}</td><td class="hide-s" dir="ltr">${esc(w.phone || "")}</td><td class="hide-s muted">${esc(w.job || "")}</td>${(M.sites || []).length ? `<td class="hide-s muted">${esc(siteName(w.site_id))}</td>` : ""}
      <td>${!w.active ? `<span class="pill">לא פעיל</span>` : w.joined_at ? `<span class="pill on">מחובר</span>` : `<span class="pill wait">קוד ${w.invite_code}</span>`}</td><td class="end">${I("chev")}</td></tr>`).join("")}</tbody></table>`
    : empty("users", "עוד אין עובדים.", `<button class="btn pri" data-go="addw">${I("plus")} עובד חדש</button>`)}</section>`;
  $$("[data-w]", v).forEach(r => r.onclick = () => workerSheet(wById(r.dataset.w)));
  $$("[data-go]", v).forEach(b => b.onclick = addWorkerSheet);
};
function sheet(title, html, onReady) {
  const o = document.createElement("div"); o.className = "ov"; o.innerHTML = `<div class="sheet" role="dialog"><header><h3>${title}</h3><button class="btn icon ghost x">${I("x")}</button></header><div class="sbody">${html}</div></div>`;
  const close = () => o.remove(); o.onclick = e => { if (e.target === o) close(); }; o.querySelector(".x").onclick = close;
  document.body.appendChild(o); onReady?.(o, close); return o;
}
function addWorkerSheet() {
  sheet("עובד חדש", `<label>שם העובד<input id="wn"></label>
    <label>שפת העובד<select id="wl">${langOpts("th")}</select></label>
    <div class="row2"><label>טלפון<input id="wp" type="tel" dir="ltr" placeholder="רשות"></label><label>תפקיד<input id="wj" placeholder="רשות"></label></div>
    ${(M.sites || []).length ? `<label>אתר עבודה<select id="ws">${siteOpts(M.site)}</select></label>` : ""}
    <div class="sfoot"><button class="btn pri" id="sv">יצירת הזמנה</button></div>`, (o, close) => {
    $("#sv", o).onclick = async () => { const name = $("#wn", o).value.trim(); if (!name) return toast("יש להזין שם", true); $("#sv", o).disabled = true;
      try { const w = ok(await sb.from("wt_workers").insert({ company_id: M.co.id, name, lang: $("#wl", o).value, phone: $("#wp", o).value.trim() || null, job: $("#wj", o).value.trim() || null, site_id: $("#ws", o)?.value || null }).select().single());
        await loadWorkers(); close(); inviteSheet(w); ensureUi(w.lang); }
      catch (e) { if (/plan_limit/.test(e.message)) { close(); upgradeSheet(true); } else { toast(errHe(e), true); unhold($("#sv", o)); } } };
  });
}
function inviteSheet(w) {
  const link = APP + "?join=" + w.invite_code;
  const msg = `${w.name}, join ${M.co.name} on WorkTranslate:\n${link}\nCode: ${w.invite_code}`;
  sheet(`הזמנה עבור ${esc(w.name)}`, `<p class="muted">שלח לעובד את הקישור. בפתיחה בטלפון, המערכת תוצג לו ב${esc(langName(w.lang))}.</p>
    <div class="invite"><div class="qr" id="qr"></div><div><small>קוד הזמנה</small><div class="code">${w.invite_code}</div></div></div>
    <div class="copyline"><input readonly dir="ltr" value="${esc(link)}"><button class="btn" id="cp">${I("copy")} העתקה</button></div>
    <div class="sfoot"><a class="btn pri" target="_blank" href="https://wa.me/${(w.phone || "").replace(/\D/g, "").replace(/^0/, "972")}?text=${encodeURIComponent(msg)}">${I("wa")} שליחה בוואטסאפ</a></div>`, o => {
    $("#cp", o).onclick = () => { navigator.clipboard?.writeText(link); toast("הקישור הועתק"); };
    try { const q = qrcode(0, "M"); q.addData(link); q.make(); $("#qr", o).innerHTML = q.createSvgTag(4, 0); } catch {}
  });
}
function workerSheet(w) {
  sheet(esc(w.name), `<div class="row2"><label>שם<input id="wn" value="${esc(w.name)}"></label><label>שפה<select id="wl">${langOpts(w.lang)}</select></label></div>
    <div class="row2"><label>טלפון<input id="wp" dir="ltr" value="${esc(w.phone || "")}"></label><label>תפקיד<input id="wj" value="${esc(w.job || "")}"></label></div>
    ${(M.sites || []).length ? `<label>אתר עבודה<select id="ws">${siteOpts(w.site_id)}</select></label>` : ""}
    <label class="chk"><input type="checkbox" id="wa" ${w.active ? "checked" : ""}> עובד פעיל</label>
    <div class="sfoot"><button class="btn pri" id="sv">שמירה</button><button class="btn" id="ch">${I("msg")} שיחה</button><button class="btn" id="inv">${I("link")} הזמנה</button>${w.phone ? `<a class="btn" href="tel:${esc(w.phone)}">${I("phone")}</a>` : ""}</div>`, (o, close) => {
    $("#ch", o).onclick = () => { close(); openChat(w.id); }; $("#inv", o).onclick = () => { close(); inviteSheet(w); };
    $("#sv", o).onclick = async () => { try { const lang = $("#wl", o).value; ok(await sb.from("wt_workers").update({ name: $("#wn", o).value.trim() || w.name, lang, phone: $("#wp", o).value.trim() || null, job: $("#wj", o).value.trim() || null, active: $("#wa", o).checked, ...($("#ws", o) ? { site_id: $("#ws", o).value || null } : {}) }).eq("id", w.id));
      await loadWorkers(); close(); toast("השינויים נשמרו"); mgrRender(true); ensureUi(lang); } catch (e) { toast(errHe(e), true); } };
  });
}

/* ---------- הודעות ---------- */
VIEWS.msgs = async v => {
  const since = new Date(Date.now() - 864e5 * 30).toISOString();
  const [posts, ann] = await Promise.all([
    sb.from("wt_posts").select("worker_id,text,from_worker,created_at,translations,kind,meta").eq("company_id", M.co.id).not("worker_id", "is", null).gte("created_at", since).order("created_at", { ascending: false }).limit(400).then(ok),
    sb.from("wt_posts").select("id,text,created_at").eq("company_id", M.co.id).eq("kind", "announce").order("created_at", { ascending: false }).limit(20).then(ok)]);
  const last = {}; posts.forEach(p => { if (!last[p.worker_id]) last[p.worker_id] = p; });
  const seen = ls.get("wt_seen_" + M.co.id, {});
  const ws = M.workers.filter(w => w.active).sort((a, b) => new Date(last[b.id]?.created_at || 0) - new Date(last[a.id]?.created_at || 0));
  const readsAll = ann.length ? ok(await sb.from("wt_reads").select("post_id,worker_id").in("post_id", ann.map(a => a.id))) : [];
  const joined = M.workers.filter(w => w.active && w.joined_at).length;
  v.innerHTML = `<div class="cols"><section class="panel"><div class="ph"><h2>שיחות</h2></div>
    ${ws.length ? `<div class="list">${ws.map(w => { const l = last[w.id]; const un = l && l.from_worker && new Date(l.created_at) > new Date(seen[w.id] || 0);
      return `<button class="li ${un ? "un" : ""}" data-w="${w.id}">${avatar(w)}<div class="lt"><b>${esc(w.name)}</b><small>${l ? (l.from_worker ? "" : "אתה: ") + esc(((l.from_worker ? (l.translations?.he || l.text) : l.text) || (l.meta?.audio ? "הודעה קולית" : l.meta?.img ? "תמונה" : "")).slice(0, 70)) : "אין הודעות עדיין"}</small></div><div class="lm">${l ? `<small>${fmtT(l.created_at)}</small>` : ""}${un ? `<span class="dot"></span>` : ""}</div></button>`; }).join("")}</div>` : empty("msg", "עוד אין עובדים")}</section>
    <section class="panel"><div class="ph"><h2>הודעות לכל העובדים</h2></div>
    ${ann.length ? `<div class="list">${ann.map(a => { const n = readsAll.filter(r => r.post_id === a.id).length; const pc = joined ? Math.round(n / joined * 100) : 0;
      return `<button class="li" data-a="${a.id}"><span class="av sq">${I("megaphone")}</span><div class="lt"><b>${esc(a.text.slice(0, 80))}</b><small>${fmtD(a.created_at)} · ${fmtT(a.created_at)}</small><span class="meter"><i style="width:${pc}%"></i></span></div><div class="lm"><small>נקרא ${n}/${joined}</small></div></button>`; }).join("")}</div>`
      : empty("megaphone", "עוד לא נשלחו הודעות לכולם.")}</section></div>`;
  $$("[data-w]", v).forEach(r => r.onclick = () => openChat(r.dataset.w));
  $$("[data-a]", v).forEach(r => r.onclick = () => readsSheet(r.dataset.a, ann.find(a => a.id === r.dataset.a), readsAll));
};
function readsSheet(id, a, reads) {
  const act = M.workers.filter(w => w.active && w.joined_at);
  sheet("אישורי קריאה", `<p class="quote">${esc(a.text)}</p><div class="list">${act.map(w => { const r = reads.find(x => x.post_id === id && x.worker_id === w.id);
    return `<div class="li static">${avatar(w)}<div class="lt"><b>${esc(w.name)}</b></div>${r ? `<span class="pill on">${I("checks")} נקרא</span>` : `<span class="pill">טרם נקרא</span>`}</div>`; }).join("")}</div>`);
}
function bcastSheet() {
  const langs = actLangs();
  sheet("הודעה לכל העובדים", `<p class="muted">כתוב בעברית. כל עובד יקבל את ההודעה בשפה שלו.</p>${M.site ? `<div class="seg" id="bsc"><button class="on" data-s="site">רק לעובדי ${esc(siteName(M.site))}</button><button data-s="all">לכל העובדים בכל האתרים</button></div>` : ""}${langs.length ? `<div class="chips">${langs.map(l => `<span class="chip">${esc(langName(l))}</span>`).join("")}</div>` : ""}
    <textarea id="tx" rows="6" placeholder="לדוגמה: מחר מתחילים בשש בבוקר. יש להגיע עם כובע ובקבוק מים."></textarea><div class="sfoot"><button type="button" class="btn mic dict" id="bdict" title="מתמלל: מדברים והטקסט נכתב בתיבה">${I("dict")}<span>מתמלל</span></button><button class="btn pri" id="sd">${I("send")} תרגום ושליחה</button></div>`, (o, close) => {
    $$("#bsc button", o).forEach(b => b.onclick = () => $$("#bsc button", o).forEach(x => x.classList.toggle("on", x === b)));
    $("#bdict", o).onclick = () => mgrDict($("#bdict", o), $("#tx", o));
    $("#sd", o).onclick = async () => { const text = $("#tx", o).value.trim(); if (!text) return need($("#tx", o), "קודם כתוב הודעה"); $("#sd", o).disabled = true; hold($("#sd", o)).innerHTML = `<span class="sp"></span> מתרגם…`;
      const onlySite = M.site && $("#bsc .on", o)?.dataset.s === "site";
      if (onlySite) { const ws = M.workers.filter(w => w.active); const tr = await trTo(text, [...new Set(ws.map(w => w.lang))]);
        try { const rows = ok(await sb.from("wt_posts").insert(ws.map(w => ({ company_id: M.co.id, worker_id: w.id, kind: "msg", text, src_lang: "he", translations: tr[w.lang] ? { [w.lang]: tr[w.lang] } : {}, meta: { bcast: M.site }, author: M.me.id, author_name: M.myName }))).select("id"));
          rows.forEach(x => ping("post", x.id)); close(); toast(`ההודעה נשלחה ל־${ws.length} עובדים באתר`); mgrRender(); } catch (e) { toast(errHe(e), true); unhold($("#sd", o)); }
        return; }
      const tr = await trTo(text, langs);
      try { const r = ok(await sb.from("wt_posts").insert({ company_id: M.co.id, kind: "announce", text, src_lang: "he", translations: tr, author: M.me.id, author_name: M.myName }).select("id").single()); ping("post", r.id); close(); toast("ההודעה נשלחה לכל העובדים"); M.view = "msgs"; mgrRender(); }
      catch (e) { toast(errHe(e), true); unhold($("#sd", o)); } };
  });
}
async function openChat(wid, keep) {
  const w = wById(wid); if (!w) return; M.view = "chat"; M.chatW = wid;
  const seen = ls.get("wt_seen_" + M.co.id, {}); seen[wid] = new Date().toISOString(); ls.set("wt_seen_" + M.co.id, seen);
  if (!keep || !$("#chatv")) { if (MD.r) { const r = MD.r; MD.r = null; try { r.stop(); } catch {} }
    app().innerHTML = shell(`<div class="chatwrap"><div class="chat" id="chatv"></div>
      <form class="composer" id="cf"><button type="button" class="btn icon ghost" id="cph" title="שליחת תמונה עם סימון">${I("camera")}</button><textarea id="ct" rows="1" placeholder="כתוב בעברית. ${esc(w.name)} יקבל ב${esc(langName(w.lang || "en"))}"></textarea><button type="button" class="btn icon mic dict" id="cdict" title="מתמלל: מדברים והטקסט נכתב בתיבה">${I("dict")}</button><button type="button" class="btn icon mic" id="cmic" title="הקלטת הודעה קולית">${I("mic")}</button><button class="btn pri icon" id="cs" title="שליחה">${I("send")}</button></form></div>`,
      `<div class="ttl chatt"><button class="btn icon ghost" id="bk" title="חזרה">${I("back")}</button>${avatar(w)}<div><h1>${esc(w.name)}</h1><small>כותב וקורא ב${esc(langName(w.lang || "en"))}</small></div></div>`,
      w.phone ? `<a class="btn" href="tel:${esc(w.phone)}">${I("phone")}<span>חיוג</span></a>` : "");
    bindShell(); $(".main").classList.add("nopad");
    $("#bk").onclick = () => { M.view = "msgs"; M.chatW = null; mgrRender(); };
    const ta = $("#ct"); ta.oninput = () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 140) + "px"; };
    ta.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !matchMedia("(pointer:coarse)").matches) { e.preventDefault(); $("#cf").requestSubmit(); } };
    $("#cf").onsubmit = async e => { e.preventDefault(); const text = ta.value.trim(); if (!text) return; ta.value = ""; ta.style.height = "auto"; $("#cs").disabled = true;
      const tr = await trTo(text, [w.lang]);
      try { const r = ok(await sb.from("wt_posts").insert({ company_id: M.co.id, worker_id: wid, kind: "msg", text, src_lang: "he", translations: tr, author: M.me.id, author_name: M.myName }).select("id").single()); ping("post", r.id); } catch (er) { toast(errHe(er), true); if (!ta.value.trim()) { ta.value = text; ta.dispatchEvent(new Event("input")); } }
      if ($("#cs")) $("#cs").disabled = false; if (M.chatW === wid && M.view === "chat") openChat(wid, true); };
    $("#cdict").onclick = () => mgrDict($("#cdict"), $("#ct"));
    $("#cmic").onclick = () => recToggle($("#cmic"), blob => mgrVoice(wid, blob), { noMic: "המיקרופון אינו זמין. יש לאשר גישה למיקרופון בדפדפן.", rec: "הקלטת הודעה קולית", stop: "עצירה ושליחה" });
    $("#cph").onclick = () => photoSheet({ title: "שליחת תמונה", pick: "צילום או בחירת תמונה", again: "בחירת תמונה אחרת", pen: "סימון", circle: "עיגול", undo: "ביטול", cap: `כמה מילים בעברית (לא חובה). ${w.name} יקבל ב${langName(w.lang || "en")}`, send: "תרגום ושליחה" },
      async (blob, cap) => { const [url, tr] = await Promise.all([upMedia(blob), cap ? trTo(cap, [w.lang]) : {}]);
        const r = ok(await sb.from("wt_posts").insert({ company_id: M.co.id, worker_id: wid, kind: "msg", text: cap, src_lang: "he", translations: tr, meta: { img: url }, author: M.me.id, author_name: M.myName }).select("id").single()); ping("post", r.id); if (M.chatW === wid && M.view === "chat") openChat(wid, true); });
  }
  const here = () => M.view === "chat" && M.chatW === wid && !!$("#chatv");
  const posts = ok(await sb.from("wt_posts").select("*").eq("company_id", M.co.id).eq("worker_id", wid).order("created_at", { ascending: false }).limit(150)).reverse();
  const reads = posts.length ? ok(await sb.from("wt_reads").select("post_id").eq("worker_id", wid).in("post_id", posts.filter(p => !p.from_worker).map(p => p.id).slice(-100))) : [];
  if (!here()) return; const rs = new Set(reads.map(r => r.post_id)), sig = wid + JSON.stringify([posts, [...rs]]);
  // הודעות של העובד שעוד לא תורגמו לעברית — מתרגמים עכשיו ושומרים
  const need = posts.filter(p => p.from_worker && !p.translations?.he && p.text && (p.src_lang || "") !== "he");
  const needV = posts.filter(p => p.from_worker && p.meta?.audio && !p.text);
  const v = $("#chatv"); if (v._sig === sig) return; const stick = !v._sig || v.scrollHeight - v.scrollTop - v.clientHeight < 120, y0 = v.scrollTop; v._sig = sig;
  v.innerHTML = posts.map(p => { const mine = !p.from_worker; const he = mine ? p.text : (p.translations?.he || p.text);
    return `<div class="msg ${mine ? "out" : "in"} ${p.kind === "sos" ? "sos" : ""}" data-p="${p.id}"><div class="bub">${p.kind === "sos" ? `<b class="sost">${I("alert")} קריאת חירום</b>` : ""}${mediaHtml(p.meta)}<span class="tx">${esc(he) || (p.meta?.audio && !mine ? `<i class="muted">${M.noTx?.has(p.id) ? "לא נקלט דיבור ברור. אפשר להאזין להקלטה" : "מתמלל…"}</i>` : "")}</span>
      ${!mine && p.translations?.he ? `<details><summary>מקור · ${esc(langName(p.src_lang || w.lang))}</summary><span dir="auto">${esc(p.text)}</span></details>` : ""}
      ${p.meta?.nu ? `<div class="nu">${I("alert")}<div><b>${esc(w.name)} לא הבין את ההודעה</b><small>${esc((posts.find(x => x.id === p.meta.nu)?.text || "").slice(0, 140))}</small><button type="button" class="btn sm pri" data-simp="${esc(p.meta.nu)}">ניסוח פשוט יותר</button></div></div>` : ""}
      ${mine && p.translations?.[w.lang] ? `<details><summary>התרגום שנשלח</summary><span dir="auto">${esc(p.translations[w.lang])}</span><button type="button" class="lnkbtn" data-fix="${p.id}">התרגום לא נכון? תיקון</button></details>` : ""}
      ${p.meta?.lat ? `<a class="loc" href="https://maps.google.com/?q=${geo(p.meta)}" target="_blank" rel="noopener">${I("pin")} הצגת מיקום</a>` : ""}
      <small>${fmtD(p.created_at)} ${fmtT(p.created_at)}${mine ? (rs.has(p.id) ? `<span class="rd">${I("checks")}</span>` : `<span class="sn">${I("check")}</span>`) : ""}</small></div></div>`; }).join("") || empty("msg", `אין הודעות עדיין. כתוב בעברית, ו${esc(w.name)} יקבל בשפה שלו.`);
  v.scrollTop = stick ? v.scrollHeight : y0;
  v.onclick = e => { const sb2 = e.target.closest("[data-simp]"); if (sb2) return simplerFor(w, posts.find(x => x.id === sb2.dataset.simp), sb2);
    const fx = e.target.closest("[data-fix]"); if (fx) return fixTrSheet(w, posts.find(x => x.id === fx.dataset.fix)); };
  const work = M.work ||= new Set(); M.noTx ||= new Set();
  for (const p of need) { if (work.has(p.id)) continue; work.add(p.id); try { const r = await aiTr({ text: p.text, targets: ["he"], src_hint: w.lang, glossary: gloss() }); const he = r?.translations?.he; if (!he) continue;
      const tr = { ...(p.translations || {}), he }; await sb.from("wt_posts").update({ translations: tr, src_lang: r.src_lang || p.src_lang }).eq("id", p.id);
      const b = here() && v.querySelector(`[data-p="${p.id}"] .bub`); if (b) b.querySelector(".tx").textContent = he; } catch {} finally { work.delete(p.id); } }
  for (const p of needV) { if (work.has(p.id) || M.noTx.has(p.id)) continue; work.add(p.id); const box = () => here() && v.querySelector(`[data-p="${p.id}"] .bub .tx`);
    try { const blob = await (await fetch(p.meta.audio)).blob(), r = await hear(blob, p.src_lang && p.src_lang !== "he" ? p.src_lang : w.lang || "en", ["he"]);
      if (!r.text) { M.noTx.add(p.id); const b = box(); if (b) b.innerHTML = `<i class="muted">לא נקלט דיבור ברור. אפשר להאזין להקלטה</i>`; continue; }
      const he = r.tr.he || ""; await sb.from("wt_posts").update({ text: r.text, src_lang: p.src_lang || w.lang, translations: { ...(p.translations || {}), ...(he ? { he } : {}) } }).eq("id", p.id); const b = box(); if (b) b.textContent = he || r.text;
    } catch { const b = box(); if (b) b.innerHTML = `<i class="muted">התמלול לא הצליח כרגע. אפשר להאזין להקלטה</i>`; } finally { work.delete(p.id); } }
}
// סיכום שבועי: מה לא קרה בשבעת הימים האחרונים. נפתח לבד פעם בשבוע (בתחילת השבוע), ובכפתור "סיכום שבועי"
const weekKey = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay()); return dayOf(d); };
async function weeklySheet() {
  const since = new Date(Date.now() - 7 * 864e5).toISOString(); const act = M.workers.filter(w => w.active && w.joined_at);
  if (!act.length) return toast("עוד אין עובדים שהצטרפו");
  const o0 = sheet("סיכום שבועי", `<p class="muted"><span class="sp"></span> אוסף נתונים…</p>`);
  try {
    const [att, posts, docs, signs] = await Promise.all([
      sb.from("wt_attendance").select("worker_id,kind,at").eq("company_id", M.co.id).gte("at", since).then(ok),
      sb.from("wt_posts").select("id,worker_id,from_worker,created_at").eq("company_id", M.co.id).eq("from_worker", false).gte("created_at", since).then(ok),
      sb.from("wt_docs").select("id,title,need_sign,worker_id").eq("company_id", M.co.id).then(ok),
      sb.from("wt_signs").select("doc_id,worker_id").then(ok)]);
    const pids = posts.map(p => p.id); let reads = [];
    for (let i = 0; i < pids.length; i += 200) reads = reads.concat(ok(await sb.from("wt_reads").select("post_id,worker_id").in("post_id", pids.slice(i, i + 200))));
    const rd = new Set(reads.map(r => r.post_id + ":" + r.worker_id));
    const rows = act.map(w => { const days = new Set(att.filter(a => a.worker_id === w.id && a.kind === "in").map(a => dayOf(a.at))).size;
      const mine = posts.filter(p => p.worker_id === w.id); const unread = mine.filter(p => !rd.has(p.id + ":" + w.id)).length;
      const uns = docs.filter(d => d.need_sign && (!d.worker_id || d.worker_id === w.id) && !signs.some(s => s.doc_id === d.id && s.worker_id === w.id));
      return { w, days, unread, sent: mine.length, uns }; });
    const probs = rows.filter(r => r.unread || r.uns.length || !r.days);
    const box = $(".sbody", o0) || o0.querySelector(".sheet") || o0;
    const html = `<p class="muted">שבעת הימים האחרונים. ${probs.length ? `<b>${probs.length} עובדים דורשים תשומת לב.</b>` : "הכול תקין אצל כל העובדים."}</p>
      <table class="grid"><thead><tr><th>עובד</th><th>ימי עבודה</th><th>הודעות שלא נקראו</th><th>חתימות חסרות</th></tr></thead><tbody>
      ${rows.sort((a, b) => (b.unread + b.uns.length * 2 + (b.days ? 0 : 3)) - (a.unread + a.uns.length * 2 + (a.days ? 0 : 3))).map(r => `<tr data-w="${r.w.id}"><td><div class="who">${avatar(r.w)}<b>${esc(r.w.name)}</b></div></td>
        <td>${r.days ? r.days : `<span class="pill wait">לא החתים</span>`}</td><td>${r.unread ? `<span class="pill wait">${r.unread} מתוך ${r.sent}</span>` : r.sent ? `<span class="pill on">הכול נקרא</span>` : "—"}</td>
        <td>${r.uns.length ? `<span class="pill wait" title="${esc(r.uns.map(d => d.title).join(", "))}">${r.uns.length}</span>` : `<span class="pill on">אין</span>`}</td></tr>`).join("")}</tbody></table>
      <p class="muted" style="margin-top:10px">לחיצה על עובד פותחת את השיחה איתו.</p>`;
    const tgt = o0.querySelector(".muted")?.parentElement || box; tgt.innerHTML = html;
    $$("[data-w]", tgt).forEach(r => r.onclick = () => { o0.remove?.(); $(".ov")?.remove(); openChat(r.dataset.w); });
  } catch (e) { toast(errHe(e), true); }
}
// העובד לא הבין: מנסחים את ההודעה בעברית פשוטה יותר ושמים בתיבה, כדי שהמנהל יראה ויאשר לפני השליחה
async function simplerFor(w, orig, btn) {
  if (!orig?.text) return toast("ההודעה המקורית לא נמצאה", true); btn.disabled = true; btn.innerHTML = `<span class="sp"></span>`;
  try { const r = await ai("rephrase", { text: orig.text, src_lang: "he", lang: "he", context: "הודעה ממנהל לעובד דובר " + langName(w.lang || "en") + ". העובד לא הבין. כתוב אותה מחדש בעברית פשוטה מאוד: משפטים קצרים, מילים יומיומיות, בלי סלנג וביטויים." });
    const ta = $("#ct"); if (ta && r?.text) { ta.value = r.text.trim(); ta.dispatchEvent(new Event("input")); ta.focus(); toast("הניסוח הפשוט בתיבה. אפשר לתקן ולשלוח"); } else throw 0; }
  catch { toast("הניסוח לא הצליח כרגע. כדאי לנסות שוב", true); }
  btn.disabled = false; btn.textContent = "ניסוח פשוט יותר";
}
// תיקון תרגום: המנהל כותב איך מונח צריך להיות מובן, זה נשמר במילון העסק, וההודעה מתורגמת מחדש
function fixTrSheet(w, p) {
  if (!p) return;
  sheet("תיקון תרגום", `<p class="muted">כתוב איזו מילה או ביטוי תורגמו לא נכון, ומה הכוונה. מעכשיו המונח יתורגם כך בכל ההודעות של העסק, וההודעה הזאת תתורגם מחדש.</p>
    <div class="note">${I("msg")}<div><b>ההודעה שלך</b><small>${esc(p.text)}</small></div></div>
    <label>המילה או הביטוי בעברית<input id="gt" placeholder="לדוגמה: פיגום"></label>
    <label>מה הכוונה (בעברית או באנגלית)<input id="ga" placeholder="לדוגמה: scaffolding, מבנה מתכת לעבודה בגובה"></label>
    <div class="sfoot"><button class="btn pri" id="gs">${I("check")} שמירה ותרגום מחדש</button></div>`, (o, close) => {
    $("#gs", o).onclick = async () => { const term = $("#gt", o).value.trim(), as = $("#ga", o).value.trim(); if (!term || !as) return toast("צריך למלא את שני השדות", true);
      $("#gs", o).disabled = true; $("#gs", o).innerHTML = `<span class="sp"></span> מתרגם מחדש…`;
      try { const g = [...gloss().filter(x => x.term !== term), { term, as }]; const cfg = { ...(M.cfg || {}), glossary: g };
        ok(await sb.from("wt_companies").update({ config: cfg }).eq("id", M.co.id)); M.cfg = cfg; M.co.config = cfg;
        const tr = await trTo(p.text, [w.lang || "en"]); if (tr[w.lang || "en"]) ok(await sb.from("wt_posts").update({ translations: { ...(p.translations || {}), ...tr } }).eq("id", p.id));
        close(); toast("המונח נשמר במילון העסק וההודעה תורגמה מחדש"); openChat(w.id, true); }
      catch (e) { toast(errHe(e), true); $("#gs", o).disabled = false; $("#gs", o).textContent = "שמירה ותרגום מחדש"; } }; });
}
async function mgrVoice(wid, blob) {
  const w = wById(wid); toast("מעבד את ההקלטה…");
  try { const [url, r] = await Promise.all([upMedia(blob), hear(blob, "he", [w.lang || "en"]).catch(() => null)]), tr = r?.tr || {};
    if (!r?.text) toast("ההקלטה נשלחה, אבל לא הצלחתי לכתוב אותה. העובד יכול להאזין", true);
    const row = ok(await sb.from("wt_posts").insert({ company_id: M.co.id, worker_id: wid, kind: "msg", text: r?.text || "", src_lang: "he", translations: tr, meta: { audio: url }, author: M.me.id, author_name: M.myName }).select("id").single());
    ping("post", row.id); if (M.chatW === wid) openChat(wid, true); }
  catch (e) { toast(errHe(e), true); }
}

/* ---------- משימות ---------- */
VIEWS.tasks = async v => {
  const day = M.taskDay || today();
  const ids = new Set(M.workers.map(w => w.id)); const tasks = ok(await sb.from("wt_tasks").select("*").eq("company_id", M.co.id).eq("due", day).order("created_at")).filter(x => !M.site || !x.worker_id || ids.has(x.worker_id));
  const done = tasks.filter(x => x.status === "done").length;
  v.innerHTML = `<section class="panel"><div class="ph"><h2>משימות ליום</h2><label class="inl">${I("calendar")}<input type="date" id="dd" value="${day}"></label></div>
    ${tasks.length ? `<div class="prog"><span class="meter big"><i style="width:${Math.round(done / tasks.length * 100)}%"></i></span><small>${done} מתוך ${tasks.length} בוצעו</small></div>
    <table class="grid"><thead><tr><th></th><th>משימה</th><th>אחראי</th><th class="hide-s">בוצע</th><th></th></tr></thead><tbody>${tasks.map(x => { const w = x.worker_id ? wById(x.worker_id) : null;
      return `<tr class="${x.status}"><td class="cb">${x.status === "done" ? `<span class="ok">${I("check")}</span>` : `<span class="box"></span>`}</td><td><b>${esc(x.title)}</b>${x.note ? `<small class="muted"> · ${esc(x.note)}</small>` : ""}</td><td>${w ? esc(w.name) : `<span class="muted">כל העובדים</span>`}</td><td class="hide-s muted">${x.status === "done" ? fmtT(x.done_at) : ""}</td><td class="end"><button class="btn icon ghost" data-del="${x.id}" title="מחיקה">${I("trash")}</button></td></tr>`; }).join("")}</tbody></table>`
    : empty("tasks", "אין משימות ליום הזה.", `<button class="btn pri" data-go="task">${I("plus")} משימה חדשה</button>`)}</section>`;
  $("#dd").onchange = e => { M.taskDay = e.target.value; mgrRender(); };
  $$("[data-go]", v).forEach(b => b.onclick = () => taskSheet(day));
  $$("[data-del]", v).forEach(b => b.onclick = async e => { e.stopPropagation(); if (!confirm("למחוק את המשימה?")) return; ok(await sb.from("wt_tasks").delete().eq("id", b.dataset.del)); mgrRender(true); });
};
function taskSheet(day = today()) {
  const act = M.workers.filter(w => w.active);
  sheet("משימה חדשה", `<p class="muted">כל שורה היא משימה נפרדת. העובד יראה אותה בשפה שלו ויסמן כשסיים.</p>
    <textarea id="tt" rows="5" placeholder="קטיף בשורה 4&#10;העברת הארגזים הכחולים למחסן"></textarea>
    <div class="row2"><label>אחראי<select id="tw"><option value="">כל העובדים</option>${act.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label>
    <label>תאריך<input type="date" id="td" value="${day}"></label></div><div class="sfoot"><button class="btn pri" id="sv">תרגום ושמירה</button></div>`, (o, close) => {
    $("#sv", o).onclick = async () => { const lines = $("#tt", o).value.split("\n").map(s => s.trim()).filter(Boolean); if (!lines.length) return need($("#tt", o), "קודם כתוב משימה");
      const wid = $("#tw", o).value || null; const langs = wid ? [wById(wid).lang] : actLangs(); $("#sv", o).disabled = true; hold($("#sv", o)).innerHTML = `<span class="sp"></span> מתרגם…`;
      try { const rows = []; for (const title of lines) rows.push({ company_id: M.co.id, worker_id: wid, title, src_lang: "he", translations: await trTo(title, langs), due: $("#td", o).value });
        const ins = ok(await sb.from("wt_tasks").insert(rows).select("id")); ins.forEach(x => ping("task", x.id)); close(); toast("המשימות נשלחו"); M.view = "tasks"; M.taskDay = $("#td", o).value; mgrRender(); }
      catch (e) { toast(errHe(e), true); unhold($("#sv", o)); } };
  });
}

/* ---------- נהלים ומסמכים ---------- */
VIEWS.docs = async v => {
  const [docs, signs] = await Promise.all([sb.from("wt_docs").select("*").eq("company_id", M.co.id).order("created_at", { ascending: false }).then(ok), sb.from("wt_signs").select("*").then(ok)]);
  v.innerHTML = `<section class="panel">${docs.length ? `<table class="grid"><thead><tr><th>מסמך</th><th class="hide-s">סוג</th><th>חתימות</th><th class="hide-s">תאריך</th><th></th></tr></thead><tbody>${docs.map(d => { const aud = M.workers.filter(w => w.active && w.joined_at && (!d.worker_id || d.worker_id === w.id)); const n = signs.filter(s => s.doc_id === d.id).length;
      return `<tr data-d="${d.id}"><td><div class="who"><span class="av sq ${d.kind === "safety" ? "safe" : ""}">${I(d.kind === "safety" ? "hardhat" : "doc")}</span><b>${esc(d.title)}</b></div></td><td class="hide-s">${DOCK[d.kind] || "מסמך"}</td>
        <td>${d.need_sign ? `<span class="pill ${aud.length && n >= aud.length ? "on" : "wait"}">${n}/${aud.length}</span>` : `<span class="muted">—</span>`}</td><td class="hide-s muted">${fmtD(d.created_at)}</td><td class="end">${I("chev")}</td></tr>`; }).join("")}</tbody></table>`
    : empty("hardhat", "עוד אין נהלים והדרכות. אפשר להתחיל מתבנית מוכנה: עבודה בחום, עבודה בגובה, הרמת משאות ועוד.", `<button class="btn pri" data-go="doc">${I("plus")} הדרכה או נוהל</button>`)}</section>`;
  $$("[data-go]", v).forEach(b => b.onclick = () => docSheet());
  $$("[data-d]", v).forEach(r => r.onclick = () => docView(docs.find(d => d.id === r.dataset.d), signs));
};
const DOCK = { procedure: "נוהל", document: "מסמך", safety: "הדרכת בטיחות" };
// תבניות פתיחה להדרכת בטיחות — נקודת התחלה לעריכה, לא תחליף להנחיות הממונה על הבטיחות
const SAFETY = [
  ["עבודה בחום", "1. שותים מים כל 15 עד 20 דקות, גם בלי צמא.\n2. עובדים עם כיסוי ראש ובגדים בהירים וארוכים.\n3. בשעות החמות עושים הפסקות בצל.\n4. סחרחורת, בחילה, כאב ראש או חולשה: מפסיקים מיד, יושבים בצל ומודיעים למנהל.\n5. לא עובדים לבד בשעות החום הכבד."],
  ["עבודה בגובה", "1. עולים לגובה רק אחרי הדרכה ואישור מהמנהל.\n2. רתמת בטיחות מחוברת לנקודת עיגון בכל זמן העבודה.\n3. סולם יציב, על משטח ישר, ומישהו מחזיק אותו.\n4. לא עובדים בגובה ברוח חזקה או בגשם.\n5. ציוד פגום לא משתמשים בו, ומודיעים למנהל מיד."],
  ["הרמת משאות", "1. כופפים את הברכיים, לא את הגב.\n2. מחזיקים את המשא קרוב לגוף.\n3. לא מסובבים את הגב תוך כדי הרמה.\n4. משא כבד או גדול מרימים בשניים או בעגלה.\n5. כאב בגב: מפסיקים ומודיעים למנהל."],
  ["ריסוס וחומרים מסוכנים", "1. עובדים רק עם כפפות, מסכה, משקפי מגן ובגדים ארוכים.\n2. בזמן העבודה לא אוכלים, לא שותים ולא מעשנים.\n3. אחרי העבודה שוטפים ידיים ופנים היטב.\n4. לא נכנסים לשטח מרוסס לפני שהמנהל מאשר.\n5. חומר שנשפך על העור או בעיניים: שוטפים במים הרבה זמן ומודיעים מיד."],
  ["ציוד מגן אישי", "1. נעלי בטיחות בכל זמן העבודה.\n2. קסדה באזור שיש בו סכנת נפילת חפצים.\n3. אפוד זוהר ליד רכבים וכלים כבדים.\n4. משקפי מגן ואטמי אוזניים בעבודה עם כלים חשמליים.\n5. ציוד קרוע או שבור מחליפים: פונים למנהל."]];
function docSheet(kind0) {
  sheet("נוהל, מסמך או הדרכה חדשה", `<div class="seg"><button data-k="safety">הדרכת בטיחות</button><button data-k="procedure">נוהל</button><button data-k="document">מסמך</button></div>
    <div id="tpl" class="chips tpl">${SAFETY.map(([n], i) => `<button type="button" class="chip" data-t="${i}">${esc(n)}</button>`).join("")}<small class="muted">תבנית פתיחה, אפשר לערוך. יש להתאים להנחיות הממונה על הבטיחות.</small></div>
    <label>כותרת<input id="dt"></label><label>תוכן (בעברית)<textarea id="db" rows="9"></textarea></label>
    <div class="row2"><label>מיועד ל<select id="dw"><option value="">כל העובדים</option>${M.workers.filter(w => w.active).map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label>
    <label class="chk tall"><input type="checkbox" id="ns" checked> נדרשת חתימת "קראתי והבנתי"</label></div>
    <div class="sfoot"><button class="btn pri" id="sv">תרגום ופרסום</button></div>`, (o, close) => {
    let kind = kind0 || "safety"; const setK = k => { kind = k; $$(".seg button", o).forEach(x => x.classList.toggle("on", x.dataset.k === k)); $("#tpl", o).hidden = k !== "safety"; if (k === "safety") $("#ns", o).checked = true; };
    $$(".seg button", o).forEach(b => b.onclick = () => setK(b.dataset.k)); setK(kind);
    $$("[data-t]", o).forEach(b => b.onclick = () => { const [n, body] = SAFETY[+b.dataset.t]; $("#dt", o).value = "הדרכת בטיחות: " + n; $("#db", o).value = body; });
    $("#sv", o).onclick = async () => { const title = $("#dt", o).value.trim(), body = $("#db", o).value.trim(); if (!title) return toast("יש להזין כותרת", true);
      const wid = $("#dw", o).value || null; const langs = wid ? [wById(wid).lang] : actLangs(); $("#sv", o).disabled = true; hold($("#sv", o)).innerHTML = `<span class="sp"></span> מתרגם…`;
      const tT = await trTo(title, langs), tB = body ? await trTo(body, langs) : {}; const tr = {}; langs.forEach(l => { if (tT[l]) tr[l] = { title: tT[l], body: tB[l] || "" }; });
      try { const r = ok(await sb.from("wt_docs").insert({ company_id: M.co.id, worker_id: wid, kind, title, body, src_lang: "he", translations: tr, need_sign: $("#ns", o).checked }).select("id").single()); ping("doc", r.id); close(); toast("פורסם ונשלח לעובדים"); mgrRender(); }
      catch (e) { toast(errHe(e), true); unhold($("#sv", o)); } };
  });
}
function docView(d, signs) {
  const aud = M.workers.filter(w => w.active && w.joined_at && (!d.worker_id || d.worker_id === w.id));
  sheet(esc(d.title), `<div class="docbody">${esc(d.body).replace(/\n/g, "<br>") || `<span class="muted">ללא תוכן</span>`}</div>
    ${d.need_sign ? `<h4>חתימות</h4><div class="list">${aud.map(w => { const s = signs.find(x => x.doc_id === d.id && x.worker_id === w.id);
      return `<div class="li static">${avatar(w)}<div class="lt"><b>${esc(w.name)}</b>${s ? `<small>חתם כ״${esc(s.name)}״ · ${fmtD(s.signed_at)} ${fmtT(s.signed_at)}</small>` : ""}</div>${s ? `<span class="pill on">${I("pen")} נחתם</span>` : `<span class="pill wait">ממתין</span>`}</div>`; }).join("") || `<p class="muted">אין עובדים מחוברים</p>`}</div>` : ""}
    <div class="sfoot"><button class="btn" id="pr">${I("print")} הדפסת דוח</button><button class="btn danger" id="dl">${I("trash")} מחיקה</button></div>`, (o, close) => {
    $("#dl", o).onclick = async () => { if (!confirm("למחוק את המסמך ואת כל החתימות שלו?")) return; ok(await sb.from("wt_docs").delete().eq("id", d.id)); close(); mgrRender(); };
    $("#pr", o).onclick = () => { const wv = window.open("", "_blank"); wv.document.write(`<html dir="rtl"><meta charset="utf-8"><title>${esc(d.title)}</title><body style="font-family:Arial;padding:40px;color:#0f172a"><h1 style="margin:0">${esc(d.title)}</h1><p style="color:#64748b">${esc(M.co.name)} · ${new Date().toLocaleDateString("he-IL")}</p><p style="line-height:1.7">${esc(d.body).replace(/\n/g, "<br>")}</p><h3>אישורי קריאה וחתימה</h3><table cellpadding="8" style="border-collapse:collapse;width:100%" border="1"><tr style="background:#f1f5f9"><th>עובד</th><th>חתימה</th><th>תאריך ושעה</th></tr>${aud.map(w => { const s = signs.find(x => x.doc_id === d.id && x.worker_id === w.id); return `<tr><td>${esc(w.name)}</td><td>${s ? esc(s.name) : ""}</td><td>${s ? new Date(s.signed_at).toLocaleString("he-IL") : "לא נחתם"}</td></tr>`; }).join("")}</table></body></html>`); wv.document.close(); wv.print(); };
  });
}

/* ---------- נוכחות ---------- */
VIEWS.att = async v => {
  const from = M.attFrom || dayOf(Date.now() - 6 * 864e5);
  const ids = new Set(M.workers.map(w => w.id)); const rows = ok(await sb.from("wt_attendance").select("*").eq("company_id", M.co.id).gte("at", new Date(dayStart(from) - MAX_SHIFT).toISOString()).order("at")).filter(r => !M.site || ids.has(r.worker_id));
  const lines = shifts(rows).filter(l => l.day >= from && (l.first || l.last)).sort((a, b) => b.day.localeCompare(a.day));
  const total = lines.reduce((a, l) => a + l.hours, 0);
  v.innerHTML = `<div class="kpis three">${kpi("clock", total.toFixed(1), "סך שעות בטווח", "teal")}${kpi("calendar", new Set(lines.map(l => l.day)).size, "ימי עבודה")}${kpi("users", new Set(lines.map(l => l.wid)).size, "עובדים שהחתימו")}</div>
    <section class="panel"><div class="ph"><h2>דוח נוכחות</h2><div class="acts"><label class="inl">מתאריך<input type="date" id="af" value="${from}"></label><button class="btn sm" id="csv">${I("download")} ייצוא לאקסל</button><button class="btn sm pri" id="mrep">${I("report")} דוח חודשי</button></div></div>
    ${lines.length ? `<table class="grid"><thead><tr><th>תאריך</th><th>עובד</th><th>כניסה</th><th>יציאה</th><th>שעות</th><th class="hide-s">מיקום</th></tr></thead><tbody>${lines.map(l => { const w = wById(l.wid);
      return `<tr><td>${fmtD(dayStart(l.day))}</td><td><b>${w ? esc(w.name) : "—"}</b></td><td>${l.first ? fmtT(l.first.at) : "—"}</td><td>${l.open ? `<span class="pill on">בעבודה</span>` : l.last ? fmtT(l.last.at) + (dayOf(l.last.at) !== l.day ? ` <small class="muted">למחרת</small>` : "") : ""}${l.miss ? ` <span class="pill wait">חסרה יציאה</span>` : l.open || l.last ? "" : "—"}</td><td><b>${l.hours ? l.hours.toFixed(2) : "—"}</b></td><td class="hide-s">${l.loc ? `<a class="btn icon ghost" href="https://maps.google.com/?q=${geo(l.loc)}" target="_blank" title="מיקום ההחתמה">${I("pin")}</a>` : ""}</td></tr>`; }).join("")}</tbody></table>`
      : empty("clock", "אין החתמות בטווח התאריכים.")}</section>
    <p class="foot">העובד מחתים כניסה ויציאה בטלפון שלו, והמיקום נשמר בכל החתמה.</p>`;
  $("#af").onchange = e => { M.attFrom = e.target.value; mgrRender(); };
  $("#mrep").onclick = monthSheet;
  $("#csv").onclick = () => { const csv = "﻿תאריך,עובד,כניסה,יציאה,שעות\n" + lines.map(l => [l.day, wById(l.wid)?.name || "", l.first ? fmtT(l.first.at) : "", l.last ? fmtT(l.last.at) : "", l.hours.toFixed(2)].map(x => csvCell(x)).join(",")).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `נוכחות-${from}.csv`; a.click(); };
};

/* ---------- הגדרות ---------- */
VIEWS.set = async v => {
  const mgrs = ok(await sb.from("wt_managers").select("name,role,user_id").eq("company_id", M.co.id));
  v.innerHTML = `<div class="cols">
    <section class="panel"><div class="ph"><h2>פרטי העסק</h2></div><div class="pb"><label>שם העסק<input id="cn" value="${esc(M.co.name)}"></label><button class="btn pri" id="sv">שמירה</button>
      ${M.all.length > 1 ? `<label>מעבר לעסק אחר<select id="sw">${M.all.map(r => `<option value="${r.company_id}" ${r.company_id === M.co.id ? "selected" : ""}>${esc(r.wt_companies.name)}</option>`).join("")}</select></label>` : ""}
      <hr><button class="btn" id="newco">${I("building")} פתיחת עסק נוסף</button></div></section>
    <section class="panel"><div class="ph"><h2>מנהלים</h2></div><div class="pb"><p class="muted">כדי לצרף מנהל נוסף, שלח לו את הקוד. הוא נכנס עם המייל שלו ובוחר "הצטרפות כמנהל".</p><div class="code sm">${esc(M.co.mgr_code)}</div></div>
      <div class="list">${mgrs.map(m => `<div class="li static">${avatar({ name: m.name })}<div class="lt"><b>${esc(m.name || "")}</b><small>${m.role === "owner" ? "בעלים" : "מנהל"}${m.user_id === M.me.id ? " · אתה" : ""}</small></div></div>`).join("")}</div></section>
    <section class="panel"><div class="ph"><h2>התראות לטלפון ולמחשב</h2></div><div class="pb"><p class="muted">הודעה מעובד, הודעה קולית או קריאת חירום יקפיצו התראה גם כשהמערכת סגורה. צריך להפעיל בכל מכשיר בנפרד. באייפון ההתראות עובדות רק אחרי "הוספה למסך הבית".</p>
      <button class="btn ${pushState() === "granted" ? "" : "pri"}" id="nt">${I("bell")} ${pushState() === "granted" ? "ההתראות פעילות במכשיר הזה · רענון" : "הפעלת התראות במכשיר הזה"}</button></div></section>
    <section class="panel"><div class="ph"><h2>אתרי עבודה</h2></div><div class="pb"><p class="muted">לעסק עם כמה אתרים, חוות או סניפים. משייכים כל עובד לאתר, ובראש המסך בוחרים איזה אתר לראות.</p>
      <div class="list">${(M.sites || []).map(x => `<div class="li static"><span class="av sq">${I("pin")}</span><div class="lt"><b>${esc(x.name)}</b><small>${M.allW.filter(w => w.site_id === x.id && w.active).length} עובדים</small></div><button class="btn icon ghost" data-ds="${x.id}" title="מחיקה">${I("trash")}</button></div>`).join("") || `<p class="muted">עוד לא הוגדרו אתרים.</p>`}</div>
      <div class="copyline"><input id="sn" placeholder="שם האתר, לדוגמה: פרדס צפון"><button class="btn" id="sa">${I("plus")} הוספה</button></div></div></section>
    <section class="panel"><div class="ph"><h2>תזכורות אוטומטיות</h2></div><div class="pb"><p class="muted">התזכורת נשלחת לעובד בשפה שלו, כהודעה וכהתראה לטלפון, פעם אחת ביום לכל היותר.</p>
      <div class="remrow"><label class="chk"><input type="checkbox" id="rc" ${M.co.rem?.clock ? "checked" : ""}> עובד שלא החתים כניסה עד השעה</label><input type="time" id="rct" value="${esc(M.co.rem?.clock_time || "07:30")}"></div>
      <div class="remrow"><label class="chk"><input type="checkbox" id="rs" ${M.co.rem?.sign ? "checked" : ""}> עובד שלא חתם על מסמך או הדרכה, תזכורת בשעה</label><input type="time" id="rst" value="${esc(M.co.rem?.sign_time || "12:00")}"></div>
      <div class="days">${["א", "ב", "ג", "ד", "ה", "ו", "ש"].map((d, i) => `<label class="dchk"><input type="checkbox" data-dd="${i}" ${(M.co.rem?.days || [0, 1, 2, 3, 4]).includes(i) ? "checked" : ""}><span>${d}</span></label>`).join("")}</div>
      <button class="btn pri" id="rsv">${I("save")} שמירת התזכורות</button></div></section>
    <section class="panel"><div class="ph"><h2>מילון העסק</h2></div><div class="pb"><p class="muted">מונחים שתיקנת. כל ההודעות של העסק מתורגמות לפיהם. מוסיפים מונח מתוך שיחה, תחת "התרגום שנשלח".</p>
      ${gloss().length ? `<div class="list">${gloss().map((g, i) => `<div class="li static"><div class="lt"><b>${esc(g.term)}</b><small>${esc(g.as)}</small></div><button class="btn ghost icon sm" data-gdel="${i}" title="מחיקה">${I("x")}</button></div>`).join("")}</div>` : `<p class="muted"><i>עדיין אין מונחים.</i></p>`}</div></section>
    <section class="panel"><div class="ph"><h2>המנוי</h2></div><div class="pb">${isPaid() ? `<div class="note ok">${I("check")}<div><b>מנוי פעיל · ${M.co.plan_max == null ? "ללא הגבלת עובדים" : `עד ${M.co.plan_max} עובדים`}</b><br>${M.co.paid_until ? `בתוקף עד ${new Date(M.co.paid_until).toLocaleDateString("he-IL")}` : "ללא הגבלת זמן"}. כרגע ${activeN()} עובדים פעילים.</div></div>${M.co.plan_max != null ? `<button class="btn" id="upg">${I("briefcase")} מעבר למדרגה גדולה יותר</button>` : ""}`
      : `<p>מסלול חינם: עד <b>${freeN()}</b> עובדים פעילים. כרגע ${activeN()} עובדים פעילים.</p>${tiersTable()}<button class="btn pri" id="upg">${I("briefcase")} שדרוג למנוי</button>`}</div></section>
    <section class="panel"><div class="ph"><h2>עזרה וחשבון</h2></div><div class="pb btns"><button class="btn" id="hp">${I("help")} הוראות שימוש</button><a class="btn" href="landing.html" target="_blank">${I("globe")} אודות המערכת</a><button class="btn danger" id="out">${I("logout")} התנתקות</button></div></section></div>
    <p class="foot">WorkTranslate · ${isPaid() ? "מנוי פעיל" : "מסלול חינמי"}</p>`;
  $("#sv").onclick = async () => { ok(await sb.from("wt_companies").update({ name: $("#cn").value.trim() || M.co.name }).eq("id", M.co.id)); M.co.name = $("#cn").value.trim() || M.co.name; toast("נשמר"); mgrRender(true); };
  if ($("#sw")) $("#sw").onchange = e => { ls.set("wt_co", e.target.value); mgrStart(); };
  $("#newco").onclick = mgrSetup; $("#hp").onclick = showHelp;
  $("#sa").onclick = async () => { const name = $("#sn").value.trim(); if (!name) return need($("#sn"), "יש להזין שם"); try { ok(await sb.from("wt_sites").insert({ company_id: M.co.id, name })); await loadWorkers(); toast("האתר נוסף"); mgrRender(true); } catch (e) { toast(errHe(e), true); } };
  $$("[data-ds]").forEach(b => b.onclick = async () => { if (!confirm("למחוק את האתר? העובדים שלו יישארו בלי אתר.")) return; ok(await sb.from("wt_sites").delete().eq("id", b.dataset.ds)); await loadWorkers(); mgrRender(true); });
  $("#rsv").onclick = async () => { const rem = { clock: $("#rc").checked, clock_time: $("#rct").value || "07:30", sign: $("#rs").checked, sign_time: $("#rst").value || "12:00", days: $$("[data-dd]").filter(x => x.checked).map(x => +x.dataset.dd) };
    try { ok(await sb.from("wt_companies").update({ rem }).eq("id", M.co.id)); M.co.rem = rem; toast("התזכורות נשמרו"); } catch (e) { toast(errHe(e), true); } };
  if ($("#upg")) $("#upg").onclick = () => upgradeSheet();
  $("#nt").onclick = () => mgrPush(true);
  $("#out").onclick = async () => { await sb.auth.signOut({ scope: "local" }); location.href = APP; };
  $$("[data-gdel]", v).forEach(b => b.onclick = async () => { const g = gloss().filter((_, i) => i !== +b.dataset.gdel); const cfg = { ...(M.cfg || {}), glossary: g };
    try { ok(await sb.from("wt_companies").update({ config: cfg }).eq("id", M.co.id)); M.cfg = cfg; M.co.config = cfg; toast("המונח נמחק"); VIEWS.set(v); } catch (e) { toast(errHe(e), true); } });
};

/* ---------- מנוי ---------- */
const tiersTable = (sel) => `<div class="tiers">${tiers().map(t => `<label class="tier ${sel && sel === t ? "on" : ""}"><input type="radio" name="tier" value="${t.max ?? ""}" ${sel && sel === t ? "checked" : ""}><span>${tierName(t)}</span><b>${esc(String(t.price))} ₪<small> לחודש</small></b></label>`).join("")}</div>`;
async function upgradeSheet(limitHit) {
  const pc = M.planCfg || {}; let pend = [];
  try { pend = ok(await sb.from("wt_upgrades").select("id,created_at").eq("company_id", M.co.id).is("handled_at", null)); } catch {}
  const need = Math.max(activeN() + (limitHit ? 1 : 0), isPaid() && M.co.plan_max != null ? M.co.plan_max + 1 : 0, freeN() + 1); const rec = tierFor(need);
  sheet("שדרוג למנוי", `${limitHit ? `<div class="note">${I("alert")}<div>${isPaid() ? `המנוי הנוכחי מאפשר עד ${M.co.plan_max} עובדים פעילים.` : `במסלול החינמי אפשר עד ${freeN()} עובדים פעילים.`} כדי להוסיף עובד, אפשר לעבור למדרגה גדולה יותר, או לסמן עובד שכבר לא עובד כ"לא פעיל".</div></div>` : ""}
    <p class="muted">המחיר לפי מספר העובדים הפעילים. כל האפשרויות כלולות בכל מדרגה: קול, תמונות, הדרכות, דוחות ותזכורות. כרגע יש לך ${activeN()} עובדים פעילים.</p>${tiersTable(rec)}
    <h4>איך משלמים</h4><p>${esc(pc.pay || "")}</p><p class="muted">אחרי התשלום לוחצים "שלחתי תשלום", והמנוי נפתח בהקדם.</p>
    ${pend.length ? `<div class="note ok">${I("check")}<div>הבקשה שלך התקבלה ב־${fmtD(pend[0].created_at)} וממתינה לאישור.</div></div>` : `<label>פרטים לזיהוי התשלום (שם המשלם, 4 ספרות אחרונות של הטלפון וכדומה)<input id="un"></label>
    <div class="sfoot"><button class="btn pri" id="us">${I("send")} שלחתי תשלום, הפעילו לי מנוי</button></div>`}`, (o, close) => {
    $$("input[name=tier]", o).forEach(x => x.onchange = () => $$(".tier", o).forEach(l => l.classList.toggle("on", l.contains(x) && x.checked)));
    if ($("#us", o)) $("#us", o).onclick = async () => { $("#us", o).disabled = true;
      const v = $("input[name=tier]:checked", o)?.value; const t = tiers().find(x => String(x.max ?? "") === v) || rec;
      try { const r = ok(await sb.from("wt_upgrades").insert({ company_id: M.co.id, name: M.myName, note: $("#un", o).value.trim() || null, tier_max: t.max ?? null, price: t.price }).select("id").single()); ping("upgrade", r.id); close(); toast("הבקשה נשלחה. המנוי יופעל אחרי אישור התשלום"); }
      catch (e) { toast(errHe(e), true); unhold($("#us", o)); } };
  });
}
async function adminPanel(box) {
  const [cos, ups] = await Promise.all([sb.from("wt_companies").select("id,name,plan,paid_until,plan_max,created_at").order("created_at", { ascending: false }).then(ok), sb.from("wt_upgrades").select("*").is("handled_at", null).order("created_at").then(ok)]);
  const pc = M.planCfg || {}; const cName = id => cos.find(c => c.id === id)?.name || "";
  const st = c => c.plan === "pro" ? (c.paid_until && c.paid_until < today() ? `<span class="pill wait">פג ב־${new Date(c.paid_until).toLocaleDateString("he-IL")}</span>` : `<span class="pill on">${c.plan_max == null ? "ללא הגבלה" : "עד " + c.plan_max} · ${c.paid_until ? "עד " + new Date(c.paid_until).toLocaleDateString("he-IL") : "ללא תפוגה"}</span>`) : `<span class="pill">חינם</span>`;
  const tOpts = sel => tiers().map(t => `<option value="${t.max ?? ""}" ${String(t.max ?? "") === String(sel ?? "") ? "selected" : ""}>${tierName(t)} · ${t.price} ₪</option>`).join("");
  box.innerHTML = `<section class="panel adm"><div class="ph"><h2>${I("briefcase")} מנויים (רק לך)</h2></div><div class="pb">
    ${ups.length ? `<h4>בקשות שממתינות (${ups.length})</h4><div class="list">${ups.map(u => `<div class="li static"><span class="av sq">${I("bell")}</span><div class="lt"><b>${esc(cName(u.company_id))}</b><small>${u.price ? `${u.tier_max == null ? "ללא הגבלה" : "עד " + u.tier_max + " עובדים"} · ${u.price} ₪ · ` : ""}${esc(u.name || "")}${u.note ? " · " + esc(u.note) : ""} · ${fmtD(u.created_at)} ${fmtT(u.created_at)}</small></div><button class="btn pri sm" data-act="${u.company_id}" data-m="1" data-t="${u.tier_max ?? ""}">הפעלה לחודש</button><button class="btn sm" data-rej="${u.id}">דחייה</button></div>`).join("")}</div>` : `<p class="muted">אין בקשות חדשות.</p>`}
    <h4>כל העסקים (${cos.length})</h4><table class="grid"><thead><tr><th>עסק</th><th>מצב</th><th></th></tr></thead><tbody>${cos.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${st(c)}</td><td class="end"><select class="tsel" data-ts="${c.id}">${tOpts(c.plan === "pro" ? c.plan_max : tiers()[0]?.max)}</select><button class="btn sm" data-act="${c.id}" data-m="1">+ חודש</button><button class="btn sm" data-act="${c.id}" data-m="12">+ שנה</button>${c.plan === "pro" ? `<button class="btn sm ghost" data-off="${c.id}">ביטול</button>` : ""}</td></tr>`).join("")}</tbody></table>
    <h4>הגדרות המסלול</h4><label>עובדים בחינם<input type="number" id="pf" min="0" value="${esc(String(freeN()))}"></label>
    <div class="trows">${[...tiers(), {}, {}].slice(0, Math.max(tiers().length + 1, 5)).map((t, i) => `<div class="row2"><label>${i ? "" : "עד כמה עובדים (ריק = ללא הגבלה)"}<input type="number" min="1" data-tm="${i}" value="${t.max ?? ""}" ${t.price == null ? `placeholder="מדרגה נוספת"` : ""}></label><label>${i ? "" : "מחיר לחודש (₪)"}<input type="number" min="0" data-tp="${i}" value="${t.price ?? ""}"></label></div>`).join("")}</div>
    <label>איך משלמים (הלקוח רואה את זה)<input id="pw" value="${esc(pc.pay || "")}"></label><button class="btn" id="psv">${I("save")} שמירת ההגדרות</button></div></section>`;
  const addM = (d, m) => { const x = new Date((d && d >= today() ? d : today()) + "T12:00:00"); x.setMonth(x.getMonth() + m); return x.toLocaleDateString("en-CA"); };
  $$("[data-act]", box).forEach(b => b.onclick = async () => { const c = cos.find(x => x.id === b.dataset.act); const until = addM(c.plan === "pro" ? c.paid_until : null, +b.dataset.m);
    const tv = b.dataset.t !== undefined ? b.dataset.t : $(`[data-ts="${c.id}"]`, box)?.value; const plan_max = tv === "" || tv == null ? null : +tv;
    try { ok(await sb.from("wt_companies").update({ plan: "pro", paid_until: until, plan_max }).eq("id", c.id)); await sb.from("wt_upgrades").update({ handled_at: new Date().toISOString() }).eq("company_id", c.id).is("handled_at", null);
      if (c.id === M.co.id) { M.co.plan = "pro"; M.co.paid_until = until; M.co.plan_max = plan_max; } toast(`המנוי של ${c.name} פעיל עד ${new Date(until).toLocaleDateString("he-IL")}, ${plan_max == null ? "ללא הגבלת עובדים" : "עד " + plan_max + " עובדים"}`); mgrRender(true); } catch (e) { toast(errHe(e), true); } });
  $$("[data-rej]", box).forEach(b => b.onclick = async () => { if (!confirm("לדחות את הבקשה?")) return; ok(await sb.from("wt_upgrades").update({ handled_at: new Date().toISOString() }).eq("id", b.dataset.rej)); mgrRender(true); });
  $$("[data-off]", box).forEach(b => b.onclick = async () => { if (!confirm("לבטל את המנוי ולהחזיר למסלול החינמי?")) return; ok(await sb.from("wt_companies").update({ plan: "free", paid_until: null, plan_max: null }).eq("id", b.dataset.off)); if (b.dataset.off === M.co.id) { M.co.plan = "free"; M.co.paid_until = null; M.co.plan_max = null; } mgrRender(true); });
  $("#psv", box).onclick = async () => { const rows = $$("[data-tm]", box).map(x => ({ max: x.value === "" ? null : +x.value, price: $(`[data-tp="${x.dataset.tm}"]`, box).value })).filter(t => t.price !== "").map(t => ({ max: t.max, price: +t.price }));
    if (rows.filter(t => t.max == null).length > 1) return toast("רק מדרגה אחת יכולה להיות ללא הגבלה", true);
    const val = { free_workers: +$("#pf", box).value || 0, tiers: rows, pay: $("#pw", box).value.trim() };
    try { ok(await sb.from("wt_settings").upsert({ key: "plan", val })); M.planCfg = val; toast("ההגדרות נשמרו"); } catch (e) { toast(errHe(e), true); } };
}

/* ---------- דוח חודשי להדפסה ---------- */
function monthSheet() {
  const d = new Date(); const m0 = new Date(d.getFullYear(), d.getMonth() - (d.getDate() < 8 ? 1 : 0), 1).toLocaleDateString("en-CA").slice(0, 7);
  sheet("דוח חודשי", `<p class="muted">דוח מסודר לכל עובד: ימי עבודה, שעות, משימות שבוצעו והדרכות שנחתמו. נפתח להדפסה או לשמירה כ־PDF.</p>
    <div class="row2"><label>חודש<input type="month" id="mm" value="${m0}"></label><label>עובד<select id="mw"><option value="">כל העובדים</option>${M.workers.map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("")}</select></label></div>
    <div class="sfoot"><button class="btn pri" id="mg">${I("print")} הפקת הדוח</button></div>`, (o, close) => {
    $("#mg", o).onclick = async () => { const ym = $("#mm", o).value; if (!ym) return need($("#mm", o), "יש לבחור חודש"); const wid = $("#mw", o).value; $("#mg", o).disabled = true; hold($("#mg", o)).innerHTML = `<span class="sp"></span> מכין…`;
      try { await monthReport(ym, wid); close(); } catch (e) { toast(errHe(e), true); unhold($("#mg", o)); } };
  });
}
async function monthReport(ym, wid) {
  const [y, m] = ym.split("-").map(Number); const from = new Date(y, m - 1, 1), to = new Date(y, m, 1);
  const wv = window.open("", "_blank"); if (!wv) throw new Error("הדפדפן חסם חלון חדש. יש לאפשר חלונות קופצים לאתר");
  wv.document.write(`<p style="font-family:Arial;padding:40px">מכין את הדוח…</p>`);
  const [att, tasks, docs, signs] = await Promise.all([
    sb.from("wt_attendance").select("*").eq("company_id", M.co.id).gte("at", new Date(from - MAX_SHIFT).toISOString()).lt("at", new Date(+to + MAX_SHIFT).toISOString()).order("at").then(ok),
    sb.from("wt_tasks").select("worker_id,title,status,done_at,due").eq("company_id", M.co.id).gte("due", from.toLocaleDateString("en-CA")).lt("due", to.toLocaleDateString("en-CA")).then(ok),
    sb.from("wt_docs").select("id,title,kind,worker_id,need_sign").eq("company_id", M.co.id).then(ok),
    sb.from("wt_signs").select("doc_id,worker_id,signed_at").then(ok)]);
  const ws = M.workers.filter(w => wid ? w.id === wid : (w.active || att.some(a => a.worker_id === w.id)));
  const monthName = from.toLocaleDateString("he-IL", { month: "long", year: "numeric" });
  const h = x => esc(x);
  const pages = ws.map(w => {
    const days = shifts(att.filter(a => a.worker_id === w.id)).filter(x => x.day >= dayOf(from) && x.day < dayOf(to)).sort((a, b) => a.day.localeCompare(b.day)).map(x => ({ ...x, hrs: x.hours }));
    const total = days.reduce((a, x) => a + x.hrs, 0);
    const tw = tasks.filter(x => x.worker_id === w.id || !x.worker_id); const tDone = tw.filter(x => x.status === "done").length;
    const myDocs = docs.filter(d => d.need_sign && (!d.worker_id || d.worker_id === w.id));
    return `<section class="pg"><div class="hd"><div><h1>דוח חודשי · ${h(monthName)}</h1><p>${h(M.co.name)}</p></div><div class="nm"><b>${h(w.name)}</b><span>${h(langName(w.lang || "en"))}${w.job ? " · " + h(w.job) : ""}</span></div></div>
      <div class="k"><div><b>${days.length}</b><span>ימי עבודה</span></div><div><b>${total.toFixed(1)}</b><span>שעות</span></div><div><b>${tDone}/${tw.length}</b><span>משימות שבוצעו</span></div><div><b>${myDocs.filter(d => signs.some(s => s.doc_id === d.id && s.worker_id === w.id)).length}/${myDocs.length}</b><span>מסמכים שנחתמו</span></div></div>
      <h2>נוכחות</h2>${days.length ? `<table><tr><th>תאריך</th><th>יום</th><th>כניסה</th><th>יציאה</th><th>שעות</th></tr>${days.map(x => `<tr><td>${dayStart(x.day).toLocaleDateString("he-IL")}</td><td>${dayStart(x.day).toLocaleDateString("he-IL", { weekday: "long" })}</td><td>${x.first ? fmtT(x.first.at) : "—"}</td><td>${x.last ? fmtT(x.last.at) : ""}${x.open || x.miss ? " לא הוחתמה יציאה" : x.last ? "" : "—"}</td><td>${x.hrs ? x.hrs.toFixed(2) : "—"}</td></tr>`).join("")}<tr class="tot"><td colspan="4">סה״כ</td><td>${total.toFixed(2)}</td></tr></table>` : `<p class="mut">אין החתמות בחודש זה.</p>`}
      <h2>הדרכות ומסמכים לחתימה</h2>${myDocs.length ? `<table><tr><th>מסמך</th><th>סוג</th><th>נחתם</th></tr>${myDocs.map(d => { const sg = signs.find(s => s.doc_id === d.id && s.worker_id === w.id); return `<tr><td>${h(d.title)}</td><td>${DOCK[d.kind] || ""}</td><td>${sg ? new Date(sg.signed_at).toLocaleString("he-IL") : "טרם נחתם"}</td></tr>`; }).join("")}</table>` : `<p class="mut">אין מסמכים לחתימה.</p>`}
      <div class="sig"><span>חתימת העובד: ____________</span><span>חתימת המנהל: ____________</span></div></section>`; }).join("");
  wv.document.open();
  wv.document.write(`<!DOCTYPE html><html dir="rtl" lang="he"><meta charset="utf-8"><title>דוח חודשי ${h(ym)}</title><style>
    body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:0}.pg{padding:36px 40px;page-break-after:always}.pg:last-child{page-break-after:auto}
    .hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #0b2545;padding-bottom:14px}h1{margin:0;font-size:22px;color:#0b2545}.hd p{margin:4px 0 0;color:#64748b}
    .nm{text-align:left}.nm b{display:block;font-size:20px}.nm span{color:#64748b;font-size:13px}
    .k{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}.k div{border:1px solid #e2e8f0;border-radius:8px;padding:10px 12px}.k b{display:block;font-size:20px;color:#0b2545}.k span{font-size:12px;color:#64748b}
    h2{font-size:15px;margin:22px 0 8px;color:#0b2545}table{width:100%;border-collapse:collapse;font-size:13px}th{background:#f1f5f9;text-align:right}th,td{border:1px solid #e2e8f0;padding:6px 8px}
    .tot td{font-weight:bold;background:#f8fafc}.mut{color:#64748b;font-size:13px}.sig{display:flex;justify-content:space-between;margin-top:40px;font-size:13px}
    @media print{.pg{padding:16px 0}}</style><body>${pages || `<p style="padding:40px">אין נתונים לחודש זה.</p>`}<script>setTimeout(()=>print(),400)<\/script></body></html>`);
  wv.document.close();
}

/* ---------- טפסים מותאמים (מנהל) ---------- */
VIEWS.forms = async v => {
  const forms = M.cfg.forms || []; const fid = M.formSel && forms.some(f => f.id === M.formSel) ? M.formSel : forms[0]?.id; M.formSel = fid;
  const f = forms.find(x => x.id === fid);
  const ans = fid ? ok(await sb.from("wt_form_answers").select("*").eq("company_id", M.co.id).eq("form_id", fid).order("created_at", { ascending: false }).limit(200)) : [];
  const show = (a, fl) => { const val = a.answers?.[fl.id]; if (val == null || val === "") return `<span class="muted">—</span>`;
    if (fl.type === "yesno") return val === true || val === "yes" ? `<span class="pill on">כן</span>` : `<span class="pill wait">לא</span>`;
    if (fl.type === "text") return esc(a.translated?.[fl.id] || val); return esc(val); };
  v.innerHTML = `<div class="seg wrap">${forms.map(x => `<button data-f="${esc(x.id)}" class="${x.id === fid ? "on" : ""}">${esc(x.title)}</button>`).join("")}</div>
    ${f ? `<section class="panel"><div class="ph"><h2>${esc(f.title)}</h2><small class="muted">${ans.length} מילויים</small><button class="btn sm" id="fcsv">${I("download")} ייצוא</button></div>
    ${ans.length ? `<div class="scroll-x"><table class="grid"><thead><tr><th>עובד</th><th>תאריך</th>${f.fields.map(fl => `<th>${esc(fl.label)}</th>`).join("")}</tr></thead><tbody>${ans.map(a => `<tr><td><b>${esc(wById(a.worker_id)?.name || "")}</b></td><td class="muted">${fmtD(a.created_at)} ${fmtT(a.created_at)}</td>${f.fields.map(fl => `<td>${show(a, fl)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : empty("form", "עוד אין מילויים לטופס הזה. העובדים ממלאים אותו בטלפון, בלשונית הטפסים.")}</section>` : empty("form", "אין טפסים")}`;
  $$("[data-f]", v).forEach(b => b.onclick = () => { M.formSel = b.dataset.f; mgrRender(); });
  if ($("#fcsv")) $("#fcsv").onclick = () => { const rows = [["עובד", "תאריך", ...f.fields.map(x => x.label)], ...ans.map(a => [wById(a.worker_id)?.name || "", new Date(a.created_at).toLocaleString("he-IL"), ...f.fields.map(fl => { const x = a.answers?.[fl.id]; return fl.type === "yesno" ? (x === true ? "כן" : x === false ? "לא" : "") : (fl.type === "text" ? a.translated?.[fl.id] || x || "" : x ?? ""); })])];
    const csv = "﻿" + rows.map(r => r.map(x => csvCell(x)).join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = `${f.title}.csv`; a.click(); };
  // תרגום תשובות חופשיות לעברית ושמירה
  for (const a of ans.slice(0, 40)) { if (!a.lang || a.lang === "he") continue; const need = f.fields.filter(fl => fl.type === "text" && a.answers?.[fl.id] && !a.translated?.[fl.id]); if (!need.length) continue;
    const tr = { ...(a.translated || {}) }; for (const fl of need) { try { const r = await aiTr({ text: String(a.answers[fl.id]), targets: ["he"], src_hint: a.lang, glossary: gloss() }); if (r?.translations?.he) tr[fl.id] = r.translations.he; } catch {} }
    await sb.from("wt_form_answers").update({ translated: tr }).eq("id", a.id); }
};
// תרגום הטפסים ושמות הלשוניות לשפות העובדים (נשמר בהגדרות הלקוח)
const cfgStrings = cfg => { const o = {}; (cfg.forms || []).forEach(f => { o[`f.${f.id}.title`] = f.title || ""; if (f.desc) o[`f.${f.id}.desc`] = f.desc;
  (f.fields || []).forEach(fl => { o[`f.${f.id}.${fl.id}`] = fl.label || ""; (fl.options || []).forEach((op, i) => o[`f.${f.id}.${fl.id}.o${i}`] = op); }); }); return o; };
async function translateCfg() {
  const strs = cfgStrings(M.cfg); if (!Object.keys(strs).length) return; const sig = JSON.stringify(strs).length + ":" + Object.keys(strs).length;
  const i18n = { ...(M.cfg.i18n || {}) }; let changed = false;
  for (const l of actLangs().filter(x => x !== "he")) { if (i18n[l]?._v === sig) continue;
    try { const out = await ai("ui", { lang: l, strings: strs }); const m = { _v: sig }; Object.keys(strs).forEach(k => { if (typeof out?.[k] === "string") m[k] = out[k]; }); i18n[l] = m; changed = true; } catch {} }
  if (changed) { M.cfg = { ...M.cfg, i18n }; try { ok(await sb.from("wt_companies").update({ config: M.cfg }).eq("id", M.co.id)); } catch (e) { console.warn(e); } }
}

/* ---------- בונה: התאמה ללקוח בשפה חופשית ---------- */
const MOD_NAMES = { broadcast: "הודעה לכולם", tasks: "משימות", docs: "נהלים ומסמכים", attendance: "נוכחות", ops: "תפעול", sos: "קריאת חירום", forms: "טפסים מותאמים" };
const FT = { text: "טקסט חופשי", number: "מספר", yesno: "כן / לא", choice: "בחירה מרשימה", date: "תאריך" };
VIEWS.builder = async v => { await builderView(v); if (M.admin) { const box = document.createElement("div"); v.prepend(box); try { await adminPanel(box); } catch (e) { box.innerHTML = `<p class="err">${esc(errHe(e))}</p>`; } } };
async function builderView(v) {
  const draft = M.draft || JSON.parse(JSON.stringify({ ...M.cfg, i18n: undefined })); M.draft = draft; const mods = { ...Object.fromEntries(Object.keys(MOD_NAMES).map(k => [k, true])), ...(draft.modules || {}) };
  const dirty = JSON.stringify({ ...draft, i18n: undefined }) !== JSON.stringify({ ...M.cfg, i18n: undefined });
  v.innerHTML = `<div class="cols">
    <section class="panel"><div class="ph"><h2>${I("wand")} מה הלקוח צריך?</h2></div><div class="pb">
      <p class="muted">כתוב בעברית חופשית. לדוגמה: "קבלן בניין, בלי נוכחות, צבעים כתום ואפור, טופס בדיקת ציוד כל בוקר עם רתמה, קסדה ונעליים, ולקרוא לעובדים פועלים".</p>
      <textarea id="req" rows="6" placeholder="תאר את הצרכים של ${esc(M.co.name)}…"></textarea>
      <div class="sfoot"><button class="btn pri" id="go">${I("wand")} בנה לפי הבקשה</button></div>
      ${(M.bLog || []).length ? `<h4>מה ביקשת עד עכשיו</h4><div class="list">${M.bLog.map(x => `<div class="li static"><div class="lt"><small style="white-space:normal">${esc(x)}</small></div></div>`).join("")}</div>` : ""}
      ${draft.summary ? `<div class="note">${I("check")}<div>${esc(draft.summary)}</div></div>` : ""}</div></section>
    <section class="panel"><div class="ph"><h2>התוצאה ${dirty ? `<span class="pill wait">לא נשמר</span>` : `<span class="pill on">פעיל אצל הלקוח</span>`}</h2></div><div class="pb">
      <h4>צבעים</h4><div class="row2"><label>צבע ראשי<input type="color" id="c1" value="${esc(draft.brand?.color || "#0b2545")}"></label><label>צבע הדגשה<input type="color" id="c2" value="${esc(draft.brand?.accent || "#0d9488")}"></label></div>
      <h4>מודולים</h4><div class="mods">${Object.entries(MOD_NAMES).map(([k, n]) => `<label class="chk"><input type="checkbox" data-m="${k}" ${mods[k] !== false ? "checked" : ""}> ${n}</label>`).join("")}</div>
      <h4>שמות בתפריט</h4><div class="row2">${[["home", "סקירה"], ["workers", "עובדים"], ["msgs", "הודעות"], ["tasks", "משימות"], ["docs", "נהלים"], ["att", "נוכחות"], ["ops", "תפעול"], ["forms", "טפסים"]].map(([k, d]) => `<label>${d}<input data-l="${k}" value="${esc(draft.labels?.[k] || "")}" placeholder="${d}"></label>`).join("")}</div>
      <label>איך הלקוח קורא לעובד<input id="wtt" value="${esc(draft.worker_title || "")}" placeholder="עובד"></label>
      <h4>טפסים (${(draft.forms || []).length})</h4>${(draft.forms || []).map((f, i) => `<div class="fbox"><div class="fh"><b>${esc(f.title)}</b><button class="btn icon ghost" data-rf="${i}" title="הסרה">${I("trash")}</button></div>${f.desc ? `<small class="muted">${esc(f.desc)}</small>` : ""}
        <ul>${(f.fields || []).map(fl => `<li>${esc(fl.label)} <span class="chip">${FT[fl.type] || fl.type}${fl.options?.length ? ": " + fl.options.map(esc).join(" / ") : ""}</span>${fl.required ? " *" : ""}</li>`).join("")}</ul></div>`).join("") || `<p class="muted">אין טפסים. כתוב בבקשה איזה טופס הלקוח צריך.</p>`}
      <div class="sfoot"><button class="btn pri" id="sv" ${dirty ? "" : "disabled"}>${I("save")} שמירה והפעלה אצל הלקוח</button><button class="btn" id="rv" ${dirty ? "" : "disabled"}>ביטול שינויים</button></div></div></section></div>`;
  const sync = () => { draft.brand = { color: $("#c1").value, accent: $("#c2").value }; draft.modules = Object.fromEntries($$(".mods [data-m]").map(x => [x.dataset.m, x.checked]));
    draft.labels = Object.fromEntries($$("[data-l]").map(x => [x.dataset.l, x.value.trim()])); draft.worker_title = $("#wtt").value.trim(); };
  $$("#c1,#c2,.mods [data-m],[data-l],#wtt").forEach(x => { x.oninput = () => { $("#sv").disabled = $("#rv").disabled = false; }; x.onchange = () => { sync(); applyBrand(draft); setTimeout(() => { if (M.draft === draft && M.view === "builder" && $("#sv")) mgrRender(true); }, 250); }; });
  $$("[data-rf]").forEach(b => b.onclick = () => { draft.forms.splice(+b.dataset.rf, 1); mgrRender(true); });
  $("#rv").onclick = () => { M.draft = null; applyBrand(M.cfg); mgrRender(true); };
  $("#sv").onclick = async () => { sync(); const cfg = { ...draft, i18n: M.cfg.i18n || {} };
    try { ok(await sb.from("wt_companies").update({ config: cfg }).eq("id", M.co.id)); M.cfg = cfg; M.co.config = cfg; M.draft = null; toast("ההתאמה נשמרה ופעילה אצל הלקוח"); mgrRender(); translateCfg(); } catch (e) { toast(errHe(e), true); } };
  $("#go").onclick = async () => { const request = $("#req").value.trim(); if (!request) return need($("#req"), "קודם כתוב מה לבנות"); sync(); $("#go").disabled = true; $("#go").innerHTML = `<span class="sp"></span> בונה…`;
    try { const out = await ai("builder", { config: { ...draft, i18n: undefined }, request });
      if (!out || typeof out !== "object" || !out.modules) throw new Error("התשובה לא תקינה, נסה לנסח שוב");
      out.forms = (out.forms || []).filter(f => f && f.id && f.title && Array.isArray(f.fields)).map(f => ({ ...f, id: String(f.id).replace(/[^a-z0-9_]/gi, "_").slice(0, 40), fields: f.fields.filter(fl => fl && fl.id && fl.label).map(fl => ({ ...fl, id: String(fl.id).replace(/[^a-z0-9_]/gi, "_").slice(0, 40), type: FT[fl.type] ? fl.type : "text" })) }));
      M.draft = out; M.bLog = [...(M.bLog || []), request]; applyBrand(out); toast("נבנה. בדוק את התוצאה ושמור"); }
    catch (e) { toast("הבנייה נכשלה. " + errHe(e), true); }
    mgrRender(true); };
}

function showHelp() {
  sheet("הוראות שימוש", `<div class="help">
  <h4>העיקרון</h4><p>אתה כותב בעברית, וכל עובד מקבל בשפה שלו: תאילנדית, רוסית, ערבית, אמהרית ועוד. העובד עונה בשפה שלו, ואתה קורא את התשובה בעברית.</p>
  <h4>1. הוספת עובד</h4><p>במסך "עובדים" לוחצים "עובד חדש", ממלאים שם ובוחרים שפה. מתקבלים קוד הזמנה בן 6 ספרות, קישור וברקוד. שולחים לעובד בוואטסאפ. העובד פותח את הקישור בטלפון ולוחץ "הצטרפות", בלי סיסמה ובלי הרשמה.</p>
  <h4>2. שיחות</h4><p>במסך "הודעות" בוחרים עובד. סימון וי אחד אומר שההודעה נשלחה, ושני סימונים בירוק אומרים שהעובד קרא. "התרגום שנשלח" מציג את מה שהעובד רואה.</p>
  <h4>הודעה קולית</h4><p>בשיחה לוחצים על סמל המיקרופון ומדברים בעברית. לוחצים שוב כדי לעצור, וההודעה נשלחת. העובד שומע את ההקלטה ורואה מתחתיה את הדברים כתובים בשפה שלו. גם העובד יכול להקליט בשפה שלו, ואצלך מופיעה ההקלטה עם התמלול בעברית. הקלטה אחת עד שתי דקות.</p>
  <h4>תמונה עם סימון</h4><p>בשיחה לוחצים על סמל המצלמה, מצלמים או בוחרים תמונה, ומסמנים עליה באדום: "סימון" לציור חופשי ו"עיגול" כדי להקיף מקום. "ביטול" מוחק את הסימון האחרון. אפשר להוסיף כמה מילים בעברית, והן מתורגמות לעובד. גם העובד יכול לשלוח תמונה.</p>
  <h4>3. הודעה לכל העובדים</h4><p>נשלחת לכולם, כל אחד בשפה שלו. לחיצה על ההודעה ברשימה מציגה מי קרא ומי עדיין לא.</p>
  <h4>4. משימות</h4><p>כל שורה היא משימה. בוחרים עובד מסוים או את כולם ותאריך. העובד מסמן כשסיים, ואתה רואה את השעה.</p>
  <h4>5. הדרכות בטיחות, נהלים ומסמכים</h4><p>לוחצים "הדרכה או נוהל". ב"הדרכת בטיחות" יש תבניות מוכנות לפתיחה: עבודה בחום, עבודה בגובה, הרמת משאות, ריסוס וחומרים מסוכנים וציוד מגן אישי. לוחצים על תבנית, מתקנים לפי העסק ומפרסמים. כל עובד מקבל את ההדרכה בשפה שלו, רואה אותה בראש המסך הראשי עד שהוא חותם "קראתי והבנתי", ומקבל התראה לטלפון. בעמוד המסמך רואים מי חתם ומתי, ואפשר להדפיס דוח. התבניות הן נקודת התחלה בלבד, ויש להתאים אותן להנחיות הממונה על הבטיחות.</p>
  <h4>6. נוכחות ודוח חודשי</h4><p>העובד מחתים "התחלת עבודה" ו"סיום עבודה" בטלפון, והמיקום נשמר. במסך "נוכחות" רואים שעות לפי יום, את המיקום על המפה, ואפשר לייצא לאקסל. "דוח חודשי" מפיק דף מסודר לכל עובד: ימי עבודה, כניסה ויציאה בכל יום, סך השעות, משימות שבוצעו והדרכות שנחתמו, עם מקום לחתימת העובד והמנהל. בוחרים חודש ועובד, או את כל העובדים, והדוח נפתח להדפסה. כדי לשמור כ־PDF בוחרים במסך ההדפסה "שמירה כ־PDF".</p>
  <h4>תפעול: מסמכים, משמרות, חופשות, תקלות ושלטים</h4><p><b>מסמכים:</b> רושמים עד מתי הויזה, הדרכון או הביטוח בתוקף. מי שהתוקף שלו נגמר בתוך 30 יום מופיע במסך הראשי, ולחיצה על "תזכורת" שולחת לעובד הודעה בשפה שלו. התזכורת לא נשלחת לבד.</p><p><b>משמרות:</b> לוחצים על משבצת כדי להחליף בין בוקר, ערב, לילה וחופש, ואז "שליחה לעובדים". רק מי שהסידור שלו השתנה מקבל הודעה.</p><p><b>חופשות:</b> העובד מבקש מהמסך הראשי שלו, ואתה מאשר או דוחה. חופשה שאושרה מופיעה בסידור.</p><p><b>תקלות:</b> העובד כותב בשפה שלו ויכול לצרף תמונה ולסמן שיש סכנה לאנשים. כשמסמנים שהתקלה טופלה, הוא מקבל הודעה.</p><p><b>שלטים:</b> כותבים בעברית, בוחרים שפות, מתקנים את התרגום אם צריך ומדפיסים.</p>
  <h4>תפעול: הדרכות, קליטה, דיור, קבוצות וביקורת</h4><p><b>הדרכות:</b> רושמים הדרכה שהייתה פנים אל פנים, רואים מי עוד לא רשום, ושולחים מבחן של שלוש שאלות בשפת העובד. את הפנקס אפשר להדפיס עם מקום למספר דרכון ולחתימה.</p><p><b>קליטת עובד:</b> רשימת צעדים שנשלחת לעובד כמשימות.</p><p><b>דיור:</b> מי גר באיזו דירה. העובד רואה את הכתובת שלו.</p><p><b>הודעה לקבוצה:</b> בוחרים עובדים אחד אחד או לפי תפקיד.</p><p><b>תיק לביקורת:</b> דף להדפסה לכל עובד, עם כל מה שנרשם עליו.</p>
  <h4>נוכחות: אזור עבודה ושעות נוספות</h4><p>בתחתית מסך "נוכחות" מגדירים אזורים שרק בהם אפשר להתחיל עבודה, ומחשבים שעות נוספות לחודש עם קובץ לשכר. החישוב יומי, ולא כולל שבת, חג, לילה ושעות נוספות שבועיות.</p>
  <h4>עובד בלי אינטרנט</h4><p>העובד רואה את המידע האחרון שנשמר בטלפון, וההודעות שהוא כותב נשלחות כשהחיבור חוזר. קריאת חירום והחתמת נוכחות עובדות רק עם אינטרנט.</p>
  <h4>סיכום שבועי</h4><p>בתחילת כל שבוע, בפעם הראשונה שנכנסים, נפתח סיכום של שבעת הימים האחרונים: לכל עובד כמה ימים עבד, כמה הודעות לא קרא וכמה חתימות חסרות. אפשר לפתוח אותו בכל זמן בכפתור "סיכום שבועי" במסך הראשי.</p>
  <h4>העובד לא הבין</h4><p>ליד כל הודעה אצל העובד יש כפתור "לא הבנתי". כשהוא לוחץ, מופיעה אצלך בשיחה הודעה שהוא לא הבין, עם כפתור "ניסוח פשוט יותר". הניסוח הפשוט נכתב בתיבה, ואתה מתקן אם צריך ושולח.</p>
  <h4>הקראה לעובד</h4><p>ליד כל הודעה ובכל הדרכה יש לעובד כפתור הקראה בקול בשפה שלו. זה עוזר לעובדים שקשה להם לקרוא. בשפות שאין להן קול בטלפון של העובד, ההקראה לא תעבוד.</p>
  <h4>תיקון תרגום ומילון העסק</h4><p>בשיחה, תחת "התרגום שנשלח", יש "התרגום לא נכון? תיקון". כותבים את המילה ומה הכוונה. המונח נשמר במילון העסק, וכל ההודעות מתורגמות לפיו מעכשיו. ההודעה עצמה מתורגמת מחדש. את המילון רואים ב"הגדרות".</p>
  <h4>מה התעדכן</h4><p>קול חלש מוגבר לבד בהקלטות ובמתמלל. המתמלל לא חוזר על מילים, ולא מוחק מה שנאמר לפני הפסקה. הקלטות ותרגומים נבדקים, ומה שחזר בשפה לא נכונה מתורגם שוב. בנוכחות, משמרת שעוברת את חצות נספרת במלואה ביום שבו התחילה, וכניסה בלי יציאה מסומנת "חסרה יציאה". קריאת חירום וכניסה לעבודה נשלחות גם כשהטלפון לא נותן מיקום. כשחסר פרט, המערכת אומרת מה חסר, ואחרי תקלה אפשר ללחוץ שוב. נוסף מסך "תפעול": תוקף ויזות ומסמכים, סידור משמרות, בקשות חופשה, דיווח תקלות ושלטים דו־לשוניים.</p>
  <h4>מתמלל</h4><p>בשיחה עם עובד, ליד כפתור ההקלטה, וגם ב"הודעה לכל העובדים", יש כפתור מתמלל. לוחצים ומדברים בעברית: המילים נכתבות בתיבה תוך כדי דיבור, ולחיצה נוספת עוצרת. המתמלל מקשיב לעברית בלבד. אפשר לתקן ורק אז לשלוח, והעובד מקבל אותו מתורגם. גם לעובד יש כפתור כזה בשפה שלו.</p>
  <h4>7. קריאת חירום</h4><p>לעובד יש כפתור חירום. כשהוא לוחץ עליו, מופיע אצלך פס אדום עם צליל, שם העובד, המיקום וכפתור חיוג, וגם התראה לטלפון.</p>
  <h4>התראות לטלפון</h4><p>במסך "הגדרות" לוחצים "הפעלת התראות במכשיר הזה" ומאשרים. מעכשיו כל הודעה מעובד, הודעה קולית או קריאת חירום מקפיצה התראה, גם כשהמערכת סגורה, ותוכן ההודעה כבר מתורגם לעברית. צריך להפעיל בכל מכשיר בנפרד: בטלפון ובמחשב. העובד מקבל במסך הראשי כפתור "הפעלת התראות", ואז מקבל התראה על כל הודעה, משימה או הדרכה חדשה בשפה שלו. באייפון ההתראות עובדות רק אחרי "הוספה למסך הבית".</p>
  <h4>אתרי עבודה</h4><p>לעסק עם כמה אתרים, חוות או סניפים: ב"הגדרות", תחת "אתרי עבודה", מוסיפים אתרים, ובכרטיס של כל עובד בוחרים את האתר שלו. בראש המסך מופיעה בחירה "כל האתרים" או אתר מסוים, ואז הסקירה, העובדים, ההודעות, המשימות, הנוכחות והדוח החודשי מציגים רק את העובדים של האתר. "הודעה לכולם" כשאתר מסוים נבחר מאפשרת לשלוח רק לעובדי האתר.</p>
  <h4>תזכורות אוטומטיות</h4><p>ב"הגדרות", תחת "תזכורות אוטומטיות", בוחרים: תזכורת לעובד שלא החתים כניסה עד שעה מסוימת, ותזכורת לעובד שלא חתם על מסמך או הדרכה. בוחרים שעה וימים ולוחצים "שמירת התזכורות". העובד מקבל את התזכורת בשפה שלו, בהודעה ובהתראה לטלפון, פעם אחת ביום לכל היותר.</p>
  <h4>המנוי</h4><p>המחיר נקבע לפי מספר העובדים הפעילים, וכל האפשרויות כלולות בכל מדרגה. במסלול החינמי אפשר מספר קטן של עובדים. ב"הגדרות", תחת "המנוי", לוחצים "שדרוג למנוי", בוחרים מדרגה, משלמים לפי ההוראות ולוחצים "שלחתי תשלום". אחרי אישור התשלום המנוי נפתח. עובד שכבר לא עובד אפשר לסמן "לא פעיל", והוא לא נספר.</p>
  ${M.admin ? `<h4>ניהול מנויים (רק לך)</h4><p>בראש מסך "בונה" מופיעות בקשות המנוי החדשות, ומקבלים עליהן גם התראה לטלפון. ליד כל בקשה רואים את המדרגה שהלקוח בחר ואת המחיר. אחרי שהתשלום הגיע, לוחצים "הפעלה לחודש". בטבלת העסקים בוחרים מדרגה ומאריכים בחודש או בשנה, או מבטלים. ב"הגדרות המסלול" משנים את מספר העובדים בחינם, את המדרגות והמחירים, ואת הוראות התשלום שהלקוח רואה.</p>` : ""}
  <h4>8. מנהלים נוספים</h4><p>במסך "הגדרות" מופיע קוד מנהלים. מנהל נוסף נכנס עם המייל שלו, בוחר "הצטרפות כמנהל" ומקליד את הקוד.</p>
  <h4>9. כניסה למערכת</h4><p>נכנסים עם מייל וסיסמה. בפעם הראשונה בוחרים "חשבון חדש", מקלידים מייל וסיסמה, ונכנסים מיד, בלי לחכות למייל. מי ששכח סיסמה לוחץ "שכחתי סיסמה".</p>
  <h4>10. טפסים מותאמים</h4><p>אם הוגדרו לעסק טפסים, למשל בדיקת ציוד יומית, העובד ממלא אותם בטלפון בשפה שלו. במסך "טפסים" רואים את כל המילויים, והתשובות החופשיות מתורגמות לעברית. אפשר לייצא לאקסל.</p>
  ${M.admin ? `<h4>11. בונה (רק לך)</h4><p>במסך "בונה" כותבים בעברית חופשית מה הלקוח צריך, ולוחצים "בנה לפי הבקשה". המערכת מתאימה את הצבעים, המודולים, שמות התפריט והטפסים. אפשר לתקן ידנית, ואחרי "שמירה והפעלה" השינוי פעיל מיד אצל הלקוח ואצל העובדים שלו. הטפסים מתורגמים אוטומטית לשפות העובדים. כדי להקים לקוח חדש: הגדרות, פתיחת עסק נוסף, בונים לו התאמה, ושולחים לו את קוד המנהלים.</p>` : ""}
  <h4>מדריך למעסיק חדש</h4><p>מדריך קצר בחמישה צעדים, שאפשר לשלוח ללקוח או להדפיס: <a href="start.html" target="_blank">איך מתחילים</a>.</p>
  <h4>עדכונים ותקלות טעינה</h4><p>כשיש גרסה חדשה, המערכת נטענת מחדש לבד, רק במסך הראשי ואחרי דקה שלא נגעת בה. אם האתר לא נטען, אתה נשאר מחובר ומופיע כפתור "נסה שוב".</p>
  <h4>התקנה כאפליקציה</h4><p>בטלפון: בתפריט הדפדפן בוחרים "הוספה למסך הבית". במחשב: לוחצים על סמל ההתקנה בשורת הכתובת.</p>
  <h4>חשוב לדעת</h4><p>התרגום אוטומטי ועלול לטעות. בהוראות בטיחות חשובות, ודא בעל פה שהעובד הבין.</p></div>`);
}

/* ======================================================================
   עובד
   ====================================================================== */
async function workerJoin(code) {
  const dl = ls.get("wt_wlang") || (navigator.language || "en").slice(0, 2);
  let info = null; if (code) { try { info = ok(await sb.rpc("wt_invite_info", { code })); } catch {} }
  const lang = ls.get("wt_wlang") || info?.lang || (LANGS.some(l => l[0] === dl) ? dl : "en");
  await loadWorkerUi(lang);
  app().innerHTML = `<div class="wjoin"><div class="fcard">${brand()}<h2>${esc(t("joinTitle"))}</h2>${info ? `<div class="co">${I("building")}<b>${esc(info.company)}</b></div>` : ""}
    <label>${esc(t("yourLang"))}<select id="jl">${langOpts(lang)}</select></label>
    <label>${esc(t("code"))}<input id="jc" inputmode="numeric" dir="ltr" maxlength="6" value="${esc(code || "")}"></label>
    <label>${esc(t("yourName"))}<input id="jn" value="${esc(info?.name || "")}"></label>
    <button class="btn pri wide big" id="jb">${esc(t("join"))}</button>${!code ? `<button class="btn ghost wide" id="bk">${I("back")}</button>` : ""}</div></div>`;
  $("#jl").onchange = async e => { ls.set("wt_wlang", e.target.value); workerJoin($("#jc").value.trim()); };
  if ($("#bk")) $("#bk").onclick = chooser;
  $("#jb").onclick = async () => { const c = $("#jc").value.trim(); if (!/^\d{6}$/.test(c)) return toast(t("badCode"), true); $("#jb").disabled = true;
    try { const r = ok(await sb.rpc("wt_join", { code: c, wname: $("#jn").value.trim(), wlang: $("#jl").value })); ls.set("wt_tok", r.token); history.replaceState(null, "", APP); workerApp(r.token); }
    catch (e) { toast(t("badCode"), true); $("#jb").disabled = false; } };
}
const K = { tok: null, me: null, feed: null, tab: "home", poll: null };
const rpc = async (fn, args = {}) => { try { return ok(await sb.rpc(fn, { tok: K.tok, ...args })); } catch (e) { if (offQueue(fn, args, e) || (fn === "wt_read" && isNet(String(e?.message || e)))) return null; throw e; } };
async function workerApp(tok) {
  K.tok = tok; const l0 = ls.get("wt_ulang") || ls.get("wt_off")?.me?.lang; if (l0) uiNow(l0);
  try { K.me = await rpc("wt_me"); } catch (e) { if (/bad token/.test(e.message)) { ls.del("wt_tok"); return workerJoin(""); } if (!offLoad()) return workerOffline(); }
  K.cfg = K.me.config || {}; applyBrand(K.cfg); await loadWorkerUi(K.me.lang || "en"); await loadFeed(); wRender(); if (pushState() === "granted") workerPush(false);
  const tick = async () => { if (document.visibilityState !== "visible") return; await loadFeed(); if (JSON.stringify(K.feed) !== K.shown && !$(".ov") && !busyInput() && !(speechSynthesis?.speaking) && ![...document.querySelectorAll("audio")].some(a => !a.paused)) wRender(true); };
  clearInterval(K.poll); K.poll = setInterval(tick, 15000); if (!K.vis) { K.vis = true; document.addEventListener("visibilitychange", tick); addEventListener("online", tick); }
}
function workerOffline() { app().innerHTML = empty("globe", esc(t("offline")), `<button class="btn pri" onclick="location.reload()">↻</button>`); }
async function loadFeed() { try { K.feed = await rpc("wt_feed"); K.isOff = false; offSave(); if (ls.get(offKey(), []).length) { await offFlush(); K.feed = await rpc("wt_feed"); } } catch (e) { if (isNet(String(e?.message || e))) K.isOff = true; } }
const trOf = (x, field) => { const v = x.translations?.[wLang]; if (!v || x.src_lang === wLang) return field ? x[field] : x.text; return field ? (typeof v === "object" ? v[field] || x[field] : (field === "title" ? v : x[field])) : (typeof v === "object" ? v.text || x.text : v); };
function wRender(keep) {
  const m0 = $(".main"), y = keep ? (m0?.scrollTop || 0) : 0, low = !keep || !m0 || m0.scrollHeight - m0.scrollTop - m0.clientHeight < 120, ta0 = $("#wt"), foc = ta0 && document.activeElement === ta0, draft = ta0 ? ta0.value : K.draft || "", caret = ta0?.selectionStart; K.draft = draft; K.shown = JSON.stringify(K.feed);
  const f = K.feed || { posts: [], tasks: [], docs: [] };
  const unread = f.posts.filter(p => !p.from_worker && !p.read).length, openT = f.tasks.filter(x => x.status === "open").length, needS = f.docs.filter(d => d.need_sign && !d.signed_at).length;
  const c = K.cfg || {}; const tabs = [["home", "home", t("home"), 0], ["msgs", "msg", t("msgs"), unread], modOn(c, "tasks") && ["tasks", "tasks", t("tasks"), openT], modOn(c, "docs") && ["docs", "doc", t("docs"), needS], modOn(c, "forms") && (c.forms || []).length && ["forms", "form", t("forms"), 0]].filter(Boolean);
  if (!tabs.some(x => x[0] === K.tab)) K.tab = "home";
  app().innerHTML = `<div class="wapp"><header class="wtop">${LOGO}<div><b>${esc(K.me.company)}</b><small>${esc(t("hello"))}, ${esc(K.me.name)}</small></div><label class="lsel">${I("globe")}<select id="wl">${langOpts(wLang)}</select></label></header>
    <main class="main" id="wv"></main><nav class="tabs w">${tabs.map(([k, i, n, c]) => `<button data-v="${k}" class="${K.tab === k ? "on" : ""}"><span class="ti">${I(i)}${c ? `<i class="cnt">${c}</i>` : ""}</span><span>${esc(n)}</span></button>`).join("")}</nav></div>`;
  $$(".tabs button").forEach(b => b.onclick = () => { K.tab = b.dataset.v; wRender(); });
  $("#wl").onchange = async e => { const l = e.target.value; await rpc("wt_set_lang", { wlang: l }); K.me.lang = l; await loadWorkerUi(l); wRender(); };
  const v = $("#wv"); WV_[K.tab](v, f); v.scrollTop = K.tab === "msgs" && low ? v.scrollHeight : y;
  const ta1 = $("#wt"); if (ta1 && draft) { ta1.value = draft; if (foc) { ta1.focus(); ta1.setSelectionRange(caret, caret); } }
}
const WV_ = {};
WV_.home = async (v, f) => {
  const on = K.me.clocked === "in";
  const c = K.cfg || {};
  v.innerHTML = `${modOn(c, "attendance") ? `<div class="clock ${on ? "on" : ""}"><small>${new Date().toLocaleDateString(wLang, { weekday: "long", day: "numeric", month: "long" })}</small>
      <div class="st"><span class="led"></span>${on ? `${esc(t("atWork"))} ${fmtT(K.me.clocked_at)}` : esc(t("notAtWork"))}</div>
      <button class="btn big wide ${on ? "light" : "pri"}" id="ck">${on ? I("stop") + esc(t("clockOut")) : I("play") + esc(t("clockIn"))}</button></div>` : ""}
    ${pushState() === "default" ? `<button class="btn wide nbw" id="wnb">${I("bell")} ${esc(t("notifOn"))}</button>` : ""}
    ${f.docs.filter(d => d.kind === "safety" && d.need_sign && !d.signed_at).map(d => `<button class="ann safe" data-sd="${d.id}">${I("hardhat")}<div><b>${esc(t("safety"))} · ${esc(t("mustRead"))}</b><p dir="auto">${esc(trOf(d, "title"))}</p></div></button>`).join("")}
    ${modOn(c, "sos") ? `<button class="sosbtn" id="sos">${I("alert")}<span>${esc(t("sos"))}</span></button>` : ""}
    ${f.posts.filter(p => p.kind === "announce" && !p.read).slice(-3).map(p => `<div class="ann">${I("megaphone")}<div><b>${esc(t("announce"))}</b><p dir="auto">${esc(trOf(p))}</p></div></div>`).join("")}
    ${modOn(c, "attendance") ? `<section class="panel"><div class="ph"><h2>${esc(t("myHours"))}</h2></div><div id="hrs" class="list"><div class="spin"></div></div></section>` : ""}`;
  if ($("#wnb")) $("#wnb").onclick = () => workerPush(true);
  $$("[data-sd]", v).forEach(b => b.onclick = () => { K.tab = "docs"; K.openDoc = b.dataset.sd; wRender(); });
  if ($("#ck")) $("#ck").onclick = async () => { const k = on ? "out" : "in"; $("#ck").disabled = true; $("#ck").textContent = t("locating");
    const pos = await getPos(); if (k === "in" && !geoOk(pos)) return wRender(); if (!pos) toast(t("noLoc"));
    try { const at = await rpc("wt_clock", { k, la: pos?.lat ?? null, lo: pos?.lng ?? null }); K.me.clocked = k; K.me.clocked_at = at; toast(t("saved")); } catch (e) { toast(errW(e), true); }
    wRender(); };
  if ($("#sos")) $("#sos").onclick = () => sheet(esc(t("sos")), `<p class="big-q">${esc(t("sosAsk"))}</p><div class="sfoot"><button class="btn danger-solid big" id="y">${I("alert")} ${esc(t("yes"))}</button><button class="btn big" id="n">${esc(t("cancel"))}</button></div>`, (o, close) => {
    $("#n", o).onclick = close;
    $("#y", o).onclick = async () => { $("#y", o).disabled = true; const pos = await getPos(4000);
      try { const pid = await rpc("wt_send", { txt: "SOS", slang: wLang, trs: { he: "קריאת חירום" }, k: "sos", m: pos ? { lat: pos.lat, lng: pos.lng } : {} }); ping("post", pid); close(); toast(t("sosSent")); } catch (e) { toast(errW(e), true); if ($("#y", o)) $("#y", o).disabled = false; } }; });
  const ann = f.posts.filter(p => p.kind === "announce" && !p.read).map(p => p.id); if (ann.length) rpc("wt_read", { pids: ann }).then(loadFeed);
  if ($("#hrs")) try { const a = await rpc("wt_my_att"); if (!$("#hrs")) return;
    $("#hrs").innerHTML = shifts(a.map(r => ({ ...r, worker_id: "me" }))).sort((x, y) => y.day.localeCompare(x.day)).slice(0, 7).map(d => `<div class="li static"><div class="lt"><b>${dayStart(d.day).toLocaleDateString(wLang, { weekday: "short", day: "numeric", month: "numeric" })}</b><small dir="ltr">${d.list.flatMap(x => [x.in, x.out]).filter(Boolean).map(r => new Date(r.at).toLocaleTimeString(wLang, { hour: "2-digit", minute: "2-digit" })).join(" – ")}</small></div><b class="num">${d.ms ? d.hours.toFixed(1) + " " + esc(t("hours")) : ""}</b></div>`).join("") || `<p class="muted pad">—</p>`; } catch { if ($("#hrs")) $("#hrs").innerHTML = `<p class="muted pad">—</p>`; }
};
// הזמן המוגבל של הדפדפן לא סופר את ההמתנה לאישור המיקום, ולכן יש כאן גבול משלנו: כניסה לעבודה וקריאת חירום לא נתקעות
function getPos(max = 14000) { return new Promise(r => { setTimeout(() => r(null), max); if (!navigator.geolocation) return r(null); navigator.geolocation.getCurrentPosition(p => r({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }), () => r(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }); }); }
WV_.msgs = (v, f) => {
  const ps = f.posts;
  v.classList.add("nopad");
  v.innerHTML = `<div class="chat">${ps.map(p => { const mine = p.from_worker; const txt = mine ? p.text : trOf(p); const tr = !mine && txt !== p.text;
    return `<div class="msg ${mine ? "out" : "in"} ${p.kind}"><div class="bub">${p.kind === "announce" ? `<b class="annt">${I("megaphone")} ${esc(t("announce"))}</b>` : p.kind === "sos" ? `<b class="sost">${I("alert")} ${esc(t("sos"))}</b>` : ""}${mediaHtml(p.meta)}<span class="tx" dir="auto">${p.kind === "sos" ? "" : p.meta?.nu ? esc(t("nuSent")) : esc(txt)}</span>${!mine && txt && p.kind !== "sos" ? `<span class="wacts"><button type="button" class="wa" data-say="${p.id}" title="${esc(t("listen"))}">${I("speaker")}<span>${esc(t("listen"))}</span></button><button type="button" class="wa" data-nu="${p.id}">${I("help")}<span>${esc(t("nu"))}</span></button></span>` : ""}
      ${tr ? `<details><summary>${esc(t("original"))}</summary><span dir="rtl">${esc(p.text)}</span></details>` : ""}<small>${!mine ? esc(p.author_name || t("fromMgr")) + " · " : ""}${new Date(p.created_at).toLocaleString(wLang, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}</small></div></div>`; }).join("") || empty("msg", esc(t("noMsgs")))}</div>`;
  const comp = document.createElement("form"); comp.className = "composer"; comp.innerHTML = `<button type="button" class="btn icon ghost" id="wph" title="${esc(t("photo"))}">${I("camera")}</button><textarea rows="1" id="wt" placeholder="${esc(t("write"))}" dir="auto"></textarea><button type="button" class="btn icon mic dict" id="wdict" title="${esc(t("dict"))}">${I("dict")}</button><button type="button" class="btn icon mic" id="wmic" title="${esc(t("rec"))}">${I("mic")}</button><button class="btn pri icon">${I("send")}</button>`;
  app().querySelector(".wapp").insertBefore(comp, $(".tabs"));
  comp.onsubmit = async e => { e.preventDefault(); const txt = $("#wt").value.trim(); if (!txt || K.sending) return; K.sending = true; $("#wt").value = ""; K.draft = "";
    try { const pid = await rpc("wt_send", { txt, slang: wLang, trs: {}, k: "msg", m: {} }); ping("post", pid); await loadFeed(); wRender(); } catch (er) { toast(errW(er), true); const b = $("#wt"); if (b && !b.value.trim()) b.value = txt; else if (!b) K.draft = txt; } K.sending = false; };
  v.onclick = async e => { const sy = e.target.closest("[data-say]"); if (sy) { const p = ps.find(x => x.id === sy.dataset.say); return say(trOf(p), wLang); }
    const nb = e.target.closest("[data-nu]"); if (nb) { nb.disabled = true; try { await wsend({ nu: nb.dataset.nu }, t("nuText")); toast(t("nuOk")); } catch (er) { toast(errW(er), true); nb.disabled = false; } } };
  const wsend = async (m, txt = "") => { const pid = await rpc("wt_send", { txt, slang: wLang, trs: {}, k: "msg", m }); ping("post", pid); await loadFeed(); wRender(); };
  $("#wdict").onclick = () => workerDict($("#wdict"), $("#wt"));
  $("#wmic").onclick = () => recToggle($("#wmic"), async blob => { toast(t("sending")); try { await wsend({ audio: await upMedia(blob) }); } catch (e) { toast(errW(e), true); } }, { noMic: t("noMic"), rec: t("rec"), stop: t("stopRec") });
  $("#wph").onclick = () => photoSheet({ title: t("photo"), pick: t("pickPhoto"), again: t("again"), pen: t("pen"), circle: t("circle"), undo: t("undo"), cap: t("caption"), send: t("submit") },
    async (blob, cap) => { await wsend({ img: await upMedia(blob) }, cap); });
  const un = ps.filter(p => !p.from_worker && !p.read).map(p => p.id); if (un.length) rpc("wt_read", { pids: un }).then(loadFeed);
};
WV_.tasks = (v, f) => {
  v.innerHTML = f.tasks.length ? `<div class="tasks">${f.tasks.map(x => `<div class="task ${x.status}"><button class="tick" data-t="${x.id}" ${x.status === "done" ? "disabled" : ""} aria-label="${esc(t("markDone"))}">${x.status === "done" ? I("check") : ""}</button>
    <div class="lt"><b dir="auto">${esc(trOf(x, "title"))}</b>${trOf(x, "title") !== x.title ? `<small dir="rtl" class="orig">${esc(x.title)}</small>` : ""}<small>${esc(t("due"))}: ${dayStart(x.due).toLocaleDateString(wLang, { weekday: "short", day: "numeric", month: "numeric" })}</small></div></div>`).join("")}</div>` : empty("tasks", esc(t("noTasks")));
  $$("[data-t]", v).forEach(b => b.onclick = async () => { b.disabled = true; try { await rpc("wt_task_done", { tid: b.dataset.t, n: "" }); toast(t("doneOk")); await loadFeed(); wRender(true); } catch (e) { toast(errW(e), true); b.disabled = false; } });
};
WV_.docs = (v, f) => {
  v.innerHTML = f.docs.length ? `<section class="panel"><div class="list">${f.docs.map(d => `<button class="li" data-d="${d.id}"><span class="av sq ${d.kind === "safety" ? "safe" : ""}">${I(d.kind === "safety" ? "hardhat" : "doc")}</span><div class="lt"><b dir="auto">${esc(trOf(d, "title"))}</b><small>${esc(t(d.kind))}</small></div>${d.need_sign ? (d.signed_at ? `<span class="pill on">${esc(t("signed"))}</span>` : `<span class="pill wait">${esc(t("needSign"))}</span>`) : ""}</button>`).join("")}</div></section>` : empty("doc", esc(t("noDocs")));
  $$("[data-d]", v).forEach(r => r.onclick = () => { const d = f.docs.find(x => x.id === r.dataset.d);
    sheet(`<span dir="auto">${esc(trOf(d, "title"))}</span>`, `<button type="button" class="btn ghost sm" id="dsay">${I("speaker")} ${esc(t("listen"))}</button><div class="docbody" dir="auto">${esc(trOf(d, "body")).replace(/\n/g, "<br>")}</div>
      ${d.need_sign ? (d.signed_at ? `<div class="note ok">${I("check")}<div>${esc(t("signed"))} · ${new Date(d.signed_at).toLocaleString(wLang)}</div></div>` : `<label>${esc(t("signName"))}<input id="sn" value="${esc(K.me.name)}"></label><div class="sfoot"><button class="btn pri big wide" id="sg">${I("pen")} ${esc(t("sign"))}</button></div>`) : ""}`, (o, close) => {
      $("#dsay", o).onclick = () => say(trOf(d, "title") + ". " + trOf(d, "body"), wLang);
      if ($("#sg", o)) $("#sg", o).onclick = async () => { const n = $("#sn", o).value.trim(); if (n.length < 2) return $("#sn", o).focus(); $("#sg", o).disabled = true;
        try { await rpc("wt_sign", { did: d.id, n }); close(); toast(t("signed")); await loadFeed(); wRender(); } catch (e) { toast(errW(e), true); if ($("#sg", o)) $("#sg", o).disabled = false; } }; }); });
  if (K.openDoc) { const b = v.querySelector(`[data-d="${K.openDoc}"]`); K.openDoc = null; if (b) b.click(); }
};
async function workerPush(say) {
  try { const r = await pushOn(sub => rpc("wt_push_sub", { sub })); if (say) toast(r === "ok" ? t("notifOk") : t("notifNo"), r !== "ok"); if (say) wRender(true); }
  catch (e) { if (say) toast(t("notifNo"), true); }
}

WV_.forms = async (v) => {
  const c = K.cfg || {}; const tr = c.i18n?.[wLang] || {}; const L = (k, d) => (wLang !== "he" && tr[k]) || d;
  let sent = []; try { sent = await rpc("wt_my_forms"); } catch {}
  const todayStr = new Date().toLocaleDateString("en-CA"); const sentToday = id => sent.some(x => x.form_id === id && new Date(x.created_at).toLocaleDateString("en-CA") === todayStr);
  v.innerHTML = (c.forms || []).length ? `<section class="panel"><div class="list">${c.forms.map(f => `<button class="li" data-f="${esc(f.id)}"><span class="av sq">${I("form")}</span><div class="lt"><b dir="auto">${esc(L(`f.${f.id}.title`, f.title))}</b>${f.desc ? `<small dir="auto">${esc(L(`f.${f.id}.desc`, f.desc))}</small>` : ""}</div>${sentToday(f.id) ? `<span class="pill on">${esc(t("sentToday"))}</span>` : ""}</button>`).join("")}</div></section>` : empty("form", esc(t("noForms")));
  $$("[data-f]", v).forEach(b => b.onclick = () => { const f = c.forms.find(x => x.id === b.dataset.f);
    const field = fl => { const lab = esc(L(`f.${f.id}.${fl.id}`, fl.label)) + (fl.required ? " *" : "");
      if (fl.type === "yesno") return `<div class="fq"><span>${lab}</span><div class="seg yn" data-q="${esc(fl.id)}"><button data-v="yes">${esc(t("yesA"))}</button><button data-v="no">${esc(t("noA"))}</button></div></div>`;
      if (fl.type === "choice") return `<label>${lab}<select data-q="${esc(fl.id)}"><option value=""></option>${(fl.options || []).map((op, i) => `<option value="${esc(op)}">${esc(L(`f.${f.id}.${fl.id}.o${i}`, op))}</option>`).join("")}</select></label>`;
      return `<label>${lab}<input data-q="${esc(fl.id)}" type="${fl.type === "number" ? "number" : fl.type === "date" ? "date" : "text"}" dir="auto"></label>`; };
    sheet(`<span dir="auto">${esc(L(`f.${f.id}.title`, f.title))}</span>`, `<div dir="auto">${f.fields.map(field).join("")}</div><div class="sfoot"><button class="btn pri big wide" id="fs">${I("send")} ${esc(t("submit"))}</button></div>`, (o, close) => {
      $$(".yn", o).forEach(sg => $$("button", sg).forEach(bt => bt.onclick = () => { $$("button", sg).forEach(x => x.classList.toggle("on", x === bt)); sg.dataset.val = bt.dataset.v; }));
      $("#fs", o).onclick = async () => { const ans = {}; let miss = false;
        f.fields.forEach(fl => { const el = $(`[data-q="${fl.id}"]`, o); let val = fl.type === "yesno" ? (el.dataset.val ? el.dataset.val === "yes" : null) : el.value.trim();
          if (fl.type === "number" && val !== "") val = Number(val); if (fl.required && (val === null || val === "")) miss = true; if (val !== null && val !== "") ans[fl.id] = val; });
        if (miss) return toast(t("required"), true); $("#fs", o).disabled = true;
        try { await rpc("wt_form_submit", { fid: f.id, ans }); close(); toast(t("sentOk")); wRender(true); } catch (e) { toast(errW(e), true); $("#fs", o).disabled = false; } }; }); });
};

/* ======================================================================
   תפעול: תוקף מסמכים, משמרות, חופשות, תקלות ושלטים
   כל רישום הוא הודעה ב-wt_posts עם meta.ops, ולכן אין צורך בטבלאות חדשות.
   רישום של מנהל נקרא רק מהודעות מנהל, ובקשה של עובד רק מהודעות עובד.
   ====================================================================== */
const YMD = x => /^\d{4}-\d\d-\d\d$/.test(x || "") ? x : "";
const HM = x => /^\d\d:\d\d$/.test(x || "") ? x : "";
const addDays = (ymd, n) => { const d = dayStart(ymd); d.setDate(d.getDate() + n); return dayOf(d); };
const daysTo = ymd => Math.round((dayStart(ymd) - dayStart(today())) / 864e5);
const dmy = x => YMD(x) ? x.split("-").reverse().join(".") : "";
const sunday = (ymd = today()) => addDays(ymd, -dayStart(ymd).getDay());
const EXP_T = ["ויזה", "דרכון", "היתר עבודה", "ביטוח רפואי", "רישיון נהיגה", "הסמכה מקצועית"];
const SH = [["m", "בוקר", "07:00", "15:00"], ["e", "ערב", "15:00", "23:00"], ["n", "לילה", "23:00", "07:00"]];
const DAYS_HE = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
const OPS_SUB = [["exp", "מסמכים"], ["shift", "משמרות"], ["leave", "חופשות"], ["fault", "תקלות"], ["sign", "שלטים"]];

async function opsLoad() {
  const q = () => sb.from("wt_posts").select("id,worker_id,text,src_lang,translations,from_worker,created_at,meta").eq("company_id", M.co.id);
  const since = new Date(Date.now() - 864e5 * 120).toISOString();
  const [ex, rest] = await Promise.all([
    q().eq("from_worker", false).in("meta->>ops", ["exp", "expoff", "rem"]).order("created_at", { ascending: false }).then(ok),
    q().in("meta->>ops", ["shift", "leave", "leaveans", "fault", "faultans"]).gte("created_at", since).order("created_at", { ascending: false }).then(ok)]);
  const mine = w => M.workers.some(x => x.id === w), exp = {}, rem = {}, shift = {}, ans = {};
  ex.forEach(p => { const m = p.meta, k = p.worker_id + "|" + m.t; if (!mine(p.worker_id)) return; if (m.ops === "rem") rem[k] ||= p.created_at; else exp[k] ||= p; });
  rest.forEach(p => { const m = p.meta; if (p.from_worker) return; if (m.ops === "shift") shift[p.worker_id + "|" + m.w] ||= m.d; if (/ans$/.test(m.ops)) ans[m.re] ||= m; });
  const act = id => wById(id)?.active;
  return { shift,
    exp: Object.entries(exp).filter(([, p]) => p.meta.ops === "exp" && YMD(p.meta.d) && act(p.worker_id)).map(([k, p]) => ({ k, w: p.worker_id, t: p.meta.t, d: p.meta.d, rem: rem[k] && rem[k] > p.created_at ? rem[k] : "" })).sort((a, b) => a.d.localeCompare(b.d)),
    leave: rest.filter(p => p.from_worker && p.meta.ops === "leave" && YMD(p.meta.from) && YMD(p.meta.to) && mine(p.worker_id)).map(p => ({ ...p, st: ans[p.id]?.st || "" })),
    fault: rest.filter(p => p.from_worker && p.meta.ops === "fault" && mine(p.worker_id)).map(p => ({ ...p, st: ans[p.id]?.st || "" })) };
}
// הודעה לעובד עם רישום. extra(lang) מוסיף שורות שלא עוברות תרגום אוטומטי, כמו תאריכים ושעות
async function opsPost(wid, text, meta, tr, extra) {
  const l = wById(wid)?.lang || "en"; tr ||= await trTo(text, [l]);
  const translations = tr[l] ? { [l]: tr[l] + (extra ? "\n" + extra(l) : "") } : {};
  const r = ok(await sb.from("wt_posts").insert({ company_id: M.co.id, worker_id: wid, kind: "msg", text: text + (extra ? "\n" + extra("he") : ""), src_lang: "he", translations, meta, author: M.me.id, author_name: M.myName }).select("id").single());
  ping("post", r.id);
}
const opsGo = async (b, fn, done) => { if (b.disabled) return; const h = b.innerHTML; b.disabled = true; b.innerHTML = `<span class="sp"></span>`; try { const r = await fn(); if (r !== false) { if (done) toast(done); mgrRender(true); return; } } catch (e) { toast(errHe(e), true); } b.disabled = false; b.innerHTML = h; };
const opsHe = p => p.translations?.he || (p.src_lang === "he" ? p.text : "");

VIEWS.ops = async v => {
  const sub = OPS_SUB.some(x => x[0] === M.opsSub) ? M.opsSub : "exp"; M.opsSub = sub; const o = await opsLoad();
  const n = { exp: o.exp.filter(x => daysTo(x.d) <= 30).length, leave: o.leave.filter(x => !x.st).length, fault: o.fault.filter(x => !x.st).length };
  v.innerHTML = `<div class="seg wrap">${OPS_SUB.map(([k, l]) => `<button data-os="${k}" class="${k === sub ? "on" : ""}">${l}${n[k] ? ` <span class="badge">${n[k]}</span>` : ""}</button>`).join("")}</div><div id="opv"></div>`;
  $$("[data-os]", v).forEach(b => b.onclick = () => { M.opsSub = b.dataset.os; mgrRender(); });
  OPV[sub]($("#opv", v), o);
};
const OPV = {};
const wOpts = () => M.workers.filter(w => w.active).map(w => `<option value="${w.id}">${esc(w.name)}</option>`).join("");
const noW = v => { if (M.workers.some(w => w.active)) return false; v.innerHTML = `<section class="panel">${empty("users", "קודם מוסיפים עובד במסך העובדים.")}</section>`; return true; };

OPV.exp = (v, o) => { if (noW(v)) return;
  v.innerHTML = `<section class="panel"><div class="ph"><h2>תוקף ויזות ומסמכים</h2></div>${o.exp.length ? `<div class="list">${o.exp.map((x, i) => { const n = daysTo(x.d), c = n < 0 ? "bad" : n <= 30 ? "wait" : "on";
      return `<div class="li static opr"><div class="lt"><b>${esc(wById(x.w)?.name)} · ${esc(x.t)}</b><small>בתוקף עד ${dmy(x.d)}${x.rem ? ` · נשלחה תזכורת ב־${fmtD(x.rem)}` : ""}</small></div><span class="pill ${c}">${n < 0 ? `פג לפני ${-n} ימים` : n === 0 ? "פג היום" : `עוד ${n} ימים`}</span>
        <button class="btn sm" data-rem="${i}">${I("bell")} תזכורת</button><button class="btn icon ghost" data-off="${i}" title="הסרה">${I("trash")}</button></div>`; }).join("")}</div>` : empty("calendar", "עוד לא נרשמו תאריכי תוקף.")}</section>
    <section class="panel"><div class="ph"><h2>רישום מסמך</h2></div><div class="pb"><div class="row2"><label>עובד<select id="xw">${wOpts()}</select></label><label>סוג המסמך<select id="xt">${EXP_T.map(t => `<option>${t}</option>`).join("")}</select></label></div>
      <label>בתוקף עד<input type="date" id="xd"></label><p class="muted">העובד מקבל הודעה עם התאריך בשפה שלו. רישום חדש של אותו מסמך מחליף את הקודם. לא רושמים כאן מספרי דרכון או ויזה.</p><button class="btn pri" id="xs">שמירה</button></div></section>`;
  $("#xs").onclick = e => opsGo(e.currentTarget, async () => { const d = YMD($("#xd").value), t = $("#xt").value; if (!d) { toast("יש לבחור תאריך", true); return false; }
    await opsPost($("#xw").value, `רשמנו במערכת את התאריך האחרון שבו המסמך בתוקף. סוג המסמך: ${t}.`, { ops: "exp", t, d }, null, () => dmy(d)); }, "המסמך נרשם");
  $$("[data-rem]", v).forEach(b => b.onclick = () => opsGo(b, () => { const x = o.exp[+b.dataset.rem], past = daysTo(x.d) < 0;
    return opsPost(x.w, past ? `תזכורת: התוקף של המסמך הסתיים. סוג המסמך: ${x.t}. יש לפנות למנהל היום.` : `תזכורת: התוקף של המסמך עומד להסתיים. סוג המסמך: ${x.t}. יש להביא למנהל את המסמכים לחידוש.`, { ops: "rem", t: x.t }, null, () => dmy(x.d)); }, "התזכורת נשלחה"));
  $$("[data-off]", v).forEach(b => b.onclick = () => { const x = o.exp[+b.dataset.off]; sheet("הסרת רישום", `<p>להסיר את הרישום של ${esc(x.t)} של ${esc(wById(x.w)?.name)}? העובד יקבל הודעה קצרה על כך.</p><button class="btn danger" id="yo">הסרה</button>`, (s, close) => {
    $("#yo", s).onclick = async () => { $("#yo", s).disabled = true; try { await opsPost(x.w, `התאריך שנרשם למסמך הוסר מהמערכת. סוג המסמך: ${x.t}.`, { ops: "expoff", t: x.t }); close(); mgrRender(true); } catch (e) { toast(errHe(e), true); $("#yo", s).disabled = false; } }; }); });
};

/* ---- משמרות: ימים d[0..6] = "" | "off" | {k,a,b} ---- */
const shHours = () => { const h = ls.get("wt_sh_" + M.co.id, {}); return Object.fromEntries(SH.map(([k, n, a, b]) => [k, { n, a: HM(h[k]?.a) || a, b: HM(h[k]?.b) || b }])); };
const shLines = (d, w) => l => d.map((x, i) => x && x !== "off" && HM(x.a) && HM(x.b) ? `${dayStart(addDays(w, i)).toLocaleDateString(l === "he" ? "he-IL" : l, { weekday: "long", day: "numeric", month: "numeric" })}: ${x.a}–${x.b}` : "").filter(Boolean).join("\n");
function shRest(a, b) { // מנוחה בשעות בין סוף משמרת לתחילת המשמרת של היום הבא
  if (!a?.a || !b?.a) return 99; const m = x => +x.slice(0, 2) * 60 + +x.slice(3); const end = m(a.b) + (m(a.b) <= m(a.a) ? 1440 : 0); return (1440 + m(b.a) - end) / 60; }
OPV.shift = (v, o) => { if (noW(v)) return;
  const w = M.opsWeek ||= addDays(sunday(), new Date().getDay() >= 4 ? 7 : 0), H = shHours(), D = (M.opsDraft ||= {})[w] ||= {}, ws = M.workers.filter(x => x.active);
  const pub = id => o.shift[id + "|" + w] || Array(7).fill(""), row = id => D[id] || pub(id), away = (id, i) => o.leave.some(x => x.st === "ok" && x.worker_id === id && x.meta.from <= addDays(w, i) && x.meta.to >= addDays(w, i));
  const prev = id => (o.shift[id + "|" + addDays(w, -7)] || [])[6], dirty = () => ws.filter(x => D[x.id] && JSON.stringify(D[x.id]) !== JSON.stringify(pub(x.id)));
  const cell = (x, i) => { const s = row(x.id)[i], lv = away(x.id, i), tight = shRest(i ? row(x.id)[i - 1] : prev(x.id), s) < 8, name = s === "off" ? "חופש" : s ? H[s.k]?.n || "משמרת" : "";
    return `<td class="${lv ? "s-lv" : s === "off" ? "s-off" : s ? "s-" + esc(s.k) : ""} ${tight || (lv && s?.a) ? "s-bad" : ""}"><button data-c="${x.id}|${i}" aria-label="${esc(x.name)}, יום ${DAYS_HE[i]}: ${name || (lv ? "חופשה מאושרת" : "ריק")}">${lv && !s ? "חופשה" : name || "·"}${s?.a ? `<small>${esc(s.a)}</small>` : ""}</button></td>`; };
  v.innerHTML = `<section class="panel"><div class="ph"><button class="btn icon ghost" id="wp" title="שבוע קודם">${I("back")}</button><h2>${dmy(w).slice(0, 5)} עד ${dmy(addDays(w, 6))}</h2><button class="btn icon ghost flip" id="wn" title="שבוע הבא">${I("back")}</button></div>
    <div class="scroll-x"><table class="shg"><thead><tr><th>עובד</th>${DAYS_HE.map((d, i) => `<th>${d}<small>${dmy(addDays(w, i)).slice(0, 5)}</small></th>`).join("")}</tr></thead><tbody>${ws.map(x => `<tr><th>${esc(x.name)}${dirty().includes(x) ? `<small class="nw">לא נשלח</small>` : ""}</th>${DAYS_HE.map((_, i) => cell(x, i)).join("")}</tr>`).join("")}</tbody></table></div>
    <div class="pb"><p class="muted">לוחצים על משבצת כדי להחליף: בוקר, ערב, לילה, חופש, ריק. מסגרת אדומה: פחות מ־8 שעות בין משמרות, או משמרת בזמן חופשה מאושרת.</p>
      <div class="sfoot"><button class="btn pri" id="sp" ${dirty().length ? "" : "disabled"}>שליחה לעובדים (${dirty().length})</button><button class="btn" id="cp">${I("copy")} העתקה מהשבוע הקודם</button></div></div></section>
    <section class="panel"><div class="ph"><h2>שעות המשמרות</h2></div><div class="pb">${SH.map(([k, n]) => `<div class="remrow"><b>${n}</b><span class="hrs"><input type="time" data-h="${k}|a" value="${H[k].a}" aria-label="תחילת משמרת ${n}"> עד <input type="time" data-h="${k}|b" value="${H[k].b}" aria-label="סיום משמרת ${n}"></span></div>`).join("")}<p class="muted">השעות נשמרות במכשיר הזה, וחלות על משבצות שממלאים מעכשיו.</p></div></section>`;
  const x0 = $(".scroll-x", v), again = () => { const l = x0.scrollLeft, y = $(".main")?.scrollTop; OPV.shift(v, o); $(".scroll-x", v).scrollLeft = l; if ($(".main")) $(".main").scrollTop = y; };
  $("#wp").onclick = () => { M.opsWeek = addDays(w, -7); again(); }; $("#wn").onclick = () => { M.opsWeek = addDays(w, 7); again(); };
  $$("[data-c]", v).forEach(b => b.onclick = () => { const [id, i] = b.dataset.c.split("|"), r = [...row(id)], ord = ["", "m", "e", "n", "off"], c = r[i] === "off" ? "off" : r[i]?.k || "", nx = ord[(ord.indexOf(c) + 1) % 5];
    r[i] = nx && nx !== "off" ? { k: nx, a: H[nx].a, b: H[nx].b } : nx; D[id] = r; again(); $(`[data-c="${b.dataset.c}"]`, v)?.focus({ preventScroll: true }); });
  $("#cp").onclick = () => { let n = 0; ws.forEach(x => { const p = o.shift[x.id + "|" + addDays(w, -7)]; if (p) { D[x.id] = [...p]; n++; } }); toast(n ? "הועתק. אפשר לתקן ואז לשלוח" : "אין סידור שנשלח בשבוע הקודם", !n); if (n) again(); };
  $$("[data-h]", v).forEach(e => e.onchange = () => { const h = ls.get("wt_sh_" + M.co.id, {}), [k, f] = e.dataset.h.split("|"); if (!HM(e.value)) return; h[k] = { ...H[k], ...h[k], [f]: e.value }; H[k][f] = e.value; ls.set("wt_sh_" + M.co.id, h); toast("נשמר"); });
  $("#sp").onclick = e => opsGo(e.currentTarget, async () => { const L = dirty(), text = "סידור העבודה השבועי שלך מעודכן. אלה ימי העבודה והשעות:", tr = await trTo(text, L.map(x => x.lang));
    for (const x of L) { const d = D[x.id]; await opsPost(x.id, text, { ops: "shift", w, d }, tr, shLines(d, w)); delete D[x.id]; } }, "הסידור נשלח לעובדים");
};

OPV.leave = (v, o) => {
  v.innerHTML = `<section class="panel"><div class="ph"><h2>בקשות חופשה</h2></div>${o.leave.length ? `<div class="list">${o.leave.map((p, i) => `<div class="li static opr"><div class="lt"><b>${esc(wById(p.worker_id)?.name)} · ${dmy(p.meta.from)}${p.meta.to !== p.meta.from ? " עד " + dmy(p.meta.to) : ""}</b><small class="full" data-t="${p.id}">${p.meta.why ? esc(opsHe(p) || "מתרגם…") : "בלי הסבר"}</small></div>
      ${p.st ? `<span class="pill ${p.st === "ok" ? "on" : "bad"}">${p.st === "ok" ? "אושר" : "נדחה"}</span>` : `<button class="btn sm pri" data-y="${i}">אישור</button><button class="btn sm" data-n="${i}">דחייה</button>`}</div>`).join("")}</div>` : empty("calendar", "אין בקשות. העובד שולח בקשה מהמסך הראשי שלו, בשפה שלו.")}</section>`;
  const go = (b, i, y) => opsGo(b, () => { const p = o.leave[i]; return opsPost(p.worker_id, y ? "בקשת החופשה שלך אושרה. התאריכים:" : "בקשת החופשה שלך לא אושרה. אפשר לדבר על זה עם המנהל. התאריכים:", { ops: "leaveans", re: p.id, st: y ? "ok" : "no" }, null, () => dmy(p.meta.from) + " – " + dmy(p.meta.to)); }, "התשובה נשלחה לעובד");
  $$("[data-y]", v).forEach(b => b.onclick = () => go(b, +b.dataset.y, 1)); $$("[data-n]", v).forEach(b => b.onclick = () => go(b, +b.dataset.n, 0)); opsTr(v, o.leave.filter(p => p.meta.why));
};
OPV.fault = (v, o) => { const L = o.fault.slice().sort((a, b) => !!a.st - !!b.st || !!b.meta.danger - !!a.meta.danger);
  v.innerHTML = `<section class="panel"><div class="ph"><h2>תקלות מהשטח</h2></div>${L.length ? `<div class="list">${L.map((p, i) => `<div class="li static opr">${safeUrl(p.meta.img) ? `<a class="fimg" href="${esc(safeUrl(p.meta.img))}" target="_blank" rel="noopener"><img src="${esc(safeUrl(p.meta.img))}" alt="תמונת התקלה" loading="lazy"></a>` : ""}<div class="lt"><b class="full" data-t="${p.id}">${esc(opsHe(p) || "מתרגם…")}</b><small>${esc(wById(p.worker_id)?.name)} · ${fmtD(p.created_at)} ${fmtT(p.created_at)}</small></div>
      ${p.meta.danger && !p.st ? `<span class="pill bad">${I("alert")} סכנה לאנשים</span>` : ""}${p.st ? `<span class="pill on">טופלה</span>` : `<button class="btn sm pri" data-fx="${i}">סימון כטופלה</button>`}</div>`).join("")}</div>` : empty("alert", "אין תקלות. העובד מדווח מהמסך הראשי שלו, עם תמונה אם צריך.")}</section>`;
  $$("[data-fx]", v).forEach(b => b.onclick = () => opsGo(b, () => { const p = L[+b.dataset.fx]; return opsPost(p.worker_id, "התקלה שדיווחת עליה טופלה. תודה על הדיווח.", { ops: "faultans", re: p.id, st: "done" }); }, "העובד קיבל הודעה שהתקלה טופלה")); opsTr(v, L);
};
// תרגום לעברית של מה שהעובד כתב, ושמירה כדי לא לתרגם שוב
async function opsTr(v, L) { const work = M.work ||= new Set();
  for (const p of L) { if (opsHe(p) || !p.text || work.has(p.id)) continue; work.add(p.id); const box = () => $(`[data-t="${p.id}"]`, v);
    try { const r = await aiTr({ text: p.text, targets: ["he"], src_hint: p.src_lang || wById(p.worker_id)?.lang, glossary: gloss() }), he = r?.translations?.he; if (!he) throw 0; p.translations = { ...(p.translations || {}), he }; if (box()) box().textContent = he;
      await sb.from("wt_posts").update({ translations: p.translations }).eq("id", p.id); } catch { if (box()) box().textContent = p.text; } finally { work.delete(p.id); } } }

/* ---- שלטים ---- */
const SIGN_T = { warn: ["אזהרה", "#ffd100", "#111"], ban: ["איסור", "#c8102e", "#fff"], must: ["חובה", "#0050a0", "#fff"], info: ["מידע", "#00703c", "#fff"] };
const SIGN_X = ["זהירות, רצפה רטובה", "חובה לחבוש קסדה", "הכניסה אסורה", "אין לגעת במכונה בזמן פעולה", "מים לשתייה"];
const signCss = `.sg{display:flex;flex-direction:column;border:14px solid var(--c);background:#fff;color:#111;text-align:center;font-family:Heebo,Arial,sans-serif}.sg header{background:var(--c);color:var(--f);font-weight:800;font-size:1.5em;padding:.35em}.sg div{padding:.5em .6em;font-weight:800;line-height:1.25;overflow-wrap:anywhere}.sg div+div{border-top:3px solid var(--c)}.sg .he{font-size:1.35em}`;
const signHtml = s => `<div class="sg" style="--c:${SIGN_T[s.k][1]};--f:${SIGN_T[s.k][2]}"><header>${SIGN_T[s.k][0]}</header><div class="he" dir="rtl">${esc(s.he)}</div>${s.l.filter(x => x[1].trim()).map(([l, x]) => `<div lang="${esc(l)}" dir="${RTL.includes(l) ? "rtl" : "ltr"}">${esc(x)}</div>`).join("")}</div>`;
OPV.sign = v => { const s = M.sign, ls0 = actLangs().filter(l => l !== "he"), langs = ls0.length ? ls0 : ["en"];
  v.innerHTML = `<style>${signCss}</style><div class="cols"><section class="panel"><div class="ph"><h2>שלט חדש</h2></div><div class="pb"><label>מה כתוב בשלט<input id="gt" maxlength="90" list="gx" value="${esc(s?.he || "")}" placeholder="${SIGN_X[0]}"><datalist id="gx">${SIGN_X.map(x => `<option value="${x}">`).join("")}</datalist></label>
      <label>סוג השלט<select id="gk">${Object.entries(SIGN_T).map(([k, x]) => `<option value="${k}" ${k === s?.k ? "selected" : ""}>${x[0]}</option>`).join("")}</select></label>
      <div class="gl">${langs.map(l => `<label class="chk"><input type="checkbox" data-gl="${l}" checked> ${esc(langName(l))}</label>`).join("")}</div><button class="btn pri" id="gg">יצירת שלט</button><p class="muted">השלט הוא עזר להסברה. שלטי בטיחות שהחוק מחייב צריכים להיות תקניים.</p></div></section>
    <section class="panel"><div class="ph"><h2>השלט</h2>${s ? `<button class="btn sm" id="gp">${I("print")} הדפסה</button>` : ""}</div><div class="pb">${s ? `<div id="gv" class="gv">${signHtml(s)}</div><h4>תיקון התרגום לפני ההדפסה</h4>${s.l.map(([l, x], i) => `<label>${esc(langName(l))}<input data-ge="${i}" dir="auto" value="${esc(x)}"></label>`).join("")}` : empty("form", "כותבים את הטקסט ובוחרים שפות. השלט יופיע כאן.")}</div></section></div>`;
  $("#gg").onclick = e => opsGo(e.currentTarget, async () => { const he = $("#gt").value.trim(), L = $$("[data-gl]", v).filter(x => x.checked).map(x => x.dataset.gl); if (!he || !L.length) { toast("יש לכתוב טקסט ולבחור שפה", true); return false; }
    const k = $("#gk").value, tr = await trTo(he, L); if (!L.some(l => tr[l])) return false; M.sign = { he, k, l: L.map(l => [l, tr[l] || ""]) }; const miss = L.filter(l => !tr[l]); if (miss.length) toast("חסר תרגום ל: " + miss.map(langName).join(", "), true); });
  $$("[data-ge]", v).forEach(e => e.oninput = () => { s.l[+e.dataset.ge][1] = e.value; $("#gv").innerHTML = signHtml(s); });
  if (s) $("#gp").onclick = () => { const w = window.open("", "_blank"); if (!w) return toast("הדפדפן חסם את חלון ההדפסה. יש לאשר חלונות קופצים לאתר", true);
    w.document.write(`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><title>שלט</title><style>@page{size:A4 landscape;margin:10mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}body{margin:0;font-size:${s.l.length > 3 ? 30 : 42}px}${signCss}.sg{min-height:180mm}.sg div{flex:1;display:grid;place-items:center}</style><body>${signHtml(s)}<script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close(); };
};

// שורת סיכום במסך הראשי של המנהל
{ const home0 = VIEWS.home; VIEWS.home = async v => { await home0(v); if (!modOn(M.cfg, "ops")) return; try { const o = await opsLoad(); if (M.view !== "home" || !v.isConnected) return;
    const L = [["exp", o.exp.filter(x => daysTo(x.d) <= 30).length, "מסמכים שפגו או יפוגו בתוך 30 יום"], ["leave", o.leave.filter(x => !x.st).length, "בקשות חופשה שמחכות לתשובה"], ["fault", o.fault.filter(x => !x.st).length, "תקלות פתוחות"]].filter(x => x[1]); if (!L.length) return;
    const d = document.createElement("section"); d.className = "panel"; d.innerHTML = `<div class="ph"><h2>מחכה לטיפול</h2></div><div class="list">${L.map(([k, n, t]) => `<button class="li" data-og="${k}"><span class="badge">${n}</span><div class="lt"><b>${t}</b></div>${I("chev")}</button>`).join("")}</div>`;
    $(".kpis", v).after(d); $$("[data-og]", d).forEach(b => b.onclick = () => { M.view = "ops"; M.opsSub = b.dataset.og; mgrRender(); }); } catch (e) { console.warn("ops", e); } }; }

/* ---- אצל העובד ---- */
{ const home1 = WV_.home; WV_.home = (v, f) => { const r = home1(v, f); if (!modOn(K.cfg || {}, "ops")) return r; const P = f.posts.filter(p => !p.from_worker && p.meta?.ops).sort((a, b) => new Date(b.created_at) - new Date(a.created_at)), dt = (x, o) => dayStart(x).toLocaleDateString(wLang, o);
    const wk = [sunday(), addDays(sunday(), 7)].map(w => P.find(p => p.meta.ops === "shift" && p.meta.w === w)).filter(Boolean), days = wk.flatMap(p => (p.meta.d || []).map((x, i) => [addDays(p.meta.w, i), x])).filter(([d, x]) => d >= today() && x);
    const seen = new Set(), soon = P.filter(p => /^exp/.test(p.meta.ops) && !seen.has(p.meta.t) && seen.add(p.meta.t)).filter(p => p.meta.ops === "exp" && YMD(p.meta.d) && daysTo(p.meta.d) <= 60);
    const d = document.createElement("div"); d.innerHTML = `${soon.map(p => `<div class="ann safe"><span>${I("calendar")}</span><div><b>${esc(t(daysTo(p.meta.d) < 0 ? "expired" : "validTo"))}: ${esc(dt(p.meta.d, { day: "numeric", month: "long", year: "numeric" }))}</b><p dir="auto">${esc(trOf(p).split("\n")[0])}</p></div></div>`).join("")}
      ${days.length ? `<section class="panel"><div class="ph"><h2>${esc(t("myShifts"))}</h2></div><div class="list">${days.map(([d, x]) => `<div class="li static"><div class="lt"><b>${esc(dt(d, { weekday: "long", day: "numeric", month: "numeric" }))}</b></div>${x === "off" ? `<span class="pill">${esc(t("dayOff"))}</span>` : `<b class="num" dir="ltr">${esc(HM(x.a))} – ${esc(HM(x.b))}</b>`}</div>`).join("")}</div></section>` : ""}
      <div class="wops"><button class="btn big" id="wlv">${I("calendar")} ${esc(t("leave"))}</button><button class="btn big" id="wft">${I("alert")} ${esc(t("fault"))}</button></div>`;
    const c = $(".clock", v); c ? c.after(d) : v.prepend(d); $("#wlv").onclick = leaveSheet; $("#wft").onclick = faultSheet; return r; }; }
const opsSend = async (txt, trs, m) => { const id = await rpc("wt_send", { txt, slang: wLang, trs, k: "msg", m }); ping("post", id); await loadFeed(); wRender(); };
function leaveSheet() { sheet(esc(t("leave")), `<div class="row2"><label>${esc(t("fromDay"))}<input type="date" id="la" min="${today()}"></label><label>${esc(t("toDay"))}<input type="date" id="lb" min="${today()}"></label></div><label>${esc(t("why"))}<textarea id="lw" rows="3" dir="auto"></textarea></label><button class="btn pri big wide" id="ls">${esc(t("send"))}</button>`, (o, close) => {
  $("#la", o).onchange = () => { $("#lb", o).min = $("#la", o).value; if (!$("#lb", o).value || $("#lb", o).value < $("#la", o).value) $("#lb", o).value = $("#la", o).value; };
  $("#ls", o).onclick = async () => { const from = YMD($("#la", o).value), to = YMD($("#lb", o).value) || from, why = $("#lw", o).value.trim(); if (!from || to < from) return toast(t("required"), true); $("#ls", o).disabled = true;
    try { await opsSend(why || `${t("leave")}: ${dmy(from)} – ${dmy(to)}`, why ? {} : { he: `בקשת חופשה: ${dmy(from)} – ${dmy(to)}` }, { ops: "leave", from, to, why: !!why }); close(); toast(t("sentOk")); } catch (e) { toast(errW(e), true); $("#ls", o).disabled = false; } }; }); }
async function toJpg(file) { const b = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = b.width * k; c.height = b.height * k; c.getContext("2d").drawImage(b, 0, 0, c.width, c.height); return new Promise((r, j) => c.toBlob(x => x ? r(x) : j(new Error("image")), "image/jpeg", .82)); }
function faultSheet() { sheet(esc(t("fault")), `<label>${esc(t("faultWhat"))}<textarea id="ft" rows="4" dir="auto"></textarea></label><label class="chk"><input type="checkbox" id="fd"> ${esc(t("danger"))}</label><label>${esc(t("photoOpt"))}<input type="file" id="fp" accept="image/*"></label><button class="btn pri big wide" id="fs">${esc(t("send"))}</button>`, (o, close) => {
  $("#fs", o).onclick = async () => { const txt = $("#ft", o).value.trim(), file = $("#fp", o).files[0]; if (!txt) return toast(t("required"), true); $("#fs", o).disabled = true;
    try { const m = { ops: "fault", danger: $("#fd", o).checked }; if (file) m.img = await upMedia(await toJpg(file)); await opsSend(txt, {}, m); close(); toast(t("sentOk")); } catch (e) { toast(errW(e), true); $("#fs", o).disabled = false; } }; }); }

/* ---------- שמות לכפתורי סמל ולתיבות, בשביל הקראת מסך ---------- */
function nameAll() { const wk = !!$(".wapp,.wjoin"), n0 = (h, w) => wk ? t(w) : h; $$("button,a,input,select,textarea").forEach(e => { if (e.dataset.named || e.title || e.getAttribute("aria-label")) return; e.dataset.named = 1; if ((e.innerText || "").trim() && !/SELECT|INPUT|TEXTAREA/.test(e.tagName)) return;
  const h = e.getAttribute("href") || ""; let n = !/SELECT|INPUT|TEXTAREA/.test(e.tagName) && e.textContent.trim() ? e.textContent.trim() : e.id === "dd" ? "תאריך" : e.classList.contains("x") ? n0("סגירה", "cancel") : e.id === "bk" ? n0("חזרה", "home") : h.startsWith("tel:") ? "חיוג" : /maps/.test(h) ? "מיקום" : e.id === "wl" ? t("lang") : e.closest(".composer") && e.classList.contains("pri") ? n0("שליחה", "send") : { sitef: "בחירת אתר", rct: "שעת התזכורת לכניסה", rst: "שעת התזכורת לחתימה" }[e.id] || (e.dataset.tm !== undefined ? "עד כמה עובדים" : e.dataset.tp !== undefined ? "מחיר לחודש" : "");
  if (!n) n = e.closest("label,.inl")?.innerText?.trim().split("\n")[0] || e.placeholder || ""; if (n) e.setAttribute("aria-label", n); }); }
{ let nt = 0; new MutationObserver(() => { if (!nt) nt = setTimeout(() => { nt = 0; nameAll(); }, 150); }).observe(document.documentElement, { childList: true, subtree: true }); }

wtExtras();

/* ---------- התחלה ---------- */
// גרסה חדשה: הדף נטען מחדש לבד, רק במסך הראשי ורק אחרי דקה שלא נגעו בו
let newVer = false, touched = Date.now(); ["pointerdown", "keydown", "scroll"].forEach(n => addEventListener(n, () => touched = Date.now(), { capture: true, passive: true }));
const idleNow = () => Date.now() - touched > 6e4 && navigator.onLine !== false && !$(".ov") && !busyInput() && !speechSynthesis?.speaking && ![...document.querySelectorAll("audio")].some(a => !a.paused) && ($(".shell") ? M.view === "home" : $(".wapp") ? K.tab === "home" : true)
  && ![...document.querySelectorAll("input,textarea")].some(i => /checkbox|radio/.test(i.type) ? i.checked !== i.defaultChecked : i.value !== i.defaultValue);
const useNew = () => { if (newVer && idleNow()) { newVer = false; location.reload(); } };
if ("serviceWorker" in navigator) { const sw = navigator.serviceWorker, had = !!sw.controller; let last = Date.now();
  sw.addEventListener("controllerchange", () => { if (had) { newVer = true; useNew(); } });
  sw.register("sw.js", { updateViaCache: "none" }).then(reg => { const chk = () => { if (Date.now() - last < 6e5) return; last = Date.now(); reg.update().catch(() => {}); };
    setInterval(chk, 9e5); document.addEventListener("visibilitychange", () => { if (!document.hidden) chk(); }); }).catch(() => {});
  setInterval(useNew, 2e4); }
boot().catch(e => { console.error(e); const wk = !!K.tok; // הטעינה נכשלה, אבל המשתמש עדיין מחובר
  app().innerHTML = `<div class="wjoin"><div class="fcard">${brand()}<h2>${esc(wk ? errW(e) : "האתר לא נטען")}</h2>${wk ? "" : `<p>${esc(isNet(String(e?.message || e)) ? errHe(e) : "אתה עדיין מחובר. נסה שוב בעוד רגע.")}</p>`}<button class="btn pri wide big" id="ler">${wk ? "↻" : "נסה שוב"}</button></div></div>`;
  $("#ler").onclick = () => location.reload(); addEventListener("online", () => location.reload(), { once: true }); });
