import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ArrowDown, ArrowUp, Download, Eye, Monitor, Plus, Save, Smartphone, Trash2, Upload, X, RotateCcw, Crosshair } from 'lucide-react';
import raw from '../data/tour.json';
import type { Category, Connection, Content, Floor, Media, Space } from '../content';
import { CATEGORY_LABEL, DRAFT_KEY, loadContent, mediaOf } from '../content';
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
      d.tours.forEach((t) => (t.spaceIds = t.spaceIds.filter((x) => x !== id)));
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
function SpaceForm({ space, content, onChange, onRename, onDelete }: {
  space: Space; content: Content; onChange: (fn: (s: Space) => void) => void; onRename: (id: string) => void; onDelete: () => void;
}) {
  const [placing, setPlacing] = useState<number>();
  const allMedia = mediaOf(space);
  const placingConn = placing !== undefined ? space.connections[placing] : undefined;
  const placingMedia = placingConn ? allMedia.find((m) => m.id === placingConn.sourceMediaId) : undefined;

  return (
    <div className="ed-form">
      <Field label="id (변경 시 참조도 함께 바뀜)">
        <input defaultValue={space.id} onBlur={(e) => onRename(e.target.value)} />
      </Field>
      <Field label="공간 이름">
        <input value={space.name} onChange={(e) => onChange((s) => (s.name = e.target.value))} />
      </Field>
      <Field label="분류">
        <select value={space.category} onChange={(e) => onChange((s) => (s.category = e.target.value as Category))}>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]} ({c})</option>)}
        </select>
      </Field>
      <div className="ed-row">
        <Field label="x %"><input type="number" step="0.1" value={space.hotspotX} onChange={(e) => onChange((s) => (s.hotspotX = Number(e.target.value)))} /></Field>
        <Field label="y %"><input type="number" step="0.1" value={space.hotspotY} onChange={(e) => onChange((s) => (s.hotspotY = Number(e.target.value)))} /></Field>
      </div>
      <Field label="짧은 설명 (확인된 내용만)">
        <textarea rows={3} value={space.description} onChange={(e) => onChange((s) => (s.description = e.target.value))} />
      </Field>
      <Field label="특징 (한 줄에 하나)">
        <textarea rows={3} value={space.features.join('\n')} onChange={(e) => onChange((s) => (s.features = e.target.value.split('\n').filter((l) => l.trim())))} />
      </Field>
      <Field label="대표 이미지 경로">
        <input placeholder="/media/1f-sauna/cover.webp" value={space.coverImage ?? ''} onChange={(e) => onChange((s) => (s.coverImage = e.target.value))} />
      </Field>

      <MediaList title="사진" type="image" items={space.photos} spaceId={space.id} onChange={(items) => onChange((s) => (s.photos = items))} />
      <MediaList title="영상" type="video" items={space.videos} spaceId={space.id} onChange={(items) => onChange((s) => (s.videos = items))} />

      <h3>이어지는 공간</h3>
      {space.connections.map((c, i) => (
        <div key={i} className="ed-card">
          <div className="ed-row">
            <Field label="대상">
              <select value={c.targetSpaceId} onChange={(e) => onChange((s) => (s.connections[i].targetSpaceId = e.target.value))}>
                {content.spaces.filter((t) => t.id !== space.id).map((t) => (
                  <option key={t.id} value={t.id}>{content.floors.find((f) => f.id === t.floorId)?.label} {t.name} ({t.id})</option>
                ))}
              </select>
            </Field>
            <button className="ed-icon" title="연결 삭제" onClick={() => onChange((s) => s.connections.splice(i, 1))}><Trash2 size={14} /></button>
          </div>
          <Field label="버튼 문구"><input value={c.label ?? ''} onChange={(e) => onChange((s) => (s.connections[i].label = e.target.value))} /></Field>
          <Field label="이동 영상 경로"><input value={c.transitionVideo ?? ''} onChange={(e) => onChange((s) => (s.connections[i].transitionVideo = e.target.value || undefined))} /></Field>
          <Field label="사진 위 이동 핫스팟 (출입문 위치)">
            <select value={c.sourceMediaId ?? ''} onChange={(e) => onChange((s) => { s.connections[i].sourceMediaId = e.target.value || undefined; })}>
              <option value="">사용 안 함</option>
              {allMedia.map((m) => <option key={m.id} value={m.id}>{m.id} · {m.alt}</option>)}
            </select>
          </Field>
          {c.sourceMediaId && (
            <div className="ed-row">
              <Field label="x %"><input type="number" step="0.1" value={c.hotspotX ?? ''} onChange={(e) => onChange((s) => (s.connections[i].hotspotX = Number(e.target.value)))} /></Field>
              <Field label="y %"><input type="number" step="0.1" value={c.hotspotY ?? ''} onChange={(e) => onChange((s) => (s.connections[i].hotspotY = Number(e.target.value)))} /></Field>
              <button className="ed-icon" title="사진 위에 찍기" onClick={() => setPlacing(placing === i ? undefined : i)}><Crosshair size={14} /></button>
            </div>
          )}
          <label className="ed-check">
            <input type="checkbox" checked={!!c.provisional} onChange={(e) => onChange((s) => (s.connections[i].provisional = e.target.checked || undefined))} />
            동선 미확인 (임시)
          </label>
        </div>
      ))}
      <button className="ed-add" onClick={() => onChange((s) => s.connections.push({ targetSpaceId: content.spaces.find((t) => t.id !== s.id)!.id } as Connection))}>
        <Plus size={14} /> 연결 추가
      </button>

      {placingConn && (
        <div className="ed-placing">
          <div className="ed-placing-head">
            <span>사진에서 출입문 위치를 클릭하세요</span>
            <button className="ed-icon" onClick={() => setPlacing(undefined)}><X size={14} /></button>
          </div>
          {placingMedia ? (
            <PointCanvas
              src={placingMedia.type === 'video' ? placingMedia.poster ?? '' : placingMedia.src}
              ratio={4 / 3}
              points={typeof placingConn.hotspotX === 'number' ? [{ id: 'door', x: placingConn.hotspotX, y: placingConn.hotspotY ?? 50, label: '→' }] : []}
              onSelect={() => {}}
              onMove={(_, x, y) => onChange((s) => { s.connections[placing!].hotspotX = round(x); s.connections[placing!].hotspotY = round(y); })}
              onAdd={(x, y) => onChange((s) => { s.connections[placing!].hotspotX = round(x); s.connections[placing!].hotspotY = round(y); })}
            />
          ) : (
            <p className="ed-empty">먼저 연결할 사진을 고르세요.</p>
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
  const edit = (fn: (t: Content['tours'][number]) => void) => update((d) => { const t = d.tours.find((x) => x.id === tourId); if (t) fn(t); });
  if (!tour) return <p className="ed-empty">투어가 없습니다.</p>;
  return (
    <div className="ed-form">
      <Field label="투어">
        <select value={tourId} onChange={(e) => setTourId(e.target.value)}>
          {content.tours.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </Field>
      <Field label="제목"><input value={tour.title} onChange={(e) => edit((t) => (t.title = e.target.value))} /></Field>
      <Field label="설명"><textarea rows={2} value={tour.description} onChange={(e) => edit((t) => (t.description = e.target.value))} /></Field>
      <h3>순서 <small>{tour.spaceIds.length}</small></h3>
      <ol className="ed-steps">
        {tour.spaceIds.map((id, i) => (
          <li key={`${id}-${i}`}>
            <div className="ed-row">
              <span className="ed-step-name"><b>{i + 1}</b> {label(id)}</span>
              <button className="ed-icon" onClick={() => edit((t) => { if (i > 0) [t.spaceIds[i - 1], t.spaceIds[i]] = [t.spaceIds[i], t.spaceIds[i - 1]]; })}><ArrowUp size={13} /></button>
              <button className="ed-icon" onClick={() => edit((t) => { if (i < t.spaceIds.length - 1) [t.spaceIds[i + 1], t.spaceIds[i]] = [t.spaceIds[i], t.spaceIds[i + 1]]; })}><ArrowDown size={13} /></button>
              <button className="ed-icon" onClick={() => edit((t) => t.spaceIds.splice(i, 1))}><Trash2 size={13} /></button>
            </div>
            <input placeholder="이 단계 한 줄 (선택)" value={tour.stepNotes?.[id] ?? ''} onChange={(e) => edit((t) => { t.stepNotes = { ...t.stepNotes, [id]: e.target.value }; if (!e.target.value) delete t.stepNotes[id]; })} />
          </li>
        ))}
      </ol>
      <Field label="단계 추가">
        <select value="" onChange={(e) => e.target.value && edit((t) => t.spaceIds.push(e.target.value))}>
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
