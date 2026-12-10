import { motion } from 'framer-motion';
import { Sparkles, ArrowRight } from 'lucide-react';
import type { HandEvaluation } from '../types/game';
import { formatRank } from './PlayingCard';

const SUIT_SYMBOLS: Record<string, string> = { S: '♠', H: '♥', D: '♦', C: '♣' };

const HIERARCHY = [
  { rank: 6, label: 'TRAIL' },
  { rank: 5, label: 'PURE SEQ' },
  { rank: 4, label: 'SEQUENCE' },
  { rank: 3, label: 'COLOR' },
  { rank: 2, label: 'PAIR' },
  { rank: 1, label: 'HIGH CARD' },
];

export function HandRankVisualizer({ evaluation }: { evaluation: HandEvaluation }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.35 }}
      className="rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#0e1f19]/95 to-[#08120e]/95 p-4 shadow-2xl backdrop-blur-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-semibold uppercase tracking-widest text-amber-300/90">
            Your Hand Evaluation
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-stone-950 tracking-wide">
          {evaluation.categoryName.toUpperCase()}
        </span>
      </div>

      {/* Ordered cards visual: e.g. A♠ -> K♥ -> Q♦ */}
      <div className="flex flex-wrap items-center gap-1.5 my-2">
        {evaluation.orderedCards.map((c, idx) => {
          const isRed = c.suit === 'H' || c.suit === 'D';
          return (
            <div key={`${c.rank}-${c.suit}-${idx}`} className="flex items-center gap-1.5">
              <span
                className={`px-2.5 py-1 rounded-lg border font-bold text-sm bg-stone-950/90 ${
                  idx === 0
                    ? 'border-amber-400 text-amber-300 shadow-[0_0_12px_rgba(245,196,81,0.25)]'
                    : 'border-white/15'
                } ${isRed ? 'text-rose-400' : 'text-amber-200'}`}
              >
                {formatRank(c.rank)}
                {SUIT_SYMBOLS[c.suit]}
              </span>
              {idx < evaluation.orderedCards.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-stone-500" />
              )}
            </div>
          );
        })}
      </div>

      <p className="text-xs text-stone-300 leading-relaxed mb-3">{evaluation.explanation}</p>

      {/* Ranking Hierarchy Bar */}
      <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-white/10">
        {HIERARCHY.map((item, idx) => {
          const active = item.rank === evaluation.category;
          return (
            <div key={item.rank} className="flex items-center gap-1">
              <span
                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  active
                    ? 'bg-amber-400/20 text-amber-300 border border-amber-400/50'
                    : 'text-stone-500'
                }`}
              >
                {item.label}
              </span>
              {idx < HIERARCHY.length - 1 && <span className="text-stone-600 text-[10px]">&gt;</span>}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
