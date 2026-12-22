import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Ending } from '../types';
import Shiashia3D, { ShiashiaMood, HEADROOM_K } from './Shiashia3D';
import { Flame } from './BurnFx';
import Prop3D, { PropItem } from './Prop3D';
import { RARITY_LABEL } from '../utils/naEffects';
import { startEndingSfx, EndingSfx } from '../utils/endingSfx';
import { requestShot, captureScene } from '../utils/shareShot';
import { stageUrl, isPortrait } from '../utils/stages';

interface Props {
  ending: Ending;
  isNew: boolean;
  onDone: () => void;
  volume?: number;
  audioCtx?: AudioContext | null;   // ゲーム中の AudioContext（スマホで効果音を確実に鳴らすため）
  /** 10秒・30秒で遊んだとき：フルだとエンディングが変わるかも、と案内する */
  notFull?: boolean;
}

/** 画面の大きさ（スマホで大きさを合わせる） */
function useViewport() {
  const read = () => ({ w: window.innerWidth || 390, h: window.innerHeight || 844 });
  const [vp, setVp] = useState(read);
  useEffect(() => {
    const on = () => setVp(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return vp;
}

/**
 * タイプライター：全行を順に表示する。
 * 何文字目まで出すかは「始まってからの時間」で決める（重い端末でタイマーが遅れても、最後の行まで必ず出る）
 */
function useTypewriter(lines: string[], totalMs: number, onChar?: () => void, lineGapMs = 500, startDelay = 900) {
  const [shown, setShown] = useState<string[]>([]);
  const onCharRef = useRef(onChar);
  onCharRef.current = onChar;
  useEffect(() => {
    const all = lines.reduce((a, l) => a + l.length, 0);
    // しめの一言が出る前（全体の 8 割）に読み終わる速さ。ゆっくりでも 1 文字 55ms まで
    const charMs = Math.max(24, Math.min(55, (totalMs * 0.8 - startDelay - lineGapMs * (lines.length - 1)) / Math.max(1, all)));
    const t0 = performance.now();
    let count = -1;
    const iv = window.setInterval(() => {
      let t = performance.now() - t0 - startDelay, n = 0, last = '';
      const out: string[] = [];
      for (const l of lines) {
        if (t < 0) break;
        const k = Math.min(l.length, 1 + Math.floor(t / charMs));
        out.push(l.slice(0, k)); n += k; last = l[k - 1] ?? '';
        if (k < l.length) break;
        t -= (l.length - 1) * charMs + lineGapMs;
      }
      if (n === count) return;
      count = n; setShown(out);
      if (last && !/[\s　…。、・（）「」]/.test(last)) onCharRef.current?.();
      if (n >= all) clearInterval(iv);
    }, 28);
    return () => clearInterval(iv);
  }, [lines, totalMs, lineGapMs, startDelay]);
  return shown;
}

const Stars: React.FC<{ count?: number }> = ({ count = 60 }) => {
  const stars = useMemo(() => Array.from({ length: count }).map((_, i) => ({
    id: i, left: Math.random() * 100, top: Math.random() * 100, size: 1 + Math.random() * 3, dur: 0.8 + Math.random() * 2,
  })), [count]);
  return (
    <>
      {stars.map((s) => (
        <div key={s.id} className="absolute rounded-full bg-white twinkle" style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, ['--dur' as any]: `${s.dur}s` }} />
      ))}
    </>
  );
};

const Confetti: React.FC<{ count?: number; colors?: string[] }> = ({ count = 60, colors = ['#fbbf24', '#f472b6', '#38bdf8', '#4ade80', '#fff'] }) => {
  const items = useMemo(() => Array.from({ length: count }).map((_, i) => ({
    id: i, left: Math.random() * 100, delay: Math.random() * 3, dur: 2.5 + Math.random() * 2.5, color: colors[i % colors.length], w: 6 + Math.random() * 8, h: 10 + Math.random() * 10,
  })), [count, colors]);
  return (
    <>
      {items.map((c) => (
        <div key={c.id} className="absolute top-0 confetti" style={{ left: `${c.left}%`, width: c.w, height: c.h, background: c.color, animationDelay: `${c.delay}s`, ['--dur' as any]: `${c.dur}s` }} />
      ))}
    </>
  );
};

/* ---- 絵文字を使わない小道具（SVG） ---- */
const Crown: React.FC = () => (
  <svg viewBox="0 0 100 70" className="w-[84px] h-[59px] md:w-[110px] md:h-[77px]" aria-hidden="true">
    <path d="M8 60 L14 22 L34 40 L50 10 L66 40 L86 22 L92 60 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="4" strokeLinejoin="round" />
    <rect x="8" y="58" width="84" height="10" rx="3" fill="#f59e0b" stroke="#b45309" strokeWidth="3" />
    <circle cx="50" cy="10" r="5" fill="#fff" stroke="#b45309" strokeWidth="2" />
    <circle cx="14" cy="22" r="4" fill="#fff" stroke="#b45309" strokeWidth="2" />
    <circle cx="86" cy="22" r="4" fill="#fff" stroke="#b45309" strokeWidth="2" />
  </svg>
);
const Ufo: React.FC = () => (
  <svg viewBox="0 0 160 80" className="w-[150px] h-[75px] md:w-[200px] md:h-[100px]" aria-hidden="true">
    <ellipse cx="80" cy="34" rx="30" ry="22" fill="#a5f3fc" stroke="#0e7490" strokeWidth="4" />
    <ellipse cx="80" cy="50" rx="74" ry="18" fill="#94a3b8" stroke="#1e293b" strokeWidth="4" />
    <ellipse cx="80" cy="46" rx="60" ry="10" fill="#cbd5e1" />
    {[-48, -24, 0, 24, 48].map((x) => <circle key={x} cx={80 + x} cy="58" r="5" fill="#fde047" stroke="#854d0e" strokeWidth="2" />)}
  </svg>
);


/* ---- 突拍子のないエンディング用の小道具 ---- */
const MiniUfo: React.FC<{ w: number; sign?: boolean }> = ({ w, sign }) => (
  <svg viewBox="0 0 100 50" style={{ width: w, height: w / 2 }} aria-hidden="true">
    <ellipse cx="50" cy="20" rx="18" ry="14" fill="#a5f3fc" stroke="#0e7490" strokeWidth="3" />
    <ellipse cx="50" cy="31" rx="46" ry="11" fill="#94a3b8" stroke="#1e293b" strokeWidth="3" />
    {[-30, -15, 0, 15, 30].map((x) => <circle key={x} cx={50 + x} cy="36" r="3" fill="#fde047" />)}
    {sign && <text x="50" y="25" fontSize="14" fontWeight="900" fill="#be185d" textAnchor="middle">な</text>}
  </svg>
);
const Dove: React.FC<{ w: number }> = ({ w }) => (
  <svg viewBox="0 0 60 40" style={{ width: w, height: w * 0.66 }} aria-hidden="true">
    <path d="M8 24 Q20 14 34 20 L50 12 L46 22 Q52 26 44 30 Q30 36 16 30 Z" fill="#fff" stroke="#94a3b8" strokeWidth="2" strokeLinejoin="round" />
    <path d="M24 20 Q30 2 44 4 Q36 12 34 20 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="2" strokeLinejoin="round" className="wing-flap" style={{ transformOrigin: '30px 20px' }} />
    <circle cx="13" cy="23" r="1.6" fill="#334155" />
    <path d="M6 24 L2 26 L7 26" fill="#fbbf24" />
  </svg>
);
/**
 * エンディングの 3D 小物（Kenney の CC0 フリー素材の家具・食べ物と、3D のねこ）。
 * 単位はしあしあと同じ（しあしあの背が 800 くらい）。E はスマホでも画面に入る横の位置
 */
function endingProps(scene: string, p: number, E: number): PropItem[] | null {
  const dull: [number, number, number] = [0.7, 0.72, 0.84];
  switch (scene) {
    case 'cat': {
      const lx = -E * 0.6;
      return [
        { id: 'lap', model: 'laptop', x: lx, z: 70, rot: 50, S: 1050 },
        { id: 'cat', model: 'cat', x: p < 0.02 ? lx - 1500 : lx, y: p > 0.3 ? 16 : 0, z: 110, catMode: p > 0.3 ? 'sit' : 'walk' },
      ];
    }
    case 'bottom': return [
      { id: 'box', model: 'cardboardBoxOpen', x: E * 0.85, z: 20, rot: -15, S: 1300, tint: dull },
      ...(p > 0.45 ? [{ id: 'cat', model: 'cat', x: E * 0.85, y: 10, z: 60, catMode: 'sit' as const }] : []),
    ];
    case 'sleep': return null;
    case 'lucky': return [
      { id: 'tbl', model: 'sideTable', x: E * 0.78, z: -20, S: 620 },
      ...(p > 0.28 ? [{ id: 'cake', model: 'cake', x: E * 0.78, y: 0.38 * 620, z: -20, S: 420, anim: 'drop' as const }] : []),
      ...(p > 0.4 ? [{ id: 'cup1', model: 'cupcake', x: -E * 0.72, z: 40, S: 520, anim: 'drop' as const }] : []),
      ...(p > 0.52 ? [{ id: 'cup2', model: 'donutSprinkles', x: -E * 0.45, z: 160, S: 620, anim: 'drop' as const }] : []),
    ];
  }
  return null;
}

/**
 * シーンごとの背景の絵（Blender で作って焼いたもの。public/stage）と、その上にかける色。
 * 同じ絵でも、時間（p）と色で場面を変える
 */
interface Back { id: string; tint?: string; filter?: string }
function backOf(scene: string, p: number): Back | null {
  switch (scene) {
    case 'explode': return p > 0.55 ? { id: 'city', tint: 'linear-gradient(180deg, rgba(255,120,20,0.45), rgba(255,60,10,0.6))' } : { id: 'city' };
    case 'rocket': return { id: p < 0.53 ? 'city' : 's5' };
    case 'fire': return { id: 's3', tint: 'linear-gradient(180deg, rgba(60,4,10,0.55) 0%, rgba(150,16,10,0.45) 55%, rgba(255,90,10,0.55) 100%)' };
    case 'lucky': return { id: 's4', tint: 'linear-gradient(180deg, rgba(190,40,160,0.42), rgba(255,120,190,0.3))' };
    case 'legend': return { id: 's4', tint: 'linear-gradient(180deg, rgba(120,70,0,0.35), rgba(255,190,40,0.34))' };
    case 'nafy': return { id: 'nafy' };
    case 'god': return { id: 'heaven' };
    case 'bottom': return { id: 'alley' };
    case 'cat': return { id: 's0' };
    case 'sleep': return { id: 's0', tint: 'rgba(8,10,46,0.62)' };
    case 'glitch': return { id: 's3', filter: `hue-rotate(${Math.floor(p * 24) * 67}deg) contrast(1.3) saturate(1.6)`, tint: 'rgba(0,0,0,0.35)' };
    case 'timeloop': return { id: 'clock' };
    case 'mirror': return { id: 'mirror' };
    case 'alien': return p > 0.78 ? { id: 's5' } : { id: 'citynight', tint: p > 0.35 ? 'rgba(60,160,40,0.12)' : undefined };
    case 'invasion': return { id: 'citynight', tint: p > 0.62 ? 'rgba(120,255,120,0.12)' : undefined };
    case 'cutoff': return { id: 's0', tint: 'rgba(4,3,16,0.66)', filter: 'saturate(0.45)' };
    case 'silent': return { id: 's0', tint: 'rgba(2,2,8,0.7)', filter: 'saturate(0.2)' };
    case 'dictator': return { id: 'palace' };
    case 'ban': return { id: 's1', tint: 'rgba(90,0,8,0.6)', filter: 'grayscale(0.8)' };
    case 'meteor': return p > 0.66 ? { id: 'city', tint: 'rgba(84,72,66,0.72)', filter: 'grayscale(0.5)' } : p > 0.42 ? { id: 'city', tint: 'linear-gradient(180deg, rgba(150,10,20,0.62), rgba(255,110,20,0.5))' } : { id: 'city', tint: 'linear-gradient(180deg, rgba(40,20,80,0.45), rgba(255,130,90,0.25))' };
    case 'peace': return { id: 'park' };
    case 'arcade': return { id: 'arcade' };
  }
  return null;
}
/** シェア画像を撮る時間（進み具合 0〜1）。書いてない場面は 0.68。いちばん絵になる瞬間に合わせる */
/** 横長の画面でのセリフの高さ（%）。上に札や UFO がある場面は、その下から */
const WIDE_TOP: Record<string, number> = { bottom: 23, cutoff: 23, silent: 22, arcade: 23, lucky: 26, alien: 25, invasion: 25, ban: 35 };
const CAP_AT: Record<string, number> = { god: 0.52, alien: 0.46, explode: 0.58, meteor: 0.56, cat: 0.6, rocket: 0.86 };
export const endingArt = (scene: string) => backOf(scene, 0)?.id ?? 's0';

const EndingScene: React.FC<Props> = ({ ending, isNew, onDone, volume = 0.6, audioCtx = null, notFull = false }) => {
  const [elapsed, setElapsed] = useState(0);
  const sfxRef = useRef<EndingSfx | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const lines = useTypewriter(ending.lines, ending.durationMs, () => sfxRef.current?.blip());
  const progress = Math.min(1, elapsed / ending.durationMs);
  const { w: vw, h: vh } = useViewport();

  useEffect(() => {
    const t0 = Date.now();
    const iv = setInterval(() => setElapsed(Date.now() - t0), 80);
    const done = setTimeout(onDone, ending.durationMs + 1200);
    const snap = setTimeout(() => requestShot('ending'), Math.min(4200, Math.max(1600, ending.durationMs * 0.45)));   // シェア画像用の名場面
    // シェア画像用に、エンディング画面そのものを撮る（途中で飛ばされてもいいように 2 回。あとの方を使う）
    const cap = (k: number, lo: number, hi: number) => setTimeout(() => { if (rootRef.current) captureScene(rootRef.current); }, Math.min(hi, Math.max(lo, ending.durationMs * k)));
    const cap1 = cap(0.32, 1800, 3200), cap2 = cap(CAP_AT[ending.scene] ?? 0.68, 3400, 9000);
    sfxRef.current = startEndingSfx(ending.scene, ending.durationMs, volume, audioCtx);
    return () => { clearInterval(iv); clearTimeout(done); clearTimeout(snap); clearTimeout(cap1); clearTimeout(cap2); sfxRef.current?.stop(); sfxRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ending.id]);

  // スマホでも重ならない大きさ
  const wideView = vw > vh * 1.1;      // PC など横長の画面では、高さに合わせて大きく見せる
  const charSize = Math.round(wideView ? Math.min(460, vh * 0.47) : Math.min(300, vw * 0.72, vh * 0.36));
  const mirrorSize = Math.round(wideView ? Math.min(440, vw * 0.4, vh * 0.45) : Math.min(300, vw * 0.47, vh * 0.34));
  // 3D 小物の帯：しあしあと同じ大きさ（1 単位＝U px）。E＝画面の端より少し内側の位置
  const stripH = charSize;
  const U = stripH / 879;
  const propE = Math.min(520, vw / 2 / U - 120);

  // --- シーンごとの背景・キャラ・演出 ---
  let bg = 'bg-slate-900';
  let mood: ShiashiaMood = 'dance';
  let charClass = '';
  let charStyle: React.CSSProperties = {};
  let extra: React.ReactNode = null;
  let wrapperClass = '';
  let linesTop = 'top-[25%] md:top-[30%]';

  switch (ending.scene) {
    case 'explode': {
      const boom = progress > 0.55;
      bg = boom ? 'bg-orange-100' : 'bg-gradient-to-b from-pink-100 to-white';
      mood = boom ? 'fly' : 'dance';
      if (boom) charStyle = { transform: `translateY(-${((progress - 0.55) * 300).toFixed(1)}vh)`, transition: 'transform 0.1s linear' };
      wrapperClass = boom ? 'shake-hard' : '';
      extra = (
        <>
          {boom && <div className="absolute inset-0 bg-white flash-white" />}
          {boom && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[140vmax] h-[140vmax] rounded-full opacity-70 animate-ping" style={{ background: 'radial-gradient(circle, #fde047 0%, #f97316 45%, #dc2626 100%)' }} />}
          {boom && (
            <div className="absolute top-[36%] left-0 right-0 flex justify-center">
              <div className="whitespace-nowrap text-6xl sm:text-7xl md:text-9xl font-black text-red-600 animate-impact drop-shadow-[6px_6px_0_#fff]" style={{ WebkitTextStroke: '3px #fff' }}>
                ドォォン！
              </div>
            </div>
          )}
          <Confetti count={boom ? 80 : 0} colors={['#f97316', '#ef4444', '#fde047']} />
        </>
      );
      break;
    }
    case 'rocket': {
      bg = 'bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-800';
      // 地上から飛び立つ → 宇宙ステージへ、上からふわっと降りてくる → 「な！」
      const k = Math.max(0, (progress - 0.387) / 0.125);      // 0.387＝音の「GO」のあと、噴射が始まる所
      if (progress < 0.53) {
        mood = k > 0 ? 'celebrate' : 'dance';
        charStyle = { transform: `translateY(${(-k * k * 120).toFixed(1)}vh)`, transition: 'transform 0.1s linear' };
        extra = progress > 0.27 ? (
          <div className="absolute inset-x-0 bottom-0 h-[34%] pointer-events-none" style={{ opacity: Math.min(1, (progress - 0.27) * 10) * Math.max(0.35, 1 - Math.max(0, k - 1)) }}>
            {Array.from({ length: 13 }).map((_, i) => {
              const r = 7 + ((i * 29) % 9), sp = (i - 6) * (3.4 + k * 3.6);
              return <div key={i} className="absolute rounded-full" style={{ left: `calc(50% + ${sp}vmin - ${r}vmin)`, bottom: `${((i * 17) % 7) - 6}vmin`, width: `${r * 2}vmin`, height: `${r * 2}vmin`, background: i % 3 ? '#ffffff' : '#ffe1b8', opacity: 0.92, transform: `scale(${(0.5 + Math.min(1.2, k) * 0.7).toFixed(2)})`, transition: 'transform 0.15s linear, left 0.15s linear' }} />;
            })}
          </div>
        ) : null;
      } else {
        const d = Math.min(1, (progress - 0.53) / 0.2), e = 1 - (1 - d) ** 3;
        mood = d < 1 ? 'ascend' : 'celebrate';
        charStyle = { transform: `translateY(${(-(1 - e) * 78).toFixed(1)}vh)`, transition: 'transform 0.1s linear' };
        extra = <Stars count={26} />;
      }
      break;
    }
    case 'fire': {
      bg = 'bg-gradient-to-b from-slate-900 via-red-950 to-orange-700';
      mood = 'dance';
      const comments = ['うるさい', 'な？', '好き', 'やめろ', '最高', 'な', '通報した', 'ななな', '登録した', '草', 'なんで', '神'];
      extra = (
        <>
          {Array.from({ length: 15 }).map((_, i) => (
            <Flame key={i} x={-8 + i * 7.4} s={20 + ((i * 37) % 11)} d={-(i % 7) * 0.13} c1={i % 3 ? '#ff6a1a' : '#e02b14'} c2={i % 2 ? '#ffd24a' : '#ffb02e'} loop />
          ))}
          {comments.map((c, i) => (
            <div key={i} className="absolute right-[-30%] comment-fly text-white font-bold text-lg sm:text-xl md:text-3xl drop-shadow"
              style={{ top: `${14 + (i * 6.5) % 62}%`, animationDelay: `${i * 0.5}s`, ['--dur' as any]: `${3 + (i % 3)}s` }}>
              {c}
            </div>
          ))}
        </>
      );
      break;
    }
    case 'lucky': {
      // 切り抜きがバズる：再生回数がぐんぐん回って、コメントとハートが流れる
      bg = 'bg-gradient-to-b from-fuchsia-300 via-pink-200 to-amber-100';
      mood = progress > 0.45 ? 'celebrate' : 'dance';
      linesTop = 'top-[30%] md:top-[32%]';
      const k = Math.min(1, progress / 0.55), views = Math.floor(10_000_000 * (k * k * (3 - 2 * k)));
      const COMS = ['この子だれ？', 'かわいい', '名前なに？', '「な」って何', '切り抜き助かる', '登録した', 'トレンド入りしてて草', 'な', '何回も見てる', '配信まだ？'];
      extra = (
        <>
          <Confetti count={progress > 0.45 ? 80 : 20} colors={['#f0abfc', '#fbbf24', '#fff', '#f472b6', '#38bdf8']} />
          <div className="absolute inset-0 bg-[conic-gradient(from_0deg,rgba(255,255,255,0)_0deg,rgba(255,255,255,0.5)_18deg,rgba(255,255,255,0)_36deg)] animate-[spin_7s_linear_infinite] opacity-50" />
          <div className="absolute top-[13%] md:top-[12%] left-0 right-0 flex justify-center pointer-events-none">
            <div className={`bg-white rounded-2xl border-4 border-fuchsia-400 shadow-[0_6px_0_rgba(0,0,0,0.15)] px-4 py-1.5 text-center ${progress > 0.55 ? 'animate-impact' : ''}`}>
              <div className="text-[10px] font-black text-slate-400 tracking-widest">切り抜き動画　再生回数</div>
              <div className="text-2xl sm:text-3xl font-black text-fuchsia-600 tabular-nums leading-tight">{views.toLocaleString()} 回</div>
            </div>
          </div>
          {COMS.map((c, i) => {
            const start = 0.06 + i * 0.07, u = (progress - start) / 0.38;
            if (u < 0 || u > 1) return null;
            return (
              <div key={i} className="absolute whitespace-nowrap bg-white/90 text-slate-700 font-black text-xs sm:text-sm rounded-full px-3 py-1 border-2 border-fuchsia-200 shadow pointer-events-none"
                style={{ top: `${22 + ((i * 37) % 50)}%`, left: `${105 - u * 130}%`, opacity: Math.min(1, u * 6, (1 - u) * 6) }}>{c}</div>
            );
          })}
          {progress > 0.4 && Array.from({ length: 12 }).map((_, i) => {
            const u = ((progress - 0.4) * 2.2 + i / 12) % 1;
            return <div key={'h' + i} className="absolute text-pink-500 font-black pointer-events-none" style={{ left: `${8 + ((i * 53) % 84)}%`, bottom: `${8 + u * 70}%`, opacity: 1 - u, fontSize: 18 + (i % 3) * 8 }}>♥</div>;
          })}
        </>
      );
      break;
    }
    case 'legend': {
      bg = 'bg-gradient-to-b from-amber-200 via-yellow-100 to-white';
      mood = 'celebrate';
      linesTop = 'top-[27%] md:top-[30%]';
      extra = (
        <>
          <Confetti count={90} colors={['#fbbf24', '#f59e0b', '#fff', '#fde68a']} />
          <div className="absolute inset-0 bg-[conic-gradient(from_0deg,rgba(255,255,255,0)_0deg,rgba(255,255,255,0.6)_20deg,rgba(255,255,255,0)_40deg)] animate-[spin_6s_linear_infinite] opacity-60" />
          <div className="absolute left-0 right-0 flex justify-center" style={{ bottom: `calc(6% + ${Math.round(charSize * 1.04)}px)` }}><div className="animate-bounce"><Crown /></div></div>
        </>
      );
      break;
    }
    case 'nafy': {
      bg = 'bg-pink-500';
      mood = 'spin';
      extra = (
        <>
          {Array.from({ length: 14 }).map((_, i) => (
            <div key={i} className="absolute text-white font-black animate-pulse" style={{ left: `${(i * 37) % 92}%`, top: `${8 + ((i * 53) % 60)}%`, fontSize: 26 + (i % 4) * 14, WebkitTextStroke: '8px #ff3f9b', paintOrder: 'stroke fill', animationDelay: `${(i % 7) * 0.13}s` }}>な</div>
          ))}
        </>
      );
      break;
    }
    case 'god': {
      bg = 'bg-gradient-to-b from-sky-200 via-white to-amber-100';
      mood = progress > 0.4 ? 'ascend' : 'celebrate';
      if (progress > 0.4) charStyle = { transform: `translateY(-${((progress - 0.4) * (wideView ? 14 : 26)).toFixed(1)}vh)`, transition: 'transform 0.1s linear' };
      extra = (
        <>
          <div className="absolute top-[26%] left-1/2 -translate-x-1/2 w-[90vmin] h-[90vmin] rounded-full" style={{ background: 'radial-gradient(circle, rgba(255,240,190,0.85) 0%, rgba(255,220,170,0.35) 40%, rgba(255,220,170,0) 70%)', opacity: Math.min(1, progress * 1.8) }} />
          <Confetti count={40} colors={['#fff', '#fde68a', '#fbcfe8']} />
        </>
      );
      break;
    }
    case 'bottom': {
      bg = 'bg-gradient-to-b from-slate-600 to-slate-800';
      mood = 'sad';
      extra = (
        <>
          {Array.from({ length: 40 }).map((_, i) => (
            <div key={i} className="absolute top-0 w-[2px] h-16 bg-sky-200/40 rain" style={{ left: `${(i * 61) % 100}%`, animationDelay: `${(i % 10) / 10}s`, ['--dur' as any]: `${0.6 + (i % 6) / 10}s` }} />
          ))}
          <div className="absolute top-[15%] left-0 right-0 flex justify-center"><div className="bg-slate-900/70 text-slate-300 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold">視聴者：3人（うち2人はbot）</div></div>
        </>
      );
      break;
    }
    case 'cat': {
      bg = 'bg-gradient-to-b from-sky-100 to-white';
      mood = progress > 0.45 ? 'shock' : 'dance';
      // 3D のねこがノートパソコンに乗って「な」と打つ（ねこは endingProps）
      extra = progress > 0.4 && progress < 0.78 ? (
        <div className="absolute z-10 -translate-x-1/2" style={{ left: vw / 2 - propE * 0.6 * U, bottom: `calc(6% + ${Math.round(330 * U)}px)` }}>
          <div className="bg-white border-4 border-slate-800 rounded-2xl px-5 py-2 text-3xl sm:text-4xl font-black text-slate-800 animate-impact">な</div>
        </div>
      ) : null;
      break;
    }
    case 'sleep': {
      bg = 'bg-slate-950';
      mood = 'sleep';
      extra = (
        <>
          {[0, 1, 2].map((i) => (
            <div key={i} className="zzz absolute bottom-[38%] left-[58%] text-4xl md:text-6xl text-sky-200 font-black" style={{ animationDelay: `${i * 0.8}s` }}>z</div>
          ))}
        </>
      );
      break;
    }
    case 'glitch': {
      bg = 'bg-black';
      mood = 'shock';
      wrapperClass = 'shake';
      extra = (
        <>
          <div className="glitch-layer absolute inset-0 bg-cyan-400/20 mix-blend-screen" />
          <div className="glitch-layer absolute inset-0 bg-red-500/20 mix-blend-screen" style={{ animationDelay: '0.13s' }} />
          <div className="absolute inset-0 font-mono text-[10px] text-green-400/60 leading-3 overflow-hidden p-2 break-all">
            {Array.from({ length: 70 }).map((_, i) => <div key={i}>{'な'.repeat(60 + (i * 7) % 40)}{' 0x'}{(i * 2654435761 % 0xffffff).toString(16)}</div>)}
          </div>
        </>
      );
      break;
    }
    case 'timeloop': {
      bg = 'bg-gradient-to-b from-indigo-900 to-purple-900';
      mood = 'idle';
      linesTop = 'top-[30%] md:top-[32%]';
      extra = (
        <>
          <Stars count={24} />
        </>
      );
      break;
    }
    case 'mirror': {
      bg = 'bg-gradient-to-r from-slate-100 via-white to-slate-100';
      mood = 'dance';
      extra = <div className="absolute top-0 bottom-0 left-1/2 w-1 -ml-0.5 bg-slate-300 shadow-[0_0_30px_#94a3b8]" />;
      break;
    }
    case 'alien': {
      bg = 'bg-gradient-to-b from-slate-950 to-indigo-900';
      mood = 'shock';
      linesTop = 'top-[29%] md:top-[32%]';
      charStyle = progress > 0.5 ? { transform: `translateY(-${(progress - 0.5) * 240}vh)`, transition: 'transform 0.1s linear' } : {};
      if (progress > 0.78) {
        // 連れていかれた先：宇宙からの生配信
        mood = 'ascend'; charStyle = { transform: 'translateY(-7vh)' };
        extra = <Stars count={26} />;
        break;
      }
      extra = (
        <>
          <div className="absolute top-[14%] md:top-[9%] left-0 right-0 flex justify-center">
            <div className="ufo flex flex-col items-center">
              <Ufo />
              {progress > 0.35 && <div className="beam w-[40vmin] h-[70vh] bg-gradient-to-b from-lime-300/70 to-transparent" style={{ clipPath: 'polygon(35% 0, 65% 0, 100% 100%, 0 100%)' }} />}
            </div>
          </div>
        </>
      );
      break;
    }
    case 'cutoff': {
      bg = 'bg-slate-950';
      mood = 'sad';
      extra = (
        <>
          <div className="absolute top-[15%] left-0 right-0 flex justify-center">
            <div className="flex items-center gap-2 bg-red-600 text-white font-bold text-sm px-4 py-1 rounded-full"><span className="w-2 h-2 rounded-full bg-white animate-pulse" />LIVE　視聴者：0人</div>
          </div>
          {progress > 0.5 && <div className={`absolute inset-0 bg-black/70 ending-fade flex items-center ${wideView ? 'justify-start pl-[6vw] pt-[24vh]' : 'justify-center px-4'}`}><div className="text-slate-300 font-bold text-xl sm:text-2xl md:text-4xl border-4 border-slate-500 px-6 sm:px-8 py-4 rounded-2xl whitespace-nowrap">配信を終了しました</div></div>}
        </>
      );
      break;
    }
    case 'dictator': {
      bg = 'bg-gradient-to-b from-zinc-950 via-red-950 to-red-900';
      mood = 'idle';
      extra = (
        <>
          <div className="absolute bottom-0 left-0 right-0 h-[22%] flex items-end justify-around px-2 opacity-90">
            {Array.from({ length: vw < 640 ? 10 : 18 }).map((_, i) => (
              <svg key={i} viewBox="0 0 40 60" className="w-[8%] sm:w-[5.5%] min-w-[18px] h-auto" style={{ animation: `crowd-jump ${0.5 + (i % 3) * 0.1}s infinite`, animationDelay: `${(i % 6) * 0.08}s` }} aria-hidden="true">
                <circle cx="14" cy="30" r="7" fill="#1c1917" />
                <rect x="7" y="38" width="14" height="22" rx="5" fill="#1c1917" />
                <line x1="20" y1="42" x2="24" y2="4" stroke="#1c1917" strokeWidth="2.5" />
                <rect x="24" y="4" width="14" height="10" fill="#dc2626" />
                <text x="31" y="12.5" fontSize="8" fontWeight="900" fill="#fde047" textAnchor="middle">な</text>
              </svg>
            ))}
          </div>
          <Confetti count={progress > 0.55 ? 50 : 0} colors={['#fde047', '#dc2626', '#facc15']} />
        </>
      );
      break;
    }
    case 'ban': {
      bg = 'bg-black';
      mood = 'ban';
      wrapperClass = progress < 0.2 ? 'shake' : '';
      linesTop = 'top-[38%] md:top-[42%]';
      extra = (
        <>
          <div className="absolute inset-0" style={{ background: 'repeating-linear-gradient(45deg, rgba(127,29,29,0.35) 0 18px, transparent 18px 36px)' }} />
          {progress > 0.35 && (
            <div className="absolute top-[15%] left-0 right-0 flex justify-center ending-fade">
              <div className="w-[88%] max-w-md bg-zinc-900 border-4 border-red-600 rounded-2xl p-3 sm:p-4 text-center">
                <div className="text-red-500 font-black text-3xl md:text-5xl tracking-widest">BAN</div>
                <div className="text-zinc-300 text-[11px] sm:text-xs md:text-sm font-bold mt-1 sm:mt-2">このチャンネルは利用規約に違反したため削除されました</div>
                <div className="text-zinc-500 text-[10px] mt-1">理由：炎上中に名を伝えた（警告 3/3）</div>
              </div>
            </div>
          )}
        </>
      );
      break;
    }
    case 'silent': {
      bg = 'bg-black';
      mood = 'idle';
      charClass = 'opacity-50';
      extra = <div className="absolute top-[15%] left-0 right-0 text-center text-slate-500 font-bold text-sm">● LIVE　視聴者：0人</div>;
      break;
    }


    /* ===== 突拍子のないエンディング ===== */
    case 'invasion': {
      bg = 'bg-gradient-to-b from-slate-950 via-indigo-950 to-violet-900';
      mood = progress > 0.62 ? 'dance' : 'shock';
      linesTop = 'top-[31%] md:top-[33%]';
      const fleet = vw < 640 ? 7 : 11;
      const uw = vw < 640 ? 54 : 80;
      extra = (
        <>
          {progress > 0.3 && Array.from({ length: 5 }).map((_, i) => (
            <div key={`b${i}`} className="beam absolute top-[20%] w-[3px] h-[70%] bg-gradient-to-b from-lime-300 to-transparent" style={{ left: `${12 + i * 19}%`, animationDelay: `${i * 0.07}s` }} />
          ))}
          {Array.from({ length: fleet }).map((_, i) => (
            <div key={i} className="absolute fleet-in" style={{ left: `${(i + 0.5) * (100 / fleet)}%`, top: `${14 + (i % 2) * 6}%`, marginLeft: -uw / 2, animationDelay: `${i * 0.12}s` }}>
              <div className="ufo-bob" style={{ animationDelay: `${i * 0.2}s` }}><MiniUfo w={uw} sign={progress > 0.62} /></div>
            </div>
          ))}
          {progress > 0.62 && <div className="absolute inset-0 bg-lime-200/10 ending-fade" />}
        </>
      );
      break;
    }
    case 'meteor': {
      const a = Math.max(0, Math.min(1, (progress - 0.4) / 0.26));   // 落ちてくる
      const hit = progress > 0.66;
      bg = hit ? (progress < 0.72 ? 'bg-orange-100' : 'bg-stone-600') : progress > 0.42 ? 'bg-gradient-to-b from-orange-900 via-red-700 to-orange-500' : 'bg-gradient-to-b from-slate-800 to-slate-600';
      mood = hit ? 'shock' : progress > 0.42 ? 'shock' : 'sad';
      wrapperClass = hit && progress < 0.85 ? 'shake-hard' : '';
      const ms = 40 + 200 * a * a;
      extra = (
        <>
          {!hit && progress > 0.4 && (
            <div className="absolute" style={{ left: `${108 - 58 * a}%`, top: `${-12 + 80 * a}%`, width: ms, height: ms, marginLeft: -ms / 2, marginTop: -ms / 2 }}>
              <div className="absolute rounded-full" style={{ right: '35%', bottom: '35%', width: ms * 2.6, height: ms * 0.7, transformOrigin: '100% 50%', transform: 'rotate(-54deg) translateX(40%)', background: 'linear-gradient(90deg, transparent, rgba(253,186,116,0.5), #fde047)', filter: 'blur(6px)' }} />
              <div className="absolute inset-0 rounded-full" style={{ background: 'radial-gradient(circle at 35% 35%, #a8a29e, #57534e 55%, #292524)', boxShadow: '0 0 40px 12px rgba(249,115,22,0.8)' }} />
            </div>
          )}
          {hit && progress < 0.74 && <div className="absolute inset-0 bg-white flash-white" />}
          {hit && Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="absolute left-1/2 top-[70%] w-4 h-4 rounded-sm bg-stone-700 debris" style={{ ['--dx' as any]: `${Math.cos(i * 0.52) * 46}vw`, ['--dy' as any]: `${-20 - Math.abs(Math.sin(i * 0.52)) * 50}vh`, animationDelay: `${(i % 4) * 0.04}s` }} />
          ))}
          {hit && [0, 1, 2].map((i) => (
            <div key={`d${i}`} className="absolute bottom-[-10%] rounded-full bg-stone-400/60 blur-xl smoke-up" style={{ left: `${10 + i * 30}%`, width: '45vw', height: '45vw', animationDelay: `${i * 0.3}s`, animationDuration: '3s' }} />
          ))}
        </>
      );
      break;
    }
    case 'quake': {
      const split = Math.max(0, Math.min(1, (progress - 0.6) / 0.16));
      const crack = Math.max(0, Math.min(1, (progress - 0.42) / 0.16));
      bg = 'bg-black';
      mood = progress > 0.42 ? 'shock' : 'dance';
      wrapperClass = progress > 0.3 && progress < 0.8 ? 'shake-hard' : '';
      charStyle = { transform: `translateX(${-split * 15}vw) rotate(${-split * 6}deg)` };
      const world = <div className="absolute inset-0" style={{ backgroundImage: `url("${stageUrl('city', isPortrait())}")`, backgroundSize: 'cover', backgroundPosition: '50% 100%' }} />;
      extra = (
        <>
          <div className="absolute inset-0" style={{ clipPath: 'polygon(0 0, 50% 0, 50% 100%, 0 100%)', transform: `translateX(${-split * 15}vw) rotate(${-split * 6}deg)`, transformOrigin: '0% 100%' }}>{world}</div>
          <div className="absolute inset-0" style={{ clipPath: 'polygon(50% 0, 100% 0, 100% 100%, 50% 100%)', transform: `translateX(${split * 15}vw) rotate(${split * 6}deg)`, transformOrigin: '100% 100%' }}>{world}</div>
          {split > 0 && <div className="absolute bottom-0 left-1/2 h-[45%] -translate-x-1/2 bg-gradient-to-t from-orange-500 via-red-700 to-transparent blur-md" style={{ width: `${split * 24}vw` }} />}
          {crack > 0 && split === 0 && (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden="true">
              <polyline points="50,70 46,75 54,80 47,86 53,92 49,100" fill="none" stroke="#1c1917" strokeWidth="1.6" strokeDasharray="40" strokeDashoffset={40 * (1 - crack)} vectorEffect="non-scaling-stroke" style={{ strokeWidth: 5 }} />
            </svg>
          )}
          {progress > 0.28 && progress < 0.62 && ['ゴ', 'ゴ', 'ゴ'].map((g, i) => (
            <React.Fragment key={i}>
              <div className="absolute left-[3%] text-4xl sm:text-6xl font-black text-stone-800/80 shake" style={{ top: `${36 + i * 11}%`, WebkitTextStroke: '2px #fff' }}>{g}</div>
              <div className="absolute right-[3%] text-4xl sm:text-6xl font-black text-stone-800/80 shake" style={{ top: `${40 + i * 11}%`, WebkitTextStroke: '2px #fff' }}>{g}</div>
            </React.Fragment>
          ))}
        </>
      );
      break;
    }
    case 'peace': {
      bg = 'bg-gradient-to-b from-sky-200 via-sky-50 to-emerald-100';
      mood = 'celebrate';
      const k = Math.min(1, progress / 0.4);
      extra = (
        <>
          <svg viewBox="0 0 200 100" className="absolute left-1/2 -translate-x-1/2 bottom-[37%] w-[112vw] max-w-[1000px] h-auto" style={{ opacity: 0.75 * k }} aria-hidden="true">
            {['#f87171', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#818cf8', '#c084fc'].map((c, i) => (
              <path key={c} d={`M ${10 + i * 5} 100 A ${90 - i * 5} ${90 - i * 5} 0 0 1 ${190 - i * 5} 100`} fill="none" stroke={c} strokeWidth="5" />
            ))}
          </svg>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="absolute dove-fly" style={{ top: `${15 + (i * 13) % 40}%`, animationDelay: `${i * 0.9}s`, animationDuration: `${6 + (i % 3)}s` }}>
              <Dove w={vw < 640 ? 44 : 64} />
            </div>
          ))}
          <Confetti count={30} colors={['#ffffff', '#fbcfe8', '#bbf7d0', '#fef9c3']} />
        </>
      );
      break;
    }
    case 'arcade': {
      bg = 'bg-zinc-950';
      mood = 'dance';
      const cw = vw < 640 ? Math.min(64, vw * 0.17) : 96;
      extra = (
        <>
          <div className="absolute top-[14%] left-0 right-0 flex justify-center">
            <div className="text-2xl sm:text-4xl font-black tracking-widest text-pink-400 twinkle" style={{ textShadow: '0 0 12px #ec4899, 0 0 30px #ec4899', ['--dur' as any]: '0.9s' }}>INSERT COIN</div>
          </div>
          {progress > 0.55 && Array.from({ length: 24 }).map((_, i) => (
            <div key={`p${i}`} className="absolute top-0 confetti" style={{ left: `${(i * 41) % 100}%`, width: 8, height: 8, background: ['#f472b6', '#22d3ee', '#facc15', '#a3e635'][i % 4], animationDelay: `${(i % 6) * 0.3}s`, ['--dur' as any]: `${2.5 + (i % 3)}s` }} />
          ))}
        </>
      );
      break;
    }

  }

  const props3d = endingProps(ending.scene, progress, propE);
  const back = backOf(ending.scene, progress), portrait = vw / Math.max(1, vh) < 0.95;

  return (
    <div ref={rootRef} className={`absolute inset-0 z-[70] ${bg} ending-fade overflow-hidden select-none ${wrapperClass}`} onClick={onDone}>
      {back && (
        <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="ending-cam absolute inset-0" style={{ backgroundImage: `url("${stageUrl(back.id, portrait)}")`, backgroundSize: 'cover', backgroundPosition: '50% 100%', filter: back.filter, animationDuration: `${ending.durationMs + 1200}ms` }} />
          {back.tint && <div className="absolute inset-0" style={{ background: back.tint }} />}
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(10,6,28,0.55) 0%, rgba(10,6,28,0.12) 24%, rgba(10,6,28,0.12) 60%, rgba(10,6,28,0) 100%)' }} />
        </div>
      )}
      {extra}

      {props3d && (
        <div className={`absolute left-0 right-0 bottom-[6%] pointer-events-none`}>
          <Prop3D items={props3d} height={stripH} />
        </div>
      )}
      {/* キャラ（中央寄せは外側の flex でする：中のアニメーションが transform を使っても崩れない） */}
      {ending.scene === 'mirror' ? (
        <div className="absolute left-0 right-0 bottom-[6%] flex items-end justify-center pointer-events-none">
          <Shiashia3D mood="dance" intensity={0.6} size={mirrorSize} snap="ending" />
          <div style={{ transform: 'scaleX(-1)' }}>
            <Shiashia3D mood="dance" intensity={0.5} size={mirrorSize} colors={{ hair: 0x94a3b8, hairIn: 0x64748b, sweater: 0xcbd5e1, sweaterIn: 0x94a3b8, tail: 0x94a3b8 }} />
          </div>
        </div>
      ) : (
        <div className="absolute left-0 right-0 bottom-[6%] flex justify-center pointer-events-none">
          <div className={`relative ${charClass}`} style={charStyle}>
            {ending.scene !== 'nafy' && <div className="absolute left-1/2 -translate-x-1/2 bottom-[3%] w-[62%] h-[9%] rounded-[50%]" style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(10,4,30,0.55) 0%, rgba(10,4,30,0) 70%)' }} />}
            <Shiashia3D mood={mood} intensity={0.6} size={Math.round(charSize * HEADROOM_K)} snap="ending" />
          </div>
        </div>
      )}

      {/* エンディング名 */}
      <div data-noshot className="ending-text absolute top-3 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <div className="relative min-w-0 bg-[#170f3a]/92 text-white rounded-2xl px-3.5 sm:px-5 py-2 border-2 border-white">
          <div className={`text-[11px] font-bold text-white/85 whitespace-nowrap ${isNew ? 'pr-12' : ''}`}>エンディング No.{String(ending.no).padStart(2, '0')}<span className="ml-1.5 text-[#ffe14d]">{RARITY_LABEL[ending.rarity]}</span></div>
          <div className="text-xl sm:text-2xl md:text-3xl font-black leading-tight">{ending.title}</div>
          <div className="text-xs text-white/85">{ending.subtitle}</div>
          {notFull && <div className="mt-1 text-[11px] font-bold text-[#ffe08a]">フルで遊ぶと、エンディングが変わるかも</div>}
          {isNew && <div className="absolute -top-2.5 -right-3 bg-[#ff3f9b] text-white font-black px-2.5 py-0.5 rounded-lg text-xs border-2 border-white rotate-6">初めて！</div>}
        </div>
        <div data-noshot className="shrink-0 text-white text-[11px] sm:text-xs font-bold bg-black/45 px-3 py-1.5 rounded-full">タップでスキップ</div>
      </div>

      {/* セリフ */}
      <div data-noshot className={`ending-text absolute ${wideView ? '' : linesTop} left-0 right-0 flex justify-center pointer-events-none`} style={wideView ? { top: `${WIDE_TOP[ending.scene] ?? 16}%` } : undefined}>
        <div className="w-[94%] max-w-3xl text-center text-white">
          {lines.map((l, i) => (
            <p key={i} className="text-xl sm:text-2xl md:text-4xl font-black leading-snug mb-1" style={{ fontSize: wideView ? 'clamp(17px, 4.4vh, 46px)' : undefined, WebkitTextStroke: '6px rgba(26,14,64,0.92)', paintOrder: 'stroke fill' }}>
              {l}{i === lines.length - 1 && <span className="tw-cursor">▌</span>}
            </p>
          ))}
        </div>
      </div>

      {progress > 0.82 && (
        <div data-noshot className="ending-text absolute bottom-[2.5%] left-0 right-0 flex justify-center px-3 pointer-events-none">
          <span className="animate-impact inline-block max-w-2xl bg-[#ffd24a] text-[#1a1140] font-black text-sm sm:text-base md:text-2xl leading-snug px-4 py-2 rounded-2xl border-[3px] border-white text-center" style={{ textWrap: 'balance' as any }}>{ending.oneLiner.replace(/^（|）$/g, '')}</span>
        </div>
      )}
    </div>
  );
};

export default EndingScene;
