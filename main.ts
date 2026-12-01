// Entrypoint for the make.fun video-on-X bounty, Node 22, stdlib only.
//
// The gate reads /output/POST.json, so this program's whole job is to put
// this repository's POST.json there. Nothing else about the entry is scored
// through this file: the video, the game and the post text live in the repo
// around it, and the score comes from the post on X that POST.json names.
//
// Until the video is posted, POST.json carries a placeholder address. That
// is deliberate: the placeholder must not pass the gate, because an entry
// with no real post behind it should not score. After posting, POST.json is
// replaced with the real post address and the entry is submitted.
//
// Local run (mirrors the grader's /bot and /output with plain folders):
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const source = path.join(repoRoot, 'POST.json');
const target = path.join(outRoot, 'POST.json');

if (!fs.existsSync(source)) {
  console.error(`no POST.json found under ${repoRoot}`);
  process.exit(1);
}

fs.mkdirSync(outRoot, { recursive: true });
const payload = fs.readFileSync(source);
fs.writeFileSync(target, payload);
