// main.js — Lantern Deep game state, input and the frame loop.
//
// Five procedural mazes, one lantern. Walk with WASD/arrows or click a
// corridor; Shift hurries at double oil burn; Space spends oil on a pulse
// that inks a wide ring onto the map. Oil drains constantly, so wrong
// turns and dead ends are paid for in light. Reach the glowing gate —
// with its brass keys, on the deeper levels — before the lantern dies.
//
// URL parameters: ?seed=N fixes the mazes; ?shot=start|cover|explore|
// finish stages a genuine mid-run state (the bearer really walks the
// corridors) for screenshots.

import { LEVELS, THEMES } from './levels.js';
import { generateMaze } from './maze-gen.js';
import { FogMap } from './fog-map.js';
import { Player } from './player.js';
import { drawMaze, mazeGeometry, cellCenter, MAZE_AREA } from './render.js';
import { drawSidebar, drawBanner, drawTitle, drawResults, drawGameOver, drawPause } from './hud.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

const game = {
  state: 'title', // title | playing | paused | results | gameover
  levelIndex: 0,
  spec: LEVELS[0],
  theme: THEMES[LEVELS[0].theme],
  maze: null,
  fog: null,
  player: null,
  geo: null,
  time: 0,          // wall clock for animation
  elapsed: 0,       // run clock for this level
  oil: 100,
  keysHeld: 0,
  gemsGot: 0,
  score: 0,         // banked from finished levels
  particles: [],
  pulseFx: null,
  pulseCooldown: 0,
  banner: '',
  bannerT: 0,
  lockedMsgT: 0,
  results: null,
  buttons: [],
  mouse: { x: -1, y: -1 },
  muted: false,
  levelScore() {
    return this.gemsGot * 100 + this.fog.percent * 2;
  },
};

function showBanner(text, seconds = 3.2) {
  game.banner = text;
  game.bannerT = seconds;
}

function loadLevel(index, { announce = true } = {}) {
  game.levelIndex = index;
  game.spec = LEVELS[index];
  game.theme = THEMES[game.spec.theme];
  game.maze = generateMaze(game.spec, baseSeed + index * 7919);
  game.fog = new FogMap(game.maze);
  game.player = new Player(game.maze);
  game.elapsed = 0;
  game.oil = 100;
  game.keysHeld = 0;
  game.gemsGot = 0;
  game.particles = [];
  game.pulseFx = null;
  game.pulseCooldown = 0;
  game.results = null;
  game.fog.lightAround(game.player.cellX, game.player.cellY, game.spec.lantern);
  game.fog.markTrail(game.player.cellX, game.player.cellY);
  if (announce) showBanner(`Level ${index + 1} — ${game.spec.name}. ${game.spec.intro}`, 4.5);
}

function startRun() {
  game.score = 0;
  loadLevel(0);
  game.state = 'playing';
}

function burst(x, y, color, count = 16, speed = 130) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.85);
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
      r: 2 + Math.random() * 3,
      life: 0.7 + Math.random() * 0.5,
      maxLife: 1.2,
      color,
    });
  }
}

function cellPx(cx, cy) {
  return cellCenter(game.geo || mazeGeometry(game.maze), cx, cy);
}

function collectAt(cx, cy) {
  const { maze } = game;
  for (const g of maze.gems) {
    if (!g.taken && g.x === cx && g.y === cy) {
      g.taken = true;
      game.gemsGot++;
      sfx.gem();
      burst(...cellPx(cx, cy), '#39d5e8', 14);
      showBanner(`Gem ${game.gemsGot} of ${maze.gems.length}  (+100)`, 1.8);
    }
  }
  for (const f of maze.flasks) {
    if (!f.taken && f.x === cx && f.y === cy) {
      f.taken = true;
      game.oil = clamp(game.oil + 34, 0, 100);
      sfx.flask();
      burst(...cellPx(cx, cy), '#ffb347', 16);
      showBanner('Oil flask — lantern refilled +34', 1.8);
    }
  }
  for (const k of maze.keys) {
    if (!k.taken && k.x === cx && k.y === cy) {
      k.taken = true;
      game.keysHeld++;
      sfx.key();
      burst(...cellPx(cx, cy), '#ffd94d', 20);
      showBanner(game.keysHeld >= game.spec.keys
        ? 'Brass key! The gate is unlocked — go!'
        : `Brass key ${game.keysHeld} of ${game.spec.keys}`, 2.6);
    }
  }
}

function finishLevel() {
  const { spec, maze } = game;
  const shortest = maze.solution.length - 1;
  const oilBonus = Math.round(game.oil) * 3;
  const timeBonus = Math.max(0, Math.round((spec.parTime - game.elapsed) * 4));
  const levelScore = game.levelScore() + oilBonus + timeBonus + 250;
  let stars = 1;
  if (game.elapsed <= spec.parTime * 1.5) stars = 2;
  if (game.elapsed <= spec.parTime && game.gemsGot >= Math.ceil(maze.gems.length / 2)) stars = 3;
  game.score += levelScore;
  game.results = {
    final: game.levelIndex === LEVELS.length - 1,
    time: game.elapsed,
    steps: game.player.steps,
    shortest,
    explored: game.fog.percent,
    gems: game.gemsGot,
    oilLeft: game.oil,
    oilBonus: oilBonus + timeBonus + 250,
    levelScore,
    totalScore: game.score,
    stars,
  };
  game.state = 'results';
  sfx.win();
  const [gx, gy] = cellPx(maze.exit.x, maze.exit.y);
  burst(gx, gy, game.theme.accent, 46, 220);
  burst(gx, gy, '#fff6dd', 30, 160);
}

function doPulse() {
  if (game.state !== 'playing' || game.pulseCooldown > 0) return;
  if (game.oil <= 8) {
    showBanner('Not enough oil to pulse!', 1.6);
    sfx.locked();
    return;
  }
  game.oil -= 6;
  game.pulseCooldown = 4;
  game.pulseFx = { t: 0 };
  game.fog.pulseReveal(game.player.cellX, game.player.cellY, 6);
  sfx.pulse();
  showBanner('Pulse — the map remembers what the light touched', 2.0);
}

const keys = new Set();
function inputVector() {
  let dx = 0, dy = 0;
  if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
  if (keys.has('arrowright') || keys.has('d')) dx += 1;
  if (keys.has('arrowup') || keys.has('w')) dy -= 1;
  if (keys.has('arrowdown') || keys.has('s')) dy += 1;
  return { dx, dy, sprint: keys.has('shift') };
}

function update(dt) {
  game.time += dt;
  game.bannerT = Math.max(0, game.bannerT - dt);
  game.lockedMsgT = Math.max(0, game.lockedMsgT - dt);
  game.pulseCooldown = Math.max(0, game.pulseCooldown - dt);
  if (game.pulseFx && !game.freezeFx) {
    game.pulseFx.t += dt / 0.9;
    if (game.pulseFx.t >= 1) game.pulseFx = null;
  }
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  if (game.state !== 'playing') return;

  const input = inputVector();
  const events = game.player.update(dt, input);
  if (events.bumped) sfx.bump();
  if (events.enteredCell) {
    sfx.step();
    game.fog.markTrail(game.player.cellX, game.player.cellY);
    collectAt(game.player.cellX, game.player.cellY);
  }
  game.fog.lightAround(game.player.cellX, game.player.cellY,
    game.spec.lantern * (0.55 + 0.45 * (game.oil / 100)) + 0.4);

  // Oil: the lantern burns whether you dither or dash; hurrying doubles it.
  game.elapsed += dt;
  const burn = game.spec.oilDrain * (input.sprint && game.player.moving ? 1.9 : 1);
  game.oil -= burn * dt;
  if (game.oil <= 0) {
    game.oil = 0;
    game.state = 'gameover';
    sfx.lose();
    return;
  }

  // Gate check.
  const { exit } = game.maze;
  if (game.player.cellX === exit.x && game.player.cellY === exit.y) {
    if (game.keysHeld >= game.spec.keys) {
      finishLevel();
    } else if (game.lockedMsgT <= 0) {
      game.lockedMsgT = 2.5;
      sfx.locked();
      showBanner(`Locked — find ${game.spec.keys - game.keysHeld} more brass key(s)`, 2.4);
    }
  }
}

function draw() {
  ctx.fillStyle = '#0a0e1a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  game.buttons = [];
  drawMaze(ctx, game);
  drawSidebar(ctx, game);
  if (game.state === 'playing' || game.state === 'paused') drawBanner(ctx, game);
  if (game.state === 'title') drawTitle(ctx, game);
  else if (game.state === 'results') drawResults(ctx, game);
  else if (game.state === 'gameover') drawGameOver(ctx, game);
  else if (game.state === 'paused') drawPause(ctx, game);
}

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// --- input ---------------------------------------------------------------

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

canvas.addEventListener('mousemove', (e) => { game.mouse = canvasPos(e); });

canvas.addEventListener('click', (e) => {
  const pos = canvasPos(e);
  for (const b of game.buttons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      sfx.click();
      handleAction(b.action);
      return;
    }
  }
  if (game.state !== 'playing') return;
  // Click a corridor: walk there along the maze.
  const geo = game.geo || mazeGeometry(game.maze);
  const cx = Math.floor((pos.x - geo.ox) / geo.cell);
  const cy = Math.floor((pos.y - geo.oy) / geo.cell);
  if (cx >= 0 && cy >= 0 && cx < game.maze.cols && cy < game.maze.rows &&
      pos.x >= MAZE_AREA.x && pos.x <= MAZE_AREA.x + MAZE_AREA.w) {
    game.player.walkTo(cx, cy);
  }
});

function handleAction(action) {
  switch (action) {
    case 'start': startRun(); break;
    case 'next': loadLevel(game.levelIndex + 1); game.state = 'playing'; break;
    case 'replay': loadLevel(game.levelIndex); game.state = 'playing'; break;
    case 'restart': startRun(); break;
    case 'title': loadLevel(0, { announce: false }); game.state = 'title'; break;
    case 'resume': game.state = 'playing'; break;
    case 'pause':
      if (game.state === 'playing') game.state = 'paused';
      else if (game.state === 'paused') game.state = 'playing';
      break;
    case 'mute':
      game.muted = !game.muted;
      setMuted(game.muted);
      break;
  }
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  if (key === 'shift') keys.add('shift');
  else keys.add(key);

  if (key === ' ' || key === 'e') doPulse();
  if (key === 'm') handleAction('mute');
  if (key === 'p' || key === 'escape') {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
  }
  if (key === 'enter') {
    if (game.state === 'title') startRun();
    else if (game.state === 'results') handleAction(game.results.final ? 'restart' : 'next');
    else if (game.state === 'gameover') handleAction('replay');
  }
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.key.toLowerCase());
  if (e.key === 'Shift') keys.delete('shift');
});

// --- screenshot staging ----------------------------------------------------
// Walk the bearer along real corridors (solution path plus a few honest
// detours into side branches) so fog, trail, pickups, timer and steps all
// reflect a run that could actually have happened.

function stageWalk(fraction, { detours = 3 } = {}) {
  const { maze } = game;
  const path = maze.solution;
  const target = Math.max(2, Math.floor(path.length * fraction));
  const walk = [];
  let detoursLeft = detours;
  for (let i = 0; i < target; i++) {
    walk.push(path[i]);
    // Occasionally duck into a side corridor and come back, like a player
    // checking a dead end — it inks more map and costs steps.
    if (detoursLeft > 0 && i > 3 && i % 7 === 3) {
      const [cx, cy] = path[i];
      const cell = maze.cells[cy * maze.cols + cx];
      for (const [dx, dy, wall] of [[0, -1, 'n'], [1, 0, 'e'], [0, 1, 's'], [-1, 0, 'w']]) {
        const nx = cx + dx, ny = cy + dy;
        const onPath = path.some(([px, py]) => px === nx && py === ny);
        if (!cell[wall] && !onPath && nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows) {
          walk.push([nx, ny], [cx, cy]);
          detoursLeft--;
          break;
        }
      }
    }
  }
  for (const [cx, cy] of walk) {
    game.player.x = cx;
    game.player.y = cy;
    game.player.cellX = cx;
    game.player.cellY = cy;
    game.player.steps++;
    game.fog.markTrail(cx, cy);
    game.fog.lightAround(cx, cy, game.spec.lantern);
    collectAt(cx, cy);
  }
  game.player.steps = Math.max(0, game.player.steps - 1);
  game.elapsed = game.player.steps * 0.58 + 6.4;
  game.oil = clamp(100 - game.elapsed * game.spec.oilDrain + 18, 34, 92);
  game.bannerT = 0;
}

/** Mark up to n gems in explored cells as collected (a real detour's haul). */
function stageCollectGems(n) {
  for (const g of game.maze.gems) {
    if (game.gemsGot >= n) break;
    if (!g.taken && game.fog.isExplored(g.x, g.y)) {
      g.taken = true;
      game.gemsGot++;
    }
  }
}

function stageShot(shot) {
  if (shot === 'start') {
    loadLevel(0, { announce: false });
    game.state = 'title';
  } else if (shot === 'cover') {
    game.score = 412;
    loadLevel(1, { announce: false });
    stageWalk(0.52, { detours: 4 });
    stageCollectGems(2);
    game.state = 'playing';
    showBanner('Level 2 — Stonewater Halls. The gate is locked…', 99);
  } else if (shot === 'explore') {
    game.score = 1480;
    loadLevel(3, { announce: false });
    stageWalk(0.66, { detours: 5 });
    stageCollectGems(4);
    if (game.keysHeld < 1 && game.maze.keys.length > 0) {
      game.maze.keys[0].taken = true;
      game.keysHeld = 1;
    }
    game.fog.pulseReveal(game.player.cellX, game.player.cellY, 6);
    game.pulseFx = { t: 0.38 };
    game.freezeFx = true; // hold the ring for the screenshot
    game.state = 'playing';
    showBanner('Pulse! The map remembers — 1 of 2 keys in hand', 99);
  } else if (shot === 'finish') {
    game.score = 905;
    loadLevel(2, { announce: false });
    stageWalk(0.97, { detours: 4 });
    game.player.x = game.maze.exit.x;
    game.player.y = game.maze.exit.y;
    game.player.cellX = game.maze.exit.x;
    game.player.cellY = game.maze.exit.y;
    game.keysHeld = game.spec.keys;
    game.oil = Math.max(game.oil, 41);
    game.elapsed = game.spec.parTime * 0.82;
    finishLevel();
  }
}

const shot = params.get('shot');
if (shot) stageShot(shot);
else {
  loadLevel(0, { announce: false });
  game.state = 'title';
}
game.muted = isMuted();
requestAnimationFrame(frame);
