export const normalizeNikkeName = (name) => name.normalize('NFKC').replace(/\s+/g, '').replace(/：/g, ':');

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const growthFields = new Set([
  'level', 'breakthrough', 'core_enhancement', 'affinity', 'skill_levels', 'equipment',
  'equip_skills', 'overload', 'collection_stage', 'favorite_stage', 'console', 'cube',
]);

export function readGrowthProfile(value) {
  if (!isRecord(value) || !isRecord(value.chars) || !Object.values(value.chars).every(isRecord)) {
    throw new Error('캐릭터 육성 정보가 담긴 nikke-calc 프로필 JSON을 선택해 주세요.');
  }
  if (value.base != null && !['default', 'ungrown'].includes(value.base)) {
    throw new Error('프로필의 기본 육성 설정이 올바르지 않습니다.');
  }
  if (value._account != null && !isRecord(value._account)) {
    throw new Error('프로필의 계정 육성 정보 형식이 올바르지 않습니다.');
  }
  const chars = new Map();
  for (const [name, entry] of Object.entries(value.chars)) {
    const key = normalizeNikkeName(name);
    if (chars.has(key)) throw new Error(`프로필에 같은 니케가 중복되어 있습니다 · ${name}`);
    chars.set(key, Object.fromEntries(Object.entries(entry).filter(([field]) => growthFields.has(field))));
  }
  const { console, cubes } = value._account ?? {};
  return { chars, base: value.base ?? 'ungrown', account: { console, cubes } };
}

export function squadGrowthProfile(profile, names) {
  const entries = names.flatMap((name) => {
    const entry = profile.chars.get(normalizeNikkeName(name));
    return entry ? [[name, entry]] : [];
  });
  return { base: profile.base, chars: Object.fromEntries(entries), _account: profile.account };
}
