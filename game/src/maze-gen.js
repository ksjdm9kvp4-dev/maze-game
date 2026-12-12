// maze-gen.js — procedural maze generation and placement for Lantern Deep.
//
// A maze is a grid of cells with walls on four sides, carved by a recursive
// backtracker (long winding corridors, honest dead ends), then a few extra
// walls are knocked down to make loops. The exit gate goes in the cell
// farthest from the start by walking distance; keys, gems and oil flasks
// are tucked into dead ends and far corners so exploring pays.

import { mulberry32, randInt, shuffle } from './rng.js';

export const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opp: 's' },
  { dx: 1, dy: 0, wall: 'e', opp: 'w' },
  { dx: 0, dy: 1, wall: 's', opp: 'n' },
  { dx: -1, dy: 0, wall: 'w', opp: 'e' },
];

function blankCells(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, n: true, e: true, s: true, w: true, seen: false });
    }
  }
  return cells;
}

export const cellAt = (maze, x, y) =>
  x < 0 || y < 0 || x >= maze.cols || y >= maze.rows
    ? null
    : maze.cells[y * maze.cols + x];

/** Carve a perfect maze with an iterative recursive backtracker. */
function carve(maze, rng) {
  const stack = [cellAt(maze, 0, 0)];
  stack[0].seen = true;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const next = cellAt(maze, cur.x + d.dx, cur.y + d.dy);
      if (next && !next.seen) options.push({ d, next });
    }
    if (options.length === 0) { stack.pop(); continue; }
    const { d, next } = options[randInt(rng, options.length)];
    cur[d.wall] = false;
    next[d.opp] = false;
    next.seen = true;
    stack.push(next);
  }
}

/** Knock down `count` random interior walls to create loops. */
function addLoops(maze, rng, count) {
  let done = 0, guard = count * 40;
  while (done < count && guard-- > 0) {
    const c = maze.cells[randInt(rng, maze.cells.length)];
    const d = DIRS[randInt(rng, 4)];
    const next = cellAt(maze, c.x + d.dx, c.y + d.dy);
    if (!next || !c[d.wall]) continue;
    // Only open walls that join two corridors into a real loop, not stubs.
    const open = (cell) => DIRS.filter((k) => !cell[k.wall]).length;
    if (open(c) < 2 || open(next) < 2) continue;
    c[d.wall] = false;
    next[d.opp] = false;
    done++;
  }
}

/** Breadth-first distances (in cells) from a start cell. -1 = unreachable. */
export function distancesFrom(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const c = cellAt(maze, x, y);
    for (const d of DIRS) {
      if (c[d.wall]) continue;
      const nx = x + d.dx, ny = y + d.dy;
      if (dist[ny * maze.cols + nx] !== -1) continue;
      dist[ny * maze.cols + nx] = dist[y * maze.cols + x] + 1;
      queue.push([nx, ny]);
    }
  }
  return dist;
}

/** Shortest cell path from (sx,sy) to (tx,ty), inclusive, or null. */
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [[sx, sy]];
  const prev = new Map();
  const seen = new Set([sy * maze.cols + sx]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    const c = cellAt(maze, x, y);
    for (const d of DIRS) {
      if (c[d.wall]) continue;
      const nx = x + d.dx, ny = y + d.dy;
      const id = ny * maze.cols + nx;
      if (seen.has(id)) continue;
      seen.add(id);
      prev.set(id, [x, y]);
      if (nx === tx && ny === ty) {
        const path = [[tx, ty]];
        let cur = [tx, ty];
        while (!(cur[0] === sx && cur[1] === sy)) {
          cur = prev.get(cur[1] * maze.cols + cur[0]);
          path.unshift(cur);
        }
        return path;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

function isDeadEnd(cell) {
  return DIRS.filter((d) => !cell[d.wall]).length === 1;
}

/**
 * Build one level's maze from its spec and a seed.
 * Returns { cols, rows, cells, start, exit, keys, gems, flasks, solution }
 * where keys/gems/flasks are {x, y, taken} cell placements and solution is
 * the shortest start→exit cell path (used for par and screenshot staging).
 */
export function generateMaze(spec, seed) {
  const rng = mulberry32(seed);
  const maze = { cols: spec.cols, rows: spec.rows, cells: blankCells(spec.cols, spec.rows) };
  carve(maze, rng);
  addLoops(maze, rng, spec.loops);

  const start = { x: 0, y: spec.rows - 1 };
  const dist = distancesFrom(maze, start.x, start.y);

  // Exit: the farthest reachable cell from the start.
  let exit = start, best = -1;
  for (const c of maze.cells) {
    const d = dist[c.y * spec.cols + c.x];
    if (d > best) { best = d; exit = { x: c.x, y: c.y }; }
  }
  const solution = findPath(maze, start.x, start.y, exit.x, exit.y);
  const onSolution = new Set(solution.map(([x, y]) => y * spec.cols + x));

  // Candidate spots: dead ends first (reward the detour), then far cells.
  const used = new Set([start.y * spec.cols + start.x, exit.y * spec.cols + exit.x]);
  const deadEnds = shuffle(rng, maze.cells.filter(
    (c) => isDeadEnd(c) && !used.has(c.y * spec.cols + c.x)));
  const farCells = maze.cells
    .filter((c) => !used.has(c.y * spec.cols + c.x))
    .sort((a, b) => dist[b.y * spec.cols + b.x] - dist[a.y * spec.cols + a.x]);
  const pool = [...deadEnds, ...farCells];

  function place(count, preferOffPath) {
    const out = [];
    for (const c of pool) {
      if (out.length >= count) break;
      const id = c.y * spec.cols + c.x;
      if (used.has(id)) continue;
      if (preferOffPath && onSolution.has(id) && out.length < count - 1) continue;
      // Keep placements spread out so one corner does not hold everything.
      if (out.some((p) => Math.abs(p.x - c.x) + Math.abs(p.y - c.y) < 3)) continue;
      used.add(id);
      out.push({ x: c.x, y: c.y, taken: false });
    }
    // Relax the spread rule if the maze is too small to satisfy it.
    for (const c of pool) {
      if (out.length >= count) break;
      const id = c.y * spec.cols + c.x;
      if (used.has(id)) continue;
      used.add(id);
      out.push({ x: c.x, y: c.y, taken: false });
    }
    return out;
  }

  const keys = place(spec.keys, true);
  const flasks = place(spec.flasks, false);
  const gems = place(spec.gems, false);

  return { ...maze, start, exit, keys, gems, flasks, solution };
}
