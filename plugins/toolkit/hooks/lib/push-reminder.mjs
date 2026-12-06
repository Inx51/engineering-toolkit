// Push reminder (SPEC 6.8): with the reminder on, a push names the commits not reviewed since the last review.
// It never blocks: the choice is personal and lives in `.toolkit/cache/review.json`.
import { git, repoRootOf, reviewStateOf, unpushedCommits } from './review-state.mjs';
import { commandDirOf } from './settings-root.mjs';

const isPush = (command) => /\bgit\s+push\b/.test(command);

const repoOf = (dir) => {
  try {
    return repoRootOf(dir);
  } catch {
    return undefined;
  }
};

const notReviewed = (repo, reviewed) =>
  reviewed === undefined
    ? { count: unpushedCommits(repo).length, since: 'with no review yet' }
    : { count: Number(git(repo, 'rev-list', '--count', `${reviewed}..HEAD`)), since: `since ${reviewed.slice(0, 7)}` };

export const remind = async ({ cwd, tool_input }) => {
  if (!isPush(tool_input.command)) return undefined;
  const repo = repoOf(commandDirOf(cwd, tool_input.command));
  if (repo === undefined) return undefined;
  const state = await reviewStateOf(repo);
  if (state.reminder !== true) return undefined;
  const { count, since } = notReviewed(repo, state.reviewed);
  if (count === 0) return undefined;
  return { systemMessage: `Push reminder: ${count} commits not reviewed ${since} (/toolkit:review).` };
};
