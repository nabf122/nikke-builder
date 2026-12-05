import { useState } from 'react';
import { squadGrowthProfile } from '../growthProfile.js';

const number = (value) => Math.round(value).toLocaleString('ko-KR');
const compactNumber = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumSignificantDigits: 3 });
const skillLabel = (value) => typeof value === 'number' || typeof value === 'string' ? value : '–';

function CumulativeDamageChart({ rows, members, maximum }) {
  const duration = rows.at(-1).end;
  const x = (time) => 64 + time / duration * 464;
  const y = (damage) => 172 - damage / maximum * 156;

  return (
    <svg className="damageLineChart" viewBox="0 0 556 202" aria-hidden="true">
      {[0, maximum / 2, maximum].map((damage) => (
        <g key={damage}>
          <line x1={64} x2={528} y1={y(damage)} y2={y(damage)} />
          <text x={58} y={y(damage)} textAnchor="end" dominantBaseline="middle">{compactNumber.format(damage)}</text>
        </g>
      ))}
      {rows.filter(({ end }) => end === duration || x(duration) - x(end) >= 34).map(({ end }) => (
        <text key={end} x={x(end)} y={192} textAnchor="middle">{end}초</text>
      ))}
      {members.map(({ name }, index) => (
        <g key={name} data-series={index}>
          <polyline points={rows.map(({ end, damage }) => `${x(end)},${y(damage[index])}`).join(' ')} />
          {rows.map(({ end, damage }) => (
            <circle key={end} cx={x(end)} cy={y(damage[index])} r={3.5}>
              <title>{`${name} · ${end}초 · 누적 ${number(damage[index])}`}</title>
            </circle>
          ))}
        </g>
      ))}
    </svg>
  );
}

function DamageTimeline({ intervals, members, cumulative = false }) {
  let runningDamage = members.map(() => 0);
  const rows = cumulative ? [
    { start: 0, end: 0, damage: runningDamage },
    ...intervals.map((interval) => {
      runningDamage = interval.damage.map((value, index) => runningDamage[index] + value);
      return { ...interval, damage: runningDamage };
    }),
  ] : intervals;
  const maximum = Math.max(1, ...rows.flatMap((row) => row.damage));

  return (
    <div className="damageTimeline">
      <p>{cumulative ? '20초마다 집계한 전투 시작 이후 누적 대미지' : '20초 구간별 대미지 합계'}</p>
      <ul className="damageLegend">
        {members.map((member, index) => <li key={member.name} data-series={index}>{member.name}</li>)}
      </ul>
      <div className="damageChartScroll">
        {cumulative ? <CumulativeDamageChart rows={rows} members={members} maximum={maximum} /> : <div className="damageChart" aria-hidden="true">
          <div className="damageAxis"><span>{compactNumber.format(maximum)}</span><span>{compactNumber.format(maximum / 2)}</span><span>0</span></div>
          {intervals.map(({ start, end, damage }) => (
            <div className="damageGroup" key={start}>
              <div className="damageBars">
                {damage.map((value, index) => (
                  <div key={members[index].name} data-series={index} style={{ height: `${value / maximum * 100}%` }}
                    title={`${members[index].name} · ${start}~${end}초 · ${number(value)}`} />
                ))}
              </div>
              <span>{start}~{end}초</span>
            </div>
          ))}
        </div>}
      </div>
      <details className="damageValues">
        <summary>{cumulative ? '시점별 누적 수치 보기' : '구간별 수치 보기'}</summary>
        <div className="damageChartScroll">
          <table className="simulationTable">
            <thead><tr><th scope="col">{cumulative ? '시점' : '구간'}</th>{members.map(({ name }) => <th scope="col" key={name}>{name}</th>)}</tr></thead>
            <tbody>{rows.map(({ start, end, damage }) => (
              <tr key={end}><th scope="row">{cumulative ? `${end}초` : `${start}~${end}초`}</th>{damage.map((value, index) => <td key={members[index].name}>{number(value)}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export default function SimulationPanel({ names, profile }) {
  const [duration, setDuration] = useState(180);
  const [bossCode, setBossCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [view, setView] = useState('summary');
  const [error, setError] = useState('');
  const [unparsedSquad, setUnparsedSquad] = useState(null);
  const squadKey = JSON.stringify(names);
  const selectedProfile = profile && squadGrowthProfile(profile.data, names);
  const calculate = async (allowUnparsed = false) => {
    setBusy(true);
    setError('');
    setResult(null);
    setUnparsedSquad(null);
    try {
      const response = await fetch('/api/simulation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ squad: names, duration: Number(duration), bossCode, allowUnparsed,
          ...(selectedProfile && { profile: selectedProfile }) }),
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.code === 'UNPARSED_SKILLS') setUnparsedSquad(squadKey);
        throw new Error(data.error || '계산에 실패했습니다.');
      }
      setResult(data);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <details className="squadAnalysisDetails simulationPanel">
      <summary>대미지 시뮬레이션</summary>
      <div className="squadAnalysisBody">
        <div className="simulationControls">
          <label>
            보스 속성{' '}
            <select value={bossCode} disabled={busy} onChange={(event) => {
              setBossCode(event.target.value);
              setResult(null);
              setError('');
            }}>
              <option value="">속성 없음</option>
              {['작열', '수냉', '전격', '철갑', '풍압'].map((code) => <option key={code}>{code}</option>)}
            </select>
          </label>
        </div>
        {selectedProfile && <>
          <p><strong>{profile.name}</strong> · 편성 {names.length}명 중 {Object.keys(selectedProfile.chars).length}명에 프로필 적용</p>
          <ul aria-label="편성별 육성 미리보기">
            {names.map((name) => {
              const entry = Object.hasOwn(selectedProfile.chars, name) ? selectedProfile.chars[name] : null;
              const skills = entry?.skill_levels;
              const skillText = typeof skills === 'object' && skills !== null
                ? [1, 2, 3].map((slot) => skillLabel(Array.isArray(skills) ? skills[slot - 1] : skills[slot])).join('/')
                : skillLabel(skills);
              const details = [
                skills != null && `스킬 ${skillText}`,
                Number.isInteger(entry?.breakthrough) && `돌파 ${entry.breakthrough}`,
                Number.isInteger(entry?.core_enhancement) && `코어 강화 ${entry.core_enhancement}`,
                entry?.equipment && typeof entry.equipment === 'object' && `장비 ${Object.keys(entry.equipment).length}부위`,
              ].filter(Boolean);
              return <li key={name}>{name} · {entry ? (details.join(' · ') || '프로필 적용') :
                (selectedProfile.base === 'ungrown' ? '프로필에 없음, 미육성 적용' : '프로필에 없음, 기본 육성 적용')}</li>;
            })}
          </ul>
        </>}
        <p>{profile ? '육성 프로필과 계산기의 기본 레벨 정책' : '기본 육성 스펙'} · 선택한 보스 속성 · 크리티컬 기대값으로 계산합니다. 편성 순서와 캐릭터별 기본 운용이 반영됩니다.</p>
        <div className="simulationControls">
          <label>전투 시간(초) <input type="number" min="10" max="180" step="1" value={duration} disabled={busy} onChange={(event) => { setDuration(event.target.value); setResult(null); }} /></label>
          <button type="button" className="button small" disabled={busy || names.length !== 5 || !Number.isInteger(Number(duration)) || Number(duration) < 10 || Number(duration) > 180} onClick={() => calculate()}>{busy ? '계산 중…' : '대미지 계산'}</button>
          {unparsedSquad === squadKey && (
            <button type="button" className="button small ghost" disabled={busy || !Number.isInteger(Number(duration)) || Number(duration) < 10 || Number(duration) > 180} onClick={() => calculate(true)}>
              미등록 스킬 제외하고 추정
            </button>
          )}
        </div>
        {names.length !== 5 && <p>니케 5명을 편성하면 계산할 수 있습니다.</p>}
        <div aria-live="polite">
          {busy && <p>전투를 계산하고 있습니다. 잠시 기다려 주세요.</p>}
          {error && <p role="alert">{error}</p>}
          {result && <>
            {result.unparsedSkills?.length > 0 && (
              <p className="apiStatus">추정 결과 · {result.unparsedSkills.join(', ')}의 스킬 효과를 제외했습니다.</p>
            )}
            <p><strong>총 대미지 {number(result.total_damage)}</strong> · DPS {number(result.total_damage / result.duration)} · {result.duration}초 · 보스 속성 {result.boss.code ?? '없음'}</p>
            <div className="simulationViews" role="group" aria-label="시뮬레이션 결과 보기">
              <button type="button" className={`filterChip ${view === 'summary' ? 'active' : ''}`} aria-pressed={view === 'summary'} onClick={() => setView('summary')}>요약</button>
              <button type="button" className={`filterChip ${view === 'timeline' ? 'active' : ''}`} aria-pressed={view === 'timeline'} onClick={() => setView('timeline')}>20초 구간 그래프</button>
              <button type="button" className={`filterChip ${view === 'cumulative' ? 'active' : ''}`} aria-pressed={view === 'cumulative'} onClick={() => setView('cumulative')}>누적 대미지</button>
            </div>
            {view !== 'summary' ? (
              result.damage_timeline
                ? <DamageTimeline key={view} intervals={result.damage_timeline} members={result.members} cumulative={view === 'cumulative'} />
                : <p>구간별 대미지 데이터가 없습니다.</p>
            ) : <>
              <table className="simulationTable"><thead><tr><th>니케</th><th>대미지</th><th>기여도</th></tr></thead><tbody>{result.members.map((member) => <tr key={member.name}><td>{member.name}</td><td>{number(member.damage)}</td><td>{(member.share * 100).toFixed(1)}%</td></tr>)}</tbody></table>
              <p>적 방어력 {number(result.boss.def)}</p>
              {result.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
              {result.spec?.text && <pre className="simulationSpec">{result.spec.text}</pre>}
            </>}
          </>}
        </div>
      </div>
    </details>
  );
}
