import React, { useEffect, useRef } from 'react';
import type { NoteState } from '../utils/judge';
import { BEAT } from '../utils/chart';
import { segIndexAt, HEAVEN_GAMES, StyleSeg, HeavenSec } from '../utils/arcade';
import { loadRH, rhReady, stopWarm, HEAVEN_SCREEN_ASPECT, PlayState } from '../utils/rhLoader';

/**
 * 「してみた動画」（リズム天国風）の舞台。画面いっぱいに、携帯ゲーム機（NA BOY）が出てくる。
 *  - ゲーム機の画面の中で、ミニゲーム（public/rh/play.js）が動く。お手本役はお手本の拍に、あなたの役は「押した瞬間」に動く
 *  - 画面のすぐ上の帯（リズムの帯）：お手本で鳴った所に印がつき、次の小節で同じ所に来たら押す。いま何拍目かは白い玉で分かる
 *  - A ボタンのまわりに細いリングが出て、ちぢんでボタンのふちに重なった瞬間が「な」
 *  - 縦長の画面では上に画面・下にボタン、横長の画面（パソコン）では左右にボタンの横長のゲーム機
 */
interface Band { y0: number; y1: number }
interface Props {
  getTime: () => number;
  notesRef: React.MutableRefObject<NoteState[]>;
  burnsRef: React.MutableRefObject<{ t0: number; t1: number }[]>;
  scheduleRef: React.MutableRefObject<StyleSeg[]>;
  visible: boolean;
  /** 譜面の場所（画面の座標）。ゲーム機の画面は、この帯の上のほうから始める（上の登録者などの表示をよける） */
  band: Band;
}
const FONT = "'Mochiy Pop One', sans-serif";
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const outE = (x: number) => 1 - (1 - clamp01(x)) ** 3;
const backE = (x: number) => { const u = clamp01(x) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
const JC: Record<string, string> = { perfect: '#ffe14d', great: '#ff8fcb', good: '#8fe4ff' };
type P2 = { x: number; y: number };

/** ゲーム機の形（画面の座標） */
export function consoleLayout(W: number, H: number, band: Band) {
  const wide = W > H * 1.05;
  const top = wide ? clamp(band.y0 - 10, 96, H * 0.3) : clamp(band.y0 - (H > 760 ? 38 : 6), 64, H * 0.32);
  const strip = clamp(H * 0.055, 34, 50), bz = clamp(Math.min(W, H) * 0.028, 9, 18), foot = clamp(H * 0.024, 15, 22);   // リズムの帯・黒い枠・枠の下の文字
  if (wide) {
    // 横長：まん中に画面、左に十字キー、右に A・B
    const bot = H - 14, availH = bot - top - 22 - strip - foot - bz;
    let sh = availH, sw = sh * HEAVEN_SCREEN_ASPECT; const side = clamp(W * 0.15, 130, 220), maxW = W - 2 * side - 40 - bz * 4;
    if (sw > maxW) { sw = maxW; sh = sw / HEAVEN_SCREEN_ASPECT; }
    const bodyW = sw + bz * 4 + side * 2, bx = (W - bodyW) / 2, sx = W / 2 - sw / 2, sy = top + 11 + strip;
    const bezel = { x: sx - bz * 1.6, y: top + 11, w: sw + bz * 3.2, h: strip + sh + foot + bz * 0.4 }, bodyH = bezel.h + 22, cy = top + bodyH * 0.47, rA = clamp(side * 0.21, 27, 42);
    const rx = bx + bodyW - side * 0.5 - bz * 0.2, lx = bx + side * 0.5 + bz * 0.2;
    return { wide, body: { x: bx, y: top, w: bodyW, h: bodyH, r: 58 }, sx, sy, sw, sh, bz, strip, foot, bezel, rA, dpad: { x: lx, y: cy, s: clamp(side * 0.29, 34, 58) },
      A: { x: rx + rA * 0.72, y: cy - rA * 0.62 }, B: { x: rx - rA * 0.95, y: cy + rA * 0.72 }, sel: { x: lx - 24, y: top + bodyH - 46 }, start: { x: lx + 24, y: top + bodyH - 46 }, logo: { x: lx, y: top + 34, c: true }, spk: { x: rx - 24, y: top + bodyH - 34 } };
  }
  const bodyW = Math.min(W, Math.max(340, H * 0.62), 560), bx = (W - bodyW) / 2, ctrlH = clamp(H * 0.235, 140, 230);
  let sw = bodyW - bz * 4.4, sh = sw / HEAVEN_SCREEN_ASPECT; const maxSh = H - top - ctrlH - strip - foot - bz;
  if (sh > maxSh) { sh = Math.max(120, maxSh); sw = sh * HEAVEN_SCREEN_ASPECT; }
  const sx = W / 2 - sw / 2, sy = top + strip, bezel = { x: sx - bz * 1.4, y: top, w: sw + bz * 2.8, h: strip + sh + foot + bz * 0.4 }, below = bezel.y + bezel.h, cy = below + (H - below) * 0.47, rA = clamp(bodyW * 0.085, 26, 38);
  const full = bodyW >= W - 1;
  return { wide, body: { x: bx, y: full ? -40 : 8, w: bodyW, h: full ? H + 80 : H - 16, r: full ? 0 : 30 }, sx, sy, sw, sh, bz, strip, foot, bezel, rA,
    dpad: { x: bx + bodyW * 0.22, y: cy, s: clamp(bodyW * 0.115, 30, 48) }, A: { x: bx + bodyW * 0.82, y: cy - rA * 0.5 }, B: { x: bx + bodyW * 0.82 - rA * 2.35, y: cy + rA * 0.6 },
    sel: { x: W / 2 - rA * 1.25, y: Math.min(H - 24, cy + rA * 2.35) }, start: { x: W / 2 + rA * 1.25, y: Math.min(H - 24, cy + rA * 2.35) }, logo: { x: bezel.x + 4, y: below + Math.min(20, (H - below) * 0.1), c: false }, spk: { x: bx + bodyW * 0.8, y: Math.min(H - 16, cy + rA * 2.5) } };
}
type Lay = ReturnType<typeof consoleLayout>;
const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) => { c.beginPath(); (c as any).roundRect(x, y, w, h, r); };

/** 丸いボタン（つやのある立体） */
function roundBtn(c: CanvasRenderingContext2D, p: P2, r: number, label: string, down: number, hue: 'a' | 'b') {
  const [hi, mid, lo] = hue === 'a' ? ['#ff8fc4', '#f0387f', '#a3124f'] : ['#ffc46b', '#f58f1d', '#a85607'], y = p.y + down * 4;
  c.fillStyle = 'rgba(40,16,90,0.30)'; c.beginPath(); c.ellipse(p.x, p.y + 6, r * 1.09, r * 1.05, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = lo; c.beginPath(); c.arc(p.x, p.y + 4, r, 0, Math.PI * 2); c.fill();
  let g = c.createRadialGradient(p.x - r * 0.35, y - r * 0.5, r * 0.1, p.x, y, r * 1.05); g.addColorStop(0, down ? mid : hi); g.addColorStop(0.55, mid); g.addColorStop(1, lo); c.fillStyle = g; c.beginPath(); c.arc(p.x, y, r, 0, Math.PI * 2); c.fill();
  g = c.createLinearGradient(0, y - r, 0, y); g.addColorStop(0, `rgba(255,255,255,${down ? 0.25 : 0.6})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(p.x, y - r * 0.42, r * 0.68, r * 0.42, 0, 0, Math.PI * 2); c.fill();
  c.font = `900 ${Math.round(r * 0.8)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = r * 0.16; c.lineJoin = 'round'; c.strokeStyle = lo; c.strokeText(label, p.x, y + r * 0.06); c.fillStyle = '#fff'; c.fillText(label, p.x, y + r * 0.06);
}

/** 動かない所（本体・枠・十字キー・B など）。大きさが変わったときだけ描く */
function drawBody(c: CanvasRenderingContext2D, W: number, H: number, L: Lay) {
  c.clearRect(0, 0, W, H);
  const b = L.body, bz = L.bezel;
  if (b.r) { c.fillStyle = 'rgba(8,3,26,0.55)'; rr(c, b.x - 2, b.y + 8, b.w + 4, b.h + 4, b.r + 4); c.fill(); }
  // 本体：プラスチックの立体（上から光。ふちに明るい線、下に影）
  let g = c.createLinearGradient(b.x, b.y, b.x + b.w * 0.35, b.y + b.h); g.addColorStop(0, '#e6dcff'); g.addColorStop(0.4, '#cbbbfb'); g.addColorStop(1, '#9d84ea');
  c.fillStyle = g; rr(c, b.x, b.y, b.w, b.h, b.r); c.fill();
  c.save(); rr(c, b.x, b.y, b.w, b.h, b.r); c.clip();
  g = c.createLinearGradient(b.x, 0, b.x + b.w, 0); g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(0.035, 'rgba(255,255,255,0)'); g.addColorStop(0.955, 'rgba(60,24,130,0)'); g.addColorStop(1, 'rgba(60,24,130,0.34)'); c.fillStyle = g; c.fillRect(b.x, b.y, b.w, b.h);
  // こまかいざらざら（プラスチックの手ざわり）
  c.fillStyle = 'rgba(255,255,255,0.10)'; for (let i = 0; i < 900; i++) { const x = b.x + ((i * 7919) % 1000) / 1000 * b.w, y = Math.max(0, b.y) + ((i * 104729) % 997) / 997 * Math.min(H, b.h); c.fillRect(x, y, 1, 1); }
  c.restore();
  if (b.r) { c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 2; rr(c, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, b.r - 1); c.stroke(); }
  // 画面のまわりの黒い枠（少しへこんで見えるように、下に明るい線）
  const R = [16, 16, 40, 16]; c.fillStyle = 'rgba(255,255,255,0.5)'; rr(c, bz.x, bz.y + 2.5, bz.w, bz.h, R); c.fill();
  g = c.createLinearGradient(0, bz.y, 0, bz.y + bz.h); g.addColorStop(0, '#1d1638'); g.addColorStop(1, '#342a5c'); c.fillStyle = g; rr(c, bz.x, bz.y, bz.w, bz.h, R); c.fill();
  c.strokeStyle = 'rgba(10,4,30,0.8)'; c.lineWidth = 1.5; rr(c, bz.x, bz.y, bz.w, bz.h, R); c.stroke();
  c.font = `900 ${L.foot * 0.5}px ${FONT}`; c.fillStyle = '#a79ddb'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NA MATRIX WITH STEREO SOUND', bz.x + bz.w / 2 - 6, L.sy + L.sh + L.foot * 0.56 + 2);
  // 画面の穴とガラスの映りこみ
  c.save(); c.globalCompositeOperation = 'destination-out'; rr(c, L.sx, L.sy, L.sw, L.sh, 5); c.fill(); c.restore();
  c.save(); rr(c, L.sx, L.sy, L.sw, L.sh, 5); c.clip();
  g = c.createLinearGradient(L.sx, L.sy, L.sx + L.sw * 0.7, L.sy + L.sh); g.addColorStop(0, 'rgba(255,255,255,0.17)'); g.addColorStop(0.32, 'rgba(255,255,255,0.05)'); g.addColorStop(0.33, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(L.sx, L.sy, L.sw, L.sh);
  g = c.createLinearGradient(0, L.sy, 0, L.sy + 12); g.addColorStop(0, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(L.sx, L.sy, L.sw, 12); c.restore();
  c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 2; rr(c, L.sx, L.sy, L.sw, L.sh, 5); c.stroke();
  // ロゴ
  { const fs = clamp(b.w * (L.wide ? 0.02 : 0.05), 13, 24); c.font = `italic 900 ${fs}px ${FONT}`; c.textAlign = 'left'; const w0 = c.measureText('NA BOY').width, w1 = fs * 0.52, x0 = L.logo.c ? L.logo.x - (w0 + 6 + w1 * 5) / 2 : L.logo.x;
    c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillText('NA BOY', x0, L.logo.y + 1.2); c.fillStyle = '#4b1f9e'; c.fillText('NA BOY', x0, L.logo.y);
    c.font = `900 ${fs * 0.58}px ${FONT}`; ['C', 'O', 'L', 'O', 'R'].forEach((ch, i) => { c.fillStyle = ['#e0186c', '#f08a00', '#0f9a4a', '#1f6ff0', '#7a2fe0'][i]; c.fillText(ch, x0 + w0 + 7 + i * w1, L.logo.y + fs * 0.1); }); }
  // 十字キー
  { const { x, y, s } = L.dpad, a = s * 0.36; g = c.createRadialGradient(x, y, s * 0.3, x, y, s * 1.3); g.addColorStop(0, 'rgba(70,34,150,0.32)'); g.addColorStop(1, 'rgba(70,34,150,0.02)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 1.3, 0, Math.PI * 2); c.fill();
    const cross = (dy: number) => { c.beginPath(); (c as any).roundRect(x - a, y - s + dy, a * 2, s * 2, 6); (c as any).roundRect(x - s, y - a + dy, s * 2, a * 2, 6); c.fill(); };
    c.fillStyle = '#0d0820'; cross(5); g = c.createLinearGradient(0, y - s, 0, y + s); g.addColorStop(0, '#4a4070'); g.addColorStop(1, '#241b42'); c.fillStyle = g; cross(0);
    g = c.createRadialGradient(x, y - 1, 1, x, y, a * 0.8); g.addColorStop(0, '#1a1232'); g.addColorStop(1, '#3a3160'); c.fillStyle = g; c.beginPath(); c.arc(x, y, a * 0.68, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#8d82bd'; for (const [dx, dy, r] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, -Math.PI / 2], [1, 0, Math.PI / 2]]) { c.save(); c.translate(x + dx * s * 0.7, y + dy * s * 0.7); c.rotate(r); c.beginPath(); c.moveTo(0, -a * 0.36); c.lineTo(a * 0.36, a * 0.22); c.lineTo(-a * 0.36, a * 0.22); c.closePath(); c.fill(); c.restore(); } }
  roundBtn(c, L.B, L.rA * 0.86, 'B', 0, 'b');
  for (const [p, label] of [[L.sel, 'SELECT'], [L.start, 'START']] as [P2, string][]) {
    c.save(); c.translate(p.x, p.y); c.rotate(-0.42); c.fillStyle = 'rgba(60,24,130,0.4)'; rr(c, -17, -3, 34, 11, 5.5); c.fill(); g = c.createLinearGradient(0, -6, 0, 6); g.addColorStop(0, '#8d80bf'); g.addColorStop(1, '#5a4b92'); c.fillStyle = g; rr(c, -17, -5.5, 34, 11, 5.5); c.fill(); c.restore();
    c.font = `900 8px ${FONT}`; c.fillStyle = '#4b1f9e'; c.textAlign = 'center'; c.fillText(label, p.x, p.y + 18);
  }
  { c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = L.spk.x + i * 8, y = L.spk.y; c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 4; c.beginPath(); c.moveTo(x + 1, y + 1.5); c.lineTo(x + 13, y - 20.5); c.stroke(); c.strokeStyle = 'rgba(66,28,140,0.55)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 12, y - 22); c.stroke(); } c.lineCap = 'butt'; }
}

/** リズムの帯の、役の顔（きあきあ＝きつねの耳、しあしあ＝うさぎの耳） */
function face(c: CanvasRenderingContext2D, who: 'shia' | 'kia', x: number, y: number, r: number) {
  const col = who === 'kia' ? '#fcba32' : '#ae65fd'; c.fillStyle = col; c.strokeStyle = '#1b1830'; c.lineWidth = Math.max(1.2, r * 0.14); c.lineJoin = 'round';
  for (const s of [-1, 1]) { c.beginPath(); if (who === 'kia') { c.moveTo(x + s * r * 0.95, y - r * 0.1); c.lineTo(x + s * r * 0.86, y - r * 1.25); c.lineTo(x + s * r * 0.12, y - r * 0.8); } else c.ellipse(x + s * r * 0.45, y - r * 1.05, r * 0.24, r * 0.68, s * 0.18, 0, Math.PI * 2); c.closePath(); c.fill(); c.stroke(); }
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y + r * 0.28, r * 0.74, r * 0.62, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2a1850'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * r * 0.34, y + r * 0.24, r * 0.12, r * 0.2, 0, 0, Math.PI * 2); c.fill(); }
}

/** できばえ：2＝ぜんぶ当たり、1＝だいたい、0＝もう一歩 */
export function gradeOf(notes: NoteState[]) { const n = notes.length, ok = notes.filter((x) => x.res && x.res !== 'miss').length; return !n ? 1 : ok === n ? 2 : ok >= n * 0.6 ? 1 : 0; }

const HeavenStage: React.FC<Props> = ({ getTime, notesRef, scheduleRef, visible, band }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<HTMLCanvasElement>(null);
  /** 動かない所（本体・枠・十字キーなど）。大きさが変わったときだけ描く（毎コマ写さない） */
  const statRef = useRef<HTMLCanvasElement>(null);
  const visRef = useRef(visible); visRef.current = visible;
  const bandRef = useRef(band); bandRef.current = band;

  useEffect(() => { loadRH(); }, []);

  useEffect(() => {
    const root = rootRef.current, mount = mountRef.current, fgc = fgRef.current, stat = statRef.current;
    if (!root || !mount || !fgc || !stat) return;
    const fx = fgc.getContext('2d')!;
    let raf = 0, lastDraw = 0, drawCost = 10, attached = false, pressAt = -9, statKey = '', dirty = true, force = false, layKey = '', L: Lay | null = null;
    let slow = 16, lastFrame = 0, step = 32;
    let secOf: HeavenSec | null = null, preOf: HeavenSec | null = null, mine: NoteState[] = [];
    const st: PlayState = { b: 0, t: 0, calls: [], notes: [], end: 16, grade: 0 };
    // 押したら A ボタンがへこむ（キーボード・タップどちらでも）。ミニゲームの絵も、押した瞬間のコマですぐ描き直す
    const onPress = () => { if (visRef.current) { pressAt = performance.now(); force = true; } };
    window.addEventListener('keydown', onPress, true);
    window.addEventListener('pointerdown', onPress, true);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const vis = visRef.current;
      const W = root.clientWidth, H = root.clientHeight, dpr = Math.min(1.5, window.devicePixelRatio || 1);   // 本体とボタンの絵は 1.5 倍まで（軽くするため）
      const t = getTime(), segs = scheduleRef.current, k0 = segIndexAt(segs, t), sec = segs[k0].sec;
      const now = performance.now();
      if (!vis || !sec) {          // 出番でないときは何もしない（一度だけ消しておく）
        if (dirty) { fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, fgc.width, fgc.height); stat.getContext('2d')!.clearRect(0, 0, stat.width, stat.height); statKey = ''; dirty = false; }
        // 次の出番の背景の絵を、前もって読んでおく（出てきた瞬間から背景があるように）
        const nx = segs.find((s, i) => i > k0 && s.sec)?.sec;
        if (nx && nx !== preOf) { const E = rhReady(); if (E) { preOf = nx; E.loadBg(nx.game); } }
        lastFrame = 0; return;
      }
      if (W < 2 || H < 2) return;          // まだ大きさがない（画面に出る前）
      dirty = true; stopWarm();
      if (fgc.width !== Math.round(W * dpr) || fgc.height !== Math.round(H * dpr)) { fgc.width = Math.round(W * dpr); fgc.height = Math.round(H * dpr); }
      const lk = `${W}|${H}|${Math.round(bandRef.current.y0)}`;
      if (lk !== layKey || !L) { layKey = lk; L = consoleLayout(W, H, bandRef.current); Object.assign(mount.style, { left: `${L.sx}px`, top: `${L.sy}px`, width: `${L.sw}px`, height: `${L.sh}px` }); }
      const def = HEAVEN_GAMES[sec.game], into = t - sec.t0;

      // ── いまの状態（お手本・あなたの拍・押したとき） ──
      if (secOf !== sec) {
        secOf = sec; mine = notesRef.current.filter((n) => n.hv && n.t >= sec.t0 && n.t < sec.t1);
        st.calls = sec.pairs.flatMap((p) => p.pat.map((x, k) => ({ b: (p.c0 + x - sec.head) / 2, k })));
        st.notes = mine.map((n) => ({ b: (n.i - sec.head) / 2, k: n.hv!.k, hit: null, miss: null }));      // 8 分の番号から（割り算の誤差で、小節の頭がずれないように）
        st.end = sec.pairs.length * 8;
      }
      const b = (t - sec.h0) / BEAT;
      st.b = b; st.t = t;
      mine.forEach((n, i) => { const s = st.notes[i]; if (!n.res) return; if (n.res === 'miss') { if (s.miss == null) { s.miss = b; force = true; } } else if (s.hit == null) { s.hit = b; s.j = n.res; force = true; } });
      if (b >= st.end - 0.2) st.grade = gradeOf(mine);

      // ── 画面の中：ミニゲーム ──
      const E = rhReady();
      if (E) {
        if (!attached) {
          const css = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block';
          if (E.glCanvas) { E.glCanvas.style.cssText = css; mount.appendChild(E.glCanvas); }
          E.canvas.style.cssText = css + ';pointer-events:none'; mount.appendChild(E.canvas); attached = true;
        }
        // ふだんは 1 秒に 30 回。余裕のある端末では 60 回まで上げ、重い端末では減らす（押す処理が遅れないように）。押した瞬間・のがした瞬間はすぐ描く
        if (lastFrame) slow = slow * 0.94 + Math.min(100, now - lastFrame) * 0.06; lastFrame = now;
        step = drawCost < 5 && slow < 18.5 ? 15 : Math.min(66, Math.max(31, drawCost * 2.4));
        if (force || now - lastDraw > step) {
          lastDraw = now; force = false;
          try { E.playGame(sec.game, st, { into }); } catch (e) { console.warn(e); }
          drawCost = drawCost * 0.85 + (performance.now() - now) * 0.15;
        }
      }
      // ── 動かない所 ──
      const key = `${lk}|${dpr}`;
      if (key !== statKey) { statKey = key; stat.width = Math.round(W * dpr); stat.height = Math.round(H * dpr); const c = stat.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0); drawBody(c, W, H, L); }

      // ── 動く所 ──
      const c = fx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); c.textBaseline = 'middle'; c.lineJoin = 'round';
      const pair = clamp(Math.floor(b / 8), 0, sec.pairs.length - 1), L8 = b - pair * 8, myTurn = b >= 0 && L8 >= 3.45 && b < st.end, over = b >= st.end;
      if (!E) { c.fillStyle = '#9bbc0f'; c.fillRect(L.sx, L.sy, L.sw, L.sh); c.fillStyle = '#306230'; c.font = `900 15px ${FONT}`; c.textAlign = 'center'; c.fillText('じゅんびちゅう…', L.sx + L.sw / 2, L.sy + L.sh / 2); }

      // リズムの帯（画面のすぐ上）：左に「だれの番か」、右に 4 拍のマス
      {
        const x0 = L.bezel.x + 6, y0 = L.bezel.y + 5, h = L.strip - 9, w = L.bezel.w - 12, p = sec.pairs[pair], tagW = clamp(w * 0.34, 100, 168), mine8 = L8 >= 4;
        const col = over ? '#6b5aa8' : myTurn ? '#ff3f9b' : '#f59e0b', flip = b < 0 ? 0 : Math.min(1, Math.abs(L8 - 3.45) * 3.2), pop = b >= 0 && !over ? 1 + 0.12 * (1 - outE(flip)) : 1;
        c.fillStyle = 'rgba(255,255,255,0.08)'; rr(c, x0, y0, w, h, 10); c.fill();
        c.save(); c.translate(x0 + tagW / 2, y0 + h / 2); c.scale(pop, pop); c.fillStyle = col; rr(c, -tagW / 2, -h / 2, tagW, h, 10); c.fill();
        const who = myTurn ? def.who : def.call; face(c, who, -tagW / 2 + h * 0.56, h * 0.08, h * 0.29);
        c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `900 ${Math.min(h * 0.44, (tagW - h * 1.08) / 4.7)}px ${FONT}`; c.fillText(over ? 'おわり' : myTurn ? 'まねして！' : b < 0 ? 'みててね' : 'お手本', h * 0.47, 1); c.restore();
        // 4 拍のマス
        const gx = x0 + tagW + 14, gw = w - tagW - 24, cx = (pos: number) => gx + (pos + 0.6) / 7.4 * gw, cy = y0 + h / 2;
        c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx(-0.3), cy); c.lineTo(cx(6.6), cy); c.stroke();
        for (let q = 0; q < 8; q += 2) { c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(cx(q) - 1, cy - h * 0.2, 2, h * 0.4); }
        if (b >= -0.3 && !over && p) p.pat.forEach((x, k) => {
          const heard = L8 >= x / 2 - 0.02, X = cx(x), R = h * 0.27;
          if (!mine8) { if (!heard) return; const a = L8 - x / 2, s = 1 + 0.7 * Math.exp(-Math.max(0, a) * 5); c.fillStyle = '#ffb02e'; c.beginPath(); c.arc(X, cy, R * s, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); return; }
          const i = st.notes.findIndex((n) => n.k === k && n.b >= pair * 8 + 4 && n.b < pair * 8 + 8), n = st.notes[i]; if (!n) return;
          if (n.hit != null) { const a = b - n.hit, s = 1 + 0.8 * Math.exp(-a * 5); c.fillStyle = JC[n.j!] || '#ffe14d'; c.beginPath(); c.arc(X, cy, R * s, 0, Math.PI * 2); c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); }
          else if (n.miss != null) { c.strokeStyle = '#8f86b8'; c.lineWidth = 3; c.beginPath(); c.moveTo(X - R * 0.7, cy - R * 0.7); c.lineTo(X + R * 0.7, cy + R * 0.7); c.moveTo(X + R * 0.7, cy - R * 0.7); c.lineTo(X - R * 0.7, cy + R * 0.7); c.stroke(); }
          else { const near = clamp01(1 - (n.b - b) / 1.2); c.fillStyle = `rgba(255,63,155,${0.18 + 0.5 * near})`; c.beginPath(); c.arc(X, cy, R, 0, Math.PI * 2); c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#ff8fc4'; c.stroke(); }
        });
        // いまの位置（白い玉。拍ではずむ）
        if (b >= -0.3 && !over) { const pos = (((L8 % 4) + 4) % 4) * 2, X = cx(Math.min(7, pos)), f = (pos / 2) % 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(X, cy - h * 0.36 * Math.abs(Math.sin(Math.PI * f)) - 1, h * 0.11, 0, Math.PI * 2); c.fill(); c.globalAlpha = 0.35; c.fillRect(X - 0.8, cy - h * 0.42, 1.6, h * 0.84); c.globalAlpha = 1; }
        else if (b < 0) { const left = Math.ceil(-b); c.textAlign = 'center'; c.font = `900 ${h * 0.52}px ${FONT}`; c.fillStyle = '#fff'; c.fillText(left <= 2 ? ['せー', 'の'][2 - left] : def.title, cx(3.1), cy + 1); }
      }

      // A ボタンと、ちぢむリング
      const press = now - pressAt < 130 ? 1 : 0;
      roundBtn(c, L.A, L.rA, 'A', press, 'a');
      { const lead = 2 * BEAT, r0 = L.rA;
        c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.65)'; c.setLineDash([3, 4]); c.beginPath(); c.arc(L.A.x, L.A.y, r0 + 5, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        for (const n of mine) {
          if (n.t < t - 0.5) continue; if (n.t > t + lead) break;
          const dt = n.t - t;
          if (dt >= -0.05 && !n.res) { const u = Math.max(0, dt) / lead, r = r0 * (1 + 2.1 * u) + 5, al = Math.min(1, (1 - u) * 3); c.globalAlpha = al; c.lineWidth = 5; c.strokeStyle = 'rgba(90,20,120,0.35)'; c.beginPath(); c.arc(L.A.x, L.A.y, r, 0, Math.PI * 2); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#fff'; c.beginPath(); c.arc(L.A.x, L.A.y, r, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
        }
        st.notes.forEach((n) => { if (n.hit == null) return; const a = (b - n.hit) * BEAT; if (a >= 0 && a < 0.4) { const k = a / 0.4; c.globalAlpha = 1 - k; c.lineWidth = 7 * (1 - k) + 1; c.strokeStyle = JC[n.j!] || '#fff'; c.beginPath(); c.arc(L!.A.x, L!.A.y, r0 + 5 + 38 * outE(k), 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; } });
      }

      // 画面の中の文字：はじめのタイトル、判定、できばえ
      const mx = L.sx + L.sw / 2, big = L.sw / 300;
      const label = (s: string, x: number, y: number, fs: number, col: string, sc = 1, rot = 0, al = 1, line = '#2a1060') => { c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(rot); c.scale(sc, sc); c.font = `900 ${fs}px ${FONT}`; c.textAlign = 'center'; c.lineWidth = fs * 0.26; c.strokeStyle = line; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); };
      const dur = sec.h0 - sec.t0 - 0.42;
      if (into < dur + 0.3) {
        const inK = backE(into / 0.28), out = clamp01((into - dur) / 0.3), y = L.sy + L.sh * 0.17;
        c.save(); c.globalAlpha = 1 - out; c.translate(mx, y - 30 * out); c.scale(0.6 + 0.4 * inK, 0.6 + 0.4 * inK); c.rotate(-0.03); c.font = `900 ${23 * big}px ${FONT}`; const w = Math.max(c.measureText(def.title).width + 40 * big, 190 * big), h = 62 * big;
        c.fillStyle = 'rgba(20,8,60,0.35)'; rr(c, -w / 2, -h / 2 + 5, w, h, 16 * big); c.fill(); c.fillStyle = '#fff'; rr(c, -w / 2, -h / 2, w, h, 16 * big); c.fill(); c.lineWidth = 4 * big; c.strokeStyle = '#ff3f9b'; c.stroke();
        c.textAlign = 'center'; c.fillStyle = '#2a1060'; c.fillText(def.title, 0, -9 * big); c.font = `900 ${Math.min(11.5 * big, (w - 18 * big) / Math.max(1, def.how.length) * 1.02)}px ${FONT}`; c.fillStyle = '#d3156e'; c.fillText(def.how, 0, 15 * big); c.restore();
      }
      if (over) {
        const a = (b - st.end) * BEAT, g = st.grade; if (a > 0.05) { const s = 0.5 + 0.5 * backE((a - 0.05) / 0.25); label(g === 2 ? 'カンペキ！' : g === 1 ? 'いいかんじ' : 'もういっぽ', mx, L.sy + L.sh * 0.17, 33 * big, g === 2 ? '#ffe14d' : g === 1 ? '#ffffff' : '#c9d4ff', s, -0.05, clamp01(a / 0.1), g === 0 ? '#3a3f7a' : '#d3156e'); }
      } else {
        // いちばん新しい判定（画面の上のほう。役のうえ）
        let J: { s: string; col: string; a: number } | null = null;
        for (const n of st.notes) { const at = n.hit ?? n.miss; if (at == null) continue; const a = (b - at) * BEAT; if (a < 0 || a > 0.55) continue; if (!J || a < J.a) J = n.hit != null ? { s: n.j === 'perfect' ? 'ぴったり！' : n.j === 'great' ? 'いいね！' : 'おしい', col: JC[n.j!], a } : { s: 'あっ…', col: '#c9d4ff', a }; }
        if (J) label(J.s, mx, L.sy + L.sh * 0.15 - 8 * outE(J.a / 0.5), 25 * big, J.col, 0.7 + 0.3 * backE(J.a / 0.14), 0, 1 - clamp01((J.a - 0.35) / 0.2));
      }
    };
    loop();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onPress, true);
      window.removeEventListener('pointerdown', onPress, true);
      const E = rhReady(); if (E) { if (E.canvas.parentNode === mount) mount.removeChild(E.canvas); if (E.glCanvas && E.glCanvas.parentNode === mount) mount.removeChild(E.glCanvas); }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={rootRef} className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true"
      // 見えないときは visibility も消して、重ねて描く手間をなくす（消えるときはふわっと消えてから）
      style={{ opacity: visible ? 1 : 0, visibility: visible ? 'visible' : 'hidden', transform: visible ? 'none' : 'translateY(7%) scale(0.97)', transition: visible ? 'opacity 160ms, transform 380ms cubic-bezier(0.2,1.2,0.4,1)' : 'opacity 200ms, transform 200ms, visibility 0s linear 200ms' }}>
      <div ref={mountRef} className="absolute overflow-hidden" />
      <canvas ref={statRef} className="absolute inset-0 w-full h-full" />
      <canvas ref={fgRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
};

export default HeavenStage;
