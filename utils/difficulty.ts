/**
 * むずかしさごとの決まり（判定の幅・失敗したときの減り方・助け舟）。数字を直すときはここだけ見ればよい。
 * クリア率のめやす（ふつうの腕前の人）：かんたん 9 割以上・ふつう 8 割くらい・むずかしい 半分くらい。
 * シミュレーション（はじめて／ふつう／うまい の 3 人）で確かめて決めた。
 */
import type { Difficulty } from '../types';

export interface DiffRule {
  /** PERFECT・GREAT・GOOD の幅（秒。前後どちらも） */
  win: [number, number, number];
  /** してみた動画（見てまねする）の幅の倍率 */
  heavenWin: number;
  /** 視聴者の減り（のがした・何もない所で押した・火に油） */
  miss: number; extra: number; fuel: number;
  /** 火に油で減る登録者の割合 */
  fuelLoss: number;
  /** のがしたとき、登録者の倍率のもと（ノリ）がどれだけ残るか。0 なら最初から */
  comboKeep: number;
  /** 何もない所で押したらコンボが切れるか */
  extraBreaks: boolean;
  /** 炎上の失敗 3 回で BAN になるか */
  ban: boolean;
  /** 視聴者が 0 になったとき、きあきあが助けてくれる回数 */
  rescue: number;
  /** 炎上の合図を何割押せばよいか・連打の目標（1 秒に何回） */
  burnNeed: number; mash: number;
  /** ギザギザの「な」（2 本指・大声）があるか */
  power: boolean;
}

export const RULE: Record<Difficulty, DiffRule> = {
  easy: { win: [0.065, 0.115, 0.165], heavenWin: 1.15, miss: -1.5, extra: 0, fuel: -8, fuelLoss: 0.03, comboKeep: 0.7, extraBreaks: false, ban: false, rescue: 99, burnNeed: 0.5, mash: 2.1, power: false },
  normal: { win: [0.05, 0.095, 0.14], heavenWin: 1.25, miss: -2.5, extra: -1.5, fuel: -14, fuelLoss: 0.07, comboKeep: 0.5, extraBreaks: false, ban: true, rescue: 1, burnNeed: 0.6, mash: 3.2, power: true },
  hard: { win: [0.042, 0.08, 0.11], heavenWin: 1.35, miss: -4, extra: -3, fuel: -20, fuelLoss: 0.12, comboKeep: 0.2, extraBreaks: true, ban: true, rescue: 0, burnNeed: 0.7, mash: 4.8, power: true },
};

/** 応援モード（2 回つづけて届かなかったときに出す助け舟）：判定を広く、減り方を半分に */
export function ruleOf(d: Difficulty, assist: boolean): DiffRule {
  const r = RULE[d];
  if (!assist) return r;
  return {
    ...r, win: r.win.map((w) => Math.min(0.17, w * 1.3)) as [number, number, number], miss: r.miss * 0.5, extra: 0, fuel: r.fuel * 0.6, fuelLoss: r.fuelLoss * 0.5,
    comboKeep: Math.max(0.7, r.comboKeep), extraBreaks: false, ban: false, rescue: Math.max(2, r.rescue), burnNeed: 0.5, mash: r.mash * 0.7,
  };
}
