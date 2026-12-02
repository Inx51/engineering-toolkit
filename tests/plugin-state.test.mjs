import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { toolkitVersionOf } from '../plugins/toolkit/hooks/lib/plugin-state.mjs';

const jsonFile = async (content) => {
  const path = join(await mkdtemp(join(tmpdir(), 'toolkit-state-')), 'file.json');
  await writeFile(path, JSON.stringify(content));
  return path;
};

test('Given_the_toolkit_installed_from_git_When_reading_its_version_Then_it_is_the_short_commit', async () => {
  const installed = await jsonFile({
    version: 2,
    plugins: {
      'toolkit@engineering-toolkit': [{ scope: 'user', gitCommitSha: '49dd158d1076134a641b33efb035946536778336' }],
    },
  });

  assert.equal(await toolkitVersionOf(installed), '49dd158');
});

test('Given_no_install_record_with_a_commit_When_reading_the_version_Then_it_is_local', async () => {
  const noFile = join(tmpdir(), 'toolkit-no-such-installed-plugins.json');
  const noToolkit = await jsonFile({ version: 2, plugins: {} });
  const noCommit = await jsonFile({ version: 2, plugins: { 'toolkit@engineering-toolkit': [{ scope: 'user' }] } });

  for (const path of [noFile, noToolkit, noCommit]) assert.equal(await toolkitVersionOf(path), 'local');
});
