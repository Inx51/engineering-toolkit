// Skill hints (SPEC 6.2): names the skills whose keywords a prompt contains, in one line.
import { readFile } from 'node:fs/promises';

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Whole words, case ignored, a plural "s" allowed: "log" matches "logs" but not "login". Lookarounds rather
// than \b, so keywords that start or end with a symbol (".NET", "C#") match too.
const mentions = (prompt, keyword) => new RegExp(`(?<!\\w)${escape(keyword)}s?(?!\\w)`, 'i').test(prompt);

const pluginOf = (skill) => skill.slice(0, skill.indexOf(':'));

const matchingSkills = (prompt, skills, isPluginEnabled) =>
  Object.entries(skills)
    .filter(([skill]) => isPluginEnabled(pluginOf(skill)))
    .filter(([, keywords]) => keywords.some((keyword) => mentions(prompt, keyword)))
    .map(([skill]) => `\`${skill}\``);

// "`a` skill", "`a` or `b` skills", "`a`, `b` or `c` skills".
const skillList = (names) => {
  if (names.length === 1) return `${names[0]} skill`;
  return `${names.slice(0, -1).join(', ')} or ${names.at(-1)} skills`;
};

/** A stack plugin's skills are hinted only while that plugin is enabled (isPluginEnabled from plugin-state). */
export const hintsFor = async (hintsFile, event, isPluginEnabled) => {
  const { plugin, skills } = JSON.parse(await readFile(hintsFile, 'utf8'));
  const matched = matchingSkills(event.prompt ?? '', skills, isPluginEnabled);
  if (matched.length === 0) return undefined;
  return {
    hookEventName: 'UserPromptSubmit',
    additionalContext: `${plugin} hint: this may need the ${skillList(matched)}.`,
  };
};
