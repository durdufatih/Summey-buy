// Kaos Arena — oyun motoru, yapay zekâ, çizim ve menüler
'use strict';
(() => {
  const TILE = 50, MW = 36, MH = 28, WW = TILE * MW, WH = TILE * MH;
  const FLOOR = 0, WALL = 1, BUSH = 2, BOX = 3;
  const TAU = Math.PI * 2;
  const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(n) {
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return (n ^ (n >>> 16)) >>> 0;
  }

  // ------------------------------------------------------------------ KAYIT
  const SAVE_KEY = 'kaosArena.save.v1';
  function defaultSave() {
    return {
      coins: 50, unlocked: ['volt', 'granit', 'zipzip'], selected: 'volt', trophies: {},
      daily: { day: -1, wins: 0, played: 0, firstWin: false, chest: false },
      streak: 0, lastDailyWinDay: -9, sound: true,
    };
  }
  let save = defaultSave();
  try {
    const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (raw) save = Object.assign(defaultSave(), raw);
  } catch (e) { /* kayıt yok */ }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* yoksay */ } }
  const totalTrophies = () => Object.values(save.trophies).reduce((a, b) => a + b, 0);

  // ------------------------------------------------------------ GÜNÜN MİNİ'Sİ
  const EPOCH = new Date(2024, 0, 1);
  function dayIndex(date = new Date()) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    return Math.round((d - EPOCH) / 864e5);
  }
  function dateOfDay(day) { const d = new Date(EPOCH); d.setDate(d.getDate() + day); return d; }
  function modePerm(block) {
    const r = mulberry32(hash(block * 7919 + 13));
    const p = MODES.map((_, i) => i);
    for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    return p;
  }
  function dailyModeIndex(day) {
    const n = MODES.length, b = Math.floor(day / n), i = ((day % n) + n) % n;
    const p = modePerm(b), prev = modePerm(b - 1);
    if (p[0] === prev[n - 1]) [p[0], p[1]] = [p[1], p[0]];
    return p[i];
  }
  function rawPicks(day) {
    const r = mulberry32(hash(day * 104729 + 7));
    return [Math.floor(r() * MODIFIERS.length), Math.floor(r() * CHARACTERS.length)];
  }
  function dailyInfo(day) {
    const mode = MODES[dailyModeIndex(day)];
    let [mi, ci] = rawPicks(day);
    const [pmi, pci] = rawPicks(day - 1);
    if (mi === pmi) mi = (mi + 1) % MODIFIERS.length;
    if (ci === pci) ci = (ci + 1) % CHARACTERS.length;
    const mod = MODIFIERS[mi];
    return { day, mode, mod, featured: CHARACTERS[ci], seed: hash(day * 31337 + 1), title: `${mod.adj} ${mode.name}` };
  }
  function ensureDailyState() {
    const d = dayIndex();
    if (save.daily.day !== d) { save.daily = { day: d, wins: 0, played: 0, firstWin: false, chest: false }; persist(); }
  }
  const isPlayable = (c) => save.unlocked.includes(c.id) || dailyInfo(dayIndex()).featured.id === c.id;

  // ------------------------------------------------------------------- SES
  let audioCtx = null;
  function beep(freq, dur, type = 'square', vol = 0.04, slide = 0) {
    if (!save.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const t = audioCtx.currentTime, o = audioCtx.createOscillator(), gn = audioCtx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(gn); gn.connect(audioCtx.destination); o.start(t); o.stop(t + dur);
    } catch (e) { /* ses yok */ }
  }
  let lastSfx = 0;
  function sfx(kind) {
    const now = performance.now();
    if (kind === 'shot' && now - lastSfx < 60) return;
    lastSfx = now;
    switch (kind) {
      case 'shot': beep(520, 0.06, 'square', 0.025, -200); break;
      case 'hit': beep(180, 0.08, 'sawtooth', 0.03, -80); break;
      case 'boom': beep(120, 0.3, 'sawtooth', 0.05, -90); break;
      case 'super': beep(300, 0.35, 'triangle', 0.06, 600); break;
      case 'pick': beep(880, 0.08, 'sine', 0.05, 300); break;
      case 'die': beep(240, 0.4, 'triangle', 0.05, -200); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.2, 'triangle', 0.06), i * 120)); break;
      case 'lose': [400, 330, 260].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'triangle', 0.05), i * 150)); break;
    }
  }
  const vibrate = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* yok */ } };

  // ------------------------------------------------------------------ HARİTA
  function genMap(seed, modeId) {
    const rng = mulberry32(seed);
    const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const t = new Uint8Array(MW * MH);
    const idx = (x, y) => y * MW + x;
    for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
      if (x === 0 || y === 0 || x === MW - 1 || y === MH - 1) t[idx(x, y)] = WALL;
    }
    const cx = MW / 2, cy = MH / 2;
    const prot = (x, y) => {
      if (Math.abs(x + 0.5 - cx) < 3 && Math.abs(y + 0.5 - cy) < 3) return true;
      if (Math.abs(x + 0.5 - cx) < 5 && (y >= MH - 6 || y <= 5)) return true;
      return false;
    };
    const set = (x, y, v) => {
      if (x < 1 || y < 1 || x > MW - 2 || y > MH - 2 || prot(x, y)) return;
      t[idx(x, y)] = v; t[idx(MW - 1 - x, MH - 1 - y)] = v;
    };
    const segs = { boss: 7, showdown: 15, waves: 9 }[modeId] || 13;
    for (let i = 0; i < segs; i++) {
      let x = ri(2, MW - 3), y = ri(2, MH / 2 - 1);
      const len = ri(2, 5), horiz = rng() < 0.5;
      for (let k = 0; k < len; k++) { set(x, y, WALL); if (horiz) x++; else y++; }
      if (rng() < 0.35) { const l2 = ri(1, 3); for (let k = 0; k < l2; k++) { if (horiz) y++; else x++; set(x, y, WALL); } }
    }
    const bushes = modeId === 'boss' ? 6 : 11;
    for (let i = 0; i < bushes; i++) {
      const x = ri(2, MW - 4), y = ri(2, MH / 2), w = ri(2, 3), h = ri(2, 3);
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (t[idx(xx, yy)] === FLOOR) set(xx, yy, BUSH);
    }
    if (modeId === 'showdown') {
      for (let i = 0; i < 16; i++) { const x = ri(2, MW - 3), y = ri(2, MH - 3); if (t[idx(x, y)] !== WALL) set(x, y, BOX); }
    }
    // Ulaşılamayan bölgeleri doldur
    const start = idx(Math.floor(cx), MH - 3), seen = new Uint8Array(MW * MH), q = [start];
    seen[start] = 1;
    while (q.length) {
      const c = q.pop(), x = c % MW, y = (c / MW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = idx(x + dx, y + dy);
        if (!seen[n] && t[n] !== WALL) { seen[n] = 1; q.push(n); }
      }
    }
    for (let i = 0; i < t.length; i++) if (!seen[i]) t[i] = WALL;
    return t;
  }

  // -------------------------------------------------------------- DURUM
  let g = null; // aktif oyun

  const tileAt = (tx, ty) => (tx < 0 || ty < 0 || tx >= MW || ty >= MH ? WALL : g.tiles[ty * MW + tx]);
  const solidT = (tx, ty) => { const v = tileAt(tx, ty); return v === WALL || v === BOX; };
  const solidAt = (x, y) => solidT(Math.floor(x / TILE), Math.floor(y / TILE));
  const openT = (tx, ty) => { const v = tileAt(tx, ty); return v === FLOOR || v === BUSH; };

  function nearestOpen(x, y) {
    const tx = clamp(Math.floor(x / TILE), 1, MW - 2), ty = clamp(Math.floor(y / TILE), 1, MH - 2);
    for (let r = 0; r < 14; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (openT(tx + dx, ty + dy)) return { x: (tx + dx + 0.5) * TILE, y: (ty + dy + 0.5) * TILE };
      }
    }
    return { x: WW / 2, y: WH / 2 };
  }
  function randomOpen(rng = Math.random) {
    for (let i = 0; i < 200; i++) {
      const tx = 1 + Math.floor(rng() * (MW - 2)), ty = 1 + Math.floor(rng() * (MH - 2));
      if (openT(tx, ty)) return { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE };
    }
    return { x: WW / 2, y: WH / 2 };
  }
  function los(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 12);
    for (let i = 1; i < n; i++) { const k = i / n; if (solidAt(ax + (bx - ax) * k, ay + (by - ay) * k)) return false; }
    return true;
  }
  function losWide(a, bx, by, r) {
    const an = Math.atan2(by - a.y, bx - a.x), px = -Math.sin(an) * r, py = Math.cos(an) * r;
    return los(a.x, a.y, bx, by) && los(a.x + px, a.y + py, bx + px, by + py) && los(a.x - px, a.y - py, bx - px, by - py);
  }

  // BFS yol bulma (8 yön)
  const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function findPath(sx, sy, gx, gy) {
    const stx = clamp(Math.floor(sx / TILE), 0, MW - 1), sty = clamp(Math.floor(sy / TILE), 0, MH - 1);
    let gtx = Math.floor(gx / TILE), gty = Math.floor(gy / TILE);
    if (!openT(gtx, gty)) { const n = nearestOpen(gx, gy); gtx = Math.floor(n.x / TILE); gty = Math.floor(n.y / TILE); gx = n.x; gy = n.y; }
    const start = sty * MW + stx, goal = gty * MW + gtx;
    if (start === goal) return [{ x: gx, y: gy }];
    const prev = new Int32Array(MW * MH).fill(-1), q = new Int32Array(MW * MH);
    let h = 0, tl = 0; q[tl++] = start; prev[start] = start;
    while (h < tl) {
      const c = q[h++];
      if (c === goal) break;
      const x = c % MW, y = (c / MW) | 0;
      for (const [dx, dy] of DIRS8) {
        const nx = x + dx, ny = y + dy;
        if (!openT(nx, ny)) continue;
        if (dx && dy && (!openT(x + dx, y) || !openT(x, y + dy))) continue;
        const n = ny * MW + nx;
        if (prev[n] !== -1) continue;
        prev[n] = c; q[tl++] = n;
      }
    }
    if (prev[goal] === -1) return null;
    const path = [];
    let c = goal;
    while (c !== start) { path.push({ x: (c % MW + 0.5) * TILE, y: (((c / MW) | 0) + 0.5) * TILE }); c = prev[c]; }
    path.reverse();
    path[path.length - 1] = { x: gx, y: gy };
    return path;
  }

  // --------------------------------------------------------- SAVAŞÇILAR
  const modId = () => (g.mod ? g.mod.id : '');
  function addFighter(ch, team, x, y, o = {}) {
    const hpMul = modId() === 'glass' ? 0.6 : 1;
    const f = {
      id: g.nextId++, ch, team, x, y, vx: 0, vy: 0, r: ch.radius || 24,
      maxHp: Math.round(ch.hp * hpMul * (o.hpMul || 1)), hp: 0, ammo: 3, reloadT: 0, cd: 0, superC: 0,
      face: team === 0 ? -Math.PI / 2 : Math.PI / 2, mvx: 0, mvy: 0, alive: true, respawnT: 0, stun: 0, slowT: 0,
      rage: 0, invuln: 0, revealT: 0, lastHurt: -99, lastAct: -99, inBush: false, gems: 0, coins: 0, power: 0,
      isPlayer: !!o.isPlayer, name: o.name || '', spawn: { x, y }, isTurret: !!o.isTurret, isBoss: !!o.isBoss,
      isMob: !!o.isMob, owner: o.owner || null, life: o.life || 0, noAmmo: !!(o.isTurret || o.isBoss || o.isMob),
      canPick: !(o.isTurret || o.isBoss || o.isMob), jump: null, dash: null, frozen: 0, kills: 0, hitFlash: 0, remove: false,
      ai: { think: Math.random() * 0.3, enemy: null, goal: null, goalPri: false, path: null, pathT: 0, strafe: Math.random() < 0.5 ? 1 : -1,
        fireDelay: 0.6, superDelay: 1.5, skill: o.skill || rand(0.45, 0.8), stuckT: 0, lx: x, ly: y, jitter: 0, jx: 0, jy: 0,
        atkT: 2.5, atkI: 0, boxT: null, roam: null },
    };
    f.hp = f.maxHp;
    g.fighters.push(f);
    return f;
  }
  const speedOf = (f) => f.ch.speed * (modId() === 'speed' ? 1.35 : 1) * (f.slowT > 0 ? 0.6 : 1) * (f.rage > 0 ? 1.35 : 1);
  const dmgMul = (f) => (1 + 0.12 * f.power) * (f.rage > 0 ? 1.3 : 1);
  const reloadMul = (f) => (modId() === 'ammo' ? 3 : 1) * (f.rage > 0 ? 2 : 1);
  const superMul = () => (modId() === 'supers' ? 2.5 : 1);
  const projScale = () => (modId() === 'bigshot' ? 2 : 1);
  const isEnemy = (a, b) => a.team !== b.team;
  const targetable = (o) => o.alive && !o.jump && !o.remove;

  function canSee(viewer, o) {
    if (o.isBoss || o.isMob) return true;
    const d = dist(viewer, o);
    if (modId() === 'night' && d > 430) return false;
    if (o.inBush && o.revealT <= 0 && d > 140) return false;
    return true;
  }
  function visibleToPlayer(o) {
    if (!isEnemy(o, g.player)) return true;
    if (canSee(g.player, o)) return true;
    for (const a of g.fighters) if (a.alive && !isEnemy(a, g.player) && dist(a, o) < 140) return true;
    return false;
  }

  function moveCircle(e, dx, dy) {
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (e.r * 0.5)));
    for (let i = 0; i < steps; i++) {
      e.x += dx / steps; collideTiles(e);
      e.y += dy / steps; collideTiles(e);
    }
    e.x = clamp(e.x, e.r, WW - e.r); e.y = clamp(e.y, e.r, WH - e.r);
  }
  function collideTiles(e) {
    const r = e.r;
    const x0 = Math.floor((e.x - r) / TILE), x1 = Math.floor((e.x + r) / TILE);
    const y0 = Math.floor((e.y - r) / TILE), y1 = Math.floor((e.y + r) / TILE);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!solidT(tx, ty)) continue;
      const cx = clamp(e.x, tx * TILE, tx * TILE + TILE), cy = clamp(e.y, ty * TILE, ty * TILE + TILE);
      const dx = e.x - cx, dy = e.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 < 1e-6) {
        const n = nearestOpen(e.x, e.y); e.x = n.x; e.y = n.y; return;
      }
      const d = Math.sqrt(d2), p = r - d;
      e.x += (dx / d) * p; e.y += (dy / d) * p;
    }
  }

  // ------------------------------------------------------------ EFEKTLER
  function addText(x, y, txt, color, size = 18) { g.texts.push({ x, y, txt, color, size, t: 0, T: 0.9 }); }
  function particles(x, y, color, n = 10, spd = 160, size = 5, T = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, s = spd * (0.3 + Math.random());
      g.fx.push({ k: 'p', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, T: T * (0.6 + Math.random() * 0.6), color, size });
    }
  }
  function ring(x, y, r0, r1, color, T = 0.4, w = 6) { g.fx.push({ k: 'ring', x, y, r0, r1, color, t: 0, T, w }); }
  function bolt(x1, y1, x2, y2, color = '#fff36b') { g.fx.push({ k: 'bolt', x1, y1, x2, y2, color, t: 0, T: 0.25 }); }
  function shake(a) { g.shake = Math.max(g.shake, a); }

  // ------------------------------------------------------- HASAR & ÖLÜM
  function damage(t, amt, src) {
    if (!t.alive || t.invuln > 0 || t.jump || t.remove) return;
    amt = Math.round(amt);
    if (amt <= 0) return;
    t.hp -= amt; t.lastHurt = g.time; t.revealT = Math.max(t.revealT, 0.8); t.hitFlash = 0.12;
    if (src) {
      src.lastAct = g.time;
      const charger = src.isTurret ? null : src;
      if (charger && charger.ch.superCost < 1e8 && !t.isTurret) charger.superC = Math.min(1, charger.superC + (amt / charger.ch.superCost) * superMul());
    }
    const big = t.isPlayer || (src && (src.isPlayer || (src.owner && src.owner.isPlayer)));
    if (big || visibleToPlayer(t)) addText(t.x + rand(-10, 10), t.y - t.r - 12, amt, t.isPlayer ? '#ff6b6b' : '#ffffff', big ? 20 : 15);
    if (t.isPlayer) { shake(5); vibrate(25); }
    if (src && src.isPlayer) sfx('hit');
    if (t.hp <= 0) kill(t, src);
  }
  function heal(t, amt) {
    if (!t.alive || t.hp >= t.maxHp) return;
    const h = Math.min(amt, t.maxHp - t.hp);
    t.hp += h;
    if (h > 50 && Math.random() < 0.35) addText(t.x, t.y - t.r - 12, '+' + Math.round(h), '#5dff8a', 15);
  }
  function kill(t, src) {
    t.alive = false; t.hp = 0; t.stun = 0; t.slowT = 0; t.rage = 0; t.dash = null;
    particles(t.x, t.y, t.ch.color, 22, 240, 7, 0.7);
    ring(t.x, t.y, 10, 70, '#ffffff', 0.35, 4);
    if (visibleToPlayer(t)) sfx('die');
    const killer = src && src.owner ? src.owner : src;
    if (killer) killer.kills++;
    if (modId() === 'boom' && !t.isTurret) g.booms.push({ x: t.x, y: t.y, t: 0.45, team: t.team, owner: t });
    // eşya düşürme
    if (t.gems > 0) { for (let i = 0; i < t.gems; i++) dropPickup('gem', t.x, t.y); t.gems = 0; }
    if (t.coins > 0) { const d = Math.floor(t.coins / 2); for (let i = 0; i < d; i++) dropPickup('coin', t.x, t.y); t.coins -= d; }
    if (g.mode.id === 'showdown' && !t.isTurret) { const n = Math.max(1, t.power); for (let i = 0; i < n; i++) dropPickup('cube', t.x, t.y); }
    if (t.isTurret || t.isBoss || t.isMob) { t.remove = true; }
    else {
      const rs = { gem: 5, coins: 5, boss: 6, waves: 7 }[g.mode.id];
      if (rs) t.respawnT = rs;
    }
    if (t.isPlayer) { vibrate(120); shake(10); }
    if (killer && (killer.isPlayer || t.isPlayer) && !t.isMob) {
      feed(killer.isPlayer ? `${t.ch.emoji} ${t.name || t.ch.name} yenildi!` : `${killer.ch.emoji} ${killer.name || killer.ch.name} seni yendi!`);
    }
    if (t.isBoss) { shake(20); particles(t.x, t.y, '#c27cff', 60, 400, 10, 1.2); }
  }
  function respawn(f) {
    const p = nearestOpen(f.spawn.x + rand(-30, 30), f.spawn.y + rand(-30, 30));
    Object.assign(f, { x: p.x, y: p.y, alive: true, hp: f.maxHp, ammo: 3, reloadT: 0, invuln: 2.2, superC: f.superC, stun: 0, slowT: 0, gems: 0 });
    f.ai.path = null;
    ring(f.x, f.y, 5, 60, '#7fd4ff', 0.5);
  }
  function feed(msg) { g.feed.push({ msg, t: 3 }); if (g.feed.length > 3) g.feed.shift(); }

  function dropPickup(type, x, y, vel = 220) {
    const a = Math.random() * TAU, s = rand(0.3, 1) * vel;
    g.pickups.push({ type, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, z: 0, vz: 0, r: 12 });
  }

  function damageBox(tx, ty, amt) {
    if (tileAt(tx, ty) !== BOX) return;
    const k = ty * MW + tx, hp = (g.boxHp.get(k) ?? 3200) - amt;
    const cx = (tx + 0.5) * TILE, cy = (ty + 0.5) * TILE;
    if (hp <= 0) {
      g.tiles[k] = FLOOR; g.boxHp.delete(k);
      particles(cx, cy, '#b07a3c', 18, 220, 8, 0.6);
      if (g.mode.id === 'showdown') { dropPickup('cube', cx, cy, 60); if (Math.random() < 0.3) dropPickup('heal', cx, cy, 60); }
      sfx('boom');
    } else { g.boxHp.set(k, hp); particles(cx, cy, '#d39b57', 4, 120, 4, 0.3); }
  }

  function explode(x, y, r, dmg, team, owner, o = {}) {
    for (const f of g.fighters) {
      if (!targetable(f) || (team !== null && f.team === team) || f === owner) continue;
      if (Math.hypot(f.x - x, f.y - y) < r + f.r) {
        damage(f, dmg, owner);
        if (o.stun) { f.stun = Math.max(f.stun, o.stun); if (o.freeze) f.frozen = o.stun; }
        if (o.knock && !f.isBoss) { const a = Math.atan2(f.y - y, f.x - x); moveCircle(f, Math.cos(a) * o.knock, Math.sin(a) * o.knock); }
      }
    }
    if (o.boxes !== false) {
      const x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE), y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (tileAt(tx, ty) === BOX && Math.hypot((tx + 0.5) * TILE - x, (ty + 0.5) * TILE - y) < r + 25) damageBox(tx, ty, dmg);
      }
    }
    ring(x, y, r * 0.3, r, o.color || '#ffcf5a', 0.35, 8);
    particles(x, y, o.color || '#ffcf5a', 14, 220, 6, 0.45);
  }

  // ------------------------------------------------------------- SALDIRI
  function shoot(f, ang, a, extra = {}) {
    const ox = f.x + Math.cos(ang) * f.r * 0.7, oy = f.y + Math.sin(ang) * f.r * 0.7;
    g.projs.push(Object.assign({
      type: a.type, x: ox, y: oy, vx: Math.cos(ang) * a.speed, vy: Math.sin(ang) * a.speed, ang,
      range: a.range, d: 0, dmg: a.dmg * dmgMul(f), r: a.r * projScale(), team: f.team, owner: f,
      pierce: !!a.pierce, hit: new Set(), color: a.color, slow: !!a.slow, chain: !!a.chain,
    }, extra));
  }
  function tryAttack(f, ang, tx, ty) {
    if (!f.alive || f.cd > 0 || f.stun > 0 || f.jump || f.dash) return false;
    if (!f.noAmmo && f.ammo < 1) return false;
    const a = f.ch.attack;
    if (!f.noAmmo) f.ammo--;
    f.cd = a.cd * (f.rage > 0 ? 0.6 : 1);
    f.lastAct = g.time; f.face = ang; f.revealT = 1.0;
    if (a.type === 'bullet' || a.type === 'flame') {
      const n = a.count || 1;
      for (let i = 0; i < n; i++) {
        const off = n === 1 ? 0 : -a.spread / 2 + (a.spread * i) / (n - 1);
        const jitter = a.type === 'flame' ? rand(-0.05, 0.05) : 0;
        shoot(f, ang + off + jitter, a, a.type === 'flame' ? { speed: a.speed * rand(0.85, 1.1) } : {});
      }
    } else if (a.type === 'slash') {
      shoot(f, ang, a, { life: 0 });
    } else if (a.type === 'lob') {
      let d = tx === undefined ? a.range * 0.8 : Math.hypot(tx - f.x, ty - f.y);
      d = clamp(d, 70, a.range);
      const ex = clamp(f.x + Math.cos(ang) * d, 10, WW - 10), ey = clamp(f.y + Math.sin(ang) * d, 10, WH - 10);
      g.projs.push({ type: 'lob', sx: f.x, sy: f.y, tx: ex, ty: ey, x: f.x, y: f.y, t: 0, T: 0.5 + d / 2000, r: a.r * (projScale() > 1 ? 1.5 : 1),
        dmg: a.dmg * dmgMul(f), team: f.team, owner: f, color: a.color, z: 0 });
    }
    if (f.isPlayer || visibleToPlayer(f)) sfx('shot');
    return true;
  }

  function autoAim(f, range) {
    let best = null, bd = Infinity;
    for (const o of g.fighters) {
      if (!targetable(o) || !isEnemy(f, o) || !canSee(f, o)) continue;
      const d = dist(f, o);
      if (d < range * 1.15 + o.r && d < bd) { bd = d; best = o; }
    }
    if (best) {
      const sp = f.ch.attack.speed || 1000, t = bd / sp;
      const px = best.x + best.vx * t * 0.7, py = best.y + best.vy * t * 0.7;
      return { ang: Math.atan2(py - f.y, px - f.x), x: px, y: py, target: best };
    }
    if (g.mode.id === 'showdown') {
      const b = nearestBox(f, range);
      if (b) return { ang: Math.atan2(b.y - f.y, b.x - f.x), x: b.x, y: b.y };
    }
    const ang = (f.mvx || f.mvy) ? Math.atan2(f.mvy, f.mvx) : f.face;
    return { ang, x: f.x + Math.cos(ang) * range * 0.8, y: f.y + Math.sin(ang) * range * 0.8 };
  }
  function nearestBox(f, maxD) {
    let best = null, bd = maxD;
    const r = Math.ceil(maxD / TILE), ftx = Math.floor(f.x / TILE), fty = Math.floor(f.y / TILE);
    for (let ty = fty - r; ty <= fty + r; ty++) for (let tx = ftx - r; tx <= ftx + r; tx++) {
      if (tileAt(tx, ty) !== BOX) continue;
      const p = { x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE }, d = dist(f, p);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  // -------------------------------------------------------------- SÜPER
  function clampPoint(f, x, y, maxD) {
    const d = Math.hypot(x - f.x, y - f.y);
    if (d > maxD) { x = f.x + ((x - f.x) / d) * maxD; y = f.y + ((y - f.y) / d) * maxD; }
    return { x, y };
  }
  function trySuper(f, ang, tx, ty) {
    if (!f.alive || f.superC < 1 || f.stun > 0 || f.jump || f.dash) return false;
    f.superC = 0; f.lastAct = g.time; f.revealT = 1.5; f.face = ang;
    const ch = f.ch, dm = dmgMul(f);
    if (tx === undefined) { tx = f.x + Math.cos(ang) * ch.superRange * 0.8; ty = f.y + Math.sin(ang) * ch.superRange * 0.8; }
    switch (ch.id) {
      case 'volt': {
        const ts = g.fighters.filter((o) => targetable(o) && isEnemy(f, o) && canSee(f, o) && dist(f, o) < ch.superRange + o.r)
          .sort((a, b) => dist(f, a) - dist(f, b)).slice(0, 3);
        if (!ts.length) { const p = clampPoint(f, tx, ty, ch.superRange); explode(p.x, p.y, 90, 1400 * dm, f.team, f, { color: '#fff36b' }); bolt(p.x, p.y - 400, p.x, p.y); }
        for (const o of ts) { bolt(o.x, o.y - 420, o.x, o.y); damage(o, 1400 * dm, f); o.stun = Math.max(o.stun, 0.7); ring(o.x, o.y, 5, 60, '#fff36b', 0.3); }
        shake(6); break;
      }
      case 'granit':
        explode(f.x, f.y, ch.superRange, 1500 * dm, f.team, f, { stun: 1.0, knock: 110, color: '#c9c3b5' });
        shake(12); break;
      case 'lumi': {
        const p = clampPoint(f, tx, ty, ch.superRange);
        g.zones.push({ x: p.x, y: p.y, r: 150, t: 5, T: 5, team: f.team, owner: f, heal: 750, dmg: 260 });
        ring(p.x, p.y, 20, 150, '#c8fff8', 0.5); break;
      }
      case 'zipzip': {
        let p = clampPoint(f, tx, ty, ch.superRange); p = nearestOpen(p.x, p.y);
        f.jump = { sx: f.x, sy: f.y, tx: p.x, ty: p.y, t: 0, T: 0.7 }; break;
      }
      case 'kor':
        f.dash = { vx: Math.cos(ang) * 1500, vy: Math.sin(ang) * 1500, t: 0.25, hit: new Set() };
        f.invuln = 0.3; break;
      case 'pengo':
        explode(f.x, f.y, ch.superRange, 800 * dm, f.team, f, { stun: 1.6, freeze: true, color: '#bfe8ff', boxes: false });
        shake(6); break;
      case 'sporik': {
        let p = clampPoint(f, tx, ty, ch.superRange); p = nearestOpen(p.x, p.y);
        const tu = addFighter(TURRET_CHAR, f.team, p.x, p.y, { isTurret: true, owner: f, life: 14, name: 'Kule' });
        tu.maxHp = tu.hp = Math.round(3000 * (modId() === 'glass' ? 0.6 : 1));
        ring(p.x, p.y, 5, 50, '#f7a8e0', 0.4); break;
      }
      case 'rexo':
        f.rage = 6; heal(f, 1200); ring(f.x, f.y, 10, 90, '#ff4d2e', 0.5); break;
    }
    if (f.isPlayer || visibleToPlayer(f)) sfx('super');
    return true;
  }

  // -------------------------------------------------------- GÜNCELLEME
  function updateFighter(f, dt) {
    if (!f.alive) {
      if (f.respawnT > 0) { f.respawnT -= dt; if (f.respawnT <= 0) respawn(f); }
      return;
    }
    const ox = f.x, oy = f.y;
    f.cd -= dt; f.stun -= dt; f.slowT -= dt; f.rage -= dt; f.invuln -= dt; f.revealT -= dt; f.frozen -= dt; f.hitFlash -= dt;
    if (!f.noAmmo && f.ammo < 3) {
      f.reloadT += dt * reloadMul(f);
      if (f.reloadT >= f.ch.reload) { f.reloadT = 0; f.ammo++; }
    }
    if (!f.isBoss && !f.isMob && !f.isTurret && g.time - f.lastHurt > 3 && g.time - f.lastAct > 2.5 && f.hp < f.maxHp) heal(f, f.maxHp * 0.13 * dt);
    if (f.isTurret) { f.life -= dt; if (f.life <= 0) { f.alive = false; f.remove = true; particles(f.x, f.y, '#f7a8e0', 12); } }

    if (f.jump) {
      const j = f.jump; j.t += dt;
      const k = Math.min(1, j.t / j.T);
      f.x = lerp(j.sx, j.tx, k); f.y = lerp(j.sy, j.ty, k);
      if (k >= 1) { f.jump = null; collideTiles(f); explode(f.x, f.y, 130, 1700 * dmgMul(f), f.team, f, { color: '#5fcf52' }); shake(10); }
    } else if (f.dash) {
      const d = f.dash; d.t -= dt;
      const bx = f.x, by = f.y;
      moveCircle(f, d.vx * dt, d.vy * dt);
      particles(f.x, f.y, '#ff8c1a', 2, 60, 6, 0.4);
      for (const o of g.fighters) {
        if (targetable(o) && isEnemy(f, o) && !d.hit.has(o) && dist(f, o) < f.r + o.r + 14) { d.hit.add(o); damage(o, 1600 * dmgMul(f), f); }
      }
      if (d.t <= 0 || Math.hypot(f.x - bx, f.y - by) < 3) f.dash = null;
    } else if (f.stun <= 0 && !f.isTurret) {
      const sp = speedOf(f);
      let mx = f.mvx, my = f.mvy;
      const l = Math.hypot(mx, my);
      if (l > 1) { mx /= l; my /= l; }
      if (l > 0.05) moveCircle(f, mx * sp * dt, my * sp * dt);
    }
    f.vx = (f.x - ox) / Math.max(dt, 1e-3); f.vy = (f.y - oy) / Math.max(dt, 1e-3);
    if (!f.isPlayer && (Math.abs(f.vx) + Math.abs(f.vy) > 20)) f.face = f.aimFace ?? Math.atan2(f.vy, f.vx);
    const tx = Math.floor(f.x / TILE), ty = Math.floor(f.y / TILE);
    f.inBush = tileAt(tx, ty) === BUSH;

    // zehir
    if (g.poison && Math.hypot(f.x - WW / 2, f.y - WH / 2) > g.poison.r) {
      f.poisonT = (f.poisonT || 0) + dt;
      if (f.poisonT > 0.5) { f.poisonT = 0; damage(f, (f.isTurret ? 1500 : 650) * (1 + g.time / 200), null); }
    }
  }

  function separate() {
    const fs = g.fighters;
    for (let i = 0; i < fs.length; i++) {
      const a = fs[i];
      if (!a.alive || a.jump) continue;
      for (let j = i + 1; j < fs.length; j++) {
        const b = fs[j];
        if (!b.alive || b.jump) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
        if (d < m && d > 0.01) {
          const p = (m - d) / 2, nx = dx / d, ny = dy / d;
          const wa = a.isTurret ? 0 : b.isTurret ? 2 : a.isBoss ? 0.2 : b.isBoss ? 1.8 : 1;
          if (!a.isTurret) { a.x -= nx * p * wa; a.y -= ny * p * wa; collideTiles(a); }
          if (!b.isTurret) { b.x += nx * p * (2 - wa); b.y += ny * p * (2 - wa); collideTiles(b); }
          // yaratık yakın dövüş
        }
      }
    }
  }

  function updateProjectiles(dt) {
    const keep = [];
    for (const p of g.projs) {
      if (p.type === 'lob') {
        p.t += dt;
        const k = Math.min(1, p.t / p.T);
        p.x = lerp(p.sx, p.tx, k); p.y = lerp(p.sy, p.ty, k); p.z = Math.sin(Math.PI * k) * 110;
        if (k >= 1) { explode(p.x, p.y, p.r, p.dmg, p.team, p.owner, { color: '#7bd66b' }); if (visibleToPlayer(p.owner)) sfx('boom'); continue; }
        keep.push(p); continue;
      }
      const sp = Math.hypot(p.vx, p.vy), stepLen = 10, steps = Math.max(1, Math.ceil((sp * dt) / stepLen));
      let dead = false;
      for (let s = 0; s < steps && !dead; s++) {
        p.x += (p.vx * dt) / steps; p.y += (p.vy * dt) / steps; p.d += (sp * dt) / steps;
        const tx = Math.floor(p.x / TILE), ty = Math.floor(p.y / TILE);
        if (p.type !== 'slash' && solidT(tx, ty)) {
          if (tileAt(tx, ty) === BOX) damageBox(tx, ty, p.dmg);
          particles(p.x, p.y, p.color, 3, 80, 3, 0.25);
          dead = true; break;
        }
        for (const f of g.fighters) {
          if (!targetable(f) || f.team === p.team || p.hit.has(f)) continue;
          if (Math.hypot(f.x - p.x, f.y - p.y) < f.r + p.r) {
            p.hit.add(f);
            onHit(p, f);
            if (!p.pierce && p.type !== 'slash') { dead = true; break; }
          }
        }
        if (p.type === 'slash') {
          const tx2 = Math.floor(p.x / TILE), ty2 = Math.floor(p.y / TILE);
          if (tileAt(tx2, ty2) === BOX && !p.boxHit) { p.boxHit = true; damageBox(tx2, ty2, p.dmg); }
        }
        if (p.d >= p.range) dead = true;
      }
      if (!dead) keep.push(p);
    }
    g.projs = keep;
  }
  function onHit(p, f) {
    damage(f, p.dmg, p.owner);
    if (p.slow) f.slowT = 1.6;
    particles(p.x, p.y, p.color, 4, 100, 4, 0.3);
    if (p.chain) {
      let best = null, bd = 240;
      for (const o of g.fighters) {
        if (o === f || !targetable(o) || o.team === p.team) continue;
        const d = dist(o, f); if (d < bd) { bd = d; best = o; }
      }
      if (best) { bolt(f.x, f.y, best.x, best.y); damage(best, p.dmg * 0.5, p.owner); }
    }
  }

  function updatePickups(dt) {
    const keep = [];
    for (const k of g.pickups) {
      k.t += dt;
      if (k.vx || k.vy) {
        const nx = k.x + k.vx * dt, ny = k.y + k.vy * dt;
        if (!solidAt(nx, k.y)) k.x = nx; else k.vx *= -0.5;
        if (!solidAt(k.x, ny)) k.y = ny; else k.vy *= -0.5;
        k.vx *= Math.pow(0.04, dt); k.vy *= Math.pow(0.04, dt);
        if (Math.abs(k.vx) + Math.abs(k.vy) < 5) { k.vx = k.vy = 0; }
      }
      if (k.z > 0 || k.vz) { k.vz -= 900 * dt; k.z = Math.max(0, k.z + k.vz * dt); if (k.z === 0) k.vz = 0; }
      if (g.poison && k.type !== 'heal' && Math.hypot(k.x - WW / 2, k.y - WH / 2) > g.poison.r) {
        const a = Math.atan2(WH / 2 - k.y, WW / 2 - k.x); k.x += Math.cos(a) * 120 * dt; k.y += Math.sin(a) * 120 * dt;
      }
      let taken = false;
      if (k.t > 0.4 && k.z < 10) {
        for (const f of g.fighters) {
          if (!f.alive || !f.canPick || f.jump) continue;
          if (Math.hypot(f.x - k.x, f.y - k.y) < f.r + k.r + 6) {
            if (k.type === 'heal' && f.hp >= f.maxHp) continue;
            collect(f, k); taken = true; break;
          }
        }
      }
      if (!taken && (k.life === undefined || k.t < k.life)) keep.push(k);
    }
    g.pickups = keep;
  }
  function collect(f, k) {
    if (k.type === 'gem') f.gems++;
    else if (k.type === 'coin') f.coins++;
    else if (k.type === 'cube') { f.power++; f.maxHp += 350; f.hp += 350; if (f.isPlayer) addText(f.x, f.y - 40, 'GÜÇ +1', '#5dff8a', 20); }
    else if (k.type === 'heal') heal(f, 1800);
    if (f.isPlayer) sfx('pick');
  }

  function updateZones(dt) {
    for (const z of g.zones) {
      z.t -= dt;
      for (const f of g.fighters) {
        if (!f.alive || f.jump) continue;
        if (Math.hypot(f.x - z.x, f.y - z.y) > z.r + f.r * 0.5) continue;
        if (f.team === z.team) heal(f, z.heal * dt); else damage(f, z.dmg * dt * (f.isBoss ? 1 : 1), z.owner);
      }
    }
    g.zones = g.zones.filter((z) => z.t > 0);
    for (const b of g.booms) {
      b.t -= dt;
      if (b.t <= 0) { explode(b.x, b.y, 115, 1200, b.team, b.owner, { color: '#ff7a3a' }); sfx('boom'); shake(6); }
    }
    g.booms = g.booms.filter((b) => b.t > 0);
  }

  function updateFx(dt) {
    for (const e of g.fx) {
      e.t += dt;
      if (e.k === 'p') { e.x += e.vx * dt; e.y += e.vy * dt; e.vx *= Math.pow(0.05, dt); e.vy *= Math.pow(0.05, dt); }
    }
    g.fx = g.fx.filter((e) => e.t < e.T);
    for (const t of g.texts) { t.t += dt; t.y -= 40 * dt; }
    g.texts = g.texts.filter((t) => t.t < t.T);
    for (const m of g.feed) m.t -= dt;
    g.feed = g.feed.filter((m) => m.t > 0);
    g.shake = Math.max(0, g.shake - dt * 30);
  }

  // ------------------------------------------------------------ YAPAY ZEKÂ
  function steerTo(f, pt, dt) {
    const ai = f.ai;
    if (ai.jitter > 0) { ai.jitter -= dt; f.mvx = ai.jx; f.mvy = ai.jy; return; }
    let tx = pt.x, ty = pt.y;
    if (Math.hypot(tx - f.x, ty - f.y) < 8) { f.mvx = f.mvy = 0; return; }
    if (!losWide(f, tx, ty, f.r - 4)) {
      ai.pathT -= dt;
      const key = Math.floor(tx / TILE) + Math.floor(ty / TILE) * MW;
      if (!ai.path || ai.pathT <= 0 || ai.pathKey !== key) { ai.path = findPath(f.x, f.y, tx, ty); ai.pathT = 0.6; ai.pathKey = key; }
      if (ai.path && ai.path.length) {
        while (ai.path.length > 1 && (Math.hypot(ai.path[0].x - f.x, ai.path[0].y - f.y) < 18 || losWide(f, ai.path[1].x, ai.path[1].y, f.r - 4))) ai.path.shift();
        tx = ai.path[0].x; ty = ai.path[0].y;
      }
    } else ai.path = null;
    const a = Math.atan2(ty - f.y, tx - f.x);
    f.mvx = Math.cos(a); f.mvy = Math.sin(a);
    // takılma tespiti
    ai.stuckT += dt;
    if (ai.stuckT > 0.7) {
      if (Math.hypot(f.x - ai.lx, f.y - ai.ly) < 12) { ai.jitter = 0.35; const ja = Math.random() * TAU; ai.jx = Math.cos(ja); ai.jy = Math.sin(ja); ai.path = null; }
      ai.stuckT = 0; ai.lx = f.x; ai.ly = f.y;
    }
  }

  function modeGoal(f) {
    const m = g.mode.id, ai = f.ai;
    ai.goalPri = false;
    if (g.poison && Math.hypot(f.x - WW / 2, f.y - WH / 2) > g.poison.r - 90) { ai.goalPri = true; return { x: WW / 2, y: WH / 2 }; }
    const nearestPick = (type, maxD) => {
      let best = null, bd = maxD;
      for (const k of g.pickups) { if (k.type !== type) continue; const d = dist(f, k); if (d < bd) { bd = d; best = k; } }
      return best;
    };
    if (m === 'gem') {
      const mine = g.score[f.team];
      if ((mine >= 10 && f.gems > 0 && g.gemLeader === f.team) || f.gems >= 5) { ai.goalPri = f.hp < f.maxHp * 0.6 || f.gems >= 5; return f.spawn; }
      return nearestPick('gem', 1200) || { x: WW / 2, y: WH / 2 + (f.team === 0 ? 60 : -60) };
    }
    if (m === 'coins') return nearestPick('coin', 900) || { x: WW / 2, y: WH / 2 };
    if (m === 'showdown') {
      const c = nearestPick('cube', 700) || nearestPick('heal', f.hp < f.maxHp * 0.6 ? 700 : 0);
      if (c) return c;
      const b = nearestBox(f, 650);
      if (b) { ai.boxT = b; return b; }
      if (!ai.roam || dist(f, ai.roam) < 60 || Math.random() < 0.02) ai.roam = nearestOpen(WW / 2 + rand(-400, 400), WH / 2 + rand(-300, 300));
      return ai.roam;
    }
    // knockout, boss, waves: düşmana doğru ilerle
    let best = null, bd = Infinity;
    for (const o of g.fighters) { if (!targetable(o) || !isEnemy(f, o) || o.isTurret) continue; const d = dist(f, o); if (d < bd) { bd = d; best = o; } }
    if (best) return { x: best.x, y: best.y };
    return { x: WW / 2, y: WH / 2 };
  }

  function botThink(f, dt) {
    if (!f.alive || f.jump || f.dash) return;
    const ai = f.ai;
    if (f.isTurret) return turretThink(f, dt);
    if (f.isBoss) return bossThink(f, dt);
    if (f.isMob) return mobThink(f, dt);
    ai.think -= dt; ai.fireDelay -= dt; ai.superDelay -= dt;
    if (ai.think <= 0) {
      ai.think = 0.2 + Math.random() * 0.15;
      let best = null, bs = Infinity;
      const sight = modId() === 'night' ? 430 : g.mode.id === 'showdown' && !g.poison ? 480 : 780;
      for (const o of g.fighters) {
        if (!targetable(o) || !isEnemy(f, o) || !canSee(f, o)) continue;
        const d = dist(f, o);
        if (d > sight) continue;
        const s = d + (o.hp / o.maxHp) * 120 + (o.isTurret ? 200 : 0) + (o.isPlayer ? -30 : 0);
        if (s < bs) { bs = s; best = o; }
      }
      ai.enemy = best;
      ai.goal = modeGoal(f);
      if (Math.random() < 0.15) ai.strafe *= -1;
    }
    const e = ai.enemy && targetable(ai.enemy) ? ai.enemy : null;
    const a = f.ch.attack, range = a.range;
    let tgt = ai.goal, wantFire = false, d = 0;
    if (e) {
      d = dist(f, e);
      const retreat = f.hp < f.maxHp * 0.3 && d < range * 1.3 && !['boss', 'waves'].includes(g.mode.id) && e.hp > f.hp;
      if (retreat) tgt = f.spawn;
      else if (ai.goalPri && ai.goal) tgt = ai.goal;
      else {
        const melee = a.type === 'slash' || a.type === 'flame';
        const want = melee ? 30 : range * 0.68;
        if (d > want) tgt = { x: e.x, y: e.y };
        else if (d < want * 0.5) { const an = angTo(e, f); tgt = { x: f.x + Math.cos(an) * 120, y: f.y + Math.sin(an) * 120 }; }
        else { const an = angTo(f, e) + (Math.PI / 2) * ai.strafe; tgt = { x: f.x + Math.cos(an) * 90, y: f.y + Math.sin(an) * 90 }; }
      }
      wantFire = d < range * 0.95 + e.r;
    }
    if (tgt) steerTo(f, tgt, dt); else { f.mvx = f.mvy = 0; }
    f.aimFace = null;
    if (e && wantFire && ai.fireDelay <= 0 && f.cd <= 0 && (f.ammo >= 2 || (f.ammo >= 1 && (d < range * 0.6 || e.hp < e.maxHp * 0.35))) && (a.type === 'lob' || los(f.x, f.y, e.x, e.y))) {
      const sp = a.speed || 900, t = d / sp, lead = 0.4 + ai.skill * 0.5;
      const px = e.x + e.vx * t * lead, py = e.y + e.vy * t * lead;
      const err = (1 - ai.skill) * rand(-0.5, 0.5);
      const an = Math.atan2(py - f.y, px - f.x) + err;
      if (tryAttack(f, an, px, py)) ai.fireDelay = rand(0.3, 0.85) * (1.45 - ai.skill);
      f.aimFace = an;
    } else if (!e && ai.boxT && g.mode.id === 'showdown' && tileAt(Math.floor(ai.boxT.x / TILE), Math.floor(ai.boxT.y / TILE)) === BOX &&
      dist(f, ai.boxT) < Math.min(range, 300) && f.ammo >= 2 && ai.fireDelay <= 0) {
      const an = angTo(f, ai.boxT);
      if (tryAttack(f, an, ai.boxT.x, ai.boxT.y)) ai.fireDelay = 0.5;
    }
    if (f.superC >= 1 && ai.superDelay <= 0) botSuper(f, e, d);
  }

  function botSuper(f, e, d) {
    const id = f.ch.id, ai = f.ai;
    ai.superDelay = 0.4;
    if (id === 'lumi') {
      let low = null;
      for (const o of g.fighters) if (o.alive && !isEnemy(f, o) && !o.isTurret && o.hp < o.maxHp * 0.55 && dist(f, o) < 420) { low = o; break; }
      if (low) { trySuper(f, angTo(f, low), low.x, low.y); return; }
      if (e && d < 420) trySuper(f, angTo(f, e), e.x, e.y);
      return;
    }
    if (!e) return;
    const ranges = { volt: 440, granit: 140, zipzip: 500, kor: 320, pengo: 200, sporik: 480, rexo: 320 };
    if (d > (ranges[id] || 300)) return;
    if (id === 'kor' && !los(f.x, f.y, e.x, e.y)) return;
    if (id === 'sporik') { const an = angTo(f, e); trySuper(f, an, f.x + Math.cos(an) * 120, f.y + Math.sin(an) * 120); return; }
    trySuper(f, angTo(f, e), e.x, e.y);
  }

  function turretThink(f, dt) {
    f.ai.think -= dt;
    if (f.ai.think <= 0) {
      f.ai.think = 0.25;
      let best = null, bd = f.ch.attack.range;
      for (const o of g.fighters) {
        if (!targetable(o) || !isEnemy(f, o) || !canSee(f, o)) continue;
        const d = dist(f, o);
        if (d < bd && los(f.x, f.y, o.x, o.y)) { bd = d; best = o; }
      }
      f.ai.enemy = best;
    }
    const e = f.ai.enemy;
    if (e && targetable(e) && f.cd <= 0) tryAttack(f, angTo(f, e));
  }

  function mobThink(f, dt) {
    const ai = f.ai;
    ai.think -= dt;
    if (ai.think <= 0) {
      ai.think = 0.3;
      let best = null, bd = Infinity;
      for (const o of g.fighters) { if (!targetable(o) || !isEnemy(f, o)) continue; const d = dist(f, o) + (o.isTurret ? 100 : 0); if (d < bd) { bd = d; best = o; } }
      ai.enemy = best;
    }
    const e = ai.enemy;
    if (!e || !targetable(e)) { f.mvx = f.mvy = 0; return; }
    const d = dist(f, e);
    if (d < f.r + e.r + f.ch.attack.range) {
      f.mvx = f.mvy = 0; f.face = angTo(f, e);
      if (f.cd <= 0 && f.stun <= 0) { f.cd = f.ch.attack.cd; damage(e, f.ch.attack.dmg * (1 + 0.1 * (g.wave - 1)), f); particles(e.x, e.y, '#9ad97a', 5, 100, 4, 0.3); }
    } else steerTo(f, e, dt);
  }

  function bossThink(f, dt) {
    const ai = f.ai, enraged = f.hp < f.maxHp * 0.5;
    ai.think -= dt; ai.atkT -= dt;
    if (ai.think <= 0) {
      ai.think = 0.4;
      let best = null, bd = Infinity;
      for (const o of g.fighters) { if (!targetable(o) || !isEnemy(f, o)) continue; const d = dist(f, o); if (d < bd) { bd = d; best = o; } }
      ai.enemy = best;
    }
    const e = ai.enemy && targetable(ai.enemy) ? ai.enemy : null;
    if (ai.charge) {
      const c = ai.charge; c.t -= dt;
      const bx = f.x, by = f.y;
      moveCircle(f, c.vx * dt, c.vy * dt);
      for (const o of g.fighters) {
        if (targetable(o) && isEnemy(f, o) && !c.hit.has(o) && dist(f, o) < f.r + o.r + 6) {
          c.hit.add(o); damage(o, 1500, f); const an = angTo(f, o); moveCircle(o, Math.cos(an) * 120, Math.sin(an) * 120); o.stun = Math.max(o.stun, 0.4);
        }
      }
      particles(f.x, f.y, '#a06bd0', 2, 60, 8, 0.4);
      if (c.t <= 0 || Math.hypot(f.x - bx, f.y - by) < 2) { ai.charge = null; shake(6); }
      return;
    }
    if (!e) { f.mvx = f.mvy = 0; return; }
    const d = dist(f, e);
    if (d > 260) steerTo(f, e, dt); else { f.mvx = f.mvy = 0; }
    f.face = angTo(f, e);
    if (ai.atkT <= 0) {
      ai.atkT = enraged ? 1.5 : 2.2;
      const seq = enraged ? ['ring', 'triple', 'charge', 'summon', 'ring', 'triple'] : ['ring', 'triple', 'charge', 'triple'];
      const kind = seq[ai.atkI++ % seq.length];
      const a = f.ch.attack;
      if (kind === 'ring') {
        const n = enraged ? 22 : 16, off = Math.random() * TAU;
        for (let i = 0; i < n; i++) shoot(f, off + (i / n) * TAU, a, { dmg: 800 });
        ring(f.x, f.y, 20, 90, '#c27cff', 0.4);
      } else if (kind === 'triple') {
        const an = angTo(f, e);
        for (let i = -2; i <= 2; i++) shoot(f, an + i * 0.16, a, { dmg: 1100, r: 20 * projScale(), vx: Math.cos(an + i * 0.16) * 640, vy: Math.sin(an + i * 0.16) * 640 });
      } else if (kind === 'charge') {
        const an = angTo(f, e);
        ai.charge = { vx: Math.cos(an) * 560, vy: Math.sin(an) * 560, t: 1.1, hit: new Set() };
        addText(f.x, f.y - 80, 'HÜCUM!', '#ff6bd6', 24);
      } else if (kind === 'summon') {
        for (let i = 0; i < 2; i++) {
          const p = nearestOpen(f.x + rand(-120, 120), f.y + rand(-120, 120));
          const m = addFighter(ZOMBIE_CHAR, f.team, p.x, p.y, { isMob: true, name: 'Taşçık' });
          m.ch = Object.assign({}, ZOMBIE_CHAR, { emoji: '🗿', color: '#8c7aa8' });
          particles(p.x, p.y, '#c27cff', 10);
        }
      }
      sfx('boom');
    }
  }

  // --------------------------------------------------------- OYUN KURULUMU
  function teamSpawns(team) {
    const y = team === 0 ? WH - 3.5 * TILE : 3.5 * TILE;
    return [-1, 0, 1].map((i) => nearestOpen(WW / 2 + i * TILE * 2, y));
  }
  function botChars(n, exclude) {
    const pool = CHARACTERS.filter((c) => !exclude.includes(c.id));
    const out = [];
    for (let i = 0; i < n; i++) out.push(pool.length ? pool.splice(Math.floor(Math.random() * pool.length), 1)[0] : pick(CHARACTERS));
    return out;
  }
  function botName(used) {
    let n; let tries = 0;
    do { n = pick(BOT_NAMES); tries++; } while (used.has(n) && tries < 30);
    used.add(n); return n;
  }

  function newGame(opts) {
    const mode = MODES.find((m) => m.id === opts.mode);
    const mod = opts.mod ? MODIFIERS.find((m) => m.id === opts.mod) : null;
    const seed = opts.seed >>> 0;
    g = {
      mode, mod, daily: !!opts.daily, dailyDay: opts.dailyDay, seed, tiles: genMap(seed, mode.id), boxHp: new Map(),
      fighters: [], projs: [], pickups: [], zones: [], fx: [], texts: [], feed: [], booms: [],
      time: 0, timeLeft: mode.time, over: false, overT: 0, result: null, nextId: 1, shake: 0, score: [0, 0],
      gemT: 3, gemLeader: -1, gemCD: 10, coinT: 1, healT: 6, poison: null, wave: 0, waveT: 3, spawnQ: 0, spawnT: 0,
      cam: { x: WW / 2, y: WH / 2 }, introT: 2.2, player: null, rank: 0, paused: false,
    };
    const ch = CHARACTERS.find((c) => c.id === opts.char) || CHARACTERS[0];
    const used = new Set();
    if (mode.id === 'showdown') {
      const spots = [];
      for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + Math.PI / 2 + (i / 6) * TAU; spots.push(nearestOpen(WW / 2 + Math.cos(a) * 770, WH / 2 + Math.sin(a) * 590)); }
      g.player = addFighter(ch, 0, spots[0].x, spots[0].y, { isPlayer: true, name: 'Sen' });
      botChars(5, [ch.id]).forEach((c, i) => addFighter(c, i + 1, spots[i + 1].x, spots[i + 1].y, { name: botName(used) }));
    } else {
      const s0 = teamSpawns(0);
      g.player = addFighter(ch, 0, s0[1].x, s0[1].y, { isPlayer: true, name: 'Sen' });
      const allies = botChars(2, [ch.id]);
      addFighter(allies[0], 0, s0[0].x, s0[0].y, { name: botName(used), skill: rand(0.6, 0.85) });
      addFighter(allies[1], 0, s0[2].x, s0[2].y, { name: botName(used), skill: rand(0.6, 0.85) });
      if (mode.id === 'boss') {
        const b = addFighter(BOSS_CHAR, 1, WW / 2, 4 * TILE, { isBoss: true, name: 'Taş Kral' });
        const p = nearestOpen(WW / 2, 4 * TILE); b.x = p.x; b.y = p.y;
        g.boss = b;
      } else if (mode.id === 'waves') {
        // yaratıklar dalga dalga gelir
      } else {
        const s1 = teamSpawns(1);
        botChars(3, []).forEach((c, i) => addFighter(c, 1, s1[i].x, s1[i].y, { name: botName(used) }));
      }
    }
    g.cam.x = g.player.x; g.cam.y = g.player.y;
    g.statKills = 0;
  }

  // --------------------------------------------------------- MOD MANTIĞI
  function teamAlive(team) { return g.fighters.filter((f) => f.team === team && f.alive && !f.isTurret).length; }

  function updateMode(dt) {
    const m = g.mode.id;
    if (g.mode.time) { g.timeLeft -= dt; }
    if (modId() === 'heal') {
      g.healT -= dt;
      if (g.healT <= 0) { g.healT = 6; const p = randomOpen(); g.pickups.push({ type: 'heal', x: p.x, y: p.y, vx: 0, vy: 0, t: 0, z: 0, vz: 0, r: 12, life: 25 }); }
    }
    if (m === 'gem') {
      g.gemT -= dt;
      const total = g.pickups.filter((k) => k.type === 'gem').length + g.fighters.reduce((s, f) => s + f.gems, 0);
      if (g.gemT <= 0) { g.gemT = 6.5; if (total < 29) { dropPickup('gem', WW / 2, WH / 2, 260); sfx('pick'); } }
      g.score = [0, 0];
      for (const f of g.fighters) if (f.team <= 1) g.score[f.team] += f.gems;
      const [a, b] = g.score;
      const leader = a >= 10 && a > b ? 0 : b >= 10 && b > a ? 1 : -1;
      if (leader !== g.gemLeader) { g.gemLeader = leader; g.gemCD = 10; }
      if (leader >= 0) { g.gemCD -= dt; if (g.gemCD <= 0) return end(leader === 0 ? 'win' : 'lose'); }
      if (g.timeLeft <= 0) return end(a > b ? 'win' : a < b ? 'lose' : 'draw');
    } else if (m === 'coins') {
      g.coinT -= dt;
      if (g.coinT <= 0) {
        g.coinT = 0.8;
        if (g.pickups.length < 45) {
          const p = randomOpen();
          g.pickups.push({ type: 'coin', x: p.x + rand(-15, 15), y: p.y + rand(-15, 15), vx: 0, vy: 0, t: 0, z: 400, vz: 0, r: 12 });
        }
      }
      g.score = [0, 0];
      for (const f of g.fighters) if (f.team <= 1) g.score[f.team] += f.coins;
      if (g.timeLeft <= 0) { const [a, b] = g.score; return end(a > b ? 'win' : a < b ? 'lose' : 'draw'); }
    } else if (m === 'showdown') {
      const R0 = Math.hypot(WW, WH) / 2;
      if (g.time > 22) g.poison = { r: Math.max(0, lerp(R0, 0, (g.time - 22) / 150)) };
      const alive = g.fighters.filter((f) => f.alive && !f.isTurret);
      g.score = [alive.length, 0];
      if (!g.player.alive) { g.rank = alive.length + 1; return end(g.rank <= 2 ? 'win' : 'lose'); }
      if (alive.length === 1) { g.rank = 1; return end('win'); }
    } else if (m === 'knockout') {
      const R0 = Math.hypot(WW, WH) / 2;
      if (g.time > 40) g.poison = { r: Math.max(60, lerp(R0, 60, (g.time - 40) / 70)) };
      const a = teamAlive(0), b = teamAlive(1);
      g.score = [a, b];
      if (b === 0) return end('win');
      if (a === 0) return end('lose');
      if (g.timeLeft <= 0) {
        if (a !== b) return end(a > b ? 'win' : 'lose');
        const hp = (t) => g.fighters.filter((f) => f.team === t && f.alive && !f.isTurret).reduce((s, f) => s + f.hp / f.maxHp, 0);
        const ha = hp(0), hb = hp(1);
        return end(ha > hb ? 'win' : ha < hb ? 'lose' : 'draw');
      }
    } else if (m === 'boss') {
      if (!g.boss.alive) return end('win');
      if (g.timeLeft <= 0) return end('lose');
    } else if (m === 'waves') {
      const mobs = g.fighters.filter((f) => f.isMob && f.alive).length;
      if (g.spawnQ > 0) {
        g.spawnT -= dt;
        if (g.spawnT <= 0) { g.spawnT = 0.45; g.spawnQ--; spawnMob(false); }
      } else if (mobs === 0) {
        if (g.wave >= 5) return end('win');
        g.waveT -= dt;
        if (g.waveT <= 0) {
          g.wave++; g.spawnQ = 4 + g.wave * 3; g.waveT = 4;
          if (g.wave === 5) spawnMob(true);
          banner(`DALGA ${g.wave}/5`);
        }
      }
      g.score = [g.wave, mobs + g.spawnQ];
      if (teamAlive(0) === 0) return end('lose');
    }
  }
  function spawnMob(big) {
    let p = null;
    for (let i = 0; i < 30; i++) {
      const edge = Math.floor(Math.random() * 4);
      const x = edge === 0 ? 80 : edge === 1 ? WW - 80 : rand(80, WW - 80);
      const y = edge === 2 ? 80 : edge === 3 ? WH - 80 : rand(80, WH - 80);
      const c = nearestOpen(x, y);
      if (g.fighters.every((f) => f.team !== 0 || !f.alive || dist(f, c) > 450)) { p = c; break; }
    }
    if (!p) p = nearestOpen(80, 80);
    const ch = big ? BIG_ZOMBIE_CHAR : ZOMBIE_CHAR;
    const f = addFighter(ch, 1, p.x, p.y, { isMob: true, hpMul: big ? 1 : 1 + 0.2 * (g.wave - 1) });
    f.ch = Object.assign({}, ch, { speed: ch.speed + 8 * g.wave });
    particles(p.x, p.y, '#7ccf6a', 10, 140, 5, 0.5);
  }
  function banner(txt) { g.bannerTxt = txt; g.bannerT = 2; }

  function end(result) {
    if (g.over) return;
    g.over = true; g.result = result; g.overT = 0;
    sfx(result === 'win' ? 'win' : result === 'lose' ? 'lose' : 'pick');
  }

  // --------------------------------------------------------------- GİRDİ
  const input = { keys: {}, mouse: { sx: 0, sy: 0, down: false, active: false }, touch: matchMedia('(pointer: coarse)').matches, moveT: null, aimT: null, fireQ: null, superQ: null };

  function screenToWorld(sx, sy) {
    return { x: (sx * view.dpr - view.W / 2) / view.z + view.cx, y: (sy * view.dpr - view.H / 2) / view.z + view.cy };
  }
  function handlePlayer(dt) {
    const p = g.player;
    if (!p.alive) { p.mvx = p.mvy = 0; input.fireQ = input.superQ = null; return; }
    let mx = 0, my = 0;
    const k = input.keys;
    if (k.KeyW || k.ArrowUp) my -= 1;
    if (k.KeyS || k.ArrowDown) my += 1;
    if (k.KeyA || k.ArrowLeft) mx -= 1;
    if (k.KeyD || k.ArrowRight) mx += 1;
    if (input.moveT) {
      const t = input.moveT, dx = t.x - t.sx, dy = t.y - t.sy, l = Math.hypot(dx, dy), R = 55;
      if (l > 6) { mx = dx / Math.max(l, R); my = dy / Math.max(l, R); }
    }
    p.mvx = mx; p.mvy = my;
    const range = p.ch.attack.range;
    // fare
    if (!input.touch && input.mouse.active) {
      const w = screenToWorld(input.mouse.sx, input.mouse.sy);
      p.aimWorld = w;
      if (input.mouse.down) tryAttack(p, Math.atan2(w.y - p.y, w.x - p.x), w.x, w.y);
    }
    if (input.aimT) {
      const t = input.aimT, dx = t.x - t.sx, dy = t.y - t.sy, l = Math.hypot(dx, dy);
      if (l > 18) {
        const ang = Math.atan2(dy, dx), frac = clamp(l / 70, 0.2, 1);
        p.face = ang;
        p.aimPreview = { ang, x: p.x + Math.cos(ang) * range * frac, y: p.y + Math.sin(ang) * range * frac };
      } else p.aimPreview = null;
    } else p.aimPreview = null;
    if (input.fireQ) {
      const q = input.fireQ; input.fireQ = null;
      if (q.auto) { const a = autoAim(p, range); tryAttack(p, a.ang, a.x, a.y); }
      else tryAttack(p, q.ang, q.x, q.y);
    }
    if (input.superQ) {
      const q = input.superQ; input.superQ = null;
      if (q.auto) { const a = autoAim(p, Math.min(p.ch.superRange, 700)); trySuper(p, a.ang, a.x, a.y); }
      else trySuper(p, q.ang, q.x, q.y);
    }
  }

  // ------------------------------------------------------------ ÇİZİM
  const canvas = $('#game');
  const ctx = canvas.getContext('2d');
  const view = { W: 0, H: 0, dpr: 1, z: 1, cx: 0, cy: 0 };
  function resize() {
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    view.W = canvas.width = Math.floor(window.innerWidth * view.dpr);
    view.H = canvas.height = Math.floor(window.innerHeight * view.dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function render() {
    const { W, H } = view;
    let z = Math.min(W, H) / 600;
    z = Math.max(z, Math.max(W, H) / 1350);
    view.z = z;
    const p = g.player;
    const follow = p.alive ? p : (g.fighters.find((f) => f.alive && f.team === 0 && !f.isTurret) || p);
    g.cam.x = lerp(g.cam.x, follow.x, 0.12); g.cam.y = lerp(g.cam.y, follow.y, 0.12);
    const hw = W / 2 / z, hh = H / 2 / z;
    let cx = hw * 2 >= WW ? WW / 2 : clamp(g.cam.x, hw, WW - hw);
    let cy = hh * 2 >= WH ? WH / 2 : clamp(g.cam.y, hh, WH - hh);
    if (g.shake > 0) { cx += rand(-g.shake, g.shake); cy += rand(-g.shake, g.shake); }
    view.cx = cx; view.cy = cy;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10131f'; ctx.fillRect(0, 0, W, H);
    ctx.setTransform(z, 0, 0, z, W / 2 - cx * z, H / 2 - cy * z);
    const x0 = Math.max(0, Math.floor((cx - hw) / TILE) - 1), x1 = Math.min(MW - 1, Math.ceil((cx + hw) / TILE) + 1);
    const y0 = Math.max(0, Math.floor((cy - hh) / TILE) - 1), y1 = Math.min(MH - 1, Math.ceil((cy + hh) / TILE) + 1);
    const [f0, f1] = g.mode.floor;
    // zemin
    ctx.fillStyle = f0; ctx.fillRect(0, 0, WW, WH);
    ctx.fillStyle = f1;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if ((tx + ty) % 2 === 0) ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
    // maden / merkez
    if (g.mode.id === 'gem') {
      ctx.fillStyle = '#1d1430'; ctx.beginPath(); ctx.arc(WW / 2, WH / 2, 34, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#b26bff'; ctx.lineWidth = 4; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(g.time * 4); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // takım alanları
    if (g.mode.teams && g.mode.id !== 'waves') {
      ctx.globalAlpha = 0.12; ctx.fillStyle = '#3da5ff'; ctx.fillRect(WW / 2 - 5 * TILE, WH - 6 * TILE, 10 * TILE, 5 * TILE);
      ctx.fillStyle = '#ff4d5e'; ctx.fillRect(WW / 2 - 5 * TILE, TILE, 10 * TILE, 5 * TILE); ctx.globalAlpha = 1;
    }
    // bölgeler
    for (const zn of g.zones) {
      const a = Math.min(1, zn.t) * 0.35;
      ctx.fillStyle = `rgba(160,255,240,${a})`; ctx.beginPath(); ctx.arc(zn.x, zn.y, zn.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(200,255,248,0.7)'; ctx.lineWidth = 3; ctx.setLineDash([12, 8]); ctx.lineDashOffset = -g.time * 30; ctx.stroke(); ctx.setLineDash([]);
    }
    // patlama uyarıları
    for (const b of g.booms) { ctx.strokeStyle = 'rgba(255,90,40,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, 115 * (1 - b.t / 0.45), 0, TAU); ctx.stroke(); }
    // lob hedef gölgeleri
    for (const pr of g.projs) if (pr.type === 'lob') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(pr.tx, pr.ty, pr.r * 0.9, 0, TAU); ctx.fill();
    }
    // nesneler
    drawPickups();
    // duvarlar
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const v = g.tiles[ty * MW + tx];
      if (v === WALL) drawWall(tx, ty);
      else if (v === BOX) drawBox(tx, ty);
    }
    // gölgeler + savaşçılar
    const vis = g.fighters.filter((f) => f.alive && visibleToPlayer(f));
    vis.sort((a, b) => a.y - b.y);
    for (const f of vis) { ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(f.x, f.y + f.r * 0.75, f.r * 0.95, f.r * 0.45, 0, 0, TAU); ctx.fill(); }
    // nişan önizlemesi
    drawAim();
    drawProjectiles();
    for (const f of vis) drawFighter(f);
    // çalılar
    const pt = p.alive ? { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) } : null;
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (g.tiles[ty * MW + tx] !== BUSH) continue;
      const near = pt && Math.abs(pt.x - tx) <= 1 && Math.abs(pt.y - ty) <= 1;
      drawBush(tx, ty, near ? 0.4 : 0.95);
    }
    for (const f of vis) drawBars(f);
    drawFx();
    // zehir
    if (g.poison) {
      ctx.save();
      ctx.beginPath(); ctx.rect(-50, -50, WW + 100, WH + 100); ctx.arc(WW / 2, WH / 2, g.poison.r, 0, TAU, true);
      ctx.fillStyle = 'rgba(70,200,90,0.32)'; ctx.fill('evenodd');
      ctx.beginPath(); ctx.arc(WW / 2, WH / 2, g.poison.r, 0, TAU); ctx.strokeStyle = 'rgba(120,255,120,0.8)'; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
    }
    // yazılar
    for (const t of g.texts) {
      ctx.globalAlpha = 1 - t.t / t.T;
      ctx.font = `900 ${t.size}px system-ui,sans-serif`; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = '#000'; ctx.strokeText(t.txt, t.x, t.y); ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, t.y);
    }
    ctx.globalAlpha = 1;
    // ekran alanı
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (modId() === 'night') {
      const sx = (follow.x - cx) * z + W / 2, sy = (follow.y - cy) * z + H / 2;
      const gr = ctx.createRadialGradient(sx, sy, 200 * z, sx, sy, 470 * z);
      gr.addColorStop(0, 'rgba(5,8,25,0)'); gr.addColorStop(1, 'rgba(5,8,25,0.93)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    }
    drawSticks();
  }

  function drawWall(tx, ty) {
    const [w0, w1] = g.mode.wall, x = tx * TILE, y = ty * TILE;
    ctx.fillStyle = w0; ctx.fillRect(x, y, TILE, TILE);
    ctx.fillStyle = w1; ctx.fillRect(x + 2, y - 10, TILE - 4, TILE - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + 6, y - 6, TILE - 12, 6);
  }
  function drawBox(tx, ty) {
    const x = tx * TILE + 4, y = ty * TILE - 4, s = TILE - 8;
    ctx.fillStyle = '#7a4f24'; ctx.fillRect(x, y + 8, s, s);
    ctx.fillStyle = '#b07a3c'; ctx.fillRect(x, y, s, s - 4);
    ctx.strokeStyle = '#6a4220'; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, s - 4, s - 8);
    ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + s - 4, y + s - 8); ctx.moveTo(x + s - 4, y + 4); ctx.lineTo(x + 4, y + s - 8); ctx.stroke();
    const hp = g.boxHp.get(ty * MW + tx);
    if (hp !== undefined) { ctx.fillStyle = '#000'; ctx.fillRect(x, y - 10, s, 5); ctx.fillStyle = '#ffcf5a'; ctx.fillRect(x, y - 10, s * (hp / 3200), 5); }
  }
  function drawBush(tx, ty, alpha) {
    const x = tx * TILE + TILE / 2, y = ty * TILE + TILE / 2;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#1f6b2e';
    ctx.beginPath(); ctx.arc(x - 12, y + 4, 20, 0, TAU); ctx.arc(x + 12, y + 4, 20, 0, TAU); ctx.arc(x, y - 10, 22, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2f9a44';
    ctx.beginPath(); ctx.arc(x - 8, y - 2, 12, 0, TAU); ctx.arc(x + 10, y - 8, 10, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function emoji(ch, x, y, size) {
    ctx.font = `${size}px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, x, y + size * 0.05);
    ctx.textBaseline = 'alphabetic';
  }
  function drawPickups() {
    for (const k of g.pickups) {
      const bob = Math.sin(g.time * 5 + k.x) * 3, y = k.y - k.z + bob;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(k.x, k.y + 10, 10, 4, 0, 0, TAU); ctx.fill();
      if (k.type === 'gem') {
        ctx.fillStyle = '#c77dff'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(k.x, y - 13); ctx.lineTo(k.x + 10, y); ctx.lineTo(k.x, y + 13); ctx.lineTo(k.x - 10, y); ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (k.type === 'coin') {
        ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(k.x, y, 10 * Math.abs(Math.cos(g.time * 3 + k.x)) + 2, 11, 0, 0, TAU); ctx.fill(); ctx.stroke();
      } else if (k.type === 'cube') {
        ctx.fillStyle = '#4dff88'; ctx.strokeStyle = '#0d6b30'; ctx.lineWidth = 3;
        ctx.fillRect(k.x - 10, y - 10, 20, 20); ctx.strokeRect(k.x - 10, y - 10, 20, 20);
        ctx.fillStyle = '#0d6b30'; ctx.font = '900 14px system-ui'; ctx.textAlign = 'center'; ctx.fillText('+', k.x, y + 5);
      } else if (k.type === 'heal') emoji('🧪', k.x, y, 26);
    }
  }
  function drawProjectiles() {
    for (const pr of g.projs) {
      if (pr.type === 'lob') {
        ctx.fillStyle = pr.color; ctx.strokeStyle = '#1d3d16'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(pr.x, pr.y - pr.z, 11, 0, TAU); ctx.fill(); ctx.stroke(); continue;
      }
      if (!visibleToPlayer(pr.owner) && pr.owner.inBush && pr.d < 30) continue;
      if (pr.type === 'slash') {
        const k = pr.d / pr.range;
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = pr.color; ctx.lineWidth = 12; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(pr.owner.x, pr.owner.y, pr.owner.r + pr.d * 0.8, pr.ang - 0.9, pr.ang + 0.9); ctx.stroke();
        ctx.globalAlpha = 1; ctx.lineCap = 'butt'; continue;
      }
      if (pr.type === 'flame') {
        const k = pr.d / pr.range;
        ctx.globalAlpha = 1 - k * 0.8; ctx.fillStyle = k < 0.4 ? '#ffe066' : k < 0.7 ? pr.color : '#d6331f';
        ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * (0.6 + k), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; continue;
      }
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = pr.color; ctx.globalAlpha = 0.4; ctx.lineWidth = pr.r;
      ctx.beginPath(); ctx.moveTo(pr.x, pr.y); ctx.lineTo(pr.x - pr.vx * 0.025, pr.y - pr.vy * 0.025); ctx.stroke(); ctx.globalAlpha = 1;
    }
  }
  function teamColor(f) {
    if (f.isPlayer) return '#7dff6b';
    return isEnemy(f, g.player) ? '#ff4d5e' : '#3da5ff';
  }
  function drawFighter(f) {
    let y = f.y, scale = 1;
    if (f.jump) { const k = f.jump.t / f.jump.T; y -= Math.sin(Math.PI * k) * 140; scale = 1 + Math.sin(Math.PI * k) * 0.3; }
    const r = f.r * scale;
    const ally = !isEnemy(f, g.player);
    ctx.globalAlpha = f.inBush && ally ? 0.6 : 1;
    if (f.invuln > 0 && Math.floor(g.time * 12) % 2) ctx.globalAlpha *= 0.5;
    // takım halkası
    ctx.strokeStyle = teamColor(f); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(f.x, y, r + 4, 0, TAU); ctx.stroke();
    if (f.rage > 0) { ctx.shadowColor = '#ff3b1f'; ctx.shadowBlur = 25; }
    if (f.superC >= 1 && !f.noAmmo) { ctx.strokeStyle = `rgba(255,215,64,${0.6 + 0.4 * Math.sin(g.time * 8)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(f.x, y, r + 9, 0, TAU); ctx.stroke(); }
    // gövde
    ctx.fillStyle = f.hitFlash > 0 ? '#ffffff' : f.ch.color;
    ctx.beginPath(); ctx.arc(f.x, y, r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3; ctx.stroke();
    // el / silah
    const hx = f.x + Math.cos(f.face) * (r + 3), hy = y + Math.sin(f.face) * (r + 3);
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(hx, hy, r * 0.28, 0, TAU); ctx.fill();
    ctx.fillStyle = f.ch.color; ctx.beginPath(); ctx.arc(hx, hy, r * 0.2, 0, TAU); ctx.fill();
    emoji(f.ch.emoji, f.x, y, r * 1.25);
    if (f.frozen > 0) { ctx.fillStyle = 'rgba(170,225,255,0.55)'; ctx.beginPath(); ctx.arc(f.x, y, r + 2, 0, TAU); ctx.fill(); }
    else if (f.stun > 0) emoji('💫', f.x, y - r - 8, 20);
    if (f.slowT > 0) { ctx.strokeStyle = '#9fd8ff'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(f.x, y, r + 12, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
    ctx.globalAlpha = 1;
  }
  function drawBars(f) {
    const y = f.jump ? f.y - Math.sin(Math.PI * f.jump.t / f.jump.T) * 140 : f.y;
    const w = f.isBoss ? 120 : 58, x = f.x - w / 2, by = y - f.r - 22;
    if (f.isBoss) return;
    ctx.fillStyle = 'rgba(0,0,0,0.7)'; roundRect(x - 2, by - 2, w + 4, 12, 4); ctx.fill();
    ctx.fillStyle = teamColor(f) === '#ff4d5e' ? '#ff4d5e' : f.isPlayer ? '#5dff6b' : '#3da5ff';
    roundRect(x, by, w * clamp(f.hp / f.maxHp, 0, 1), 8, 3); ctx.fill();
    ctx.font = '800 12px system-ui,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#000';
    const label = f.isTurret ? 'Kule' : f.isMob ? '' : `${f.name}  ${Math.ceil(f.hp)}`;
    if (label) { ctx.strokeText(label, f.x, by - 4); ctx.fillStyle = '#fff'; ctx.fillText(label, f.x, by - 4); }
    if (f.isPlayer && !f.noAmmo) {
      const aw = (w - 4) / 3;
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(x + i * (aw + 2), by + 11, aw, 6);
        const fill = i < f.ammo ? 1 : i === f.ammo ? f.reloadT / f.ch.reload : 0;
        ctx.fillStyle = i < f.ammo ? '#ffa62b' : '#a8661a'; ctx.fillRect(x + i * (aw + 2), by + 11, aw * fill, 6);
      }
    }
    const tag = g.mode.id === 'gem' && f.gems ? `💎${f.gems}` : g.mode.id === 'coins' && f.coins ? `🪙${f.coins}` : g.mode.id === 'showdown' && f.power ? `🟩${f.power}` : '';
    if (tag) { ctx.font = `700 15px ${EMOJI_FONT}`; ctx.strokeText(tag, f.x, by - 20); ctx.fillStyle = '#fff'; ctx.fillText(tag, f.x, by - 20); }
  }
  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawAim() {
    const p = g.player;
    if (!p.alive) return;
    let ang, len;
    const a = p.ch.attack;
    if (p.aimPreview) { ang = p.aimPreview.ang; len = a.type === 'lob' ? Math.hypot(p.aimPreview.x - p.x, p.aimPreview.y - p.y) : a.range; }
    else if (!input.touch && p.aimWorld) { ang = Math.atan2(p.aimWorld.y - p.y, p.aimWorld.x - p.x); len = a.type === 'lob' ? clamp(Math.hypot(p.aimWorld.x - p.x, p.aimWorld.y - p.y), 70, a.range) : a.range; }
    else return;
    ctx.save();
    ctx.globalAlpha = input.touch ? 0.35 : 0.18;
    ctx.fillStyle = '#ffffff';
    if (a.type === 'lob') {
      ctx.beginPath(); ctx.arc(p.x + Math.cos(ang) * len, p.y + Math.sin(ang) * len, a.r, 0, TAU); ctx.fill();
    } else {
      const sp = Math.max(a.spread || 0, 0.06) / 2 + (a.type === 'slash' ? 0.7 : 0);
      ctx.beginPath(); ctx.moveTo(p.x, p.y);
      ctx.arc(p.x, p.y, len, ang - sp, ang + sp); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawFx() {
    for (const e of g.fx) {
      const k = e.t / e.T;
      if (e.k === 'p') { ctx.globalAlpha = 1 - k; ctx.fillStyle = e.color; ctx.beginPath(); ctx.arc(e.x, e.y, e.size * (1 - k * 0.5), 0, TAU); ctx.fill(); }
      else if (e.k === 'ring') { ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color; ctx.lineWidth = e.w; ctx.beginPath(); ctx.arc(e.x, e.y, lerp(e.r0, e.r1, k), 0, TAU); ctx.stroke(); }
      else if (e.k === 'bolt') {
        ctx.globalAlpha = 1 - k; ctx.strokeStyle = e.color; ctx.lineWidth = 4; ctx.shadowColor = e.color; ctx.shadowBlur = 15;
        ctx.beginPath(); ctx.moveTo(e.x1, e.y1);
        for (let i = 1; i < 6; i++) { const t = i / 6; ctx.lineTo(lerp(e.x1, e.x2, t) + rand(-14, 14), lerp(e.y1, e.y2, t) + rand(-14, 14)); }
        ctx.lineTo(e.x2, e.y2); ctx.stroke(); ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawSticks() {
    if (!input.touch) return;
    const d = view.dpr;
    const stick = (t, color, defX, defY) => {
      const bx = (t ? t.sx : defX) * d, by = (t ? t.sy : defY) * d, R = 55 * d;
      ctx.globalAlpha = t ? 0.5 : 0.22;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(bx, by, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 3 * d; ctx.stroke();
      let kx = bx, ky = by;
      if (t) { const dx = t.x - t.sx, dy = t.y - t.sy, l = Math.hypot(dx, dy), m = Math.min(l, 55); if (l > 0) { kx += (dx / l) * m * d; ky += (dy / l) * m * d; } }
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(kx, ky, 24 * d, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    };
    const w = window.innerWidth, h = window.innerHeight;
    stick(input.moveT, '#7fd4ff', 110, h - 110);
    stick(input.aimT, '#ffa62b', w - 120, h - 110);
  }

  // ---------------------------------------------------------------- HUD
  const hud = { top: $('#hud-top'), timer: $('#hud-timer'), score: $('#hud-score'), msg: $('#hud-msg'), feed: $('#hud-feed'), sup: $('#btn-super'), supFill: $('#super-fill'), banner: $('#hud-banner') };
  let hudT = 0;
  function fmtTime(s) { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
  function updateHud(dt) {
    hudT -= dt;
    const p = g.player;
    hud.supFill.style.transform = `scaleY(${p.superC})`;
    hud.sup.classList.toggle('ready', p.superC >= 1 && p.alive);
    if (g.bannerT > 0) { g.bannerT -= dt; hud.banner.textContent = g.bannerTxt; hud.banner.style.opacity = Math.min(1, g.bannerT); } else hud.banner.style.opacity = 0;
    if (hudT > 0) return;
    hudT = 0.1;
    hud.timer.textContent = g.mode.time ? fmtTime(g.timeLeft) : fmtTime(g.time);
    hud.timer.classList.toggle('urgent', !!g.mode.time && g.timeLeft < 15);
    const m = g.mode.id;
    let html = '';
    if (m === 'gem') {
      html = `<span class="b">💎 ${g.score[0]}</span><span class="vs">—</span><span class="r">${g.score[1]} 💎</span>`;
      if (g.gemLeader >= 0) html += `<div class="sub ${g.gemLeader === 0 ? 'b' : 'r'}">${g.gemLeader === 0 ? 'Takımın' : 'Rakip'} kazanıyor: ${Math.ceil(g.gemCD)}</div>`;
    } else if (m === 'coins') html = `<span class="b">🪙 ${g.score[0]}</span><span class="vs">—</span><span class="r">${g.score[1]} 🪙</span>`;
    else if (m === 'showdown') html = `<span>☠️ Kalan: ${g.score[0]}</span>` + (p.power ? `<span class="sub">🟩 Güç ${p.power}</span>` : '');
    else if (m === 'knockout') html = `<span class="b">${'●'.repeat(g.score[0])}${'○'.repeat(3 - g.score[0])}</span><span class="vs">vs</span><span class="r">${'●'.repeat(g.score[1])}${'○'.repeat(3 - g.score[1])}</span>`;
    else if (m === 'boss') {
      const b = g.boss, k = clamp(b.hp / b.maxHp, 0, 1);
      html = `<div class="bossbar"><div style="width:${k * 100}%"></div><span>👹 Taş Kral ${Math.ceil(b.hp)}</span></div>`;
    } else if (m === 'waves') html = `<span>🧟 Dalga ${g.wave}/5</span><span class="sub">Kalan yaratık: ${g.score[1]}</span>`;
    hud.score.innerHTML = html;
    hud.msg.textContent = !p.alive && p.respawnT > 0 ? `Yeniden doğuyorsun… ${Math.ceil(p.respawnT)}` : !p.alive ? 'Elendin…' : '';
    hud.feed.innerHTML = g.feed.map((f) => `<div>${f.msg}</div>`).join('');
  }

  // ------------------------------------------------------------ DÖNGÜ
  let running = false, lastT = 0, autoPlay = false;
  function frame(t) {
    if (!running) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    if (!g.paused) step(dt);
    render();
    requestAnimationFrame(frame);
  }
  function step(dt) {
    if (g.introT > 0) { g.introT -= dt; updateFx(dt); updateHud(dt); return; }
    g.time += dt;
    if (!g.over && !autoPlay) handlePlayer(dt);
    for (const f of g.fighters) if ((!f.isPlayer || autoPlay) && !g.over) botThink(f, dt);
    if (g.over) for (const f of g.fighters) { f.mvx = f.mvy = 0; }
    for (const f of g.fighters) updateFighter(f, dt);
    separate();
    updateProjectiles(dt);
    updatePickups(dt);
    updateZones(dt);
    updateFx(dt);
    if (!g.over) updateMode(dt);
    g.fighters = g.fighters.filter((f) => !f.remove || f.alive);
    g.fighters = g.fighters.filter((f) => !(f.remove && !f.alive));
    updateHud(dt);
    if (g.over) { g.overT += dt; if (g.overT > 1.4 && !g.resultShown) { g.resultShown = true; showResult(); } }
  }

  // ----------------------------------------------------- DOKUNMATİK & FARE
  const isTouchEvt = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
  canvas.addEventListener('pointerdown', (e) => {
    if (!g) return;
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    if (isTouchEvt(e)) {
      input.touch = true;
      e.preventDefault();
      const t = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now() };
      if (e.clientX < window.innerWidth * 0.5) { if (!input.moveT) input.moveT = t; }
      else if (!input.aimT) input.aimT = t;
      canvas.setPointerCapture?.(e.pointerId);
    } else {
      input.touch = false; input.mouse.active = true;
      input.mouse.sx = e.clientX; input.mouse.sy = e.clientY;
      if (e.button === 0) input.mouse.down = true;
      if (e.button === 2 && g.player.alive) {
        const w = screenToWorld(e.clientX, e.clientY), p = g.player;
        input.superQ = { ang: Math.atan2(w.y - p.y, w.x - p.x), x: w.x, y: w.y };
      }
    }
  }, { passive: false });
  canvas.addEventListener('pointermove', (e) => {
    if (!g) return;
    if (isTouchEvt(e)) {
      e.preventDefault();
      for (const t of [input.moveT, input.aimT]) if (t && t.id === e.pointerId) { t.x = e.clientX; t.y = e.clientY; }
    } else { input.mouse.sx = e.clientX; input.mouse.sy = e.clientY; input.mouse.active = true; }
  }, { passive: false });
  const pointerEnd = (e) => {
    if (!g) return;
    if (isTouchEvt(e)) {
      if (input.moveT && input.moveT.id === e.pointerId) input.moveT = null;
      if (input.aimT && input.aimT.id === e.pointerId) {
        const t = input.aimT, dx = t.x - t.sx, dy = t.y - t.sy, l = Math.hypot(dx, dy);
        const p = g.player;
        if (l > 18) {
          const ang = Math.atan2(dy, dx), frac = clamp(l / 70, 0.2, 1), range = p.ch.attack.range;
          input.fireQ = { ang, x: p.x + Math.cos(ang) * range * frac, y: p.y + Math.sin(ang) * range * frac };
        } else input.fireQ = { auto: true };
        input.aimT = null;
      }
    } else if (e.button === 0) input.mouse.down = false;
  };
  canvas.addEventListener('pointerup', pointerEnd);
  canvas.addEventListener('pointercancel', (e) => {
    if (input.moveT && input.moveT.id === e.pointerId) input.moveT = null;
    if (input.aimT && input.aimT.id === e.pointerId) input.aimT = null;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => {
    input.keys[e.code] = true;
    if (!g || !running) return;
    if (e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      const p = g.player;
      if (input.mouse.active && !input.touch) { const w = screenToWorld(input.mouse.sx, input.mouse.sy); input.superQ = { ang: Math.atan2(w.y - p.y, w.x - p.x), x: w.x, y: w.y }; }
      else input.superQ = { auto: true };
    }
    if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  });
  window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
  window.addEventListener('blur', () => { input.keys = {}; input.mouse.down = false; input.moveT = input.aimT = null; });

  // Süper butonu: sürükleyerek nişan al, bırakınca at; dokunup bırakırsan otomatik nişan
  const supBtn = $('#btn-super');
  let supT = null;
  supBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    supT = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY };
    supBtn.setPointerCapture?.(e.pointerId);
  });
  supBtn.addEventListener('pointermove', (e) => {
    if (!supT || supT.id !== e.pointerId) return;
    supT.x = e.clientX; supT.y = e.clientY;
    const dx = supT.x - supT.sx, dy = supT.y - supT.sy, l = Math.hypot(dx, dy), p = g && g.player;
    if (p && l > 18) { const ang = Math.atan2(dy, dx); p.face = ang; }
  });
  supBtn.addEventListener('pointerup', (e) => {
    if (!supT || supT.id !== e.pointerId || !g) { supT = null; return; }
    const dx = supT.x - supT.sx, dy = supT.y - supT.sy, l = Math.hypot(dx, dy), p = g.player;
    if (l > 18) {
      const ang = Math.atan2(dy, dx), frac = clamp(l / 80, 0.25, 1), R = Math.min(p.ch.superRange, 600);
      input.superQ = { ang, x: p.x + Math.cos(ang) * R * frac, y: p.y + Math.sin(ang) * R * frac };
    } else input.superQ = { auto: true };
    supT = null;
  });

  // ---------------------------------------------------------- EKRANLAR
  const screens = ['home', 'chars', 'game'];
  function show(name) {
    for (const s of screens) $('#screen-' + s).classList.toggle('active', s === name);
    if (name === 'home') renderHome();
    if (name === 'chars') renderChars();
  }

  function startMatch(opts) {
    ensureDailyState();
    newGame(opts);
    show('game');
    $('#result').classList.remove('show');
    $('#pause').classList.remove('show');
    const intro = $('#intro');
    intro.innerHTML = `<div class="intro-mode">${g.mode.emoji} ${g.daily ? dailyInfo(opts.dailyDay).title : g.mode.name}</div>` +
      (g.mod ? `<div class="intro-mod">${g.mod.emoji} ${g.mod.name}: ${g.mod.desc}</div>` : '') +
      `<div class="intro-desc">${g.mode.desc}</div>`;
    intro.classList.add('show');
    setTimeout(() => intro.classList.remove('show'), 2100);
    input.moveT = input.aimT = null; input.fireQ = input.superQ = null; input.mouse.down = false;
    tryFullscreen();
    if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); }
  }
  function tryFullscreen() {
    if (!matchMedia('(pointer: coarse)').matches) return;
    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {});
    } catch (e) { /* yoksay */ }
  }
  function togglePause(force) {
    if (!g || g.over) return;
    g.paused = force !== undefined ? force : !g.paused;
    $('#pause').classList.toggle('show', g.paused);
  }
  function quitToMenu() {
    running = false; g = null;
    $('#result').classList.remove('show'); $('#pause').classList.remove('show');
    show('home');
  }

  function showResult() {
    const p = g.player, ch = p.ch, lines = [];
    let tro = 0, coins = 0;
    const res = g.result;
    if (g.mode.id === 'showdown') {
      tro = [0, 10, 7, 4, 1, -2, -4][g.rank] || 0;
      coins = [0, 40, 30, 20, 15, 10, 8][g.rank] || 8;
    } else {
      tro = res === 'win' ? 8 : res === 'draw' ? 0 : -4;
      coins = res === 'win' ? 30 : res === 'draw' ? 15 : 10;
    }
    lines.push(['Maç ödülü', `🪙 ${coins}`]);
    const kc = p.kills * 3;
    if (kc) { lines.push([`Yenilen rakip (${p.kills})`, `🪙 ${kc}`]); coins += kc; }
    let extra = 0;
    if (g.daily) {
      const info = dailyInfo(g.dailyDay);
      if (info.featured.id === ch.id) { extra += coins; lines.push(['Günün kahramanı ×2', `🪙 ${coins}`]); }
      if (save.daily.day === g.dailyDay) {
        save.daily.played++;
        if (res === 'win') {
          save.daily.wins++;
          if (!save.daily.firstWin) {
            save.daily.firstWin = true;
            save.streak = save.lastDailyWinDay === g.dailyDay - 1 ? save.streak + 1 : 1;
            save.lastDailyWinDay = g.dailyDay;
            const sb = 100 + 20 * Math.min(save.streak - 1, 6);
            extra += sb; lines.push([`Günün ilk zaferi (seri: ${save.streak} gün 🔥)`, `🪙 ${sb}`]);
          }
          if (save.daily.wins >= 3 && !save.daily.chest) { save.daily.chest = true; extra += 250; lines.push(['🎁 Günlük sandık açıldı!', '🪙 250']); }
        }
      }
    }
    coins += extra;
    const before = save.trophies[ch.id] || 0;
    save.trophies[ch.id] = Math.max(0, before + tro);
    save.coins += coins;
    persist();
    const title = g.mode.id === 'showdown' ? (g.rank === 1 ? '🏆 ŞAMPİYON!' : `#${g.rank}. SIRA`) : res === 'win' ? '🏆 ZAFER!' : res === 'draw' ? '🤝 BERABERE' : '💀 YENİLGİ';
    $('#result-title').textContent = title;
    $('#result-title').className = 'result-title ' + (res === 'win' ? 'win' : res === 'draw' ? 'draw' : 'lose');
    $('#result-char').textContent = `${ch.emoji} ${ch.name}  ·  🏆 ${before} → ${save.trophies[ch.id]} (${tro >= 0 ? '+' : ''}${save.trophies[ch.id] - before})`;
    $('#result-lines').innerHTML = lines.map(([a, b]) => `<div class="line"><span>${a}</span><b>${b}</b></div>`).join('') +
      `<div class="line total"><span>Toplam</span><b>🪙 ${coins}</b></div>`;
    $('#result').classList.add('show');
  }

  // ------------------------------------------------------------- ANA MENÜ
  function renderHome() {
    ensureDailyState();
    const today = dayIndex(), info = dailyInfo(today);
    $('#ui-coins').textContent = `🪙 ${save.coins}`;
    $('#ui-trophies').textContent = `🏆 ${totalTrophies()}`;
    const sel = CHARACTERS.find((c) => c.id === save.selected) || CHARACTERS[0];
    if (!isPlayable(sel)) save.selected = save.unlocked[0];
    const cur = CHARACTERS.find((c) => c.id === save.selected);
    $('#hero').innerHTML = `<div class="hero-emoji" style="--c:${cur.color}">${cur.emoji}</div>
      <div class="hero-name">${cur.name}</div><div class="hero-role">${cur.role}</div>
      <div class="hero-tro">🏆 ${save.trophies[cur.id] || 0}</div>
      <button class="btn small" id="btn-chars">Karakter Değiştir</button>`;
    $('#btn-chars').onclick = () => show('chars');
    const dd = save.daily;
    const dateStr = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
    $('#daily').innerHTML = `
      <div class="daily-label">🔥 GÜNÜN MİNİ'Sİ <span class="date">${dateStr}</span></div>
      <div class="daily-title">${info.mode.emoji} ${info.title}</div>
      <div class="daily-desc">${info.mode.desc}</div>
      <div class="chips">
        <div class="chip mod">${info.mod.emoji} <b>${info.mod.name}</b> — ${info.mod.desc}</div>
        <div class="chip feat">${info.featured.emoji} Günün kahramanı: <b>${info.featured.name}</b> — bugün ücretsiz, ×2 altın!</div>
      </div>
      <div class="progress"><div class="bar"><div style="width:${Math.min(1, dd.wins / 3) * 100}%"></div></div>
        <span>${Math.min(dd.wins, 3)}/3 zafer ${dd.chest ? '· 🎁 sandık alındı' : '· 3 zaferde 🎁 sandık'}</span></div>
      <div class="daily-foot"><span>${dd.firstWin ? '✅ Günün ilk zaferi alındı' : '⭐ İlk zafer: +100 🪙'} · Seri: ${save.streak} 🔥</span>
        <span class="countdown">Yeni mini: <b id="countdown"></b></span></div>
      <button class="btn play" id="btn-daily">OYNA ▶</button>`;
    $('#btn-daily').onclick = () => startMatch({ mode: info.mode.id, mod: info.mod.id, char: save.selected, seed: info.seed, daily: true, dailyDay: today });
    $('#mode-list').innerHTML = MODES.map((m) => `<button class="mode-btn" data-m="${m.id}"><span class="me">${m.emoji}</span><span class="mn">${m.name}</span></button>`).join('');
    document.querySelectorAll('.mode-btn').forEach((b) => (b.onclick = () => startMatch({ mode: b.dataset.m, mod: null, char: save.selected, seed: (Math.random() * 2 ** 32) >>> 0, daily: false })));
    let hist = '';
    hist += `<div class="hist next"><span class="hd">Yarın</span><span>❓ Sürpriz mini</span></div>`;
    for (let i = 1; i <= 6; i++) {
      const d = dailyInfo(today - i), dt = dateOfDay(today - i).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
      hist += `<div class="hist"><span class="hd">${dt}</span><span>${d.mode.emoji} ${d.title}</span></div>`;
    }
    $('#history').innerHTML = hist;
    $('#btn-sound').textContent = save.sound ? '🔊' : '🔇';
    tickCountdown();
    persist();
  }
  function tickCountdown() {
    const el = $('#countdown');
    if (!el) return;
    const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const s = Math.floor((next - now) / 1000);
    el.textContent = `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  let shownDay = dayIndex();
  setInterval(() => {
    if (!$('#screen-home').classList.contains('active')) return;
    if (dayIndex() !== shownDay) { shownDay = dayIndex(); renderHome(); } else tickCountdown();
  }, 1000);

  function stars(v, max) { const n = Math.round((v / max) * 5); return '★'.repeat(n) + '☆'.repeat(5 - n); }
  function renderChars() {
    const featured = dailyInfo(dayIndex()).featured.id;
    $('#chars-coins').textContent = `🪙 ${save.coins}`;
    $('#char-grid').innerHTML = CHARACTERS.map((c) => {
      const owned = save.unlocked.includes(c.id), playable = isPlayable(c), selected = save.selected === c.id;
      const btn = selected ? `<button class="btn small sel" disabled>Seçili ✔</button>`
        : playable ? `<button class="btn small" data-sel="${c.id}">Seç</button>`
        : `<button class="btn small buy" data-buy="${c.id}" ${save.coins < c.price ? 'disabled' : ''}>🔓 ${c.price} 🪙</button>`;
      return `<div class="char-card ${selected ? 'selected' : ''} ${playable ? '' : 'locked'}">
        ${c.id === featured ? '<div class="badge">Bugün ücretsiz</div>' : ''}
        <div class="cc-top"><div class="cc-emoji" style="--c:${c.color}">${c.emoji}</div>
          <div><div class="cc-name">${c.name}</div><div class="cc-role">${c.role}</div><div class="cc-tro">🏆 ${save.trophies[c.id] || 0}</div></div></div>
        <div class="cc-stats"><span>❤️ ${c.hp}</span><span>👟 ${stars(c.speed - 150, 110)}</span><span>🎯 ${stars(c.attack.range, 760)}</span></div>
        <div class="cc-skill"><b>${c.attackName}:</b> ${c.attackDesc}</div>
        <div class="cc-skill sup"><b>⭐ ${c.superName}:</b> ${c.superDesc}</div>
        ${owned || c.id !== featured ? '' : `<div class="cc-note">Kalıcı açmak için: ${c.price} 🪙 <button class="link" data-buy="${c.id}" ${save.coins < c.price ? 'disabled' : ''}>Satın al</button></div>`}
        ${btn}</div>`;
    }).join('');
    document.querySelectorAll('[data-sel]').forEach((b) => (b.onclick = () => { save.selected = b.dataset.sel; persist(); renderChars(); }));
    document.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => {
      const c = CHARACTERS.find((x) => x.id === b.dataset.buy);
      if (save.coins >= c.price && !save.unlocked.includes(c.id)) { save.coins -= c.price; save.unlocked.push(c.id); save.selected = c.id; persist(); sfx('win'); renderChars(); }
    }));
  }

  // butonlar
  $('#btn-back').onclick = () => show('home');
  $('#btn-pause').onclick = () => togglePause(true);
  $('#btn-resume').onclick = () => togglePause(false);
  $('#btn-quit').onclick = () => quitToMenu();
  $('#btn-again').onclick = () => {
    const o = { mode: g.mode.id, mod: g.mod ? g.mod.id : null, char: save.selected, seed: g.daily ? g.seed : (Math.random() * 2 ** 32) >>> 0, daily: g.daily, dailyDay: g.dailyDay };
    if (g.daily && o.dailyDay !== dayIndex()) { quitToMenu(); return; }
    startMatch(o);
  };
  $('#btn-menu').onclick = () => quitToMenu();
  $('#btn-sound').onclick = () => { save.sound = !save.sound; persist(); $('#btn-sound').textContent = save.sound ? '🔊' : '🔇'; };
  $('#btn-help').onclick = () => $('#help').classList.add('show');
  $('#btn-help-close').onclick = () => $('#help').classList.remove('show');
  document.addEventListener('visibilitychange', () => { if (document.hidden && g && running && !g.over) togglePause(true); });

  // Android geri tuşu (APK sarmalayıcıdan çağrılır)
  window.kaosBack = function () {
    if ($('#help').classList.contains('show')) { $('#help').classList.remove('show'); return true; }
    if ($('#screen-game').classList.contains('active')) {
      if (g && !g.over) { togglePause(); return true; }
      quitToMenu(); return true;
    }
    if ($('#screen-chars').classList.contains('active')) { show('home'); return true; }
    return false;
  };

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  // test kancası
  window.__kaos = {
    get g() { return g; }, dailyInfo, dayIndex, startMatch, save: () => save,
    set auto(v) { autoPlay = v; },
    sim(sec) { for (let i = 0; i < sec * 60 && g && !g.resultShown; i++) step(1 / 60); return g && { over: g.over, result: g.result, time: g.time, rank: g.rank, score: g.score, wave: g.wave }; },
  };

  show('home');
})();
