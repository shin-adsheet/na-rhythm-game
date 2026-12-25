import React, { useEffect, useRef, useState } from 'react';
import type { MicDetector } from '../utils/micDetector';

/**
 * タイミング合わせ：クリック音に合わせて「な」と言って（またはタップして）もらい、
 * どれだけ遅れて届くか（スピーカー＋マイク＋処理の遅れ）を測る。
 * 測っているあいだは、音より先に画面が動くと目につられてしまうので、画面は「押したとき」しか動かさない。
 * 測ったあと、音と光がそろって見えるかを確かめて、ずれていればその場で直せる（画面の「な」を描くタイミングに使う）。
 */
interface Props {
  input: 'mic' | 'tap';
  mic: MicDetector | null;
  volume: number;
  /** offsetSec：判定の補正。visSec：画面を音よりどれだけ遅らせて描くか */
  onDone: (offsetSec: number, visSec: number) => void;
  onCancel: () => void;
}

const BPM = 100;
const SPB = 60 / BPM;
const COUNT_IN = 4;
const MEASURE = 8;

const Calibration: React.FC<Props> = ({ input, mic, volume, onDone, onCancel }) => {
  const [phase, setPhase] = useState<'idle' | 'run' | 'result'>('idle');
  const [beatNo, setBeatNo] = useState(-1);
  const [samples, setSamples] = useState<number[]>([]);
  const [flash, setFlash] = useState(0);
  const [vis, setVis] = useState(0);
  const visRef = useRef(0); visRef.current = vis;
  const ringRef = useRef<HTMLSpanElement>(null);
  const coreRef = useRef<HTMLSpanElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const clicksRef = useRef<number[]>([]);
  const samplesRef = useRef<number[]>([]);
  const rafRef = useRef(0);

  /** evT：押した瞬間（イベントの timeStamp）。処理が遅れたぶんをさかのぼる（ゲームの判定と同じ） */
  const record = (evT?: number) => {
    const ctx = ctxRef.current;
    if (!ctx || phase !== 'run') return;
    const lag = evT != null && evT > 0 ? (performance.now() - evT) / 1000 : 0;
    const t = ctx.currentTime - (lag > 0 && lag < 0.3 ? lag : 0);
    const clicks = clicksRef.current.slice(COUNT_IN);
    let best = Infinity, bd = 0;
    for (const c of clicks) { const d = t - c; if (Math.abs(d) < Math.abs(best)) { best = d; bd = d; } }
    if (Math.abs(bd) < 0.3) { samplesRef.current = [...samplesRef.current, bd]; setSamples(samplesRef.current); }
    setFlash(performance.now());
  };
  const recordRef = useRef(record);
  recordRef.current = record;

  useEffect(() => {
    if (!mic || input !== 'mic') return;
    const prev = mic.onOnset;
    mic.onOnset = () => recordRef.current();
    return () => { mic.onOnset = prev; };
  }, [mic, input]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (['Space', 'Enter', 'KeyN', 'KeyF', 'KeyJ', 'KeyD', 'KeyK'].includes(e.code)) { e.preventDefault(); recordRef.current(e.timeStamp); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => () => { cancelAnimationFrame(rafRef.current); ctxRef.current?.close().catch(() => {}); }, []);

  const click = (ctx: AudioContext, when: number, freq: number) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.6 * Math.max(0.15, volume), when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
    o.connect(g); g.connect(ctx.destination);
    o.start(when); o.stop(when + 0.1);
  };
  /** 確かめ：クリックを鳴らし続けて、同じ瞬間に光の輪が丸に重なるように描く */
  const check = (ctx: AudioContext) => {
    const t0 = ctx.currentTime + 0.5; let next = 0;
    const loop = () => {
      rafRef.current = requestAnimationFrame(loop);
      while (t0 + next * SPB < ctx.currentTime + 0.4) { click(ctx, t0 + next * SPB, 1320); next++; }
      const ph = (ctx.currentTime - visRef.current + 0.035 - t0) / SPB, u = 1 - (((ph % 1) + 1) % 1), hit = Math.exp(-(1 - u) * 7);      // u：次の音まで（1 → 0）
      if (ringRef.current) { ringRef.current.style.transform = `scale(${1 + 0.9 * u})`; ringRef.current.style.opacity = String(Math.min(1, (1 - u) * 2.5)); }
      if (coreRef.current) { coreRef.current.style.transform = `scale(${1 + 0.16 * hit})`; coreRef.current.style.background = hit > 0.45 ? '#ffe14d' : '#ff3f9b'; }
    };
    loop();
  };

  const start = async () => {
    cancelAnimationFrame(rafRef.current);
    ctxRef.current?.close().catch(() => {});
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)({ latencyHint: 'interactive' });
    await ctx.resume();
    ctxRef.current = ctx;
    samplesRef.current = []; setSamples([]);
    const t0 = ctx.currentTime + 0.6;
    const clicks: number[] = [];
    for (let i = 0; i < COUNT_IN + MEASURE; i++) {
      const when = t0 + i * SPB;
      clicks.push(when);
      click(ctx, when, i < COUNT_IN ? 660 : 1320);
    }
    clicksRef.current = clicks;
    setPhase('run');
    const loop = () => {
      const t = ctx.currentTime;
      const n = Math.floor((t - t0) / SPB);
      setBeatNo(n);
      if (t > clicks[clicks.length - 1] + 0.5) {
        setPhase('result');
        const a = [...samplesRef.current].sort((x, y) => x - y);
        if (a.length >= 4) { setVis(Math.max(0, Math.min(0.4, a[Math.floor(a.length / 2)] - (input === 'mic' ? 0.07 : 0)))); check(ctx); }
        return;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    loop();
  };

  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const spread = sorted.length >= 3 ? (sorted[sorted.length - 1] - sorted[0]) * 1000 : 0;
  const ok = samples.length >= 4;
  const ms = Math.round(median * 1000);
  const counting = phase === 'run' && beatNo >= 0 && beatNo < COUNT_IN;
  const measuring = phase === 'run' && beatNo >= COUNT_IN;
  const pulse = performance.now() - flash < 140;

  return (
    <div className="w-full h-full flex items-center justify-center p-4 relative z-30" onPointerDown={input === 'tap' && phase === 'run' ? (e) => { e.preventDefault(); record(e.timeStamp); } : undefined}>
      <div className="bg-[#170f3a] text-white rounded-[1.75rem] border-[3px] border-white shadow-2xl w-full max-w-md p-5 flex flex-col items-center gap-4 text-center">
        <div className="text-[#8fe4ff] font-black text-sm">タイミング合わせ</div>
        <h2 className="text-2xl md:text-3xl font-black text-white leading-snug whitespace-pre-line">
          {phase === 'result' && ok ? 'さいごの確かめ' : input === 'mic' ? 'クリック音に合わせて\n「な」と言ってね' : 'クリック音に合わせて\nタップしてね'}
        </h2>
        {!(phase === 'result' && ok) && (
          <p className="text-sm text-white/85 leading-relaxed" style={{ textWrap: 'balance' as any }}>
            はじめの4回は聞くだけ。高い音に変わったら、<b className="text-[#ffe14d]">画面は見ないで耳だけ</b>で、音と同じ瞬間に8回{input === 'mic' ? '言って' : '押して'}ください
          </p>
        )}

        {phase === 'result' && ok ? (
          <div className="relative w-44 h-44 flex items-center justify-center">
            <span ref={ringRef} className="absolute w-24 h-24 rounded-full border-[5px] border-white" />
            <span ref={coreRef} className="w-24 h-24 rounded-full border-4 border-white bg-[#ff3f9b] flex items-center justify-center text-4xl font-black">な</span>
          </div>
        ) : (
          <div className={`w-36 h-36 rounded-full border-8 flex items-center justify-center transition-transform duration-75 ${measuring ? 'border-white bg-[#ff3f9b]' : 'border-white/40 bg-[#2a1d5c]'} ${pulse ? 'scale-110' : 'scale-100'}`}>
            <span className={`${measuring ? 'text-2xl' : 'text-6xl'} font-black text-white tabular-nums`}>
              {phase === 'idle' ? 'な' : counting ? COUNT_IN - beatNo : measuring ? '耳だけで！' : '済'}
            </span>
          </div>
        )}
        <div className="flex gap-1.5">
          {Array.from({ length: MEASURE }).map((_, i) => (
            <span key={i} className={`w-3 h-3 rounded-full ${i < samples.length ? 'bg-[#ff3f9b]' : 'bg-white/20'}`} />
          ))}
        </div>

        {phase === 'result' && (
          ok ? (
            <div className="w-full flex flex-col gap-2">
              <div className="font-black text-lg leading-snug">「ピッ」の音と、輪が丸に<br />重なる瞬間は、そろってる？</div>
              <div className="grid grid-cols-2 gap-2">
                <button data-nosfx onClick={() => setVis((v) => Math.min(0.4, v + 0.015))} className="min-h-[48px] rounded-xl bg-[#2a1d5c] border-2 border-white/30 font-black text-sm active:scale-95 transition-transform">輪が早い</button>
                <button data-nosfx onClick={() => setVis((v) => Math.max(0, v - 0.015))} className="min-h-[48px] rounded-xl bg-[#2a1d5c] border-2 border-white/30 font-black text-sm active:scale-95 transition-transform">輪がおそい</button>
              </div>
              <div className="text-[11px] text-white/75">押すタイミング {ms}ms・画面 {Math.round(vis * 1000)}ms ぶん補正{spread > 160 ? '（ばらつきが大きいので、もう一度がおすすめ）' : ''}</div>
            </div>
          ) : (
            <div className="bg-amber-900/70 border-2 border-amber-400 rounded-2xl px-4 py-3 w-full text-sm font-bold text-amber-100">
              うまく聞き取れませんでした（{samples.length}回）。{input === 'mic' ? 'せっていの「反応する大きさ」を下げるか、大きめの声で。' : 'もう一度どうぞ。'}
            </div>
          )
        )}

        <div className="flex flex-col sm:flex-row gap-2 w-full">
          {phase !== 'run' && (
            <button onClick={start} className={`py-3 rounded-full font-black text-white active:scale-95 transition-transform ${phase === 'result' && ok ? 'px-5 bg-[#3a2c78] text-sm order-2 sm:order-none' : 'flex-1 bg-[#ff3f9b] border-[3px] border-white shadow-lg'}`}>
              {phase === 'idle' ? 'はじめる' : 'もう一度'}
            </button>
          )}
          {phase === 'result' && ok && (
            <button onClick={() => onDone(median, vis)} className="flex-1 py-3 rounded-full font-black text-[#1a1140] bg-[#ffd24a] border-[3px] border-white shadow-lg hover:scale-[1.02] active:scale-95 transition-transform">
              そろった！
            </button>
          )}
        </div>
        {phase !== 'run' && (
          !(phase === 'result' && ok) && <button onClick={onCancel} className="min-h-[40px] text-xs font-bold text-white/75 underline underline-offset-4">あとでやる（遊びながら自動で合わせる）</button>
        )}
      </div>
    </div>
  );
};

export default Calibration;
