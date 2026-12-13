#!/usr/bin/env node
// toolkit:create-profile's script. Each command prints JSON.
//   create <dir> <name> <PREFIX> [--repo <repo>] [--dry-run]
//                                                  scaffolds the Profile; refuses a prefix already in use
//   questions <repo>                               the system-wide questions, scan values as defaults
//   answers <dir> <answers.json> [--dry-run]       records answers in the Profile's settings.json and PROFILE.md
//   add <repo> <entry json> [--dry-run]            lists the Profile after default, before the project Profile
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { initFacts, systemQuestions } from '../../hooks/lib/init-questions.mjs';
import { answerChanges, applied } from '../../hooks/lib/init-write.mjs';
import { addToList, createProfile } from '../../hooks/lib/profile-create.mjs';

const dryRunOf = (args) => ({ dryRun: args.includes('--dry-run') });

const COMMANDS = {
  create: (dir, name, prefix, ...args) => {
    const at = args.indexOf('--repo');
    return createProfile(dir, name, prefix, { repo: at < 0 ? undefined : resolve(args[at + 1]), ...dryRunOf(args) });
  },
  questions: async (repo) => ({ questions: systemQuestions(await initFacts(repo)) }),
  answers: async (dir, answersPath, ...args) => {
    const answers = JSON.parse(await readFile(answersPath, 'utf8'));
    return { changes: await applied(dir, await answerChanges(dir, '', answers, 'System answers'), dryRunOf(args).dryRun) };
  },
  add: async (repo, entry, ...args) => ({ changes: await addToList(repo, JSON.parse(entry), dryRunOf(args)) }),
};

const [command, dir, ...rest] = process.argv.slice(2);
if (!(command in COMMANDS)) {
  process.stderr.write('usage: create-profile.mjs create|questions|answers|add … (see the header)\n');
  process.exit(2);
}
const answer = await COMMANDS[command](resolve(dir ?? '.'), ...rest);
process.stdout.write(`${JSON.stringify(answer, null, 2)}\n`);
