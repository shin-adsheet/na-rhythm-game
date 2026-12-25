/**
 * 画面チェンジ：プレイ中に譜面の見た目が、いろいろなゲームセンターの音ゲー風に切り替わる（飽き防止）。
 * 判定は見た目と関係なく「曲の時刻」で行うので、どの画面でも遊び方は同じ（丸が判定に重なった瞬間に「な」）。
 */
import type { Difficulty } from '../types';
import { timeOf, barPos, barNo, SWITCHES, ChartNote } from './chart';
import type { SfxId } from './sfx';

export type TrackStyle = 'lane' | 'fall' | 'drum' | 'ring' | 'highway' | 'panel' | 'step' | 'rail' | 'pop' | 'heaven';

export const STYLE_INFO: Record<TrackStyle, { label: string; hint: string }> = {
  lane: { label: 'いつもの', hint: '左の「な！」に重なったら' },
  fall: { label: '落ちもの', hint: '下の赤い線に重なったら' },
  drum: { label: '和太鼓', hint: '左の太鼓に重なったら' },
  ring: { label: 'リング', hint: '外の白い輪に重なったら' },
  highway: { label: 'ハイウェイ', hint: '手前の光る線に重なったら' },
  panel: { label: 'パネル', hint: 'マスいっぱいに広がったら' },
  step: { label: 'ステップ', hint: '上の枠に重なったら' },
  rail: { label: 'レール', hint: '左の丸に重なったら' },
  pop: { label: 'ポップ', hint: '下の丸いボタンに重なったら' },
  heaven: { label: 'してみた動画', hint: 'お手本を見て、次の小節で同じリズム' },
};

export const ARCADE_STYLES: TrackStyle[] = ['fall', 'drum', 'ring', 'highway', 'panel', 'step', 'rail', 'pop', 'heaven'];

/** t：切り替わる時刻。sec：してみた動画のときの中身（どのゲームを、どの小節から、どのリズムで） */
export interface StyleSeg { t: number; style: TrackStyle; sec?: HeavenSec; demos?: HeavenDemo[] }
/** してみた動画：お手本の 1 拍（この時刻にお手本役が動き、1 小節あとの同じ所であなたがまねする） */
export interface HeavenDemo { t: number; i: number; game: HeavenGame; pair: number; k: number }

/**
 * 1プレイ分の画面チェンジの予定。最初と最後は「いつもの」（最後の盛り上がりは、覚えた画面で走りきる）。
 * 「してみた動画」（リズム天国風）は、ほかの画面をはさんで何度か出る（1 回の出番で 1 ゲームだけ。次の出番は別のゲーム）。
 * ほかの画面とゲームの順番は毎回シャッフル。リズムは出番の順番とむずかしさで決まっている（遊ぶほど覚えられる）
 */
export function buildStyleSchedule(endT: number, enabled: boolean, d: Difficulty = 'normal'): StyleSeg[] {
  const segs: StyleSeg[] = [{ t: -1e9, style: 'lane' }];
  if (!enabled) return segs;
  const others = shuffled(ARCADE_STYLES.filter((x) => x !== 'heaven')), games = shuffled(HEAVEN_GAME_IDS);
  let oi = 0, gi = 0;
  SWITCHES.forEach((s, k) => {
    const t = timeOf(s.sw), next = SWITCHES[k + 1];
    if (t >= endT - 2) return;
    if (s.kind === 'heaven') {
      const sec = heavenSec(games[gi % games.length], s.head, t, next ? timeOf(next.sw) : endT, HEAVEN_PATS[d][gi % 3], endT);
      gi++;
      if (sec.pairs.length) segs.push({ t, style: 'heaven', sec });
    } else segs.push({ t, style: s.kind === 'lane' ? 'lane' : others[oi++ % others.length] });
  });
  return segs;
}
/** テスト用：決まったゲームだけを、5 小節ごとに出す */
export function forcedHeaven(games: HeavenGame[], endT: number, d: Difficulty): StyleSeg[] {
  const segs: StyleSeg[] = [{ t: -1e9, style: 'lane' }];
  for (let k = 0, head = 27; timeOf(head + 34) < endT; k++, head += 40) segs.push({ t: timeOf(head - 8), style: 'heaven', sec: heavenSec(games[k % games.length], head, timeOf(head - 8), timeOf(head + 32), HEAVEN_PATS[d][k % 3], endT) });
  return segs;
}
function shuffled<T>(a0: T[]): T[] {
  const a = [...a0];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function segIndexAt(segs: StyleSeg[], t: number) {
  let k = 0;
  for (let i = 1; i < segs.length; i++) if (segs[i].t <= t) k = i;
  return k;
}

/**
 * 音符の置き場所（レーン）＝小節の中の位置。1 小節で左から右へ階段のように並ぶので、
 * どこに音符があるかでリズム（何拍目か・ウラか）が読める。
 *  4 レーン：1 拍ごとに 1 レーン（← ↓ ↑ →）　8 レーン：8 分ごとに時計回り　16：2 小節で左上から読む順
 */
export function laneOf(i: number, lanes: number) {
  const p = barPos(i);
  if (lanes === 16) { const bar = barNo(i); return (((bar % 2) + 2) % 2) * 8 + p; }
  if (lanes === 8) return p;
  if (lanes === 4) return p >> 1;
  return Math.round((p * (lanes - 1)) / 7);
}

/** 炎上の合図だけは、してみた動画でも下の帯を流れてくる（Track）。その帯の位置 */
export const HEAVEN_LEAD_BEATS = 1;
export function heavenLayout(W: number, H: number) {
  const SW = Math.min(W, 560);
  const charH = Math.min(H * 0.6, SW * 0.56);
  return { kiaX: W / 2 - SW * 0.24, shiaX: W / 2 + SW * 0.24, floorY: H * 0.77, charH, stripY: H * 0.895, SW, x0: (W - SW) / 2 };
}

/**
 * 「してみた動画」（リズム天国風）：お手本 1 小節 → 同じリズムでまね 1 小節。これを 1 回の出番で 2 回やる。
 * お手本もまねも、かならず曲の小節の頭から始まる（拍がずれない）。絵と動きは public/rh/play.js（MV「Keep it alive」のキャラ・小物・背景を使う）
 * who：まねする役（あなた）、call：お手本の役
 */
export type HeavenGame = 'milk' | 'click' | 'juggle' | 'count' | 'band' | 'puddle' | 'march';
interface HeavenGameDef { title: string; how: string; who: 'shia' | 'kia'; call: 'shia' | 'kia' }
export const HEAVEN_GAMES: Record<HeavenGame, HeavenGameDef> = {
  milk: { title: 'ミルクとスプーン', how: 'ミルクのあと、同じリズムでスプーン', call: 'shia', who: 'kia' },
  click: { title: 'スマホでぽちぽち', how: 'きあきあと同じリズムで、ぽちぽち', call: 'kia', who: 'shia' },
  juggle: { title: 'ころころリフティング', how: 'きあきあと同じリズムで、ヘディング', call: 'kia', who: 'shia' },
  count: { title: 'かぞえうた', how: 'コンコンと同じリズムで、箱から飛び出す', call: 'shia', who: 'kia' },
  band: { title: 'バンド', how: 'ギターと同じリズムで、ベース', call: 'shia', who: 'kia' },
  puddle: { title: 'あめのバスてい', how: 'きあきあと同じリズムで、水たまりをふむ', call: 'kia', who: 'shia' },
  march: { title: 'ちびしあ行進', how: '指揮棒と同じリズムで、足ぶみ', call: 'kia', who: 'shia' },
};
export const HEAVEN_GAME_IDS = Object.keys(HEAVEN_GAMES) as HeavenGame[];

/**
 * お手本のリズム（小節の中の位置。8 分で 0〜7、偶数が拍）。出番 3 回ぶん × 1 回目・2 回目。
 * お手本の最後の音から、まねが始まるまで、かならず 1 拍以上あける
 */
const HEAVEN_PATS: Record<Difficulty, [number[], number[]][]> = {
  easy: [[[0, 4], [0, 2, 4]], [[0, 2], [0, 2, 4]], [[0, 2, 4], [0, 2, 4]]],
  normal: [[[0, 2, 4], [0, 3, 4]], [[0, 2, 4], [0, 2, 3, 4]], [[0, 3, 4], [0, 2, 3, 4]]],
  hard: [[[0, 3, 4], [0, 2, 3, 4]], [[0, 2, 3, 4], [0, 1, 2, 4]], [[0, 1, 2, 4], [0, 2, 3, 4, 5]]],
};
/** c0：お手本の小節の頭、r0：まねの小節の頭（8 分の番号）、pat：リズム */
export interface HeavenPair { c0: number; r0: number; pat: number[] }
/** 1 回の出番。t0〜t1：画面が出ている間、h0：最初のお手本の時刻、hEnd：最後のまねの小節が終わる時刻 */
export interface HeavenSec { game: HeavenGame; head: number; t0: number; t1: number; h0: number; hEnd: number; pairs: HeavenPair[] }
function heavenSec(game: HeavenGame, head: number, t0: number, t1: number, pats: [number[], number[]], endT: number): HeavenSec {
  const pairs = pats.map((pat, k) => ({ c0: head + k * 16, r0: head + k * 16 + 8, pat })).filter((p) => timeOf(p.r0 + 7) < endT);
  return { game, head, t0, t1, h0: timeOf(head), hEnd: timeOf(head + pairs.length * 16), pairs };
}

/**
 * ゲームごとの音（call＝お手本、reply＝あなたの番。tools/sfx/make.py で作った、動きに合った音）。
 * tuned：高さのある音は、1 個ごとに ラ→ミ→高いラ と上がって小さなメロディになる（曲のキーに合う音。リズムを覚えやすい）
 */
export const HEAVEN_SFX: Record<HeavenGame, { call: SfxId; reply: SfxId; tuned?: boolean; gain?: number }> = {
  milk: { call: 'g_milk', reply: 'g_spoon', tuned: true }, click: { call: 'g_tap1', reply: 'g_tap2', tuned: true }, juggle: { call: 'g_knee', reply: 'g_head' },
  count: { call: 'g_wood', reply: 'g_cork' }, band: { call: 'g_guitar', reply: 'g_bass', tuned: true }, puddle: { call: 'g_splash1', reply: 'g_splash2' }, march: { call: 'g_whistle', reply: 'g_step' },
};
/** お手本の k 個目（全部で n 個）の音の高さ */
export function heavenRate(game: HeavenGame, k: number, n: number) {
  if (!HEAVEN_SFX[game].tuned) return [1, 1.05, 1.1, 1.05, 1.12][k % 5];
  const semi = k === 0 ? 0 : k === n - 1 && n > 2 ? 12 : 7;
  return Math.pow(2, semi / 12);
}
/** まねできなかったときの音（ぶつかる・すべる・ブザー…）。そのあとに「ぽひゅ〜」 */
export const HEAVEN_FAIL_SFX: Record<HeavenGame, { id: SfxId; rate: number }> = {
  milk: { id: 'metal', rate: 0.8 }, click: { id: 'buzz', rate: 1.2 }, juggle: { id: 'punch', rate: 0.9 },
  count: { id: 'metal', rate: 0.7 }, band: { id: 'scratch', rate: 1 }, puddle: { id: 'slide', rate: 0.7 }, march: { id: 'buzz', rate: 1 },
};

/** 時刻 t の「してみた動画」の中身（ほかの画面のときは undefined） */
export const heavenSecAt = (segs: StyleSeg[], t: number) => segs[segIndexAt(segs, t)]?.sec;

/**
 * してみた動画の音符：その間の譜面の音符は使わず、お手本と同じリズムを 1 小節あとに置く。お手本の拍は demos に入れる。
 * win：判定の幅の倍率（見てまねするので甘め）
 */
export function heavenCallResponse(notes: ChartNote[], segs: StyleSeg[], win: number): ChartNote[] {
  const out = notes.filter((n) => segs[segIndexAt(segs, n.t)].style !== 'heaven');
  for (const sg of segs) {
    if (!sg.sec) continue;
    sg.demos = [];
    sg.sec.pairs.forEach((p, pair) => p.pat.forEach((x, k) => {
      sg.demos!.push({ t: timeOf(p.c0 + x), i: p.c0 + x, game: sg.sec!.game, pair, k });
      out.push({ i: p.r0 + x, t: timeOf(p.r0 + x), strong: x % 2 === 0, kind: 'tap', win, hv: { pair, k } });
    }));
  }
  return out.sort((a, b) => a.t - b.t);
}
