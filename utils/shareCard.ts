import { Ending, RunStats } from '../types';
import { MODE_LABEL, DIFF_LABEL } from '../constants';
import { fmtSubs } from './economy';
import { RARITY_LABEL } from './naEffects';
import type { SceneShot } from './shareShot';

/** 結果のランク（結果画面とシェア画像で同じものを使う） */
export function rankOf(run: RunStats) {
  const ratio = run.quota > 0 ? run.subs / run.quota : 0;
  const pRate = run.hits > 0 ? run.perfect / run.hits : 0;
  if (run.ban || run.cutoff) return 'D';
  return ratio >= 2 && pRate >= 0.7 ? 'S' : ratio >= 1 ? 'A' : ratio >= 0.6 ? 'B' : ratio >= 0.3 ? 'C' : 'D';
}

/** そのプレイについた「称号」（シェアしたくなる一言）。いちばん目立つ特ちょうを 1 つ選ぶ */
export function shareTitle(run: RunStats): string {
  const ratio = run.quota > 0 ? run.subs / run.quota : 0;
  const pRate = run.hits > 0 ? run.perfect / run.hits : 0;
  if (run.ban) return 'BANされても名は残った';
  if (run.cutoff) return '無観客ライブの達人';
  if (run.finished && run.notesTotal > 20 && run.misses === 0 && run.extras === 0) return 'ノーミスの「な」職人';
  if (run.notesTotal > 20 && run.maxCombo >= run.notesTotal * 0.95) return 'フルコンボの申し子';
  if (ratio >= 5) return '登録者インフレ製造機';
  if (run.burnsTotal >= 2 && run.burnsKept === run.burnsTotal) return '炎上鎮火のプロ';
  if (run.fuels >= 3) return '火に油マイスター';
  if (run.buzzes >= 4) return 'バズの申し子';
  if (run.extras >= 25) return '空振りでも声だけはデカい';
  if (run.pokes >= 15) return 'しあしあをつつきすぎ';
  if (run.hits >= 20 && pRate >= 0.8) return '「な」の精密機械';
  if (run.holdsTotal >= 3 && run.holdsOk === run.holdsTotal) return 'ロングトーンの鬼';
  if (run.items >= 3) return 'スペシャル「な」乱用者';
  if (ratio >= 2) return '底辺、完全に脱出';
  if (run.cleared) return '底辺脱出おめでとう';
  if (ratio >= 0.6) return 'あと一歩の底辺';
  return '底辺の住人（まだ）';
}

export interface VsInfo { name: string; subs: number; same: boolean }

export interface CardData {
  run: RunStats;
  ending: Ending | null;
  rank: string;
  title: string;
  name: string;
  endSeen: number;
  endTotal: number;
  vs?: VsInfo | null;
  shot: HTMLCanvasElement | null;
  /** エンディング画面を切り抜いた写真（あればこちらを大きく使う） */
  scene?: SceneShot | null;
}

export const CARD_W = 1200, CARD_H = 675;
const HEAD_K = 0.13;      // しあしあの絵のうち、耳の上のあき（ジャンプする分）
const FONT = '"Mochiy Pop One", "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif';
const RANK_COLOR: Record<string, string> = { S: '#ffd24a', A: '#ff6fb5', B: '#5cc8ff', C: '#cfc8ea', D: '#cfc8ea' };

function rr(x: CanvasRenderingContext2D, l: number, t: number, w: number, h: number, r: number) {
  x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
}
/** 幅に収まるように文字を小さくする。決まった大きさを返す */
function fit(x: CanvasRenderingContext2D, s: string, size: number, maxW: number, min = 12) {
  let z = size;
  for (; z > min; z -= 2) { x.font = `${z}px ${FONT}`; if (x.measureText(s).width <= maxW) break; }
  x.font = `${z}px ${FONT}`;
  return z;
}
/** 白いふちどりつきの文字 */
function outlined(x: CanvasRenderingContext2D, s: string, px: number, py: number, fill: string, stroke = '#fff', sw = 8) {
  x.lineJoin = 'round'; x.miterLimit = 2;
  x.strokeStyle = stroke; x.lineWidth = sw; x.strokeText(s, px, py);
  x.fillStyle = fill; x.fillText(s, px, py);
}

/** 文字を描く前にフォントを読みこんでおく（日本語は使う字だけ読みこまれるので、文字を渡す） */
async function loadFont(text: string) {
  try {
    if (!document.fonts?.load) return;
    await Promise.race([document.fonts.load(`40px "Mochiy Pop One"`, text), new Promise((r) => setTimeout(r, 2500))]);
  } catch { /* 読めなければ代わりのフォントで描く */ }
}

/** シェア用の結果カード（1200×675：X のタイムラインで切れずに大きく出る大きさ） */
export async function drawShareCard(d: CardData): Promise<HTMLCanvasElement> {
  const { run, ending, rank, title, name, vs } = d;
  const ratio = run.quota > 0 ? run.subs / run.quota : 0;
  const head = run.ban ? 'BAN' : run.cutoff ? '配信終了' : run.cleared ? 'ノルマ達成' : 'ノルマ未達';
  const rare = !!ending && (ending.rarity === 'rare' || ending.rarity === 'ultra');
  const tier = cardTier(ending);
  const rnd = seeded((ending?.no ?? 0) * 7919 + 13);
  const subsTxt = fmtSubs(run.subs);
  const label = name ? `${name}のチャンネル登録者` : 'チャンネル登録者';
  const cond = `ノルマの${ratio >= 1 ? `${ratio.toFixed(1)}倍` : `${Math.floor(ratio * 100)}%`}　${MODE_LABEL[run.mode]}・${DIFF_LABEL[run.difficulty]}・${run.input === 'mic' ? '声' : 'タップ'}`;
  const vsTxt = vs ? (run.subs > vs.subs ? `${vs.name || 'だれか'}からの挑戦状に勝利！ +${fmtSubs(run.subs - vs.subs)}人`
    : run.subs === vs.subs ? `${vs.name || 'だれか'}と引き分け！` : `${vs.name || 'だれか'}に挑戦… あと${fmtSubs(vs.subs - run.subs)}人`) : '';
  const bubble = run.ban ? 'な…' : run.cleared ? 'な！' : 'なぁ…';
  const stats = [`PERFECT ${run.perfect}`, `最大コンボ ${run.maxCombo}`, `見たエンド ${d.endSeen}/${d.endTotal}`];
  await loadFont(['底辺チューバーからの脱却名をたくさん伝えれる画期的ツール', label, subsTxt, '人RANK', cond, '称号', title, head, vsTxt, bubble,
    ending ? `ENDING No.${ending.no} ${RARITY_LABEL[ending.rarity]}${ending.title}${ending.oneLiner}レアエンド超` : '', stats.join(''), 'この記録、超えられる？#名をたくさん伝えれる画期的ツール'].join(''));

  const c = document.createElement('canvas'); c.width = CARD_W; c.height = CARD_H;
  const x = c.getContext('2d')!;
  x.textBaseline = 'alphabetic'; x.textAlign = 'left';

  // カードの地：ノーマルは段ボール、アンコモンは夜の紺、レアは金、ウルトラレアは虹のホロ
  const poor = tier === 'shabby';
  const T = {
    shabby: { bg: ['#c9a87a', '#b8935f'], ink: '#3b2a17', sub: '#5f4526', box: 'rgba(255,248,232,0.55)', strip: '#6e5433', stripInk: '#fff6e2' },
    uncommon: { bg: ['#241758', '#120b30'], ink: '#ffffff', sub: '#cfc8ea', box: 'rgba(255,255,255,0.12)', strip: '#ff3f9b', stripInk: '#ffffff' },
    rare: { bg: ['#6b430a', '#2c1704'], ink: '#ffffff', sub: '#ffe3a3', box: 'rgba(0,0,0,0.32)', strip: '#f0a31a', stripInk: '#2c1704' },
    ultra: { bg: ['#5a1a8a', '#1a0b46'], ink: '#ffffff', sub: '#f3d9ff', box: 'rgba(12,4,40,0.42)', strip: '#ff3f9b', stripInk: '#ffffff' },
  }[tier];
  const g0 = x.createLinearGradient(CARD_W * 0.5, 0, CARD_W, CARD_H); g0.addColorStop(0, T.bg[0]); g0.addColorStop(1, T.bg[1]);
  x.fillStyle = g0; x.fillRect(0, 0, CARD_W, CARD_H);
  if (poor) {
    // 段ボールの筋と、テープのあと
    x.fillStyle = 'rgba(90,62,28,0.10)'; for (let i = 0; i < CARD_W; i += 12) x.fillRect(i, 0, 4, CARD_H);
    x.fillStyle = 'rgba(255,240,205,0.22)'; x.fillRect(0, 300, CARD_W, 74);
  } else {
    // 右上から広がる光の筋（レアほど強い）
    x.save(); x.translate(915, 180); x.globalAlpha = tier === 'ultra' ? 0.2 : tier === 'rare' ? 0.18 : 0.06;
    const n = 20, cols = tier === 'ultra' ? ['#ff6fb5', '#ffe14d', '#5ef0c0', '#5cc8ff', '#b98bff'] : tier === 'rare' ? ['#ffd24a'] : ['#ffffff'];
    for (let i = 0; i < n; i++) { x.rotate((Math.PI * 2) / n); x.fillStyle = cols[i % cols.length]; x.beginPath(); x.moveTo(0, 0); x.lineTo(-66, -1100); x.lineTo(66, -1100); x.closePath(); x.fill(); }
    x.restore();
  }

  /* 左：エンディングの名場面。ななめに切って、カードの高さいっぱいに置く */
  const EDGE = [690, 612];     // ななめの切り口（上と下の x）
  const photo = () => { x.beginPath(); x.moveTo(0, 0); x.lineTo(EDGE[0], 0); x.lineTo(EDGE[1], CARD_H); x.lineTo(0, CARD_H); x.closePath(); };
  if (poor) { x.save(); x.translate(322, 330); x.rotate(-0.03); x.shadowColor = 'rgba(40,24,6,0.45)'; x.shadowBlur = 22; x.shadowOffsetY = 10; x.fillStyle = '#f6f0e2'; x.fillRect(-282, -238, 564, 476); x.restore(); }
  x.save();
  if (poor) { x.translate(322, 330); x.rotate(-0.03); x.beginPath(); x.rect(-266, -222, 532, 420); x.clip(); x.translate(-322, -330); } else { photo(); x.clip(); }
  const box = poor ? { l: 56, t: 108, w: 532, h: 420 } : { l: 0, t: 0, w: 690, h: CARD_H };
  if (d.scene) {
    const { canvas: sc, focus: f } = d.scene, W = sc.width, H = sc.height;
    // しあしあの頭がロゴにかからず、足もとまで入る大きさにする
    const headY = box.t + box.h * (poor ? 0.12 : 0.235), footY = box.t + box.h * (poor ? 0.95 : 0.86);
    const fy = f.y + f.h * HEAD_K, fh = f.h * (1 - HEAD_K);
    let k = Math.min((footY - headY) / fh, 1.45);      // 引きのばしすぎてぼやけないように
    k = Math.max(k, box.h / H);
    let left = box.l + box.w * (poor ? 0.5 : 0.47) - (f.x + f.w / 2) * k, top = footY - (fy + fh) * k;
    top = Math.min(box.t, Math.max(box.t + box.h - H * k, top));
    const wide = W * k >= box.w;
    if (wide) left = Math.min(box.l, Math.max(box.l + box.w - W * k, left));
    else {
      // スマホの縦長の画面：左右の足りないところは、同じ絵を大きくぼかしたもので埋める
      const tiny = document.createElement('canvas'); tiny.width = 24; tiny.height = Math.max(2, Math.round((24 * box.h) / box.w));
      const tc = tiny.getContext('2d')!, vh = box.h / k; tc.imageSmoothingQuality = 'high';
      tc.drawImage(sc, 0, Math.max(0, Math.min(H - vh, (box.t - top) / k)), W, Math.min(H, vh), 0, 0, tiny.width, tiny.height);
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(tiny, box.l - 30, box.t - 30, box.w + 60, box.h + 60);
      left = Math.max(box.l, Math.min(box.l + box.w - W * k, left));
    }
    if (wide) x.drawImage(sc, left, top, W * k, H * k);
    else {
      const m = document.createElement('canvas'); m.width = Math.ceil(W * k); m.height = Math.ceil(box.h);
      const mc = m.getContext('2d')!; mc.drawImage(sc, 0, top - box.t, W * k, H * k);
      mc.globalCompositeOperation = 'destination-in';
      const fg = mc.createLinearGradient(0, 0, m.width, 0), e = 0.13; fg.addColorStop(0, left <= box.l + 1 ? '#000' : 'rgba(0,0,0,0)'); fg.addColorStop(e, '#000'); fg.addColorStop(1 - e, '#000'); fg.addColorStop(1, 'rgba(0,0,0,0)');
      mc.fillStyle = fg; mc.fillRect(0, 0, m.width, m.height);
      x.drawImage(m, left, box.t);
    }
  } else {
    const g = x.createRadialGradient(320, 330, 20, 320, 360, 470);
    g.addColorStop(0, '#8a5ad8'); g.addColorStop(0.55, '#4a2a94'); g.addColorStop(1, '#1c1148');
    x.fillStyle = g; x.fillRect(0, 0, 700, CARD_H);
    if (d.shot) { const S = 560, k = S / Math.max(d.shot.width, d.shot.height); x.drawImage(d.shot, 320 - (d.shot.width * k) / 2, 612 - d.shot.height * k, d.shot.width * k, d.shot.height * k); }
    else { x.textAlign = 'center'; x.font = `300px ${FONT}`; outlined(x, 'な', 320, 450, '#ff3f9b', '#fff', 22); x.textAlign = 'left'; }
  }
  if (poor) { x.globalCompositeOperation = 'saturation'; x.fillStyle = 'rgba(128,128,128,0.72)'; x.fillRect(0, 0, 700, CARD_H); x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(214,180,120,0.16)'; x.fillRect(0, 0, 700, CARD_H); }
  else {
    // 上のロゴと下の帯が読めるように、少しだけ暗く
    const sh = x.createLinearGradient(0, 0, 0, CARD_H); sh.addColorStop(0, 'rgba(14,8,40,0.62)'); sh.addColorStop(0.27, 'rgba(14,8,40,0)'); sh.addColorStop(0.74, 'rgba(14,8,40,0)'); sh.addColorStop(1, 'rgba(14,8,40,0.55)');
    x.fillStyle = sh; x.fillRect(0, 0, 700, CARD_H);
  }
  x.restore();
  if (poor) {
    for (const [tx, ty, a] of [[78, 104, -0.6], [566, 82, 0.62], [92, 556, 0.5], [580, 534, -0.56]] as const) { x.save(); x.translate(tx, ty); x.rotate(a); x.fillStyle = 'rgba(236,216,160,0.82)'; x.fillRect(-52, -15, 104, 30); x.restore(); }
  } else { x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.moveTo(EDGE[0], -6); x.lineTo(EDGE[1], CARD_H + 6); x.stroke(); }

  // 左上：ゲームの名前
  x.save(); x.translate(40, poor ? 22 : 34); x.rotate(-0.03);
  if (!poor) {
    x.font = `19px ${FONT}`; const tw = x.measureText('底辺チューバーからの脱却').width + 32;
    x.fillStyle = '#ffd24a'; rr(x, 74, 0, tw, 35, 9); x.fill(); x.fillStyle = '#1a1140'; x.fillText('底辺チューバーからの脱却', 90, 25);
  }
  const ly = poor ? 54 : 88;
  x.font = `${poor ? 48 : 74}px ${FONT}`; outlined(x, '名', 0, ly, poor ? '#8a5a2a' : '#ff3f9b', '#fff', poor ? 7 : 12);
  const nw = x.measureText('名').width;
  fit(x, 'をたくさん伝えれる画期的ツール', 34, 530 - nw, 18);
  if (poor) { x.fillStyle = T.ink; x.fillText('をたくさん伝えれる画期的ツール', nw + 8, ly - 5); } else outlined(x, 'をたくさん伝えれる画期的ツール', nw + 10, ly - 4, '#fff', '#2a1060', 10);
  x.restore();

  // しあしあのひとこと
  {
    x.font = `40px ${FONT}`; const bw = x.measureText(bubble).width + 44, bx = poor ? 420 : 470, by = 176;
    x.fillStyle = '#fff'; rr(x, bx, by, bw, 64, 22); x.fill();
    x.beginPath(); x.moveTo(bx + 22, by + 56); x.lineTo(bx + 4, by + 90); x.lineTo(bx + 52, by + 60); x.closePath(); x.fill();
    x.fillStyle = '#1a1140'; x.fillText(bubble, bx + 22, by + 47);
  }

  /* 右：結果 */
  const L = 716, RW = 444;
  // 判定と、ランク
  x.save(); x.translate(L, 42); x.rotate(-0.02);
  x.font = `32px ${FONT}`; const hw = x.measureText(head).width + 40;
  x.fillStyle = run.cleared ? '#ff3f9b' : poor ? '#5f4526' : '#4b4270'; rr(x, 0, 0, hw, 54, 12); x.fill();
  x.fillStyle = '#fff'; x.fillText(head, 20, 38);
  x.restore();
  {
    const rx = 1096, ry = 98;
    x.fillStyle = poor ? '#8d7148' : '#120b30'; x.beginPath(); x.arc(rx, ry, 62, 0, Math.PI * 2); x.fill();
    x.lineWidth = 7; x.strokeStyle = poor ? '#5f4526' : RANK_COLOR[rank] || '#fff'; x.stroke();
    x.textAlign = 'center';
    x.font = `14px ${FONT}`; x.fillStyle = '#fff'; x.fillText('RANK', rx, ry - 28);
    x.font = `76px ${FONT}`; x.fillStyle = poor ? '#fff6e2' : RANK_COLOR[rank] || '#fff'; x.fillText(rank, rx, ry + 38);
    x.textAlign = 'left';
  }
  // 登録者
  {
    fit(x, label, 22, 300, 13); x.fillStyle = T.sub; x.fillText(label, L + 2, 142);
    const m = /^([\d.,]+)(.*)$/.exec(subsTxt), num = m ? m[1] : subsTxt, unit = `${m ? m[2] : ''}人`;
    // 数字は大きく、「万・億・人」は小さく
    let z = 128; for (; z > 56; z -= 2) { x.font = `${z}px ${FONT}`; const a = x.measureText(num).width; x.font = `${Math.round(z * 0.46)}px ${FONT}`; if (a + x.measureText(unit).width + 10 <= RW) break; }
    x.font = `${z}px ${FONT}`; const w = x.measureText(num).width;
    if (poor) { x.fillStyle = T.ink; x.fillText(num, L - 2, 258); } else outlined(x, num, L - 2, 258, tier === 'rare' ? '#ffe14d' : '#fff', 'rgba(10,4,30,0.75)', 12);
    x.font = `${Math.round(z * 0.46)}px ${FONT}`;
    if (poor) { x.fillStyle = T.ink; x.fillText(unit, L + w + 6, 258); } else outlined(x, unit, L + w + 6, 258, '#fff', 'rgba(10,4,30,0.75)', 9);
    fit(x, cond, 20, RW, 13); x.fillStyle = T.sub; x.fillText(cond, L + 2, 294);
  }
  // 称号
  {
    const ty = 314;
    x.fillStyle = poor ? '#5f4526' : '#ffffff'; rr(x, L, ty, RW, 64, 14); x.fill();
    x.fillStyle = poor ? '#e6cfa2' : '#ffd24a'; rr(x, L + 10, ty + 12, 72, 40, 9); x.fill();
    x.font = `21px ${FONT}`; x.fillStyle = '#1a1140'; x.fillText('称号', L + 25, ty + 40);
    const z = fit(x, title, 32, RW - 112, 17); x.fillStyle = poor ? '#fff6e2' : '#1a1140'; x.fillText(title, L + 96, ty + 32 + z * 0.36);
  }
  // エンディング
  let sy = 396;
  if (ending) {
    const ey = 392, eh = 104;
    x.fillStyle = T.box; rr(x, L, ey, RW, eh, 14); x.fill();
    x.font = `16px ${FONT}`; x.fillStyle = poor ? T.sub : tier === 'rare' ? '#ffe14d' : tier === 'ultra' ? '#ffb3e0' : '#a7f3d0';
    x.fillText(`ENDING No.${String(ending.no).padStart(2, '0')}・${RARITY_LABEL[ending.rarity]}`, L + 18, ey + 30);
    fit(x, ending.title, 31, RW - 36, 16); x.fillStyle = T.ink; x.fillText(ending.title, L + 18, ey + 65);
    fit(x, ending.oneLiner, 16, RW - 36, 10); x.fillStyle = T.sub; x.fillText(ending.oneLiner, L + 18, ey + 90);
    if (rare) {
      x.save(); x.translate(L + RW - 74, ey + 2); x.rotate(0.1);
      const st = ending.rarity === 'ultra' ? '超レアエンド' : 'レアエンド';
      x.font = `19px ${FONT}`; const sw2 = x.measureText(st).width + 28;
      x.fillStyle = tier === 'ultra' ? '#ff3f9b' : '#ffd24a'; x.strokeStyle = '#fff'; x.lineWidth = 4; rr(x, -sw2 / 2, -19, sw2, 38, 10); x.fill(); x.stroke();
      x.fillStyle = tier === 'ultra' ? '#fff' : '#2c1704'; x.textAlign = 'center'; x.fillText(st, 0, 7); x.textAlign = 'left';
      x.restore();
    }
    sy = ey + eh + 12;
  }
  // 数字
  {
    const cw = (RW - 16) / 3;
    stats.forEach((s, i) => {
      const cx2 = L + i * (cw + 8), k = s.lastIndexOf(' ');
      x.fillStyle = T.box; rr(x, cx2, sy, cw, 62, 12); x.fill();
      x.textAlign = 'center';
      fit(x, s.slice(0, k), 14, cw - 14, 10); x.fillStyle = T.sub; x.fillText(s.slice(0, k), cx2 + cw / 2, sy + 23);
      fit(x, s.slice(k + 1), 26, cw - 14, 12); x.fillStyle = T.ink; x.fillText(s.slice(k + 1), cx2 + cw / 2, sy + 52);
      x.textAlign = 'left';
    });
  }

  // 下の帯：挑戦をあおる
  const top = CARD_H - 82;
  if (tier === 'ultra') { const bg2 = x.createLinearGradient(0, 0, CARD_W, 0); bg2.addColorStop(0, '#ff3f9b'); bg2.addColorStop(0.5, '#8b4dff'); bg2.addColorStop(1, '#19b6e8'); x.fillStyle = bg2; }
  else x.fillStyle = T.strip;
  x.fillRect(0, top, CARD_W, 82);
  x.font = `31px ${FONT}`; x.fillStyle = T.stripInk; x.fillText('この記録、超えられる？', 40, top + 47);
  const cw0 = x.measureText('この記録、超えられる？').width;
  x.font = `20px ${FONT}`; x.textAlign = 'right'; x.fillText('#名をたくさん伝えれる画期的ツール', CARD_W - 40, top + 44); x.textAlign = 'left';
  // レア度のマーク（トレカの記号のように）
  {
    const M = { shabby: ['N', 'ノーマル', '#5f4526', '#e6cfa2'], uncommon: ['UC', 'アンコモン', '#475569', '#ffffff'], rare: ['R', 'レア', '#7a3f00', '#fff3c4'], ultra: ['UR', 'ウルトラレア', '#6b21a8', '#ffffff'] }[tier];
    const mx = 40 + cw0 + 22, my = top + 18;
    x.font = `16px ${FONT}`; const mw = x.measureText(M[1]).width + 62;
    x.fillStyle = M[3]; rr(x, mx, my, mw, 36, 18); x.fill();
    x.fillStyle = M[2]; x.beginPath(); x.arc(mx + 20, my + 18, 14, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `${M[0].length > 1 ? 12 : 15}px ${FONT}`; x.fillText(M[0], mx + 20, my + 23);
    x.textAlign = 'left'; x.font = `16px ${FONT}`; x.fillStyle = M[2]; x.fillText(M[1], mx + 42, my + 24);
  }
  // 挑戦状の結果
  if (vs) {
    const win = run.subs >= vs.subs;
    x.save(); x.translate(34, top - 66); x.rotate(-0.02);
    const z = fit(x, vsTxt, 25, 520, 14);
    const vw = x.measureText(vsTxt).width + 36;
    x.fillStyle = win ? '#e11d2f' : '#3f3a5c'; x.strokeStyle = '#fff'; x.lineWidth = 4; rr(x, 0, 0, vw, 50, 11); x.fill(); x.stroke();
    x.fillStyle = '#fff'; x.fillText(vsTxt, 18, 25 + z * 0.36);
    if (!vs.same) { x.font = `15px ${FONT}`; outlined(x, '条件がちがうので参考記録', 6, -10, '#fff', '#2a1060', 5); }
    x.restore();
  }

  // ふち：ノーマルは灰色の細い線だけ。アンコモンは銀、レアは金、ウルトラレアは虹
  if (tier === 'shabby') {
    // ふちは、やぶれた段ボール
    x.save(); x.strokeStyle = 'rgba(80,54,22,0.45)'; x.lineWidth = 3; x.setLineDash([14, 9]); x.strokeRect(12, 12, CARD_W - 24, CARD_H - 24); x.restore();
  } else {
    const fg = x.createLinearGradient(0, 0, CARD_W, CARD_H);
    const stops = tier === 'uncommon' ? ['#8f9bb3', '#f8fafc', '#b9c4d6', '#f8fafc', '#8f9bb3']
      : tier === 'rare' ? ['#f59e0b', '#fde68a', '#fbbf24', '#fff7d6', '#f59e0b']
      : ['#f472b6', '#facc15', '#4ade80', '#38bdf8', '#a78bfa', '#f472b6'];
    stops.forEach((col, i) => fg.addColorStop(i / (stops.length - 1), col));
    x.strokeStyle = fg; x.lineWidth = tier === 'ultra' ? 18 : 14; x.strokeRect(8, 8, CARD_W - 16, CARD_H - 16);
    x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 2; x.strokeRect(18, 18, CARD_W - 36, CARD_H - 36);
    // キラキラ
    const n = tier === 'ultra' ? 30 : tier === 'rare' ? 16 : 6;
    const cols = tier === 'ultra' ? ['#ffffff', '#fde68a', '#f9a8d4', '#a5f3fc', '#ddd6fe'] : tier === 'rare' ? ['#ffffff', '#fde68a', '#fbbf24'] : ['#ffffff', '#e2e8f0'];
    for (let i = 0; i < n; i++) {
      // ふちのまわりと、写真のまわりに多めに
      const zone = rnd();
      let sx: number, sy: number;
      if (zone < 0.25) { sx = 10 + rnd() * 24; sy = 30 + rnd() * (CARD_H - 130); }                // 左のふち
      else if (zone < 0.45) { sx = CARD_W - 8 - rnd() * 24; sy = 30 + rnd() * (CARD_H - 130); }  // 右のふち
      else if (zone < 0.7) { sx = 40 + rnd() * (CARD_W - 80); sy = 8 + rnd() * 20; }               // 上のふち
      else { const k = rnd(); sx = EDGE[0] + (EDGE[1] - EDGE[0]) * k + (rnd() - 0.5) * 40; sy = 20 + k * 560; }   // ななめの切り口
      sparkle(x, sx, sy, (tier === 'ultra' ? 10 : 8) + rnd() * (tier === 'uncommon' ? 8 : 16), cols[i % cols.length]);
    }
  }
  return c;
}

export type CardTier = 'shabby' | 'uncommon' | 'rare' | 'ultra';
/** カードのレア度（エンディングのレア度。エンディングなし・ノーマルは「しょぼい」カード） */
export function cardTier(ending: Ending | null): CardTier {
  if (!ending || ending.rarity === 'normal') return 'shabby';
  return ending.rarity;
}
function seeded(n: number) { let a = n >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** 4 つの角のキラッ */
function sparkle(x: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string) {
  x.save(); x.translate(cx, cy);
  x.shadowColor = color; x.shadowBlur = r * 0.8;
  x.fillStyle = color; x.beginPath();
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a + Math.PI / 4) * r * 0.22, Math.sin(a + Math.PI / 4) * r * 0.22); }
  x.closePath(); x.fill();
  x.restore();
}

export function canvasToBlob(c: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((res) => { try { c.toBlob((b) => res(b), 'image/png'); } catch { res(null); } });
}
