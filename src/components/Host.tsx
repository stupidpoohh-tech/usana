import { AnimatePresence, motion } from 'motion/react';
import type { Character } from '../content';

/**
 * 안내 캐릭터 + 짧은 말풍선.
 * 캐릭터 원본 비율을 유지하고, 움직임은 아주 작은 흔들림만 준다.
 */
export function Host({
  character, line, size = 72, side = 'right', className = '', idle = true,
}: {
  character?: Character;
  line?: string;
  size?: number;
  side?: 'right' | 'left' | 'top';
  className?: string;
  idle?: boolean;
}) {
  if (!character) return null;
  return (
    <div className={`host host-${side} ${className}`}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.img
          key={character.id}
          className={`host-img ${idle ? 'is-idle' : ''}`}
          src={character.image}
          alt={`${character.label} 캐릭터`}
          style={{ height: size }}
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 12, opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          draggable={false}
        />
      </AnimatePresence>
      {line && (
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={line}
            className="bubble"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            {line}
          </motion.p>
        </AnimatePresence>
      )}
    </div>
  );
}
