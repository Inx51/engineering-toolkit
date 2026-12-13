#!/usr/bin/env node
// toolkit:learn-from-diff's script. Each command prints JSON.
//   changes <repo> [ref|range]                      the files worth a question, and the skipped ones with why
//   targets <repo> [--clone <git url>=<dir>]... [--default-clone <dir>]
//                                                   the listed Profiles, most specific last, and which are editable
//   next-id <profile dir> <PREFIX>                  the next free principle ID
//   log <profile dir> [range]                       the learning log's answers (for the range)
//   log-add <profile dir> <entry.json>              appends {range, theme, outcome, answer}
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { addLogEntry, changesOf, logEntries, nextId } from '../../hooks/lib/learn-diff.mjs';
import { profileTargets } from '../../hooks/lib/profile-targets.mjs';

const optionsOf = (args) => {
  const clones = {};
  let defaultClone;
  for (let i = 0; i < args.length; i += 2) {
    if (args[i] === '--default-clone') defaultClone = args[i + 1] ? resolve(args[i + 1]) : undefined;
    if (args[i] === '--clone') {
      const at = args[i + 1].lastIndexOf('=');
      clones[args[i + 1].slice(0, at)] = resolve(args[i + 1].slice(at + 1));
    }
  }
  return { clones, defaultClone };
};

const COMMANDS = {
  changes: (repo, ref) => changesOf(repo, ref),
  targets: async (repo, ...args) => ({ targets: await profileTargets(repo, optionsOf(args)) }),
  'next-id': (dir, prefix) => nextId(dir, prefix),
  log: (dir, range) => logEntries(dir, range),
  'log-add': async (dir, entryPath) => addLogEntry(dir, JSON.parse(await readFile(entryPath, 'utf8'))),
};

const [command, dir, ...rest] = process.argv.slice(2);
if (!(command in COMMANDS)) {
  process.stderr.write('usage: learn.mjs changes|targets|next-id|log|log-add … (see the header)\n');
  process.exit(2);
}
const answer = await COMMANDS[command](resolve(dir ?? '.'), ...rest);
process.stdout.write(`${JSON.stringify(answer, null, 2)}\n`);
