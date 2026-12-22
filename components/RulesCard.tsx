import React from 'react';
import { GameMode, Difficulty } from '../types';
import { MODE_LABEL, DIFF_LABEL } from '../constants';
import { QUOTA, fmtShort, BAN_STRIKES } from '../utils/economy';

interface Props {
  mode: GameMode;
  difficulty: Difficulty;
  input: 'mic' | 'tap';
  ready: boolean;          // 曲の読み込みが終わったか
  offsetMs: number | null;
  skip: boolean;
  onSkipChange: (v: boolean) => void;
  onStart: () => void;
  onCalibrate: () => void;
  onBack: () => void;
  onInputChange?: (m: 'mic' | 'tap') => void;   // あそびかたの切り替え（なければ出さない）
}

/** 説明の 1 枚（左に絵、右にタイトルと 1 行） */
const Tile: React.FC<{ color: string; title: string; line: string; children: React.ReactNode }> = ({ color, title, line, children }) => (
  <div className="flex items-center gap-3 bg-[#2a1d5c] rounded-2xl p-2 pr-3">
    <div className="shrink-0 w-16 h-14 rounded-xl flex items-center justify-center" style={{ background: color }}>{children}</div>
    <div className="min-w-0">
      <div className="font-black text-white text-[15px] leading-snug">{title}</div>
      <div className="text-xs text-white/80 leading-snug mt-0.5">{line}</div>
    </div>
  </div>
);

/** ゲーム開始前の説明（判定・炎上・視聴者ゲージ） */
const RulesCard: React.FC<Props> = ({ mode, difficulty, input, ready, offsetMs, skip, onSkipChange, onStart, onCalibrate, onBack, onInputChange }) => {
  const quota = QUOTA[mode], mic = input === 'mic';
  return (
    <div className="w-full h-full overflow-y-auto relative z-30 text-white">
      <div className="min-h-full flex items-center justify-center p-3 md:p-4">
        <div className="rules-in bg-[#170f3a] rounded-[1.75rem] border-[3px] border-white shadow-2xl w-full max-w-lg p-4 md:p-6 flex flex-col gap-3">
          <div className="text-center">
            <div className="text-xs font-black text-white/75">{MODE_LABEL[mode]}・{DIFF_LABEL[difficulty]}</div>
            <div className="text-2xl md:text-3xl font-black mt-0.5">登録者 <span className="text-[#ffe14d] text-4xl md:text-5xl">{fmtShort(quota)}人</span> をめざせ</div>
          </div>

          {/* 1 つずつ、左に絵・右に短い説明（読まなくても絵で分かるように） */}
          <div className="grid gap-2">
            <Tile color="#3a1a6e" title={`丸が輪に重なったら${mic ? '「な」と言う' : isTouch() ? 'タップ' : '押す'}`} line={mic ? 'マイクは声が出たかだけを見ます。1つに1回だけ' : 'ぴったりほど高得点。何もない所で押すと視聴者が減る'}>
              <span className="relative w-12 h-12 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full border-[3px] border-white rules-ring" />
                <span className="w-9 h-9 rounded-full bg-[#ff3f9b] border-[3px] border-white text-white text-sm font-black flex items-center justify-center">な</span>
              </span>
            </Tile>
            <Tile color="#6b3410" title="ギザギザと、しっぽ" line={mic ? 'ギザギザ＝大声。しっぽ＝「なーー」と伸ばす' : `ギザギザ＝${isTouch() ? '2本指で同時' : '2つのキーを同時'}。しっぽ＝押し続ける`}>
              <span className="flex items-center gap-1">
                <span className="w-7 h-7 bg-[#ff9a2e] text-white text-[11px] font-black flex items-center justify-center" style={{ clipPath: 'polygon(50% 0,61% 16%,79% 9%,81% 28%,100% 35%,87% 50%,100% 65%,81% 72%,79% 91%,61% 84%,50% 100%,39% 84%,21% 91%,19% 72%,0 65%,13% 50%,0 35%,19% 28%,21% 9%,39% 16%)' }}>な</span>
                <span className="flex items-center"><span className="w-5 h-5 rounded-full bg-emerald-500 border-2 border-white text-white text-[8px] font-black flex items-center justify-center">な</span><span className="w-3.5 h-2 rounded-r-full bg-emerald-300 -ml-0.5" /></span>
              </span>
            </Tile>
            {mode !== '10s' && (
              <Tile color="#b3121f" title={mic ? '炎上したら、黙る' : '炎上したら、対応する'} line={mic ? `赤い帯のあいだは声を出さない。${BAN_STRIKES}回失敗でBAN` : `やり方は直前にまん中へ出ます。${BAN_STRIKES}回失敗でBAN`}>
                <span className="text-white text-sm font-black leading-tight text-center">炎上<br />！</span>
              </Tile>
            )}
            <Tile color="#0f4a63" title="右上の視聴者を0にしない" line="0で配信終了。満タンでバズって、登録者2倍">
              <span className="w-12 h-3 rounded-full bg-black/40 overflow-hidden"><span className="block h-full w-3/4 bg-amber-300 rounded-full" /></span>
            </Tile>
          </div>
          <div className="text-xs font-bold text-white/85 text-center">登録者が増えると、配信する場所がどんどん大きくなる</div>

          {onInputChange && (
            <div className="grid grid-cols-2 gap-1 bg-black/35 rounded-2xl p-1">
              {(['tap', 'mic'] as const).map((m) => (
                <button key={m} onClick={() => onInputChange(m)}
                  className={`py-2 rounded-xl text-sm font-black ${input === m ? 'bg-white text-[#1a1140]' : 'text-white/75'}`}>
                  {m === 'tap' ? (isTouch() ? 'タップで「な」' : 'キー・タップで「な」') : '声で「な」'}
                </button>
              ))}
            </div>
          )}

          <div className="sticky bottom-0 z-10 flex gap-2 -mx-1 pt-1">
            <button onClick={onBack} className="w-24 sm:w-28 shrink-0 h-14 rounded-2xl font-black text-white bg-[#3a2c78] active:scale-95 transition-transform">もどる</button>
            <button onClick={onStart} disabled={!ready} className="relative flex-1 h-14 active:translate-y-1 transition-transform disabled:opacity-70">
              <span className="absolute inset-0 rounded-2xl bg-[#8d1450] translate-y-1.5" />
              <span className="absolute inset-0 rounded-2xl bg-[#ff3f9b] border-[3px] border-white font-black text-2xl flex items-center justify-center">{ready ? 'はじめる' : '曲を読み込み中…'}</span>
            </button>
          </div>
          <div className="flex items-center justify-between gap-3 text-xs font-bold text-white/80 mt-1">
            <label className="flex items-center gap-2" htmlFor="skip-rules">
              <input id="skip-rules" type="checkbox" className="w-4 h-4 accent-pink-500" checked={skip} onChange={(e) => onSkipChange(e.target.checked)} />次から出さない
            </label>
            <button onClick={onCalibrate} className="underline underline-offset-4">タイミングを合わせる{offsetMs == null ? '' : `（いま ${offsetMs}ms）`}</button>
          </div>
        </div>
      </div>
    </div>
  );
};
const isTouch = () => typeof window !== 'undefined' && window.innerWidth < 768;

export default RulesCard;
