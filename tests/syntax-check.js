import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const roots = ['src', 'server', 'tests', 'server.js'];
const files = [];

function walk(target) {
  if (!fs.existsSync(target)) return;
  const stat = fs.statSync(target);
  if (stat.isFile()) {
    if (target.endsWith('.js') || target.endsWith('.mjs')) files.push(target);
    return;
  }
  for (const entry of fs.readdirSync(target)) {
    walk(path.join(target, entry));
  }
}

for (const root of roots) walk(root);

let failures = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    console.error(`Syntax error in ${file}:\n${err.stderr?.toString() || err.message}`);
    failures++;
  }
}

console.log(`Syntax check finished: ${files.length - failures}/${files.length} files valid`);
if (failures > 0) process.exit(1);
