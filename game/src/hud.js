// hud.js — the sidebar (map + run counters) and every full-screen panel:
// title, level intro banner, results, game over, victory and pause.
//
// The run is timed and counted where the eye lands first: a big clock,
// step count, gems, keys and score sit under a map that visibly fills in
// as the bearer explores. Buttons are registered into game.buttons each
// frame so main.js can route mouse clicks without knowing the layout.

import { drawMinimap, roundRect, diamond } from './fog-map.js';
import { SIDEBAR, STAGE } from './render.js';
import { LEVELS } from './levels.js';
import { clamp } from './rng.js';

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, fill = 'rgba(16,24,48,.92)') {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function button(ctx, game, x, y, w, h, label, action, primary = false) {
  const hover = game.mouse.x >= x && game.mouse.x <= x + w &&
    game.mouse.y >= y && game.mouse.y <= y + h;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = primary
    ? (hover ? '#ffcf7d' : '#ffc460')
    : (hover ? 'rgba(70,90,140,.95)' : 'rgba(38,52,88,.95)');
  ctx.fill();
  ctx.strokeStyle = primary ? '#8a5a12' : 'rgba(160,180,230,.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = primary ? '#3a2404' : '#e8eeff';
  ctx.font = `bold ${h >= 48 ? 21 : 16}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  game.buttons.push({ x, y, w, h, action });
}

export function drawSidebar(ctx, game) {
  const { x, y, w } = SIDEBAR;
  panel(ctx, x, y, w, SIDEBAR.h);
  const cx = x + w / 2;
  let cy = y + 16;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc460';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('LANTERN DEEP', cx, cy + 14);
  cy += 44;
  ctx.fillStyle = '#c8d4f2';
  ctx.font = 'bold 18px Georgia, serif';
  ctx.fillText(`Level ${game.levelIndex + 1} of ${LEVELS.length} — ${game.spec.name}`, cx, cy + 8);
  cy += 34;

  // The filling map, with its explored share called out.
  ctx.fillStyle = '#8fa3cc';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('EXPLORATION MAP', x + 18, cy + 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffc460';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`${game.fog.percent}% explored`, x + w - 18, cy + 6);
  cy += 18;
  const mapH = 252;
  drawMinimap(ctx, game, x + 14, cy, w - 28, mapH);
  cy += mapH + 14;

  // Timed and counted: the run at a glance.
  const stats = [
    ['TIME', formatTime(game.elapsed)],
    ['STEPS', String(game.player.steps)],
    ['GEMS', `${game.gemsGot} / ${game.maze.gems.length}`],
    ['KEYS', game.spec.keys === 0 ? '—' : `${game.keysHeld} / ${game.spec.keys}`],
  ];
  const colW = (w - 36) / 2;
  stats.forEach(([label, value], i) => {
    const sx = x + 14 + (i % 2) * (colW + 8);
    const sy = cy + Math.floor(i / 2) * 62;
    roundRect(ctx, sx, sy, colW, 54, 10);
    ctx.fillStyle = 'rgba(28,40,72,.9)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,165,220,.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa3cc';
    ctx.font = 'bold 12px Georgia, serif';
    ctx.fillText(label, sx + colW / 2, sy + 14);
    ctx.fillStyle = '#fff6dd';
    ctx.font = 'bold 25px Georgia, serif';
    ctx.fillText(value, sx + colW / 2, sy + 37);
  });
  cy += 132;

  // Oil: the lantern is the clock. Wrong turns burn it.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fa3cc';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('LANTERN OIL', x + 18, cy + 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = game.oil < 25 ? '#ff7a5c' : '#ffc460';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`${Math.ceil(game.oil)}%`, x + w - 18, cy + 6);
  cy += 16;
  roundRect(ctx, x + 14, cy, w - 28, 20, 10);
  ctx.fillStyle = 'rgba(10,14,26,.9)';
  ctx.fill();
  const oilFrac = clamp(game.oil / 100, 0, 1);
  if (oilFrac > 0.01) {
    const grad = ctx.createLinearGradient(x + 14, 0, x + w - 14, 0);
    grad.addColorStop(0, '#ff7a3d');
    grad.addColorStop(1, '#ffc460');
    roundRect(ctx, x + 16, cy + 2, (w - 32) * oilFrac, 16, 8);
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,196,96,.45)';
  ctx.lineWidth = 1.2;
  roundRect(ctx, x + 14, cy, w - 28, 20, 10);
  ctx.stroke();
  cy += 34;

  ctx.textAlign = 'center';
  ctx.fillStyle = '#c8d4f2';
  ctx.font = 'bold 17px Georgia, serif';
  const shownScore = game.state === 'results' ? game.score : game.score + game.levelScore();
  ctx.fillText(`SCORE  ${shownScore}`, cx, cy + 8);
  cy += 30;

  // Legend + controls, small but always there.
  ctx.font = '14px Georgia, serif';
  ctx.fillStyle = '#9db1d8';
  const lines = [
    '◆ gate    ● you    ◆ gem    ● oil flask',
    'WASD / arrows — walk      Shift — hurry',
    'Space — pulse (reveals map, burns oil)',
    'Click a corridor — walk there',
    'P — pause        M — sound on/off',
  ];
  for (const line of lines) {
    ctx.fillText(line, cx, cy + 8);
    cy += 21;
  }
  cy += 6;
  button(ctx, game, x + 14, cy, (w - 36) / 2, 40, game.muted ? 'Sound: OFF' : 'Sound: ON', 'mute');
  button(ctx, game, x + 22 + (w - 36) / 2, cy, (w - 36) / 2, 40, 'Pause', 'pause');
}

export function drawBanner(ctx, game) {
  // Level intro / pickup message across the top of the maze.
  if (!game.banner || game.bannerT <= 0) return;
  const alpha = clamp(game.bannerT, 0, 1);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 24px Georgia, serif';
  const tw = ctx.measureText(game.banner).width + 44;
  const bx = 470 - tw / 2, by = 34;
  roundRect(ctx, bx, by, tw, 46, 23);
  ctx.fillStyle = 'rgba(10,14,26,.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,.65)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#fff6dd';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(game.banner, 470, by + 24);
  ctx.restore();
}

function dimStage(ctx) {
  ctx.fillStyle = 'rgba(5,8,18,.62)';
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);
}

export function drawTitle(ctx, game) {
  dimStage(ctx);
  const w = 640, h = 560;
  const x = (STAGE.w - w) / 2, y = (STAGE.h - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(13,20,40,.96)');
  const cx = STAGE.w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Lantern emblem.
  ctx.save();
  ctx.shadowColor = '#ffc460';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffe9b0';
  roundRect(ctx, cx - 26, y + 42, 52, 68, 12);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 4;
  roundRect(ctx, cx - 26, y + 42, 52, 68, 12);
  ctx.stroke();
  ctx.fillStyle = '#ff9a3d';
  ctx.beginPath();
  ctx.ellipse(cx, y + 78, 11, 19 + Math.sin(game.time * 9) * 3, 0, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#7a4a12';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, y + 40, 15, Math.PI, 0); ctx.stroke();

  ctx.fillStyle = '#ffc460';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('LANTERN DEEP', cx, y + 168);
  ctx.fillStyle = '#c8d4f2';
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillText('Five mazes down. One lantern. Oil is time.', cx, y + 208);

  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#e8eeff';
  const how = [
    'Walk the maze, fill in your map, and reach the glowing gate.',
    'Your lantern burns oil as you go — dead ends cost you.',
    'Grab oil flasks to keep the light alive, gems for score,',
    'and brass keys where the gate is locked.',
    '',
    'WASD / arrows walk · Shift hurries · Space pulses the map',
    'Click any corridor and the bearer walks there.',
  ];
  how.forEach((line, i) => ctx.fillText(line, cx, y + 252 + i * 27));

  button(ctx, game, cx - 150, y + h - 84, 300, 56, 'Begin the descent', 'start', true);
}

function starRow(ctx, cx, cy, stars) {
  for (let i = 0; i < 3; i++) {
    const sx = cx + (i - 1) * 64;
    ctx.save();
    if (i < stars) {
      ctx.shadowColor = '#ffc460';
      ctx.shadowBlur = 18;
      ctx.fillStyle = '#ffc460';
    } else {
      ctx.fillStyle = 'rgba(140,155,190,.35)';
    }
    star(ctx, sx, cy, 26, 11);
    ctx.restore();
  }
}

function star(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawResults(ctx, game) {
  dimStage(ctx);
  const r = game.results;
  const w = 600, h = 540;
  const x = (STAGE.w - w) / 2, y = (STAGE.h - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(13,20,40,.96)');
  const cx = STAGE.w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#ffc460';
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText(r.final ? 'THE DEEP IS LIT!' : 'GATE REACHED!', cx, y + 58);
  ctx.fillStyle = '#c8d4f2';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText(r.final
    ? 'All five gates behind you. The lantern can rest.'
    : `${game.spec.name} cleared — the way down is open.`, cx, y + 98);

  starRow(ctx, cx, y + 152, r.stars);

  const rows = [
    ['Time', formatTime(r.time), `par ${formatTime(game.spec.parTime)}`],
    ['Steps', String(r.steps), `shortest ${r.shortest}`],
    ['Map explored', `${r.explored}%`, ''],
    ['Gems', `${r.gems} / ${game.maze.gems.length}`, `+${r.gems * 100}`],
    ['Oil left', `${Math.ceil(r.oilLeft)}%`, `+${r.oilBonus}`],
    ['Level score', String(r.levelScore), ''],
    ['Total score', String(r.totalScore), ''],
  ];
  rows.forEach(([label, value, note], i) => {
    const ry = y + 206 + i * 36;
    if (i >= 5) {
      ctx.strokeStyle = 'rgba(255,196,96,.35)';
      ctx.beginPath();
      ctx.moveTo(x + 70, ry - 18);
      ctx.lineTo(x + w - 70, ry - 18);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9db1d8';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(label, x + 80, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = i >= 5 ? '#ffc460' : '#fff6dd';
    ctx.font = `bold ${i >= 5 ? 23 : 21}px Georgia, serif`;
    ctx.fillText(value, x + w - 170, ry);
    ctx.fillStyle = '#7e92bd';
    ctx.font = '16px Georgia, serif';
    ctx.fillText(note, x + w - 70, ry);
  });

  ctx.textAlign = 'center';
  if (r.final) {
    button(ctx, game, cx - 260, y + h - 78, 250, 54, 'Play again', 'restart', true);
    button(ctx, game, cx + 10, y + h - 78, 250, 54, 'Title screen', 'title');
  } else {
    button(ctx, game, cx - 260, y + h - 78, 250, 54, `Next: ${LEVELS[game.levelIndex + 1].name}`, 'next', true);
    button(ctx, game, cx + 10, y + h - 78, 250, 54, 'Replay level', 'replay');
  }
}

export function drawGameOver(ctx, game) {
  dimStage(ctx);
  const w = 580, h = 420;
  const x = (STAGE.w - w) / 2, y = (STAGE.h - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(24,14,22,.96)');
  const cx = STAGE.w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ff8a6b';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('THE LANTERN DIED', cx, y + 72);
  ctx.fillStyle = '#e8d8d2';
  ctx.font = '20px Georgia, serif';
  const lines = [
    `Out of oil in ${game.spec.name},`,
    `${game.fog.percent}% of the map inked, ${game.player.steps} steps taken,`,
    `after ${formatTime(game.elapsed)} in the dark.`,
    '',
    'Wrong turns burn oil. Pulse less, chalk more,',
    'and detour for flasks before you need them.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, y + 132 + i * 29));
  button(ctx, game, cx - 250, y + h - 82, 240, 54, 'Try this level again', 'replay', true);
  button(ctx, game, cx + 10, y + h - 82, 240, 54, 'Title screen', 'title');
}

export function drawPause(ctx, game) {
  dimStage(ctx);
  const w = 440, h = 360;
  const x = (STAGE.w - w) / 2, y = (STAGE.h - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(13,20,40,.96)');
  const cx = STAGE.w / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffc460';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('PAUSED', cx, y + 64);
  ctx.fillStyle = '#c8d4f2';
  ctx.font = '18px Georgia, serif';
  ctx.fillText('The lantern waits. Oil is not burning.', cx, y + 106);
  button(ctx, game, cx - 140, y + 140, 280, 52, 'Keep walking', 'resume', true);
  button(ctx, game, cx - 140, y + 206, 280, 52, 'Restart level', 'replay');
  button(ctx, game, cx - 140, y + 272, 280, 52, 'Title screen', 'title');
}

export { diamond };
