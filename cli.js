#!/usr/bin/env node
'use strict';
const {readFileSync} = require('node:fs');
const {compare, reviewChanges} = require('./engine');
const usage = 'node cli.js BEFORE.json AFTER.json [--json | --markdown] [--strict] [--allow FILE] [--fail-stale]';

function read(file) {
  const raw = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  try { return JSON.parse(raw); }
  catch { throw Error('Invalid JSON in ' + file); }
}

function markdown(groups) {
  // Encode punctuation in user-controlled keys, including table separators.
  const cell = s => s.replace(/[^a-zA-Z0-9 ]/gu, ch => '&#' + ch.codePointAt(0) + ';');
  const lines = ['## PayloadDiff', ''];
  for (const [group, rows] of Object.entries(groups)) {
    lines.push('### ' + group + ' (' + rows.length + ')', '');
    if (!rows.length) continue;
    lines.push('| Level | Path | Finding | Before | After |','| --- | --- | --- | --- | --- |');
    for (const c of rows) {
      lines.push('| ' + [c.level,c.path,c.reason,c.from,c.to].map(cell).join(' | ') + ' |');
    }
    lines.push('');
  }
  return lines.join('\n');
}

function main(args) {
  if (args.includes('--help')) return console.log(usage);
  const files = [], flags = new Set();
  let allow;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('--')) { files.push(arg); continue; }
    if (flags.has(arg) || !['--strict','--json','--markdown','--allow','--fail-stale'].includes(arg))
      throw Error(usage);
    flags.add(arg);
    if (arg === '--allow') {
      allow = args[++i];
      if (!allow || allow.startsWith('--')) throw Error(usage);
    }
  }
  if (files.length !== 2 || (flags.has('--json') && flags.has('--markdown')) ||
      (flags.has('--fail-stale') && !allow)) throw Error(usage);
  const changes = compare(...files.map(read));
  const groups = reviewChanges(changes, allow ? read(allow) : []);
  if (flags.has('--json')) console.log(JSON.stringify(allow ? groups : changes, null, 2));
  else if (flags.has('--markdown')) console.log(markdown(groups));
  else {
    for (const [name, rows] of Object.entries(groups)) {
      for (const c of rows) console.log(name, c.level.toUpperCase(), c.path, c.reason, c.from, '→', c.to);
    }
    console.log(groups.pending.length, 'pending /', groups.approved.length, 'approved /', groups.stale.length, 'stale');
  }
  if (groups.pending.some(c => c.level === 'risk' || flags.has('--strict')) ||
      (flags.has('--fail-stale') && groups.stale.length)) process.exitCode = 1;
}
try { main(process.argv.slice(2)); } catch (err) { console.error(err.message); process.exitCode = 2; }
