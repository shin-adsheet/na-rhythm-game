/**
 * 登録者数のインフレ
 * 1回のヒットで増える人数 = 曲の進み具合で膨らむ基本値 × 判定 × コンボ倍率 × 視聴者倍率 × バズ
 * → 前半で作ったコンボと視聴者が、後半の大インフレで効いてくる。
 */
import { GameMode, Difficulty } from '../types';
import { weightAt, sumWeight } from './chart';

export type Judge = 'perfect' | 'great' | 'good';

/** 曲の t 秒目の基本値（指数で膨らむ。19 秒ごとに 10 倍） */
export const baseAt = (t: number) => weightAt(t);
/**
 * 1 音符あたりの増え方：譜面ぜんぶの重みの合計が、ノルマの何倍になるか。音符の数がちがっても（むずかしさ・してみた動画）、届きやすさがそろう。
 * 数字はシミュレーション（はじめて・ふつう・うまい の 3 人）で決めた。めやす：ふつうの腕前の人のクリア率が かんたん 9 割以上・ふつう 8 割・むずかしい 半分
 */
const REACH: Record<GameMode, Record<Difficulty, number>> = {
  '10s': { easy: 0.8, normal: 0.8, hard: 0.62 },
  '30s': { easy: 0.9, normal: 0.9, hard: 0.7 },
  'FULL': { easy: 0.85, normal: 0.85, hard: 0.72 },
};
/** 譜面ができあがったあと（してみた動画の音符に入れかえたあと）に、増え方と視聴者・コンボの大きさを決める */
export function tuneChart(ch: { notes: { t: number }[]; gainMul: number; viewerMul: number; comboFull: number; endT: number; firstT: number }, mode: GameMode, d: Difficulty) {
  const n = Math.max(1, ch.notes.length), sec = Math.max(1, ch.endT - ch.firstT);
  ch.gainMul = (QUOTA[mode] * REACH[mode][d]) / Math.max(1e-9, sumWeight(ch.notes));
  // 1 秒に 3 個を基準に、音符が少ないほど 1 個で増える視聴者を多く
  ch.viewerMul = Math.min(2.2, Math.max(0.8, Math.sqrt(3 / (n / sec))));
  ch.comboFull = Math.max(8, Math.min(40, Math.round(n * 0.22)));
}

export const JUDGE_MUL: Record<Judge, number> = { perfect: 1, great: 0.7, good: 0.4 };
/** コンボ倍率：最大 2 倍。何コンボで最大になるかは譜面の音符の数で変わる */
export const comboMul = (combo: number, full = 60) => 1 + Math.min(combo, full) / full;
export const viewerMul = (v: number) => 0.4 + v / 100;                           // 0.4〜1.4 倍

export function gainFor(t: number, j: Judge, combo: number, viewers: number, extraMul = 1, comboFull = 60) {
  return baseAt(t) * JUDGE_MUL[j] * comboMul(combo, comboFull) * viewerMul(viewers) * extraMul;
}

/** 視聴者ゲージの増減 */
export const VIEWERS = {
  start: 60,
  hit: { perfect: 2.5, great: 1.8, good: 1 } as Record<Judge, number>,
  calmed: 12,       // 炎上をのりきって鎮火
  buzzReset: 45,    // 満員でバズったあと（バズ中は視聴者が増えない）
  rescue: 45,       // 0 になりかけて、きあきあに助けてもらったあと
};   // 減り方（のがした・空振り・火に油）は、むずかしさごと（difficulty.ts）
/** 炎上中に声を出した回数（区間ごとに1回まで数える）がこの数で BAN */
export const BAN_STRIKES = 3;
/** バズ（視聴者満員）の長さ：8分音符の数 */
export const BUZZ_EIGHTHS = 24;

/** モードごとのノルマ（登録者数） */
export const QUOTA: Record<GameMode, number> = {
  '10s': 10_000,
  '30s': 100_000,
  'FULL': 10_000_000,
};

/** 登録者の節目と、その時のできごと（カットイン） */
export interface Milestone { subs: number; title: string; sub: string; shield?: string; event: CutInEvent }
export type CutInEvent = 'sing' | 'game' | 'collab' | 'asmr' | 'live' | 'world' | 'burn' | 'ban';
export const MILESTONES: Milestone[] = [
  { subs: 1_000, title: '歌ってみたをした', sub: '登録者 1000人', event: 'sing' },
  { subs: 10_000, title: 'ゲーム実況をした', sub: '登録者 1万人　収益化', event: 'game' },
  { subs: 100_000, title: 'コラボした', sub: '登録者 10万人　銀の盾', shield: '銀', event: 'collab' },
  { subs: 1_000_000, title: 'ASMRをした', sub: '登録者 100万人　金の盾', shield: '金', event: 'asmr' },
  { subs: 10_000_000, title: 'ワンマンライブをした', sub: '登録者 1000万人　ダイヤの盾', shield: 'ダイヤ', event: 'live' },
  { subs: 100_000_000, title: '世界進出した', sub: '登録者 1億人　前人未到', shield: '赤', event: 'world' },
];

/** 日本式の単位で短く（12.3万人 / 4.56億人） */
export function fmtSubs(n: number) {
  n = Math.max(0, Math.floor(n));
  if (n < 10_000) return n.toLocaleString('ja-JP');
  if (n < 100_000_000) {
    const v = n / 10_000;
    return (v < 100 ? v.toFixed(1) : Math.floor(v).toLocaleString('ja-JP')) + '万';
  }
  const v = n / 100_000_000;
  return (v < 100 ? v.toFixed(2) : Math.floor(v).toLocaleString('ja-JP')) + '億';
}

/** きりのいい数（ノルマなど）を短く：10万・1000万・1億 */
export function fmtShort(n: number) {
  if (n >= 100_000_000) return `${+(n / 100_000_000).toFixed(2)}億`;
  if (n >= 10_000) return `${+(n / 10_000).toFixed(1)}万`;
  return String(n);
}
