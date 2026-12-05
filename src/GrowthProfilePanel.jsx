import { useState } from 'react';
import { readGrowthProfile } from '../growthProfile.js';

export default function GrowthProfilePanel({ profile, onChange }) {
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);

  async function loadProfile(event) {
    const file = event.currentTarget.files[0];
    event.currentTarget.value = '';
    if (!file) return;
    setReading(true);
    setError('');
    try {
      if (file.size > 1_000_000) throw new Error('1 MB 이하의 육성 프로필을 선택해 주세요.');
      const data = readGrowthProfile(JSON.parse(await file.text()));
      if (!data.chars.size) throw new Error('프로필에 니케 육성 정보가 없습니다.');
      onChange({ name: file.name, data });
    } catch (err) {
      setError(err instanceof SyntaxError ? '올바른 JSON 파일을 선택해 주세요.' : err.message);
    } finally {
      setReading(false);
    }
  }

  return (
    <section className="squadAnalysisBody" aria-labelledby="growth-profile-title">
      <h1 id="growth-profile-title">육성 프로필</h1>
      <p>여기서 선택한 프로필을 모든 스쿼드 대미지 시뮬레이션에 적용합니다.</p>
      <div className="simulationControls">
        <label>육성 프로필 JSON <input type="file" accept=".json,application/json" disabled={reading} onChange={loadProfile} /></label>
        {profile && <button type="button" className="button small ghost" disabled={reading} onClick={() => {
          setError('');
          onChange(null);
        }}>프로필 해제</button>}
      </div>
      <p role="status">{reading ? '프로필을 읽는 중…' : profile ? `${profile.name} 적용 중 · 니케 ${profile.data.chars.size}명` : '기본 육성 스펙 사용 중'}</p>
      {error && <p role="alert">{error}</p>}
      <h2>프로필 파일 만들기</h2>
      <p>BlablaLink 로그인 세션을 설정한 뒤, 프로젝트 루트에서 아래 명령을 실행하세요.</p>
      <pre><code>python nikke-calc/scraper/profile_fetch.py</code></pre>
      <p>생성된 <code>nikke-calc/profiles/me.json</code>을 위에서 선택하세요.</p>
    </section>
  );
}
