import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, Monitor, Plus, Save, Smartphone, Trash2, Upload, X, RotateCcw, Crosshair } from 'lucide-react';
import raw from '../data/tour.json';
import type { Category, Content, ExperienceType, Floor, Media, Space, Tour, TourStep, TransitionType, VerificationStatus } from '../content';
import { CATEGORY_LABEL, DRAFT_KEY, EXPERIENCE_LABEL, TRANSITION_LABEL, loadContent, mediaOf, stepsOf } from '../content';
import { useFitBox } from '../hooks';
import './editor.css';

/* 개발 전용 핫스팟·콘텐츠 에디터.
 * - 변경 사항은 localStorage 초안에 즉시 저장되고, 같은 브라우저의 투어 화면에 반영된다.
 * - "파일에 저장"은 개발 서버를 통해 src/data/tour.json을 덮어쓴다.
 * - JSON 내보내기/가져오기로 파일을 주고받을 수 있다.
 */

const round = (n: number) => Math.round(n * 10) / 10;
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));
const CATEGORIES = Object.keys(CATEGORY_LABEL) as Category[];

export default function Editor() {
  const [content, setContent] = useState<Content>(() => clone(loadContent().content));
  const [floorId, setFloorId] = useState(content.defaultFloorId);
  const [selectedId, setSelectedId] = useState<string>();
  const [tab, setTab] = useState<'spaces' | 'floor' | 'tours'>('spaces');
  const [preview, setPreview] = useState<'pc' | 'mobile'>();
  const [status, setStatus] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(DRAFT_KEY, JSON.stringify(content)), 250);
    return () => clearTimeout(t);
  }, [content]);

  const flash = (msg: string) => {
    setStatus(msg);
    setTimeout(() => setStatus(''), 2600);
  };

  const floor = content.floors.find((f) => f.id === floorId) ?? content.floors[0];
  const spaceById = useMemo(() => new Map(content.spaces.map((s) => [s.id, s])), [content]);
  const selected = selectedId ? spaceById.get(selectedId) : undefined;

  const update = (fn: (draft: Content) => void) =>
    setContent((prev) => {
      const next = clone(prev);
      fn(next);
      return next;
    });

  const updateSpace = (id: string, fn: (s: Space) => void) =>
    update((d) => {
      const s = d.spaces.find((x) => x.id === id);
      if (s) fn(s);
    });

  const addSpace = (x: number, y: number) => {
    let n = 1;
    while (spaceById.has(`${floor.id}-space-${n}`)) n++;
    const id = `${floor.id}-space-${n}`;
    update((d) => {
      d.spaces.push({ id, floorId: floor.id, name: '새 공간', category: 'etc', description: '', hotspotX: round(x), hotspotY: round(y), coverImage: '', photos: [], videos: [], features: [], connections: [] });
      d.floors.find((f) => f.id === floor.id)!.spaceIds.push(id);
    });
    setSelectedId(id);
  };

  const removeSpace = (id: string) => {
    if (!confirm('이 공간과 연결 정보를 삭제할까요?')) return;
    update((d) => {
      d.spaces = d.spaces.filter((s) => s.id !== id);
      d.floors.forEach((f) => (f.spaceIds = f.spaceIds.filter((x) => x !== id)));
      d.spaces.forEach((s) => (s.connections = s.connections.filter((c) => c.targetSpaceId !== id)));
      d.tours.forEach((t) => {
        t.spaceIds = t.spaceIds.filter((x) => x !== id);
        if (t.steps) t.steps = t.steps.filter((x) => x.spaceId !== id);
      });
    });
    setSelectedId(undefined);
  };

  const renameSpace = (oldId: string, newId: string) => {
    newId = newId.trim();
    if (!newId || newId === oldId) return;
    if (spaceById.has(newId)) return flash('이미 있는 id입니다.');
    update((d) => {
      d.spaces.forEach((s) => {
        if (s.id === oldId) s.id = newId;
        s.connections.forEach((c) => c.targetSpaceId === oldId && (c.targetSpaceId = newId));
      });
      d.floors.forEach((f) => (f.spaceIds = f.spaceIds.map((x) => (x === oldId ? newId : x))));
      d.tours.forEach((t) => {
        t.spaceIds = t.spaceIds.map((x) => (x === oldId ? newId : x));
        t.steps?.forEach((x) => x.spaceId === oldId && (x.spaceId = newId));
        if (t.stepNotes?.[oldId]) {
          t.stepNotes[newId] = t.stepNotes[oldId];
          delete t.stepNotes[oldId];
        }
      });
    });
    setSelectedId(newId);
  };

  const moveInFloor = (id: string, delta: number) =>
    update((d) => {
      const f = d.floors.find((x) => x.id === floor.id)!;
      const i = f.spaceIds.indexOf(id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= f.spaceIds.length) return;
      [f.spaceIds[i], f.spaceIds[j]] = [f.spaceIds[j], f.spaceIds[i]];
    });

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tour.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Content;
      if (!Array.isArray(parsed.floors) || !Array.isArray(parsed.spaces)) throw new Error('floors/spaces가 없습니다.');
      setContent(parsed);
      setFloorId(parsed.defaultFloorId ?? parsed.floors[0]?.id);
      setSelectedId(undefined);
      flash('가져왔습니다.');
    } catch (e) {
      flash(`가져오기 실패: ${String(e)}`);
    }
  };

  const saveToFile = async () => {
    try {
      const res = await fetch('/__usana/save', { method: 'POST', body: JSON.stringify(content) });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      localStorage.removeItem(DRAFT_KEY);
      flash('src/data/tour.json에 저장했습니다.');
    } catch (e) {
      flash(`저장 실패: ${String(e)}`);
    }
  };

  const discardDraft = () => {
    if (!confirm('초안을 버리고 저장된 tour.json으로 되돌릴까요?')) return;
    localStorage.removeItem(DRAFT_KEY);
    setContent(clone(raw as Content));
    setSelectedId(undefined);
  };

  return (
    <div className="ed">
      <header className="ed-bar">
        <strong>USANA 에디터</strong>
        <nav className="ed-floors">
          {content.floors.map((f) => (
            <button key={f.id} className={f.id === floor.id ? 'on' : ''} onClick={() => { setFloorId(f.id); setSelectedId(undefined); }}>
              {f.label}
            </button>
          ))}
        </nav>
        <div className="ed-actions">
          <button onClick={() => setPreview('pc')}><Monitor size={14} /> PC</button>
          <button onClick={() => setPreview('mobile')}><Smartphone size={14} /> 모바일</button>
          <button onClick={() => fileInput.current?.click()}><Upload size={14} /> 가져오기</button>
          <button onClick={exportJson}><Download size={14} /> 내보내기</button>
          <button className="primary" onClick={saveToFile}><Save size={14} /> 파일에 저장</button>
          <button onClick={discardDraft} title="초안 버리기"><RotateCcw size={14} /></button>
          <a href="#/" title="투어 보기"><Eye size={14} /></a>
          <input ref={fileInput} type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        </div>
      </header>
      {status && <div className="ed-status">{status}</div>}

      <div className="ed-main">
        <section className="ed-canvas-wrap">
          <p className="ed-hint">빈 곳을 클릭하면 공간이 생기고, 번호를 끌면 위치가 바뀝니다. 좌표는 이미지 기준 %로 저장됩니다.</p>
          <PointCanvas
            src={floor.image}
            ratio={floor.imageWidth / floor.imageHeight}
            points={floor.spaceIds.map((id, i) => {
              const s = spaceById.get(id);
              return s ? { id, x: s.hotspotX, y: s.hotspotY, label: String(i + 1).padStart(2, '0'), title: s.name } : null;
            }).filter(Boolean) as Point[]}
            selectedId={selected?.id}
            onSelect={setSelectedId}
            onMove={(id, x, y) => updateSpace(id, (s) => { s.hotspotX = round(x); s.hotspotY = round(y); })}
            onAdd={addSpace}
          />
          <ol className="ed-list">
            {floor.spaceIds.map((id, i) => {
              const s = spaceById.get(id);
              if (!s) return null;
              return (
                <li key={id} className={id === selected?.id ? 'on' : ''}>
                  <button className="ed-list-name" onClick={() => setSelectedId(id)}>
                    <b>{String(i + 1).padStart(2, '0')}</b> {s.name} <small>{s.id}</small>
                  </button>
                  <button title="위로" onClick={() => moveInFloor(id, -1)}><ArrowUp size={13} /></button>
                  <button title="아래로" onClick={() => moveInFloor(id, 1)}><ArrowDown size={13} /></button>
                </li>
              );
            })}
          </ol>
        </section>

        <aside className="ed-side">
          <div className="ed-tabs">
            <button className={tab === 'spaces' ? 'on' : ''} onClick={() => setTab('spaces')}>공간</button>
            <button className={tab === 'floor' ? 'on' : ''} onClick={() => setTab('floor')}>층</button>
            <button className={tab === 'tours' ? 'on' : ''} onClick={() => setTab('tours')}>투어</button>
          </div>
          {tab === 'spaces' &&
            (selected ? (
              <SpaceForm
                key={selected.id}
                space={selected}
                content={content}
                onChange={(fn) => updateSpace(selected.id, fn)}
                onRename={(id) => renameSpace(selected.id, id)}
                onDelete={() => removeSpace(selected.id)}
              />
            ) : (
              <p className="ed-empty">이미지에서 공간을 선택하거나 새로 만드세요.</p>
            ))}
          {tab === 'floor' && (
            <FloorForm
              floor={floor}
              isDefault={content.defaultFloorId === floor.id}
              onDefault={() => update((d) => (d.defaultFloorId = floor.id))}
              onChange={(fn) => update((d) => fn(d.floors.find((f) => f.id === floor.id)!))}
            />
          )}
          {tab === 'tours' && <TourForm content={content} update={update} />}
        </aside>
      </div>

      {preview && <Preview mode={preview} floorId={floor.id} spaceId={selected?.id} onClose={() => setPreview(undefined)} />}
    </div>
  );
}

/* ───────── 좌표 캔버스 (건축 이미지·공간 사진 공용) ───────── */
interface Point { id: string; x: number; y: number; label: string; title?: string }

function PointCanvas({ src, ratio, points, selectedId, onSelect, onMove, onAdd }: {
  src: string; ratio: number; points: Point[]; selectedId?: string;
  onSelect: (id: string) => void; onMove: (id: string, x: number, y: number) => void; onAdd?: (x: number, y: number) => void;
}) {
  const outer = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState(ratio);
  const box = useFitBox(outer, natural);
  const drag = useRef<{ id: string; moved: boolean } | null>(null);
  const justDragged = useRef(false);
  const inner = useRef<HTMLDivElement>(null);

  const pct = (e: { clientX: number; clientY: number }) => {
    const r = inner.current!.getBoundingClientRect();
    return { x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)) };
  };

  return (
    <div className="ed-canvas" ref={outer}>
      <div
        ref={inner}
        className="ed-canvas-box"
        style={{ width: box.w, height: box.h }}
        onPointerMove={(e: RPointerEvent) => {
          if (!drag.current) return;
          drag.current.moved = true;
          const p = pct(e);
          onMove(drag.current.id, p.x, p.y);
        }}
        onPointerUp={() => {
          if (drag.current) justDragged.current = true;
          drag.current = null;
        }}
        onClick={(e) => {
          if (justDragged.current) {
            justDragged.current = false;
            return;
          }
          if ((e.target as HTMLElement).closest('.ed-pt')) return;
          if (!onAdd) return;
          const p = pct(e);
          onAdd(p.x, p.y);
        }}
      >
        <img src={src} alt="" draggable={false} onLoad={(e) => setNatural(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || ratio)} />
        {points.map((p) => (
          <button
            key={p.id}
            className={`ed-pt ${p.id === selectedId ? 'on' : ''}`}
            style={{ left: `${p.x}%`, top: `${p.y}%` }}
            title={p.title}
            onPointerDown={(e) => {
              e.currentTarget.parentElement!.setPointerCapture(e.pointerId);
              drag.current = { id: p.id, moved: false };
              onSelect(p.id);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────── 공간 폼 ───────── */
type PointList = 'connections' | 'discoverPoints' | 'experiencePoints' | 'viewpoints';
const TRANSITIONS: TransitionType[] = ['door', 'walk', 'stairs-up', 'stairs-down', 'map'];
const EXPERIENCES: ExperienceType[] = ['lucky-draw', 'loyly', 'fruit-bath', 'outdoor-rest', 'window-view'];
const STATUSES: VerificationStatus[] = ['official', 'provisional', 'unverified'];
const lines = (v?: string[]) => (v ?? []).join('\n');
const toLines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

function SpaceForm({ space, content, onChange, onRename, onDelete }: {
  space: Space; content: Content; onChange: (fn: (s: Space) => void) => void; onRename: (id: string) => void; onDelete: () => void;
}) {
  const [placing, setPlacing] = useState<{ list: PointList; index: number }>();
  const allMedia = mediaOf(space);
  const mediaSelect = (value: string | undefined, set: (v: string | undefined) => void, emptyLabel = '사용 안 함') => (
    <select value={value ?? ''} onChange={(e) => set(e.target.value || undefined)}>
      <option value="">{emptyLabel}</option>
      {allMedia.map((m) => <option key={m.id} value={m.id}>{m.id} · {m.alt}</option>)}
    </select>
  );

  // 좌표 찍기 대상
  const placingInfo = (() => {
    if (!placing) return undefined;
    const item = (space[placing.list] as unknown as Record<string, unknown>[] | undefined)?.[placing.index];
    if (!item) return undefined;
    const mediaId = (placing.list === 'viewpoints' ? item.mediaId : item.sourceMediaId) as string | undefined;
    const media = allMedia.find((m) => m.id === mediaId);
    const xKey = placing.list === 'viewpoints' ? 'focusX' : 'hotspotX';
    const yKey = placing.list === 'viewpoints' ? 'focusY' : 'hotspotY';
    return { item, media, xKey, yKey };
  })();
  const setXY = (x: number, y: number) =>
    onChange((s) => {
      const arr = s[placing!.list] as unknown as Record<string, unknown>[];
      arr[placing!.index][placingInfo!.xKey] = round(x);
      arr[placing!.index][placingInfo!.yKey] = round(y);
    });
  const others = (() => {
    if (!placingInfo?.media) return [] as Point[];
    const mid = placingInfo.media.id;
    const pts: Point[] = [];
    (space.discoverPoints ?? []).forEach((p) => p.sourceMediaId === mid && pts.push({ id: `d-${p.id}`, x: p.hotspotX, y: p.hotspotY, label: '+', title: p.label }));
    (space.experiencePoints ?? []).forEach((p) => p.sourceMediaId === mid && pts.push({ id: `e-${p.id}`, x: p.hotspotX, y: p.hotspotY, label: '★', title: p.label }));
    space.connections.forEach((c, i) => c.sourceMediaId === mid && typeof c.hotspotX === 'number' && pts.push({ id: `c-${i}`, x: c.hotspotX, y: c.hotspotY ?? 50, label: '→', title: c.label }));
    return pts;
  })();
  const currentKey = placing ? `${placing.list === 'discoverPoints' ? 'd' : placing.list === 'experiencePoints' ? 'e' : placing.list === 'connections' ? 'c' : 'v'}-${placing.list === 'connections' ? placing.index : (placingInfo?.item.id as string)}` : '';
  const pin = (list: PointList, index: number) => (
    <button className={`ed-icon ${placing?.list === list && placing.index === index ? 'on' : ''}`} title="이미지 위에 위치 찍기" onClick={() => setPlacing(placing?.list === list && placing.index === index ? undefined : { list, index })}>
      <Crosshair size={14} />
    </button>
  );

  return (
    <div className="ed-form">
      <h3>기본</h3>
      <Field label="id (변경 시 참조도 함께 바뀜)">
        <input defaultValue={space.id} onBlur={(e) => onRename(e.target.value)} />
      </Field>
      <div className="ed-row">
        <Field label="공식 공간명"><input value={space.name} onChange={(e) => onChange((s) => (s.name = e.target.value))} /></Field>
        <Field label="부가 명칭"><input value={space.subtitle ?? ''} onChange={(e) => onChange((s) => (s.subtitle = e.target.value || undefined))} /></Field>
      </div>
      <div className="ed-row">
        <Field label="분류">
          <select value={space.category} onChange={(e) => onChange((s) => (s.category = e.target.value as Category))}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]} ({c})</option>)}
          </select>
        </Field>
        <Field label="확인 상태">
          <select value={space.verificationStatus ?? ''} onChange={(e) => onChange((s) => (s.verificationStatus = (e.target.value || undefined) as VerificationStatus | undefined))}>
            <option value="">-</option>
            {STATUSES.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>
      </div>
      <div className="ed-row">
        <Field label="모형 x %"><input type="number" step="0.1" value={space.hotspotX} onChange={(e) => onChange((s) => (s.hotspotX = Number(e.target.value)))} /></Field>
        <Field label="모형 y %"><input type="number" step="0.1" value={space.hotspotY} onChange={(e) => onChange((s) => (s.hotspotY = Number(e.target.value)))} /></Field>
      </div>

      <h3>소개</h3>
      <Field label="진입 문구 (1~2문장)"><textarea rows={2} value={space.entranceCopy ?? ''} onChange={(e) => onChange((s) => (s.entranceCopy = e.target.value || undefined))} /></Field>
      <Field label="짧은 설명"><input value={space.description} onChange={(e) => onChange((s) => (s.description = e.target.value))} /></Field>
      <Field label="공간 이야기 (한 줄에 한 문단)"><textarea rows={4} value={lines(space.story)} onChange={(e) => onChange((s) => (s.story = toLines(e.target.value)))} /></Field>
      <div className="ed-row">
        <Field label="안내 캐릭터">
          <select value={space.host?.characterId ?? ''} onChange={(e) => onChange((s) => (s.host = e.target.value ? { characterId: e.target.value, line: s.host?.line } : undefined))}>
            <option value="">없음</option>
            {content.characters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </Field>
        <Field label="말풍선"><input value={space.host?.line ?? ''} disabled={!space.host} onChange={(e) => onChange((s) => s.host && (s.host.line = e.target.value || undefined))} /></Field>
      </div>
      <Field label="대표 이미지 경로">
        <input placeholder="/media/1f-sauna/overview-720.webp" value={space.coverImage ?? ''} onChange={(e) => onChange((s) => (s.coverImage = e.target.value))} />
      </Field>

      <MediaList title="이미지" type="image" items={space.photos} spaceId={space.id} onChange={(items) => onChange((s) => (s.photos = items))} />
      <MediaList title="영상" type="video" items={space.videos} spaceId={space.id} onChange={(items) => onChange((s) => (s.videos = items))} />

      <h3>시점 <small>{space.viewpoints?.length ?? 0} · 비우면 이미지마다 하나씩</small></h3>
      {(space.viewpoints ?? []).map((v, i) => (
        <div key={i} className="ed-card">
          <div className="ed-row">
            <Field label="id"><input value={v.id} onChange={(e) => onChange((s) => (s.viewpoints![i].id = e.target.value))} /></Field>
            <Field label="이름"><input value={v.label} onChange={(e) => onChange((s) => (s.viewpoints![i].label = e.target.value))} /></Field>
            <button className="ed-icon" onClick={() => onChange((s) => s.viewpoints!.splice(i, 1))}><Trash2 size={14} /></button>
          </div>
          <Field label="이미지">{mediaSelect(v.mediaId, (m) => onChange((s) => (s.viewpoints![i].mediaId = m ?? '')), '선택…')}</Field>
          <div className="ed-row">
            <Field label="처음 배율"><input type="number" step="0.1" value={v.initialZoom ?? ''} onChange={(e) => onChange((s) => (s.viewpoints![i].initialZoom = e.target.value === '' ? undefined : Number(e.target.value)))} /></Field>
            <Field label="중심 x %"><input type="number" step="0.1" value={v.focusX ?? ''} onChange={(e) => onChange((s) => (s.viewpoints![i].focusX = e.target.value === '' ? undefined : Number(e.target.value)))} /></Field>
            <Field label="중심 y %"><input type="number" step="0.1" value={v.focusY ?? ''} onChange={(e) => onChange((s) => (s.viewpoints![i].focusY = e.target.value === '' ? undefined : Number(e.target.value)))} /></Field>
            {pin('viewpoints', i)}
          </div>
        </div>
      ))}
      <button className="ed-add" onClick={() => onChange((s) => (s.viewpoints = [...(s.viewpoints ?? []), { id: `vp${(s.viewpoints?.length ?? 0) + 1}`, label: '새 시점', mediaId: allMedia[0]?.id ?? '' }]))}>
        <Plus size={14} /> 시점 추가
      </button>

      <h3>발견 포인트 <small>{space.discoverPoints?.length ?? 0}</small></h3>
      {(space.discoverPoints ?? []).map((p, i) => (
        <div key={i} className="ed-card">
          <div className="ed-row">
            <Field label="id"><input value={p.id} onChange={(e) => onChange((s) => (s.discoverPoints![i].id = e.target.value))} /></Field>
            <Field label="이름"><input value={p.label} onChange={(e) => onChange((s) => (s.discoverPoints![i].label = e.target.value))} /></Field>
            <button className="ed-icon" onClick={() => onChange((s) => s.discoverPoints!.splice(i, 1))}><Trash2 size={14} /></button>
          </div>
          <Field label="설명"><textarea rows={2} value={p.description} onChange={(e) => onChange((s) => (s.discoverPoints![i].description = e.target.value))} /></Field>
          <Field label="이미지">{mediaSelect(p.sourceMediaId, (m) => onChange((s) => (s.discoverPoints![i].sourceMediaId = m ?? '')), '선택…')}</Field>
          <div className="ed-row">
            <Field label="x %"><input type="number" step="0.1" value={p.hotspotX} onChange={(e) => onChange((s) => (s.discoverPoints![i].hotspotX = Number(e.target.value)))} /></Field>
            <Field label="y %"><input type="number" step="0.1" value={p.hotspotY} onChange={(e) => onChange((s) => (s.discoverPoints![i].hotspotY = Number(e.target.value)))} /></Field>
            <Field label="확대"><input type="number" step="0.1" value={p.focusZoom ?? ''} onChange={(e) => onChange((s) => (s.discoverPoints![i].focusZoom = e.target.value === '' ? undefined : Number(e.target.value)))} /></Field>
            {pin('discoverPoints', i)}
          </div>
        </div>
      ))}
      <button className="ed-add" onClick={() => onChange((s) => (s.discoverPoints = [...(s.discoverPoints ?? []), { id: `point${(s.discoverPoints?.length ?? 0) + 1}`, label: '새 포인트', description: '', sourceMediaId: allMedia[0]?.id ?? '', hotspotX: 50, hotspotY: 50, focusZoom: 2 }]))}>
        <Plus size={14} /> 발견 포인트 추가
      </button>

      <h3>체험 포인트 <small>{space.experiencePoints?.length ?? 0}</small></h3>
      {(space.experiencePoints ?? []).map((p, i) => (
        <div key={i} className="ed-card">
          <div className="ed-row">
            <Field label="id"><input value={p.id} onChange={(e) => onChange((s) => (s.experiencePoints![i].id = e.target.value))} /></Field>
            <Field label="유형">
              <select value={p.type} onChange={(e) => onChange((s) => (s.experiencePoints![i].type = e.target.value as ExperienceType))}>
                {EXPERIENCES.map((t) => <option key={t} value={t}>{EXPERIENCE_LABEL[t]} ({t})</option>)}
              </select>
            </Field>
            <button className="ed-icon" onClick={() => onChange((s) => s.experiencePoints!.splice(i, 1))}><Trash2 size={14} /></button>
          </div>
          <Field label="버튼 이름"><input value={p.label} onChange={(e) => onChange((s) => (s.experiencePoints![i].label = e.target.value))} /></Field>
          <Field label="안내 문구"><textarea rows={2} value={p.description} onChange={(e) => onChange((s) => (s.experiencePoints![i].description = e.target.value))} /></Field>
          <Field label="이미지">{mediaSelect(p.sourceMediaId, (m) => onChange((s) => (s.experiencePoints![i].sourceMediaId = m ?? '')), '선택…')}</Field>
          <div className="ed-row">
            <Field label="x %"><input type="number" step="0.1" value={p.hotspotX} onChange={(e) => onChange((s) => (s.experiencePoints![i].hotspotX = Number(e.target.value)))} /></Field>
            <Field label="y %"><input type="number" step="0.1" value={p.hotspotY} onChange={(e) => onChange((s) => (s.experiencePoints![i].hotspotY = Number(e.target.value)))} /></Field>
            <Field label="확대"><input type="number" step="0.1" value={p.focusZoom ?? ''} onChange={(e) => onChange((s) => (s.experiencePoints![i].focusZoom = e.target.value === '' ? undefined : Number(e.target.value)))} /></Field>
            {pin('experiencePoints', i)}
          </div>
          <Field label="설정 (JSON)">
            <textarea rows={2} defaultValue={p.configuration ? JSON.stringify(p.configuration) : ''} onBlur={(e) => {
              try { const v = e.target.value.trim() ? JSON.parse(e.target.value) : undefined; onChange((s) => (s.experiencePoints![i].configuration = v)); } catch { alert('JSON 형식이 아닙니다.'); }
            }} />
          </Field>
        </div>
      ))}
      <button className="ed-add" onClick={() => onChange((s) => (s.experiencePoints = [...(s.experiencePoints ?? []), { id: `xp${(s.experiencePoints?.length ?? 0) + 1}`, type: 'window-view', label: '새 체험', description: '', sourceMediaId: allMedia[0]?.id ?? '', hotspotX: 50, hotspotY: 50, focusZoom: 2 }]))}>
        <Plus size={14} /> 체험 포인트 추가
      </button>

      <h3>이어지는 공간</h3>
      {space.connections.map((c, i) => (
        <div key={i} className="ed-card">
          <div className="ed-row">
            <Field label="대상 공간">
              <select value={c.targetSpaceId ?? ''} onChange={(e) => onChange((s) => (s.connections[i].targetSpaceId = e.target.value || undefined))}>
                <option value="">(층 전체로 이동)</option>
                {content.spaces.filter((t) => t.id !== space.id).map((t) => (
                  <option key={t.id} value={t.id}>{content.floors.find((f) => f.id === t.floorId)?.label} {t.name} ({t.id})</option>
                ))}
              </select>
            </Field>
            <button className="ed-icon" title="연결 삭제" onClick={() => onChange((s) => s.connections.splice(i, 1))}><Trash2 size={14} /></button>
          </div>
          {!c.targetSpaceId && (
            <Field label="대상 층">
              <select value={c.targetFloorId ?? ''} onChange={(e) => onChange((s) => (s.connections[i].targetFloorId = e.target.value || undefined))}>
                <option value="">선택…</option>
                {content.floors.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
              </select>
            </Field>
          )}
          <div className="ed-row">
            <Field label="버튼 문구"><input value={c.label ?? ''} onChange={(e) => onChange((s) => (s.connections[i].label = e.target.value))} /></Field>
            <Field label="이동 유형">
              <select value={c.transitionType ?? ''} onChange={(e) => onChange((s) => (s.connections[i].transitionType = (e.target.value || undefined) as TransitionType | undefined))}>
                <option value="">자동</option>
                {TRANSITIONS.map((t) => <option key={t} value={t}>{TRANSITION_LABEL[t]} ({t})</option>)}
              </select>
            </Field>
          </div>
          <Field label="이동 영상 경로 (실제 파일이 있을 때만)"><input value={c.transitionVideo ?? ''} onChange={(e) => onChange((s) => (s.connections[i].transitionVideo = e.target.value || undefined))} /></Field>
          <Field label="이미지 위 이동 핫스팟">{mediaSelect(c.sourceMediaId, (m) => onChange((s) => (s.connections[i].sourceMediaId = m)))}</Field>
          {c.sourceMediaId && (
            <div className="ed-row">
              <Field label="x %"><input type="number" step="0.1" value={c.hotspotX ?? ''} onChange={(e) => onChange((s) => (s.connections[i].hotspotX = Number(e.target.value)))} /></Field>
              <Field label="y %"><input type="number" step="0.1" value={c.hotspotY ?? ''} onChange={(e) => onChange((s) => (s.connections[i].hotspotY = Number(e.target.value)))} /></Field>
              {pin('connections', i)}
            </div>
          )}
          <div className="ed-row">
            <Field label="도착 이미지 id (선택)"><input value={c.targetMediaId ?? ''} onChange={(e) => onChange((s) => (s.connections[i].targetMediaId = e.target.value || undefined))} /></Field>
            <Field label="확인 상태">
              <select value={c.verificationStatus ?? ''} onChange={(e) => onChange((s) => (s.connections[i].verificationStatus = (e.target.value || undefined) as VerificationStatus | undefined))}>
                <option value="">-</option>
                {STATUSES.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </Field>
          </div>
        </div>
      ))}
      <button className="ed-add" onClick={() => onChange((s) => s.connections.push({ targetSpaceId: content.spaces.find((t) => t.id !== s.id)!.id, verificationStatus: 'provisional' }))}>
        <Plus size={14} /> 연결 추가
      </button>

      <h3>이용 안내</h3>
      <Field label="제목"><input value={space.usageGuide?.title ?? ''} onChange={(e) => onChange((s) => (s.usageGuide = { ...s.usageGuide, title: e.target.value || undefined }))} /></Field>
      <Field label="공통 (한 줄에 하나)"><textarea rows={2} value={lines(space.usageGuide?.common)} onChange={(e) => onChange((s) => (s.usageGuide = { ...s.usageGuide, common: toLines(e.target.value) }))} /></Field>
      <Field label="평일"><textarea rows={3} value={lines(space.usageGuide?.weekday)} onChange={(e) => onChange((s) => (s.usageGuide = { ...s.usageGuide, weekday: toLines(e.target.value) }))} /></Field>
      <Field label="주말"><textarea rows={3} value={lines(space.usageGuide?.weekend)} onChange={(e) => onChange((s) => (s.usageGuide = { ...s.usageGuide, weekend: toLines(e.target.value) }))} /></Field>
      <Field label="출처">
        <select value={space.sourceId ?? ''} onChange={(e) => onChange((s) => { s.sourceId = e.target.value || undefined; if (s.usageGuide) s.usageGuide.sourceId = s.sourceId; })}>
          <option value="">없음</option>
          {(content.sources ?? []).map((src) => <option key={src.id} value={src.id}>{src.label} ({src.publishedDate})</option>)}
        </select>
      </Field>

      {placing && (
        <div className="ed-placing">
          <div className="ed-placing-head">
            <span>이미지에서 위치를 클릭하세요</span>
            <button className="ed-icon" onClick={() => setPlacing(undefined)}><X size={14} /></button>
          </div>
          {placingInfo?.media ? (
            <PointCanvas
              src={placingInfo.media.type === 'video' ? placingInfo.media.poster ?? '' : placingInfo.media.src}
              ratio={placingInfo.media.width && placingInfo.media.height ? placingInfo.media.width / placingInfo.media.height : 4 / 3}
              points={placing.list === 'viewpoints'
                ? typeof placingInfo.item.focusX === 'number' ? [{ id: currentKey, x: placingInfo.item.focusX as number, y: (placingInfo.item.focusY as number) ?? 50, label: '◎' }] : []
                : others}
              selectedId={currentKey}
              onSelect={() => {}}
              onMove={(id, x, y) => id === currentKey && setXY(x, y)}
              onAdd={setXY}
            />
          ) : (
            <p className="ed-empty">먼저 이미지를 고르세요.</p>
          )}
        </div>
      )}

      <button className="ed-danger" onClick={onDelete}><Trash2 size={14} /> 이 공간 삭제</button>
    </div>
  );
}


function MediaList({ title, type, items, spaceId, onChange }: { title: string; type: 'image' | 'video'; items: Media[]; spaceId: string; onChange: (m: Media[]) => void }) {
  const set = (i: number, patch: Partial<Media>) => onChange(items.map((m, j) => (j === i ? { ...m, ...patch } : m)));
  return (
    <>
      <h3>{title} <small>{items.length}</small></h3>
      {items.map((m, i) => (
        <div key={i} className="ed-card">
          <div className="ed-row">
            <Field label="id"><input value={m.id} onChange={(e) => set(i, { id: e.target.value })} /></Field>
            <button className="ed-icon" title="위로" onClick={() => i > 0 && onChange(items.map((x, j) => (j === i - 1 ? items[i] : j === i ? items[i - 1] : x)))}><ArrowUp size={13} /></button>
            <button className="ed-icon" title="삭제" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
          </div>
          <Field label="경로 (public 기준 또는 R2 URL)"><input value={m.src} onChange={(e) => set(i, { src: e.target.value })} /></Field>
          <div className="ed-row">
            <Field label="srcset (선택)"><input value={m.srcSet ?? ''} onChange={(e) => set(i, { srcSet: e.target.value || undefined })} /></Field>
            <Field label="가로 px"><input type="number" value={m.width ?? ''} onChange={(e) => set(i, { width: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
            <Field label="세로 px"><input type="number" value={m.height ?? ''} onChange={(e) => set(i, { height: e.target.value === '' ? undefined : Number(e.target.value) })} /></Field>
          </div>
          {type === 'video' && <Field label="포스터 이미지"><input value={m.poster ?? ''} onChange={(e) => set(i, { poster: e.target.value || undefined })} /></Field>}
          <Field label="대체 텍스트"><input value={m.alt} onChange={(e) => set(i, { alt: e.target.value })} /></Field>
          <Field label="캡션"><input value={m.caption ?? ''} onChange={(e) => set(i, { caption: e.target.value || undefined })} /></Field>
          <div className="ed-row">
            <Field label="시점 이름"><input value={m.viewpoint?.label ?? ''} onChange={(e) => set(i, { viewpoint: { ...m.viewpoint, label: e.target.value || undefined } })} /></Field>
            <Field label="방향(°)">
              <input type="number" value={m.viewpoint?.heading ?? ''} onChange={(e) => set(i, { viewpoint: { ...m.viewpoint, heading: e.target.value === '' ? undefined : Number(e.target.value) } })} />
            </Field>
          </div>
        </div>
      ))}
      <button className="ed-add" onClick={() => onChange([...items, { id: `${spaceId}-${type === 'image' ? 'p' : 'v'}${items.length + 1}`, type, src: '', alt: '' }])}>
        <Plus size={14} /> {title} 추가
      </button>
    </>
  );
}

function FloorForm({ floor, isDefault, onDefault, onChange }: { floor: Floor; isDefault: boolean; onDefault: () => void; onChange: (fn: (f: Floor) => void) => void }) {
  return (
    <div className="ed-form">
      <div className="ed-row">
        <Field label="표시"><input value={floor.label} onChange={(e) => onChange((f) => (f.label = e.target.value))} /></Field>
        <Field label="이름"><input value={floor.name} onChange={(e) => onChange((f) => (f.name = e.target.value))} /></Field>
      </div>
      <Field label="한 줄 소개"><input value={floor.description} onChange={(e) => onChange((f) => (f.description = e.target.value))} /></Field>
      <Field label="건축 이미지"><input value={floor.image} onChange={(e) => onChange((f) => (f.image = e.target.value))} /></Field>
      <Field label="소형 이미지 (모바일)"><input value={floor.imageSmall ?? ''} onChange={(e) => onChange((f) => (f.imageSmall = e.target.value || undefined))} /></Field>
      <div className="ed-row">
        <Field label="원본 가로(px)"><input type="number" value={floor.imageWidth} onChange={(e) => onChange((f) => (f.imageWidth = Number(e.target.value)))} /></Field>
        <Field label="원본 세로(px)"><input type="number" value={floor.imageHeight} onChange={(e) => onChange((f) => (f.imageHeight = Number(e.target.value)))} /></Field>
      </div>
      <label className="ed-check">
        <input type="checkbox" checked={isDefault} onChange={onDefault} /> 첫 화면에서 보여줄 층
      </label>
    </div>
  );
}

function TourForm({ content, update }: { content: Content; update: (fn: (d: Content) => void) => void }) {
  const [tourId, setTourId] = useState(content.tours[0]?.id);
  const tour = content.tours.find((t) => t.id === tourId);
  const label = (id: string) => {
    const s = content.spaces.find((x) => x.id === id);
    return s ? `${content.floors.find((f) => f.id === s.floorId)?.label} ${s.name}` : `${id} (없음)`;
  };
  // 예전 spaceIds 형식이면 단계로 바꿔서 편집하고, spaceIds도 함께 맞춘다
  const edit = (fn: (steps: TourStep[], t: Tour) => void) =>
    update((d) => {
      const t = d.tours.find((x) => x.id === tourId);
      if (!t) return;
      if (!t.steps?.length) t.steps = stepsOf(t).map((s, i) => ({ ...s, id: `s${String(i + 1).padStart(2, '0')}` }));
      fn(t.steps, t);
      t.spaceIds = t.steps.map((s) => s.spaceId);
    });
  if (!tour) return <p className="ed-empty">투어가 없습니다.</p>;
  const steps = stepsOf(tour);
  return (
    <div className="ed-form">
      <Field label="투어">
        <select value={tourId} onChange={(e) => setTourId(e.target.value)}>
          {content.tours.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </Field>
      <Field label="제목"><input value={tour.title} onChange={(e) => update((d) => { const t = d.tours.find((x) => x.id === tourId); if (t) t.title = e.target.value; })} /></Field>
      <Field label="설명"><textarea rows={2} value={tour.description} onChange={(e) => update((d) => { const t = d.tours.find((x) => x.id === tourId); if (t) t.description = e.target.value; })} /></Field>
      <h3>단계 <small>{steps.length}</small></h3>
      <ol className="ed-steps">
        {steps.map((st, i) => {
          const sp = content.spaces.find((x) => x.id === st.spaceId);
          return (
            <li key={`${st.id}-${i}`} className="ed-card">
              <div className="ed-row">
                <span className="ed-step-name"><b>{i + 1}</b> {label(st.spaceId)}</span>
                <button className="ed-icon" onClick={() => edit((s) => { if (i > 0) [s[i - 1], s[i]] = [s[i], s[i - 1]]; })}><ArrowUp size={13} /></button>
                <button className="ed-icon" onClick={() => edit((s) => { if (i < s.length - 1) [s[i + 1], s[i]] = [s[i], s[i + 1]]; })}><ArrowDown size={13} /></button>
                <button className="ed-icon" onClick={() => edit((s) => s.splice(i, 1))}><Trash2 size={13} /></button>
              </div>
              <Field label="단계 제목"><input value={st.title ?? ''} onChange={(e) => edit((s) => (s[i].title = e.target.value || undefined))} /></Field>
              <Field label="단계 안내 문구 (비우면 공간 진입 문구)"><textarea rows={2} value={st.entranceCopy ?? ''} onChange={(e) => edit((s) => (s[i].entranceCopy = e.target.value || undefined))} /></Field>
              <div className="ed-row">
                <Field label="권장 체험">
                  <select value={st.suggestedExperience ?? ''} onChange={(e) => edit((s) => (s[i].suggestedExperience = e.target.value || undefined))}>
                    <option value="">없음</option>
                    {(sp?.experiencePoints ?? []).map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                  </select>
                </Field>
                <Field label="들어올 때 이동 유형">
                  <select value={st.transitionType ?? ''} onChange={(e) => edit((s) => (s[i].transitionType = (e.target.value || undefined) as TransitionType | undefined))}>
                    <option value="">자동</option>
                    {TRANSITIONS.map((t) => <option key={t} value={t}>{TRANSITION_LABEL[t]}</option>)}
                  </select>
                </Field>
              </div>
            </li>
          );
        })}
      </ol>
      <Field label="단계 추가">
        <select value="" onChange={(e) => e.target.value && edit((s) => s.push({ id: `s${String(s.length + 1).padStart(2, '0')}`, spaceId: e.target.value }))}>
          <option value="">공간 선택…</option>
          {content.spaces.map((s) => <option key={s.id} value={s.id}>{label(s.id)}</option>)}
        </select>
      </Field>
    </div>
  );
}


function Preview({ mode, floorId, spaceId, onClose }: { mode: 'pc' | 'mobile'; floorId: string; spaceId?: string; onClose: () => void }) {
  const size = mode === 'pc' ? { w: 1366, h: 820 } : { w: 390, h: 844 };
  const scale = Math.min(1, (window.innerWidth - 48) / size.w, (window.innerHeight - 96) / size.h);
  const src = `/#/b/${floorId}${spaceId ? `/${spaceId}` : ''}`;
  return (
    <div className="ed-preview" onClick={onClose}>
      <div className="ed-preview-head" onClick={(e) => e.stopPropagation()}>
        <span>{mode === 'pc' ? 'PC 1366×820' : '모바일 390×844'} · 초안 기준</span>
        <button className="ed-icon" onClick={onClose}><X size={16} /></button>
      </div>
      <div style={{ width: size.w * scale, height: size.h * scale }} onClick={(e) => e.stopPropagation()}>
        <iframe title="미리보기" src={src} style={{ width: size.w, height: size.h, transform: `scale(${scale})`, transformOrigin: '0 0' }} />
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="ed-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
