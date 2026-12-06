// CHAINBREAKER entrypoint: copies game/ and screenshots/ to the output
// directory and writes dossier.json with the vendored make.fun builder.
// Paths resolve from import.meta.url so the grader may run from anywhere.

import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoRoot = dirname(fileURLToPath(import.meta.url));

// Output directory: grader default /output, MAKEFUN_OUTPUT_DIR overrides.
export function resolveOutputDir(): string {
  const override = process.env.MAKEFUN_OUTPUT_DIR;
  if (override && override.trim().length > 0) return override;
  return "/output";
}

// Lists every file under a directory as paths relative to that directory.
export function listFilesRecursive(rootDir: string): string[] {
  const found: string[] = [];
  const walk = (current: string): void => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(rootDir, full));
    }
  };
  walk(rootDir);
  found.sort();
  return found;
}

// Copies one file with a plain write and mode 0644 (no tempfile dance).
export function copyFilePlain(sourcePath: string, destPath: string): void {
  mkdirSync(dirname(destPath), { recursive: true });
  copyFileSync(sourcePath, destPath);
  chmodSync(destPath, 0o644);
}

// Copies a whole tree (game/ or screenshots/) into the output directory.
export function copyTreeToOutput(treeName: string, outputDir: string): number {
  const sourceRoot = join(repoRoot, treeName);
  if (!existsSync(sourceRoot)) throw new Error(treeName + "/ is missing from the entry");
  const files = listFilesRecursive(sourceRoot);
  for (const rel of files) {
    copyFilePlain(join(sourceRoot, rel), join(outputDir, treeName, rel));
  }
  return files.length;
}

// Writes dossier.json bytes with mode 0644.
export function writeDossierFile(outputDir: string): void {
  const dossierBytes = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648
  });
  const dossierPath = join(outputDir, "dossier.json");
  writeFileSync(dossierPath, dossierBytes);
  chmodSync(dossierPath, 0o644);
}

// Verifies the copied output holds the game page and four screenshots.
export function verifyOutputShape(outputDir: string): void {
  const indexPath = join(outputDir, "game", "index.html");
  if (!existsSync(indexPath) || !statSync(indexPath).isFile()) {
    throw new Error("output is missing game/index.html");
  }
  const shots = listFilesRecursive(join(outputDir, "screenshots"))
    .filter((name) => /\.(png|jpe?g)$/i.test(name));
  if (shots.length !== 4) {
    throw new Error("output needs exactly 4 screenshots, found " + shots.length);
  }
}

// Entrypoint: copy trees, verify shape, then build the dossier.
export function runEntrypoint(): void {
  const outputDir = resolveOutputDir();
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTreeToOutput("game", outputDir);
  const shotFiles = copyTreeToOutput("screenshots", outputDir);
  verifyOutputShape(outputDir);
  writeDossierFile(outputDir);
  console.log("CHAINBREAKER entry written to " + outputDir);
  console.log("game files: " + gameFiles + ", screenshots: " + shotFiles);
}

runEntrypoint();
