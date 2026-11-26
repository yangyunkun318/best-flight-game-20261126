// Falcon Ridge — the hand-in program (Node 22, standard library only).
// It stages the entry for the grader: the static game under game/, the
// screenshots the maker took, and a dossier.json the judge reads, built by
// the kit's vendored library from exactly those files. Run it twice and
// the bytes must match, so it copies files and nothing else: no timestamps,
// no generated names, no network.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Inside the grader /output is the destination instead.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function stageGame() {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
}

function stageShots() {
  const shotsDir = join(outDir, 'screenshots');
  mkdirSync(shotsDir, { recursive: true });
  const src = join(repoRoot, 'screenshots');
  if (!existsSync(src)) return;
  for (const name of readdirSync(src).sort()) {
    if (name.startsWith('.')) continue;
    cpSync(join(src, name), join(shotsDir, name));
  }
}

function writeDossier() {
  // The scorer's caps, as the gate states them: the dossier text stays
  // under 160 KiB, at most four screenshots of 256 KiB each, and game/
  // stays under 993 files and 48 MiB with no path over 1000 bytes.
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
}

stageGame();
stageShots();
writeDossier();
