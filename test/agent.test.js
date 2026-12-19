import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ProjectFilesystem } from '../src/agent/filesystem.js';
import { isDestructive, approve } from '../src/agent/approval.js';
import { executeCommand } from '../src/agent/executor.js';
async function fixture(t) { const root = await fs.mkdtemp(path.join(os.tmpdir(), 'zenx-test-')); t.after(() => fs.rm(root, { recursive: true, force: true })); return { root, project: new ProjectFilesystem(root) }; }
test('filesystem creates, reads, and requires explicit overwrite', async (t) => {
  const { project } = await fixture(t); await project.write('src/a.js', 'hello'); assert.equal(await project.read('src/a.js'), 'hello');
  await assert.rejects(project.write('src/a.js', 'replace'), /already exists/); await project.write('src/a.js', 'replace', { overwrite: true });
  assert.equal(await project.read('src/a.js'), 'replace');
});
test('filesystem rejects traversal and symlink escapes', async (t) => {
  const { root, project } = await fixture(t); await assert.rejects(project.read('../outside'), /relative path|escapes/i);
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'zenx-outside-')); t.after(() => fs.rm(outside, { recursive: true, force: true }));
  await fs.writeFile(path.join(outside, 'secret.txt'), 'secret'); await fs.symlink(outside, path.join(root, 'linked'), 'dir');
  await assert.rejects(project.read('linked/secret.txt'), /outside/); await assert.rejects(project.write('linked/new.txt', 'bad'), /outside/);
});
test('destructive detection and noninteractive approval fail closed', async () => { assert.equal(isDestructive('git status --short'), false); assert.equal(isDestructive('rm -rf ./data'), true); assert.equal(await approve('test'), false); });
test('executor refuses command unless approval returns true', async (t) => {
  const { root } = await fixture(t); const denied = await executeCommand('node -e "process.exit(0)"', root, async () => false); assert.equal(denied.approved, false);
  const allowed = await executeCommand('node -e "process.stdout.write(\'ok\')"', root, async () => true); assert.equal(allowed.output, 'ok');
});
