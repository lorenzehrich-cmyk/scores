// Stichprobe – Anzeige und Eingabe. Die Regeln prüft der Server (src/logic.js).
import { THEMES, svg } from "./themes.js";

const $ = (s) => document.querySelector(s);
const app = $("#app"), sheet = $("#sheet"), toastEl = $("#toast");
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const store = {
  mem: {},
  get(k) { try { return localStorage.getItem(k) ?? this.mem[k] ?? null; } catch { return this.mem[k] ?? null; } },
  set(k, v) { this.mem[k] = v; try { localStorage.setItem(k, v); } catch { /* privat */ } },
};
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => b.toString(16).padStart(2, "0")).join("");
const token = store.get("sp-token") ?? newToken();
store.set("sp-token", token);

// ── Aussehen und Bedienung (nur auf diesem Gerät) ───────────────────────
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pref = {
  theme: store.get("sp-theme"), motion: store.get("sp-motion") ?? (calm ? "off" : "calm"),
  tap: store.get("sp-tap") === "1", trumpRight: store.get("sp-tr") === "1", buzz: store.get("sp-buzz") === "1",
};
if (!THEMES[pref.theme]) pref.theme = "hall";
const PACE = { calm: 1, quick: 0.5, off: 0 };
const pace = () => PACE[pref.motion] ?? 1;
const T = () => THEMES[pref.theme];
function applyPrefs() {
  root.dataset.theme = pref.theme;
  root.dataset.motion = pref.motion;
  $("meta[name=theme-color]").content = T().color;
}

const c = (s, v) => s * 13 + v - 1;
const SUITS = ["Rot", "Gelb", "Grün", "Blau"];
const suitOf = (c) => (c < 52 ? Math.floor(c / 13) : null);
const cardName = (c, t = T()) => (c < 52 ? `${SUITS[suitOf(c)]} ${(c % 13) + 1}` : c < 56 ? t.top[0] : t.low[0]);
function card(c, { tag = "div", cls = "", attr = "", theme = T() } = {}) {
  const s = suitOf(c);
  const kind = s === null ? (c < 56 ? "sp dir" : "sp pau") : "s" + s;
  const [, small, large] = s === null ? (c < 56 ? theme.top : theme.low) : [0, ...theme.suits[s]];
  const inner = s === null
    ? svg(small, "a") + svg(large, "b") + `<small>${cardName(c, theme)}</small>`
    : `<i>${(c % 13) + 1}</i>${svg(small, "a")}${svg(large, "b")}`;
  return `<${tag} class="card ${kind} ${cls}" ${attr} ${tag === "button" ? "" : 'role="img"'} aria-label="${cardName(c, theme)}">${inner}</${tag}>`;
}
const glyph = (s) => svg(T().suits[s][0]);
const backCard = () => `<div class="back">${T().back ? svg(T().back) : ""}</div>`;

// ── Verbindung ──────────────────────────────────────────────────────────
// Die Seite liegt auch auf GitHub Pages, der Spielserver ist aber immer derselbe.
const HERE = /(^|\.)higgsfield\.app$|^localhost$/.test(location.hostname);
const SERVER = HERE ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}` : "wss://stichprobe.higgsfield.app";
const pageUrl = (code) => location.pathname + (code ? "?r=" + code : "");
let room = null, ws = null, view = null, online = [], waitedAt = 0, hostAwaySince = 0, notice = "", up = false;
let creating = false, retry = 0, retryTimer = 0, pongAt = 0, picked = null, busy = false;
let shown = 0, shownRound = -1, stepTimer = 0, settled = true, dealing = false, lastStep = 0;
const LETTERS = "ABCDEFGHJKLMNPRSTUVWXYZ";
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETTERS[n % LETTERS.length]).join("");
const cleanCode = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
const link = () => location.origin + pageUrl(room);
const myName = () => (store.get("sp-name") ?? "").trim();
const send = (m) => ws?.readyState === 1 && (ws.send(JSON.stringify(m)), true);
function act(action) {
  if (busy) return;
  if (!send({ type: "action", action })) return toast("Keine Verbindung, ich versuch’s weiter …");
  busy = true;
  setTimeout(() => { busy = false; }, 1500);
}
function connect() {
  clearTimeout(retryTimer);
  if (!room) return;
  const old = ws;
  ws = null;
  try { old?.close(); } catch { /* egal */ }
  const s = new WebSocket(`${SERVER}/ws/${room}`);
  ws = s;
  pongAt = Date.now();
  s.onopen = () => s === ws && send({ type: "join", token, name: myName(), create: creating });
  s.onmessage = (e) => {
    if (s !== ws) return;
    pongAt = Date.now();
    if (e.data !== "__pong") receive(JSON.parse(e.data));
  };
  s.onclose = () => {
    if (s !== ws) return;
    up = false;
    render();
    retryTimer = setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
}
setInterval(() => {
  if (!room || document.hidden || ws?.readyState !== 1) return;
  if (Date.now() - pongAt > 45000) return connect();
  ws.send("__ping");
}, 20000);
function wake() {
  if (!room || document.hidden) return;
  if (ws?.readyState !== 1) { retry = 0; return connect(); }
  // Nach dem Aufwachen kann die Verbindung tot sein, ohne es zu melden.
  const asked = Date.now();
  ws.send("__ping");
  setTimeout(() => { if (room && pongAt < asked) connect(); }, 2500);
}
document.addEventListener("visibilitychange", wake);
addEventListener("pageshow", wake);
addEventListener("online", wake);

function receive(m) {
  busy = false;
  if (m.type === "error") {
    if (m.code === "taken") { room = newCode(); return connect(); }
    if (["missing", "closed", "full", "name"].includes(m.code)) {
      if (m.code === "missing" || m.code === "closed") forget(room);
      const back = m.code === "name" ? room : null;
      return goHome(m.code === "closed" && isAdmin() ? "Der Raum ist geschlossen." : m.code === "missing" ? `Den Raum ${room} gibt es nicht oder er wurde geschlossen.` : m.error, back);
    }
    return toast(m.error);
  }
  const before = view;
  view = m.view;
  online = m.online;
  waitedAt = Date.now() - m.waited;
  hostAwaySince = m.hostAway ? Date.now() - m.hostAway : 0;
  up = true; retry = 0; creating = false;
  if (!before) {
    history.replaceState(null, "", pageUrl(room));
    if (view.you) remember(room);
  }
  if (!view.hand.includes(picked)) picked = null;
  const count = view.trickNo * view.players.length + view.plays.length;
  const fresh = view.round !== shownRound;
  if (fresh) {
    clearFly();
    dealing = false;
    shown = count;
    shownRound = view.round;
    settled = true;
    if (before && view.round > 0 && count === 0) return startDeal();
  } else if (before && (view.phase === "round" || view.phase === "over") && before.phase === "play") settled = false;
  const named = before && !fresh && before.trump === null && view.trump !== null;
  pump();
  if (named) popTrump();
  if (before && before.phase !== "over" && view.phase === "over" && settled) party();
  if (before?.you && before.host !== view.host && view.host === view.you) toast("Du bist jetzt Admin");
  if (before && !before.last && view.last && !isAdmin()) toast("Das ist die letzte Runde");
  if (sheetFn && sheet.open) sheetFn();
  if (mine() && before && !before.waiting.includes(view.you) && pref.buzz) { try { navigator.vibrate?.(60); } catch { /* egal */ } }
  document.title = mine() ? "Du bist dran! – Stichprobe" : "Stichprobe";
}

// Gespielte Karten nacheinander zeigen, statt alles auf einmal umzuschalten.
function trickAt(k) {
  const n = view.players.length, t = Math.floor(k / n), r = k % n;
  const first = view.trickNo - view.lastTricks.length;
  if (r === 0) return k === 0 ? { plays: [] } : view.lastTricks[t - 1 - first] ?? null;
  if (t === view.trickNo) return { plays: view.plays.slice(0, r) };
  const tr = view.lastTricks[t - first];
  return tr ? { plays: tr.plays.slice(0, r) } : null;
}
const GAP = 720, HOLD = 1900;
const mine = () => !!view?.you && view.waiting.includes(view.you);
const isDone = () => view.phase === "round" || view.phase === "over";
/** Zeigt gespielte Karten der Reihe nach, bis die Anzeige beim echten Stand ist. */
function pump() {
  clearTimeout(stepTimer);
  if (!view) return;
  if (dealing) return render();
  const n = view.players.length, count = view.trickNo * n + view.plays.length, now = performance.now();
  if (document.hidden || shown > count) { shown = count; settled = true; return render(); }
  while (shown < count && !trickAt(shown + 1)) shown++;
  const full = shown > 0 && shown % n === 0;
  const later = (gap) => {
    const rest = lastStep + gap * (pace() || 0.35) - now;
    if (rest <= 5) return false;
    render();
    stepTimer = setTimeout(pump, rest);
    return true;
  };
  if (shown < count) {
    if (later(full ? HOLD : GAP)) return;
    const from = trickAt(shown + 1).plays.at(-1);
    const start = rectOfCard(from);
    const swept = full && trickAt(shown);
    if (swept) sweep(swept);
    shown++;
    lastStep = now;
    render();
    flyIn(from.card, start, swept ? 260 : 0);
    stepTimer = setTimeout(pump, 10);
  } else if (isDone() && !settled) {
    if (later(HOLD)) return;
    sweep(trickAt(shown));
    settled = true;
    render();
    if (view.phase === "over") party();
  } else render();
}

// ── Animationen ─────────────────────────────────────────────────────────
const fly = $("#fly");
const EASE = "cubic-bezier(.22,.75,.25,1)";
const box = (el) => { const b = el?.getBoundingClientRect(); return b?.width ? { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width } : null; };
const chipBox = (id) => box(document.querySelector(`.chip[data-id="${CSS.escape(id)}"]`));
let handAt = new Map(); // Karte -> letzte Position auf der Hand, auch kurz nach dem Ausspielen
let dealTimer = 0;
function clearFly() { fly.replaceChildren(); clearTimeout(dealTimer); }
function rectOfCard({ p, card: c }) {
  const own = p === view.you && handAt.get(c);
  if (own) return own;
  const b = chipBox(p);
  return b && { ...b, w: 24 };
}
/** Neue Karte auf dem Tisch kommt von der Hand oder vom Namen des Mitspielers. */
function flyIn(c, from, delay) {
  const el = document.querySelector(`.tr .card[data-c="${c}"]`), to = box(el);
  if (!pace() || !from || !to) return;
  const dx = from.x - to.x, dy = from.y - to.y, k = from.w / to.w;
  el.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(${dx > 0 ? 14 : -14}deg)`, opacity: k < 0.6 ? 0 : 1 },
    { opacity: 1, offset: 0.25 },
    { transform: `translate(${dx * 0.12}px,${dy * 0.12 - 6}px) scale(1.06) rotate(${dx > 0 ? 3 : -3}deg)`, offset: 0.72 },
    { transform: "none" },
  ], { duration: 660 * pace(), delay: delay * pace(), easing: EASE, fill: "backwards" });
}
/** Fertiger Stich gleitet zum Gewinner. */
function sweep(trick) {
  const to = trick?.winner && chipBox(trick.winner);
  if (!pace() || !to) return;
  document.querySelectorAll(".tr .card").forEach((el, i) => {
    const b = box(el), copy = el.cloneNode(true);
    if (!b) return;
    copy.style.setProperty("--cw", b.w + "px");
    fly.append(copy);
    const h = b.w * 1.48, at = (x, y) => `translate(${x - b.w / 2}px,${y - h / 2}px)`;
    const mid = { x: innerWidth / 2, y: b.y };
    copy.animate([
      { transform: at(b.x, b.y) },
      { transform: `${at(mid.x, mid.y)} rotate(${(i - 2) * 6}deg)`, offset: 0.4 },
      { transform: `${at(to.x, to.y)} scale(.25)`, opacity: 0.9, offset: 0.92 },
      { transform: `${at(to.x, to.y)} scale(.2)`, opacity: 0 },
    ], { duration: 820 * pace(), delay: i * 35 * pace(), easing: "ease-in-out", fill: "both" }).finished.then(() => copy.remove(), () => copy.remove());
  });
  const id = trick.winner;
  setTimeout(() => document.querySelector(`.chip[data-id="${CSS.escape(id)}"]`)?.animate([{ scale: 1 }, { scale: 1.09 }, { scale: 1 }], { duration: 420, easing: "ease-out" }), 760 * pace());
}
/** Austeilen: Karte für Karte reihum, die eigenen drehen sich beim Ankommen um. */
function startDeal() {
  const f = pace(), n = view.players.length, k = view.cards;
  if (!f || document.hidden) return pump();
  dealing = true;
  render();
  const deck = box($(".deck"));
  if (!deck) { dealing = false; return pump(); }
  const gap = Math.min(170, 2600 / (n * k)) * f, time = 520 * f;
  const first = view.players.findIndex((p) => p.id === view.dealer) + 1;
  const slots = [...document.querySelectorAll(".hand .card")];
  for (let r = 0; r < k; r++) for (let i = 0; i < n; i++) {
    const p = view.players[(first + i) % n], delay = (r * n + i) * gap;
    const slot = p.id === view.you ? slots[r] : null;
    const to = slot ? box(slot) : chipBox(p.id);
    if (!to) continue;
    const el = document.createElement("div");
    el.innerHTML = backCard();
    const b = el.firstChild;
    b.style.setProperty("--cw", deck.w + "px");
    fly.append(b);
    const h = deck.w * 1.48, at = (q) => `translate(${q.x - deck.w / 2}px,${q.y - h / 2}px)`;
    const s = slot ? to.w / deck.w : 0.3;
    b.animate([
      { transform: at(deck), opacity: 1 },
      { transform: `${at(to)} rotate(${slot ? 0 : 160}deg) scale(${s})`, opacity: 1, offset: slot ? 0.8 : 0.85 },
      { transform: slot ? `${at(to)} scale(0,${s})` : `${at(to)} rotate(190deg) scale(.22)`, opacity: slot ? 1 : 0 },
    ], { duration: time, delay, easing: "cubic-bezier(.3,.6,.3,1)", fill: "both" });
    slot?.animate([{ transform: "scaleX(0)", opacity: 1 }, { transform: "none", opacity: 1 }], { duration: 180 * f, delay: delay + time, easing: "ease-out", fill: "backwards" });
  }
  dealTimer = setTimeout(endDeal, n * k * gap + time + 220 * f);
}
function endDeal() {
  if (!dealing) return;
  dealing = false;
  clearFly();
  pump();
  const c = $(".deal .card");
  if (c) {
    c.insertAdjacentHTML("afterend", backCard());
    const b = c.nextElementSibling;
    const f = pace();
    b.style.cssText = "position:absolute;top:0";
    b.animate([{ transform: "none" }, { transform: "translateY(-10px) scaleX(0)" }], { duration: 300 * f, delay: 150 * f, easing: "ease-in", fill: "both" }).finished.then(() => b.remove(), () => b.remove());
    c.animate([{ transform: "translateY(-10px) scaleX(0)" }, { transform: "none" }], { duration: 340 * f, delay: 450 * f, easing: "ease-out", fill: "backwards" });
    popTrump(760);
  } else popTrump();
}
function popTrump(delay = 0) {
  if (!pace()) return;
  $(".trumpis")?.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.08)", offset: 0.7 }, { transform: "none" }], { duration: 520 * pace(), delay: delay * pace(), easing: "ease-out", fill: "backwards" });
}
/** Handkarten rücken sanft zusammen, wenn eine weg ist. */
function slideHand(old) {
  if (!pace() || dealing) return;
  document.querySelectorAll(".hand .card").forEach((el) => {
    const a = old.get(+el.dataset.v), b = box(el);
    if (a && b && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 2)
      el.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: "none" }], { duration: 380 * pace(), easing: EASE });
  });
}
function party() {
  if (!pace()) return;
  for (let i = 0; i < 26; i++) {
    const el = document.createElement("div"), s = i % 4, x = Math.random() * innerWidth, w = 16 + Math.random() * 16;
    el.innerHTML = glyph(s);
    el.style.cssText = `width:${w}px;color:var(--s${s});--c:var(--bg)`;
    fly.append(el);
    el.animate([
      { transform: `translate(${x}px,-40px) rotate(0)` },
      { transform: `translate(${x + (Math.random() - 0.5) * 160}px,${innerHeight + 40}px) rotate(${(Math.random() - 0.5) * 700}deg)` },
    ], { duration: 3200 + Math.random() * 2200, delay: Math.random() * 900, easing: "cubic-bezier(.3,.2,.6,1)", fill: "both" }).finished.then(() => el.remove(), () => el.remove());
  }
}

// ── Merken, Teilen ──────────────────────────────────────────────────────
const rooms = () => { try { return JSON.parse(store.get("sp-rooms") ?? "[]").map(cleanCode).filter((c) => c.length === 4); } catch { return []; } };
const remember = (c) => store.set("sp-rooms", JSON.stringify([c, ...rooms().filter((x) => x !== c)].slice(0, 3)));
const forget = (c) => store.set("sp-rooms", JSON.stringify(rooms().filter((x) => x !== c)));
let toastTimer;
function toast(t) {
  toastEl.textContent = t;
  toastEl.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove("on"), 2600);
}
async function share(text) {
  try {
    if (navigator.share) return await navigator.share({ text, url: link() });
    await navigator.clipboard.writeText(`${text} ${link()}`);
    toast("Kopiert, jetzt in die Gruppe einfügen");
  } catch (e) {
    if (e?.name !== "AbortError") openSheet(`<h2>Link zum Raum</h2><p style="user-select:all;overflow-wrap:anywhere">${esc(link())}</p>${closeBtn}`);
  }
}
function goHome(msg = "", code = null) {
  const old = ws;
  room = null; ws = null; view = null; shownRound = -1; notice = msg;
  clearTimeout(retryTimer); clearTimeout(stepTimer);
  clearFly(); dealing = false; sheetFn = null; handAt.clear();
  try { old?.close(); } catch { /* egal */ }
  history.replaceState(null, "", pageUrl(code));
  document.title = "Stichprobe";
  if (sheet.open) sheet.close();
  render();
}
function enter(code, create) {
  const field = $("#name");
  if (field) store.set("sp-name", field.value.trim().slice(0, 14));
  if (!myName()) { field?.focus(); return toast("Wie heißt du?"); }
  if (!create && code.length !== 4) { $("#code")?.focus(); return toast("Der Code hat 4 Buchstaben"); }
  room = code; creating = create; notice = ""; retry = 0;
  connect();
  render();
}

// ── Ansichten ───────────────────────────────────────────────────────────
let homeKey = "", drawn = {}, sheetFn = null;
/** Schreibt einen Bereich nur neu, wenn er sich ändert: sonst brechen Animationen und Tipper ab. */
function put(id, html) {
  if (drawn[id] === html) return false;
  drawn[id] = html;
  document.getElementById(id).innerHTML = html;
  return true;
}
function frame(kind, html) {
  if (drawn.kind === kind) return;
  drawn = { kind };
  app.className = kind === "game" ? "game" : "";
  app.innerHTML = html;
}
function render() {
  if (!room) {
    const code = cleanCode(new URLSearchParams(location.search).get("r"));
    const key = [code, notice, pref.theme].join("|");
    if (homeKey === key) return;
    const typed = $("#name")?.value;
    homeKey = key;
    drawn = {};
    app.className = "";
    app.innerHTML = home(code);
    if (typed !== undefined) $("#name").value = typed;
    return;
  }
  homeKey = "";
  if (!view) return frame("wait", `<div class="start" style="margin:auto;text-align:center"><h1 style="font-size:34px">Raum ${esc(room)}</h1><p>Verbinde …</p><button class="text" data-do="home">Abbrechen</button></div>`);
  const off = up ? "" : '<div class="off">Verbindung weg, verbinde neu …</div>';
  if (view.phase === "lobby") {
    frame("lobby", '<div id="g-off"></div><div id="g-lobby" style="display:contents"></div>');
    put("g-off", off);
    put("g-lobby", lobby());
    return;
  }
  frame("game", '<div id="g-off"></div><div id="g-top"></div><div id="g-chips"></div><div class="paper table" id="g-table" data-do="skip"></div><div class="act" id="g-act"></div><div id="g-hand"></div>');
  const n = view.players.length, live = !dealing && shown >= view.trickNo * n + view.plays.length;
  const over = isDone() && settled && live;
  put("g-off", off);
  put("g-top", top());
  put("g-chips", chips(live));
  put("g-table", `<div class="scene">${T().scene}</div>${over ? result() : dealing ? deckView() : table()}`);
  put("g-act", view.you ? action(live, over) : claim());
  if (put("g-hand", view.you ? hand() : "")) {
    const old = handAt;
    const now = new Map([...document.querySelectorAll(".hand .card")].map((el) => [+el.dataset.v, box(el)]));
    // Gerade ausgespielte Karten behalten ihren Platz als Startpunkt des Flugs.
    for (const x of [...view.plays, ...(view.lastTricks.at(-1)?.plays ?? [])]) if (!now.has(x.card) && old.has(x.card)) now.set(x.card, old.get(x.card));
    handAt = now;
    slideHand(old);
  }
  markHand(live);
}
function markHand(live) {
  const my = live && view.phase === "play" && mine() && !who(view.you).auto;
  for (const el of document.querySelectorAll(".hand .card")) {
    const x = +el.dataset.v;
    el.classList.toggle("no", my && !view.legal.includes(x));
    el.classList.toggle("up", x === picked);
  }
}
const themePicker = () => `<div class="pick">${Object.entries(THEMES).map(([k, t]) => `<button data-theme="${k}" data-do="theme" data-v="${k}" aria-pressed="${k === pref.theme}"><span class="pair" aria-hidden="true">${card(c(0, 7), { theme: t })}${card(c(3, 12), { theme: t })}</span>${t.label}</button>`).join("")}</div>`;

function home(code) {
  const y = [18, -20, 6, -34, 14];
  const hero = [c(0, 7), 52, c(1, 12), c(3, 3), c(2, 9)];
  const again = rooms().filter((r) => r !== code);
  return `<div class="paper hero"><div class="scene">${T().scene.includes("staff") ? "" : T().scene}</div><div class="notes" aria-hidden="true">${T().scene.includes("staff") ? T().scene : ""}${hero.map((x, i) => card(x).replace("<div ", `<div style="transform:translateY(${y[i]}px) rotate(${(i - 2) * 3}deg)" `)).join("")}</div><h1>Stichprobe</h1></div>
  <div class="start">${notice ? `<div class="warn">${esc(notice)}</div>` : ""}
  <p>${code ? `Du bist in Raum <strong>${code}</strong> eingeladen.` : "Sag an, wie viele Stiche du machst. Und triff es genau."}</p>
  <label>Dein Name<input id="name" maxlength="14" autocomplete="given-name" enterkeyhint="go" value="${esc(myName())}" placeholder="z. B. Clara" /></label>
  ${code
    ? `<button class="main wide" data-do="join" data-code="${code}">Mitspielen</button><button class="text" data-do="fresh">Lieber einen eigenen Raum öffnen</button>`
    : `<button class="main wide" data-do="create">Neuen Raum öffnen</button>
       <div class="join"><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-label="Raumcode" placeholder="Raumcode" /><button data-do="joincode">Beitreten</button></div>`}
  ${again.length ? `<div class="btns">${again.map((r) => `<button data-do="join" data-code="${r}">Zurück zu ${r}</button>`).join("")}</div>` : ""}
  <h2 style="margin-top:8px">Design</h2>${themePicker()}
  <button class="text" data-do="rules">So geht’s</button></div>`;
}
const isOn = (p) => p.bot || online.includes(p.id);
const isAdmin = () => !!view?.you && view.you === view.host;
const canTakeOver = () => view.you && !isAdmin() && hostAwaySince && Date.now() - hostAwaySince >= 5 * 60000;
const lead = () => view.you && (view.you === view.host || !online.includes(view.host));
const ORDER = { up: "1, 2, 3 …", down: "… 3, 2, 1", updown: "rauf und runter" };
const ruleText = () => [
  `${view.total} Runden, ${ORDER[view.order]}`,
  view.secret ? "verdeckt ansagen" : "reihum ansagen",
  view.strict && !view.secret && "darf nicht aufgehen", !view.minus && "ohne Minuspunkte", !view.trumpOn && "ohne Trumpf",
  view.specials === 0 ? "ohne Sonderkarten" : view.specials === 2 && "wenig Sonderkarten",
].filter(Boolean).join(", ");

function lobby() {
  const n = view.players.length, l = lead();
  return `<div class="paper code"><div class="scene">${T().scene}</div><p>Raumcode</p><div class="num">${esc(room)}</div><button data-do="share">Link teilen</button></div>
  <div class="body"><section><div class="row" style="margin-bottom:8px"><h2>${n} von 6 dabei</h2>${l && n < 6 ? '<button data-do="bot">+ Computer</button>' : ""}</div>
  <ul class="list">${view.players.map((p) => `<li><i class="dot ${isOn(p) ? "" : "off"}"></i><span>${esc(p.name)}${p.id === view.you ? " (du)" : ""}</span><em>${p.bot ? "Computer" : p.id === view.host ? "Admin" : ""}</em>${l && p.id !== view.you ? `<button class="text" data-do="kick" data-id="${esc(p.id)}" aria-label="${esc(p.name)} entfernen">weg</button>` : ""}</li>`).join("")}</ul></section>
  <button class="rulesline" data-do="options"><span>Spieleinstellungen<small>${ruleText()}</small></span><span>${l ? "Ändern" : "Ansehen"}</span></button>
  <button class="rulesline" data-do="look"><span>Design und Bedienung<small>${T().label}, nur auf deinem Handy</small></span><span>Ändern</span></button></div>
  <div class="foot">${l ? `<button class="main wide" data-do="start" ${n < 2 ? "disabled" : ""}>${n < 2 ? "Warte auf Mitspieler" : "Los geht’s"}</button>` : `<p style="margin:0;text-align:center;font-weight:600">${esc(view.players.find((p) => p.id === view.host)?.name)} startet das Spiel</p>`}
  <div class="btns"><button class="text" data-do="rules">So geht’s</button>${isAdmin() ? '<button class="text" data-do="askclose">Raum schließen</button>' : '<button class="text" data-do="leave">Raum verlassen</button>'}</div></div>`;
}

function top() {
  const t = view.trump, open = view.phase === "trump";
  const done = view.history.length;
  return `<div class="top"><div class="num">${view.phase === "over" && settled ? `Endstand<span style="opacity:.6"> nach ${done} ${done === 1 ? "Runde" : "Runden"}</span>` : `Runde ${view.round}<span style="opacity:.6"> / ${view.total}</span>`}</div>
  ${dealing || (view.phase === "over" && settled) ? "" : `<div class="trump ${t === null ? "" : "s" + t}">${t === null ? (open ? "Trumpf ?" : "Kein Trumpf") : `${glyph(t)}Trumpf ${SUITS[t]}`}</div>`}<button class="icon" data-do="menu" aria-label="Menü">${svg('<path d="M4 7h16M4 12h16M4 17h16"/>')}</button></div>`;
}
function chips(live) {
  const n = view.players.length, done = Math.floor(shown / n), first = view.trickNo - view.lastTricks.length;
  return `<div class="chips" style="--k:${n <= 3 ? n : n === 4 ? 2 : 3}">${view.players.map((p) => {
    const hidden = view.lastTricks.filter((t, i) => first + i >= done && t.winner === p.id).length;
    const sum = view.history.at(-1)?.[p.id];
    const score = !settled && sum && isDone() ? sum.sum - sum.pts : p.score;
    const st = p.bot ? "Computer" : p.auto ? "Vertretung" : !isOn(p) ? "weg" : "";
    const bw = p.bid === null || dealing ? (p.said && !dealing ? "✓" : "–") : `${p.won - hidden}/${p.bid}`;
    return `<button class="chip ${live && view.waiting.includes(p.id) ? "on" : ""} ${isOn(p) ? "" : "away"}" data-do="player" data-id="${esc(p.id)}"><span class="n">${esc(p.name)}</span><span class="bw" aria-label="${p.won - hidden} von ${p.bid ?? "?"} Stichen">${bw}</span><span class="p">${score} P.${st ? " · " + st : view.dealer === p.id ? " · gibt" : ""}</span></button>`;
  }).join("")}</div>`;
}
const who = (id) => view.players.find((p) => p.id === id);
const stiche = (n) => (n === 1 ? "1 Stich" : `${n} Stiche`);
const deckView = () => `<div class="deal"><div class="deck">${backCard().repeat(3)}</div><p class="said">Runde ${view.round}: jeder bekommt ${view.cards === 1 ? "eine Karte" : view.cards + " Karten"}</p></div>`;
/** Vor dem ersten Stich liegt die aufgedeckte Karte da und sagt groß den Trumpf an. */
function table() {
  const n = view.players.length, t = trickAt(shown);
  if (!t?.plays.length) {
    const tr = view.trump, sum = view.players.reduce((a, p) => a + (p.bid ?? 0), 0);
    const said = view.players.filter((p) => p.said).length;
    const label = tr !== null ? `<p class="trumpis s${tr}">${glyph(tr)}${SUITS[tr]} ist Trumpf</p>`
      : view.phase === "trump" ? `<p class="trumpis">${esc(who(view.turn)?.name)} wählt Trumpf</p>` : '<p class="trumpis">Kein Trumpf</p>';
    const info = view.secret && view.phase === "bid" ? `${stiche(view.cards)}, ${said} von ${n} haben angesagt`
      : `${stiche(view.cards)}${said ? `, ${sum} angesagt` : ""}${said === n ? (sum > view.cards ? ": wird eng" : sum < view.cards ? ": einer muss mehr" : ": geht auf") : ""}`;
    return `<div class="deal">${view.trumpCard === null ? "" : card(view.trumpCard)}${label}<p class="said">${info}</p></div>`;
  }
  const w = t.winner ?? null;
  return `<div class="tr ${w ? "done" : ""}" style="--k:${n}">${t.plays.map((x) => `<figure class="${x.p === w ? "win" : ""}">${card(x.card, { attr: `data-c="${x.card}"` })}<figcaption>${esc(who(x.p)?.name)}</figcaption></figure>`).join("")}</div>`;
}
function result() {
  const row = view.history.at(-1), end = view.phase === "over";
  const ps = [...view.players].sort((a, b) => b.score - a.score);
  const best = ps.filter((p) => p.score === ps[0].score);
  return `<div class="res"><h2>${end ? `${best.map((p) => esc(p.name)).join(" & ")} ${best.length > 1 ? "gewinnen" : "gewinnt"}!` : `Runde ${view.round} ist rum`}</h2><table><tr><th></th><th>angesagt</th><th>gemacht</th><th></th><th>Summe</th></tr>${ps.map((p, i) => { const r = row[p.id]; return `<tr style="--i:${i + 1}"><td>${esc(p.name)}</td><td>${r.bid}</td><td>${r.won}</td><td class="${r.pts > 0 ? "plus" : "minus"}">${r.pts > 0 ? "+" : r.pts < 0 ? "−" : ""}${Math.abs(r.pts)}</td><td><strong>${r.sum}</strong></td></tr>`; }).join("")}</table></div>`;
}
const waited = () => { const m = Math.floor((Date.now() - waitedAt) / 60000); return m < 1 ? "" : m < 60 ? `seit ${m} Min.` : `seit ${Math.floor(m / 60)} Std.`; };
function action(live, over) {
  const me = who(view.you);
  if (view.phase === "over") return over ? '<button class="main" data-do="again">Nochmal spielen</button>' : "";
  if (view.phase === "round") return over ? `<div class="btns"><button class="main" data-do="next">Runde ${view.round + 1} geben</button>${isAdmin() ? '<button data-do="askfinish">Hier aufhören</button>' : ""}</div>` : "";
  if (dealing) return "<p><small>Antippen zum Überspringen</small></p>";
  if (me.auto) return '<p>Deine Vertretung spielt gerade für dich</p><button class="main" data-do="back">Ich bin wieder da</button>';
  if (!live) return "";
  if (!mine()) {
    const ts = view.waiting.map(who), gone = ts.filter((t) => !isOn(t)), w = waited(), many = ts.length > 1;
    const verb = view.phase === "play" ? "spielt" : view.phase === "bid" ? (many ? "sagen noch an" : "sagt an") : "wählt den Trumpf";
    const note = [gone.length ? (many ? `${gone.map((t) => esc(t.name)).join(", ")} gerade nicht da` : "gerade nicht da") : "", w].filter(Boolean).join(", ");
    return `<p>${ts.map((t) => esc(t.name)).join(", ")} ${verb}<br><small>${note}</small></p>${gone.length || w ? `<div class="btns"><button data-do="nudge">Erinnern</button>${gone.length ? `<button data-do="sub" data-id="${esc(gone[0].id)}">${many ? `Vertretung für ${esc(gone[0].name)}` : "Vertretung spielen lassen"}</button>` : ""}</div>` : ""}`;
  }
  if (view.phase === "trump") return `<p>Du wählst den Trumpf</p><div class="suits">${SUITS.map((s, i) => `<button class="s${i}" data-do="trump" data-v="${i}">${glyph(i)}${s}</button>`).join("")}</div>`;
  if (view.phase === "bid") return `<p>Wie viele Stiche machst du?${view.noBid !== null ? `<br><small>${view.noBid} geht nicht, sonst geht es auf</small>` : view.secret ? "<br><small>Verdeckt, die anderen sehen es erst am Schluss</small>" : ""}</p><div class="nums">${Array.from({ length: view.cards + 1 }, (_, i) => `<button data-do="bid" data-v="${i}" ${i === view.noBid ? "disabled" : ""}>${i}</button>`).join("")}</div>`;
  return picked === null ? `<p>Du bist dran<br><small>${pref.tap ? "Karte antippen, sie wird sofort gespielt" : "Karte antippen"}</small></p>` : `<button class="main" data-do="play">${cardName(picked)} spielen</button>`;
}
function claim() {
  const free = view.players.filter((p) => !online.includes(p.id));
  return `<p>Du schaust zu<br><small>${free.length ? "Bist du jemand davon, oder willst du übernehmen?" : "Alle Plätze sind besetzt. Nach dem Spiel kannst du einsteigen."}</small></p><div class="btns">${free.map((p) => `<button data-do="claim" data-id="${esc(p.id)}">${p.bot ? esc(p.name) + " (Computer)" : "Ich bin " + esc(p.name)}</button>`).join("")}</div>`;
}
function hand() {
  const key = (x) => (pref.trumpRight && view.trump !== null && !dealing && suitOf(x) === view.trump ? x + 51.5 : x);
  const cards = [...view.hand].sort((a, b) => key(a) - key(b));
  if (!cards.length) return '<div class="hand"></div>';
  const width = Math.min(innerWidth, 680) - 24;
  const cw = innerWidth >= 600 && innerHeight > 640 ? 72 : innerHeight <= 640 ? 54 : 62;
  const rows = cards.length > 10 ? [cards.slice(0, Math.ceil(cards.length / 2)), cards.slice(Math.ceil(cards.length / 2))] : [cards];
  return `<div class="hand ${rows.length > 1 ? "two" : ""}" aria-label="Deine Karten">${rows.map((r) => {
    const lap = r.length > 1 ? Math.min(6, (width - cw) / (r.length - 1) - cw) : 0;
    return `<div class="fan" style="--cw:${cw}px;--lap:${lap.toFixed(1)}px">${r.map((x) => card(x, { tag: "button", attr: `data-do="pick" data-v="${x}"` })).join("")}</div>`;
  }).join("")}</div>`;
}

// ── Klappen ─────────────────────────────────────────────────────────────
const closeBtn = '<button class="wide" data-do="close">Schließen</button>';
function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); sheet.scrollTop = 0; }
sheet.addEventListener("close", () => { sheetFn = null; });
function rules() {
  openSheet(`<h2>So geht’s</h2><p>In Runde 1 bekommt jeder eine Karte, in Runde 2 zwei und so weiter (oder umgekehrt, je nach Einstellung). Vor jeder Runde sagst du an, wie viele Stiche du machst.</p>
  <h3>Bedienen</h3><p>Die erste Karte gibt die Farbe vor. Hast du die Farbe, musst du sie spielen, oder eine Sonderkarte. Die höchste Karte gewinnt, Trumpf schlägt alle anderen Farben.</p>
  <h3>Sonderkarten</h3><div class="cards">${card(52)}${card(56)}</div><p><strong>${T().top[0]}:</strong> gewinnt immer. Liegen mehrere, zählt der erste. Eröffnet er den Stich, dürfen alle spielen, was sie wollen.</p><p><strong>${T().low[0]}:</strong> gewinnt nie. Nur wenn alle so eine Karte legen, gehört der Stich der ersten.</p><p>Je nach Design heißen die beiden anders, sie können aber immer dasselbe.</p>
  <h3>Trumpf</h3><p>Nach dem Geben wird eine Karte aufgedeckt. Ihre Farbe ist Trumpf. Kommt „${T().top[0]}“, wählt der Geber die Farbe. Bei „${T().low[0]}“ gibt es keinen Trumpf, in der letzten Runde mit allen Karten auch nicht.</p>
  <h3>Punkte</h3><p>Genau getroffen: 20 Punkte plus 10 pro Stich. Daneben: 10 Minuspunkte für jeden Stich Unterschied.</p>
  <h3>Admin</h3><p>Wer den Raum öffnet, ist Admin. Der Admin stellt das Spiel ein, kann es jederzeit beenden und den Raum schließen. Ist er länger als 5 Minuten weg, kann im Menü jemand anderes übernehmen.</p>
  <h3>Wenn die Probe weitergeht</h3><p>Einfach Handy weg. Der Stand bleibt 30 Tage gespeichert, mit demselben Link bist du wieder drin. Für Abwesende kann eine Vertretung einspringen.</p>${closeBtn}`);
}
function scores() {
  const ps = view.players;
  openSheet(`<h2>Punkteblock</h2>${view.history.length ? `<div class="tablewrap"><table class="score"><tr><th></th>${ps.map((p) => `<th>${esc(p.name)}</th>`).join("")}</tr>${view.history.map((r, i) => `<tr><td>${i + 1}</td>${ps.map((p) => `<td><span class="${r[p.id].pts > 0 ? "plus" : "minus"}">${r[p.id].sum}</span><br><small>${r[p.id].won}/${r[p.id].bid}</small></td>`).join("")}</tr>`).join("")}<tr><td>Σ</td>${ps.map((p) => `<td>${view.history.at(-1)[p.id].sum}</td>`).join("")}</tr></table></div><p style="margin-top:10px">Klein darunter: gemachte / angesagte Stiche.</p>` : "<p>Nach der ersten Runde stehen hier die Punkte.</p>"}${closeBtn}`);
}
const running = () => !["lobby", "over"].includes(view.phase);
function menu() {
  const me = who(view.you), can = me && !me.auto && running(), admin = who(view.host);
  openSheet(`<h2>Raum ${esc(room)}</h2><p>Admin: <strong>${isAdmin() ? "du" : esc(admin?.name ?? "niemand")}</strong></p>
  <div class="stack"><button data-do="scores">Punkteblock</button>${view.phase !== "lobby" && view.lastTricks.length ? '<button data-do="last">Letzter Stich</button>' : ""}<div class="pair2"><button data-do="look">Design</button><button data-do="options">Einstellungen</button><button data-do="rules">So geht’s</button><button data-do="share">Link teilen</button></div>${can ? '<button data-do="subme">Ich muss spielen, Vertretung übernimmt</button>' : ""}<button data-do="home">Zur Startseite (Platz bleibt)</button></div>
  ${isAdmin() ? `<h3>Nur für dich als Admin</h3><div class="stack">${["trump", "bid", "play"].includes(view.phase) && (view.last || view.round < view.total) ? sw("lastround", "", view.last, "Nach dieser Runde Schluss", "Danach kommt gleich der Endstand") : ""}${running() ? '<button data-do="askfinish">Spiel jetzt beenden</button>' : ""}<button data-do="askclose">Raum schließen</button></div><p style="margin-top:8px">Admin abgeben: im Spiel oben auf einen Namen tippen.</p>` : canTakeOver() ? `<div class="stack" style="margin-top:8px"><button data-do="takeover">${esc(admin?.name)} ist weg, ich werde Admin</button></div>` : ""}
  <div class="stack" style="margin-top:8px"><button class="main" data-do="close">Zurück zum Spiel</button></div>`);
  sheetFn = menu;
}
/** Rückfrage vor allem, was man nicht zurücknehmen kann. */
function ask(title, text, yes, action) {
  openSheet(`<h2>${title}</h2><p>${text}</p><div class="stack"><button class="main" data-do="${action}">${yes}</button><button data-do="close">Abbrechen</button></div>`);
  sheetFn = null;
}
const askFinish = () => {
  const n = view.history.length;
  ask("Spiel beenden?", !n ? "Es ist noch keine Runde fertig, deshalb geht es ohne Wertung zurück in den Raum." : `Ihr seht dann den Endstand nach ${n === 1 ? "einer Runde" : `${n} Runden`}.${view.phase === "round" ? "" : ` Die angefangene Runde ${view.round} zählt nicht.`}`, "Spiel beenden", "finish");
};
const askClose = () => ask("Raum schließen?", "Alle fliegen raus und der Spielstand ist weg. Das lässt sich nicht rückgängig machen.", "Raum schließen", "closeroom");
function player(id) {
  const p = who(id);
  if (!p) return;
  const away = !isOn(p) && !p.auto && view.you && p.id !== view.you && !["round", "over"].includes(view.phase);
  openSheet(`<h2>${esc(p.name)}</h2><p>${p.score} Punkte. ${p.bid === null ? "Noch keine Ansage." : `Angesagt: ${p.bid}, gemacht: ${p.won}.`} ${p.bot ? "Spielt als Computer." : p.auto ? "Wird gerade vertreten." : isOn(p) ? "Ist gerade da." : "Ist gerade nicht da."}${id === view.host ? " Ist Admin." : ""}</p><div class="stack">${isAdmin() && !p.bot && id !== view.you ? `<button data-do="makehost" data-id="${esc(id)}">Zum Admin machen</button>` : ""}${away ? `<button data-do="sub" data-id="${esc(id)}">Vertretung spielen lassen</button>` : ""}${closeBtn}</div>`);
}

function last() {
  const t = view.lastTricks.at(-1);
  openSheet(`<h2>Letzter Stich</h2><div class="tr" style="--k:${view.players.length};margin:14px 0">${t.plays.map((x) => `<figure>${card(x.card)}<small>${esc(who(x.p)?.name)}</small></figure>`).join("")}</div><p>Ging an <strong>${esc(who(t.winner)?.name)}</strong>.</p>${closeBtn}`);
}
const seg = (act, cur, opts, off = "") => `<div class="seg">${opts.map(([v, t]) => `<button data-do="${act}" data-v="${v}" aria-pressed="${String(cur) === String(v)}" ${off}>${t}</button>`).join("")}</div>`;
const sw = (act, key, on, t, small, off = "") => `<button class="sw" role="switch" aria-checked="${on}" data-do="${act}" data-v="${key}" ${off}><span>${t}<small>${small}</small></span><i></i></button>`;
/** Regeln fürs ganze Spiel, stellt der Admin vor dem Start ein. */
function options() {
  if (!view) return;
  const free = view.phase === "lobby" && lead(), off = free ? "" : "disabled", y = sheet.scrollTop;
  openSheet(`<h2>Spieleinstellungen</h2>${free ? "" : `<p>${view.phase === "lobby" ? "Das stellt der Admin ein." : "Während des Spiels fest. Vor dem nächsten Spiel könnt ihr sie ändern."}</p>`}
  <div class="opt"><b>Runden</b><div class="step"><button data-do="fewer" aria-label="Weniger Runden" ${free && view.total > 1 ? "" : "disabled"}>−</button><span>${view.total}</span><button data-do="more" aria-label="Mehr Runden" ${free && view.total < view.max ? "" : "disabled"}>+</button></div><small>Höchstens ${view.max} mit ${view.players.length} Leuten</small></div>
  <div class="opt"><b>Karten pro Runde</b>${seg("order", view.order, [["up", "1, 2, 3 …"], ["down", "… 3, 2, 1"], ["updown", "Rauf, runter"]], off)}</div>
  <div class="opt"><b>Ansagen</b>${seg("secret", view.secret, [[false, "Reihum, offen"], [true, "Alle verdeckt"]], off)}<small>Verdeckt geht schneller: alle sagen gleichzeitig an, keiner muss warten.</small></div>
  <div class="opt"><b>${T().top[0]} und ${T().low[0]}</b>${seg("specials", view.specials, [[0, "Keine"], [2, "Je 2"], [4, "Je 4"]], off)}</div>
  ${sw("flip", "trumpOn", view.trumpOn, "Mit Trumpf", "Aus: nur die angespielte Farbe zählt", off)}
  ${sw("flip", "minus", view.minus, "Minuspunkte", "Aus: danebenliegen gibt einfach 0", off)}
  ${view.secret ? "" : sw("flip", "strict", view.strict, "Ansagen dürfen nicht aufgehen", "Einer liegt dann garantiert daneben", off)}
  <button class="main wide" data-do="close">Fertig</button>`);
  sheetFn = options;
  sheet.scrollTop = y;
}
/** Nur für dieses Handy. */
function look() {
  const y = sheet.scrollTop;
  openSheet(`<h2>Design und Bedienung</h2><p>Gilt nur auf deinem Handy.</p><div class="opt">${themePicker()}</div>
  <div class="opt"><b>Animationen</b>${seg("motion", pref.motion, [["calm", "Ruhig"], ["quick", "Flott"], ["off", "Aus"]])}</div>
  ${sw("pref", "tap", pref.tap, "Mit einem Tipp spielen", "Ohne nochmal zu bestätigen")}
  ${sw("pref", "trumpRight", pref.trumpRight, "Trumpf nach rechts sortieren", "Trumpfkarten liegen zusammen am Rand")}
  ${"vibrate" in navigator ? sw("pref", "buzz", pref.buzz, "Kurz vibrieren, wenn du dran bist", "Nur solange die App offen ist") : ""}
  <button class="main wide" data-do="close">Fertig</button>`);
  sheet.scrollTop = y;
}
const PREF_KEY = { tap: "sp-tap", trumpRight: "sp-tr", buzz: "sp-buzz" };

const DO = {
  create: () => enter(newCode(), true),
  join: (d) => enter(d.code, false),
  joincode: () => enter(cleanCode($("#code").value), false),
  fresh: () => { store.set("sp-name", $("#name").value.trim()); goHome(); },
  home: () => goHome(),
  leave: () => { const c = room; act({ type: "remove", id: view.you }); forget(c); setTimeout(() => goHome(), 150); },
  share: () => share("Spiel mit bei Stichprobe!"),
  nudge: () => share(`${view.waiting.map((id) => who(id)?.name).join(", ")}: ${view.waiting.length > 1 ? "ihr seid" : "du bist"} dran bei Stichprobe!`),
  bot: () => act({ type: "addBot" }),
  kick: (d) => act({ type: "remove", id: d.id }),
  options, look, last,
  askfinish: () => askFinish(),
  askclose: () => askClose(),
  finish: () => { sheet.close(); act({ type: "finish" }); },
  closeroom: () => { sheet.close(); act({ type: "close" }); },
  lastround: () => act({ type: "last", on: !view.last }),
  makehost: (d) => { sheet.close(); act({ type: "host", id: d.id }); },
  takeover: () => { sheet.close(); act({ type: "host", id: view.you }); },
  fewer: () => act({ type: "options", rounds: Math.max(1, view.total - 1) }),
  more: () => act({ type: "options", rounds: view.total + 1 }),
  order: (d) => act({ type: "options", order: d.v }),
  secret: (d) => act({ type: "options", secret: d.v === "true" }),
  specials: (d) => act({ type: "options", specials: +d.v }),
  flip: (d) => act({ type: "options", [d.v]: !view[d.v] }),
  theme: (d) => { pref.theme = d.v; store.set("sp-theme", d.v); applyPrefs(); render(); if (sheet.open) look(); },
  motion: (d) => { pref.motion = d.v; store.set("sp-motion", d.v); applyPrefs(); look(); },
  pref: (d) => { pref[d.v] = !pref[d.v]; store.set(PREF_KEY[d.v], pref[d.v] ? "1" : "0"); if (view) render(); look(); },
  skip: () => endDeal(),
  start: () => act({ type: "start" }),
  trump: (d) => act({ type: "trump", suit: +d.v }),
  bid: (d) => act({ type: "bid", bid: +d.v }),
  pick: (d) => {
    if (dealing || view.phase !== "play" || !mine()) return;
    if (!view.legal.includes(+d.v)) return toast("Du musst die Farbe bedienen");
    if (pref.tap) return act({ type: "play", card: +d.v });
    picked = picked === +d.v ? null : +d.v;
    render();
  },
  play: () => { const x = picked; if (x !== null) act({ type: "play", card: x }); },
  next: () => act({ type: "next", round: view.round }),
  again: () => act({ type: "again" }),
  back: () => act({ type: "auto", id: view.you, on: false }),
  subme: () => { sheet.close(); act({ type: "auto", id: view.you, on: true }); },
  sub: (d) => { if (sheet.open) sheet.close(); act({ type: "auto", id: d.id, on: true }); },
  claim: (d) => send({ type: "claim", id: d.id, name: myName() }),
  player: (d) => player(d.id),
  menu, scores, rules,
  close: () => sheet.close(),
};
document.addEventListener("click", (e) => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest("[data-do]");
  if (b && !b.disabled) DO[b.dataset.do]?.(b.dataset);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || !e.target.matches?.("#name,#code")) return;
  const b = e.target.id === "code" ? $("[data-do=joincode]") : $(".start .main");
  b?.click();
});
addEventListener("resize", () => { if (view && !dealing) render(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (dealing) endDeal(); clearFly(); } else if (view) pump(); });
setInterval(() => { if (view?.waiting.length && !mine() && !document.hidden) render(); }, 30000);

applyPrefs();
const invited = cleanCode(new URLSearchParams(location.search).get("r"));
if (invited.length === 4 && myName() && rooms().includes(invited)) { room = invited; connect(); }
render();
