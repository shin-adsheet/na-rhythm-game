import React, { useState } from 'react';
import { ACHIEVEMENTS } from '../utils/achievements';
import { ENDINGS } from '../utils/endings';
import { ITEMS, ITEM_COLOR } from '../utils/items';
import { RARITY_LABEL } from '../utils/naEffects';
import { AchievementGroup, Ending, Rarity } from '../types';

interface Props {
  unlocked: Record<string, number>;
  seenEndings: Record<string, number>;
  itemsSeen: string[];
  tab?: BookTab;
  /** 見たことのあるエンディングを、もう一度見る */
  onReplay: (e: Ending) => void;
  onClose: () => void;
}

export type BookTab = 'endings' | 'achievements' | 'items';

/** レア度の色（文字・ふち）。色だけに頼らないよう、レア度の名前もいつも書く */
const TONE: Record<Rarity, { text: string; ring: string; bg: string }> = {
  normal: { text: 'text-slate-300', ring: 'border-white/30', bg: 'bg-[#2a1c63]' },
  uncommon: { text: 'text-emerald-300', ring: 'border-emerald-400', bg: 'bg-[#123f4a]' },
  rare: { text: 'text-amber-300', ring: 'border-amber-300', bg: 'bg-[#4d3312]' },
  ultra: { text: 'text-fuchsia-300', ring: 'border-fuchsia-300', bg: 'bg-[#4a1a6b]' },
};
const GROUPS: AchievementGroup[] = ['盾', 'クリア', 'うまさ', '炎上', 'バズ', 'special', 'エンディング', 'おまけ'];
const KIND: Record<string, string> = { clear: 'クリア', fail: '未クリア', bad: 'バッド', secret: 'シークレット' };
export const endingStill = (id: string) => new URL(`stage/e_${id}.webp`, document.baseURI).href;

const CollectionBook: React.FC<Props> = ({ unlocked, seenEndings, itemsSeen, tab: tab0 = 'endings', onReplay, onClose }) => {
  const [tab, setTab] = useState<BookTab>(tab0);
  const aCount = ACHIEVEMENTS.filter((a) => unlocked[a.id]).length;
  const eCount = ENDINGS.filter((e) => seenEndings[e.id]).length;
  const iCount = ITEMS.filter((i) => itemsSeen.includes(i.id)).length;
  const fmt = (ts: number) => new Date(ts).toLocaleDateString('ja-JP');
  const TABS: [BookTab, string, number, number][] = [
    ['endings', 'エンディング', eCount, ENDINGS.length],
    ['achievements', '実績', aCount, ACHIEVEMENTS.length],
    ['items', 'special「な」', iCount, ITEMS.length],
  ];

  return (
    <div className="fixed inset-0 z-[90] bg-[#0c0722]/75 flex items-end md:items-center justify-center" onClick={onClose}>
      <div className="sheet-in w-full max-w-3xl h-[92%] md:h-[88%] flex flex-col bg-[#170f3a] text-white rounded-t-[1.75rem] md:rounded-[1.75rem] md:border-[3px] md:border-white overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="shrink-0 flex items-center justify-between pl-5 pr-4 pt-4 pb-3">
          <h2 className="text-2xl font-black">ずかん</h2>
          <button data-sfx="ui_close" onClick={onClose} className="bg-white text-[#1a1140] font-black text-sm rounded-full px-5 py-2.5 active:scale-95 transition-transform">とじる</button>
        </div>
        <div className="shrink-0 grid grid-cols-3 gap-1.5 px-4 pb-3">
          {TABS.map(([t, label, n, all]) => (
            <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t} className={`rounded-xl px-1 pt-2 pb-2 text-center active:scale-95 transition-transform ${tab === t ? 'bg-[#ff3f9b] text-white' : 'bg-[#2a1c63] text-white/75'}`}>
              <span className="block font-black text-[13px] md:text-base leading-tight">{label}</span>
              <span className="block text-[11px] md:text-xs font-bold tabular-nums mt-0.5">{n} / {all}</span>
              <span className="block mx-2 mt-1 h-1 rounded-full bg-black/35 overflow-hidden"><span className="block h-full bg-[#ffe14d] rounded-full" style={{ width: `${(n / all) * 100}%` }} /></span>
            </button>
          ))}
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 pb-[max(20px,env(safe-area-inset-bottom))] flex-1">
          {tab === 'endings' && (
            <>
              <p className="text-xs text-white/75 mb-2">見たエンディングは、絵を押すともう一度見られます</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {ENDINGS.map((e) => {
                  const seen = !!seenEndings[e.id];
                  const secret = e.kind === 'secret' && !seen;
                  const T = TONE[e.rarity];
                  return (
                    <button key={e.id} disabled={!seen} onClick={() => onReplay(e)} data-sfx="ui_start"
                      className={`relative flex flex-col items-stretch justify-start text-left rounded-2xl border-2 overflow-hidden bg-[#0f0929] ${seen ? `${T.ring} active:scale-[0.97] transition-transform` : 'border-white/15'}`}>
                      <span className="relative block w-full aspect-video overflow-hidden bg-[#0b0620]">
                        {!secret && <img src={endingStill(e.id)} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover" style={seen ? undefined : { filter: 'blur(6px) brightness(0.6) saturate(0.5)', transform: 'scale(1.12)' }} />}
                        {seen && e.rarity !== 'normal' && <span className={`card-shine absolute inset-0 ${e.rarity === 'ultra' ? 'is-ultra' : ''}`} />}
                        {!seen && <span className="absolute inset-0 flex items-center justify-center text-4xl font-black text-white/60">？</span>}
                      </span>
                      <span className="block px-2.5 pt-1.5 pb-2.5">
                        <span className={`block text-[10px] font-bold ${T.text}`}>No.{String(e.no).padStart(2, '0')}・{RARITY_LABEL[e.rarity]}・{KIND[e.kind]}</span>
                        <span className={`block font-black text-sm leading-snug ${seen ? '' : 'text-white/60'}`}>{seen ? e.title : '？？？エンド'}</span>
                        <span className="block text-[11px] text-white/75 leading-snug mt-0.5">{secret ? '条件はひみつ' : e.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {tab === 'achievements' && (
            <div className="flex flex-col gap-4">
              {GROUPS.map((g) => {
                const list = ACHIEVEMENTS.filter((a) => a.group === g);
                return (
                  <section key={g}>
                    <h3 className="font-black text-base mb-1.5 flex items-baseline gap-2">{g}<span className="text-xs text-white/70 tabular-nums">{list.filter((a) => unlocked[a.id]).length} / {list.length}</span></h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {list.map((a) => {
                        const done = !!unlocked[a.id];
                        const hidden = a.secret && !done;
                        const T = TONE[a.rarity];
                        return (
                          <div key={a.id} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${done ? T.bg : 'bg-[#211752]'}`}>
                            <div className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center font-black text-lg border-2 ${done ? `bg-[#0f0929] text-white ${T.ring}` : 'bg-[#150d38] text-white/40 border-white/15'}`}>{hidden ? '？' : a.icon}</div>
                            <div className="flex-1 min-w-0">
                              <div className={`font-black leading-snug ${done ? '' : 'text-white/65'}`}>{hidden ? '？？？' : a.title}</div>
                              <div className="text-xs text-white/75 leading-snug">{hidden ? '条件はひみつ' : a.description}</div>
                              <div className={`text-[10px] font-bold mt-0.5 ${T.text}`}>{RARITY_LABEL[a.rarity]}{done ? `・${fmt(unlocked[a.id])} 解除` : ''}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          {tab === 'items' && (
            <>
              <p className="text-xs text-white/75 mb-2">プレイ中に飛んでくる虹色の「な」を押すと、どれかが起きます</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {ITEMS.map((it) => {
                  const seen = itemsSeen.includes(it.id);
                  return (
                    <div key={it.id} className={`rounded-2xl px-3 py-2.5 flex items-center gap-3 ${seen ? 'bg-[#2a1c63]' : 'bg-[#211752]'}`}>
                      <div className={`w-11 h-11 shrink-0 rounded-full text-white font-black text-xl flex items-center justify-center border-2 ${seen ? `bg-gradient-to-br ${ITEM_COLOR[it.kind]} border-white` : 'bg-[#150d38] text-white/40 border-white/15'}`}>{seen ? 'な' : '？'}</div>
                      <div className="min-w-0">
                        <div className={`font-black leading-snug ${seen ? '' : 'text-white/65'}`}>{seen ? it.name : '？？？'}<span className={`ml-1.5 text-[10px] font-bold ${it.kind === 'good' ? 'text-emerald-300' : it.kind === 'bad' ? 'text-red-300' : 'text-fuchsia-300'}`}>{it.kind === 'good' ? '得' : it.kind === 'bad' ? '損' : 'カオス'}</span></div>
                        <div className="text-xs text-white/75 leading-snug">{seen ? it.desc : 'まだ起きていない'}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CollectionBook;
