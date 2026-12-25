/**
 * 譜面（bgm.mp3 に合わせた固定の楽譜）
 *
 * 曲の解析結果（ffmpeg で読み込み、8分音符ごとの音の立ち上がりとキックの強さを測ったもの）
 *  - BPM 175 ちょうど
 *  - 8分音符の 0 番目 = 0.1886 秒（4分の拍は 0.36 秒から＝奇数の番号が 4 分の拍）
 *  - 1 小節 = 8 個。小節の頭（1 拍目）は 19, 27, 35 …。スネアは 2・4 拍目、キックは 1 拍目・2 拍目のウラ・3 拍目
 *
 * 曲を差し替えたときは、ここの数字と表だけ直せば譜面ごと入れ替わる。
 */
import { GameMode, Difficulty } from '../types';

export const BPM = 175;
export const BEAT = 60 / BPM;          // 4分（秒）
export const EIGHTH = BEAT / 2;        // 8分（秒）
export const GRID0 = 0.1886;           // 8分音符 0 番目の時刻（秒）
export const SONG_END = 72.7;          // 曲の長さ（秒）

/** 最初の音符（8分の番号）。イントロの「カッ」に合わせた「3・2・3・2・1・GO」（GO は 13）の 1 拍あと＝バンドが入る所 */
export const FIRST_NOTE = 15;          // ≒ 2.76 秒
export const BAR0 = 19;
export const timeOf = (i: number) => GRID0 + i * EIGHTH;
export const indexAt = (t: number) => Math.round((t - GRID0) / EIGHTH);
export const barPos = (i: number) => (((i - BAR0) % 8) + 8) % 8;
export const barNo = (i: number) => Math.floor((i - BAR0) / 8);

/**
 * 曲の流れ（8分の番号。どれも小節の頭か、小節のまん中にそろえてある）
 *
 *  15〜50   いつもの画面                         イントロ
 *  51〜58   炎上の予告（音符なし）→ 59〜74 炎上 1（2 小節。終わった所でキックが入る）
 *  83〜121  画面 A                               盛り上がり（83 がいちばん強いキック）
 *  131〜162 してみた動画 1（お手本 1 小節 → まね 1 小節 を 2 回）
 *  175〜202 画面 B
 *  203〜210 炎上の予告 → 211〜226 炎上 2          ブレイク（曲が静かになる所をぜんぶ使う）
 *  235〜266 してみた動画 2                       ドラムが戻る
 *  279〜290 画面 C
 *  291〜298 炎上の予告 → 299〜314 炎上 3          静かなパート
 *  323〜354 してみた動画 3                       2 回目のまねで、曲がいちばん盛り上がる所（347）に入る
 *  363〜411 ラスト（いつもの画面。覚えた画面で最後まで走りきる）
 */
export const BURNS: [number, number][] = [[59, 74], [211, 226], [299, 314]];
/** 炎上の前（1 小節）は音符を置かない。ここで画面のまん中に「次の炎上・やること」を出す */
export const BURN_PRE_REST = 8;
/** 炎上のあとも 1 小節休む（終わりの演出と、次の音符が見えるまでの間） */
export const BURN_REST = 8;
export const burnAt = (i: number) => BURNS.findIndex(([a, b]) => i >= a && i <= b);
const nearBurn = (i: number) => BURNS.some(([a, b]) => i >= a - BURN_PRE_REST && i <= b + BURN_REST);

/** 画面チェンジ：sw で切り替わり、head から音符（してみた動画は head からお手本）が始まる */
export interface SwitchDef { sw: number; head: number; kind: 'board' | 'heaven' | 'lane' }
export const SWITCHES: SwitchDef[] = [
  { sw: 77, head: 83, kind: 'board' },
  { sw: 123, head: 131, kind: 'heaven' },
  { sw: 167, head: 175, kind: 'board' },
  { sw: 227, head: 235, kind: 'heaven' },
  { sw: 271, head: 279, kind: 'board' },
  { sw: 315, head: 323, kind: 'heaven' },
  { sw: 359, head: 363, kind: 'lane' },
];
/** 切り替えの前後は休み（切り替えの間に目を慣らす） */
const inSwitchRest = (i: number) => SWITCHES.some((s) => i >= s.sw - 1 && i < s.head);

/** モードは「曲のどこまで遊ぶか」。どのモードも同じ譜面の頭から、小節の頭の「な！」で終わる */
export const MODE_LAST: Record<GameMode, number> = { '10s': 75, '30s': 195, 'FULL': 411 };
export const MODE_END_TIME: Record<GameMode, number> = {
  '10s': timeOf(MODE_LAST['10s']) + 0.75,
  '30s': timeOf(MODE_LAST['30s']) + 0.75,
  'FULL': SONG_END,
};

export type NoteKind = 'note' | 'burn';
/** 強弱：small＝小さい声（ささやき）、big＝大きい声（キーボードは2つ同時押し・画面は2本指） */
export type Power = 'small' | 'big';
export interface ChartNote {
  i: number; t: number; strong: boolean;
  kind?: 'tap' | 'hold';     // hold＝伸ばし（「なーー」：t2 まで声を出し続ける／押し続ける）
  t2?: number;               // 伸ばしの終わり
  vel?: number;              // 見た目の大きさ（だんだん大きく・小さくで変わる。1 がふつう）
  power?: Power;             // 強弱の指定（なければどちらでもよい）
  tag?: 'cresc' | 'decresc' | 'accent';
  win?: number;              // 判定幅の倍率（してみた動画は甘め）
  /** してみた動画：何回目の「まね」の、何個目か */
  hv?: { pair: number; k: number };
}
export interface BurnSection { start: number; end: number; t0: number; t1: number; id: number }

/**
 * 譜面の表。1 行が 1 小節（8分 8 個）で、[かんたん, ふつう, むずかしい]。
 *   x＝「な」　X＝アクセント（大きい「な」）　H--＝伸ばし（- の終わりまで）　.＝休み
 * かんたん  ：1 拍目と 3 拍目が中心。ときどき「タン・タン・タン」。1 秒に 1〜3 回
 * ふつう    ：4 分の拍（曲に合わせて手をたたく所）が中心。キックに合わせた「ドン・ドドン」（x..xx...）がたまに入る
 * むずかしい：4 分＋キックのウラ＋短い連打
 * 炎上・画面チェンジ・してみた動画にかかる所は、自動で休みになる（画面チェンジを切ったときは、その小節もふつうに遊べる）
 */
const BARS: [number, string, string, string][] = [
  [-1, '....x...', '....x.x.', '....x.x.'],
  // いつもの画面
  [0, 'x...x...', 'x.x.x...', 'x.x.x.x.'],
  [1, 'x...x...', 'x.x.x...', 'x..xx.x.'],
  [2, 'x.x.x...', 'x.x.x.x.', 'x.x.x.x.'],
  [3, 'x...H--.', 'x.x.H--.', 'x..xH--.'],
  // 10 秒モードだけ（ほかのモードはここが炎上）
  [4, 'x...x...', 'x.x.x...', 'x..xx.x.'],
  [5, 'x.x.x...', 'x..xx...', 'x.xxx.x.'],
  [6, 'x...H--.', 'x.x.H--.', 'x.xxH--.'],
  [7, 'X.......', 'X.......', 'X.......'],
  // 画面 A（盛り上がり）
  [8, 'X.x.x...', 'X.x.x.x.', 'X.x.x.x.'],
  [9, 'x...x...', 'x.x.x...', 'x..xx.x.'],
  [10, 'x.x.x...', 'x..xx...', 'x.xxx.x.'],
  [11, 'x...x...', 'x.x.x.x.', 'x..xx.xx'],
  [12, 'x...H--.', 'x.x.H--.', 'x.xxH--.'],
  [13, 'x...x...', 'x.x.x...', 'x.x.x.x.'],
  // してみた動画 1（画面チェンジを切ったとき）
  [14, 'X.x.x...', 'X.x.x.x.', 'X.x.x.x.'],
  [15, 'x...x...', 'x..xx...', 'x..xx.xx'],
  [16, 'x.x.x...', 'x.x.x.x.', 'x.xxx.x.'],
  [17, 'x...H--.', 'x.x.H--.', 'x..xH--.'],
  [18, 'x...x...', 'x.x.x...', 'x.x.x.x.'],
  // 画面 B
  [19, '....x...', '....x.x.', '....x.x.'],
  [20, 'x.x.x...', 'x.x.x.x.', 'x..xx.x.'],
  [21, 'x...x...', 'x..xx...', 'x.xxx.x.'],
  [22, 'X.x.x...', 'X.x.x.x.', 'X..xx.xx'],
  [23, 'x...x...', 'x.x.x...', 'x.x.x.x.'],
  // してみた動画 2（画面チェンジを切ったとき）
  [27, 'X.x.x...', 'X.x.x.x.', 'X.x.x.x.'],
  [28, 'x...x...', 'x..xx...', 'x..xx.x.'],
  [29, 'x.x.x...', 'x.x.x.x.', 'x.xxx.xx'],
  [30, 'x...H--.', 'x.x.H--.', 'x..xH--.'],
  [31, 'x...x...', 'x.x.x...', 'x.x.x.x.'],
  // 画面 C（だんだん小さく）
  [32, '....x...', '....x.x.', '....x.xx'],
  [33, 'x...H--.', 'x.x.H--.', 'x..xH--.'],
  // してみた動画 3（画面チェンジを切ったとき。静かなパート → 盛り上がり）
  [38, 'H-----..', 'H-----..', 'x.x.H--.'],
  [39, 'x...x...', 'x.x.x...', 'x.x.x.x.'],
  [40, 'x.x.x...', 'x.x.x.x.', 'x..xx.x.'],
  [41, 'X...x...', 'X.x.x...', 'X.x.x.x.'],
  [42, 'x...x...', 'x.x.x...', 'x..xx.x.'],
  // ラスト
  [43, 'X.x.x...', 'X.x.x.x.', 'X.x.x.x.'],
  [44, 'x...x...', 'x..xx...', 'x..xx.xx'],
  [45, 'x.x.x...', 'x.x.x.x.', 'x.xxx.x.'],
  [46, 'x...H--.', 'x.x.H--.', 'x.xxH--.'],
  [47, 'X.x.x...', 'X..xx.x.', 'X..xx.xx'],
  [48, 'x.x.x.x.', 'x.x.x.x.', 'xxxxx.x.'],
  [49, 'H-----..', 'H-----..', 'H-----..'],
];

/** だんだん大きく（ブレイク前・曲の最後）、だんだん小さく（静かなパートの前） */
export const CRESC: [number, number][] = [[187, 202], [395, 411]];
export const DECRESC: [number, number][] = [[275, 290]];
const COL: Record<Difficulty, 1 | 2 | 3> = { easy: 1, normal: 2, hard: 3 };

/** 登録者の増え方の基準（曲が進むほど大きい）。economy.ts の baseAt と同じ伸び */
export const weightAt = (t: number) => Math.pow(10, Math.max(0, t - 3.1) / 19);
export const sumWeight = (notes: { t: number }[]) => notes.reduce((a, x) => a + weightAt(x.t), 0);

/**
 * 譜面を作る。arcade＝画面チェンジあり（切り替えの前後が休みになる）。power＝強弱（2 本指・大声）の指定をつける
 */
export function buildChart(mode: GameMode, d: Difficulty = 'normal', opt: { arcade?: boolean; power?: boolean } = {}) {
  const arcade = (opt.arcade ?? true) && mode !== '10s', power = opt.power ?? d !== 'easy';
  const endT = MODE_END_TIME[mode], last = MODE_LAST[mode], useBurns = mode !== '10s';     // 10 秒は入門なので炎上なし
  const blocked = (i: number) => i < FIRST_NOTE || i > last || (useBurns && nearBurn(i)) || (arcade && inSwitchRest(i));
  const notes: ChartNote[] = [];
  for (const row of BARS) {
    const head = BAR0 + row[0] * 8, s = row[COL[d]];
    for (let p = 0; p < 8; p++) {
      const ch = s[p], i = head + p;
      if (ch !== 'x' && ch !== 'X' && ch !== 'H') continue;
      if (blocked(i)) continue;
      const n: ChartNote = { i, t: timeOf(i), strong: p % 2 === 0 };
      if (ch === 'X' || (i === last && mode !== 'FULL')) { n.vel = 1.45; n.tag = 'accent'; }
      if (ch === 'H' && i !== last || (ch === 'H' && mode === 'FULL')) {
        let e = p; while (s[e + 1] === '-') e++;
        const t2 = Math.min(timeOf(head + e + 1) - 0.02, SONG_END - 0.15);
        if (t2 - n.t > 0.3) { n.kind = 'hold'; n.t2 = t2; }
      }
      notes.push(n);
    }
  }
  const inR = (i: number, rs: [number, number][]) => rs.find(([a, b]) => i >= a && i <= b);
  for (const n of notes) {
    const c = inR(n.i, CRESC), dc = inR(n.i, DECRESC);
    if (c && !n.tag) { n.vel = 0.75 + 0.7 * ((n.i - c[0]) / (c[1] - c[0])); n.tag = 'cresc'; }
    else if (dc) { n.vel = 1.4 - 0.7 * ((n.i - dc[0]) / (dc[1] - dc[0])); n.tag = 'decresc'; }
    if (power && n.kind !== 'hold' && n.vel != null) n.power = n.vel >= 1.35 ? 'big' : n.vel <= 0.8 ? 'small' : undefined;
  }
  const burns: BurnSection[] = useBurns ? BURNS
    .map(([a, b], id) => ({ start: a, end: b, t0: timeOf(a) - EIGHTH / 2, t1: timeOf(b) + EIGHTH / 2, id }))
    .filter((s) => s.t1 < endT) : [];
  return { notes, burns, endT, firstT: timeOf(FIRST_NOTE), difficulty: d, arcade, gainMul: 1, viewerMul: 1, comboFull: 30 };
}
export type Chart = ReturnType<typeof buildChart>;
