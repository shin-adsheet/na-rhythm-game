/**
 * 配信する場所：登録者が増えるほど、四畳半の部屋から宇宙まで出世していく。
 * 絵は Blender で作った 3D を、前もって 1 枚の絵に焼いたもの（public/stage。作り方は tools/stage）。
 * 縦長（p）と横長（l）の 2 種類。プレイ中は絵を 1 枚出すだけなので軽い
 */
export interface StageDef { id: string; subs: number; name: string; move: string; accent: string; crowd: number }
export const STAGES: StageDef[] = [
  { id: 's0', subs: 0, name: '四畳半の部屋', move: '', accent: '244,164,200', crowd: 0 },
  { id: 's1', subs: 1_000, name: 'ゲーミング部屋', move: 'ゲーミング部屋に ひっこし', accent: '194,110,255', crowd: 0 },
  { id: 's2', subs: 10_000, name: 'ライブハウス', move: 'ライブハウスに 進出', accent: '255,90,168', crowd: 1 },
  { id: 's3', subs: 100_000, name: 'アリーナ', move: 'アリーナに 進出', accent: '150,120,255', crowd: 2 },
  { id: 's4', subs: 10_000_000, name: 'ドーム', move: 'ドームに 進出', accent: '255,110,190', crowd: 3 },
  { id: 's5', subs: 100_000_000, name: '宇宙ステージ', move: '宇宙ステージに 進出', accent: '110,200,255', crowd: 3 },
];
export function stageOf(subs: number) {
  let k = 0;
  for (let i = 1; i < STAGES.length; i++) if (subs >= STAGES[i].subs) k = i;
  return k;
}
export const isPortrait = () => window.innerWidth / Math.max(1, window.innerHeight) < 0.95;
export const stageUrl = (id: string, portrait: boolean) => new URL(`stage/${id}${portrait ? 'p' : 'l'}.webp`, document.baseURI).href;

const cache = new Map<string, HTMLImageElement>();
/** 先に読み込んで、描ける状態（decode）までしておく。切り替わる瞬間に止まらないように */
export function preloadStage(k: number) {
  const s = STAGES[k];
  if (!s) return;
  preloadBackdrop(s.id);
}
export function preloadBackdrop(id: string) {
  const url = stageUrl(id, isPortrait());
  if (cache.has(url)) return;
  const im = new Image();
  im.src = url;
  im.decode?.().catch(() => { /* まだなくても、背景色で遊べる */ });
  cache.set(url, im);
}

const KEY = 'rhythm_na_best_stage';
/** いままでに行けたいちばん上の場所（タイトルの背景になる） */
export function loadBestStage() { try { return Math.max(0, Math.min(STAGES.length - 1, parseInt(localStorage.getItem(KEY) || '0', 10) || 0)); } catch { return 0; } }
export function saveBestStage(k: number) { try { if (k > loadBestStage()) localStorage.setItem(KEY, String(k)); } catch { /* noop */ } }
