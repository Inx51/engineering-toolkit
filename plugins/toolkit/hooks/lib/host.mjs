// The one place that knows which agent host runs a hook (Claude Code or GitHub Copilot). Hook logic reads
// Claude-shaped events and returns Claude-shaped outputs; this adapter converts at the edges.
// The Copilot hook config sets TOOLKIT_HOST=copilot in each entry's `env`.

export const hostOf = (env) => (env.TOOLKIT_HOST === 'copilot' ? 'copilot' : 'claude');

// Copilot (PascalCase events) reports the tool's output as tool_result.text_result_for_llm; Claude as tool_response.
export const normalizeEvent = (event, host) => {
  const text = event.tool_result?.text_result_for_llm;
  return host === 'copilot' && text !== undefined ? { ...event, tool_response: text } : event;
};

// Copilot reads decision and context fields at the top level; Claude nests them in hookSpecificOutput.
export const formatOutput = (output, host) => {
  if (host !== 'copilot' || !output.hookSpecificOutput) return output;
  const { hookSpecificOutput, ...rest } = output;
  const { hookEventName, ...fields } = hookSpecificOutput;
  return { ...rest, ...fields };
};
