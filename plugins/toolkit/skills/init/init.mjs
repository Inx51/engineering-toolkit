#!/usr/bin/env node
// toolkit:init's script. `init.mjs questions <repo>` prints the scan facts and the question list;
// `init.mjs write <repo> <answers.json> [--dry-run]` writes the Profile list, project Profile and
// `.toolkit/.gitignore` and prints each change (create, update with a diff, unchanged);
// `init.mjs pipeline <repo> [--dry-run]` writes the build pipeline for the answered CI platform the same way.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { initFacts, questionsFor } from '../../hooks/lib/init-questions.mjs';
import { writePipeline } from '../../hooks/lib/init-pipeline.mjs';
import { recordedAnswers, writeInit } from '../../hooks/lib/init-write.mjs';

const questions = async (repo) => {
  const facts = await initFacts(repo);
  return { facts, questions: questionsFor(facts, await recordedAnswers(repo)) };
};

const write = async (repo, answersPath, flag) => {
  const input = JSON.parse(await readFile(answersPath, 'utf8'));
  return { changes: await writeInit(repo, input, { dryRun: flag === '--dry-run' }) };
};

const pipeline = (repo, flag) => writePipeline(repo, { dryRun: flag === '--dry-run' });

const COMMANDS = { questions, write, pipeline };

const [command, repo, ...rest] = process.argv.slice(2);
if (!(command in COMMANDS)) {
  process.stderr.write('usage: init.mjs questions <repo> | init.mjs write <repo> <answers.json> [--dry-run] | init.mjs pipeline <repo> [--dry-run]\n');
  process.exit(2);
}
const answer = await COMMANDS[command](resolve(repo ?? '.'), ...rest);
process.stdout.write(`${JSON.stringify(answer, null, 2)}\n`);
