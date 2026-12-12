// fog-map.js — exploration tracking and the filling-in map.
//
// The maze starts unknown. Cells the lantern has lit become "explored" and
// are inked onto the map panel permanently; a pulse briefly "reveals" a
// wider ring (drawn faintly, then kept as a dim memory). The map is the
// player's memory of the run: corridors, the chalk trail, pickups seen,
// and the gate once found — or a beacon arrow pointing toward it until then.

import { cellAt } from './maze-gen.js';

export class FogMap {
  constructor(maze) {
    this.maze = maze;
    this.explored = new Uint8Array(maze.cols * maze.rows);
    this.revealed = new Uint8Array(maze.cols * maze.rows);
    this.trail = new Uint8Array(maze.cols * maze.rows);
    this.exploredCount = 0;
    this.exitSeen = false;
  }

  id(x, y) { return y * this.maze.cols + x; }
  isExplored(x, y) { return this.explored[this.id(x, y)] === 1; }
  isRevealed(x, y) { return this.revealed[this.id(x, y)] === 1; }

  get percent() {
    return Math.round((100 * this.exploredCount) / this.explored.length);
  }

  /** Light every cell within `radius` cells of (cx, cy). Returns new count. */
  lightAround(cx, cy, radius) {
    let added = 0;
    const r = Math.ceil(radius);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (!cellAt(this.maze, x, y)) continue;
        const d = Math.hypot(x - cx, y - cy);
        if (d > radius) continue;
        const id = this.id(x, y);
        if (!this.explored[id]) {
          this.explored[id] = 1;
          this.exploredCount++;
          added++;
        }
      }
    }
    if (this.isExplored(this.maze.exit.x, this.maze.exit.y)) this.exitSeen = true;
    return added;
  }

  /** Pulse: remember a wide ring faintly without fully exploring it. */
  pulseReveal(cx, cy, radius) {
    const r = Math.ceil(radius);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (!cellAt(this.maze, x, y)) continue;
        if (Math.hypot(x - cx, y - cy) <= radius) this.revealed[this.id(x, y)] = 1;
      }
    }
    if (this.isRevealed(this.maze.exit.x, this.maze.exit.y)) this.exitSeen = true;
  }

  markTrail(x, y) { this.trail[this.id(x, y)] = 1; }
}

/**
 * Draw the map panel into rect (x, y, w, h). Explored cells are bright
 * parchment corridors with ink walls; revealed-only cells are dim blue;
 * unknown cells stay dark. Player is a warm dot, the gate a glowing
 * diamond, keys/gems/flasks small marks once their cell is known.
 */
export function drawMinimap(ctx, game, x, y, w, h) {
  const { maze, fog, player, theme } = game;
  const pad = 10;
  const cw = (w - pad * 2) / maze.cols;
  const ch = (h - pad * 2) / maze.rows;
  const cell = Math.min(cw, ch);
  const ox = x + (w - cell * maze.cols) / 2;
  const oy = y + (h - cell * maze.rows) / 2;

  // Panel backing.
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#101830';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.clip();

  // Unknown ground: deep blue with a faint dot grid so the unexplored
  // share of the maze is visible at a glance.
  ctx.fillStyle = '#0b1122';
  ctx.fillRect(ox, oy, cell * maze.cols, cell * maze.rows);
  ctx.fillStyle = 'rgba(140,160,220,.16)';
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      if (fog.isExplored(cx, cy) || fog.isRevealed(cx, cy)) continue;
      ctx.beginPath();
      ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, Math.max(1, cell * 0.07), 0, 7);
      ctx.fill();
    }
  }

  // Known cells: floor first, then walls.
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const explored = fog.isExplored(cx, cy);
      const revealed = fog.isRevealed(cx, cy);
      if (!explored && !revealed) continue;
      ctx.fillStyle = explored ? '#e8d9b0' : '#33507a';
      ctx.fillRect(ox + cx * cell, oy + cy * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.lineCap = 'round';
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      const explored = fog.isExplored(cx, cy);
      const revealed = fog.isRevealed(cx, cy);
      if (!explored && !revealed) continue;
      const c = cellAt(maze, cx, cy);
      ctx.strokeStyle = explored ? '#3a2c18' : '#16283f';
      ctx.lineWidth = Math.max(1.6, cell * 0.22);
      const px = ox + cx * cell, py = oy + cy * cell;
      ctx.beginPath();
      if (c.n) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (c.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (c.e && cx === maze.cols - 1) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      if (c.s && cy === maze.rows - 1) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
  }

  // Chalk trail: where the bearer has actually walked.
  ctx.fillStyle = 'rgba(214,120,60,.85)';
  for (let cy = 0; cy < maze.rows; cy++) {
    for (let cx = 0; cx < maze.cols; cx++) {
      if (!fog.trail[fog.id(cx, cy)]) continue;
      ctx.beginPath();
      ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, Math.max(1.4, cell * 0.16), 0, 7);
      ctx.fill();
    }
  }

  // Known pickups.
  const mark = (item, draw) => {
    if (item.taken) return;
    if (!fog.isExplored(item.x, item.y) && !fog.isRevealed(item.x, item.y)) return;
    draw(ox + (item.x + 0.5) * cell, oy + (item.y + 0.5) * cell);
  };
  for (const g of maze.gems) mark(g, (px, py) => {
    ctx.fillStyle = '#39d5e8';
    diamond(ctx, px, py, Math.max(2.4, cell * 0.24));
  });
  for (const f of maze.flasks) mark(f, (px, py) => {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(px, py, Math.max(2.2, cell * 0.2), 0, 7); ctx.fill();
  });
  for (const k of maze.keys) mark(k, (px, py) => {
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = '#8a6d1a';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(px, py, Math.max(3, cell * 0.3), 0, 7); ctx.fill(); ctx.stroke();
  });

  // The gate: glowing diamond once seen, otherwise a beacon arrow on the
  // map edge pointing the way (the gate is "worth finding", not hidden).
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  if (fog.exitSeen) {
    const pulse = 1 + 0.18 * Math.sin(game.time * 4);
    ctx.save();
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 12;
    ctx.fillStyle = theme.accent;
    diamond(ctx, ex, ey, Math.max(4, cell * 0.42) * pulse);
    ctx.restore();
    ctx.fillStyle = '#fff6dd';
    diamond(ctx, ex, ey, Math.max(2, cell * 0.2));
  } else {
    const px = ox + (player.cellX + 0.5) * cell;
    const py = oy + (player.cellY + 0.5) * cell;
    const ang = Math.atan2(ey - py, ex - px);
    const bx = px + Math.cos(ang) * cell * 1.15;
    const by = py + Math.sin(ang) * cell * 1.15;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.moveTo(cell * 0.42, 0);
    ctx.lineTo(-cell * 0.28, cell * 0.3);
    ctx.lineTo(-cell * 0.28, -cell * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Player dot with a soft halo.
  const px = ox + (player.x + 0.5) * cell;
  const py = oy + (player.y + 0.5) * cell;
  ctx.save();
  ctx.shadowColor = '#ffc460';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffdf8a';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.2, cell * 0.3), 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, cell * 0.15), 0, 7); ctx.fill();

  ctx.restore();
}

export function diamond(ctx, cx, cy, r) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
