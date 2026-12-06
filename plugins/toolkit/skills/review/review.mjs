#!/usr/bin/env node
// toolkit:review's script, run in the repo under review:
//   review.mjs target [ref|path]   prints what to review, the last reviewed commit and the reminder (ask | on | off)
//   review.mjs done                records HEAD as reviewed
//   review.mjs reminder on|off     records the push-reminder choice
import { markReviewed, repoRootOf, reviewTarget, setReminder } from '../../hooks/lib/review-state.mjs';

const COMMANDS = {
  target: (repo, argument) => reviewTarget(repo, argument),
  done: async (repo) => (await markReviewed(repo), { done: true }),
  reminder: async (repo, choice) => (await setReminder(repo, choice === 'on'), { reminder: choice === 'on' ? 'on' : 'off' }),
};

const [command, argument] = process.argv.slice(2);
const handler = COMMANDS[command];
if (handler === undefined) {
  process.stderr.write('Usage: review.mjs target [ref|path] | done | reminder on|off\n');
  process.exit(2);
}
process.stdout.write(`${JSON.stringify(await handler(repoRootOf(process.cwd()), argument), null, 2)}\n`);
