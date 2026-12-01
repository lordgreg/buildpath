/**
 * Replay a saved PoB input with the pinned headless runtime.
 * Usage: node scripts/builds/inspect-pob.mjs INPUT.pob|INPUT.xml [TREE_VERSION [OUTPUT.xml]]
 * Set POB_TREE_RECIPE to apply a declared passive-tree trial before measuring.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { findUtf8Cpath, LUA_PATH } from './pob/lua-env.mjs';

const [input, treeVersion, xmlOut] = process.argv.slice(2);
if (!input || !['.pob', '.xml'].includes(extname(input))) {
  throw new Error('usage: node scripts/builds/inspect-pob.mjs INPUT.pob|INPUT.xml [TREE_VERSION [OUTPUT.xml]]');
}

const root = fileURLToPath(new URL('../..', import.meta.url));
const pobDir = resolve(root, process.env.POB_DIR ?? '.cache/pob/src');
const driver = resolve(root, 'scripts/builds/pob/inspect-build.lua');
const luaCpath = findUtf8Cpath();
if (!luaCpath) throw new Error('lua-utf8 was not found; install it or set LUA_CPATH');
const [pobPath, pobRevision] = execFileSync('git', ['rev-parse', '--show-prefix', 'HEAD'], {
  cwd: pobDir,
  encoding: 'utf8',
}).trimEnd().split('\n');
if (pobPath !== 'src/' || !pobRevision) throw new Error('POB_DIR must point to a PoB checkout’s src directory');
const expectedRevision = process.env.BENCHMARK_POB_REVISION;
if (expectedRevision && expectedRevision !== pobRevision) {
  throw new Error(`expected PoB revision ${expectedRevision}, found ${pobRevision}`);
}

const scratch = resolve(root, '.cache/builds/inspect-pob');
mkdirSync(scratch, { recursive: true });
const temp = mkdtempSync(join(scratch, 'replay-'));
try {
  const xmlPath = resolve(temp, 'input.xml');
  const xml = extname(input) === '.pob'
    ? inflateSync(Buffer.from(readFileSync(input, 'utf8').trim(), 'base64url'))
    : readFileSync(input);
  writeFileSync(xmlPath, xml);

  const env = {
    ...process.env,
    LUA_CPATH: luaCpath,
    LUA_PATH,
    POB_XML: xmlPath,
    POB_TREE_VERSION: treeVersion ?? '',
    POB_XML_OUT: xmlOut ? resolve(xmlOut) : '',
    POB_TREE_RECIPE: process.env.POB_TREE_RECIPE ? resolve(process.env.POB_TREE_RECIPE) : '',
  };
  const replay = spawnSync('luajit', [driver], { cwd: pobDir, env, encoding: 'utf8' });
  if (replay.error) throw replay.error;
  const result = replay.stdout.split('\n').find((line) => line.startsWith('RESULT '));
  if (replay.status !== 0 || !result) {
    throw new Error(`PoB replay failed (${replay.status}):\n${replay.stdout}${replay.stderr}`);
  }
  console.log(JSON.stringify({
    pobRevision,
    ...JSON.parse(result.slice('RESULT '.length)),
  }, null, 2));
} finally {
  rmSync(temp, { recursive: true });
}
