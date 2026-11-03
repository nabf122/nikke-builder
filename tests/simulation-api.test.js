import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { delimiter, resolve } from 'node:path';
import { once } from 'node:events';

test('HTTP API returns simulation results and input errors', { timeout: 30000 }, async () => {
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, API_PORT: '3197', PATH: `${resolve('node_modules/.local-tools/sqlite')}${delimiter}${process.env.PATH}` },
    windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    await new Promise((resolveReady, reject) => {
      server.once('error', reject);
      server.once('exit', (code) => reject(new Error(`Server exited: ${code}`)));
      server.stdout.on('data', (chunk) => { if (chunk.toString().includes('REST API server listening')) resolveReady(); });
      server.stderr.on('data', (chunk) => reject(new Error(chunk.toString())));
    });
    const post = (body) => fetch('http://127.0.0.1:3197/api/simulation', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const invalid = await post({ squad: [] });
    assert.equal(invalid.status, 400);
    assert.match((await invalid.json()).error, /5명/);
    const response = await post({ squad: ['리타', '센티', '모더니아', '홍련', '라피'], duration: 180 });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.members.length, 5);
    assert.equal(result.duration, 180);
    assert.ok(result.total_damage > 0);
  } finally {
    const stopped = once(server, 'exit');
    server.kill();
    await stopped;
  }
});
