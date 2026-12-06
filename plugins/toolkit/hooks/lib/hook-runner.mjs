// Runs a process hook on the event from stdin. Never fails the tool call: a hook that cannot run
// lets it through and says so in a systemMessage.
import { text } from 'node:stream/consumers';

export const runHook = async (name, handle) => {
  const run = async () => {
    const output = await handle(JSON.parse(await text(process.stdin)));
    // A handler returns its event's hookSpecificOutput, or a top-level output such as a systemMessage.
    if (!output) return undefined;
    return output.hookEventName ? { hookSpecificOutput: output } : output;
  };
  const result = await run().catch((error) => ({ systemMessage: `${name} could not run: ${error.message}` }));
  if (result) process.stdout.write(JSON.stringify(result));
};
