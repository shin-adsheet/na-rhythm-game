import React, { useEffect, useRef, useState } from 'react';
import { BEAT } from '../utils/chart';
import { STAGES, stageUrl, isPortrait, preloadStage } from '../utils/stages';

/**
 * 配信する場所の背景。登録者が増えると、四畳半の部屋 → ゲーミング部屋 → ライブハウス → アリーナ → ドーム → 宇宙 と出世する。
 * - 背景は前もって焼いた絵 1 枚（utils/stages.ts）。その上に、拍で光る照明・コンボで増える光の筋・当たった瞬間の光だけを重ねる
 * - 場所が変わるときは、まん中から丸く新しい場所が広がる
 * 拍の明るさは CSS の変数（--p：拍の直後 1 → 次の拍まで 0、--h：押して当たった直後 1）。
 * 背景と、しあしあの足もとの光（.stage-disc）にだけ書く（画面全体に書くと、毎コマ全部の見た目を計算しなおして重くなる）
 */
interface Props {
  /** どの場所か（STAGES の番号） */
  stage: number;
  /** 耳に聞こえている曲の時刻（秒）。なければ拍では光らない */
  getTime?: () => number;
  /** 最後に当たった時刻（performance.now()） */
  hitRef?: React.MutableRefObject<number>;
  combo?: number;
  buzz?: boolean;
  lite?: boolean;
  /** 譜面のうしろを暗くする（プレイ中） */
  scrim?: boolean;
  /** 場所が変わった瞬間（音や紙ふぶきを出す） */
  className?: string;
}

const BEAMS = [
  { x: 4, c: '255,79,163', d: 5.2, a: -14 },
  { x: 34, c: '162,75,255', d: 6.1, a: 12 },
  { x: 66, c: '63,216,255', d: 5.6, a: -12 },
  { x: 96, c: '255,210,74', d: 6.6, a: 14 },
];

const StageBackdrop: React.FC<Props> = ({ stage, getTime, hitRef, combo = 0, buzz = false, lite = false, scrim = true, className = '' }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const getTimeRef = useRef(getTime); getTimeRef.current = getTime;
  const [portrait, setPortrait] = useState(isPortrait);
  // 前の場所を下に残して、新しい場所を上に広げる
  const [layers, setLayers] = useState<{ k: number; id: number }[]>([{ k: stage, id: 0 }]);
  useEffect(() => {
    setLayers((l) => (l[l.length - 1].k === stage ? l : [l[l.length - 1], { k: stage, id: l[l.length - 1].id + 1 }]));
    preloadStage(stage + 1);
    const t = window.setTimeout(() => setLayers((l) => l.slice(-1)), 1100);
    return () => clearTimeout(t);
  }, [stage]);
  useEffect(() => {
    const on = () => setPortrait(isPortrait());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);

  const beatOn = !!getTime;
  useEffect(() => {
    const root = rootRef.current, host = root?.parentElement;
    if (!root || !host || !beatOn) return;
    let raf = 0, lastP = -1, lastH = -1, disc: HTMLElement | null = null, discAt = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const b = ((getTimeRef.current?.() ?? 0) - 0.36) / BEAT;
      const ph = b - Math.floor(b);
      const p = b < 0 ? 0 : Math.exp(-ph * 5);
      const now = performance.now();
      const h = hitRef ? Math.exp(-(now - hitRef.current) / 200) : 0;
      // 変わったときだけ書く（毎コマ同じ値を書かない）
      const pq = Math.round(p * 16) / 16, hq = Math.round(h * 16) / 16;
      if (now - discAt > 1000) { disc = host.querySelector('.stage-disc'); discAt = now; }     // 台はたまに探しなおす
      if (pq !== lastP) { root.style.setProperty('--p', String(pq)); disc?.style.setProperty('--p', String(pq)); lastP = pq; }
      if (hq !== lastH) { root.style.setProperty('--h', String(hq)); lastH = hq; }
    };
    loop();
    return () => { cancelAnimationFrame(raf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beatOn]);

  const k = Math.min(1, combo / 30);
  const def = STAGES[stage];
  return (
    <div ref={rootRef} className={`stage-bg ${buzz ? 'stage-buzz' : ''} ${className}`} style={{ ['--k' as any]: k.toFixed(2), ['--ac' as any]: def.accent }} aria-hidden="true">
      {layers.map((l, i) => (
        <div key={l.id} className={`stage-img ${i > 0 ? 'stage-in' : ''}`} style={{ backgroundImage: `url("${stageUrl(STAGES[l.k].id, portrait)}")` }} />
      ))}
      {layers.length > 1 && <div key={`f${layers[1].id}`} className="stage-flash" />}
      {!lite && beatOn && <div className="stage-lamp" />}
      {!lite && beatOn && stage >= 1 && (
        <div className="stage-beams">
          {BEAMS.map((m, i) => (
            <div key={i} className="stage-beam" style={{ left: `${m.x}%`, ['--bc' as any]: m.c, ['--ba' as any]: `${m.a}deg`, animationDuration: `${m.d}s`, animationDelay: `${-i * 1.3}s` }} />
          ))}
        </div>
      )}
      {scrim && <div className="stage-scrim" />}
      {beatOn && <div className="stage-hit" />}
    </div>
  );
};

export default StageBackdrop;
