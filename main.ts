// Tide & Ember — Harbor Duel
// Entry builder: copies the static game and screenshots into the
// output directory, then writes the make.fun dossier for this entry.
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

function copyTree(name: string): void {
  const from = join(repoRoot, name);
  const to = join(outputDir, name);
  cpSync(from, to, { recursive: true });
  console.log(`copied ${name}/ -> ${to}`);
}

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  copyTree("game");
  copyTree("screenshots");
  const dossier = buildDossier(repoRoot, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000
  });
  const dossierPath = join(outputDir, "dossier.json");
  writeFileSync(dossierPath, dossier);
  console.log(`wrote ${dossierPath} (${dossier.length} bytes)`);
}

main();
