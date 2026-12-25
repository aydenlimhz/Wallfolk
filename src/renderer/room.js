import { clamp, darker, drawText, lighter, mix, painter, random, sprite, textWidth } from './pixels.js';

export const WALL = 78;
const INK = '#2a2036';
const TREES = {
  spring: ['#f3a9c4', '#8ccf7e', '#f7c3d6'], summer: ['#4ba35c', '#3d8a50', '#5bb568'],
  autumn: ['#e07b39', '#d1503a', '#e8b23c'], winter: ['#dfe9f5', '#c4d3e6', '#eef4fb'],
};
const GROUND = { spring: '#8ccf7e', summer: '#6abf62', autumn: '#c99a4e', winter: '#edf3fb' };
const PAPER = { spring: '#e9d7c0', summer: '#dfe0c8', autumn: '#e6cda8', winter: '#d5d3e2' };

/** Where things hang on the back wall, for a room `w` pixels wide. */
export function wallPlan(w) {
  const door = { x: w - 40, y: 24, w: 26, h: WALL - 24 };
  const board = { x: door.x - 74, y: 16, w: 62, h: 40 };
  const room = board.x - 14 - 12;
  const half = clamp(Math.round((room - 64) / 200), 1, 3);
  const gap = 20;
  const winW = Math.floor((room - 64 - gap * (half - 1) * 2) / (half * 2));
  const windows = [];
  const gaps = [];
  let x = 12;
  for (let i = 0; i < half * 2; i++) {
    windows.push({ x, y: 14, w: winW, h: 46 });
    x += winW;
    if (i === half - 1) x += 64;
    else if (i < half * 2 - 1) { gaps.push(x + gap / 2); x += gap; }
  }
  const middle = windows[half - 1].x + winW + 32;
  return { door, board, windows, gaps, ac: { x: middle - 24, y: 8, w: 48, h: 17 }, clockX: middle };
}

export function drawFloor(ctx, w, h) {
  const r = painter(ctx);
  const tones = ['#b98a62', '#b38460', '#be9068', '#ae7f5b'];
  const rand = random(42);
  for (let y = WALL, row = 0; y < h; y += 8, row++) {
    for (let x = -Math.floor(rand() * 40); x < w;) {
      const len = 34 + Math.floor(rand() * 30);
      const tone = tones[Math.floor(rand() * 4)];
      r(x, y, len, 8, tone);
      r(x, y, len, 1, lighter(tone, 0.12));
      r(x + len - 1, y, 1, 8, darker(tone, 0.22));
      if (rand() < 0.4) r(x + 6 + Math.floor(rand() * 16), y + 4, 7, 1, darker(tone, 0.1));
      x += len;
    }
    r(0, y + 7, w, 1, '#99704f');
  }
}

export function drawWall(ctx, w, plan, sky) {
  const r = painter(ctx);
  const paper = PAPER[sky.season];
  r(0, 0, w, WALL, paper);
  for (let x = 0; x < w; x += 12) r(x, 0, 6, WALL, lighter(paper, 0.25));
  r(0, 0, w, 4, darker(paper, 0.35));
  r(0, 4, w, 1, darker(paper, 0.55));
  r(0, WALL - 14, w, 14, '#8d5f47');
  r(0, WALL - 14, w, 1, '#c08a66');
  for (let x = 4; x < w; x += 20) { r(x, WALL - 11, 14, 7, '#7d523d'); r(x, WALL - 4, 14, 1, '#a87556'); }
  r(0, WALL - 2, w, 2, '#5e3c30');

  const { door, board, gaps } = plan;
  r(door.x - 3, door.y - 3, door.w + 6, door.h + 3, '#5e3c30');
  r(door.x - 2, door.y - 2, door.w + 4, door.h + 2, '#a87556');

  r(board.x - 2, board.y - 2, board.w + 4, board.h + 4, '#8b8fa6');
  r(board.x, board.y, board.w, board.h, '#f7f8fc');
  r(board.x + 6, board.y + board.h + 1, board.w - 12, 2, '#6b6f86');
  r(board.x + 12, board.y + board.h, 6, 1, '#e0603f');
  r(board.x + 21, board.y + board.h, 6, 1, '#3f8fd0');

  gaps.forEach((x, i) => {
    if (i % 2) { // framed picture
      r(x - 7, 22, 14, 18, '#5e3c30'); r(x - 6, 23, 12, 16, '#f2cf8a'); r(x - 6, 32, 12, 7, '#46a86b'); r(x - 2, 26, 5, 5, '#e0603f');
    } else { // small shelf with a plant
      r(x - 7, 40, 14, 2, '#8d5a3c'); r(x - 3, 34, 6, 6, '#c56a45'); r(x - 5, 28, 4, 6, '#4f9d5a'); r(x, 26, 4, 8, '#35774a'); r(x - 2, 24, 3, 9, '#4f9d5a');
    }
  });
}

function skyline(season) {
  const W = 700, H = 46;
  return sprite(`skyline:${season}`, W, H, (r) => {
    const rand = random(7);
    for (let x = 0; x < W;) { // distant towers
      const w = 9 + Math.floor(rand() * 14), h = 10 + Math.floor(rand() * 18);
      r(x, H - 8 - h, w, h, '#7f8fb8');
      r(x, H - 8 - h, 1, h, '#96a5ca');
      if (rand() < 0.3) r(x + (w >> 1), H - 12 - h, 1, 4, '#7f8fb8');
      x += w + Math.floor(rand() * 6);
    }
    for (let x = 0; x < W; x++) r(x, H - 9 - Math.round(2.5 + 2.5 * Math.sin(x / 31)), 1, 14, darker(GROUND[season], 0.12));
    r(0, H - 5, W, 5, GROUND[season]);
    for (let x = 4; x < W; x += 13 + Math.floor(rand() * 18)) {
      const tone = TREES[season][Math.floor(rand() * 3)], s = Math.floor(rand() * 3);
      r(x + 4, H - 9, 2, 6, '#6d4a3a');
      r(x, H - 15 - s, 10, 7 + s, tone);
      r(x + 1, H - 17 - s, 8, 2, tone);
      r(x + 2, H - 16 - s, 3, 1, lighter(tone, 0.4));
      r(x, H - 9, 10, 1, darker(tone, 0.25));
    }
  });
}

const LIT = (() => {
  const rand = random(99);
  return Array.from({ length: 150 }, () => [Math.floor(rand() * 700), 14 + Math.floor(rand() * 20), rand()]);
})();
const STARS = (() => {
  const rand = random(5);
  return Array.from({ length: 90 }, () => [rand(), rand() * 0.7, rand() * 6]);
})();

/** The view outside: one continuous scene seen through every window. */
export function drawOutside(ctx, w, plan, sky, t) {
  const top = plan.windows[0].y, h = plan.windows[0].h;
  ctx.save();
  ctx.beginPath();
  for (const win of plan.windows) ctx.rect(win.x, win.y, win.w, win.h);
  ctx.clip();
  const r = painter(ctx);
  for (let i = 0; i < 12; i++) r(0, top + i * 4, w, 4, mix(sky.sky.top, sky.sky.low, i / 11));

  if (sky.sky.stars > 0) {
    for (const [x, y, phase] of STARS) {
      ctx.globalAlpha = sky.sky.stars * (0.55 + 0.45 * Math.sin(t * 1.5 + phase));
      r(x * w, top + y * h, 1, 1, '#ffffff');
    }
    ctx.globalAlpha = 1;
  }
  const arc = (p) => [w * 0.04 + p * w * 0.8, top + 30 - Math.sin(p * Math.PI) * 25];
  if (sky.sunPath > -0.05 && sky.sunPath < 1.05) {
    const [x, y] = arc(sky.sunPath);
    ctx.globalAlpha = 0.25; r(x - 8, y - 6, 17, 13, '#fff0a8'); r(x - 6, y - 8, 13, 17, '#fff0a8'); ctx.globalAlpha = 1;
    r(x - 4, y - 5, 9, 11, '#ffe37a'); r(x - 5, y - 4, 11, 9, '#ffe37a'); r(x - 3, y - 4, 4, 3, '#fffbe0');
  } else if (sky.moonPath >= 0 && sky.moonPath <= 1) {
    const [x, y] = arc(sky.moonPath);
    r(x - 3, y - 4, 7, 9, '#f2f0dc'); r(x - 4, y - 3, 9, 7, '#f2f0dc'); r(x + 1, y - 2, 2, 2, '#cfcdb8'); r(x - 2, y + 1, 2, 1, '#cfcdb8');
  }
  const cloud = mix('#ffffff', sky.sky.top, sky.weather === 'rain' ? 0.5 : 0.25 + sky.dark * 0.5);
  for (let i = 0; i < 7; i++) {
    const x = ((i * 137 + t * (1.2 + (i % 3) * 0.5)) % (w + 60)) - 50, y = top + 3 + ((i * 11) % 17);
    ctx.globalAlpha = 0.85;
    r(x, y + 3, 30, 4, cloud); r(x + 5, y, 12, 4, cloud); r(x + 14, y + 1, 11, 3, cloud);
  }
  ctx.globalAlpha = 1;

  const land = skyline(sky.season);
  ctx.drawImage(land, 0, top);
  if (w > 700) ctx.drawImage(land, 700, top);
  if (sky.dark > 0.05) { // night falls outside too, then the city lights come on
    ctx.globalAlpha = sky.dark * 0.62;
    r(0, top + 8, w, h - 8, '#141642');
    ctx.globalAlpha = clamp(sky.dark * 1.4 - 0.3, 0, 1);
    for (const [x, y, k] of LIT) if (land && k > 0.15 && y < 32) r(x, top + y, 1, 1, k > 0.6 ? '#ffd98a' : '#ffb35e');
    ctx.globalAlpha = 1;
  }
  drawWeather(r, w, top, h, sky.weather, t);
  ctx.restore();
}

function drawWeather(r, w, top, h, weather, t) {
  if (weather === 'clear') return;
  const n = Math.round(w / (weather === 'rain' ? 5 : 7));
  for (let i = 0; i < n; i++) {
    const k = ((i * 7919) % 1000) / 1000, k2 = ((i * 104729) % 1000) / 1000;
    if (weather === 'rain') r((k * w + t * 14) % w, top + ((k2 * h + t * (90 + k * 40)) % h), 1, 4, '#c5dcf2');
    else {
      const speed = weather === 'snow' ? 7 + k * 6 : 8 + k * 8;
      const x = (((k * w + Math.sin(t * 0.9 + i) * 5 + t * (weather === 'snow' ? 2 : 6)) % w) + w) % w;
      const y = top + ((k2 * h + t * speed) % h);
      const tone = weather === 'snow' ? '#ffffff' : weather === 'petals' ? '#ffc2d9' : ['#e07b39', '#d1503a', '#e8b23c'][i % 3];
      r(x, y, weather === 'snow' ? 1 + (i % 2) : 2, 1 + (i % 2), tone);
    }
  }
}

export function drawFrames(ctx, plan, sky) {
  const r = painter(ctx);
  // The bars sit inside the area the office lighting leaves alone, so they dim themselves.
  const bar = mix('#fdf6e8', sky.sky.light, sky.dark * 0.9);
  for (const { x, y, w, h } of plan.windows) {
    r(x - 3, y - 3, w + 6, 3, '#fdf6e8'); r(x - 3, y + h, w + 6, 3, '#fdf6e8');
    r(x - 3, y, 3, h, '#fdf6e8'); r(x + w, y, 3, h, '#fdf6e8');
    r(x - 4, y - 4, w + 8, 1, '#5e3c30'); r(x - 4, y - 4, 1, h + 9, '#5e3c30'); r(x + w + 3, y - 4, 1, h + 9, '#5e3c30');
    r(x + (w >> 1) - 1, y, 2, h, bar); r(x, y + 16, w, 1, bar);
    r(x - 5, y + h + 3, w + 10, 3, '#e3d3bb'); r(x - 5, y + h + 6, w + 10, 1, '#5e3c30');
    if (sky.season === 'winter') for (let i = 0; i < w; i += 2) r(x + i, y + h - 1 - ((i * 7) % 3), 2, 1 + ((i * 7) % 3), mix('#ffffff', sky.sky.light, sky.dark * 0.7));
  }
}

/** String of seasonal decorations along the top of the wall. */
export function drawGarland(ctx, w, plan, sky, tick) {
  const r = painter(ctx);
  const colors = sky.festive ? ['#ff6f61', '#ffd95e', '#7ef0a0', '#7fd8ff'] : sky.spooky ? ['#e8862e', '#8d63c7'] : { spring: ['#ff9ed1', '#ffd95e', '#f5f0ff'], autumn: ['#e07b39', '#d1503a', '#e8b23c'], summer: null, winter: null }[sky.season];
  if (!colors) return;
  const behindAC = (x) => x > plan.ac.x - 4 && x < plan.ac.x + plan.ac.w + 3;
  for (let x = 0; x < w; x++) if (!behindAC(x)) r(x, 5 + Math.round(3 * Math.abs(Math.sin((x / 40) * Math.PI))), 1, 1, '#3f6d4c');
  for (let x = 5, i = 0; x < w; x += 10, i++) {
    const y = 6 + Math.round(3 * Math.abs(Math.sin((x / 40) * Math.PI)));
    if (behindAC(x)) continue;
    const c = colors[i % colors.length];
    r(x - 1, y, 3, 3, sky.festive && (i + tick) % 3 === 0 ? lighter(c, 0.7) : c);
  }
}

/** Air conditioner: louvre swings, ribbons flutter, air drifts down. Heats in winter. */
export function drawAC(ctx, plan, sky, t) {
  const r = painter(ctx);
  const { x, y, w, h } = plan.ac;
  r(x - 1, y - 1, w + 2, h + 2, INK);
  r(x, y, w, h, '#f4f6fb'); r(x, y, w, 2, '#ffffff'); r(x, y + h - 5, w, 5, '#cfd5e4');
  const swing = Math.round(1 + Math.sin(t * 1.2));
  r(x + 3, y + h - 4 + swing, w - 6, 1, '#7f88a3');
  const label = sky.heating ? '26°' : sky.season === 'summer' ? '21°' : '23°';
  r(x + w - 19, y + 3, 16, 8, '#223046');
  drawText(ctx, label, x + w - 17, y + 5, sky.heating ? '#ffb35e' : '#7fe8ff');
  r(x + 4, y + 5, 2, 2, Math.floor(t) % 2 ? '#7ef0a0' : '#4b8a5e');
  const air = sky.heating ? '#ffc48a' : '#c9f1ff';
  for (let i = 0; i < 14; i++) {
    const life = (t * 0.45 + i * 0.137) % 1;
    const ax = x + 5 + ((i * 17) % (w - 10)) + Math.sin(life * 6 + i) * 3;
    ctx.globalAlpha = 0.75 * (1 - life);
    r(ax, y + h + 2 + life * 40, 1, 3, air);
    r(ax + 1, y + h + 4 + life * 40, 1, 2, air);
  }
  ctx.globalAlpha = 1;
  for (const [i, c] of [[0, '#ff6f61'], [1, '#ffd95e'], [2, '#6fb4d8']]) {
    for (let k = 0; k < 7; k++) r(x + 9 + i * 13 + Math.sin(t * 7 + k * 0.8 + i) * (k * 0.35), y + h + k, 1, 1, c);
  }
}

export function drawClock(ctx, plan, date) {
  const r = painter(ctx);
  const cx = plan.clockX, cy = 45;
  r(cx - 6, cy - 8, 13, 17, INK); r(cx - 8, cy - 6, 17, 13, INK);
  r(cx - 5, cy - 7, 11, 15, '#fdf6e8'); r(cx - 7, cy - 5, 15, 11, '#fdf6e8');
  for (const [x, y] of [[0, -6], [0, 6], [-6, 0], [6, 0]]) r(cx + x, cy + y, 1, 1, '#a9a2b5');
  const hand = (turn, len, color) => {
    const a = turn * Math.PI * 2 - Math.PI / 2;
    for (let i = 0; i <= len; i++) r(cx + Math.cos(a) * i, cy + Math.sin(a) * i, 1, 1, color);
  };
  const m = date.getMinutes() / 60;
  hand(((date.getHours() % 12) + m) / 12, 3, INK);
  hand(m, 5, INK);
  hand(date.getSeconds() / 60, 5, '#e0603f');
}

export function drawDoor(ctx, plan, open) {
  const r = painter(ctx);
  const { x, y, w, h } = plan.door;
  r(x, y, w, h, '#1f1a30');
  r(x + 3, y + h - 10, w - 6, 10, '#3a3352');
  const half = Math.round((w / 2) * (1 - open));
  for (const [dx, handle] of [[x, x + half - 3], [x + w - half, x + w - half + 1]]) {
    if (half <= 0) break;
    r(dx, y, half, h, '#4f86a6'); r(dx, y, half, 1, '#8fc7e0');
    if (half > 5) { r(dx + 2, y + 5, half - 4, 20, '#a9dcf0'); r(dx + 3, y + 7, 2, 10, '#e3f6ff'); r(handle, y + 28, 2, 6, '#f2cf8a'); }
  }
  r(x + w / 2 - 14, y - 15, 28, 10, INK);
  r(x + w / 2 - 13, y - 14, 26, 8, '#2f9e5b');
  drawText(ctx, 'EXIT', x + w / 2 - textWidth('EXIT') / 2, y - 12, '#eafff0');
}

export function drawBoard(ctx, plan, counts) {
  const { x, y } = plan.board;
  const rows = [['Working', counts.working, '#2f7d4f'], ['Needs you', counts.waiting, '#d1503a'], ['Done', counts.done, '#3f6fb0']];
  rows.forEach(([label, n, color], i) => {
    drawText(ctx, label, x + 4, y + 5 + i * 11, n ? '#3b3550' : '#b4b0c2');
    const s = String(n);
    drawText(ctx, s, x + plan.board.w - 4 - textWidth(s), y + 5 + i * 11, n ? color : '#b4b0c2');
  });
}

// ---- light ------------------------------------------------------------------

/** A round glow with visible steps, so light looks as pixelated as the rest. */
export function glow(radius, color, strength) {
  const steps = clamp(Math.round(radius / 4), 5, 14);
  return sprite(`glow:${radius}:${color}:${strength.toFixed(2)}`, radius * 2, radius * 2, (_, ctx) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = strength / steps;
    for (let step = steps; step > 0; step--) {
      const rr = (radius * step) / steps;
      for (let y = -radius; y < radius; y++) {
        const half = Math.floor(Math.sqrt(Math.max(0, rr * rr - y * y)));
        if (half) ctx.fillRect(radius - half, radius + y, half * 2, 1);
      }
    }
  });
}

/** Light filling an area of the floor and fading out just past its edges. */
export function lightArea(ctx, zone, color, strength) {
  const steps = 9, reach = 4;
  ctx.fillStyle = color;
  ctx.globalAlpha = strength / steps;
  for (let i = 0; i < steps; i++) {
    const out = 14 - i * reach, cut = Math.max(2, 14 - i);
    const x = zone.x - out, y = zone.y - out, w = zone.w + out * 2, h = zone.h + out * 2;
    ctx.fillRect(x + cut, y, w - cut * 2, h);
    ctx.fillRect(x, y + cut, cut, h - cut * 2);
    ctx.fillRect(x + w - cut, y + cut, cut, h - cut * 2);
  }
  ctx.globalAlpha = 1;
}

/** Sunlight falling through the windows onto the floor. */
export function drawSunbeams(ctx, plan, sky, h) {
  if (sky.daylight <= 0 || sky.weather === 'rain') return;
  const lean = (sky.sunPath - 0.5) * -1.1;
  const len = Math.round(Math.min(110, h * 0.28));
  ctx.fillStyle = sky.sky.low;
  ctx.globalAlpha = 0.1 * sky.daylight;
  for (const win of plan.windows) {
    for (const [ox, w] of [[0, (win.w >> 1) - 2], [(win.w >> 1) + 1, (win.w >> 1) - 2]]) {
      for (let y = 0; y < len; y += 2) ctx.fillRect(Math.round(win.x + ox + lean * (y + 20)), WALL + 6 + y, w, 2);
    }
  }
  ctx.globalAlpha = 1;
}
