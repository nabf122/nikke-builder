import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeNikkeName, readGrowthProfile, squadGrowthProfile } from './growthProfile.js';

const calculatorDir = fileURLToPath(new URL('./nikke-calc/', import.meta.url));
const timelineScript = fileURLToPath(new URL('./scripts/simulate-damage-timeline.py', import.meta.url));
const installedPython = join(homedir(), 'AppData/Local/Programs/Python/Python313/python.exe');
export const python = process.env.PYTHON_EXECUTABLE || (existsSync(installedPython) ? installedPython : process.platform === 'win32' ? 'py' : 'python3');
const bossCodes = new Set(['작열', '수냉', '전격', '철갑', '풍압']);
let running = false;

export async function simulateSquad(body) {
  const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
  if (!body || !Array.isArray(body.squad) || body.squad.length !== 5 || body.squad.some((name) => typeof name !== 'string')) {
    fail('계산할 니케 5명을 편성해 주세요.');
  }
  const duration = body.duration ?? 180;
  if (!Number.isInteger(duration) || duration < 10 || duration > 180) fail('전투 시간은 10~180초의 정수로 입력해 주세요.');
  const bossCode = body.bossCode ?? '';
  if (bossCode !== '' && !bossCodes.has(bossCode)) fail('올바른 보스 속성을 선택해 주세요.');
  const names = Object.keys(JSON.parse(readFileSync(join(calculatorDir, 'data/parsed_nikke.json'), 'utf8')));
  const squad = body.squad.map((name) => {
    const matches = names.filter((candidate) => normalizeNikkeName(candidate) === normalizeNikkeName(name));
    if (matches.length !== 1) fail(`계산기에서 지원하지 않는 니케 이름입니다: ${name}`);
    return matches[0];
  });
  if (new Set(squad).size !== 5) fail('같은 니케를 중복 편성할 수 없습니다.');
  let profile;
  if (body.profile !== undefined) {
    try {
      profile = squadGrowthProfile(readGrowthProfile(body.profile), squad);
    } catch (error) {
      fail(error.message);
    }
  }
  const parsedSkills = JSON.parse(readFileSync(join(calculatorDir, 'data/parsed_skills.json'), 'utf8'));
  const unparsed = squad.filter((name) => !Object.hasOwn(parsedSkills, name));
  if (unparsed.length && body.allowUnparsed !== true) {
    throw Object.assign(new Error(`계산용 스킬 효과가 아직 등록되지 않았습니다 · ${unparsed.join(', ')}`), {
      status: 400, code: 'UNPARSED_SKILLS',
    });
  }
  if (running) fail('다른 스쿼드를 계산 중입니다. 잠시 후 다시 시도해 주세요.', 429);
  running = true;
  try {
    return await new Promise((resolve, reject) => {
      const child = execFile(python, ['-X', 'utf8', timelineScript], {
        cwd: calculatorDir, encoding: 'utf8', timeout: 120000, maxBuffer: 4 * 1024 * 1024,
        windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      }, (error, stdout) => {
        let result;
        try { result = JSON.parse(stdout.trim()); } catch { /* Report a readable process error below. */ }
        if (result?.error) return reject(Object.assign(new Error(result.error.message), { status: result.error.type === 'invalid_input' ? 400 : 500 }));
        if (error || !result || !Array.isArray(result.members) || !Number.isFinite(result.total_damage)) {
          return reject(Object.assign(new Error(error?.code === 'ENOENT' ? 'Python을 찾지 못했습니다. PYTHON_EXECUTABLE 설정을 확인해 주세요.' : error?.killed ? '계산 시간이 초과되었습니다. 전투 시간을 줄여 주세요.' : '계산기를 실행하지 못했습니다.'), { status: 503 }));
        }
        resolve(unparsed.length ? { ...result, unparsedSkills: unparsed } : result);
      });
      child.stdin.on('error', () => {});
      const request = { squad, sim: { duration, expected: true } };
      if (profile) request.profile = profile;
      if (unparsed.length) request.sim.allow_unparsed = true;
      if (bossCode) request.enemy = { code: bossCode };
      child.stdin.end(`${JSON.stringify(request)}\n`);
    });
  } finally { running = false; }
}
