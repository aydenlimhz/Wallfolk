import { hash, pick } from './pixels.js';
import { Floor } from './paths.js';
import { WALL } from './room.js';

const RUGS = ['#6f8fc4', '#c9786a', '#6fa886', '#a585c4', '#cfa35a', '#5fa6ab', '#c47d9c'];
const PITCHES = [84, 74, 66, 58, 50, 46];
const DESK_ROW = 54;
const FIRST_DESK = 46;
const DESK_FRONT = 17; // room for the sign, a speech bubble and a head above the first desk
export const MAX_PROJECTS = 7;

// [columns, rows] of floor areas for a given number of projects. There is always one spare for the lounge.
const GRID = { 1: [2, 1], 2: [3, 1], 3: [2, 2], 4: [3, 2], 5: [3, 2], 6: [4, 2], 7: [4, 2] };

/**
 * Split the floor into one area per project plus a lounge, and place all furniture.
 * projects: [{ id, name, need, pitch? }], where `need` is how many desks are wanted.
 */
export function planOffice({ w, h, bottom, projects, sky, door }) {
  const [a, b] = GRID[Math.max(1, projects.length)];
  const [cols, rows] = w >= h ? [a, b] : [b, a];
  const left = 10, right = w - 10, top = WALL + 14, end = h - bottom - 5, gap = 12;
  const cellH = Math.floor((end - top - gap * (rows - 1)) / rows);
  const lopsided = projects.length === 1 && cols === 2;
  const zones = [];
  for (let i = 0; i < cols * rows; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    const usable = right - left - gap * (cols - 1);
    const cw = lopsided ? Math.floor(usable * (c ? 0.38 : 0.62)) : Math.floor(usable / cols);
    const x = lopsided && c ? left + Math.floor(usable * 0.62) + gap : left + c * (cw + gap);
    zones.push({ x, y: top + r * (cellH + gap), w: cw, h: cellH });
  }

  const floor = new Floor(w, h);
  floor.block(0, 0, w, WALL + 1);
  floor.block(0, h - bottom, w, bottom);
  const props = [];
  const put = (kind, x, y, pw, ph, opts = {}) => {
    props.push({ kind, x: Math.round(x), y: Math.round(y), z: Math.round(y + ph), ...opts });
    const depth = Math.min(ph, opts.depth ?? 12);
    floor.block(x - 1, y + ph - depth, pw + 2, depth);
  };

  const areas = projects.map((p, i) => deskArea(p, zones[i], floor, put));
  const spare = zones.slice(projects.length);
  if (spare[0]) furnishLounge(spare[0], put, sky);
  for (const z of spare.slice(1)) furnishLibrary(z, put);

  floor.blocked.fill(0, floor.cellAt(door.x, WALL + 6), floor.cellAt(door.x, WALL + 6) + 1);
  return { areas, props, floor, lounge: spare[0], spare };
}

function deskArea(project, zone, floor, put) {
  const maxRows = Math.max(1, 1 + Math.floor((zone.h - FIRST_DESK - DESK_FRONT) / DESK_ROW));
  const fit = (pitch) => Math.max(1, Math.floor((zone.w - 8) / pitch));
  let pitch = PITCHES.find((p) => p <= (project.pitch || 999) && fit(p) >= 2 && fit(p) * maxRows >= project.need);
  pitch = pitch || PITCHES.findLast((p) => fit(p) >= 1);
  const cols = fit(pitch);
  const rows = Math.min(maxRows, Math.max(2, Math.ceil(project.need / cols)));
  const x0 = zone.x + (zone.w - cols * pitch) / 2 + (pitch - 44) / 2;
  // Use what height is left: first clear the sign, then spread the rows a little.
  const slack = Math.max(0, zone.h - FIRST_DESK - DESK_FRONT - 4 - (rows - 1) * DESK_ROW);
  const first = zone.y + FIRST_DESK + Math.min(7, slack);
  const desks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = Math.round(x0 + c * pitch), y = first + r * DESK_ROW;
      desks.push({ x, y, seat: { x: x + 22, y: y - 1 }, seed: hash(`${project.id}:${r}:${c}`) });
      floor.block(x - 1, y + 4, 46, 13);
    }
  }
  const used = first + (rows - 1) * DESK_ROW + 24;
  const spare = zone.y + zone.h - used;
  if (spare > 50) {
    put('shelf', zone.x + zone.w / 2 - 21, zone.y + zone.h - 46, 42, 40, { seed: hash(project.id) });
    put('plant', zone.x + 8, zone.y + zone.h - 38, 20, 32, { variant: 0 });
    put('plant', zone.x + zone.w - 28, zone.y + zone.h - 38, 20, 32, { variant: 1 });
  }
  return { ...project, zone, desks, pitch, rug: pick(RUGS, hash(project.id) >>> 4) };
}

function furnishLounge(z, put, sky) {
  const cx = z.x + z.w / 2;
  put('coffee', z.x + 6, z.y + 2, 54, 42);
  put('cooler', z.x + 66, z.y + 8, 16, 36);
  put('arcade', z.x + z.w - 32, z.y + 2, 24, 44);
  put('sofa', cx - 29, z.y + z.h - 62, 58, 27, { tint: '#c9604f' });
  put('table', cx - 17, z.y + z.h - 27, 34, 18);
  put('plant', z.x + 8, z.y + z.h - 40, 20, 32, { variant: 2 });
  const rx = z.x + z.w - 8, by = z.y + z.h - 6;
  if (sky.festive) {
    put('tree', rx - 40, by - 62, 40, 60);
    if (z.w > 200) put('gifts', rx - 76, by - 16, 34, 16, { depth: 8 });
  } else if (sky.spooky) {
    put('pumpkin', rx - 20, by - 16, 18, 16);
    if (z.w > 200) put('pumpkin', rx - 42, by - 18, 18, 16);
  } else if (sky.season === 'summer') put('fan', rx - 20, by - 34, 18, 34);
  else if (sky.season === 'spring') put('flowers', rx - 20, by - 24, 18, 24);
  else put('plant', rx - 22, by - 32, 20, 32, { variant: 1 });
}

function furnishLibrary(z, put) {
  const n = Math.min(4, Math.floor((z.w - 30) / 46));
  for (let i = 0; i < n; i++) put('shelf', z.x + z.w / 2 - n * 23 + i * 46 + 2, z.y + 4, 42, 40, { seed: i * 13 + 5 });
  put('sofa', z.x + z.w / 2 - 29, z.y + z.h - 58, 58, 27, { tint: '#5b7fb0' });
  put('table', z.x + z.w / 2 - 17, z.y + z.h - 25, 34, 18);
  put('plant', z.x + 6, z.y + z.h - 38, 20, 32, { variant: 0 });
  put('plant', z.x + z.w - 26, z.y + z.h - 38, 20, 32, { variant: 1 });
}
