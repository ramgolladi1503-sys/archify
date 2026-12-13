#!/usr/bin/env node
// Local-only batch wrapper for Archify. No cloning, installation or uploads.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const fork = fs.realpathSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const cli = path.join(fork, 'archify/bin/archify.mjs');
const [output, ...args] = process.argv.slice(2);
function die(message) { throw new Error(message); }
function git(cwd, ...argv) {
  const r = spawnSync('git', ['-C', cwd, ...argv], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (r.status !== 0) die('Git check failed: ' + argv[0]);
  return r.stdout.trim();
}
function inside(a, b) {
  const rel = path.relative(b, a);
  return rel === '' || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel));
}
function disjoint(a, b) { return !inside(a, b) && !inside(b, a); }
function clean(root) {
  return git(root, 'status', '--porcelain=v1', '--untracked-files=all', '--ignored=matching') === '';
}
try {
  if (!output || !args.length || args.length % 3) die('Usage: node run-atlas.mjs NEW_OUTPUT LABEL SNAPSHOT py|ts [LABEL SNAPSHOT py|ts ...]');
  if (!fs.statSync(cli).isFile()) die('Missing Archify CLI');
  const out = path.join(fs.realpathSync(path.dirname(path.resolve(output))), path.basename(path.resolve(output)));
  if (fs.existsSync(out) || !disjoint(out, fork)) die('Output must be a new path outside the fork.');
  const jobs = [], names = new Set();
  for (let i = 0; i < args.length; i += 3) {
    const [label, input, language] = args.slice(i, i + 3);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(label) || names.has(label)) die('Invalid or duplicate label');
    if (!['py', 'ts'].includes(language)) die('Only Python and JS/TS are supported by this wrapper.');
    names.add(label);
    const root = fs.realpathSync(input);
    if (root !== fs.realpathSync(git(root, 'rev-parse', '--show-toplevel'))) die('Input must be a Git checkout root');
    if (!disjoint(out, root) || !disjoint(fork, root)) die('Keep source, output and analyzer directories separate');
    if (!clean(root)) die('Input must be a clean isolated checkout with no untracked or ignored files: ' + label);
    const detached = spawnSync('git', ['-C', root, 'symbolic-ref', '-q', 'HEAD']);
    if (detached.status !== 1) die('Use a detached snapshot, not an active development checkout: ' + label);
    if (git(root, 'ls-files', '--stage').split('\n').some(line => /^(120000|160000) /.test(line))) die('Symlinks or submodules require separate review: ' + label);
    jobs.push({ label, root, language, commit: git(root, 'rev-parse', 'HEAD') });
  }
  fs.mkdirSync(out, { mode: 0o700 });
  process.umask(0o077);
  const manifest = { analyzerCommit: git(fork, 'rev-parse', 'HEAD'), status: 'RUNNING', jobs: [] };
  const save = () => fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  save();
  const links = [];
  for (const { label, root, language, commit } of jobs) {
    const dir = path.join(out, label);
    fs.mkdirSync(dir);
    const row = { label, language, commit, status: 'FAILED' };
    manifest.jobs.push(row);
    const r = spawnSync(process.execPath, [cli, 'code-analysis', 'prepare', root, '--out', dir, '--language', language, '--locale', 'en'], {
      cwd: fork, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, ARCHIFY_UPDATE_CHECK_DISABLED: '1', ARCHIFY_UPDATE_NOTICE_DISABLED: '1' }
    });
    fs.writeFileSync(path.join(dir, 'stdout.log'), r.stdout ?? '');
    fs.writeFileSync(path.join(dir, 'stderr.log'), r.stderr ?? '');
    const report = path.join(dir, 'analysis/repo.analysis.html');
    if (r.status === 0 && fs.existsSync(report) && fs.statSync(report).size > 0 &&
        clean(root) && git(root, 'rev-parse', 'HEAD') === commit) {
      row.status = 'GENERATED_UNREVIEWED';
      row.report = label + '/analysis/repo.analysis.html';
      links.push('<li><a href="' + row.report + '">' + label + '</a> (' + language + ')</li>');
    } else {
      row.exitCode = r.status;
      row.error = r.error?.message ?? 'CLI failed, output missing, or snapshot changed';
    }
    save();
  }
  manifest.status = manifest.jobs.every(j => j.status === 'GENERATED_UNREVIEWED') ? 'GENERATED_UNREVIEWED' : 'INCOMPLETE';
  save();
  fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><html lang="en"><meta charset="utf-8"><title>Architecture Atlas</title><h1>Architecture Atlas</h1><p>Private source-bearing static analysis. Generated reports are not independently validated.</p><ul>' + links.join('') + '</ul><a href="manifest.json">Execution manifest</a></html>');
  console.log(manifest.status);
  if (manifest.status === 'INCOMPLETE') process.exitCode = 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
