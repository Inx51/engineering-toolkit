#!/usr/bin/env node
// toolkit:adr's script, run in the repo the ADR belongs to. Each command prints JSON. The ADR folder comes from
// `adr_prompt.folder` in the settings cache (default docs/adr).
//   next                                     the next ADR number
//   current [--also <repo>]...               the ADRs in force; --also adds another repo's (the system's IaC repo)
//   covers <ecosystem:id>                    whether an in-force ADR covers it, and which
//   write [--dry-run] <draft.json|->         writes the draft (a file, or - for stdin) as the next ADR (format:
//                                            SPEC 2.8); --dry-run prints id, path and markdown, writing nothing
//   skip once <session> <covers>...          no prompt for these for the rest of the session
//   skip not-worthy <reason> <covers>...     a lasting "not ADR-worthy here" in the project Profile
//   check [range]                            edited or deleted ADRs (DEC-02) and format gaps (DEC-03)
import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { text } from 'node:stream/consumers';
import { checkAdrs, coveringAdr, currentAdrs, nextNumber, planAdr, writeAdr } from '../../hooks/lib/adr-log.mjs';
import { recordNotWorthy, skipOnce } from '../../hooks/lib/adr-skips.mjs';
import { hookSettings } from '../../hooks/lib/hook-settings.mjs';
import { repoRootOf } from '../../hooks/lib/review-state.mjs';

const shownPath = (repo, path) => {
  const inRepo = relative(repo, path);
  return inRepo.startsWith('..') || isAbsolute(inRepo) ? path : inRepo;
};

const alsoOf = (args) => args.flatMap((arg, i) => (args[i - 1] === '--also' ? [{ repo: resolve(arg) }] : []));

const current = async (repo, options, args) => {
  const adrs = await currentAdrs(repo, { ...options, also: alsoOf(args) });
  return { adrs: adrs.map(({ id, title, covers, path }) => ({ id, title, covers, path: shownPath(repo, path) })) };
};

const covers = async (repo, options, [entry]) => {
  const adr = coveringAdr(await currentAdrs(repo, options), entry);
  return adr ? { covered: true, by: adr.id } : { covered: false };
};

const draftOf = async (source) => JSON.parse(source === '-' ? await text(process.stdin) : await readFile(resolve(source), 'utf8'));

const write = async (repo, options, args) => {
  const dryRun = args.includes('--dry-run');
  const draft = await draftOf(args.find((arg) => arg !== '--dry-run'));
  const written = await (dryRun ? planAdr : writeAdr)(repo, draft, options);
  return { ...written, path: shownPath(repo, written.path) };
};

const SKIPS = {
  once: (repo, [session, ...entries]) => skipOnce(repo, session, entries),
  'not-worthy': (repo, [reason, ...entries]) => recordNotWorthy(repo, entries, reason),
};

const COMMANDS = {
  next: async (repo, options) => ({ number: await nextNumber(repo, options) }),
  current,
  covers,
  write,
  skip: (repo, options, [kind, ...args]) => SKIPS[kind](repo, args),
  check: (repo, options, [range]) => checkAdrs(repo, { ...options, range }),
};

const [command, ...args] = process.argv.slice(2);
if (!(command in COMMANDS)) {
  process.stderr.write('usage: adr.mjs next|current|covers|write|skip once|skip not-worthy|check … (see the header)\n');
  process.exit(2);
}
const repo = repoRootOf(process.cwd());
const { folder } = await hookSettings(repo, 'adr_prompt');
const answer = await COMMANDS[command](repo, { folder }, args);
process.stdout.write(`${JSON.stringify(answer, null, 2)}\n`);
