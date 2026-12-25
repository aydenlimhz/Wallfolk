// Small shared helpers: seeded randomness, offscreen sprites, colours, pixel text.

export function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

export function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = (list, seed) => list[seed % list.length];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/**
 * A canvas that is drawn on the CPU. The art is tiny but made of thousands of
 * rectangles, and sending each one to the GPU costs far more than drawing it here.
 */
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  c.getContext('2d', { willReadFrequently: true });
  return c;
}

/** A rectangle painter bound to a context; every drawing here is made of these. */
export const painter = (ctx) => (x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

const sprites = new Map();

/** Draw once, reuse forever. `outline` traces the finished shape in one colour. */
export function sprite(key, w, h, draw, outline) {
  let c = sprites.get(key);
  if (c) return c;
  c = canvas(w, h);
  const ctx = c.getContext('2d');
  draw(painter(ctx), ctx);
  if (outline) traceOutline(ctx, w, h, outline);
  if (sprites.size > 1500) sprites.clear();
  sprites.set(key, c);
  return c;
}

function traceOutline(ctx, w, h, color) {
  const { data } = ctx.getImageData(0, 0, w, h);
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] > 0;
  const edge = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) edge.push([x, y]);
    }
  }
  ctx.fillStyle = color;
  for (const [x, y] of edge) ctx.fillRect(x, y, 1, 1);
}

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mix(a, b, t) {
  const x = channels(a), y = channels(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export const darker = (c, t = 0.25) => mix(c, '#1d1630', t);
export const lighter = (c, t = 0.25) => mix(c, '#fff6e0', t);

// ---- text -----------------------------------------------------------------

const LATIN = /^[\u0000-\u024f\u2010-\u2026]*$/;
const measure = canvas(1, 1).getContext('2d');
const fontFor = (s) => (LATIN.test(s) ? '8px Tiny5' : '11px system-ui, sans-serif');
const widths = new Map();

export function textWidth(s) {
  let w = widths.get(s);
  if (w === undefined) {
    measure.font = fontFor(s);
    w = Math.ceil(measure.measureText(s).width);
    if (widths.size > 4000) widths.clear();
    widths.set(s, w);
  }
  return w;
}

/** Crisp text: drawn at the font's native size, then stripped of anti-aliasing. */
export function drawText(ctx, s, x, y, color) {
  if (!s) return;
  const w = textWidth(s) + 2;
  const img = sprite(`text:${color}:${s}`, w, 14, (_, c) => {
    c.font = fontFor(s);
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#000000'; // light colours are anti-aliased thinner, so shape first, colour after
    c.fillText(s, 0, 9);
    const px = c.getImageData(0, 0, w, 14);
    for (let i = 3; i < px.data.length; i += 4) px.data[i] = px.data[i] > 110 ? 255 : 0;
    c.putImageData(px, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = color;
    c.fillRect(0, 0, w, 14);
  });
  ctx.drawImage(img, Math.round(x), Math.round(y) - 3);
}

export function ellipsize(s, max) {
  if (textWidth(s) <= max) return s;
  let out = s;
  while (out && textWidth(`${out}…`) > max) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

export function wrap(s, max, lines) {
  const out = [];
  let line = '';
  const words = s.replace(/\s+/g, ' ').trim().split(' ');
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i];
    if (textWidth(next) <= max || !line) {
      line = next;
      continue;
    }
    if (out.length === lines - 1) {
      line = [line, ...words.slice(i)].join(' ');
      break;
    }
    out.push(line);
    line = words[i];
  }
  out.push(line);
  return out.map((l) => ellipsize(l, max));
}
