// Hearth & Ledger — hand-in program.
//
// This little Node script is the delivery step for the budget site.
// The site itself lives in the app folder next to this file and needs
// no compilation: a browser can open its index page directly.
// My job here is only to stage a clean copy for judging and then
// ask the vendored dossier builder to summarise that staged copy.

import { buildDossier } from './vendor/makefun-frontend.ts';
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Work out where this repository sits on disk, regardless of the
// caller's working directory, so relative invocation still works.
function repoDirectory(): string {
  return dirname(fileURLToPath(import.meta.url));
}

// The grader replaces the fallback path with an environment override
// when it runs the program outside its usual container.
function outputDirectory(): string {
  const fromEnv = process.env.MAKEFUN_OUTPUT_DIR;
  return fromEnv && fromEnv.length > 0 ? fromEnv : '/output';
}

function ensureFolder(path: string): void {
  mkdirSync(path, { recursive: true });
}

function copyFolder(from: string, to: string): void {
  cpSync(from, to, { recursive: true });
}

// Caps handed to the dossier builder. The text budget decides how
// much source text the summary can carry; the remaining numbers
// mirror the entry limits for screenshots and for the app tree,
// so an oversized hand-in fails here rather than later.
const dossierLimits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

function stageSite(sourceRoot: string, targetRoot: string): void {
  ensureFolder(targetRoot);
  copyFolder(join(sourceRoot, 'app'), join(targetRoot, 'app'));

  const targetShots = join(targetRoot, 'screenshots');
  ensureFolder(targetShots);

  const sourceShots = join(sourceRoot, 'screenshots');
  if (existsSync(sourceShots)) {
    copyFolder(sourceShots, targetShots);
  }
}

function writeSummary(targetRoot: string): void {
  // The builder reads back the staged app and screenshots folders,
  // so this step must run only after staging has finished.
  const summaryBytes = buildDossier(targetRoot, dossierLimits);
  writeFileSync(join(targetRoot, 'dossier.json'), summaryBytes);
}

const root = repoDirectory();
const destination = outputDirectory();
stageSite(root, destination);
writeSummary(destination);
