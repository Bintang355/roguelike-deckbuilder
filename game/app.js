/* Emberfall Spire — a roguelike deckbuilder.
 * You are Wren, the Lantern-Keeper, climbing the Ashen Spire to relight the Beacon.
 * Deck, hand, energy, enemy intents, a branching map of rooms, and a boss at the top.
 * Original game: own names, art, and rules. No network requests, no assets.
 * Play with mouse and keyboard (1-7 play a card, Space/E ends the turn, D views the deck).
 */
'use strict';

/* ---------- utils ---------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clone = (o) => JSON.parse(JSON.stringify(o));

/** mulberry32 — small deterministic PRNG so runs and screenshots reproduce. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function pick(arr, rng) { return arr[Math.floor(rng() * arr.length)]; }

/* ---------- tiny inline SVG art (all original, drawn here) ---------- */
function svgWrap(inner, vb) {
  return `<svg viewBox="0 0 ${vb || 64} 64" width="64" height="64" aria-hidden="true">${inner}</svg>`;
}
/** Enemy portraits, one per creature. */
const ENEMY_ART = {
  imp: svgWrap(`<path d="M14 44 Q10 24 32 18 Q54 24 50 44 Q46 56 32 56 Q18 56 14 44Z" fill="#e8703a"/>
    <path d="M18 24 L12 8 L26 18Z" fill="#c24e1e"/><path d="M46 24 L52 8 L38 18Z" fill="#c24e1e"/>
    <circle cx="24" cy="36" r="4" fill="#fff"/><circle cx="40" cy="36" r="4" fill="#fff"/>
    <circle cx="24" cy="36" r="2" fill="#1a0d06"/><circle cx="40" cy="36" r="2" fill="#1a0d06"/>
    <path d="M26 46 Q32 51 38 46" stroke="#7a2a10" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M30 20 Q32 12 34 20" stroke="#ffb347" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  wolf: svgWrap(`<path d="M16 20 L10 4 L28 14Z" fill="#8a94a6"/><path d="M48 20 L54 4 L36 14Z" fill="#8a94a6"/>
    <path d="M12 34 Q12 16 32 14 Q52 16 52 34 L46 52 L32 58 L18 52Z" fill="#6b7484"/>
    <path d="M24 40 L32 34 L40 40 L38 50 L32 54 L26 50Z" fill="#3c4250"/>
    <circle cx="23" cy="32" r="3.4" fill="#ffd76a"/><circle cx="41" cy="32" r="3.4" fill="#ffd76a"/>
    <circle cx="23" cy="32" r="1.6" fill="#14100c"/><circle cx="41" cy="32" r="1.6" fill="#14100c"/>
    <path d="M18 22 L26 26 M46 22 L38 26" stroke="#3c4250" stroke-width="2" stroke-linecap="round"/>`),
  knight: svgWrap(`<path d="M18 56 L18 30 Q18 14 32 12 Q46 14 46 30 L46 56Z" fill="#9aa7b8"/>
    <path d="M14 30 L50 30 L50 38 L14 38Z" fill="#5d6b7d"/>
    <path d="M20 34 L28 34 M36 34 L44 34" stroke="#1d2733" stroke-width="3" stroke-linecap="round"/>
    <path d="M32 12 L32 4 M32 4 L38 8 M32 4 L26 8" stroke="#e5484d" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M24 44 L40 44 L40 50 L24 50Z" fill="#5d6b7d"/>
    <circle cx="32" cy="24" r="3" fill="#ffd76a"/>`),
  wisp: svgWrap(`<path d="M32 8 Q48 8 48 26 Q48 38 40 44 L44 56 L36 48 L32 58 L28 48 L20 56 L24 44 Q16 38 16 26 Q16 8 32 8Z" fill="#8f7fd0" opacity="0.92"/>
    <circle cx="25" cy="26" r="4" fill="#e8f6ff"/><circle cx="39" cy="26" r="4" fill="#e8f6ff"/>
    <circle cx="25" cy="26" r="1.8" fill="#241a3d"/><circle cx="39" cy="26" r="1.8" fill="#241a3d"/>
    <path d="M28 36 Q32 39 36 36" stroke="#241a3d" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="32" cy="14" r="2.4" fill="#d9b8ff"/>`),
  brute: svgWrap(`<path d="M10 56 L12 30 Q14 16 32 14 Q50 16 52 30 L54 56Z" fill="#a8522e"/>
    <path d="M16 26 L8 16 L20 20Z" fill="#7a3a1c"/><path d="M48 26 L56 16 L44 20Z" fill="#7a3a1c"/>
    <path d="M20 18 L16 6 L28 14Z" fill="#c98a4a"/><path d="M44 18 L48 6 L36 14Z" fill="#c98a4a"/>
    <circle cx="24" cy="34" r="4" fill="#ffd76a"/><circle cx="40" cy="34" r="4" fill="#ffd76a"/>
    <path d="M24 46 L40 46" stroke="#4a1e08" stroke-width="4" stroke-linecap="round"/>
    <path d="M28 52 L36 52" stroke="#4a1e08" stroke-width="4" stroke-linecap="round"/>`),
  matriarch: svgWrap(`<path d="M20 56 L22 34 Q22 18 32 16 Q42 18 42 34 L44 56Z" fill="#7d5a8a"/>
    <path d="M22 14 L26 4 L30 12 L32 2 L34 12 L38 4 L42 14Z" fill="#ffd76a"/>
    <circle cx="25" cy="30" r="3.4" fill="#fff"/><circle cx="39" cy="30" r="3.4" fill="#fff"/>
    <circle cx="25" cy="30" r="1.6" fill="#241a3d"/><circle cx="39" cy="30" r="1.6" fill="#241a3d"/>
    <path d="M27 40 Q32 44 37 40" stroke="#2c1e33" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M18 56 Q32 48 46 56" stroke="#ffd76a" stroke-width="2.5" fill="none"/>`),
  king: svgWrap(`<path d="M16 56 L18 32 Q18 18 32 16 Q46 18 46 32 L48 56Z" fill="#3a3f52"/>
    <path d="M18 16 L22 4 L27 12 L32 2 L37 12 L42 4 L46 16Z" fill="#ffd76a"/>
    <circle cx="32" cy="10" r="2.4" fill="#e5484d"/><circle cx="22" cy="10" r="2" fill="#5fb4d9"/><circle cx="42" cy="10" r="2" fill="#5fc97e"/>
    <circle cx="25" cy="32" r="3.6" fill="#ff6b5e"/><circle cx="39" cy="32" r="3.6" fill="#ff6b5e"/>
    <path d="M26 44 Q32 48 38 44" stroke="#c9b8a3" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <path d="M48 40 L58 30 M58 30 L56 26 M58 30 L60 34" stroke="#ffd76a" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <circle cx="58" cy="28" r="3" fill="#ffb347"/>`),
  keeper: svgWrap(`<circle cx="32" cy="26" r="12" fill="#f3d9b0"/>
    <path d="M20 26 Q32 14 44 26 Q44 40 32 44 Q20 40 20 26Z" fill="#f3d9b0"/>
    <circle cx="27" cy="25" r="2" fill="#241505"/><circle cx="37" cy="25" r="2" fill="#241505"/>
    <path d="M28 33 Q32 36 36 33" stroke="#241505" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M18 56 Q18 40 32 38 Q46 40 46 56Z" fill="#7a4a22"/>
    <rect x="28" y="46" width="8" height="10" rx="2" fill="#ffb347"/>
    <circle cx="32" cy="51" r="3" fill="#fff2c0"/>`),
};
/** Small glyphs for cards and map nodes. */
function glyph(name, color) {
  const c = color || '#ffb347';
  const m = {
    flame: `<path d="M24 6 Q34 16 34 26 A10 10 0 1 1 14 26 Q14 20 19 16 Q18 22 22 24 Q21 14 24 6Z" fill="${c}"/>`,
    sword: `<path d="M10 38 L30 18 M30 18 L38 10 L40 12 L32 20 M30 18 L34 22 M12 40 L18 34 L22 38 L16 44Z" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
    shield: `<path d="M24 6 L40 12 L40 26 Q40 38 24 44 Q8 38 8 26 L8 12Z" fill="${c}"/>`,
    spark: `<path d="M24 4 L29 19 L44 24 L29 29 L24 44 L19 29 L4 24 L19 19Z" fill="${c}"/>`,
    wind: `<path d="M8 18 H34 Q42 18 42 24 Q42 30 34 30 H20 M8 28 H30 Q38 28 38 34 Q38 40 30 40 H16 M8 38 H18" stroke="${c}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
    drop: `<path d="M24 6 Q36 22 36 30 A12 12 0 1 1 12 30 Q12 22 24 6Z" fill="${c}"/>`,
    heart: `<path d="M24 42 Q8 30 8 19 Q8 9 17 9 Q22 9 24 14 Q26 9 31 9 Q40 9 40 19 Q40 30 24 42Z" fill="${c}"/>`,
    coin: `<circle cx="24" cy="24" r="17" fill="${c}"/><circle cx="24" cy="24" r="11" fill="none" stroke="#7a5a10" stroke-width="2.5"/><path d="M24 16 L24 32 M19 20 Q24 16 29 20 M19 28 Q24 32 29 28" stroke="#7a5a10" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
    bolt: `<path d="M28 4 L12 28 L22 28 L18 44 L36 20 L25 20Z" fill="${c}"/>`,
    skull: `<circle cx="24" cy="22" r="15" fill="${c}"/><rect x="17" y="32" width="14" height="9" rx="2" fill="${c}"/><circle cx="18" cy="21" r="3" fill="#241505"/><circle cx="30" cy="21" r="3" fill="#241505"/><path d="M22 32 L22 38 M26 32 L26 38" stroke="#241505" stroke-width="2"/>`,
    chest: `<rect x="8" y="20" width="32" height="20" rx="3" fill="${c}"/><path d="M8 26 Q8 12 24 12 Q40 12 40 26Z" fill="${c}"/><rect x="20" y="24" width="8" height="8" rx="1.5" fill="#7a5a10"/>`,
    star: `<path d="M24 5 L29 19 L44 20 L32 29 L36 44 L24 36 L12 44 L16 29 L4 20 L19 19Z" fill="${c}"/>`,
    question: `<text x="24" y="36" font-size="30" font-weight="900" text-anchor="middle" fill="${c}">?</text>`,
    rest: `<path d="M14 34 Q14 20 24 20 Q34 20 34 34 L34 40 L14 40Z" fill="${c}"/><path d="M24 20 L24 12 M18 14 L24 10 L30 14" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true">${m[name] || m.spark}</svg>`;
}
function intentIcon(kind) {
  const p = {
    atk: `<svg viewBox="0 0 24 24" width="14" height="14"><path d="M4 20 L16 8 M16 8 L20 4 L21 5 L17 9 M16 8 L18 10 M6 21 L10 17 L12 19 L8 22Z" stroke="#ff9d8a" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`,
    def: `<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 3 L19 6 L19 12 Q19 18 12 21 Q5 18 5 12 L5 6Z" fill="#9fd3f5"/></svg>`,
    buff: `<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2 L14 9 L21 10 L15 14 L17 21 L12 17 L7 21 L9 14 L3 10 L10 9Z" fill="#d9b8ff"/></svg>`,
    debuff: `<svg viewBox="0 0 24 24" width="14" height="14"><circle cx="12" cy="12" r="9" fill="#c8f7a5"/><circle cx="9" cy="11" r="1.6" fill="#241505"/><circle cx="15" cy="11" r="1.6" fill="#241505"/><path d="M8 16 Q12 18 16 16" stroke="#241505" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`,
  };
  return p[kind] || p.atk;
}

/* ---------- cards ---------- */
/* type: attack | skill | power. up: upgraded effect. text is generated from the numbers. */
const CARDS = {
  spark:   { name: 'Spark Cut',   type: 'attack', cost: 1, glyph: 'sword',  dmg: 6,  upDmg: 9,  text: 'Deal 6 damage.' },
  coal:    { name: 'Coal Toss',   type: 'attack', cost: 1, glyph: 'spark',  dmg: 4,  upDmg: 6,  text: 'Deal 4 damage. Draw 1 card.' },
  lash:    { name: 'Ember Lash',  type: 'attack', cost: 1, glyph: 'flame',  dmg: 7,  upDmg: 10, burn: 2, upBurn: 3, text: 'Deal 7 damage. Apply 2 Burn.' },
  flare:   { name: 'Flare Burst', type: 'attack', cost: 2, glyph: 'flame',  dmg: 11, upDmg: 15, burn: 3, upBurn: 4, text: 'Deal 11 damage. Apply 3 Burn.' },
  slam:    { name: 'Cinder Slam', type: 'attack', cost: 2, glyph: 'bolt',   dmg: 13, upDmg: 17, text: 'Deal 13 damage.' },
  kindled: { name: 'Kindled Edge',type: 'attack', cost: 1, glyph: 'flame',  dmg: 5,  upDmg: 8,  text: 'Deal 5 damage. +4 if the enemy is Burning.' },
  wildfire:{ name: 'Wildfire',    type: 'attack', cost: 3, glyph: 'flame',  dmg: 6,  upDmg: 9,  burn: 3, upBurn: 4, all: true, text: 'Deal 6 damage and apply 3 Burn to ALL enemies.' },
  guard:   { name: 'Cinder Guard',type: 'skill',  cost: 1, glyph: 'shield', block: 5, upBlock: 8, text: 'Gain 5 Block.' },
  veil:    { name: 'Ash Veil',    type: 'skill',  cost: 2, glyph: 'shield', block: 10, upBlock: 14, text: 'Gain 10 Block.' },
  smoke:   { name: 'Smoke Step',  type: 'skill',  cost: 1, glyph: 'wind',   block: 4, upBlock: 6, draw: 1, text: 'Gain 4 Block. Draw 1 card.' },
  stoke:   { name: 'Stoke',       type: 'skill',  cost: 1, glyph: 'spark',  energy: 2, upEnergy: 3, text: 'Gain 2 Energy.' },
  mend:    { name: 'Second Wind', type: 'skill',  cost: 1, glyph: 'heart',  heal: 5, upHeal: 8, text: 'Heal 5 HP.' },
  focus:   { name: 'Focus Flame', type: 'skill',  cost: 1, glyph: 'spark',  str: 2, upStr: 3, text: 'Gain 2 Strength.' },
  quench:  { name: 'Quench',      type: 'skill',  cost: 1, glyph: 'drop',   block: 7, upBlock: 10, cleanse: true, text: 'Gain 7 Block. Remove Weak and Vulnerable.' },
  bank:    { name: 'Bank Embers', type: 'skill',  cost: 1, glyph: 'coin',   block: 8, upBlock: 11, text: 'Gain 8 Block.' },
  heart:   { name: 'Burning Heart', type: 'power', cost: 2, glyph: 'flame', power: 'heart', text: 'At the start of your turn, apply 2 Burn to all enemies.' },
  hearth:  { name: 'Iron Hearth', type: 'power', cost: 2, glyph: 'shield', power: 'hearth', text: 'At the start of your turn, gain 5 Block.' },
  aura:    { name: 'Ember Aura',  type: 'power', cost: 1, glyph: 'spark',  power: 'aura', text: 'When you play an Attack, apply 1 Burn to a random enemy.' },
  pact:    { name: 'Pyre Pact',   type: 'power', cost: 2, glyph: 'bolt',   power: 'pact', text: 'Gain 1 Energy at the start of each turn.' },
};
const STARTER_DECK = ['spark', 'spark', 'spark', 'spark', 'guard', 'guard', 'guard', 'coal', 'coal', 'lash'];
const CARD_POOL = Object.keys(CARDS); // every card can show up as a reward

function cardDef(inst) { return CARDS[inst.id]; }
function cardName(inst) { return cardDef(inst).name + (inst.up ? '+' : ''); }
function cardText(inst) {
  const d = cardDef(inst);
  if (!inst.up) return d.text;
  return d.text
    .replace(/\d+ damage/g, (m) => `${(d.upDmg ?? d.dmg)} damage`)
    .replace(/Gain 5 Block/, 'Gain 8 Block').replace(/Gain 10 Block/, 'Gain 14 Block')
    .replace(/Gain 4 Block/, 'Gain 6 Block').replace(/Gain 7 Block/, 'Gain 10 Block')
    .replace(/Gain 8 Block/, 'Gain 11 Block')
    .replace(/Heal 5 HP/, 'Heal 8 HP').replace(/Gain 2 Strength/, 'Gain 3 Strength')
    .replace(/Gain 2 Energy/, 'Gain 3 Energy')
    .replace(/Apply 2 Burn/, 'Apply 3 Burn').replace(/Apply 3 Burn/g, 'Apply 4 Burn');
}
function upgraded(inst) { return { id: inst.id, up: true }; }

/* ---------- enemies ---------- */
/* moves: [kind, value, extra] — kind: atk | atkMulti | block | buff | debuff */
const ENEMIES = {
  imp:   { name: 'Cinder Imp',   art: 'imp',   hp: [22, 28], moves: [['atk', 5], ['atk', 7], ['buff', 2]], gold: [8, 14] },
  wisp:  { name: 'Gloom Wisp',   art: 'wisp',  hp: [18, 22], moves: [['atk', 4, 'vuln'], ['atk', 6], ['debuff', 'weak']], gold: [8, 14] },
  wolf:  { name: 'Ash Wolf',     art: 'wolf',  hp: [28, 34], moves: [['atk', 6], ['atk', 8, 'weak'], ['buff', 3]], gold: [10, 16] },
  knight:{ name: 'Ember Knight', art: 'knight',hp: [38, 46], moves: [['atk', 9], ['block', 10], ['atk', 12]], gold: [12, 18] },
  brute: { name: 'Cinder Brute', art: 'brute', hp: [58, 64], elite: true, moves: [['atk', 11], ['atkMulti', 7, 2], ['buff', 4], ['atk', 16]], gold: [24, 32] },
  matriarch: { name: 'Ash Matriarch', art: 'matriarch', hp: [52, 58], elite: true, moves: [['atk', 10], ['block', 12], ['atk', 14], ['debuff', 'vuln']], gold: [24, 32] },
  king:  { name: 'The Hollow King', art: 'king', hp: [88, 95], boss: true, moves: [['atk', 12], ['atkMulti', 8, 2], ['debuff', 'curse'], ['block', 14, 'atk8'], ['atk', 16]], gold: [0, 0] },
};
function makeEnemy(id, rng, scale) {
  const d = ENEMIES[id];
  const hp = Math.round((d.hp[0] + rng() * (d.hp[1] - d.hp[0])) * (scale || 1));
  return { id, name: d.name, art: d.art, hp, maxHp: hp, block: 0, str: 0, burn: 0, weak: 0, vuln: 0, intent: null, dead: false, elite: !!d.elite, boss: !!d.boss };
}
function rollIntent(e, rng) {
  const d = ENEMIES[e.id];
  let mv = pick(d.moves, rng);
  if (e.lastMove && mv[0] === e.lastMove[0] && mv[1] === e.lastMove[1] && d.moves.length > 1) {
    mv = pick(d.moves.filter((m) => m !== e.lastMove), rng);
  }
  e.intent = { kind: mv[0], value: mv[1], extra: mv[2] || null };
  e.lastMove = mv;
}
function intentLabel(e) {
  const it = e.intent;
  if (!it) return { kind: 'atk', text: '…' };
  if (it.kind === 'atk') return { kind: 'atk', text: `Attack ${it.value + e.str}` };
  if (it.kind === 'atkMulti') return { kind: 'atk', text: `Attack ${it.value + e.str} × ${it.extra}` };
  if (it.kind === 'block') return { kind: 'def', text: it.extra ? `Block ${it.value} + Hit ${it.extra.replace('atk', '')}` : `Block ${it.value}` };
  if (it.kind === 'buff') return { kind: 'buff', text: `+${it.value} Strength` };
  if (it.kind === 'debuff') {
    if (it.value === 'weak') return { kind: 'debuff', text: 'Apply Weak' };
    if (it.value === 'vuln') return { kind: 'debuff', text: 'Apply Vulnerable' };
    return { kind: 'debuff', text: 'Curse: Weak + Vulnerable' };
  }
  return { kind: 'atk', text: '…' };
}

/* encounters by floor (1-9), before the boss */
function encounterFor(floor, rng) {
  if (floor <= 2) return pick([['imp'], ['imp', 'imp'], ['wisp'], ['imp', 'wisp']], rng);
  if (floor <= 4) return pick([['wolf'], ['imp', 'wolf'], ['wisp', 'wolf'], ['imp', 'imp', 'wisp']], rng);
  if (floor <= 6) return pick([['knight'], ['wolf', 'wolf'], ['imp', 'knight'], ['wisp', 'knight']], rng);
  return pick([['knight', 'wolf'], ['knight', 'imp', 'wisp'], ['wolf', 'wolf', 'imp'], ['knight', 'knight']], rng);
}
function eliteFor(rng) { return pick([['brute'], ['matriarch']], rng); }

/* ---------- relics ---------- */
const RELICS = {
  charm:   { name: 'Ember Charm',    glyph: 'flame', text: 'Start each combat with 4 Block.' },
  lantern: { name: 'Cracked Lantern',glyph: 'spark', text: 'Heal 6 HP after each combat.' },
  whet:    { name: 'Whetstone',      glyph: 'sword', text: 'Your Attacks deal +2 damage.' },
  feather: { name: 'Cinder Feather', glyph: 'wind',  text: 'Gain 1 Energy on the first turn of combat.' },
  idol:    { name: 'Heartwood Idol', glyph: 'heart', text: '+8 Max HP. Heal 8 HP now.' },
  coinpurse:{ name: 'Coal Purse',    glyph: 'coin',  text: 'Gain 60 Gold now.' },
};
const RELIC_GLYPH = { charm: 'flame', lantern: 'spark', whet: 'sword', feather: 'wind', idol: 'heart', coinpurse: 'coin' };

/* ---------- events ---------- */
const EVENTS = [
  { id: 'tinker', title: 'The Wandering Tinker', art: 'coin',
    text: 'A soot-covered tinker waves you over. "Relics, fresh from the lower floors. One only — my prices are honest, mostly."',
    options: [
      { label: 'Buy a relic — 35 gold', sub: 'Gain a random relic.', need: (r) => r.gold >= 35, apply: (r) => { r.gold -= 35; return gainRelic(r, 'random'); } },
      { label: 'Leave', sub: 'Keep walking.', apply: () => 'You leave the tinker to his wares.' },
    ] },
  { id: 'shrine', title: 'Ember Shrine', art: 'flame',
    text: 'A small shrine glows in a hollow of the wall. An offering bowl sits before it, still warm.',
    options: [
      { label: 'Offer blood — lose 6 HP', sub: 'Upgrade a random card in your deck.', need: (r) => r.hp > 7, apply: (r) => { r.hp -= 6; return upgradeRandomCard(r); } },
      { label: 'Pray quietly', sub: 'Heal 8 HP.', apply: (r) => { r.hp = Math.min(r.maxHp, r.hp + 8); return 'The shrine hums. You feel steadier (+8 HP).'; } },
    ] },
  { id: 'well', title: 'The Old Well', art: 'drop',
    text: 'A well, black as ink, with a bucket on a frayed rope. Something glints far below.',
    options: [
      { label: 'Drink deep', sub: 'Heal 10 HP.', apply: (r) => { r.hp = Math.min(r.maxHp, r.hp + 10); return 'Cold, clean water. You heal 10 HP.'; } },
      { label: 'Toss in a coin — 15 gold', sub: '+4 Max HP.', need: (r) => r.gold >= 15, apply: (r) => { r.gold -= 15; r.maxHp += 4; r.hp += 4; return 'The well ripples gold. Your heart feels sturdier (+4 Max HP).'; } },
    ] },
];
function gainRelic(run, which) {
  const owned = new Set(run.relics);
  const pool = Object.keys(RELICS).filter((id) => !owned.has(id));
  const id = which === 'random' ? (pool.length ? pick(pool, run.rng) : 'coinpurse') : which;
  if (!run.relics.includes(id)) run.relics.push(id);
  if (id === 'idol') { run.maxHp += 8; run.hp = Math.min(run.maxHp, run.hp + 8); }
  if (id === 'coinpurse') run.gold += 60;
  return `Gained relic: ${RELICS[id].name} — ${RELICS[id].text}`;
}
function upgradeRandomCard(run) {
  const idxs = run.deck.map((c, i) => (c.up ? -1 : i)).filter((i) => i >= 0);
  if (!idxs.length) { run.gold += 20; return 'Every card is already honed. You pocket 20 gold instead.'; }
  const i = pick(idxs, run.rng);
  run.deck[i] = upgraded(run.deck[i]);
  return `Upgraded ${cardName(run.deck[i])}. Its edge burns brighter.`;
}

/* ---------- map ---------- */
/* 10 rows of rooms; row 10 is the boss. Each node: {id, row, col, x, y, type, next:[ids]} */
const NODE_ICON = { combat: 'sword', elite: 'skull', rest: 'rest', shop: 'coin', event: 'question', treasure: 'chest', boss: 'skull' };
const NODE_LABEL = { combat: 'Fight', elite: 'Elite', rest: 'Rest', shop: 'Shop', event: 'Event', treasure: 'Treasure', boss: 'BOSS' };
function genMap(rng) {
  const rows = [];
  const rowType = (row, col) => {
    if (row === 10) return 'boss';
    if (row === 1 || row === 2 || row === 3) return 'combat';
    if (row === 4) return rng() < 0.55 ? 'rest' : 'shop';
    if (row === 5) return 'elite';
    if (row === 6 || row === 7) return rng() < 0.7 ? 'combat' : 'event';
    if (row === 8) return pick(['rest', 'shop', 'treasure'], rng);
    return rng() < 0.5 ? 'elite' : 'combat'; // row 9
  };
  for (let row = 1; row <= 10; row++) {
    const count = row === 10 ? 1 : 3;
    const nodes = [];
    for (let col = 0; col < count; col++) {
      const x = count === 1 ? 50 : 16 + col * 34 + (rng() * 8 - 4);
      nodes.push({ id: `r${row}c${col}`, row, col, x, y: 92 - (row - 1) * 9.3, type: rowType(row, col), next: [] });
    }
    rows.push(nodes);
  }
  // connect each node to 1-2 nearest nodes in the next row
  for (let r = 0; r < rows.length - 1; r++) {
    for (const n of rows[r]) {
      const next = rows[r + 1];
      const sorted = [...next].sort((a, b) => Math.abs(a.x - n.x) - Math.abs(b.x - n.x));
      n.next.push(sorted[0].id);
      if (next.length > 1 && rng() < 0.55) n.next.push(sorted[1].id);
    }
  }
  // every node in a row must be reachable from the row above
  for (let r = 1; r < rows.length; r++) {
    for (const n of rows[r]) {
      const hasIn = rows[r - 1].some((p) => p.next.includes(n.id));
      if (!hasIn) rows[r - 1][Math.floor(rng() * rows[r - 1].length)].next.push(n.id);
    }
  }
  return rows;
}
function nodeById(run, id) {
  for (const row of run.map) for (const n of row) if (n.id === id) return n;
  return null;
}

/* ---------- state ---------- */
let S = null; // { screen, run, combat, reward, shop, event, over, selected, muted, seed }
let toastTimer = null;

function newState(seed) {
  return { screen: 'title', run: null, combat: null, reward: null, shop: null, event: null, over: null, selected: 0, muted: false, seed: seed || (Date.now() % 2147483647) };
}
function newRun(seed) {
  const rng = mulberry32(seed);
  const run = {
    seed, rng, hp: 70, maxHp: 70, gold: 99, floor: 0,
    deck: STARTER_DECK.map((id) => ({ id, up: false })),
    relics: [], map: genMap(rng), nodeId: null, currentRow: 0,
    kills: 0, cardsPlayed: 0, turnsTaken: 0, roomsCleared: 0, startedAt: Date.now(),
  };
  return run;
}
function hasRelic(run, id) { return run.relics.includes(id); }
function energyMax(run) { return 3; }

/* ---------- combat engine ---------- */
function startCombat(run, encounterIds, opts) {
  const rng = run.rng;
  const scale = 1 + (run.floor - 1) * 0.03;
  const enemies = encounterIds.map((id) => makeEnemy(id, rng, scale));
  for (const e of enemies) rollIntent(e, rng);
  const c = {
    enemies, hand: [], drawPile: shuffle(run.deck.map((x) => ({ ...x })), rng),
    discardPile: [], exhaustPile: [], energy: 0, turn: 0, block: 0,
    weak: 0, vuln: 0, powers: { heart: 0, hearth: 0, aura: 0, pact: 0 },
    boss: !!(opts && opts.boss), over: false, won: false, log: [],
  };
  S.combat = c;
  S.screen = 'combat';
  S.selected = 0;
  if (hasRelic(run, 'charm')) c.block += 4;
  startPlayerTurn(run, c, true);
  render();
}
function startPlayerTurn(run, c, first) {
  c.turn++;
  c.block = 0;
  c.energy = energyMax(run) + c.powers.pact + (first && hasRelic(run, 'feather') ? 1 : 0);
  if (c.powers.heart) for (const e of c.enemies) if (!e.dead) applyBurn(e, c.powers.heart * 2);
  if (c.powers.hearth) c.block += c.powers.hearth * 5;
  drawCards(c, 5, run);
  render();
}
function drawCards(c, n, run) {
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discardPile.length) return;
      c.drawPile = shuffle(c.discardPile, run.rng);
      c.discardPile = [];
    }
    c.hand.push(c.drawPile.pop());
  }
}
function applyBurn(e, n) { e.burn += n; }
function damageDealt(attacker, base, target) {
  let d = base + (attacker.str || 0);
  if (attacker.weak) d = Math.floor(d * 0.75);
  if (target.vuln) d = Math.floor(d * 1.5);
  return Math.max(0, d);
}
function dealDamageToEnemy(c, e, raw, source) {
  let d = raw;
  if (e.block > 0) { const absorbed = Math.min(e.block, d); e.block -= absorbed; d -= absorbed; }
  if (d > 0) { e.hp -= d; floatText(e, `-${d}`, ''); }
  else floatText(e, 'Blocked', 'block');
  if (e.hp <= 0 && !e.dead) { e.hp = 0; e.dead = true; S.run.kills++; }
  return d;
}
function dealDamageToPlayer(run, c, raw) {
  let d = raw;
  if (c.block > 0) { const absorbed = Math.min(c.block, d); c.block -= absorbed; d -= absorbed; }
  if (d > 0) { run.hp -= d; floatText(null, `-${d}`, ''); }
  else floatText(null, 'Blocked', 'block');
  if (run.hp <= 0) { run.hp = 0; endCombat(run, c, false); }
}
function tickBurnAtTurnStart(creature, isPlayer, run, c) {
  if (!creature.burn) return;
  const dmg = creature.burn;
  creature.burn = Math.max(0, creature.burn - 1);
  if (isPlayer) {
    run.hp -= dmg; floatText(null, `Burn -${dmg}`, '');
    if (run.hp <= 0) { run.hp = 0; endCombat(run, c, false); }
  } else {
    creature.hp -= dmg; floatText(creature, `Burn -${dmg}`, '');
    if (creature.hp <= 0 && !creature.dead) { creature.hp = 0; creature.dead = true; S.run.kills++; }
  }
}
function canPlay(run, c, inst) {
  return inst && c.energy >= cardDef(inst).cost;
}
function playCard(handIndex, targetIndex) {
  const run = S.run, c = S.combat;
  if (!c || c.over || S.screen !== 'combat') return;
  const inst = c.hand[handIndex];
  if (!inst) return;
  const d = cardDef(inst);
  if (c.energy < d.cost) { toast('Not enough energy.'); return; }
  const alive = c.enemies.filter((e) => !e.dead);
  if (!alive.length) return;
  let target = c.enemies[targetIndex ?? S.selected];
  if (!target || target.dead) target = alive[0];
  const up = inst.up;
  const dmg = d.dmg ? (up ? d.upDmg : d.dmg) : 0;
  const burn = d.burn ? (up ? d.upBurn : d.burn) : 0;
  const block = d.block ? (up ? d.upBlock : d.block) : 0;
  const str = d.str ? (up ? d.upStr : d.str) : 0;
  const heal = d.heal ? (up ? d.upHeal : d.heal) : 0;
  const energyGain = d.energy ? (up ? d.upEnergy : d.energy) : 0;
  const draw = d.draw || 0;

  c.energy -= d.cost;
  c.hand.splice(handIndex, 1);
  run.cardsPlayed++;
  sfx(d.type === 'attack' ? 'hit' : d.type === 'power' ? 'power' : 'block');

  if (d.type === 'attack') {
    const w = hasRelic(run, 'whet') ? 2 : 0;
    const hits = d.all ? alive : [target];
    for (const e of hits) {
      let dealt = damageDealt({ str: c.str || 0, weak: c.weak }, dmg + w + (inst.id === 'kindled' && e.burn > 0 ? 4 : 0), e);
      dealDamageToEnemy(c, e, dealt, inst);
      if (burn) applyBurn(e, burn);
    }
    if (c.powers.aura) { const e = pick(alive.filter((x) => !x.dead), run.rng) || alive[0]; if (e && !e.dead) applyBurn(e, c.powers.aura); }
  } else if (d.type === 'skill') {
    if (block) { c.block += block; floatText(null, `+${block} Block`, 'block'); }
    if (str) { c.str = (c.str || 0) + str; }
    if (heal) { run.hp = Math.min(run.maxHp, run.hp + heal); floatText(null, `+${heal}`, 'heal'); }
    if (energyGain) c.energy += energyGain;
    if (d.cleanse) { c.weak = 0; c.vuln = 0; }
    if (draw) drawCards(c, draw, run);
  } else if (d.type === 'power') {
    c.powers[d.power] = (c.powers[d.power] || 0) + 1;
  }
  if (d.type !== 'power') c.discardPile.push(inst); else c.exhaustPile.push(inst);
  if (alive.every((e) => e.dead)) { endCombat(run, c, true); return; }
  render();
}
function endTurn() {
  const run = S.run, c = S.combat;
  if (!c || c.over || S.screen !== 'combat') return;
  run.turnsTaken++;
  c.discardPile.push(...c.hand); c.hand = [];
  // enemies act
  for (const e of c.enemies) {
    if (e.dead) continue;
    tickBurnAtTurnStart(e, false, run, c);
    if (e.dead) continue;
    e.block = 0;
    const it = e.intent;
    if (!it) continue;
    if (it.kind === 'atk') dealDamageToPlayer(run, c, damageDealt(e, it.value, { vuln: c.vuln }));
    else if (it.kind === 'atkMulti') { for (let i = 0; i < it.extra; i++) { dealDamageToPlayer(run, c, damageDealt(e, it.value, { vuln: c.vuln })); if (run.hp <= 0) break; } }
    else if (it.kind === 'block') { e.block += it.value; if (it.extra) dealDamageToPlayer(run, c, damageDealt(e, 8, { vuln: c.vuln })); }
    else if (it.kind === 'buff') e.str += it.value;
    else if (it.kind === 'debuff') {
      if (it.value === 'weak') c.weak += 2;
      else if (it.value === 'vuln') c.vuln += 2;
      else { c.weak += 2; c.vuln += 2; }
    }
    if (run.hp <= 0) break;
  }
  if (c.over) { render(); return; }
  // The last enemy can die to Burn during the enemy phase (or to any effect
  // outside playCard): the fight is won then, not on the next card played.
  if (c.enemies.length && c.enemies.every((e) => e.dead)) { endCombat(run, c, true); render(); return; }
  for (const e of c.enemies) if (!e.dead) rollIntent(e, run.rng);
  if (c.weak) c.weak = Math.max(0, c.weak - 1);
  if (c.vuln) c.vuln = Math.max(0, c.vuln - 1);
  tickBurnAtTurnStart({ burn: 0 }, true, run, c); // player has no burn source; kept for symmetry
  startPlayerTurn(run, c, false);
}
function endCombat(run, c, won) {
  if (c.over) return;
  clearFloats();
  c.over = true; c.won = won;
  run.roomsCleared++;
  if (!won) { showOver(false); return; }
  if (hasRelic(run, 'lantern')) run.hp = Math.min(run.maxHp, run.hp + 6);
  const goldGain = c.boss ? 0 : (c.enemies[0] && ENEMIES[c.enemies[0].id].gold
    ? Math.round((ENEMIES[c.enemies[0].id].gold[0] + run.rng() * (ENEMIES[c.enemies[0].id].gold[1] - ENEMIES[c.enemies[0].id].gold[0])) * (c.enemies.some((e) => e.elite) ? 1.6 : 1))
    : 15);
  run.gold += goldGain;
  if (c.boss) { showOver(true); return; }
  // card reward: 3 distinct cards from the pool
  const pool = shuffle([...CARD_POOL], run.rng);
  const choices = pool.slice(0, 3).map((id) => ({ id, up: false }));
  S.reward = { choices, gold: goldGain, elite: c.enemies.some((e) => e.elite) };
  S.screen = 'reward';
  render();
}

/* ---------- rendering ---------- */
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function render() {
  const run = S.run;
  $('#tb-floor').textContent = run ? `Floor ${run.floor} / 10` : 'No run yet';
  $('#tb-hp').innerHTML = run ? `♥ <b>${run.hp}</b> / ${run.maxHp}` : '♥ —';
  $('#tb-gold').textContent = run ? `● ${run.gold} gold` : '';
  $('#tb-gold').style.display = run ? '' : 'none';
  $('#tb-deck').textContent = run ? `${run.deck.length} cards in deck` : '';
  $('#tb-deck').style.display = run ? '' : 'none';
  $('#tb-relics').style.display = run ? '' : 'none';
  $('#tb-relics').innerHTML = run ? run.relics.map((id) => `<span class="relic-dot" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${glyph(RELIC_GLYPH[id], '#ffd76a')}</span>`).join('') : '';
  const scr = $('#screen');
  if (S.screen === 'title') scr.innerHTML = viewTitle();
  else if (S.screen === 'map') scr.innerHTML = viewMap();
  else if (S.screen === 'combat') scr.innerHTML = viewCombat();
  else if (S.screen === 'reward') scr.innerHTML = viewReward();
  else if (S.screen === 'rest') scr.innerHTML = viewRest();
  else if (S.screen === 'shop') scr.innerHTML = viewShop();
  else if (S.screen === 'event') scr.innerHTML = viewEvent();
  else if (S.screen === 'over') scr.innerHTML = viewOver();
  bindScreen();
  $('#status').textContent = statusLine();
}
function statusLine() {
  const run = S.run;
  if (!run) return 'Emberfall Spire. Start a new run.';
  if (S.screen === 'combat' && S.combat) {
    const alive = S.combat.enemies.filter((e) => !e.dead).length;
    return `Combat, turn ${S.combat.turn}. ${alive} enemies remain. ${S.combat.energy} energy, ${S.combat.hand.length} cards in hand.`;
  }
  return `Floor ${run.floor} of 10. ${run.hp} of ${run.maxHp} health, ${run.gold} gold, ${run.deck.length} cards.`;
}
function cardHTML(inst, opts) {
  const d = cardDef(inst);
  const o = opts || {};
  const cls = ['card', d.type, o.mini ? 'mini' : '', o.playable === false ? '' : (o.playable ? 'playable' : ''), o.unplayable ? 'unplayable' : '', o.choosable ? 'choosable' : ''].join(' ');
  return `<button class="${cls}" data-card="${o.index ?? ''}" ${o.choosable ? `data-choose="${inst.id}"` : ''} aria-label="${esc(cardName(inst))}, ${d.type}, costs ${d.cost} energy. ${esc(cardText(inst))}">
    <span class="c-cost">${d.cost}</span>${inst.up ? '<span class="c-up">+</span>' : ''}
    <span class="c-art">${glyph(d.glyph, d.type === 'attack' ? '#ff8a6a' : d.type === 'skill' ? '#8fd0f0' : '#d9b8ff')}</span>
    <span class="c-name">${esc(cardName(inst))}</span>
    <span class="c-type">${d.type}</span>
    <span class="c-text">${esc(cardText(inst))}</span>
  </button>`;
}
function enemyHTML(e, i) {
  const il = intentLabel(e);
  const statuses = [];
  if (e.burn) statuses.push(`<span class="status burn">Burn ${e.burn}</span>`);
  if (e.weak) statuses.push(`<span class="status weak">Weak ${e.weak}</span>`);
  if (e.vuln) statuses.push(`<span class="status vuln">Vuln ${e.vuln}</span>`);
  if (e.str) statuses.push(`<span class="status str">Str +${e.str}</span>`);
  const pct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
  return `<div class="enemy ${e.dead ? 'dead' : ''} ${!e.dead && S.screen === 'combat' ? 'targetable' : ''} ${S.selected === i && !e.dead ? 'selected' : ''}" data-enemy="${i}">
    <div class="e-art">${ENEMY_ART[e.art]}</div>
    <div class="e-name">${esc(e.name)}${e.elite ? ' ★' : ''}${e.boss ? ' ♛' : ''}</div>
    <div class="e-hpbar"><i style="width:${pct}%"></i></div>
    <div class="e-hptext">${e.hp} / ${e.maxHp} HP</div>
    <div class="e-block">${e.block ? `▣ ${e.block} Block` : '&nbsp;'}</div>
    ${e.dead ? '<div class="intent">Defeated</div>' : `<div class="intent ${il.kind}">${intentIcon(il.kind)}<span>${esc(il.text)}</span></div>`}
    <div class="statuses">${statuses.join('')}</div>
  </div>`;
}
function viewTitle() {
  return `<div class="title-wrap">
    <div class="title-art">${ENEMY_ART.keeper}${ENEMY_ART.imp}${ENEMY_ART.king}</div>
    <h1 class="game-title">EMBERFALL SPIRE</h1>
    <p class="subtitle">The Beacon at the top of the Ashen Spire has gone dark. You are Wren, the last
    Lantern-Keeper. Climb ten floors of ash and ember, build your deck card by card, and relight the flame —
    or fall trying.</p>
    <div><button class="big-btn" id="btn-start">BEGIN THE CLIMB</button></div>
    <div class="howto">
      <div class="how"><b>Fight</b>Play cards with mouse or keys 1–7. Each card costs energy; energy refills every turn.</div>
      <div class="how"><b>Climb</b>Pick your path through the map: fights, elites, rest sites, shops and strange events.</div>
      <div class="how"><b>Build</b>After each fight, add a card to your deck. Relics bend the rules in your favour.</div>
      <div class="how"><b>Survive</b>Reach floor 10 and defeat the Hollow King to relight the Beacon.</div>
    </div>
    <div class="title-foot">A complete roguelike deckbuilder — deck, hand, energy, enemy intents, a map of rooms, and a run that ends. Keyboard: 1–7 play, Space ends turn, D deck, M sound.</div>
  </div>`;
}
function viewCombat() {
  const run = S.run, c = S.combat;
  const alive = c.enemies.filter((e) => !e.dead);
  const pStatuses = [];
  if (c.weak) pStatuses.push(`<span class="status weak">Weak ${c.weak}</span>`);
  if (c.vuln) pStatuses.push(`<span class="status vuln">Vuln ${c.vuln}</span>`);
  if (c.str) pStatuses.push(`<span class="status str">Str +${c.str}</span>`);
  const powList = Object.entries(c.powers).filter(([, n]) => n > 0).map(([k, n]) => `<span class="status pow">${({ heart: 'Burning Heart', hearth: 'Iron Hearth', aura: 'Ember Aura', pact: 'Pyre Pact' })[k]}${n > 1 ? ' ×' + n : ''}</span>`);
  const hpPct = Math.max(0, Math.round((run.hp / run.maxHp) * 100));
  return `<div class="combat">
    <div class="combat-top">
      <span class="energy"><span class="orb">${c.energy}</span> Energy</span>
      <span class="turn-banner">Turn <b>${c.turn}</b> · Floor <b>${run.floor}</b> · ${alive.length} ${alive.length === 1 ? 'enemy' : 'enemies'} remain${c.boss ? ' · <b style="color:#ff9d8a">BOSS</b>' : ''}</span>
      <span style="flex:1"></span>
      <button class="tbtn primary" id="btn-end-turn">End turn <span class="kbd">Space</span></button>
    </div>
    <div class="enemy-row">${c.enemies.map((e, i) => enemyHTML(e, i)).join('')}</div>
    <div class="player-row">
      <div class="player-chip">
        <span class="p-face">${ENEMY_ART.keeper.replace('width="64" height="64"', 'width="30" height="30"')}</span>
        <span class="p-hptext">Wren</span>
        <span class="p-hpbar"><i style="width:${hpPct}%"></i></span>
        <span class="p-hptext">${run.hp} / ${run.maxHp}</span>
        ${c.block ? `<span class="p-block">▣ ${c.block} Block</span>` : ''}
        ${pStatuses.join('')}${powList.join('')}
      </div>
      <div class="piles">
        <div class="pile" id="pile-draw" title="Draw pile — click to view"><b>${c.drawPile.length}</b>Draw</div>
        <div class="pile" id="pile-discard" title="Discard pile"><b>${c.discardPile.length}</b>Discard</div>
        <div class="pile" id="pile-exhaust" title="Exhausted cards"><b>${c.exhaustPile.length}</b>Exhaust</div>
      </div>
    </div>
    <div class="hand-zone">
      <div class="hand">${c.hand.map((inst, i) => cardHTML(inst, { index: i, playable: canPlay(run, c, inst), unplayable: !canPlay(run, c, inst) })).join('') || '<span class="hand-hint">No cards in hand.</span>'}</div>
      <div class="hand-hint">Click a card to play it on the <b>selected enemy</b> (click an enemy to select it). Keys <b>1–${Math.max(1, c.hand.length)}</b> play cards · <b>Space</b> ends the turn.</div>
    </div>
  </div>`;
}
function viewMap() {
  const run = S.run;
  const avail = availableNodes(run);
  const wires = [];
  for (const row of run.map) for (const n of row) for (const t of n.next) {
    const m = nodeById(run, t);
    wires.push(`<line x1="${n.x}" y1="${n.y}" x2="${m.x}" y2="${m.y}" stroke="${avail.includes(t) || run.nodeId === n.id ? '#ff7a2f' : '#4a3226'}" stroke-width="${avail.includes(t) ? 2.5 : 1.5}" ${avail.includes(t) ? 'stroke-dasharray="6 3"' : ''}/>`);
  }
  const nodes = run.map.flat().map((n) => {
    const cls = ['map-node', n.type === 'boss' ? 'boss' : '', run.nodeId === n.id ? 'current' : '', avail.includes(n.id) ? 'available' : '', n.row < run.currentRow ? 'done' : '', !avail.includes(n.id) && n.row > run.currentRow ? 'locked' : ''].join(' ');
    return `<button class="${cls}" style="left:${n.x}%;top:${n.y}%" data-node="${n.id}" ${avail.includes(n.id) ? '' : 'disabled'} title="${NODE_LABEL[n.type]} — floor ${n.row}">
      <span class="n-ico">${glyph(NODE_ICON[n.type], n.type === 'elite' ? '#ff8a7a' : n.type === 'boss' ? '#ff6b5e' : n.type === 'rest' ? '#7be495' : n.type === 'shop' ? '#ffd76a' : '#ffb347')}</span>
      <span>${NODE_LABEL[n.type]}</span><span style="font-weight:400;opacity:.75">Fl ${n.row}</span>
    </button>`;
  }).join('');
  return `<div class="map-wrap">
    <div class="map-head"><h2>The Ashen Spire</h2><p>Choose your next room. The Beacon burns at the top — floor 10.</p></div>
    <div class="map-canvas" id="map-canvas">
      <svg class="wires" viewBox="0 0 100 100" preserveAspectRatio="none">${wires.join('')}</svg>
      ${nodes}
    </div>
    <div class="map-legend"><span><b>Fight</b> — cards &amp; gold</span><span><b>Elite</b> — harder, richer</span><span><b>Rest</b> — heal or hone a card</span><span><b>Shop</b> — buy cards &amp; relics</span><span><b>Event</b> — a stranger, a choice</span><span><b>Boss</b> — the Hollow King</span></div>
  </div>`;
}
function availableNodes(run) {
  if (run.currentRow === 0) return run.map[0].map((n) => n.id);
  const cur = nodeById(run, run.nodeId);
  return cur ? cur.next : [];
}
function viewReward() {
  const r = S.reward;
  return `<div class="center-col">
    <h2>${r.elite ? '★ Elite fallen!' : 'Victory!'}</h2>
    <p>You cleared the room. <span class="reward-gold">+${r.gold} gold</span>${S.run.relics.includes('lantern') ? ' · Cracked Lantern mends 6 HP.' : ''}</p>
    <p><b style="color:var(--ink)">Choose a card to add to your deck</b> — or skip, and keep your deck lean.</p>
    <div class="reward-cards">${r.choices.map((inst) => cardHTML(inst, { choosable: true })).join('')}</div>
    <div><button class="ghost-btn" id="btn-skip-reward">Skip — keep the deck as it is</button></div>
  </div>`;
}
function viewRest() {
  const run = S.run;
  return `<div class="center-col">
    <h2>A Quiet Nook</h2>
    <p>A sheltered landing, warm from a vent in the stone. You have time for one thing before the climb resumes.</p>
    <div class="choice-row">
      <button class="tbtn primary choice-btn" id="btn-rest-heal">Rest — heal ${Math.round(run.maxHp * 0.3)} HP<small>Bandage, breathe, bank the embers. (You are at ${run.hp}/${run.maxHp}.)</small></button>
      <button class="tbtn choice-btn" id="btn-rest-upgrade">Hone a card<small>Sharpen one random card in your deck — it grows stronger.</small></button>
    </div>
  </div>`;
}
function viewShop() {
  const run = S.run, sh = S.shop;
  const item = (inner, price, id, sold) => `<div class="shop-item ${sold ? 'sold' : ''}">${inner}<span class="price-tag">${sold ? 'SOLD' : `● ${price} gold`}</span>${sold ? '' : `<button class="tbtn primary" data-buy="${id}">Buy</button>`}</div>`;
  return `<div class="center-col">
    <h2>The Ember Market</h2>
    <p>A travelling stall, somehow, this high up. You carry <b style="color:var(--gold)">${run.gold} gold</b>.</p>
    <div class="shop-grid">
      ${sh.items.map((it) => item(cardHTML(it.card, { mini: true }), it.price, it.id, it.sold)).join('')}
      ${sh.relic ? item(`<div class="card power mini"><span class="c-art">${glyph(RELIC_GLYPH[sh.relic], '#ffd76a')}</span><span class="c-name">${esc(RELICS[sh.relic].name)}</span><span class="c-type">Relic</span><span class="c-text">${esc(RELICS[sh.relic].text)}</span></div>`, sh.relicPrice, 'relic', sh.relicSold) : ''}
      ${item(`<div class="card skill mini"><span class="c-art">${glyph('spark', '#8fd0f0')}</span><span class="c-name">Forget a Card</span><span class="c-type">Service</span><span class="c-text">Remove one card from your deck. A lean deck is a fast deck.</span></div>`, 75, 'remove', sh.removeSold)}
    </div>
    <div><button class="ghost-btn" id="btn-leave-shop">Leave the market</button></div>
  </div>`;
}
function viewEvent() {
  const ev = S.event;
  return `<div class="center-col">
    <h2>${esc(ev.title)}</h2>
    <p>${esc(ev.text)}</p>
    <div class="choice-row">
      ${ev.options.map((o, i) => {
        const ok = !o.need || o.need(S.run);
        return `<button class="tbtn ${i === 0 ? 'primary' : ''} choice-btn" data-event-opt="${i}" ${ok ? '' : 'disabled'}>${esc(o.label)}<small>${esc(o.sub)}${ok ? '' : ' (not now)'}</small></button>`;
      }).join('')}
    </div>
    <div id="event-result"></div>
  </div>`;
}
function viewOver() {
  const o = S.over;
  const secs = Math.round((Date.now() - S.run.startedAt) / 1000);
  const mins = Math.floor(secs / 60);
  return `<div class="center-col">
    <div class="over-title ${o.won ? 'win' : 'lose'}">${o.won ? 'THE BEACON RELIT' : 'THE FLAME DIES'}</div>
    <p>${o.won ? 'The Hollow King crumbles to cold ash. You lift the lantern, and the Beacon answers — light pours down the Spire, floor by floor, all the way home.' : 'The Spire keeps its silence. Your lantern gutters out on floor ' + S.run.floor + ' — but another Keeper will climb after you.'}</p>
    <div class="stat-grid">
      <div class="stat-box"><b>${S.run.floor}</b><span>floors climbed</span></div>
      <div class="stat-box"><b>${S.run.kills}</b><span>${S.run.kills === 1 ? 'foe' : 'foes'} felled</span></div>
      <div class="stat-box"><b>${S.run.deck.length}</b><span>cards in deck</span></div>
      <div class="stat-box"><b>${S.run.cardsPlayed}</b><span>cards played</span></div>
      <div class="stat-box"><b>${mins}:${String(secs % 60).padStart(2, '0')}</b><span>time</span></div>
    </div>
    <div><button class="big-btn" id="btn-again">CLIMB AGAIN</button></div>
  </div>`;
}

/* ---------- interactions ---------- */
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function floatText(enemyObj, text, cls) {
  const stage = $('#stage');
  const el = document.createElement('div');
  el.className = `dmg-float ${cls || ''}`;
  el.textContent = text;
  let x = window.innerWidth / 2, y = 200;
  if (enemyObj && S.combat) {
    const idx = S.combat.enemies.indexOf(enemyObj);
    const node = $$('.enemy')[idx];
    if (node) { const r = node.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + 30; }
  } else {
    const node = $('.player-chip');
    if (node) { const r = node.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top - 10; }
  }
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.transform = 'translateX(-50%)';
  stage.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}
function bindScreen() {
  const start = $('#btn-start');
  if (start) start.onclick = () => { S.run = newRun(S.seed); S.screen = 'map'; sfx('start'); render(); };
  const again = $('#btn-again');
  if (again) again.onclick = () => { S.run = newRun(Date.now() % 2147483647); S.screen = 'map'; render(); };
  const end = $('#btn-end-turn');
  if (end) end.onclick = () => { sfx('click'); endTurn(); };
  $$('.card.playable').forEach((el) => {
    el.onclick = () => playCard(Number(el.dataset.card), S.selected);
  });
  $$('.enemy.targetable').forEach((el) => {
    el.onclick = () => { S.selected = Number(el.dataset.enemy); render(); };
  });
  $$('.map-node.available').forEach((el) => {
    el.onclick = () => enterNode(el.dataset.node);
  });
  $$('.card.choosable').forEach((el) => {
    el.onclick = () => takeRewardCard(el.dataset.choose);
  });
  const skip = $('#btn-skip-reward');
  if (skip) skip.onclick = () => { S.reward = null; S.screen = 'map'; render(); };
  const rh = $('#btn-rest-heal');
  if (rh) rh.onclick = () => { const h = Math.round(S.run.maxHp * 0.3); S.run.hp = Math.min(S.run.maxHp, S.run.hp + h); toast(`Rested. +${h} HP.`); S.screen = 'map'; render(); };
  const ru = $('#btn-rest-upgrade');
  if (ru) ru.onclick = () => { const msg = upgradeRandomCard(S.run); toast(msg); S.screen = 'map'; render(); };
  $$('[data-buy]').forEach((el) => {
    el.onclick = () => buyShopItem(el.dataset.buy);
  });
  const leave = $('#btn-leave-shop');
  if (leave) leave.onclick = () => { S.shop = null; S.screen = 'map'; render(); };
  $$('[data-event-opt]').forEach((el) => {
    el.onclick = () => chooseEventOption(Number(el.dataset.eventOpt));
  });
  const pd = $('#pile-draw');
  if (pd) pd.onclick = () => showPile('Draw pile', S.combat.drawPile);
  const pc = $('#pile-discard');
  if (pc) pc.onclick = () => showPile('Discard pile', S.combat.discardPile);
  const pe = $('#pile-exhaust');
  if (pe) pe.onclick = () => showPile('Exhausted cards', S.combat.exhaustPile);
}
function takeRewardCard(id) {
  const run = S.run;
  run.deck.push({ id, up: false });
  toast(`Added ${CARDS[id].name} to your deck.`);
  S.reward = null;
  S.screen = 'map';
  render();
}
function enterNode(id) {
  const run = S.run;
  const node = nodeById(run, id);
  if (!node || !availableNodes(run).includes(id)) return;
  run.nodeId = id;
  run.currentRow = node.row;
  run.floor = node.row;
  sfx('click');
  if (node.type === 'combat') startCombat(run, encounterFor(node.row, run.rng), {});
  else if (node.type === 'elite') startCombat(run, eliteFor(run.rng), {});
  else if (node.type === 'boss') startCombat(run, ['king'], { boss: true });
  else if (node.type === 'rest') { S.screen = 'rest'; render(); }
  else if (node.type === 'shop') { openShop(); S.screen = 'shop'; render(); }
  else if (node.type === 'event') { S.event = pick(EVENTS, run.rng); S.screen = 'event'; render(); }
  else if (node.type === 'treasure') {
    const msg = gainRelic(run, 'random');
    toast(msg);
    S.screen = 'map';
    render();
  }
}
function openShop() {
  const run = S.run;
  const pool = shuffle([...CARD_POOL], run.rng);
  const items = pool.slice(0, 3).map((id, i) => ({ id: `c${i}`, card: { id, up: false }, price: 45 + Math.floor(run.rng() * 30), sold: false }));
  const relicPool = Object.keys(RELICS).filter((id) => !run.relics.includes(id));
  S.shop = { items, relic: relicPool.length ? pick(relicPool, run.rng) : null, relicPrice: 120, relicSold: false, removeSold: false };
}
function buyShopItem(id) {
  const run = S.run, sh = S.shop;
  if (id === 'relic') {
    if (run.gold < sh.relicPrice) { toast('Not enough gold.'); return; }
    run.gold -= sh.relicPrice; sh.relicSold = true;
    toast(gainRelic(run, sh.relic));
  } else if (id === 'remove') {
    if (run.gold < 75) { toast('Not enough gold.'); return; }
    if (run.deck.length <= 4) { toast('Your deck is already lean.'); return; }
    run.gold -= 75; sh.removeSold = true;
    // remove the weakest starter card if present, else a random non-upgraded card
    const idx = run.deck.findIndex((c) => c.id === 'guard' && !c.up);
    const at = idx >= 0 ? idx : Math.floor(run.rng() * run.deck.length);
    const removed = run.deck.splice(at, 1)[0];
    toast(`Removed ${cardName(removed)} from your deck.`);
  } else {
    const it = sh.items.find((x) => x.id === id);
    if (!it || it.sold) return;
    if (run.gold < it.price) { toast('Not enough gold.'); return; }
    run.gold -= it.price; it.sold = true;
    run.deck.push({ ...it.card });
    toast(`Bought ${CARDS[it.card.id].name}.`);
  }
  render();
}
function chooseEventOption(i) {
  const ev = S.event;
  const opt = ev.options[i];
  if (!opt || (opt.need && !opt.need(S.run))) return;
  const msg = opt.apply(S.run);
  const res = $('#event-result');
  if (res) res.innerHTML = `<p style="color:var(--ember2);font-weight:700">${esc(msg)}</p><p><button class="tbtn primary" id="btn-event-continue">Continue the climb</button></p>`;
  const cont = $('#btn-event-continue');
  if (cont) cont.onclick = () => { S.event = null; S.screen = 'map'; render(); };
  sfx('power');
}
function clearFloats() { $$('.dmg-float').forEach((el) => el.remove()); }
function showOver(won) {
  clearFloats();
  S.over = { won };
  S.screen = 'over';
  sfx(won ? 'win' : 'lose');
  render();
}
function showPile(title, cards) {
  const ov = $('#deck-overlay');
  $('.overlay-head h2', ov).textContent = title;
  $('#deck-list').innerHTML = cards.length
    ? cards.map((inst) => cardHTML(inst, { mini: true })).join('')
    : '<p style="color:var(--muted)">Empty.</p>';
  ov.classList.remove('hidden');
}
function showDeck() {
  if (!S.run) return;
  const ov = $('#deck-overlay');
  $('.overlay-head h2', ov).textContent = `Your deck — ${S.run.deck.length} cards`;
  const sorted = [...S.run.deck].sort((a, b) => (CARDS[a.id].cost - CARDS[b.id].cost) || a.id.localeCompare(b.id));
  $('#deck-list').innerHTML = sorted.map((inst) => cardHTML(inst, { mini: true })).join('');
  ov.classList.remove('hidden');
}

/* ---------- sound (tiny synth, no assets) ---------- */
let audioCtx = null;
function sfx(kind) {
  if (S && S.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.connect(g); g.connect(audioCtx.destination);
    const seq = {
      hit: [[220, 0], [160, 0.07]], block: [[330, 0], [330, 0.06]],
      power: [[440, 0], [660, 0.09]], click: [[520, 0]],
      start: [[262, 0], [330, 0.1], [392, 0.2]], win: [[523, 0], [659, 0.12], [784, 0.24]],
      lose: [[330, 0], [220, 0.15], [147, 0.3]],
    }[kind] || [[440, 0]];
    g.gain.setValueAtTime(0.0001, t);
    for (const [f, dt] of seq) {
      o.frequency.setValueAtTime(f, t + dt);
      g.gain.setValueAtTime(0.12, t + dt);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.09);
    }
    o.start(t); o.stop(t + 0.5);
  } catch (e) { /* audio unavailable — the game plays silently */ }
}

/* ---------- global controls ---------- */
document.addEventListener('DOMContentLoaded', () => {
  $('#btn-deck').onclick = showDeck;
  $('#btn-close-deck').onclick = () => $('#deck-overlay').classList.add('hidden');
  $('#deck-overlay').addEventListener('click', (e) => { if (e.target.id === 'deck-overlay') e.target.classList.add('hidden'); });
  $('#btn-sound').onclick = (e) => { S.muted = !S.muted; e.target.textContent = S.muted ? '✕' : '♪'; e.target.style.opacity = S.muted ? 0.5 : 1; };
  $('#btn-restart').onclick = () => {
    if (S.run && S.screen !== 'over' && !confirm('Abandon this run and start a new one?')) return;
    S.run = newRun(Date.now() % 2147483647);
    S.screen = 'map';
    render();
  };
  document.addEventListener('keydown', (e) => {
    if (!S.run) return;
    if (e.key === 'Escape') { $('#deck-overlay').classList.add('hidden'); return; }
    if (S.screen === 'combat' && S.combat && !S.combat.over) {
      if (e.key >= '1' && e.key <= '9') {
        const i = Number(e.key) - 1;
        if (S.combat.hand[i]) playCard(i, S.selected);
      } else if (e.key === ' ' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        endTurn();
      }
    }
    if (e.key === 'd' || e.key === 'D') showDeck();
    if (e.key === 'm' || e.key === 'M') { S.muted = !S.muted; $('#btn-sound').textContent = S.muted ? '✕' : '♪'; }
  });
  boot();
});

/* ---------- deterministic screenshot scenes (?shot=start|combat|map|boss) ---------- */
/* Each scene is built by the real game functions from a fixed seed, so the frame is what
 * a short real game looks like — the same seed always gives the same frame. */
function playById(id, targetIndex) {
  const c = S.combat;
  const i = c.hand.findIndex((x) => x.id === id);
  if (i >= 0) playCard(i, targetIndex);
}
function stageShot(name) {
  const params = new URLSearchParams(location.search);
  const seed = Number(params.get('seed') || 1);
  if (name === 'combat') {
    S.run = newRun(seed);
    S.run.floor = 1; S.run.currentRow = 1;
    startCombat(S.run, ['imp', 'imp'], {});
    // Turn 1: strike the first imp, then let it hit back.
    S.combat.hand = [{ id: 'spark', up: false }, { id: 'spark', up: false }, { id: 'guard', up: false }, { id: 'coal', up: false }, { id: 'lash', up: false }];
    S.combat.energy = 3;
    playById('spark', 0);
    endTurn();
    // Turn 2: guard up, lash the wounded imp — a mid-fight frame with block, burn and a live hand.
    S.combat.hand = [{ id: 'guard', up: false }, { id: 'lash', up: false }, { id: 'spark', up: false }, { id: 'coal', up: false }, { id: 'mend', up: false }];
    S.combat.energy = 3;
    playById('guard', 0);
    playById('lash', 0);
    S.selected = 1;
  } else if (name === 'map') {
    S.run = newRun(seed);
    S.run.floor = 1; S.run.currentRow = 1;
    startCombat(S.run, ['imp'], {});
    // Win the first fight through the real engine, take the reward, and open the map.
    for (const e of S.combat.enemies) { e.hp = 1; }
    S.combat.hand = [{ id: 'spark', up: false }, { id: 'guard', up: false }, { id: 'coal', up: false }];
    S.combat.energy = 3;
    playById('spark', 0);
    if (S.screen === 'reward') takeRewardCard(S.reward.choices[0].id);
    S.run.nodeId = S.run.map[0][1].id;
    S.run.currentRow = 1; S.run.floor = 1;
    S.screen = 'map';
  } else if (name === 'boss') {
    S.run = newRun(7);
    // A late-run deck, as a real climb would have built by floor 10.
    for (const id of ['flare', 'slam', 'veil', 'heart', 'wildfire', 'focus', 'smoke', 'bank']) S.run.deck.push({ id, up: false });
    S.run.floor = 10; S.run.currentRow = 10;
    S.run.hp = 70; S.run.maxHp = 70; S.run.gold = 214;
    S.run.relics.push('whet', 'charm');
    startCombat(S.run, ['king'], { boss: true });
    S.combat.hand = [{ id: 'flare', up: false }, { id: 'guard', up: false }, { id: 'spark', up: false }, { id: 'coal', up: false }, { id: 'heart', up: false }];
    S.combat.energy = 3;
    playById('flare', 0);
    playById('guard', 0);
    endTurn();
    S.combat.hand = [{ id: 'slam', up: false }, { id: 'smoke', up: false }, { id: 'lash', up: false }, { id: 'stoke', up: false }, { id: 'coal', up: false }];
    S.combat.energy = 3;
    playById('slam', 0);
    playById('smoke', 0);
    S.selected = 0;
  } else {
    S.screen = 'title';
  }
  render();
  // Screenshots must show the steady state, not mid-animation floats or toasts.
  $$('.dmg-float').forEach((el) => el.remove());
  $('#toast').classList.remove('show');
  clearTimeout(toastTimer);
  window.__shotReady = true;
}
function boot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  S = newState(Number(params.get('seed') || 1));
  if (shot) stageShot(shot);
  else { S.screen = 'title'; render(); window.__shotReady = true; }
}
