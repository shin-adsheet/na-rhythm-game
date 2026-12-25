import { Achievement, RunStats } from '../types';
import { LS_KEYS } from '../constants';
import { ITEMS } from './items';

/** 生涯の記録（全プレイの累計） */
export interface LifetimeStats {
  plays: number;
  totalHits: number;
  totalPokes: number;
  calibrated: boolean;
  itemsSeen: string[];
  titlePops?: number;      // タイトル画面で割った「な」
  screenBroken?: boolean;  // きあきあに画面を割られた
  screenDead?: boolean;    // きあきあを 3 回怒らせて、画面がこわれた（ゲームオーバー）
  fortunes?: number;       // な占いを見た回数
  stylesSeen?: string[];   // 見たことのある画面チェンジ
}
const DEFAULT_LIFETIME: LifetimeStats = { plays: 0, totalHits: 0, totalPokes: 0, calibrated: false, itemsSeen: [], titlePops: 0, screenBroken: false, fortunes: 0 };

/**
 * 実績はグループごとに「何を頑張れば取れるか」がはっきり分かるものだけ。
 * 判定は 1 プレイの結果（RunStats）と生涯の記録だけで行う。
 */
export const ACHIEVEMENTS: Achievement[] = [
  // --- 盾（登録者数） ---
  { id: 'subs_1k', group: '盾', title: '歌い手デビュー', description: '1 回のプレイで登録者 1000人', icon: '千', rarity: 'normal' },
  { id: 'subs_10k', group: '盾', title: '収益化', description: '1 回のプレイで登録者 1万人', icon: '万', rarity: 'normal' },
  { id: 'subs_100k', group: '盾', title: '銀の盾', description: '1 回のプレイで登録者 10万人', icon: '銀', rarity: 'uncommon' },
  { id: 'subs_1m', group: '盾', title: '金の盾', description: '1 回のプレイで登録者 100万人', icon: '金', rarity: 'uncommon' },
  { id: 'subs_10m', group: '盾', title: 'ダイヤの盾', description: '1 回のプレイで登録者 1000万人', icon: '輝', rarity: 'rare' },
  { id: 'subs_100m', group: '盾', title: '1億人の盾', description: '1 回のプレイで登録者 1億人', icon: '億', rarity: 'ultra' },
  // --- クリア ---
  { id: 'clear_10s', group: 'クリア', title: '10秒で収益化', description: '10秒モードのノルマを達成', icon: '短', rarity: 'normal' },
  { id: 'clear_30s', group: 'クリア', title: '30秒で銀の盾', description: '30秒モードのノルマを達成', icon: '中', rarity: 'normal' },
  { id: 'clear_full', group: 'クリア', title: 'フルでダイヤ', description: 'フルモードのノルマを達成', icon: '完', rarity: 'rare' },
  // --- うまさ ---
  { id: 'combo_50', group: 'うまさ', title: '30コンボ', description: '1 回のプレイで 30 コンボ', icon: '30', rarity: 'normal' },
  { id: 'combo_100', group: 'うまさ', title: '60コンボ', description: '1 回のプレイで 60 コンボ', icon: '60', rarity: 'uncommon' },
  { id: 'combo_200', group: 'うまさ', title: 'フルコンボ', description: '30秒かフルで、最初から最後までコンボをつなぐ', icon: '全', rarity: 'rare' },
  { id: 'perfect_80', group: 'うまさ', title: 'ズレない人', description: 'PERFECT 90% 以上でノルマ達成', icon: '正', rarity: 'rare' },
  { id: 'nomiss', group: 'うまさ', title: 'ノーミス', description: 'どれかのモードを MISS・空振り・炎上なしで完走', icon: '無', rarity: 'rare' },
  { id: 'nomiss_full', group: 'うまさ', title: 'フルノーミス', description: 'フルを MISS・空振り・炎上なしで完走', icon: '極', rarity: 'ultra' },
  // --- 炎上 ---
  { id: 'calm_1', group: '炎上', title: '鎮火', description: '炎上を 1 回、乗り切る', icon: '静', rarity: 'normal' },
  { id: 'calm_all', group: '炎上', title: '炎上対応のプロ', description: 'フルで炎上を 3 回とも乗り切る', icon: '盾', rarity: 'rare' },
  { id: 'fuel', group: '炎上', title: '火に油', description: '炎上中に声を出す', icon: '油', rarity: 'normal', secret: true },
  { id: 'ban', group: '炎上', title: 'BANされた', description: '警告 3 回で BAN される', icon: '禁', rarity: 'uncommon', secret: true },
  { id: 'cutoff', group: '炎上', title: '過疎', description: '視聴者ゲージ 0 で配信終了', icon: '過', rarity: 'normal', secret: true },
  // --- バズ ---
  { id: 'buzz_1', group: 'バズ', title: 'バズった', description: '視聴者ゲージを満員にしてバズる', icon: '拡', rarity: 'normal' },
  { id: 'buzz_3', group: 'バズ', title: '連続バズ', description: '1 回のプレイで 3 回バズる', icon: '爆', rarity: 'uncommon' },
  // --- special「な」 ---
  { id: 'item_1', group: 'special', title: 'special「な」', description: 'special「な」を 1 回使う', icon: '特', rarity: 'normal' },
  { id: 'item_5', group: 'special', title: 'アイテム好き', description: '1 回のプレイで special「な」を 5 回使う', icon: '袋', rarity: 'uncommon' },
  { id: 'item_all', group: 'special', title: '全部見た', description: `special「な」の効果を ${ITEMS.length} 種類すべて見る`, icon: '全', rarity: 'rare' },
  // --- エンディング ---
  { id: 'ending_3', group: 'エンディング', title: 'マルチエンディング', description: 'エンディングを 3 種類見る', icon: '幕', rarity: 'normal' },
  { id: 'ending_8', group: 'エンディング', title: 'エンディング通', description: 'エンディングを 8 種類見る', icon: '劇', rarity: 'uncommon' },
  { id: 'ending_all', group: 'エンディング', title: '全エンディング制覇', description: 'エンディングを全部見る', icon: '冠', rarity: 'ultra' },
  // --- おまけ ---
  { id: 'first_na', group: 'おまけ', title: 'はじめての「な」', description: '名を 1 回伝える', icon: '初', rarity: 'normal' },
  { id: 'calibrated', group: 'おまけ', title: '音声チェック', description: 'タイミング合わせをする', icon: '声', rarity: 'normal' },
  { id: 'hold_5', group: 'うまさ', title: '伸ばし上手', description: '1 回のプレイで「なーー」（伸ばし）を 4 回最後まで伸ばす', icon: '伸', rarity: 'uncommon' },
  { id: 'power_10', group: 'うまさ', title: '強弱マスター', description: '1 回のプレイで、大きい「な」・小さい「な」を 5 回きめる（ふつう・むずかしい）', icon: '強', rarity: 'rare' },
  { id: 'voice_full', group: 'クリア', title: '声だけで登録者 1000 万人', description: '声で遊んでフルをクリアする', icon: '声', rarity: 'rare' },
  { id: 'arcade_tour', group: 'おまけ', title: 'ゲーセンめぐり', description: '画面チェンジの 9 種類を、ぜんぶ見る', icon: '筐', rarity: 'uncommon' },
  { id: 'kia_punch', group: 'おまけ', title: 'きあきあの鉄拳', description: 'しあしあをさわりすぎて、きあきあに画面を割られる', icon: '拳', rarity: 'rare', secret: true },
  { id: 'kia_gameover', group: 'おまけ', title: '画面ごと終了', description: 'きあきあを 3 回怒らせて、画面がこわれる', icon: '終', rarity: 'ultra', secret: true },
  { id: 'title_pop_50', group: 'おまけ', title: '「な」割り職人', description: 'タイトル画面でふわふわの「な」を合計 50 点ぶん割る', icon: '割', rarity: 'uncommon' },
  { id: 'fortune', group: 'おまけ', title: 'な占い', description: '今日のな占いを引く', icon: '占', rarity: 'normal' },
  { id: 'poke_20', group: 'おまけ', title: 'つつきすぎ', description: 'しあしあを合計 20 回つつく', icon: '突', rarity: 'uncommon', secret: true },
  { id: 'silent', group: 'おまけ', title: '無言配信', description: '一度も名を伝えずに終わる', icon: '黙', rarity: 'uncommon', secret: true },
];

export function loadUnlocked(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(LS_KEYS.achievements) || '{}'); } catch { return {}; }
}
export function saveUnlocked(map: Record<string, number>) {
  try { localStorage.setItem(LS_KEYS.achievements, JSON.stringify(map)); } catch { /* noop */ }
}
export function loadLifetime(): LifetimeStats {
  try { return { ...DEFAULT_LIFETIME, ...JSON.parse(localStorage.getItem(LS_KEYS.stats) || '{}') }; } catch { return { ...DEFAULT_LIFETIME }; }
}
export function saveLifetime(s: LifetimeStats) {
  try { localStorage.setItem(LS_KEYS.stats, JSON.stringify(s)); } catch { /* noop */ }
}

/** 新しく取れた実績の id を返す。run はプレイ中なら途中経過、終了時は最終結果 */
export function evaluate(
  run: Partial<RunStats> | null,
  life: LifetimeStats,
  endingsSeen: number,
  totalEndings: number,
  unlocked: Record<string, number>,
): string[] {
  const out: string[] = [];
  const c = (id: string, ok: boolean) => { if (ok && !unlocked[id]) out.push(id); };
  const r = run || {};
  const subs = r.subs ?? 0;
  const done = !!r.finished;
  const clean = done && !r.cutoff && !r.ban && (r.misses ?? 1) === 0 && (r.extras ?? 1) === 0 && (r.fuels ?? 1) === 0 && (r.hits ?? 0) > 0;

  c('subs_1k', subs >= 1e3); c('subs_10k', subs >= 1e4); c('subs_100k', subs >= 1e5);
  c('subs_1m', subs >= 1e6); c('subs_10m', subs >= 1e7); c('subs_100m', subs >= 1e8);

  c('clear_10s', done && !!r.cleared && r.mode === '10s');
  c('clear_30s', done && !!r.cleared && r.mode === '30s');
  c('clear_full', done && !!r.cleared && r.mode === 'FULL');

  c('combo_50', (r.maxCombo ?? 0) >= 30); c('combo_100', (r.maxCombo ?? 0) >= 60); c('combo_200', done && r.mode !== '10s' && (r.notesTotal ?? 0) > 0 && (r.maxCombo ?? 0) >= (r.notesTotal ?? 1));
  c('perfect_80', done && !!r.cleared && (r.hits ?? 0) > 0 && (r.perfect ?? 0) / (r.hits ?? 1) >= 0.9);
  c('nomiss', clean);
  c('nomiss_full', clean && r.mode === 'FULL');

  c('calm_1', (r.burnsKept ?? 0) >= 1);
  c('calm_all', done && r.mode === 'FULL' && (r.burnsTotal ?? 0) >= 3 && r.burnsKept === r.burnsTotal);
  c('fuel', (r.fuels ?? 0) >= 1);
  c('ban', !!r.ban);
  c('cutoff', !!r.cutoff && (r.hits ?? 0) > 0);

  c('buzz_1', (r.buzzes ?? 0) >= 1); c('buzz_3', (r.buzzes ?? 0) >= 3);

  c('item_1', (r.items ?? 0) >= 1); c('item_5', (r.items ?? 0) >= 5);
  c('item_all', life.itemsSeen.length >= ITEMS.length);

  c('arcade_tour', (life.stylesSeen ?? []).length >= 9); c('hold_5', (r.holdsOk ?? 0) >= 4); c('power_10', (r.powerOk ?? 0) >= 5); c('voice_full', done && !!r.cleared && r.mode === 'FULL' && r.input === 'mic'); c('ending_3', endingsSeen >= 3); c('ending_8', endingsSeen >= 8); c('ending_all', endingsSeen >= totalEndings);

  c('first_na', (r.hits ?? 0) >= 1 || life.totalHits >= 1);
  c('calibrated', life.calibrated);
  c('poke_20', life.totalPokes >= 20); c('kia_punch', !!life.screenBroken); c('kia_gameover', !!life.screenDead); c('title_pop_50', (life.titlePops ?? 0) >= 50); c('fortune', (life.fortunes ?? 0) >= 1);
  c('silent', done && (r.hits ?? 1) === 0);
  return out;
}

export const achievementById = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);
