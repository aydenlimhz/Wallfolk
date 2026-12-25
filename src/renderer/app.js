import { Office } from './office.js';

const FPS = 12; // while someone is walking
const CALM_FPS = 6;
const params = new URLSearchParams(location.search);
const mini = params.has('mini');
const screenSize = { w: Number(params.get('w')) || innerWidth * devicePixelRatio, h: Number(params.get('h')) || innerHeight * devicePixelRatio };
const taskbar = Number(params.get('bottom')) || 0;

document.body.className = mini ? 'mini' : 'wallpaper';
const scene = document.getElementById('scene');
const out = scene.getContext('2d', { willReadFrequently: true }); // see canvas() in pixels.js
const $ = (id) => document.getElementById(id);

// `?time=21.30` pins the clock, for screenshots and for trying things out.
const pinned = /^(\d+)[.:](\d+)$/.exec(params.get('time') || '');
const clock = () => {
  const d = new Date();
  if (pinned) d.setHours(Number(pinned[1]), Number(pinned[2]));
  if (params.has('month')) d.setMonth(Number(params.get('month')) - 1, 12);
  return d;
};

let office = null;
let season = params.get('season') || 'auto';
let latest = { projects: [], counts: { working: 0, waiting: 0, done: 0 } };

/** Screen pixels per art pixel. Busier offices get finer pixels, so everyone fits. */
function scaleFor(projects) {
  const area = projects > 3 ? 800 * 500 : 650 * 406;
  return Math.max(1, Math.round(Math.sqrt((screenSize.w * screenSize.h) / area)));
}

function build(scale) {
  const w = Math.ceil(screenSize.w / scale), h = Math.ceil(screenSize.h / scale);
  const before = office;
  office = new Office({ w, h, bottom: Math.ceil(taskbar / scale), mini, season, clock });
  office.scale = scale;
  scene.width = w;
  scene.height = h;
  if (!mini) {
    scene.style.width = `${(w * scale) / devicePixelRatio}px`;
    scene.style.height = `${(h * scale) / devicePixelRatio}px`;
  }
  office.setState(latest);
  if (before || mini) office.settle();
}

function update(state) {
  latest = state;
  const scale = scaleFor(state.projects.length);
  // Only ever grow finer, so the room does not jump back and forth in size.
  if (!office || scale < office.scale) build(scale);
  else office.setState(state);
  if (mini) showMini();
}

function paint() {
  office.draw(out);
}

let last = performance.now();
let shown = true;
function frame() {
  const now = performance.now();
  if (office && !office.lively && now - last < 950 / CALM_FPS) return;
  const gap = (now - last) / 1000;
  last = now;
  if (office && shown) {
    if (gap > 5) office.settle();
    office.tick(Math.min(gap, 0.25));
    paint();
    if (mini && labelled !== office.plan) showLabels(); // furniture moved after someone left
  }
}

// ---- the mini window's own controls ------------------------------------------

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMini() {
  const { projects, counts } = latest;
  const chips = [['working', `${counts.working} working`], ['waiting', `${counts.waiting} need${counts.waiting === 1 ? 's' : ''} you`], ['done', `${counts.done} done`]]
    .filter(([k]) => counts[k])
    .map(([k, text]) => {
      const chip = el('span', '', k === 'waiting' ? 'urgent' : '');
      chip.append(el('i', '', `dot ${k}`), text);
      return chip;
    });
  $('summary').replaceChildren(...(chips.length ? chips : [el('span', 'Nobody in yet')]));

  showLabels();

  const rows = projects.flatMap((p) => [el('h2', p.name), ...p.agents.map((a) => {
    const row = el('p');
    row.append(el('i', '', `dot ${a.status}`), el('b', a.name), el('small', a.status === 'done' ? 'Done' : a.activity.text));
    return row;
  })]);
  $('list').replaceChildren(...(rows.length ? rows : [el('p', 'Agents show up here when they start working.')]));
}

let labelled = null;
function showLabels() {
  labelled = office.plan;
  $('labels').replaceChildren(...office.plan.areas.map((a) => {
    const label = el('span', a.name);
    label.style.left = `${(a.zone.x / office.w) * 100}%`;
    label.style.top = `${((a.zone.y + 7) / office.h) * 100}%`;
    label.style.setProperty('--tint', a.rug);
    return label;
  }));
}

if (mini) {
  document.querySelector('footer').hidden = false;
  $('labels').hidden = false;
  $('close').onclick = () => window.wallfolk?.hideMini();
  $('summary').onclick = () => {
    const open = $('list').hidden;
    $('list').hidden = !open;
    $('summary').setAttribute('aria-expanded', String(open));
    $('summary').title = open ? 'Back to the office' : 'Show the list of agents';
  };
}

await Promise.all([document.fonts.load('8px Tiny5')]);
window.wallfolk?.onState(update);
window.wallfolk?.onVisible((v) => { shown = v; });
window.wallfolk?.onSeason((s) => { season = s; office?.setSeason(s); });
window.wallfolk?.ready();
setInterval(frame, 1000 / FPS);

// For screenshots: jump ahead without waiting.
window.advance = (seconds) => { for (let i = 0; i < seconds * 10; i++) office.tick(0.1); paint(); };
window.show = (state) => { update(state); paint(); };
