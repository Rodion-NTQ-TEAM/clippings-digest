import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

test('preserves extended passages, bookmarks and notes while collapsing exact repeats', async t => {
  const dir = await mkdtemp(path.join(tmpdir(),'digest-'));
  t.after(() => rm(dir,{recursive:true,force:true}));
  const call = out => spawnSync(process.execPath,[fileURLToPath(new URL('export.mjs',import.meta.url)),'input',out],{cwd:dir,encoding:'utf8'});
  const item = (meta,body) => ['Тест', '- Your '+meta, '', body, '==========',''].join('\r\n');
  const passage = 'Highlight on Location 15 | Added on ';
  await writeFile(path.join(dir,'input'), '\uFEFF'+item(passage+'Monday','Свет')+item(passage+'Tuesday','Свет')+
    item(passage+'Wednesday','Свет и тень')+item('Bookmark on Location 17','')+item('Note on Location 15','Моя заметка'));
  const result = call('notes.md');
  assert.equal(result.status,0);
  assert.deepEqual(JSON.parse(result.stdout),{books:1,exported:4,duplicates:1});
  assert.match(await readFile(path.join(dir,'notes.md'),'utf8'),/> Моя заметка/);
  assert.equal(call('notes.md').status,1);
  const tick = String.fromCharCode(96);
  await writeFile(path.join(dir,'input'), item(passage+'Friday', '1. list\n'+tick+'code'+tick+'\n---\n[link](local)'));
  assert.equal(call('literal.md').status,0);
  const literal = await readFile(path.join(dir,'literal.md'),'utf8');
  assert.ok(literal.includes('> 1\\. list\n> \\'+tick+'code\\'+tick+'\n> \\-\\-\\-\n> \\[link\\]\\(local\\)'));
  await writeFile(path.join(dir,'input'),'invalid');
  assert.equal(call('bad.md').status,1);
  await assert.rejects(readFile(path.join(dir,'bad.md')),{code:'ENOENT'});
});
