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
  size?: 'sm' | 'md' | 'lg';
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
    sm: 'w-10 h-14 text-xs rounded-md',
    md: 'w-14 h-20 text-sm rounded-lg',
    lg: 'w-20 h-28 text-lg rounded-xl',
  }[size];

  const isRed = card?.suit === 'H' || card?.suit === 'D';
  const tilt = index === 0 ? -4 : index === 2 ? 4 : 0;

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
        {/* CARD FRONT (luxury matte charcoal + gold / red) */}
        <div
          className={`backface-hidden absolute inset-0 flex flex-col justify-between p-1.5 border shadow-lg ${sizeClasses} ${
            highlighted
              ? 'border-amber-400 ring-2 ring-amber-400/50 bg-gradient-to-br from-[#1f2421] to-[#0f1311]'
              : 'border-amber-500/40 bg-gradient-to-br from-[#1a1f1c] to-[#0d100f]'
          }`}
        >
          {card && (
            <>
              <div className={`font-bold leading-none ${isRed ? 'text-rose-400' : 'text-amber-300'}`}>
                <div>{formatRank(card.rank)}</div>
                <div className="text-[0.8em]">{SUIT_SYMBOLS[card.suit]}</div>
              </div>
              <div
                className={`self-center text-[1.45em] leading-none drop-shadow ${
                  isRed ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {SUIT_SYMBOLS[card.suit]}
              </div>
              <div
                className={`self-end rotate-180 font-bold leading-none ${
                  isRed ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                <div>{formatRank(card.rank)}</div>
              </div>
            </>
          )}
        </div>

        {/* CARD BACK */}
        <div
          className={`backface-hidden rotate-y-180 absolute inset-0 border border-amber-400/50 bg-[#0b2a1e] shadow-lg flex items-center justify-center ${sizeClasses}`}
        >
          <div className="w-[82%] h-[84%] rounded border border-amber-400/40 bg-[radial-gradient(circle,#14533b_0%,#071f16_100%)] flex items-center justify-center">
            <span className="text-amber-400/80 text-xs font-serif">♠</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
