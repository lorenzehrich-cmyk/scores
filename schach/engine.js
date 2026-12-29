// Schachregeln und Computergegner. Läuft in der Seite (als globales Chess) und im Worker.
const Chess = (() => {
  const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
  const NAMES = " pnbrqk", GER = ["", "", "S", "L", "T", "D", "K"], ENG = ["", "", "N", "B", "R", "Q", "K"];
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const DIAG = [15, 17, -15, -17], ORTH = [1, -1, 16, -16], ALL = [...DIAG, ...ORTH], JUMP = [14, 18, 31, 33, -14, -18, -31, -33];
  const sqName = s => "abcdefgh"[s & 7] + ((s >> 4) + 1);
  const sqOf = n => (n.charCodeAt(1) - 49) * 16 + n.charCodeAt(0) - 97;
  // Zug als Zahl: von | nach<<7 | Umwandlung<<14 | Art<<17 (1 en passant, 2 Rochade, 4 Doppelschritt)
  const from = m => m & 127, to = m => (m >> 7) & 127, promo = m => (m >> 14) & 7, kind = m => m >> 17;

  let seed = 20261229;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const Z1 = Array.from({ length: 13 * 128 }, rnd), Z2 = Array.from({ length: 13 * 128 }, rnd);
  const C1 = Array.from({ length: 16 }, rnd), C2 = Array.from({ length: 16 }, rnd);
  const E1 = Array.from({ length: 129 }, rnd), E2 = Array.from({ length: 129 }, rnd), S1 = rnd(), S2 = rnd();
  const RIGHTS = new Int8Array(128).fill(15);
  RIGHTS[0] = 13; RIGHTS[7] = 14; RIGHTS[4] = 12; RIGHTS[112] = 7; RIGHTS[119] = 11; RIGHTS[116] = 3;

  class Game {
    constructor(fen = START) {
      const [rows, side, cas, ep, half, full] = fen.split(" ");
      this.b = new Int8Array(128); this.king = [0, 0]; this.stack = [];
      rows.split("/").forEach((row, i) => { let f = 0; for (const c of row) { if (c > "0" && c < "9") { f += +c; continue; }
        const t = NAMES.indexOf(c.toLowerCase()), w = c < "a", s = (7 - i) * 16 + f++; this.b[s] = w ? t : -t; if (t === K) this.king[w ? 0 : 1] = s; } });
      this.white = side === "w"; this.cas = 0;
      for (const c of cas) this.cas |= { K: 1, Q: 2, k: 4, q: 8 }[c] || 0;
      this.ep = ep === "-" ? -1 : sqOf(ep); this.half = +half || 0; this.full = +full || 1;
      this.h1 = this.h2 = 0;
      for (let s = 0; s < 128; s++) if (!(s & 136) && this.b[s]) this.tog(this.b[s], s);
      this.h1 ^= C1[this.cas]; this.h2 ^= C2[this.cas]; this.h1 ^= E1[this.ep + 1]; this.h2 ^= E2[this.ep + 1];
      if (!this.white) { this.h1 ^= S1; this.h2 ^= S2; }
    }
    tog(p, s) { const i = (p + 6) * 128 + s; this.h1 ^= Z1[i]; this.h2 ^= Z2[i]; }
    attacked(s, byWhite) {
      const b = this.b, g = byWhite ? 1 : -1, d = byWhite ? -16 : 16;
      let t = s + d - 1; if (!(t & 136) && b[t] === g * P) return true;
      t = s + d + 1; if (!(t & 136) && b[t] === g * P) return true;
      for (const j of JUMP) { t = s + j; if (!(t & 136) && b[t] === g * N) return true; }
      for (let i = 0; i < 8; i++) { const j = ALL[i], line = i < 4 ? B : R; t = s + j;
        if (!(t & 136) && b[t] === g * K) return true;
        while (!(t & 136)) { const p = b[t] * g; if (p) { if (p === line || p === Q) return true; break; } if (b[t]) break; t += j; } }
      return false;
    }
    inCheck() { return this.attacked(this.king[this.white ? 0 : 1], !this.white); }
    pseudo(capsOnly) {
      const b = this.b, w = this.white, g = w ? 1 : -1, out = [], up = 16 * g, home = w ? 1 : 6, last = w ? 7 : 0;
      const pawn = (a, z, k) => { if (z >> 4 === last) for (const p of [Q, N, R, B]) out.push(a | z << 7 | p << 14); else out.push(a | z << 7 | k << 17); };
      for (let s = 0; s < 120; s++) {
        if (s & 136) { s += 7; continue; }
        const p = b[s] * g; if (p <= 0) continue;
        if (p === P) {
          let t = s + up;
          if (!b[t] && (!capsOnly || t >> 4 === last)) { pawn(s, t, 0); if (!capsOnly && s >> 4 === home && !b[t + up]) pawn(s, t + up, 4); }
          for (const d of [-1, 1]) { t = s + up + d; if (t & 136) continue; if (b[t] * g < 0) pawn(s, t, 0); else if (t === this.ep) pawn(s, t, 1); }
        } else if (p === N || p === K) {
          for (const j of p === N ? JUMP : ALL) { const t = s + j; if (t & 136) continue; const q = b[t] * g; if (q < 0 || (!q && !capsOnly)) out.push(s | t << 7); }
          if (p === K && !capsOnly) { const c = w ? this.cas & 3 : this.cas >> 2, r = w ? 0 : 112;
            if (c && s === r + 4 && !this.attacked(s, !w)) {
              if (c & 1 && !b[r + 5] && !b[r + 6] && !this.attacked(r + 5, !w)) out.push(s | r + 6 << 7 | 2 << 17);
              if (c & 2 && !b[r + 3] && !b[r + 2] && !b[r + 1] && !this.attacked(r + 3, !w)) out.push(s | r + 2 << 7 | 2 << 17); } }
        } else for (const j of p === B ? DIAG : p === R ? ORTH : ALL) {
          let t = s + j; while (!(t & 136)) { const q = b[t] * g; if (!q) { if (!capsOnly) out.push(s | t << 7); } else { if (q < 0) out.push(s | t << 7); break; } t += j; } }
      }
      return out;
    }
    // Führt den Zug aus. Bleibt der eigene König im Schach, wird er zurückgenommen und false geliefert.
    make(m) {
      const b = this.b, a = from(m), z = to(m), k = kind(m), pr = promo(m), w = this.white, g = w ? 1 : -1, p = b[a];
      const capSq = k === 1 ? z - 16 * g : z, cap = b[capSq];
      this.stack.push([m, cap, this.cas, this.ep, this.half, this.h1, this.h2]);
      if (cap) { this.tog(cap, capSq); b[capSq] = 0; }
      this.tog(p, a); b[a] = 0; b[z] = pr ? pr * g : p; this.tog(b[z], z);
      if (p * g === K) this.king[w ? 0 : 1] = z;
      if (k === 2) { const r = z > a ? z + 1 : z - 2, t = z > a ? z - 1 : z + 1; this.tog(b[r], r); b[t] = b[r]; b[r] = 0; this.tog(b[t], t); }
      this.h1 ^= C1[this.cas] ^ E1[this.ep + 1]; this.h2 ^= C2[this.cas] ^ E2[this.ep + 1];
      this.cas &= RIGHTS[a] & RIGHTS[z]; this.ep = -1;
      if (k === 4) for (const d of [-1, 1]) { const t = z + d; if (!(t & 136) && b[t] === -g) this.ep = z - 16 * g; }
      this.h1 ^= C1[this.cas] ^ E1[this.ep + 1] ^ S1; this.h2 ^= C2[this.cas] ^ E2[this.ep + 1] ^ S2;
      this.half = cap || p * g === P ? 0 : this.half + 1; if (!w) this.full++; this.white = !w;
      if (this.attacked(this.king[w ? 0 : 1], !w)) { this.undo(); return false; }
      return true;
    }
    undo() {
      const [m, cap, cas, ep, half, h1, h2] = this.stack.pop(), b = this.b, a = from(m), z = to(m), k = kind(m);
      this.white = !this.white; const w = this.white, g = w ? 1 : -1; if (!w) this.full--;
      b[a] = promo(m) ? g * P : b[z]; b[z] = 0; b[k === 1 ? z - 16 * g : z] = cap;
      if (b[a] * g === K) this.king[w ? 0 : 1] = a;
      if (k === 2) { const r = z > a ? z + 1 : z - 2, t = z > a ? z - 1 : z + 1; b[r] = b[t]; b[t] = 0; }
      this.cas = cas; this.ep = ep; this.half = half; this.h1 = h1; this.h2 = h2;
      return m;
    }
    legal() { return this.pseudo(false).filter(m => this.make(m) && (this.undo(), true)); }
    nullMove() { this.stack.push([0, 0, this.cas, this.ep, this.half, this.h1, this.h2]); this.h1 ^= E1[this.ep + 1] ^ E1[0] ^ S1; this.h2 ^= E2[this.ep + 1] ^ E2[0] ^ S2; this.ep = -1; this.half = 0; this.white = !this.white; }
    unNull() { const u = this.stack.pop(); this.ep = u[3]; this.half = u[4]; this.h1 = u[5]; this.h2 = u[6]; this.white = !this.white; }
    // Wie oft kam die jetzige Stellung vorher schon vor?
    repeats() { let n = 0; const s = this.stack; for (let i = s.length - 2; i >= 0 && i >= s.length - this.half; i -= 2) if (s[i][5] === this.h1 && s[i][6] === this.h2) n++; return n; }
    tooLittle() {
      const minor = []; for (let s = 0; s < 128; s++) if (!(s & 136)) { const t = Math.abs(this.b[s]); if (t === P || t === R || t === Q) return false; if (t === N || t === B) minor.push([t, (s ^ s >> 4) & 1]); }
      return minor.length < 2 || minor.every(x => x[0] === B && x[1] === minor[0][1]);
    }
    // Reicht das Material dieser Seite, um noch zu gewinnen? (Zählt, wenn der Gegner die Zeit überschreitet.)
    canWin(white) { let minor = 0; for (let s = 0; s < 128; s++) if (!(s & 136)) { const t = this.b[s] * (white ? 1 : -1); if (t === P || t === R || t === Q) return true; if (t === N || t === B) minor++; } return minor > 1; }
    // null, solange gespielt wird, sonst {why, winner}
    result() {
      if (!this.legal().length) return this.inCheck() ? { why: "Schachmatt", winner: this.white ? "b" : "w" } : { why: "Patt" };
      if (this.tooLittle()) return { why: "Remis, zu wenig Material" };
      if (this.repeats() >= 2) return { why: "Remis, dreimal dieselbe Stellung" };
      if (this.half >= 100) return { why: "Remis, 50 Züge ohne Schlagen" };
      return null;
    }
    uci(m) { return sqName(from(m)) + sqName(to(m)) + (promo(m) ? NAMES[promo(m)] : ""); }
    byUci(u) { return this.legal().find(m => this.uci(m) === u); }
    // Kurznotation, deutsch (S L T D K) oder englisch
    san(m, L = GER, legal = this.legal()) {
      const a = from(m), z = to(m), t = Math.abs(this.b[a]), cap = this.b[z] || kind(m) === 1; let s;
      if (kind(m) === 2) s = L === GER ? (z > a ? "0-0" : "0-0-0") : (z > a ? "O-O" : "O-O-O");
      else if (t === P) s = (cap ? sqName(a)[0] + "x" : "") + sqName(z) + (promo(m) ? (L === GER ? "" : "=") + L[promo(m)] : "");
      else {
        const twins = legal.filter(o => o !== m && to(o) === z && this.b[from(o)] === this.b[a]).map(from); let d = "";
        if (twins.length) d = twins.every(x => (x & 7) !== (a & 7)) ? sqName(a)[0] : twins.every(x => x >> 4 !== a >> 4) ? sqName(a)[1] : sqName(a);
        s = L[t] + d + (cap ? "x" : "") + sqName(z);
      }
      this.make(m); if (this.inCheck()) s += this.legal().length ? "+" : "#"; this.undo();
      return s;
    }
    // Liest getippte Züge. Liefert alle passenden legalen Züge: 0 = geht nicht, 1 = klar, mehr = nachfragen.
    read(text) {
      const legal = this.legal(), raw = text.trim().replace(/\s|e\.?p\.?$/g, "");
      const c = raw.replace(/[+#!?]/g, "");
      if (/^[0oO]-?[0oO](-?[0oO])?$/.test(c)) { const long = c.replace(/-/g, "").length === 3; return legal.filter(m => kind(m) === 2 && (to(m) < from(m)) === long); }
      const t = c.replace(/[x:=\-–()]/g, ""); if (!t) return [];
      const forms = (m, L) => {
        const a = sqName(from(m)), z = sqName(to(m)), p = Math.abs(this.b[from(m)]), cap = this.b[to(m)] || kind(m) === 1, q = promo(m) ? ["", L[promo(m)]] : [""];
        const heads = p === P ? [cap ? a[0] : "", a] : ["", a[0], a[1], a].map(d => L[p] + d);
        return heads.flatMap(h => q.map(e => h + z + e));
      };
      const low = t.toLowerCase();
      const tiers = [m => forms(m, GER).includes(t), m => { const u = this.uci(m); return u === low || u.slice(0, 4) === low; }, m => forms(m, GER).some(f => f.toLowerCase() === low), m => forms(m, ENG).includes(t),
        m => forms(m, ENG).some(f => f.toLowerCase() === low)];
      for (const f of tiers) { const hit = legal.filter(f); if (hit.length) return hit; }
      return [];
    }
  }

  // ---------- Computergegner ----------
  const VAL = [0, 100, 320, 330, 500, 950, 0];
  const T = s => s.trim().split(/\s+/).map(Number);
  const PST = [null,
    T("0 0 0 0 0 0 0 0 50 50 50 50 50 50 50 50 10 10 20 30 30 20 10 10 5 5 10 25 25 10 5 5 0 0 0 20 20 0 0 0 5 -5 -10 0 0 -10 -5 5 5 10 10 -20 -20 10 10 5 0 0 0 0 0 0 0 0"),
    T("-50 -40 -30 -30 -30 -30 -40 -50 -40 -20 0 0 0 0 -20 -40 -30 0 10 15 15 10 0 -30 -30 5 15 20 20 15 5 -30 -30 0 15 20 20 15 0 -30 -30 5 10 15 15 10 5 -30 -40 -20 0 5 5 0 -20 -40 -50 -40 -30 -30 -30 -30 -40 -50"),
    T("-20 -10 -10 -10 -10 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 10 10 5 0 -10 -10 5 5 10 10 5 5 -10 -10 0 10 10 10 10 0 -10 -10 10 10 10 10 10 10 -10 -10 5 0 0 0 0 5 -10 -20 -10 -10 -10 -10 -10 -10 -20"),
    T("0 0 0 0 0 0 0 0 5 10 10 10 10 10 10 5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 -5 0 0 0 0 0 0 -5 0 0 0 5 5 0 0 0"),
    T("-20 -10 -10 -5 -5 -10 -10 -20 -10 0 0 0 0 0 0 -10 -10 0 5 5 5 5 0 -10 -5 0 5 5 5 5 0 -5 0 0 5 5 5 5 0 -5 -10 5 5 5 5 5 0 -10 -10 0 5 0 0 0 0 -10 -20 -10 -10 -5 -5 -10 -10 -20"),
    T("-30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -30 -40 -40 -50 -50 -40 -40 -30 -20 -30 -30 -40 -40 -30 -30 -20 -10 -20 -20 -20 -20 -20 -20 -10 20 20 0 0 0 0 20 20 20 30 10 0 0 10 30 20")];
  const KEND = T("-50 -40 -30 -20 -20 -30 -40 -50 -30 -20 -10 0 0 -10 -20 -30 -30 -10 20 30 30 20 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 30 40 40 30 -10 -30 -30 -10 20 30 30 20 -10 -30 -30 -30 0 0 0 0 -30 -30 -50 -30 -30 -30 -30 -30 -30 -50");
  const PASSED = [0, 5, 10, 20, 40, 70, 110, 0];
  const pw = new Int8Array(10), lo = new Int8Array(10), hi = new Int8Array(10), pb = new Int8Array(10);
  function evaluate(g) {
    const b = g.b; let sc = 0, phase = 0, bw = 0, bb = 0; pw.fill(0); pb.fill(0); lo.fill(9); hi.fill(-1);
    for (let s = 0; s < 120; s++) { if (s & 136) { s += 7; continue; } const p = b[s]; if (!p) continue; const r = s >> 4, f = s & 7;
      if (p > 0) { if (p < K) sc += VAL[p] + PST[p][(7 - r) * 8 + f]; if (p === P) { pw[f + 1]++; if (r > hi[f + 1]) hi[f + 1] = r; } else if (p === B) bw++; }
      else { const t = -p; if (t < K) sc -= VAL[t] + PST[t][r * 8 + f]; if (t === P) { pb[f + 1]++; if (r < lo[f + 1]) lo[f + 1] = r; } else if (t === B) bb++; }
      const t = p < 0 ? -p : p; phase += t === Q ? 4 : t === R ? 2 : t === N || t === B ? 1 : 0; }
    if (bw > 1) sc += 30; if (bb > 1) sc -= 30;
    const mid = Math.min(phase, 24) / 24, end = 1.5 - mid / 2;
    for (let s = 0; s < 120; s++) { if (s & 136) { s += 7; continue; } const p = b[s], r = s >> 4, f = (s & 7) + 1;
      if (p === P) { if (blackAhead(b, s) === false) sc += PASSED[r] * end; }
      else if (p === -P) { if (whiteAhead(b, s) === false) sc -= PASSED[7 - r] * end; }
      else if (p === R && !pw[f]) sc += pb[f] ? 8 : 18; else if (p === -R && !pb[f]) sc -= pw[f] ? 8 : 18; }
    for (let f = 1; f < 9; f++) { if (pw[f] > 1) sc -= 12; if (pb[f] > 1) sc += 12; if (pw[f] && !pw[f - 1] && !(f < 8 && pw[f + 1])) sc -= 10; if (pb[f] && !pb[f - 1] && !(f < 8 && pb[f + 1])) sc += 10; }
    const kw = g.king[0], kb = g.king[1], iw = (7 - (kw >> 4)) * 8 + (kw & 7), ib = (kb >> 4) * 8 + (kb & 7);
    sc += mid * (PST[K][iw] - PST[K][ib]) + (1 - mid) * (KEND[iw] - KEND[ib]);
    if (phase < 8 && Math.abs(sc) > 300) { // im Endspiel den schwachen König an den Rand treiben
      const k = sc > 0 ? kb : kw, d = Math.max(Math.abs((kw & 7) - (kb & 7)), Math.abs((kw >> 4) - (kb >> 4)));
      sc += Math.sign(sc) * (10 * (Math.abs((k & 7) - 3.5) + Math.abs((k >> 4) - 3.5)) + 6 * (7 - d)); }
    return (g.white ? sc : -sc) | 0;
  }
  function blackAhead(b, s) { for (let d = -1; d < 2; d++) for (let t = s + 16 + d; !(t & 136); t += 16) if (b[t] === -P) return true; return false; }
  function whiteAhead(b, s) { for (let d = -1; d < 2; d++) for (let t = s - 16 + d; !(t & 136); t -= 16) if (b[t] === P) return true; return false; }

  const SIZE = 1 << 18, tKey = new Int32Array(SIZE), tMove = new Int32Array(SIZE), tInfo = new Int32Array(SIZE), tScore = new Int32Array(SIZE);
  const MATE = 30000, STOP = {}, hist = new Int32Array(128 * 128), killer = new Int32Array(256);
  let nodes = 0, deadline = Infinity;
  const tick = () => { if (!(++nodes & 1023) && Date.now() > deadline) throw STOP; };
  function order(g, list, best, ply) {
    const b = g.b, sc = list.map(m => { if (m === best) return 1e9; const c = Math.abs(b[to(m)]); if (c || promo(m)) return 1e8 + VAL[c] * 16 + VAL[promo(m)] * 16 - Math.abs(b[from(m)]);
      if (m === killer[ply * 2]) return 9e7; if (m === killer[ply * 2 + 1]) return 8e7; return hist[from(m) * 128 + to(m)]; });
    return list.map((m, i) => i).sort((x, y) => sc[y] - sc[x]).map(i => list[i]);
  }
  function quiet(g, al, be, ply) {
    tick(); const check = ply < 60 && g.inCheck(); let best = -MATE + ply;
    if (!check) { best = evaluate(g); if (best >= be) return best; if (best > al) al = best; }
    for (const m of order(g, g.pseudo(!check), 0, 127)) {
      if (!check && !promo(m) && best + 1100 > al && VAL[Math.abs(g.b[to(m)])] + 200 + best < al && kind(m) !== 1) continue;
      if (!g.make(m)) continue; const s = -quiet(g, -be, -al, ply + 1); g.undo();
      if (s > best) { best = s; if (s > al) al = s; if (al >= be) break; } }
    return best;
  }
  function search(g, d, al, be, ply, canNull) {
    if (ply && (g.half >= 100 || g.repeats())) return 0;
    const check = g.inCheck(); if (check && ply < 40) d++;
    if (d <= 0) return quiet(g, al, be, ply);
    tick();
    const i = g.h1 & SIZE - 1; let best = -MATE * 2, bm = 0, hm = 0;
    if (tKey[i] === g.h2 && tInfo[i]) { hm = tMove[i]; const f = tInfo[i] & 3; let s = tScore[i]; if (s > MATE - 500) s -= ply; else if (s < 500 - MATE) s += ply;
      if (ply && tInfo[i] >> 2 >= d && (f === 1 || (f === 2 && s >= be) || (f === 3 && s <= al))) return s; }
    if (canNull && !check && d > 2 && ply && be < MATE - 500 && evaluate(g) >= be) {
      let big = false; const w = g.white ? 1 : -1; for (let s = 0; s < 120 && !big; s++) if (!(s & 136)) { const p = g.b[s] * w; big = p > P && p < K; }
      if (big) { g.nullMove(); let s; try { s = -search(g, d - 3, -be, 1 - be, ply + 1, false); } finally { g.unNull(); } if (s >= be) return be; } }
    const a0 = al; let n = 0;
    for (const m of order(g, g.pseudo(false), hm, ply)) {
      const calm = !g.b[to(m)] && !promo(m); if (!g.make(m)) continue; n++; let s;
      try {
        if (n === 1) s = -search(g, d - 1, -be, -al, ply + 1, true);
        else { const r = n > 4 && d > 2 && calm && !check ? 1 : 0; s = -search(g, d - 1 - r, -al - 1, -al, ply + 1, true); if (s > al && (r || s < be)) s = -search(g, d - 1, -be, -al, ply + 1, true); }
      } finally { g.undo(); }
      if (s > best) { best = s; bm = m; if (s > al) al = s; if (al >= be) { if (calm) { hist[from(m) * 128 + to(m)] += d * d; if (killer[ply * 2] !== m) { killer[ply * 2 + 1] = killer[ply * 2]; killer[ply * 2] = m; } } break; } } }
    if (!n) return check ? -MATE + ply : 0;
    tKey[i] = g.h2; tMove[i] = bm; tInfo[i] = d << 2 | (best >= be ? 2 : best > a0 ? 1 : 3); tScore[i] = best > MATE - 500 ? best + ply : best < 500 - MATE ? best - ply : best;
    return best;
  }
  // Stufe 1 bis 5. Unten rechnet er wenig voraus und würfelt mit, oben sucht er auf Zeit.
  const LEVELS = [null, { d: 1, noise: 380 }, { d: 1, noise: 150 }, { d: 2, noise: 60 }, { d: 3, noise: 20 }, { ms: 1500 }];
  function best(g, level, limit = Infinity) { // limit: Bedenkzeit in ms, wenn eine Uhr läuft
    let moves = g.legal(); if (moves.length < 2) return moves[0]; const L = LEVELS[level]; hist.fill(0); killer.fill(0); nodes = 0; deadline = Infinity;
    const ms = Math.min(L.ms || 0, limit), opening = L.ms && limit >= 800 && g.stack.length < 6;
    if (!L.ms || opening) {
      const depth = L.ms ? 4 : limit < 400 ? Math.min(L.d, 2) : L.d, noise = L.ms ? 14 : L.noise; let top = -Infinity, pick = moves[0];
      for (const m of moves) { g.make(m); const s = -(g.repeats() ? 0 : depth > 1 ? search(g, depth - 1, -MATE * 2, MATE * 2, 1, true) : L.ms ? 0 : -evaluateAfter(g)); g.undo();
        const v = s + (Math.random() - Math.random()) * noise; if (v > top) { top = v; pick = m; } }
      return pick;
    }
    let pick = moves[0]; const t0 = Date.now(), depthStack = g.stack.length;
    try { for (let d = 1; d < 40; d++) { deadline = d > 1 ? t0 + ms : Infinity; const s = search(g, d, -MATE * 2, MATE * 2, 0, false); const i = g.h1 & SIZE - 1;
      if (tKey[i] === g.h2 && moves.includes(tMove[i])) pick = tMove[i]; best.depth = d; if (Math.abs(s) > MATE - 500 || Date.now() - t0 > ms * .6) break; } }
    catch (e) { if (e !== STOP) throw e; while (g.stack.length > depthStack) g.stack[g.stack.length - 1][0] ? g.undo() : g.unNull(); }
    return pick;
  }
  const evaluateAfter = g => { const s = quiet(g, -MATE * 2, MATE * 2, 60); return -s; };
  return { Game, best, from, to, promo, kind, sqName, sqOf, GER, ENG, START };
})();

if (typeof document === "undefined" && typeof self !== "undefined" && typeof importScripts === "function") {
  onmessage = ({ data }) => {
    const g = new Chess.Game(); for (const u of data.moves) g.make(g.byUci(u));
    postMessage({ id: data.id, move: g.uci(Chess.best(g, data.level, data.limit)) });
  };
}
if (typeof module !== "undefined") module.exports = Chess;
