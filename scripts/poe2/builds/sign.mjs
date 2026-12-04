#!/usr/bin/env node
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { holdPipelineLock } from '../../builds/lock.mjs';
import { signPoe2Build } from './human-evidence.mjs';

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    holdPipelineLock('poe2:builds:sign', { game: 'poe2' });
    const args = process.argv.slice(2);
    const value = (name) => {
      const index = args.indexOf(`--${name}`);
      return index < 0 ? undefined : args[index + 1];
    };
    const ratings = {};
    for (let index = 0; index < args.length; index += 1) {
      if (args[index] === '--rating') {
        const [axis, scoreText] = (args[index + 1] ?? '').split('=');
        if (ratings[axis]) throw new Error(`duplicate rating for ${axis}`);
        ratings[axis] = { score: Number(scoreText), evidence: '' };
      }
      if (args[index] === '--rating-evidence') {
        const [axis, url] = (args[index + 1] ?? '').split('=');
        if (!ratings[axis]) ratings[axis] = { score: NaN, evidence: url };
        else ratings[axis].evidence = url;
      }
    }
    const result = await signPoe2Build({
      build: value('build'), reviewer: value('by'), evidenceUrl: value('evidence'), ratings,
    });
    console.log(`${result.build}: PoE 2 human evidence signed and bound to ${result.oracleSha256}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
