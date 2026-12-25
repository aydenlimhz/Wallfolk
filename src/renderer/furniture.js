import { hash, pick, sprite, darker, lighter } from './pixels.js';

const INK = '#2a2036';
const LEAF = '#4f9d5a', LEAF_DARK = '#35774a', POT = '#c56a45';
export const BRAND = { claude: '#e07b54', codex: '#5fc7b4', custom: '#6ea2f0' };

export const chair = (tint) => sprite(`chair:${tint}`, 20, 24, (r) => {
  r(3, 1, 14, 13, tint); r(4, 2, 12, 2, lighter(tint)); r(3, 12, 14, 2, darker(tint));
  r(5, 14, 10, 3, darker(tint)); r(9, 17, 2, 3, '#6b6f86'); r(5, 20, 10, 1, '#6b6f86'); r(4, 21, 2, 1, INK); r(14, 21, 2, 1, INK);
}, INK);

/** Desk with a few personal things on it. 44x26; the top surface starts at y=8. */
export const desk = (seed) => sprite(`desk:${seed % 997}`, 44, 26, (r) => {
  const h = hash(`desk${seed}`);
  const wood = '#c98d5a';
  r(1, 8, 42, 9, wood); r(1, 8, 42, 1, lighter(wood, 0.35)); r(1, 16, 42, 1, darker(wood, 0.3));
  r(2, 17, 40, 7, darker(wood, 0.24)); r(4, 19, 12, 4, darker(wood, 0.34)); r(28, 19, 12, 4, darker(wood, 0.34));
  r(9, 20, 2, 1, '#f2cf8a'); r(33, 20, 2, 1, '#f2cf8a'); r(2, 24, 3, 1, darker(wood, 0.5)); r(39, 24, 3, 1, darker(wood, 0.5));
  const left = h % 4, right = (h >>> 4) % 4;
  if (left === 0) { r(4, 5, 4, 5, POT); r(3, 1, 3, 4, LEAF); r(6, 2, 3, 3, LEAF_DARK); }
  if (left === 1) { r(3, 9, 7, 5, '#f5efe0'); r(4, 10, 5, 1, '#a9a2b5'); r(4, 12, 4, 1, '#a9a2b5'); }
  if (left === 2) { r(3, 9, 7, 2, '#d45d5d'); r(4, 7, 7, 2, '#4f86c6'); r(3, 5, 6, 2, '#e8b23c'); }
  if (left === 3) { r(5, 3, 1, 7, '#6b6f86'); r(4, 10, 4, 1, '#6b6f86'); r(4, 1, 6, 3, '#e8b23c'); }
  if (right === 0) { r(35, 7, 4, 5, '#f5efe0'); r(39, 8, 1, 3, '#f5efe0'); r(36, 7, 2, 1, '#6d4632'); }
  if (right === 1) { r(34, 6, 6, 5, '#6b4a3a'); r(35, 7, 4, 3, '#9fd3e8'); }
  if (right === 2) { r(35, 8, 4, 5, '#ffd95e'); r(36, 4, 1, 4, '#e0603f'); r(38, 5, 1, 3, '#46a86b'); }
  if (right === 3) { r(36, 6, 4, 6, '#5fb7d8'); r(36, 5, 4, 1, '#f5efe0'); }
}, INK);

/** Back of a laptop; the lid carries a mark in the agent's brand colour. */
export const laptop = (brand, on, tick) => sprite(`laptop:${brand}:${on}:${on ? tick % 2 : 0}`, 18, 13, (r) => {
  if (!on) { r(1, 8, 16, 2, '#8b8fa6'); r(1, 8, 16, 1, '#b4b8cb'); return; }
  r(1, 1, 16, 9, '#b9bdd0'); r(1, 1, 16, 1, '#e2e5f0'); r(0, 10, 18, 2, '#8b8fa6');
  r(7, 4, 4, 3, brand); r(8, 3, 2, 5, brand); r(8, 4, 2, 2, tick % 2 ? lighter(brand, 0.5) : lighter(brand, 0.25));
}, INK);

export const plant = (kind) => sprite(`plant:${kind}`, 20, 32, (r) => {
  if (kind === 0) {
    r(6, 23, 8, 8, POT); r(6, 23, 8, 2, lighter(POT)); r(9, 12, 2, 11, LEAF_DARK);
    for (const [x, y, w, h] of [[3, 9, 6, 5], [11, 7, 6, 5], [7, 3, 6, 6], [2, 15, 6, 4], [12, 14, 6, 4]]) { r(x, y, w, h, LEAF); r(x + 1, y + 1, 2, 1, lighter(LEAF, 0.4)); r(x, y + h - 1, w, 1, LEAF_DARK); }
  } else if (kind === 1) {
    r(6, 24, 8, 7, '#e9e2d2'); r(6, 29, 8, 2, '#c9bfae');
    for (const [x, y, h] of [[5, 10, 14], [8, 5, 19], [11, 7, 17], [14, 13, 11], [3, 16, 8]]) { r(x, y, 2, h, LEAF); r(x, y, 1, h, lighter(LEAF, 0.3)); }
  } else {
    r(5, 25, 10, 6, '#7b6bb0'); r(8, 9, 5, 16, '#5cab6a'); r(9, 9, 1, 16, '#8bcf8e'); r(4, 14, 3, 6, '#5cab6a'); r(6, 18, 2, 2, '#5cab6a'); r(14, 12, 3, 5, '#5cab6a'); r(13, 16, 2, 2, '#5cab6a'); r(9, 7, 3, 2, '#f08bb0');
  }
}, INK);

export const shelf = (seed) => sprite(`shelf:${seed % 97}`, 42, 40, (r) => {
  const wood = '#8d5a3c';
  r(1, 1, 40, 38, wood); r(1, 1, 40, 2, lighter(wood));
  const spines = ['#d45d5d', '#4f86c6', '#e8b23c', '#46a86b', '#f0ead8', '#8d63c7', '#3cb0ac'];
  for (let row = 0; row < 3; row++) {
    const y = 4 + row * 12;
    r(3, y, 36, 10, darker(wood, 0.55));
    for (let x = 4; x < 36;) {
      const h = hash(`${seed}:${row}:${x}`);
      if (h % 7 === 0) { r(x, y + 5, 5, 5, pick(['#c56a45', '#f0ead8'], h >>> 5)); r(x + 1, y + 2, 3, 3, LEAF); x += 7; continue; }
      const w = 2 + (h % 2), tall = 6 + ((h >>> 3) % 4);
      r(x, y + 10 - tall, w, tall, pick(spines, h >>> 6));
      x += w + (h % 11 === 0 ? 2 : 0);
    }
  }
}, INK);

export const sofa = (tint) => sprite(`sofa:${tint}`, 58, 27, (r) => {
  r(4, 1, 50, 14, tint); r(5, 2, 48, 2, lighter(tint)); r(28, 3, 1, 11, darker(tint));
  r(6, 13, 46, 8, lighter(tint, 0.12)); r(29, 13, 1, 8, darker(tint)); r(6, 20, 46, 3, darker(tint));
  r(1, 8, 6, 15, tint); r(1, 8, 6, 2, lighter(tint)); r(51, 8, 6, 15, tint); r(51, 8, 6, 2, lighter(tint));
  r(3, 23, 3, 3, INK); r(52, 23, 3, 3, INK); r(10, 7, 8, 7, '#f2cf8a'); r(11, 8, 6, 1, '#fff0c4');
}, INK);

export const table = () => sprite('table', 34, 18, (r) => {
  r(1, 1, 32, 9, '#d7a56e'); r(1, 1, 32, 1, '#f0cd98'); r(1, 10, 32, 2, '#a5714a'); r(4, 12, 2, 5, '#8d5a3c'); r(28, 12, 2, 5, '#8d5a3c');
  r(6, 3, 9, 4, '#f5efe0'); r(7, 4, 4, 1, '#e07aa2'); r(21, 3, 4, 4, '#5fb7d8');
}, INK);

export const coffeeBar = (tick) => sprite(`coffee:${tick % 8}`, 54, 42, (r) => {
  r(1, 20, 52, 6, '#efe3cf'); r(1, 20, 52, 1, '#ffffff'); r(2, 26, 50, 14, '#7a4d3a');
  for (const x of [4, 21, 38]) { r(x, 28, 12, 10, '#925f46'); r(x + 5, 32, 2, 2, '#f2cf8a'); }
  r(6, 5, 16, 15, '#d23b3b'); r(6, 5, 16, 2, '#f0705f'); r(8, 11, 12, 7, '#2f2a40'); r(12, 14, 4, 4, '#f5efe0'); r(17, 8, 2, 1, tick % 8 < 4 ? '#9cf28a' : '#4b8a4e');
  if (tick % 8 < 5) r(13, 11, 1, 3, '#7a4d3a');
  r(27, 13, 5, 7, '#f5efe0'); r(33, 15, 5, 5, '#5fb7d8'); r(42, 11, 8, 9, '#ffd95e'); r(43, 9, 6, 2, '#ffd95e'); r(44, 13, 4, 1, '#c98d3a');
}, INK);

export const cooler = (tick) => sprite(`cooler:${tick % 6}`, 16, 36, (r) => {
  r(3, 1, 10, 12, '#9fdcf2'); r(4, 2, 2, 9, '#d8f4ff'); r(6 + (tick % 6 < 3 ? 1 : 3), 9 - (tick % 6), 1, 1, '#ffffff');
  r(2, 13, 12, 21, '#f2efe8'); r(2, 13, 12, 2, '#ffffff'); r(4, 18, 8, 5, '#a8adc2'); r(5, 18, 2, 2, '#e0603f'); r(9, 18, 2, 2, '#4f86c6'); r(2, 32, 12, 2, '#a8adc2');
}, INK);

export const arcade = (tick) => sprite(`arcade:${tick % 4}`, 24, 44, (r) => {
  r(2, 1, 20, 42, '#5b3f9a'); r(2, 1, 3, 42, '#7a58c0'); r(4, 3, 16, 5, '#ffd95e'); r(6, 4, 12, 3, '#e0603f');
  r(4, 10, 16, 13, '#171330');
  const s = tick % 4;
  for (let i = 0; i < 4; i++) { r(6 + i * 3 + (s % 2), 12 + (s > 1 ? 1 : 0), 2, 2, '#7ef0a0'); }
  r(7 + s * 2, 20, 3, 1, '#ffffff'); r(8 + s * 2, 17 - s, 1, 1, '#ffe27a');
  r(2, 24, 20, 5, '#8a6ad0'); r(6, 24, 1, 3, INK); r(5, 23, 3, 2, '#e0603f'); r(13, 25, 2, 2, '#7ef0a0'); r(17, 25, 2, 2, '#ffd95e'); r(8, 33, 8, 6, '#3e2b70');
}, INK);

export const fan = (tick) => sprite(`fan:${tick % 2}`, 18, 34, (r) => {
  r(8, 15, 2, 15, '#8b8fa6'); r(4, 30, 10, 3, '#6b6f86'); r(2, 1, 14, 14, '#e4e8f2'); r(1, 3, 16, 10, '#e4e8f2');
  if (tick % 2) { r(8, 3, 2, 10, '#6fb4d8'); r(4, 7, 10, 2, '#6fb4d8'); } else { for (let i = 0; i < 9; i++) { r(4 + i, 3 + i, 2, 1, '#6fb4d8'); r(12 - i, 3 + i, 2, 1, '#6fb4d8'); } }
  r(8, 7, 2, 2, INK);
}, INK);

export const tree = (tick) => sprite(`tree:${tick % 4}`, 40, 60, (r) => {
  r(17, 47, 6, 8, '#7a4d3a'); r(12, 53, 16, 5, '#c23a3a'); r(12, 53, 16, 1, '#f0705f');
  const g = '#2f7d4f';
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 14; k += 2) { const w = 6 + k * (1.1 + i * 0.35); r(20 - w / 2, 7 + i * 12 + k, Math.round(w), 2, k < 4 ? lighter(g, 0.18) : g); }
    r(20 - (6 + 12 * (1.1 + i * 0.35)) / 2, 20 + i * 12, Math.round(6 + 12 * (1.1 + i * 0.35)), 1, darker(g, 0.35));
  }
  const bulbs = ['#ffd95e', '#ff6f61', '#7fd8ff', '#ff9ed1'];
  [[18, 13], [23, 17], [14, 20], [20, 24], [27, 27], [12, 30], [18, 32], [24, 36], [9, 42], [16, 43], [22, 42], [30, 43]].forEach(([x, y], i) => r(x, y, 2, 2, (i + tick) % 4 ? bulbs[i % 4] : '#fffbe0'));
  r(18, 3, 4, 4, '#ffd95e'); r(19, 1, 2, 8, '#ffd95e'); r(16, 4, 8, 1, '#ffd95e');
}, INK);

export const gifts = () => sprite('gifts', 34, 16, (r) => {
  r(1, 5, 11, 10, '#4f86c6'); r(6, 5, 2, 10, '#ffd95e'); r(4, 3, 6, 2, '#ffd95e');
  r(13, 8, 9, 7, '#d23b3b'); r(17, 8, 2, 7, '#fff5ea'); r(15, 6, 5, 2, '#fff5ea');
  r(23, 3, 10, 12, '#46a86b'); r(27, 3, 2, 12, '#ff9ed1'); r(23, 8, 10, 2, '#ff9ed1');
}, INK);

export const pumpkin = () => sprite('pumpkin', 18, 16, (r) => {
  r(2, 5, 14, 9, '#e8862e'); r(4, 4, 10, 11, '#e8862e'); r(6, 4, 1, 11, '#c76a1e'); r(11, 4, 1, 11, '#c76a1e'); r(8, 1, 2, 3, '#4f7d3a');
  r(5, 7, 2, 2, '#ffe27a'); r(11, 7, 2, 2, '#ffe27a'); r(5, 11, 8, 2, '#ffe27a'); r(8, 11, 1, 1, '#c76a1e');
}, INK);

export const flowers = () => sprite('flowers', 18, 24, (r) => {
  r(5, 14, 8, 9, '#8fc7e0'); r(5, 14, 8, 2, '#c4e8f5'); r(8, 7, 1, 7, LEAF_DARK); r(5, 9, 1, 5, LEAF_DARK); r(12, 9, 1, 5, LEAF_DARK);
  for (const [x, y, c] of [[7, 3, '#ff9ed1'], [3, 6, '#ffd95e'], [11, 6, '#f5f0ff']]) { r(x, y + 1, 4, 2, c); r(x + 1, y, 2, 4, c); r(x + 1, y + 1, 2, 2, '#e8862e'); }
}, INK);

export const vacuum = (tick) => sprite(`vacuum:${tick % 6 < 3}`, 16, 10, (r) => {
  r(2, 2, 12, 5, '#e9ebf3'); r(1, 4, 14, 3, '#c3c7d8'); r(1, 7, 14, 1, '#6b6f86'); r(7, 3, 2, 1, tick % 6 < 3 ? '#7ef0a0' : '#3f8a5c');
}, INK);

export const lamp = () => sprite('lamp', 18, 8, (r) => { r(8, 0, 2, 3, '#4b4560'); r(3, 3, 12, 3, '#efb24a'); r(4, 6, 10, 1, '#fff3c2'); }, INK);

const G = '#fff6e0';
/** 9x9 glyphs that show what an agent is up to. */
export const icon = (kind, tick) => sprite(`icon:${kind}:${tick % 4}`, 9, 9, (r) => {
  const t = tick % 4;
  if (kind === 'typing') { r(1, 6, 2, 2, '#e8b23c'); r(2, 5, 2, 2, '#e8b23c'); r(3, 4, 2, 2, '#e8b23c'); r(4, 3, 2, 2, '#e8b23c'); r(5, 2, 2, 2, '#e07aa2'); r(1, 7, 1, 1, INK); r(3 + t, 8, 1, 1, '#8b8fa6'); }
  if (kind === 'reading') { r(1, 2, 3, 5, '#4f86c6'); r(5, 2, 3, 5, '#4f86c6'); r(4, 3, 1, 5, '#2f5a94'); r(2, 3 + (t % 3), 2, 1, G); r(5, 3 + (t % 3), 2, 1, G); }
  if (kind === 'running') { r(1, 1, 7, 7, '#2f2a40'); r(2, 3, 1, 1, '#7ef0a0'); r(3, 4, 1, 1, '#7ef0a0'); r(2, 5, 1, 1, '#7ef0a0'); if (t < 2) r(5, 5, 2, 1, '#7ef0a0'); }
  if (kind === 'browsing') { r(2, 1, 5, 7, '#3f9fd0'); r(1, 2, 7, 5, '#3f9fd0'); r(1 + t, 2, 2, 2, '#6ccf7c'); r((3 + t) % 6 + 1, 5, 2, 1, '#6ccf7c'); }
  if (kind === 'talking') { r(1, 2, 7, 4, '#8d63c7'); r(2, 6, 2, 1, '#8d63c7'); for (let i = 0; i < 3; i++) r(2 + i * 2, 4 - (i === t ? 1 : 0), 1, 1, G); }
  if (kind === 'thinking') { for (let i = 0; i < 3; i++) r(1 + i * 3, 4 - (i === t ? 2 : 0), 2, 2, '#8d63c7'); }
  if (kind === 'waiting') { r(3, 1, 3, 4, '#e0603f'); r(3, 6, 3, 2, '#e0603f'); }
  if (kind === 'done') { r(1, 4, 2, 2, '#46a86b'); r(2, 5, 2, 2, '#46a86b'); r(4, 4, 1, 2, '#46a86b'); r(5, 3, 1, 2, '#46a86b'); r(6, 2, 2, 2, '#46a86b'); }
});
