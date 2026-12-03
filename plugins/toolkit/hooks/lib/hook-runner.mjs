// Runs a process hook on the event from stdin. Never fails the tool call: a hook that cannot run
// lets it through and says so in a systemMessage.
import { text } from 'node:stream/consumers';

export const runHook = async (name, handle) => {
  const run = async () => {
    const output = await handle(JSON.parse(await text(process.stdin)));
    return output && { hookSpecificOutput: output };
  };
  const result = await run().catch((error) => ({ systemMessage: `${name} could not run: ${error.message}` }));
  if (result) process.stdout.write(JSON.stringify(result));
};
