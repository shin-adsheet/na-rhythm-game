import React from 'react';
import { Achievement } from '../types';
import { RARITY_LABEL } from '../utils/naEffects';

export interface ToastItem { id: number; achievement: Achievement; }

const TONE = {
  normal: ['border-white/60', 'text-slate-300'],
  uncommon: ['border-emerald-400', 'text-emerald-300'],
  rare: ['border-amber-300', 'text-amber-300'],
  ultra: ['border-fuchsia-300', 'text-fuchsia-300'],
};

const AchievementToasts: React.FC<{ toasts: ToastItem[] }> = ({ toasts }) => (
  <div className="absolute right-3 z-[80] flex flex-col gap-1.5 items-end pointer-events-none" style={{ top: 'max(12px, env(safe-area-inset-top))' }}>
    {toasts.map((t, i) => {
      const [ring, text] = TONE[t.achievement.rarity];
      return (
        <div key={t.id} className={`toast-in relative overflow-hidden bg-[#170f3a] text-white border-2 ${ring} rounded-2xl pl-2.5 pr-4 py-2 flex items-center gap-2.5 max-w-[86vw]`} style={{ animationDelay: `${i * 0.1}s` }}>
          {t.achievement.rarity !== 'normal' && <span className={`card-shine absolute inset-0 ${t.achievement.rarity === 'ultra' ? 'is-ultra' : ''}`} />}
          <div className={`w-10 h-10 shrink-0 rounded-xl bg-[#0f0929] border-2 ${ring} flex items-center justify-center font-black text-base`}>{t.achievement.icon}</div>
          <div className="leading-tight min-w-0">
            <div className={`text-[10px] font-bold ${text}`}>実績解除・{RARITY_LABEL[t.achievement.rarity]}</div>
            <div className="text-[15px] font-black truncate">{t.achievement.title}</div>
            <div className="text-[11px] text-white/75 truncate">{t.achievement.description}</div>
          </div>
        </div>
      );
    })}
  </div>
);

export default AchievementToasts;
