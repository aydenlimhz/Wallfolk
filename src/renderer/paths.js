// Walking around the furniture: breadth-first search on a coarse grid.
export const CELL = 4;

export class Floor {
  constructor(w, h) {
    this.cols = Math.ceil(w / CELL);
    this.rows = Math.ceil(h / CELL);
    this.blocked = new Uint8Array(this.cols * this.rows);
  }

  block(x, y, w, h) {
    const x1 = Math.max(0, Math.floor(x / CELL)), x2 = Math.min(this.cols - 1, Math.floor((x + w - 1) / CELL));
    const y1 = Math.max(0, Math.floor(y / CELL)), y2 = Math.min(this.rows - 1, Math.floor((y + h - 1) / CELL));
    for (let cy = y1; cy <= y2; cy++) this.blocked.fill(1, cy * this.cols + x1, cy * this.cols + x2 + 1);
  }

  isFree(x, y) {
    const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL);
    return cx >= 0 && cy >= 0 && cx < this.cols && cy < this.rows && !this.blocked[cy * this.cols + cx];
  }

  nearestFree(cell) {
    if (!this.blocked[cell]) return cell;
    const cx = cell % this.cols, cy = Math.floor(cell / this.cols);
    for (let d = 1; d < Math.max(this.cols, this.rows); d++) {
      for (let y = cy - d; y <= cy + d; y++) {
        for (let x = cx - d; x <= cx + d; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== d || x < 0 || y < 0 || x >= this.cols || y >= this.rows) continue;
          if (!this.blocked[y * this.cols + x]) return y * this.cols + x;
        }
      }
    }
    return cell;
  }

  cellAt(x, y) {
    const cx = Math.max(0, Math.min(this.cols - 1, Math.floor(x / CELL)));
    const cy = Math.max(0, Math.min(this.rows - 1, Math.floor(y / CELL)));
    return this.nearestFree(cy * this.cols + cx);
  }

  /** Corner points from `from` to `to`, ending exactly on `to`. */
  path(from, to) {
    const { cols, blocked } = this;
    const start = this.cellAt(from.x, from.y), goal = this.cellAt(to.x, to.y);
    // Searched backwards, so following `next` from the start leads to the goal.
    const next = new Int32Array(blocked.length).fill(-1);
    next[goal] = goal;
    const queue = [goal];
    for (let i = 0; i < queue.length && next[start] < 0; i++) {
      const c = queue[i], x = c % cols;
      for (const n of [x > 0 ? c - 1 : -1, x < cols - 1 ? c + 1 : -1, c - cols, c + cols]) {
        if (n >= 0 && n < blocked.length && next[n] < 0 && !blocked[n]) {
          next[n] = c;
          queue.push(n);
        }
      }
    }
    if (next[start] < 0) return [{ x: to.x, y: to.y }];
    const points = [];
    let heading = 0;
    for (let c = start; c !== goal; c = next[c]) {
      const step = next[c] - c;
      if (step !== heading) points.push({ x: (c % cols) * CELL + CELL / 2, y: Math.floor(c / cols) * CELL + CELL / 2 });
      heading = step;
    }
    points.push({ x: (goal % cols) * CELL + CELL / 2, y: Math.floor(goal / cols) * CELL + CELL / 2 }, { x: to.x, y: to.y });
    return points;
  }
}
