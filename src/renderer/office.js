import { canvas, clamp, darker, drawText, ellipsize, hash, lighter, painter, random, textWidth, wrap } from './pixels.js';
import { cat, lookOf, person } from './people.js';
import * as F from './furniture.js';
import * as R from './room.js';
import { climate } from './climate.js';
import { MAX_PROJECTS, planOffice } from './layout.js';

const INK = '#2a2036';
const WALK_SPEED = 42;
const QUIET = { id: '~quiet', name: 'Nobody in yet', need: 0 };

/** The whole scene: who is in, where they are, and how it all looks right now. */
export class Office {
  constructor({ w, h, bottom = 0, mini = false, season = 'auto', clock = () => new Date() }) {
    Object.assign(this, { w, h, bottom, mini, season, clock });
    this.t = 0;
    this.counts = { working: 0, waiting: 0, done: 0 };
    this.workers = new Map();
    this.order = []; // project ids, in the order they got their corner
    this.pitches = new Map();
    this.hidden = 0;
    this.doorOpen = 0;
    this.nextEntry = 0;
    this.light = canvas(w, h);
    this.rand = random(Date.now());
    this.cat = { x: w * 0.5, y: h * 0.7, path: [], rest: 4, pose: 'sit' };
    this.vacuum = { x: w * 0.3, y: h * 0.6, path: [], rest: 2 };
    this.wall = R.wallPlan(w);
    this.door = { x: this.wall.door.x + this.wall.door.w / 2, y: R.WALL + 3 };
    this.sky = climate(this.clock(), this.season);
    this.relayout();
  }

  setSeason(season) {
    this.season = season;
    this.sky = climate(this.clock(), season);
    this.relayout();
  }

  // ---- who is in ------------------------------------------------------------

  setState({ projects, counts }) {
    this.counts = counts;
    const present = new Map();
    for (const p of projects) for (const a of p.agents) if (a.status !== 'done') present.set(a.id, { ...a, project: p });
    const live = new Map(projects.map((p) => [p.id, p]));

    // A project keeps its corner while it has agents, recent results, or people still walking out.
    const leaving = new Set([...this.workers.values()].map((k) => k.projectId));
    this.order = this.order.filter((id) => live.has(id) || leaving.has(id));
    const newcomers = projects.filter((p) => !this.order.includes(p.id))
      .sort((a, b) => busy(b) - busy(a));
    for (const p of newcomers) {
      if (this.order.length >= MAX_PROJECTS) {
        const idle = this.order.findIndex((id) => !leaving.has(id) && !busy(live.get(id)));
        if (idle < 0 || !busy(p)) continue;
        this.order.splice(idle, 1);
      }
      this.order.push(p.id);
    }
    this.hidden = projects.filter((p) => busy(p) && !this.order.includes(p.id)).length;
    this.live = live;

    for (const [id, worker] of this.workers) {
      const agent = present.get(id);
      if (agent) {
        worker.agent = agent;
        worker.projectName = agent.project.name;
        if (worker.mode === 'out' || worker.mode === 'cheer') this.send(worker, 'in');
      } else if (worker.mode === 'sit') {
        worker.mode = 'cheer';
        worker.timer = 2.2;
      } else if (worker.mode === 'queue') {
        this.workers.delete(id);
      } else if (worker.mode === 'in') this.send(worker, 'out');
    }
    for (const [id, agent] of present) {
      if (this.workers.has(id) || !this.order.includes(agent.project.id)) continue;
      this.workers.set(id, {
        id, agent, projectId: agent.project.id, projectName: agent.project.name, mode: 'queue', desk: -1, dir: 'down', path: [], step: 0, timer: 0,
        x: this.door.x, y: this.door.y, look: lookOf(id, this.sky.festive), beat: hash(id) % 1000,
      });
    }
    this.assignDesks();
  }

  assignDesks() {
    const need = new Map();
    // Whoever is still outside for lack of a desk gets another look at the free ones.
    for (const w of this.workers.values()) if (w.mode === 'queue') w.desk = -1;
    for (const w of this.workers.values()) {
      if (w.desk < 0) {
        const taken = new Set([...this.workers.values()].filter((o) => o.projectId === w.projectId).map((o) => o.desk));
        w.desk = 0;
        while (taken.has(w.desk)) w.desk++;
      }
      need.set(w.projectId, Math.max(need.get(w.projectId) || 0, w.desk + 1));
    }
    this.need = need;
    const key = JSON.stringify([this.order, this.order.map((id) => need.get(id) || 0), this.sky.season, this.sky.festive, this.sky.spooky]);
    if (key !== this.layoutKey) {
      this.layoutKey = key;
      this.relayout();
    }
  }

  relayout() {
    const names = new Map([...this.workers.values()].map((w) => [w.projectId, w.projectName]));
    const projects = this.order.map((id) => ({
      id, name: this.live?.get(id)?.name || names.get(id) || '', need: this.need?.get(id) || 0, pitch: this.pitches.get(id),
    }));
    this.plan = planOffice({ w: this.w, h: this.h, bottom: this.bottom, projects: projects.length ? projects : [QUIET], sky: this.sky, door: this.door });
    this.pitches = new Map(this.plan.areas.map((a) => [a.id, a.pitch]));
    this.areas = new Map(this.plan.areas.map((a) => [a.id, a]));
    this.backdrop = null;
    this.backdropLit = false;
    for (const w of this.workers.values()) {
      if (w.mode !== 'out' && w.mode !== 'queue' && !this.seatOf(w)) { // the area shrank and this desk is gone
        Object.assign(w, { mode: 'queue', desk: -1, path: [], x: this.door.x, y: this.door.y });
      } else if (w.mode === 'sit' || w.mode === 'cheer') Object.assign(w, this.seatOf(w));
      else if (w.mode !== 'queue') this.send(w, w.mode);
    }
    for (const pet of [this.cat, this.vacuum]) {
      pet.path = [];
      if (!this.plan.floor.isFree(pet.x, pet.y)) Object.assign(pet, this.freeSpot());
    }
  }

  seatOf(worker) {
    const desk = this.areas.get(worker.projectId)?.desks[worker.desk];
    return desk && { x: desk.seat.x, y: desk.seat.y };
  }

  send(worker, mode) {
    const goal = mode === 'in' ? this.seatOf(worker) : { x: this.door.x, y: this.door.y - 3 };
    worker.mode = mode;
    worker.path = goal ? this.plan.floor.path(worker, goal) : [];
  }

  /** Skip the walking: used when the scene was hidden for a while. */
  settle() {
    for (const [id, w] of this.workers) {
      if (w.mode === 'out' || w.mode === 'cheer') this.workers.delete(id);
      else if (this.seatOf(w)) Object.assign(w, this.seatOf(w), { mode: 'sit', path: [] });
    }
    this.assignDesks();
  }

  freeSpot() {
    for (let i = 0; i < 60; i++) {
      const x = 12 + this.rand() * (this.w - 24), y = R.WALL + 8 + this.rand() * (this.h - this.bottom - R.WALL - 14);
      if (this.plan.floor.isFree(x, y)) return { x, y };
    }
    return { x: this.door.x, y: this.door.y + 6 };
  }

  // ---- time passing ---------------------------------------------------------

  tick(dt) {
    this.t += dt;
    const sky = climate(this.clock(), this.season);
    const turned = sky.season !== this.sky.season || sky.festive !== this.sky.festive || sky.spooky !== this.sky.spooky;
    this.sky = sky;
    if (turned) this.assignDesks();

    this.nextEntry -= dt;
    let nearDoor = false;
    for (const [id, w] of this.workers) {
      if (w.mode === 'queue' && this.nextEntry <= 0 && this.seatOf(w)) {
        this.nextEntry = 0.55;
        this.send(w, 'in');
      }
      if (w.mode === 'cheer' && (w.timer -= dt) <= 0) this.send(w, 'out');
      if (w.mode === 'in' || w.mode === 'out') {
        const arrived = walk(w, dt, WALK_SPEED);
        if (Math.hypot(w.x - this.door.x, w.y - this.door.y) < 24) nearDoor = true;
        if (arrived && w.mode === 'in') w.mode = 'sit';
        else if (arrived) {
          this.workers.delete(id);
          this.assignDesks();
        }
      }
    }
    this.doorOpen = clamp(this.doorOpen + (nearDoor ? dt : -dt) * 4, 0, 1);
    this.tickCat(dt);
    this.tickVacuum(dt);
  }

  tickCat(dt) {
    const c = this.cat;
    if (c.path.length) {
      if (walk(c, dt, 20)) {
        c.pose = this.rand() < 0.4 + this.sky.dark * 0.4 ? 'sleep' : 'sit';
        c.rest = c.pose === 'sleep' ? 25 + this.rand() * 50 : 5 + this.rand() * 10;
      }
    } else if ((c.rest -= dt) <= 0) {
      c.pose = 'walk';
      c.path = this.plan.floor.path(c, this.freeSpot());
    }
  }

  tickVacuum(dt) {
    const v = this.vacuum;
    if (v.path.length) walk(v, dt, 13);
    else if ((v.rest -= dt) <= 0) {
      v.rest = 1.5;
      v.path = this.plan.floor.path(v, this.freeSpot());
    }
  }

  /** Is anyone on their feet? If not, fewer frames will do. */
  get lively() {
    return this.cat.path.length > 0 || [...this.workers.values()].some((w) => w.mode !== 'sit');
  }

  // ---- drawing --------------------------------------------------------------

  draw(ctx) {
    const { t, sky, wall, w, h } = this;
    const tick = Math.floor(t * 5);
    const date = this.clock();
    if (!this.backdrop) this.backdrop = this.paintBackdrop();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.backdrop, 0, 0);
    R.drawOutside(ctx, w, wall, sky, t);
    R.drawFrames(ctx, wall, sky);
    R.drawClock(ctx, wall, date);
    R.drawBoard(ctx, wall, this.counts);
    R.drawDoor(ctx, wall, this.doorOpen);
    R.drawSunbeams(ctx, wall, sky, h);
    this.drawThings(ctx, tick);
    R.drawAC(ctx, wall, sky, t);
    this.drawLight(ctx, tick);
    R.drawGarland(ctx, w, wall, sky, Math.floor(t * 1.5));
    this.drawBubbles(ctx, tick);
    if (!this.mini) this.drawSigns(ctx); // the mini window has larger labels of its own
  }

  paintBackdrop() {
    const c = canvas(this.w, this.h);
    const ctx = c.getContext('2d');
    R.drawFloor(ctx, this.w, this.h);
    R.drawWall(ctx, this.w, this.wall, this.sky);
    const r = painter(ctx);
    const rug = (z, color) => {
      const edge = darker(color, 0.25), inner = lighter(color, 0.12);
      ctx.globalAlpha = 0.86;
      r(z.x, z.y, z.w, z.h, color);
      ctx.globalAlpha = 1;
      r(z.x, z.y, z.w, 2, edge); r(z.x, z.y + z.h - 2, z.w, 2, edge); r(z.x, z.y, 2, z.h, edge); r(z.x + z.w - 2, z.y, 2, z.h, edge);
      for (let x = z.x + 6; x < z.x + z.w - 8; x += 8) { r(x, z.y + 4, 4, 1, inner); r(x, z.y + z.h - 5, 4, 1, inner); }
      for (let y = z.y + 12; y < z.y + z.h - 10; y += 12) for (let x = z.x + 10 + ((y / 12) % 2 | 0) * 8; x < z.x + z.w - 8; x += 16) r(x, y, 1, 1, inner);
    };
    for (const a of this.plan.areas) rug(a.zone, a.id === QUIET.id ? '#8e8a9c' : a.rug);
    for (const z of this.plan.spare) rug(z, '#b9a48c');
    r(this.door.x - 16, R.WALL + 1, 32, 9, '#5b647f');
    r(this.door.x - 14, R.WALL + 3, 28, 5, '#76809e');
    return c;
  }

  drawThings(ctx, tick) {
    const things = [];
    const add = (z, img, x, y) => things.push({ z, img, x, y });
    const seated = new Map();
    for (const w of this.workers.values()) {
      if (w.mode === 'sit' || w.mode === 'cheer') seated.set(`${w.projectId}:${w.desk}`, w);
      else if (w.mode !== 'queue') {
        add(w.y, person(w.look, w.dir === 'left' ? 'side' : w.dir, Math.floor(w.step) % 4), w.x - 9, w.y - 29);
        things.at(-1).flip = w.dir === 'left';
      }
    }

    for (const a of this.plan.areas) {
      a.desks.forEach((d, i) => {
        const w = seated.get(`${a.id}:${i}`);
        add(d.y - 6, F.chair(darker(a.id === QUIET.id ? '#8e8a9c' : a.rug, 0.2)), d.x + 12, d.y - 14);
        if (w) this.drawSeated(add, w, d, tick);
        add(d.y + 17, F.desk(d.seed), d.x, d.y - 8);
        const working = w && w.mode === 'sit';
        add(d.y + 18, F.laptop(F.BRAND[w?.agent.source] || F.BRAND.custom, Boolean(working), tick + d.seed), d.x + 13, d.y - 5);
        if (working && w.agent.status === 'working') {
          const hands = this.handBeat(w, tick);
          things.push({ z: d.y + 19, hands, x: d.x + 11, y: d.y + 3, skin: w.look.skin });
        }
      });
    }

    const slow = Math.floor(tick / 2);
    const draw = {
      coffee: () => F.coffeeBar(slow), cooler: () => F.cooler(slow), arcade: () => F.arcade(slow), sofa: (p) => F.sofa(p.tint), table: F.table,
      plant: (p) => F.plant(p.variant), shelf: (p) => F.shelf(p.seed), tree: () => F.tree(Math.floor(tick / 3)), gifts: F.gifts, pumpkin: F.pumpkin, fan: () => F.fan(tick), flowers: F.flowers,
    };
    for (const p of this.plan.props) add(p.z, draw[p.kind](p), p.x, p.y);

    const c = this.cat;
    const pose = c.path.length ? 'walk' : c.pose === 'walk' ? 'sit' : c.pose;
    add(c.y, cat(pose, pose === 'walk' ? Math.floor(c.step || 0) % 4 : Math.floor(tick / 5)), c.x - 10, c.y - 14);
    things.at(-1).flip = c.dir === 'left' && pose === 'walk';
    add(this.vacuum.y, F.vacuum(tick), this.vacuum.x - 8, this.vacuum.y - 8);

    things.sort((a, b) => a.z - b.z);
    const r = painter(ctx);
    for (const o of things) {
      if (o.hands) {
        r(o.x, o.y + o.hands[0], 3, 2, o.skin);
        r(o.x + 19, o.y + o.hands[1], 3, 2, o.skin);
      } else if (o.flip) {
        ctx.save();
        ctx.translate(Math.round(o.x) + o.img.width, Math.round(o.y));
        ctx.scale(-1, 1);
        ctx.drawImage(o.img, 0, 0);
        ctx.restore();
      } else ctx.drawImage(o.img, Math.round(o.x), Math.round(o.y));
    }
  }

  drawSeated(add, w, d, tick) {
    const beat = tick + w.beat;
    let pose = 'sit', step = 0, bob = 0;
    if (w.mode === 'cheer') { pose = 'stretch'; step = beat % 2; bob = -4; }
    else if (w.agent.status === 'waiting') { pose = 'raise'; step = Math.floor(beat / 2) % 2; }
    else if (beat % 23 < 2) bob = 1; // a small nod now and then
    add(d.y - 1, person(w.look, pose, step), d.x + 13, d.y - 23 + bob);
  }

  handBeat(w, tick) {
    const kind = w.agent.activity.kind;
    const beat = tick + w.beat;
    if (kind === 'typing' || kind === 'running') return [beat % 2, (beat + 1) % 2];
    if (kind === 'thinking' || kind === 'talking') return [0, Math.floor(beat / 6) % 2];
    return [0, beat % 9 === 0 ? 1 : 0];
  }

  drawLight(ctx, tick) {
    if (this.sky.dark < 0.03) return;
    // Light is the costliest thing here and hardly changes: repaint it once a second, or when someone sits down.
    const seated = [...this.workers.values()].filter((o) => o.mode === 'sit').length;
    const key = `${Math.floor(tick / 5)}:${seated}`;
    if (key !== this.lightKey || !this.backdropLit) {
      this.lightKey = key;
      this.backdropLit = true;
      this.paintLight(tick);
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.light, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  paintLight(tick) {
    const { sky, light, w, h } = this;
    const l = light.getContext('2d');
    l.globalCompositeOperation = 'source-over';
    l.fillStyle = sky.sky.light;
    l.fillRect(0, 0, w, h);
    l.globalCompositeOperation = 'lighter';
    const k = sky.dark;
    const shine = (x, y, radius, color, strength) => l.drawImage(R.glow(radius, color, Math.round(strength * k * 10) / 10), Math.round(x - radius), Math.round(y - radius));
    const occupied = new Set([...this.workers.values()].filter((o) => o.mode !== 'queue').map((o) => o.projectId));
    for (const a of this.plan.areas) {
      if (!occupied.has(a.id)) continue; // last one out turns off the lights
      R.lightArea(l, a.zone, '#e0ab70', 0.85 * k);
    }
    for (const o of this.workers.values()) if (o.mode === 'sit') shine(o.x, o.y - 6, 24, '#8fa8e8', 0.4);
    const lounge = this.plan.lounge;
    if (lounge) R.lightArea(l, lounge, '#c9864e', 0.45 * k);
    for (const p of this.plan.props) {
      if (p.kind === 'tree') shine(p.x + 20, p.y + 30, 44, ['#c98f4e', '#c96a5e', '#5e9ac9', '#c96a9e'][Math.floor(tick / 5) % 4], 0.6);
      if (p.kind === 'arcade') shine(p.x + 12, p.y + 18, 30, '#6ad48c', 0.5);
      if (p.kind === 'pumpkin') shine(p.x + 9, p.y + 9, 26, '#e8862e', 0.7);
    }
    shine(this.wall.ac.x + 37, this.wall.ac.y + 7, 20, '#b8b0a0', 0.9);
    shine(this.door.x, this.wall.door.y - 10, 34, '#3fbf78', 0.7);
    shine(this.door.x, this.wall.door.y + 34, 46, '#b98d5e', 0.7);
    shine(this.wall.board.x + 31, 34, 46, '#d9b98e', 0.7);
    l.fillStyle = '#ffffff';
    for (const win of this.wall.windows) l.fillRect(win.x, win.y, win.w, win.h); // outside has its own darkness
  }

  drawSigns(ctx) {
    const r = painter(ctx);
    this.plan.areas.forEach((a, i) => {
      const last = i === this.plan.areas.length - 1 && this.hidden;
      const crowd = [...this.workers.values()].filter((w) => w.projectId === a.id && !this.seatOf(w)).length;
      const tail = [crowd ? `+${crowd}` : '', last ? `(+${this.hidden} more projects)` : ''].filter(Boolean).join(' ');
      const label = `${ellipsize(a.name, a.zone.w - 40)}${tail ? ` ${tail}` : ''}`;
      const w = textWidth(label) + 14, x = Math.round(a.zone.x + 8), y = a.zone.y - 13;
      const tint = a.id === QUIET.id ? '#8e8a9c' : a.rug;
      r(x - 1, y - 1, w + 2, 14, INK);
      r(x, y, w, 12, darker(tint, 0.45)); r(x, y, w, 1, lighter(tint, 0.2)); r(x, y, 3, 12, lighter(tint, 0.2));
      drawText(ctx, label, x + 8, y + 4, '#fff6e0');
    });
  }

  drawBubbles(ctx, tick) {
    const all = [...this.workers.values()].filter((w) => w.mode !== 'queue').sort((a, b) => a.y - b.y);
    for (const w of all) {
      const seated = w.mode === 'sit';
      const waiting = seated && w.agent.status === 'waiting';
      if (w.mode === 'in') continue;
      const kind = !seated ? 'done' : waiting ? 'waiting' : w.agent.activity.kind;
      const top = seated ? w.y - 23 : w.mode === 'cheer' ? w.y - 27 : w.y - 30;
      const hop = waiting ? Math.floor(tick / 2) % 2 : 0;
      let lines = [];
      if (!this.mini) {
        const max = (this.areas.get(w.projectId)?.pitch || 60) - 18;
        // Mostly what it is doing right now; every few seconds, the job as a whole.
        const showJob = (Math.floor((this.t + w.beat) / 5) % 3) === 2;
        if (seated) lines = wrap(showJob && !waiting ? w.agent.name : w.agent.activity.text, Math.min(max, 100), 2);
        else lines = [w.mode === 'cheer' ? 'Done!' : 'Bye!'];
        drawBubble(ctx, w.x, top - hop, kind, lines, tick, waiting ? '#ffe27a' : showJob && seated ? '#dfe9ff' : '#fffaf0');
      } else drawBubble(ctx, w.x, top - hop, kind, lines, tick, waiting ? '#ffe27a' : '#fffaf0');
    }
  }
}

const busy = (project) => (project ? project.agents.filter((a) => a.status !== 'done').length : 0);

function drawBubble(ctx, cx, bottom, kind, lines, tick, fill) {
  const r = painter(ctx);
  const text = lines.length ? Math.max(...lines.map(textWidth)) + 3 : 0;
  const w = 13 + text, h = Math.max(13, 4 + lines.length * 8);
  const x = Math.round(cx - w / 2), y = Math.round(bottom - h - 3);
  r(x + 1, y - 1, w - 2, h + 2, INK); r(x - 1, y + 1, w + 2, h - 2, INK); r(x, y, w, h, INK);
  r(x + 1, y, w - 2, h, fill); r(x, y + 1, w, h - 2, fill);
  r(cx - 2, y + h, 4, 1, fill); r(cx - 3, y + h, 1, 1, INK); r(cx + 2, y + h, 1, 1, INK);
  r(cx - 1, y + h + 1, 2, 1, fill); r(cx - 2, y + h + 1, 1, 1, INK); r(cx + 1, y + h + 1, 1, 1, INK); r(cx - 1, y + h + 2, 2, 1, INK);
  ctx.drawImage(F.icon(kind, tick), x + 2, y + Math.round((h - 9) / 2));
  lines.forEach((line, i) => drawText(ctx, line, x + 13, y + (lines.length === 1 ? 4 : 2) + i * 8, '#3b3050'));
}

/** Move along `who.path`. Returns true on arrival. */
function walk(who, dt, speed) {
  let left = speed * dt;
  who.step = (who.step || 0) + dt * (speed / 5);
  while (left > 0 && who.path.length) {
    const p = who.path[0];
    const dx = p.x - who.x, dy = p.y - who.y, d = Math.hypot(dx, dy);
    if (d > 0.5) who.dir = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'left' : 'side') : dy < 0 ? 'up' : 'down';
    if (d <= left) {
      who.x = p.x; who.y = p.y;
      who.path.shift();
      left -= d;
    } else {
      who.x += (dx / d) * left; who.y += (dy / d) * left;
      left = 0;
    }
  }
  return who.path.length === 0;
}
