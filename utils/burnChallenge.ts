/**
 * 炎上チャレンジ：炎上のあいだ、リズムに合わせて「炎上対応」をする（キーボード・タップで遊ぶとき）。
 * 声で遊ぶときは、いままでどおり「黙る」だけ（声を出すと火に油）。
 *
 * 炎上は 2 小節。はじめの 1 拍は何も起きない。合図（cue）はぜんぶ曲の拍に置く。合図は各画面の「な」と同じ道を通ってくるので、
 * どの画面（落ちもの・和太鼓・リング…）でも、その画面の遊び方のまま炎上に対応できる。
 */
import type { Difficulty } from '../types';
import { timeOf, barPos, EIGHTH } from './chart';

export type BurnPattern = 'silent' | 'apology' | 'delete' | 'mash' | 'hold' | 'repeat' | 'dodge';
/** press＝押す合図、avoid＝押してはいけない合図（押すと火に油）、demo＝お手本（見るだけ） */
export interface BurnCue { t: number; i: number; kind: 'press' | 'avoid' | 'demo'; label: string; res?: 'hit' | 'miss' | 'fuel' }
export interface BurnPlan {
  pattern: BurnPattern;
  cues: BurnCue[];
  mash: number; mashTarget: number;
  holdFrom: number;            // がまん：この時刻から最後まで押しっぱなし
  graceUntil: number;          // 炎上のはじめの 1 拍：この時刻までは押しても声を出しても何も起きない
  need: number;                // 押す合図を何割押せばよいか
  result?: 'ok' | 'fail';
}

export const BURN_INFO: Record<BurnPattern, { title: string; how: string; short: string }> = {
  silent: { title: '黙れ！', how: '終わるまで何もしない。押すと火に油', short: '黙れ！' },
  apology: { title: '謝罪会見', how: '「謝」が重なったら押して、頭を下げる', short: '「謝」で押す' },
  delete: { title: 'アンチコメ削除', how: '赤い悪口だけ押して消す。応援（緑）は押さない', short: '赤い悪口だけ押す' },
  mash: { title: '消火器で消せ', how: 'とにかく連打！ 火を消しきる', short: '連打で消火！' },
  hold: { title: 'がまん', how: '終わるまで押しっぱなし。はなすと火に油', short: '押しっぱなし！' },
  repeat: { title: 'ごめんなさい復唱', how: '灰色のお手本のあと、同じリズムで押す', short: 'お手本のあと同じリズム' },
  dodge: { title: '炎上ジャンプ', how: '「炎」が重なったら押してよける', short: '「炎」で押す' },
};
const BAD = ['つまらん', '下手', 'やめろ', '飽きた', '低評価', '声小さい'];
const GOOD = ['かわいい', 'がんばれ', '神', '好き', '草', 'すごい'];

/**
 * その炎上でやるパターンを選ぶ（声のときはいつも「黙れ」）。
 * 1 回目はひと目で分かるもの、2 回目から合図を押すもの、3 回目は少し考えるもの（かんたんは出さない）と、だんだん難しくする
 */
const TIERS: Record<Difficulty, BurnPattern[][]> = {
  easy: [['mash', 'silent'], ['dodge', 'hold'], ['apology', 'mash', 'silent']],
  normal: [['mash', 'silent', 'hold'], ['dodge', 'apology'], ['repeat', 'delete']],
  hard: [['mash', 'hold', 'dodge'], ['apology', 'repeat', 'silent'], ['delete', 'repeat', 'dodge']],
};
export function pickBurnPatterns(n: number, voice: boolean, d: Difficulty = 'normal', rnd = Math.random): BurnPattern[] {
  if (voice) return Array.from({ length: n }, () => 'silent' as BurnPattern);
  const out: BurnPattern[] = [];
  for (let k = 0; k < n; k++) {
    const tier = TIERS[d][Math.min(k, TIERS[d].length - 1)], pool = tier.filter((x) => !out.includes(x));
    const a = pool.length ? pool : tier;
    out.push(a[Math.floor(rnd() * a.length)]);
  }
  return out;
}

/** 炎上区間（8 分の番号 start〜end。小節の頭から 2 小節）に合図を並べる */
export function planBurn(start: number, end: number, t0: number, t1: number, pattern: BurnPattern, opt: { d?: Difficulty; need?: number; mash?: number } = {}, rnd = Math.random): BurnPlan {
  const d = opt.d ?? 'normal';
  // はじめの 1 拍は何もしない（指示を見てから 1 拍おいて始まる）。合図はそのあとから
  const plan: BurnPlan = { pattern, cues: [], mash: 0, mashTarget: 0, holdFrom: t0 + 3 * EIGHTH, graceUntil: t0 + 2 * EIGHTH, need: opt.need ?? 0.7 };
  const bar = (p: number) => start + p;                                   // 炎上のはじめから 8 分 p 個目
  const add = (p: number, kind: BurnCue['kind'], label: string) => { const i = bar(p); if (i <= end) plan.cues.push({ t: timeOf(i), i, kind, label }); };
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  switch (pattern) {
    case 'apology':
      // 2 拍目・4 拍目（スネア）でペコリ
      for (let p = 2; p < 16; p++) if (barPos(bar(p)) % 4 === 2) add(p, 'press', '謝');
      break;
    case 'delete': {
      // 2 拍ごとにコメントが流れてくる（むずかしいは 1 拍ごと）。だいたい半分が悪いコメ
      const step = d === 'hard' ? 2 : 4, ps: number[] = [];
      for (let p = 4; p < 16; p += step) ps.push(p);
      const bad = ps.map(() => rnd() < 0.55); bad[0] = true; if (bad.every((x) => x)) bad[1 + Math.floor(rnd() * (bad.length - 1))] = false;
      ps.forEach((p, k) => add(p, bad[k] ? 'press' : 'avoid', bad[k] ? pick(BAD) : pick(GOOD)));
      break;
    }
    case 'dodge':
      // かんたん：1・3 拍目だけ。ふつう：最後だけ「ドン・ドドン」。むずかしい：ずっとキックのリズム
      for (const p of d === 'easy' ? [4, 8, 12] : d === 'normal' ? [4, 8, 11, 12] : [3, 4, 8, 11, 12, 14]) add(p, 'press', '炎');
      break;
    case 'repeat': {
      // 1 小節目：お手本、2 小節目の同じ所：まね（どちらも曲の拍）
      const r = pick(d === 'hard' ? [[2, 3, 4], [2, 4, 5], [2, 4, 6]] : [[2, 4], [2, 6], [2, 4, 6]]);
      const labels = r.length === 2 ? ['ごめ', 'ん'] : ['ご', 'め', 'ん'];
      r.forEach((p, k) => add(p, 'demo', labels[k])); r.forEach((p, k) => add(p + 8, 'press', labels[k]));
      break;
    }
    case 'mash':
      plan.mashTarget = Math.max(4, Math.round((t1 - plan.graceUntil) * (opt.mash ?? 4)));
      break;
    default: break;
  }
  return plan;
}

/** 炎上が終わったときの結果（火に油が出ていなければ、ほぼ成功） */
export function judgeBurn(plan: BurnPlan, fueled: boolean): 'ok' | 'fail' {
  if (fueled) return 'fail';
  if (plan.pattern === 'mash') return plan.mash >= plan.mashTarget ? 'ok' : 'fail';
  const press = plan.cues.filter((c) => c.kind === 'press');
  if (!press.length) return 'ok';
  const hit = press.filter((c) => c.res === 'hit').length;
  return hit >= Math.ceil(press.length * plan.need) ? 'ok' : 'fail';
}
