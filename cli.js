#!/usr/bin/env node
'use strict';
const {readFileSync} = require('node:fs');
const {compare} = require('./engine');
const args = process.argv.slice(2);
const usage = 'node cli.js BEFORE.json AFTER.json [--json] [--strict]';
function read(file) {
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  try { return JSON.parse(raw); }
  catch { throw Error('Invalid JSON in ' + file); }
}
function main() {
  if (args.includes('--help')) return console.log(usage);
  const files = args.filter(a => !['--json','--strict'].includes(a));
  if (files.length !== 2 || files.some(f => f.startsWith('--'))) throw Error(usage);
  const changes = compare(...files.map(read));
  if (args.includes('--json')) console.log(JSON.stringify(changes, null, 2));
  else {
    for (const c of changes) console.log(c.level.toUpperCase(), c.path, c.reason, c.from, '→', c.to);
    console.log(changes.length, 'changes /', changes.filter(c => c.level === 'risk').length, 'risks');
  }
  if (changes.some(c => c.level === 'risk' || args.includes('--strict'))) process.exitCode = 1;
}
try { main(); } catch (err) { console.error(err.message); process.exitCode = 2; }
