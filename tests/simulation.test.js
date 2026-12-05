import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simulateSquad } from '../simulation.js';

test('rejects invalid squads and duration before launching Python', async () => {
  await assert.rejects(simulateSquad({ squad: [] }), /5명/);
  const squad = ['리타', '센티', '모더니아', '홍련', '라피'];
  await assert.rejects(simulateSquad({ squad, duration: 181 }), /10~180/);
  await assert.rejects(simulateSquad({ squad, bossCode: '빛' }), /보스 속성/);
  await assert.rejects(simulateSquad({ squad: [...squad.slice(0, 4), '없는 니케'] }), /지원하지 않는/);
  await assert.rejects(simulateSquad({ squad: Array(5).fill('리타') }), /중복/);
});

test('runs a deterministic simulation with complete damage intervals', async () => {
  const request = { squad: ['리타', '센티', '모더니아', '홍련', '라피'], duration: 45 };
  const first = await simulateSquad(request);
  const second = await simulateSquad(request);
  assert.equal(first.expected, true);
  assert.equal(first.duration, request.duration);
  assert.equal(first.members.length, 5);
  assert.ok(first.total_damage > 0);
  assert.equal(first.total_damage, second.total_damage);
  assert.deepEqual(first.members.map((member) => member.name), request.squad);
  assert.deepEqual(first.damage_timeline, second.damage_timeline);
  assert.deepEqual(first.damage_timeline.map(({ start, end }) => [start, end]), [[0, 20], [20, 40], [40, 45]]);
  assert.deepEqual(
    first.members.map((_, index) => first.damage_timeline.reduce((sum, interval) => sum + interval.damage[index], 0)),
    first.members.map(({ damage }) => damage),
  );
  const againstElectric = await simulateSquad({ ...request, bossCode: '전격' });
  assert.equal(first.boss.code, null);
  assert.equal(againstElectric.boss.code, '전격');
  assert.equal(againstElectric.boss.def, first.boss.def);
  assert.ok(againstElectric.members[0].damage > first.members[0].damage);
});

test('applies selected growth data from an account profile', async () => {
  const request = { squad: ['리타', '센티', '모더니아', '홍련', '라피'], duration: 10 };
  const baseline = await simulateSquad(request);
  const result = await simulateSquad({ ...request, profile: {
    base: 'default',
    _meta: { openid: 'ignored' },
    _account: { synchro_level: 200, console_warnings: ['ignored'] },
    chars: {
      ' 홍련 ': { skill_levels: { 1: 1, 2: 1, 3: 1 }, core_enhancement: 0, _overload: {} },
      '편성 밖 니케': { skill_levels: 100 },
    },
  } });
  assert.ok(result.members[3].damage < baseline.members[3].damage);
  await assert.rejects(simulateSquad({ ...request, profile: 'local-profile' }), /프로필 JSON/);
  await assert.rejects(simulateSquad({ ...request, profile: { chars: { 홍련: { skill_levels: 100 } } } }),
    { status: 400 });
});
