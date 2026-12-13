import { motion } from 'framer-motion';
import type { Card } from '../types/game';
import { useGameStore } from '../store/useGameStore';

const SUIT_SYMBOLS: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

export function formatRank(rank: number): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

interface PlayingCardProps {
  card: Card | null;
  index?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  highlighted?: boolean;
  dealDelay?: number;
}

export function PlayingCard({
  card,
  index = 0,
  size = 'md',
  highlighted = false,
  dealDelay = 0,
}: PlayingCardProps) {
  const animationsEnabled = useGameStore((s) => s.animationsEnabled);

  const sizeClasses = {
    xs: 'w-7 h-10 text-[9px] rounded-[4px]',
    sm: 'w-10 h-14 text-[11px] rounded-md',
    md: 'w-12 h-[68px] sm:w-14 sm:h-20 text-xs sm:text-sm rounded-lg',
    lg: 'w-16 h-[92px] sm:w-20 sm:h-28 text-base sm:text-lg rounded-xl',
  }[size];

  const isRed = card?.suit === 'H' || card?.suit === 'D';
  const tilt = index === 0 ? -5 : index === 2 ? 5 : 0;

  return (
    <motion.div
      initial={
        animationsEnabled
          ? { opacity: 0, y: -48, scale: 0.65, rotate: tilt - 12 }
          : false
      }
      animate={{ opacity: 1, y: 0, scale: 1, rotate: tilt }}
      transition={{
        duration: animationsEnabled ? 0.36 : 0,
        delay: animationsEnabled ? dealDelay + index * 0.08 : 0,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`perspective-1000 ${sizeClasses} relative select-none shrink-0`}
    >
      <motion.div
        animate={{ rotateY: card ? 0 : 180 }}
        transition={{ duration: animationsEnabled ? 0.45 : 0, delay: animationsEnabled ? index * 0.09 : 0 }}
        className="preserve-3d relative w-full h-full"
      >
        {/* CARD FRONT (crisp ivory white + bold crimson / obsidian) */}
        <div
          className={`backface-hidden absolute inset-0 flex flex-col justify-between p-1 sm:p-1.5 border shadow-[0_6px_14px_rgba(0,0,0,0.45)] ${sizeClasses} ${highlighted
              ? 'border-amber-400 ring-2 ring-amber-400/70 bg-gradient-to-br from-[#fffef9] to-[#f7f0dc]'
              : 'border-stone-300 bg-gradient-to-br from-[#ffffff] to-[#f2eee4]'
            }`}
        >
          {card && (
            <>
              <div className={`font-extrabold leading-none tracking-tight ${isRed ? 'text-rose-600' : 'text-stone-900'}`}>
                <div>{formatRank(card.rank)}</div>
                <div className="text-[0.82em]">{SUIT_SYMBOLS[card.suit]}</div>
              </div>
              <div
                className={`self-center text-[1.45em] leading-none ${isRed ? 'text-rose-600' : 'text-stone-900'
                  }`}
              >
                {SUIT_SYMBOLS[card.suit]}
              </div>
              <div
                className={`self-end rotate-180 font-extrabold leading-none ${isRed ? 'text-rose-600' : 'text-stone-900'
                  }`}
              >
                <div>{formatRank(card.rank)}</div>
              </div>
            </>
          )}
        </div>

        {/* CARD BACK (royal crimson & gold lattice) */}
        <div
          className={`backface-hidden rotate-y-180 absolute inset-0 border-2 border-white/90 bg-white shadow-[0_4px_10px_rgba(0,0,0,0.5)] flex items-center justify-center p-[2px] ${sizeClasses}`}
        >
          <div className="w-full h-full rounded-[3px] border border-amber-300/60 card-back-pattern flex items-center justify-center">
            <span className="text-amber-300/90 text-[0.8em] font-display drop-shadow">♠</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
