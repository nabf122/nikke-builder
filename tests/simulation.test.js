import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateSquad } from '../simulation.js';

test('rejects invalid squads and duration before launching Python', async () => {
  await assert.rejects(simulateSquad({ squad: [] }), /5명/);
  const squad = ['리타', '센티', '모더니아', '홍련', '라피'];
  await assert.rejects(simulateSquad({ squad, duration: 181 }), /10~180/);
  await assert.rejects(simulateSquad({ squad: [...squad.slice(0, 4), '없는 니케'] }), /지원하지 않는/);
  await assert.rejects(simulateSquad({ squad: Array(5).fill('리타') }), /중복/);
});

test('runs a real deterministic five-member simulation', async () => {
  const request = { squad: ['리타', '센티', '모더니아', '홍련', '라피'], duration: 10 };
  const first = await simulateSquad(request);
  const second = await simulateSquad(request);
  assert.equal(first.expected, true);
  assert.equal(first.duration, 10);
  assert.equal(first.members.length, 5);
  assert.ok(first.total_damage > 0);
  assert.equal(first.total_damage, second.total_damage);
  assert.deepEqual(first.members.map((member) => member.name), request.squad);
});
