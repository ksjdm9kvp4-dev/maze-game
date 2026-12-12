// render.js — drawing the maze itself: stone floors, hedge walls, the
// glowing gate, pickups, fog of war, lantern light and the bearer.
//
// The maze fills the left of the 1280x800 stage; the sidebar (hud.js)
// holds the map and the run counters. Unexplored cells are dim silhouettes
// (the maze is visible, its detail is not), explored cells sit in soft
// dusk, and the lantern burns a warm hole of full light around the bearer.

import { cellAt } from './maze-gen.js';
import { hash2, clamp } from './rng.js';
import { roundRect, diamond } from './fog-map.js';

export const STAGE = { w: 1280, h: 800 };
export const MAZE_AREA = { x: 20, y: 20, w: 900, h: 760 };
export const SIDEBAR = { x: 936, y: 20, w: 324, h: 760 };

/** Pixel geometry of the maze grid inside MAZE_AREA. */
export function mazeGeometry(maze) {
  const cell = Math.min(MAZE_AREA.w / maze.cols, MAZE_AREA.h / maze.rows);
  return {
    cell,
    ox: MAZE_AREA.x + (MAZE_AREA.w - cell * maze.cols) / 2,
    oy: MAZE_AREA.y + (MAZE_AREA.h - cell * maze.rows) / 2,
  };
}

/** Canvas pixel centre of a cell. */
export function cellCenter(geo, cx, cy) {
  return [geo.ox + (cx + 0.5) * geo.cell, geo.oy + (cy + 0.5) * geo.cell];
}

export function drawMaze(ctx, game) {
  const { maze, theme } = game;
  const geo = mazeGeometry(maze);
  game.geo = geo;

  // Backing panel.
  roundRect(ctx, MAZE_AREA.x - 4, MAZE_AREA.y - 4, MAZE_AREA.w + 8, MAZE_AREA.h + 8, 14);
  ctx.fillStyle = '#0d1428';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  roundRect(ctx, geo.ox, geo.oy, geo.cell * maze.cols, geo.cell * maze.rows, 8);
  ctx.clip();
  drawFloors(ctx, game, geo);
  drawTrail(ctx, game, geo);
  drawPickups(ctx, game, geo);
  drawWalls(ctx, game, geo);
  drawFog(ctx, game, geo);
  // The gate's glow punches through the fog: it is the beacon the whole
  // run points at, visible (but not necessarily reachable) from anywhere.
  drawGate(ctx, game, geo);
  drawLanternLight(ctx, game, geo);
  drawPulse(ctx, game, geo);
  drawParticles(ctx, game);
  drawBearer(ctx, game, geo);
  ctx.restore();

  // Frame over the fog so the maze edge always reads.
  roundRect(ctx, geo.ox, geo.oy, geo.cell * maze.cols, geo.cell * maze.rows, 8);
  ctx.strokeStyle = theme.wallLo;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawFloors(ctx, game, geo) {
  const { maze, theme } = game;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      ctx.fillStyle = (x + y) % 2 === 0 ? theme.floorA : theme.floorB;
      ctx.fillRect(px, py, geo.cell + 0.5, geo.cell + 0.5);
      // Stone speckle, stable per tile.
      ctx.fillStyle = 'rgba(0,0,0,.13)';
      for (let i = 0; i < 3; i++) {
        const sx = px + hash2(x, y, i * 3 + 1) * geo.cell;
        const sy = py + hash2(x, y, i * 3 + 2) * geo.cell;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, geo.cell * 0.035), 0, 7);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(0,0,0,.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, geo.cell - 1, geo.cell - 1);
    }
  }
  // Start marker: a worn ring where the bearer entered.
  const [sx, sy] = cellCenter(geo, maze.start.x, maze.start.y);
  ctx.strokeStyle = 'rgba(255,246,221,.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(sx, sy, geo.cell * 0.34, 0, 7);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTrail(ctx, game, geo) {
  const { maze, fog } = game;
  ctx.fillStyle = 'rgba(255,240,210,.75)';
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!fog.trail[fog.id(x, y)]) continue;
      const [px, py] = cellCenter(geo, x, y);
      ctx.beginPath();
      ctx.arc(px, py, Math.max(1.6, geo.cell * 0.07), 0, 7);
      ctx.fill();
    }
  }
}

function drawPickups(ctx, game, geo) {
  const { maze, time } = game;
  const bob = Math.sin(time * 3) * geo.cell * 0.05;

  for (const g of maze.gems) {
    if (g.taken) continue;
    const [px, py] = cellCenter(geo, g.x, g.y);
    ctx.save();
    ctx.shadowColor = '#39d5e8';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#39d5e8';
    diamond(ctx, px, py + bob, geo.cell * 0.2);
    ctx.restore();
    ctx.fillStyle = '#d9fbff';
    diamond(ctx, px, py + bob - geo.cell * 0.05, geo.cell * 0.09);
  }

  for (const f of maze.flasks) {
    if (f.taken) continue;
    const [px, py] = cellCenter(geo, f.x, f.y);
    const r = geo.cell * 0.17;
    ctx.save();
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#c96a1e';
    ctx.beginPath(); ctx.arc(px, py + bob + r * 0.3, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath(); ctx.arc(px, py + bob + r * 0.3, r * 0.68, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#7a4a12';
    ctx.fillRect(px - r * 0.32, py + bob - r * 1.05, r * 0.64, r * 0.55);
    ctx.fillStyle = 'rgba(255,255,255,.8)';
    ctx.beginPath(); ctx.arc(px - r * 0.3, py + bob, r * 0.22, 0, 7); ctx.fill();
  }

  for (const k of maze.keys) {
    if (k.taken) continue;
    const [px, py] = cellCenter(geo, k.x, k.y);
    const r = geo.cell * 0.19;
    ctx.save();
    ctx.translate(px, py + bob);
    ctx.rotate(-0.6);
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = Math.max(2.5, geo.cell * 0.09);
    ctx.beginPath(); ctx.arc(-r * 0.7, 0, r * 0.75, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(r * 1.5, 0);
    ctx.moveTo(r * 1.1, 0); ctx.lineTo(r * 1.1, r * 0.55);
    ctx.moveTo(r * 1.5, 0); ctx.lineTo(r * 1.5, r * 0.7);
    ctx.stroke();
    ctx.restore();
  }
}

function drawGate(ctx, game, geo) {
  const { maze, theme, time, keysHeld, spec } = game;
  const [px, py] = cellCenter(geo, maze.exit.x, maze.exit.y);
  const locked = keysHeld < spec.keys;
  const w = geo.cell * 0.78, h = geo.cell * 0.92;

  // Light spill on the floor.
  const spill = ctx.createRadialGradient(px, py, 2, px, py, geo.cell * 1.7);
  spill.addColorStop(0, `rgba(${theme.glow},.55)`);
  spill.addColorStop(1, `rgba(${theme.glow},0)`);
  ctx.fillStyle = spill;
  ctx.beginPath(); ctx.arc(px, py, geo.cell * 1.7, 0, 7); ctx.fill();

  // Arch: two pillars and a lintel, portal shimmer inside.
  ctx.save();
  ctx.shadowColor = theme.accent;
  ctx.shadowBlur = 16 + 6 * Math.sin(time * 3.2);
  const portal = ctx.createLinearGradient(px, py - h / 2, px, py + h / 2);
  portal.addColorStop(0, '#fff6dd');
  portal.addColorStop(0.55, theme.accent);
  portal.addColorStop(1, `rgba(${theme.glow},.35)`);
  ctx.fillStyle = portal;
  roundRect(ctx, px - w / 2, py - h / 2, w, h, w * 0.42);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = theme.wallLo;
  const pillar = Math.max(3, geo.cell * 0.13);
  ctx.fillRect(px - w / 2 - pillar * 0.4, py - h / 2, pillar, h);
  ctx.fillRect(px + w / 2 - pillar * 0.6, py - h / 2, pillar, h);
  ctx.fillRect(px - w / 2 - pillar * 0.4, py - h / 2 - pillar * 0.5, w + pillar * 1.2, pillar);

  // Swirling motes inside the portal.
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 5; i++) {
    const a = time * 2.2 + i * 1.256;
    const mx = px + Math.cos(a) * w * 0.26;
    const my = py + Math.sin(a * 1.3) * h * 0.3;
    ctx.beginPath(); ctx.arc(mx, my, Math.max(1.4, geo.cell * 0.045), 0, 7); ctx.fill();
  }

  if (locked) {
    // Padlock badge + how many keys are still missing.
    const missing = spec.keys - keysHeld;
    ctx.fillStyle = '#2a1f08';
    ctx.beginPath(); ctx.arc(px, py, geo.cell * 0.3, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.font = `bold ${Math.max(13, geo.cell * 0.34)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🔒${missing > 1 ? '×' + missing : ''}`, px, py + 1);
  }

  // Label so the goal reads even in a thumbnail.
  ctx.font = `bold ${Math.max(12, geo.cell * 0.32)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = locked ? 'LOCKED GATE' : 'EXIT GATE';
  const tw = ctx.measureText(label).width + 14;
  const ly = Math.max(geo.oy + 13, py - h / 2 - Math.max(13, geo.cell * 0.34));
  const lx = clamp(px, geo.ox + tw / 2 + 2, geo.ox + geo.cell * maze.cols - tw / 2 - 2);
  ctx.fillStyle = 'rgba(10,14,26,.82)';
  roundRect(ctx, lx - tw / 2, ly - 11, tw, 22, 11);
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.fillText(label, lx, ly + 1);
}

function drawWalls(ctx, game, geo) {
  const { maze, theme } = game;
  const t = geo.cell * 0.26; // wall thickness
  const segs = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const c = cellAt(maze, x, y);
      const px = geo.ox + x * geo.cell, py = geo.oy + y * geo.cell;
      if (c.n) segs.push([px, py, geo.cell, t, x, y, 0]);
      if (c.w) segs.push([px, py, t, geo.cell, x, y, 1]);
      if (c.e && x === maze.cols - 1) segs.push([px + geo.cell - t, py, t, geo.cell, x, y, 2]);
      if (c.s && y === maze.rows - 1) segs.push([px, py + geo.cell - t, geo.cell, t, x, y, 3]);
    }
  }
  // Shadow pass, body pass, highlight pass: walls read as raised hedges.
  for (const [px, py, w, h] of segs) {
    ctx.fillStyle = theme.wallLo;
    roundRect(ctx, px - t * 0.28, py - t * 0.28 + 2, w + t * 0.56, h + t * 0.56, t * 0.5);
    ctx.fill();
  }
  for (const [px, py, w, h] of segs) {
    ctx.fillStyle = theme.wall;
    roundRect(ctx, px - t * 0.28, py - t * 0.28, w + t * 0.56, h + t * 0.56, t * 0.5);
    ctx.fill();
  }
  for (const [px, py, w, h, cx, cy, side] of segs) {
    ctx.fillStyle = theme.wallHi;
    if (w >= h) roundRect(ctx, px - t * 0.1, py - t * 0.28, w + t * 0.2, t * 0.5, t * 0.25);
    else roundRect(ctx, px - t * 0.28, py - t * 0.1, t * 0.5, h + t * 0.2, t * 0.25);
    ctx.fill();
    // Tufts / stone chips along the wall, stable per segment.
    ctx.fillStyle = 'rgba(255,255,255,.20)';
    const n = 3;
    for (let i = 0; i < n; i++) {
      const f = hash2(cx * 4 + side, cy, i + 7);
      const tx = w >= h ? px + f * w : px + hash2(cx, cy * 4 + side, i) * t * 0.4;
      const ty = w >= h ? py + hash2(cx, cy, i + 3) * t * 0.4 : py + f * h;
      ctx.beginPath();
      ctx.arc(tx, ty, Math.max(1.2, t * 0.16), 0, 7);
      ctx.fill();
    }
  }
}

function drawFog(ctx, game, geo) {
  const { maze, fog, player, spec } = game;
  const lightR = spec.lantern * (0.55 + 0.45 * (game.oil / 100));
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = Math.hypot(x - player.x, y - player.y);
      let alpha;
      if (fog.isExplored(x, y)) alpha = 0.34;
      else if (fog.isRevealed(x, y)) alpha = 0.58;
      else alpha = 0.84;
      // Lantern falloff: full light inside the radius, dusk beyond.
      const lit = clamp(1 - d / (lightR + 0.6), 0, 1);
      alpha *= 1 - lit * 0.96;
      if (alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(6,10,24,${alpha.toFixed(3)})`;
      ctx.fillRect(geo.ox + x * geo.cell - 0.5, geo.oy + y * geo.cell - 0.5,
        geo.cell + 1, geo.cell + 1);
    }
  }
}

function drawLanternLight(ctx, game, geo) {
  const { player, spec } = game;
  const px = geo.ox + (player.x + 0.5) * geo.cell;
  const py = geo.oy + (player.y + 0.5) * geo.cell;
  const flicker = 1 + 0.04 * Math.sin(game.time * 11) + 0.03 * Math.sin(game.time * 23);
  const r = geo.cell * spec.lantern * (0.55 + 0.45 * (game.oil / 100)) * flicker;
  const grad = ctx.createRadialGradient(px, py, 4, px, py, r);
  grad.addColorStop(0, 'rgba(255,214,140,.34)');
  grad.addColorStop(0.55, 'rgba(255,180,90,.14)');
  grad.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
  ctx.restore();
}

function drawPulse(ctx, game, geo) {
  if (!game.pulseFx) return;
  const { player } = game;
  const px = geo.ox + (player.x + 0.5) * geo.cell;
  const py = geo.oy + (player.y + 0.5) * geo.cell;
  const t = game.pulseFx.t; // 0..1
  ctx.save();
  ctx.strokeStyle = `rgba(150,220,255,${(0.75 * (1 - t)).toFixed(3)})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(px, py, geo.cell * (0.5 + t * 6), 0, 7);
  ctx.stroke();
  ctx.strokeStyle = `rgba(150,220,255,${(0.4 * (1 - t)).toFixed(3)})`;
  ctx.beginPath();
  ctx.arc(px, py, geo.cell * (0.5 + Math.max(0, t - 0.15) * 6), 0, 7);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBearer(ctx, game, geo) {
  const { player } = game;
  const px = geo.ox + (player.x + 0.5) * geo.cell;
  const bob = player.moving ? Math.abs(Math.sin(player.bobPhase)) * geo.cell * 0.06 : 0;
  const py = geo.oy + (player.y + 0.5) * geo.cell - bob;
  const s = geo.cell; // scale unit

  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath();
  ctx.ellipse(px, py + s * 0.34 + bob, s * 0.26, s * 0.1, 0, 0, 7);
  ctx.fill();

  // Cloak: a deep teal bell with a lighter rim.
  const cloak = ctx.createLinearGradient(px, py - s * 0.42, px, py + s * 0.36);
  cloak.addColorStop(0, '#2b7a8c');
  cloak.addColorStop(1, '#123c4a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(px, py - s * 0.44);
  ctx.quadraticCurveTo(px + s * 0.3, py - s * 0.1, px + s * 0.27, py + s * 0.34);
  ctx.quadraticCurveTo(px, py + s * 0.42, px - s * 0.27, py + s * 0.34);
  ctx.quadraticCurveTo(px - s * 0.3, py - s * 0.1, px, py - s * 0.44);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Hood and face in shadow, two bright eyes toward facing.
  ctx.fillStyle = '#1b5a6b';
  ctx.beginPath(); ctx.arc(px, py - s * 0.3, s * 0.19, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2c894';
  ctx.beginPath(); ctx.arc(px + player.facing * s * 0.03, py - s * 0.28, s * 0.125, 0, 7); ctx.fill();
  ctx.fillStyle = '#26303a';
  ctx.beginPath();
  ctx.arc(px + player.facing * s * 0.07 - s * 0.045, py - s * 0.3, Math.max(1.3, s * 0.028), 0, 7);
  ctx.arc(px + player.facing * s * 0.07 + s * 0.045, py - s * 0.3, Math.max(1.3, s * 0.028), 0, 7);
  ctx.fill();

  // Scarf.
  ctx.fillStyle = '#d8573f';
  roundRect(ctx, px - s * 0.15, py - s * 0.17, s * 0.3, s * 0.09, s * 0.045);
  ctx.fill();

  // Lantern on a short arm, swinging with the walk.
  const swing = player.moving ? Math.sin(player.bobPhase) * s * 0.05 : Math.sin(game.time * 2) * s * 0.015;
  const lx = px + player.facing * s * 0.34 + swing;
  const ly = py + s * 0.02;
  ctx.strokeStyle = '#5a3d16';
  ctx.lineWidth = Math.max(2, s * 0.045);
  ctx.beginPath();
  ctx.moveTo(px + player.facing * s * 0.14, py - s * 0.05);
  ctx.lineTo(lx, ly - s * 0.14);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = '#ffc460';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffe9b0';
  roundRect(ctx, lx - s * 0.09, ly - s * 0.13, s * 0.18, s * 0.24, s * 0.05);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = Math.max(1.6, s * 0.04);
  roundRect(ctx, lx - s * 0.09, ly - s * 0.13, s * 0.18, s * 0.24, s * 0.05);
  ctx.stroke();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.ellipse(lx, ly + s * 0.01, s * 0.04, s * 0.07 + Math.sin(game.time * 13) * s * 0.012, 0, 0, 7);
  ctx.fill();
}
