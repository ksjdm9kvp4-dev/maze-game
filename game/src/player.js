// player.js — the lantern-bearer: smooth movement with wall collision,
// click-to-walk path following, and step counting.
//
// Position is in cell units (cell centres are at integer + 0.5 offsets in
// drawing code; here x,y are continuous cell coordinates where the centre
// of cell (cx, cy) is exactly (cx, cy)). Walls are segments on cell edges
// with a thickness, so the bearer slides along hedges instead of sticking.

import { cellAt, findPath } from './maze-gen.js';
import { clamp } from './rng.js';

const WALL_HALF = 0.13; // half thickness of a wall, in cells

export class Player {
  constructor(maze) {
    this.maze = maze;
    this.x = maze.start.x;
    this.y = maze.start.y;
    this.radius = 0.27;
    this.facing = 1;          // 1 = right, -1 = left (for the sprite)
    this.bobPhase = 0;        // walk-cycle animation clock
    this.moving = false;
    this.steps = 0;           // cells entered — the counted run
    this.cellX = maze.start.x;
    this.cellY = maze.start.y;
    this.path = null;         // click-to-walk queue of [x, y] cells
    this.bumpCooldown = 0;
  }

  get cell() { return [Math.round(this.x), Math.round(this.y)]; }

  /** Ask the bearer to walk to a cell along the corridors. */
  walkTo(tx, ty) {
    const [cx, cy] = this.cell;
    const path = findPath(this.maze, cx, cy, tx, ty);
    if (path && path.length > 1) this.path = path.slice(1);
    return Boolean(path);
  }

  stopWalking() { this.path = null; }

  /**
   * Advance one frame. input = {dx, dy, sprint} from the keyboard; when no
   * key is held the click-to-walk path drives instead. Returns events:
   * { enteredCell, bumped } for sound and fog updates.
   */
  update(dt, input) {
    const speed = input.sprint ? 6.4 : 4.1; // cells per second
    let vx = input.dx, vy = input.dy;
    if (vx !== 0 || vy !== 0) {
      this.path = null; // keyboard always wins over a queued walk
      const len = Math.hypot(vx, vy);
      vx = (vx / len) * speed;
      vy = (vy / len) * speed;
    } else if (this.path && this.path.length > 0) {
      const [tx, ty] = this.path[0];
      const dx = tx - this.x, dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.06) {
        this.path.shift();
      } else {
        vx = (dx / dist) * speed;
        vy = (dy / dist) * speed;
      }
    }

    this.moving = vx !== 0 || vy !== 0;
    let bumped = false;
    if (this.moving) {
      const beforeX = this.x, beforeY = this.y;
      this.moveAxis(vx * dt, 0);
      this.moveAxis(0, vy * dt);
      const moved = Math.hypot(this.x - beforeX, this.y - beforeY);
      if (moved < speed * dt * 0.25 && this.bumpCooldown <= 0) {
        bumped = true;
        this.bumpCooldown = 0.35;
        this.path = null;
      }
      if (vx !== 0) this.facing = vx > 0 ? 1 : -1;
      this.bobPhase += dt * (input.sprint ? 13 : 9.5);
    }
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);

    const [cx, cy] = this.cell;
    let enteredCell = false;
    if (cx !== this.cellX || cy !== this.cellY) {
      this.cellX = cx;
      this.cellY = cy;
      this.steps++;
      enteredCell = true;
    }
    return { enteredCell, bumped };
  }

  /** Move along one axis, then push out of any wall segment overlapped. */
  moveAxis(dx, dy) {
    this.x += dx;
    this.y += dy;
    const r = this.radius;
    // Only walls of nearby cells can touch the bearer.
    const minCx = Math.floor(this.x - 1), maxCx = Math.ceil(this.x + 1);
    const minCy = Math.floor(this.y - 1), maxCy = Math.ceil(this.y + 1);
    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const c = cellAt(this.maze, cx, cy);
        if (!c) continue;
        if (c.n) this.pushOut(cx - 0.5, cy - 0.5 - WALL_HALF, cx + 0.5, cy - 0.5 + WALL_HALF);
        if (c.s) this.pushOut(cx - 0.5, cy + 0.5 - WALL_HALF, cx + 0.5, cy + 0.5 + WALL_HALF);
        if (c.w) this.pushOut(cx - 0.5 - WALL_HALF, cy - 0.5, cx - 0.5 + WALL_HALF, cy + 0.5);
        if (c.e) this.pushOut(cx + 0.5 - WALL_HALF, cy - 0.5, cx + 0.5 + WALL_HALF, cy + 0.5);
      }
    }
    this.x = clamp(this.x, -0.5 + r, this.maze.cols - 0.5 - r);
    this.y = clamp(this.y, -0.5 + r, this.maze.rows - 0.5 - r);
  }

  /** Circle vs axis-aligned box: push the circle out along the shallow axis. */
  pushOut(x0, y0, x1, y1) {
    const r = this.radius;
    const nearX = clamp(this.x, x0, x1);
    const nearY = clamp(this.y, y0, y1);
    const dx = this.x - nearX, dy = this.y - nearY;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return;
    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      this.x = nearX + (dx / d) * r;
      this.y = nearY + (dy / d) * r;
    } else {
      // Centre inside the box: leave by the nearest face.
      const left = this.x - x0, right = x1 - this.x;
      const top = this.y - y0, bottom = y1 - this.y;
      const m = Math.min(left, right, top, bottom);
      if (m === left) this.x = x0 - r;
      else if (m === right) this.x = x1 + r;
      else if (m === top) this.y = y0 - r;
      else this.y = y1 + r;
    }
  }
}
