import React from 'react';
import { Ending, RunStats, ScoreEntry } from '../types';
import { MODE_LABEL, DIFF_LABEL } from '../constants';
import { fmtSubs, fmtShort } from '../utils/economy';
import { STAGES } from '../utils/stages';
import { achievementById } from '../utils/achievements';
import { ENDINGS } from '../utils/endings';
import ShareBox from './ShareBox';
import { rankOf } from '../utils/shareCard';
import { Challenge } from '../utils/challenge';

interface Props {
  run: RunStats;
  revealT: number;            // 結果を出し始めてからの時間（ms）。順番に出す演出に使う
  ending: Ending | null;
  endingIsNew: boolean;
  isNewRecord: boolean;
  newlyIds: string[];
  highScores: ScoreEntry[];
  onTitle: () => void;
  onRetry: () => void;
  onBook: () => void;
  /** このプレイのズレ（中央値・ms。プラス＝遅い）。8 回以上ヒットしたときだけ */
  timing?: { ms: number; n: number } | null;
  onApplyTiming?: (ms: number) => void;
  /** ズレを自動で直す（設定）。直したぶんを結果に出す */
  autoTiming?: boolean;
  /** エンディングを何個見たか（シェア画像に出す） */
  endSeen: number;
  endTotal: number;
  /** 受け取った挑戦状 */
  vs?: Challenge | null;
  /** たどりついた場所（STAGES の番号） */
  stage: number;
  /** 助け舟：同じ条件で続けて届かなかった回数・いま応援モードか・助け舟を選んだとき */
  failStreak?: number;
  assist?: boolean;
  onHelp?: (k: 'assist' | 'easy') => void;
}

/** 結果画面（登録者のカウントアップ・ランク・実績・ランキング・共有） */
const ResultScreen: React.FC<Props> = ({ run, revealT, ending, endingIsNew, isNewRecord, newlyIds, highScores, onTitle, onRetry, onBook, timing: timingNow, onApplyTiming, autoTiming, endSeen, endTotal, vs, stage, failStreak = 0, assist, onHelp }) => {
    const [applied, setApplied] = React.useState(false);
    // 補正するとズレの記録が消えるので、最初の値を覚えておく
    const [timing] = React.useState(timingNow);
    const [autoMs, setAutoMs] = React.useState(0);
    React.useEffect(() => {
      // 自動で直す：12 回以上当てて 15ms 以上ずれていたら、ずれの 7 割を次から補正（いっぺんに直しすぎない）
      if (!autoTiming || !timing || !onApplyTiming || timing.n < 12 || Math.abs(timing.ms) <= 15) return;
      const ms = Math.round(timing.ms * 0.7);
      onApplyTiming(ms); setApplied(true); setAutoMs(ms);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const show = (ms: number) => revealT >= ms;
    const countK = Math.min(1, Math.max(0, (revealT - 900) / 1500));
    const shownSubs = Math.round(run.subs * (1 - Math.pow(1 - countK, 3)));
    const ratio = run.subs / run.quota;
    const rank = rankOf(run);
    const RANK_C: Record<string, string> = { S: '#ffd24a', A: '#ff3f9b', B: '#1f9dff', C: '#7a6bb8', D: '#6b6685' };
    const newly = newlyIds.map((id) => achievementById(id)).filter(Boolean);
    const barK = show(900) ? Math.min(1, ratio) * (1 - Math.pow(1 - countK, 3)) : 0;
    const next = STAGES[stage + 1];
    const head = run.ban ? 'BAN' : run.cutoff ? '配信終了' : run.cleared ? 'ノルマ達成！' : 'ノルマ未達…';
    const Stat = ({ k, v, at }: { k: string; v: React.ReactNode; at: number }) => (
      <div className="bg-[#2a1d5c] rounded-xl px-3 py-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-bold text-white/75 whitespace-nowrap">{k}</span><span className="font-black text-white text-sm tabular-nums whitespace-nowrap">{show(at) ? v : '-'}</span>
      </div>
    );
    const panel = 'bg-[#170f3a]/95 rounded-[1.5rem] border border-white/20 p-4 text-left';
    return (
      <div className="w-full h-full overflow-y-auto relative z-20 text-white">
        <div className="min-h-full flex flex-col items-center w-full max-w-4xl mx-auto px-3 md:px-4 pt-[max(18px,env(safe-area-inset-top))]">
          {/* 結果のひとこと */}
          <h2 className="animate-impact font-black text-[2.9rem] md:text-7xl leading-none whitespace-nowrap" style={{ color: run.cleared ? '#ffe14d' : run.ban ? '#ff6b6b' : '#ffffff', WebkitTextStroke: '12px #2a1060', paintOrder: 'stroke fill' }}>{head}</h2>

          {/* 登録者・ランク */}
          <div className="relative w-full max-w-md md:max-w-2xl mt-4 bg-[#170f3a]/95 rounded-[1.75rem] border-[3px] border-white px-4 pt-3 pb-4">
            {isNewRecord && show(2600) && (
              <div className="stamp-in absolute -top-4 left-4 bg-[#ffd24a] text-[#b3121f] font-black text-sm px-3 py-0.5 rounded-lg border-2 border-white">自己ベスト！</div>
            )}
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-xs font-black text-white/80">チャンネル登録者数</div>
                <div className="font-black tabular-nums leading-none mt-1 text-[2.9rem] md:text-7xl whitespace-nowrap">{fmtSubs(show(900) ? shownSubs : 0)}<span className="text-xl md:text-3xl ml-0.5">人</span></div>
              </div>
              <div className="w-[92px] h-[92px] md:w-32 md:h-32 shrink-0 flex items-center justify-center">
                {show(2400) ? (
                  <div className="stamp-in w-full h-full rounded-full border-[5px] border-white flex flex-col items-center justify-center" style={{ background: RANK_C[rank] }}>
                    <span className="text-[10px] md:text-xs font-black leading-none">ランク</span>
                    <span className="text-6xl md:text-8xl font-black leading-[0.95]" style={{ WebkitTextStroke: '6px rgba(26,17,64,0.55)', paintOrder: 'stroke fill' }}>{rank}</span>
                  </div>
                ) : <div className="w-full h-full rounded-full border-[5px] border-dashed border-white/25" />}
              </div>
            </div>
            <div className="relative h-6 rounded-full bg-black/45 overflow-hidden mt-2">
              <div className={`absolute inset-0 origin-left ${run.cleared ? 'bg-gradient-to-r from-[#ff3f9b] to-[#ffd24a]' : 'bg-[#ff3f9b]'}`} style={{ transform: `scaleX(${barK})` }} />
              <div className="absolute inset-0 px-3 flex items-center justify-between text-xs font-black"><span>ノルマ {fmtShort(run.quota)}人</span><span className="tabular-nums">{ratio >= 1 ? `${ratio.toFixed(1)}倍` : `${Math.floor(ratio * 100)}%`}</span></div>
            </div>
            {/* たどりついた場所 */}
            {show(2100) && (
              <div className="mt-3 flex items-center gap-2">
                <div className="flex -space-x-1.5">
                  {STAGES.map((g, i) => (
                    <span key={g.id} className={`rounded-full border-2 bg-cover bg-center ${i === stage ? 'w-10 h-10 border-[#ffe14d] z-10' : i < stage ? 'w-8 h-8 border-white self-center' : 'w-8 h-8 border-white/30 self-center grayscale opacity-40'}`}
                      style={{ backgroundImage: `url("${new URL(`stage/${g.id}t.webp`, document.baseURI).href}")` }} />
                  ))}
                </div>
                <div className="min-w-0 leading-tight ml-1">
                  <div className="font-black text-[13px] leading-tight">{STAGES[stage].name}<span className="hidden sm:inline text-[11px] text-white/80">まで出世</span></div>
                  <div className="text-[11px] font-bold text-white/75 truncate">{next ? `${fmtShort(next.subs)}人で ${next.name}` : 'いちばん上までたどりついた！'}</div>
                </div>
              </div>
            )}
          </div>

          {ending && show(600) && (
            <div className="animate-impact w-full max-w-md md:max-w-2xl mt-3 bg-white text-[#1a1140] rounded-2xl px-4 py-2.5 flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-black text-[#7a3fd0]">エンディング No.{String(ending.no).padStart(2, '0')}</div>
                <div className="font-black text-xl leading-tight">{ending.title}</div>
                <div className="text-xs font-bold text-[#4a3d78] mt-0.5">{ending.oneLiner.replace(/^（|）$/g, '')}</div>
              </div>
              {endingIsNew && <span className="shrink-0 bg-[#ff3f9b] text-white font-black px-3 py-1.5 rounded-xl text-sm -rotate-6">初めて！</span>}
            </div>
          )}

          {/* 助け舟：1 回目の失敗ではコツを 1 つだけ、2 回つづけて届かなかったら応援モード・かんたんをすすめる */}
          {!run.cleared && run.hits > 0 && show(2500) && (() => {
            const tip = run.fuels > 0 ? '炎上は、まん中に出る「やること」を見てから。カウントのあと1拍おいて始まります'
              : run.misses > run.notesTotal * 0.25 ? '丸をぜんぶ追わず、曲の手拍子に合わせて押すと当たりやすくなります'
              : timing && Math.abs(timing.ms) > 40 ? `押すのが全体に${timing.ms > 0 ? 'おそめ' : 'はやめ'}。せっていの「タイミング」で合わせるとぐっと楽になります`
              : '終わりに近いほど登録者がどっと増えます。ラストの12秒が勝負！';
            return (
              <div className="animate-[pop_0.3s] mt-3 w-full max-w-md md:max-w-2xl rounded-2xl bg-[#0f4a63] border-2 border-[#6fe0ff] px-4 py-3">
                <div className="font-black text-[15px]">{failStreak >= 2 && !assist ? 'きあきあの助け舟' : 'つぎのコツ'}</div>
                <div className="text-xs font-bold text-white/90 leading-relaxed mt-0.5">{failStreak >= 2 && !assist ? '応援モードなら、判定が広くなって、視聴者も減りにくくなります（クリアしたら外れます）' : tip}</div>
                {failStreak >= 2 && onHelp && (
                  <div className="flex gap-2 mt-2">
                    {!assist && <button onClick={() => onHelp('assist')} className="flex-1 min-h-[46px] rounded-xl bg-[#ffd24a] text-[#1a1140] font-black text-sm active:scale-95 transition-transform">応援モードで遊ぶ</button>}
                    {run.difficulty !== 'easy' && <button onClick={() => onHelp('easy')} className="flex-1 min-h-[46px] rounded-xl bg-emerald-400 text-[#08281c] font-black text-sm active:scale-95 transition-transform">「かんたん」で遊ぶ</button>}
                  </div>
                )}
              </div>
            );
          })()}

          {vs && show(2500) && (() => {
            const win = run.subs > vs.s, draw = run.subs === vs.s, same = vs.m === run.mode && vs.d === run.difficulty;
            return (
              <div className={`animate-[pop_0.3s] mt-3 w-full max-w-md md:max-w-2xl rounded-2xl border-[3px] border-white px-4 py-3 ${win ? 'bg-[#d11f3a]' : draw ? 'bg-[#b86a00]' : 'bg-[#3d3170]'}`}>
                <div className="text-xs font-bold text-white/90">{vs.n || 'だれか'}からの挑戦状（{fmtSubs(vs.s)}人・ランク{vs.r}）</div>
                <div className="font-black text-2xl md:text-3xl leading-tight">{win ? '勝利！' : draw ? '引き分け' : '敗北…'}
                  <span className="text-base md:text-lg ml-2">{win ? `+${fmtSubs(run.subs - vs.s)}人` : draw ? 'まったく同じ！' : `あと${fmtSubs(vs.s - run.subs)}人`}</span></div>
                {!same && <div className="text-[11px] font-bold text-white/85 mt-0.5">相手は{MODE_LABEL[vs.m]}・{DIFF_LABEL[vs.d]}なので参考記録</div>}
                <div className="text-xs font-bold text-white/95 mt-1">{win ? '勝ったことを伝えて、挑戦状を送り返そう' : 'もういちどで、リベンジしよう'}</div>
              </div>
            );
          })()}

          <div className="grid md:grid-cols-2 gap-3 w-full max-w-md md:max-w-2xl mt-3">
            <div className={panel}>
              <div className="grid grid-cols-3 gap-1.5">
                {([['PERFECT', run.perfect, '#ffe14d'], ['GREAT', run.great, '#ff7ac2'], ['GOOD', run.good, '#6fe0ff']] as [string, number, string][]).map(([k, v, c]) => (
                  <div key={k} className="bg-[#2a1d5c] rounded-xl py-1.5 text-center">
                    <div className="text-[11px] font-black" style={{ color: c }}>{k}</div>
                    <div className="font-black text-2xl tabular-nums leading-tight">{show(1300) ? v : '-'}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-1.5">
                <Stat at={1500} k="最大コンボ" v={run.maxCombo} />
                <Stat at={1500} k="ミス" v={run.misses} />
                <Stat at={1650} k="空振り" v={run.extras} />
                <Stat at={1650} k="バズ" v={`${run.buzzes}回`} />
                <Stat at={1800} k="鎮火" v={`${run.burnsKept}/${run.burnsTotal}`} />
                <Stat at={1800} k="火に油" v={`${run.fuels}回`} />
                <Stat at={1950} k="伸ばし" v={`${run.holdsOk}/${run.holdsTotal}`} />
                <Stat at={1950} k="強弱" v={`${run.powerOk}/${run.powerTotal}`} />
              </div>
              {timing && show(2300) && (
                <div className="mt-2 flex items-center justify-between gap-2 bg-black/30 rounded-xl px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-white/75">押すタイミング</div>
                    <div className={`font-black text-sm ${Math.abs(timing.ms) <= 15 ? 'text-emerald-300' : 'text-[#ffb35c]'}`}>{Math.abs(timing.ms) <= 15 ? 'ぴったり合っています' : timing.ms > 0 ? `平均 ${timing.ms}ms おそい` : `平均 ${-timing.ms}ms はやい`}</div>
                    {autoMs !== 0 && <div className="text-[11px] text-emerald-200 leading-snug">次から自動で {Math.abs(autoMs)}ms ぶん合わせます</div>}
                  </div>
                  {Math.abs(timing.ms) > 15 && onApplyTiming && !autoMs && (
                    <button disabled={applied} onClick={() => { onApplyTiming(timing.ms); setApplied(true); }}
                      className="shrink-0 px-3 py-2 rounded-xl bg-sky-500 text-white text-xs font-black disabled:bg-emerald-600 active:scale-95 transition-transform">{applied ? '直しました' : 'ズレを直す'}</button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {newly.length > 0 && show(2800) && (
                <div className={`${panel} animate-[pop_0.3s]`}>
                  <div className="font-black mb-2">新しい実績 {newly.length}つ</div>
                  <ul className="flex flex-col gap-1.5">
                    {newly.map((a) => (
                      <li key={a!.id} className="flex items-center gap-2.5">
                        <span className="w-9 h-9 shrink-0 rounded-lg bg-[#ffd24a] text-[#1a1140] text-sm font-black flex items-center justify-center">{a!.icon}</span>
                        <span className="min-w-0"><span className="block font-black text-sm truncate">{a!.title}</span><span className="block text-[11px] text-white/75 truncate">{a!.description}</span></span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className={panel}>
                <div className="font-black mb-2">ランキング<span className="text-[11px] text-white/75 ml-2">{MODE_LABEL[run.mode]}・{DIFF_LABEL[run.difficulty]}</span></div>
                <ul className="flex flex-col gap-1">
                  {highScores.map((e, i) => (
                    <li key={i} className={`flex items-center gap-2 px-3 py-1.5 rounded-xl ${i === 0 ? 'bg-[#ffd24a] text-[#1a1140]' : 'bg-[#2a1d5c]'}`}>
                      <span className="font-black text-sm w-5">{i + 1}</span><span className="font-black tabular-nums">{fmtSubs(e.score)}人</span>
                      <span className={`text-[11px] font-bold truncate ml-auto ${i === 0 ? 'text-[#4a3d10]' : 'text-white/70'}`}>{ENDINGS.find((x) => x.id === e.endingId)?.title ?? ''}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
          {show(2400) && <ShareBox run={run} ending={ending} rank={rank} endSeen={endSeen} endTotal={endTotal} vs={vs} />}

          {/* 次へ進むボタン：下にくっつけて、いつでも押せるように（結果が長くてもスクロールしなくていい） */}
          <div className="sticky bottom-0 z-30 mt-auto w-[calc(100%+24px)] -mx-3 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-8"
            style={{ background: 'linear-gradient(to bottom, rgba(14,8,38,0), rgba(14,8,38,0.96) 38%)' }}>
            <div className="max-w-md mx-auto flex items-center gap-2">
              <button onClick={onTitle} className="shrink-0 bg-[#3a2c78] font-black px-4 h-14 rounded-2xl text-sm active:scale-95 transition-transform">タイトル</button>
              <button onClick={onRetry} className="relative flex-1 h-14 active:translate-y-1 transition-transform">
                <span className="absolute inset-0 rounded-2xl bg-[#8d1450] translate-y-1.5" />
                <span className="absolute inset-0 rounded-2xl bg-[#ff3f9b] border-[3px] border-white text-2xl font-black flex items-center justify-center">もういちど</span>
              </button>
              <button onClick={() => document.getElementById('na-share')?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="shrink-0 bg-white text-[#1a1140] font-black px-4 h-14 rounded-2xl text-sm active:scale-95 transition-transform">シェア</button>
              <button onClick={onBook} className="shrink-0 hidden sm:block bg-[#3a2c78] font-black px-4 h-14 rounded-2xl text-sm active:scale-95 transition-transform">ずかん</button>
            </div>
          </div>
        </div>
      </div>
    );
  };

export default ResultScreen;
