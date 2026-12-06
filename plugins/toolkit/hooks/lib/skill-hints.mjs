// Skill hints (SPEC 6.2): names the skills whose keywords a prompt contains, in one line.
import { readFile } from 'node:fs/promises';

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Whole words, case ignored, a plural "s" allowed: "log" matches "logs" but not "login".
const mentions = (prompt, keyword) => new RegExp(`\\b${escape(keyword)}s?\\b`, 'i').test(prompt);

const matchingSkills = (prompt, skills) =>
  Object.entries(skills)
    .filter(([, keywords]) => keywords.some((keyword) => mentions(prompt, keyword)))
    .map(([skill]) => `\`${skill}\``);

// "`a` skill", "`a` or `b` skills", "`a`, `b` or `c` skills".
const skillList = (names) => {
  if (names.length === 1) return `${names[0]} skill`;
  return `${names.slice(0, -1).join(', ')} or ${names.at(-1)} skills`;
};

export const hintsFor = async (hintsFile, event) => {
  const { plugin, skills } = JSON.parse(await readFile(hintsFile, 'utf8'));
  const matched = matchingSkills(event.prompt ?? '', skills);
  if (matched.length === 0) return undefined;
  return {
    hookEventName: 'UserPromptSubmit',
    additionalContext: `${plugin} hint: this may need the ${skillList(matched)}.`,
  };
};
