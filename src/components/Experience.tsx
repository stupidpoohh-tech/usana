import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Droplet, RotateCcw, Armchair, Eye, Sparkles } from 'lucide-react';
import type { ExperiencePoint } from '../content';
import { setSession, useSession } from '../state';

/* ───────── 이미지 위에 겹치는 효과 (이미지와 함께 확대·이동된다) ───────── */

/** 수동 뢰윌리: 물방울이 떨어지고 스톤 위로 증기가 천천히 올라 사라진다 (CSS 애니메이션) */
export function LoylyFx({ x, y, run }: { x: number; y: number; run: number }) {
  if (!run) return null;
  return (
    <div key={run} className="fx fx-loyly" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden>
      {[-10, 0, 10].map((dx, i) => (
        <span key={`d${i}`} className="fx-drop" style={{ left: dx - 3, animationDelay: `${i * 0.09}s` }} />
      ))}
      {[-16, 0, 15].map((dx, i) => (
        <svg key={`s${i}`} className="fx-steam" viewBox="0 0 24 60" style={{ left: dx - 9, animationDelay: `${0.45 + i * 0.22}s` }}>
          <path d="M12 58c-6-8 6-12 0-20s6-12 0-20 6-10 0-16" />
        </svg>
      ))}
    </div>
  );
}

/** 계절 과일탕: 잔잔한 물결과 떠 있는 귤 */
export function FruitBathFx({ x, y }: { x: number; y: number }) {
  return (
    <div className="fx fx-fruit" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden>
      {[0, 1, 2].map((i) => (
        <span key={i} className="fx-ripple" style={{ animationDelay: `${i * 1.2}s` }} />
      ))}
      {[
        [-34, -6],
        [4, 8],
        [30, -10],
      ].map(([dx, dy], i) => (
        <svg key={i} className="fx-mandarin" viewBox="0 0 24 24" style={{ left: dx - 9, top: dy - 9, animationDelay: `${i * 0.7}s` }}>
          <circle cx="12" cy="13" r="8.5" />
          <path className="leaf" d="M12 5c1.5-2.5 4-3 5.5-2.5-.5 2-2.5 3.5-5.5 2.5Z" />
        </svg>
      ))}
    </div>
  );
}

/** 외기욕: 풀숲 너머로 지나가는 바람 */
export function BreezeFx({ x, y }: { x: number; y: number }) {
  return (
    <div className="fx fx-breeze" style={{ left: `${x}%`, top: `${y}%` }} aria-hidden>
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="0 0 80 16" style={{ top: i * 14 - 20, animationDelay: `${i * 1.1}s` }}>
          <path d="M2 10c14-8 22 4 36-2s22-6 30 0c3 2 6 1 8-1" />
        </svg>
      ))}
    </div>
  );
}

/* ───────── 패널 안의 체험 위젯 ───────── */

export function ExperienceWidget({
  point, onLoyly, active, setActive, luckyNote,
}: {
  point: ExperiencePoint;
  onLoyly: () => void;
  active: boolean;
  setActive: (v: boolean) => void;
  luckyNote?: string;
}) {
  switch (point.type) {
    case 'lucky-draw':
      return <LuckyDraw point={point} note={luckyNote} />;
    case 'loyly':
      return (
        <div className="xp">
          <button type="button" className="btn-primary" onClick={onLoyly}>
            <Droplet size={16} /> 물 끼얹기
          </button>
          <p className="xp-hint">여러 번 끼얹어도 괜찮아요. 증기는 금방 흩어집니다.</p>
        </div>
      );
    case 'fruit-bath': {
      const c = point.configuration as { theme?: string; themeNote?: string; caution?: string } | undefined;
      return (
        <div className="xp">
          {c?.theme && (
            <div className="xp-theme">
              <span className="xp-theme-tag">첫 번째 겨울 테마</span>
              <strong>{c.theme}</strong>
              {c.themeNote && <p>{c.themeNote}</p>}
            </div>
          )}
          {c?.caution && <p className="xp-hint">{c.caution}</p>}
        </div>
      );
    }
    case 'outdoor-rest':
      return (
        <div className="xp">
          <button type="button" className={active ? 'btn-ghost' : 'btn-primary'} onClick={() => setActive(!active)}>
            <Armchair size={16} /> {active ? '일어나기' : '앉아보기'}
          </button>
          {active && <p className="xp-hint">원하는 만큼 머물다 가셔도 됩니다.</p>}
        </div>
      );
    case 'window-view':
      return (
        <div className="xp">
          <button type="button" className={active ? 'btn-ghost' : 'btn-primary'} onClick={() => setActive(!active)}>
            <Eye size={16} /> {active ? '그만 멍때리기' : '멍때리기'}
          </button>
          {active && <p className="xp-hint">기다릴 필요는 없어요. 언제든 다음 공간으로 가도 됩니다.</p>}
        </div>
      );
  }
}

/** 럭키 드로우: 추첨기를 돌려 가상 번호를 뽑는다. 번호는 이 브라우저의 투어 동안만 유지된다. */
function LuckyDraw({ point, note }: { point: ExperiencePoint; note?: string }) {
  const { lucky } = useSession();
  const reduce = useReducedMotion();
  const cfg = (point.configuration ?? {}) as { min?: number; max?: number };
  const min = cfg.min ?? 1;
  const max = cfg.max ?? 30;
  const [spinning, setSpinning] = useState(false);
  const [turns, setTurns] = useState(0);

  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    setTurns((t) => t + 1);
    const n = min + Math.floor(Math.random() * (max - min + 1));
    window.setTimeout(
      () => {
        setSession({ lucky: n });
        setSpinning(false);
      },
      reduce ? 50 : 1300,
    );
  };

  return (
    <div className="xp xp-lucky">
      <div className="lucky-machine" aria-hidden>
        <motion.svg viewBox="0 0 120 120" className="lucky-drum" animate={{ rotate: turns * 720 }} transition={{ duration: reduce ? 0 : 1.2, ease: [0.3, 0, 0.2, 1] }}>
          <polygon points="60,6 107,33 107,87 60,114 13,87 13,33" />
          <circle cx="44" cy="46" r="8" className="b1" />
          <circle cx="70" cy="40" r="8" className="b2" />
          <circle cx="78" cy="68" r="8" className="b3" />
          <circle cx="50" cy="74" r="8" className="b4" />
          <circle cx="62" cy="58" r="7" className="b5" />
        </motion.svg>
        <span className="lucky-stand" />
        {lucky !== undefined && !spinning && (
          <motion.span key={`${lucky}-${turns}`} className="lucky-ball" initial={reduce ? false : { x: -36, y: -18, rotate: -180, opacity: 0 }} animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
            {String(lucky).padStart(2, '0')}
          </motion.span>
        )}
      </div>
      <div className="lucky-side">
        {lucky !== undefined && !spinning ? (
          <p className="lucky-result">
            오늘의 번호 <b>{String(lucky).padStart(2, '0')}</b>
          </p>
        ) : (
          <p className="lucky-result">{spinning ? '드르륵…' : '어떤 번호가 나올까요?'}</p>
        )}
        <button type="button" className={lucky === undefined ? 'btn-primary' : 'btn-ghost'} onClick={spin} disabled={spinning}>
          {lucky === undefined ? <Sparkles size={16} /> : <RotateCcw size={16} />} {lucky === undefined ? '추첨기 돌리기' : '다시 돌리기'}
        </button>
      </div>
      {note && <p className="xp-hint xp-note">{note}</p>}
    </div>
  );
}
