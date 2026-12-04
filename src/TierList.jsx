import { useEffect, useState } from 'react';
import { createTierImage } from './tierImage';
import NikkeImageInfo from './NikkeImageInfo';
import { nikkePortrait } from './nikkePortrait';

const storageKey = 'game-character-review.tier-list';
const colors = ['#ff8d96', '#ffc184', '#ffe185', '#a8deb0', '#9ac9ff', '#c7b4f8', '#f1a8d3', '#9ddedc', '#d4d9a4', '#bcc4d3'];
const initialLabels = ['S', 'A', 'B', 'C', 'D'];

function loadRows() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length >= 1 && saved.length <= 10 && saved.every((row) => (
      Number.isInteger(row?.id) && typeof row.label === 'string' && Array.isArray(row.ids)
    ))) return saved.map((row) => ({ ...row, color: colors[row.id % colors.length] }));
  } catch {
    // Start with the default tiers when local storage is unavailable.
  }
  return initialLabels.map((label, id) => ({ id, label, color: colors[id], ids: [] }));
}

export default function TierList({ nikkes, filteredNikkes, rosterFilters, loading, apiError }) {
  const [rows, setRows] = useState(loadRows);
  const [selectedId, setSelectedId] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [message, setMessage] = useState('');
  const [exporting, setExporting] = useState(false);
  const byId = new Map(nikkes.map((nikke) => [nikke.id, nikke]));
  const placedIds = new Set(rows.flatMap((row) => row.ids));
  const available = filteredNikkes.filter(({ id }) => !placedIds.has(id));
  const selected = byId.get(selectedId);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
    } catch {
      // The current board remains usable without local storage.
    }
  }, [rows]);

  function place(id, rowId, beforeId) {
    if (!byId.has(id) || id === beforeId) return;
    setRows((current) => current.map((row) => {
      const ids = row.ids.filter((item) => item !== id);
      if (row.id === rowId) {
        const index = ids.indexOf(beforeId);
        ids.splice(index === -1 ? ids.length : index, 0, id);
      }
      return { ...row, ids };
    }));
    setSelectedId(null);
  }

  function drop(event, rowId, beforeId) {
    if (draggingId === null) return;
    event.preventDefault();
    event.stopPropagation();
    place(draggingId, rowId, beforeId);
    setDraggingId(null);
  }

  function allowDrop(event) {
    if (draggingId !== null) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  }

  function addRow() {
    setRows((current) => {
      if (current.length >= 10) return current;
      const id = colors.findIndex((_, index) => current.every((row) => row.id !== index));
      return [...current, { id, label: `티어 ${current.length + 1}`, color: colors[id], ids: [] }];
    });
  }

  function renderCard(nikke, rowId) {
    return (
      <li key={nikke.id} onDrop={rowId === undefined ? undefined : (event) => drop(event, rowId, nikke.id)}>
        <button type="button" className="tierCard" aria-label={nikke.name} aria-pressed={selectedId === nikke.id} draggable
          onClick={() => setSelectedId((current) => current === nikke.id ? null : nikke.id)}
          onDragStart={(event) => {
            event.dataTransfer.setData('text/plain', String(nikke.id));
            event.dataTransfer.effectAllowed = 'move';
            setDraggingId(nikke.id);
          }}
          onDragEnd={() => setDraggingId(null)}>
          <img src={nikkePortrait(nikke)} alt="" draggable={false} loading="lazy" />
          <NikkeImageInfo nikke={nikke} />
        </button>
      </li>
    );
  }

  async function exportImage(copy) {
    setExporting(true);
    setMessage('');
    try {
      if (copy) {
        if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
          throw new Error('이 브라우저에서는 이미지 복사를 지원하지 않습니다. PNG 다운로드를 사용해 주세요.');
        }
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': createTierImage(rows, byId) })]);
        setMessage('티어표 이미지를 클립보드에 복사했습니다.');
      } else {
        const url = URL.createObjectURL(await createTierImage(rows, byId));
        const link = document.createElement('a');
        link.href = url;
        link.download = 'nikke-tier-list.png';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setMessage('티어표 PNG를 다운로드했습니다.');
      }
    } catch (error) {
      setMessage(copy && error.name === 'NotAllowedError' ? '클립보드 접근이 허용되지 않았습니다. PNG 다운로드를 사용해 주세요.' : error.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <header className="hero tierHero">
        <div><h1>니케 티어리스트</h1><p>니케를 티어 행으로 드래그하거나, 카드를 선택한 뒤 원하는 행에 배치하세요.</p></div>
        <div className="tierActions">
          <button type="button" className="button ghost" disabled={loading || exporting} onClick={() => exportImage(true)}>이미지 복사</button>
          <button type="button" className="button small" disabled={loading || exporting} onClick={() => exportImage(false)}>PNG 다운로드</button>
        </div>
      </header>
      {message && <p className="apiStatus tierStatus" role="status">{message}</p>}
      {(loading || apiError) && <p className={`apiStatus tierStatus${apiError ? ' error' : ''}`}>{loading ? '니케를 불러오는 중입니다.' : `API 오류: ${apiError}`}</p>}
      <div className="tierWorkspace">
        <section className="panel tierBoard">
          <div className="tierHeading">
            <h2>티어표</h2>
            <button type="button" className="button ghost" onClick={addRow} disabled={rows.length >= 10}>행 추가 ({rows.length}/10)</button>
          </div>
          {selected && <div className="tierSelection"><span>{selected.name} 선택됨</span>{placedIds.has(selectedId) && (
            <button type="button" className="button ghost" onClick={() => place(selectedId, null)}>목록으로 돌려보내기</button>
          )}</div>}
          {rows.map((row, index) => (
            <div key={row.id} className="tierRow" onDragOver={allowDrop} onDrop={(event) => drop(event, row.id)}>
              <div className="tierLabel" style={{ '--tier-color': row.color }}>
                <input aria-label={`${index + 1}번째 티어 이름`} maxLength={16} value={row.label} onChange={(event) => {
                  const label = event.target.value;
                  setRows((current) => current.map((item) => item.id === row.id ? { ...item, label } : item));
                }} />
                <button type="button" aria-label={`${index + 1}번째 티어 행 삭제`} title="행 삭제" disabled={rows.length === 1}
                  onClick={() => setRows((current) => current.length === 1 ? current : current.filter((item) => item.id !== row.id))}>×</button>
              </div>
              <div className="tierRowContent">
                <ul className="tierCards">{row.ids.map((id) => byId.get(id)).filter(Boolean).map((nikke) => renderCard(nikke, row.id))}</ul>
                {selected && <button type="button" className="button ghost tierPlace" aria-label={`${row.label || index + 1} 티어에 ${selected.name} 배치`} onClick={() => place(selectedId, row.id)}>배치</button>}
              </div>
            </div>
          ))}
        </section>
        <section className="panel tierRoster" onDragOver={allowDrop} onDrop={(event) => drop(event, null)}>
          <h2>니케 목록</h2>
          {rosterFilters}
          <p className="resultInfo">미배치 {available.length}명</p>
          <ul className="tierCards">{available.map((nikke) => renderCard(nikke))}</ul>
        </section>
      </div>
    </>
  );
}
