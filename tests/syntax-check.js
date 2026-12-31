import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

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

function checkOne(file) {
  return new Promise(resolve => {
    execFile(process.execPath, ['--check', file], err => {
      if (err) {
        console.error(`Syntax error in ${file}:\n${err.message}`);
        resolve(false);
      } else {
        resolve(true);
      }
    });
  });
}

let failures = 0;
const concurrency = 10;
for (let i = 0; i < files.length; i += concurrency) {
  const slice = files.slice(i, i + concurrency);
  const results = await Promise.all(slice.map(checkOne));
  failures += results.filter(ok => !ok).length;
}

console.log(`Syntax check finished: ${files.length - failures}/${files.length} files valid`);
if (failures > 0) process.exit(1);
