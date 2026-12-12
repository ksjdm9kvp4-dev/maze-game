// Lantern Deep — make.fun entry point (Node 22, standard library only).
//
// The game itself is the static site in game/ beside this file: plain HTML,
// CSS and ES modules that a desktop browser loads offline, no build step and
// no network request. This program hands the entry in: it copies game/ and
// screenshots/ next to itself into the output directory (/output in the
// grader, or $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there with
// the vendored make.fun library, under the scorer's caps.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces: dossier text size, at most 4 screenshots of
// at most 256 KiB each, and bounds on the game/ tree (entries, total bytes,
// and the length of any single path inside it).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(here, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
  }
}

function main(): void {
  copyEntry();
  try {
    const dossier = buildDossier(outDir, caps);
    writeFileSync(join(outDir, 'dossier.json'), dossier);
    console.log(`dossier.json written to ${join(outDir, 'dossier.json')}`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    // A refusal here means the entry breaks a cap or a layout rule; say so
    // plainly and fail, so a local run catches it before submission.
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    console.error('Check screenshots/ (max 4 images, each <= 256 KiB) and game/ (index.html at its root).');
    process.exitCode = 1;
  }
}

main();
