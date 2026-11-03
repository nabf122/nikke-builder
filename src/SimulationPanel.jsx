import { useState } from 'react';

const number = (value) => Math.round(value).toLocaleString('ko-KR');

export default function SimulationPanel({ names }) {
  const [duration, setDuration] = useState(180);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const calculate = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/simulation', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ squad: names, duration: Number(duration) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '계산에 실패했습니다.');
      setResult(data);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <details className="squadAnalysisDetails simulationPanel">
      <summary>대미지 시뮬레이션</summary>
      <div className="squadAnalysisBody">
        <p>기본 육성 스펙 · 기본 적 · 크리티컬 기대값으로 계산합니다. 편성 순서와 캐릭터별 기본 운용이 반영됩니다. 아레나 PvP 결과는 지원하지 않습니다.</p>
        <div className="simulationControls">
          <label>전투 시간(초) <input type="number" min="10" max="180" step="1" value={duration} disabled={busy} onChange={(event) => { setDuration(event.target.value); setResult(null); }} /></label>
          <button type="button" className="button small" disabled={busy || names.length !== 5 || !Number.isInteger(Number(duration)) || Number(duration) < 10 || Number(duration) > 180} onClick={calculate}>{busy ? '계산 중…' : '대미지 계산'}</button>
        </div>
        {names.length !== 5 && <p>니케 5명을 편성하면 계산할 수 있습니다.</p>}
        <div aria-live="polite">
          {busy && <p>전투를 계산하고 있습니다. 잠시 기다려 주세요.</p>}
          {error && <p role="alert">{error}</p>}
          {result && <>
            <p><strong>총 대미지 {number(result.total_damage)}</strong> · DPS {number(result.total_damage / result.duration)} · {result.duration}초</p>
            <table className="simulationTable"><thead><tr><th>니케</th><th>대미지</th><th>기여도</th></tr></thead><tbody>{result.members.map((member) => <tr key={member.name}><td>{member.name}</td><td>{number(member.damage)}</td><td>{(member.share * 100).toFixed(1)}%</td></tr>)}</tbody></table>
            <p>적 방어력 {number(result.boss.def)} · 코드 {result.boss.code}</p>
            {result.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
            {result.spec?.text && <pre className="simulationSpec">{result.spec.text}</pre>}
          </>}
        </div>
      </div>
    </details>
  );
}
