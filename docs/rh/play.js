// 「してみた動画」（リズム天国風）で遊ぶためのミニゲーム 7 つ。
// MV（games.js）と同じキャラ・小物・部屋を使うが、動きは「曲」ではなく「あなたが押したこと」で決まる：
//   お手本役は、お手本の拍ちょうどに動く。あなたの役は、押した瞬間に動く（押すまでは「ため」て待つ。押せなかったら失敗の動き）。
// カメラはゲームごとに 1 つに固定（どこを見ればよいか迷わない・背景を前もって 1 枚の絵に焼いておける）。
// st = { b：曲の拍（最初のお手本の小節の頭が 0）, t：秒, calls：お手本 [{b,k}], notes：まね [{b,k,hit,miss,j}]（hit・miss は起きた拍。まだなら null）, end：最後の拍, grade：できばえ 0〜2 }
import { THREE, setCam, base, mix, add, applyPose, handWorld, mesh, clamp, lerp, hash, D, E } from './core.js';
import { G, SH, KI, SH2, KI2, MINI, groove, poseSet, hideAll, arc, dipF } from './games.js';
import { mount, gripPose } from './instruments.js';

const V3 = THREE.Vector3;
/** 固定のカメラ（背景を焼くときも同じ） */
export const CAM = {
  milk: { tx: -60, ty: 640, dist: 4350, pitch: 9 },
  click: { tx: 0, ty: 590, dist: 3500, pitch: 4 },
  juggle: { tx: 0, ty: 560, dist: 4500, pitch: 4 },
  count: { tx: 10, ty: 570, dist: 5000, pitch: 8 },
  band: { tx: 40, ty: 540, dist: 4000, pitch: 4 },
  puddle: { tx: 0, ty: 540, dist: 4100, pitch: 6 },
  march: { tx: 20, ty: 540, dist: 4100, pitch: 5 },
};
/** お手本役・あなたの役の立つ所（画面の中のスポットライトの場所。x, y は世界の座標） */
export const SPOT = {
  milk: [[-430, 760], [330, 640]], click: [[-250, 560], [250, 560]], juggle: [[-330, 480], [330, 480]], count: [[-640, 420], [230, 420]],
  band: [[-300, 520], [300, 520]], puddle: [[-290, 480], [290, 480]], march: [[-430, 520], [260, 330]],
};

// ───────── 動きの大きさ ─────────
/** 起きた瞬間（d=0）にいちばん大きく、少し止めてから戻る */
const env = (d, hold = 0.22, rel = 0.7) => (d < 0 ? 0 : d < hold ? 1 : 1 - E.io((d - hold) / rel));
/** はずむ（1 → 行きすぎて → 0） */
const spring = (d, f = 2.4, k = 3.2) => (d < 0 ? 0 : Math.exp(-d * k) * Math.cos(d * f * Math.PI));
/**
 * 1 人ぶんの動きのもと。list：自分の拍 [{b, hit, miss}]
 *  a＝動いた（いま何割か）、p＝ため（次の拍に向けて）、f＝失敗、n＝いちばん新しい当たり、age＝それから何拍、miss・missAge、next＝次の拍
 */
function drive(list, b, { hold = 0.22, rel = 0.7, pre = 0.95 } = {}) {
  let n = null, age = 99, m = null, missAge = 99, next = null, prevB = -99;
  for (const x of list) {
    if (x.hit != null && b >= x.hit) { const d = b - x.hit; if (d <= age) { age = d; n = x; } }
    else if (x.miss != null && b >= x.miss) { const d = b - x.miss; if (d <= missAge) { missAge = d; m = x; } }
    else if (!next) next = x;
    if (!next) prevB = x.b;
  }
  // ため：次の拍の手前から。続けて打つ所は、前の拍のあとから急いで
  let p = 0;
  if (next) { const len = Math.min(pre, Math.max(0.2, (next.b - prevB) * 0.55)); p = b >= next.b ? 1 : b < next.b - len ? 0 : E.io((b - next.b + len) / len); }
  const f = missAge < 99 && missAge < age ? (missAge < 0.12 ? missAge / 0.12 : 1 - E.io((missAge - 0.9) / 0.9)) * (next && next.b - b < 0.6 ? clamp((next.b - b) / 0.6) : 1) : 0;
  return { a: age < missAge ? env(age, hold, rel) : 0, p: p * (1 - f), f, n, age: age < missAge ? age : 99, m, missAge, next, k: n ? n.k : -1 };
}
const auto = (calls, b) => calls.map((c) => ({ ...c, hit: b >= c.b ? c.b : null }));

// ───────── 共通のポーズ ─────────
const FAIL = { spine: [34, 0, -6], head: [26, 0, 10], thighL: [-26, 0, 0], thighR: [-26, 0, 0], kneeL: [52, 0, 0], kneeR: [52, 0, 0], eyes: 1 };
const CHEER = { upperArmL: [-10, 0, 142], upperArmR: [-10, 0, -142], elbowL: [-24, 0, 0], elbowR: [-24, 0, 0], head: [-12, 0, 0], mouth: 1, ear: 1.2 };
const SULK = { spine: [22, 0, 0], head: [28, 0, 0], upperArmL: [8, 0, -8], upperArmR: [8, 0, 8], eyes: 0.6 };
/** 出番が終わったあと：できばえのポーズ。w＝かかり具合 */
function finish(c, P, st, own) {
  const d = st.b - st.end; if (d < 0) return P; const w = E.back(clamp(d / 0.35));
  if (st.grade >= 1) { const hop = Math.abs(Math.sin(Math.PI * d * (own ? 1 : 1))); return add(mix(P, { ...P, ...CHEER }, w), { lift: 120 * hop * w }); }
  return own ? mix(P, add({ ...base(c), x: P.x, z: P.z, yaw: P.yaw, lift: P.lift || 0 }, SULK), w) : add(P, { head: [6, 0, 8] }, w);
}
/** ノリ（拍でひざ・首） */
const nori = (c, b, k = 0.5, s = 1) => groove(c, b, k, s);
const look = (P, y, w) => add(P, { head: [0, y, 0] }, w);
/** お手本の間＝0、あなたの番＝1（1 拍かけて移る） */
export function turnOf(st) {
  let w = 0; const L = ((st.b % 8) + 8) % 8; if (st.b < 0) return 0; if (st.b >= st.end) return 0.5;
  w = L < 3.4 ? 0 : L < 4 ? E.io((L - 3.4) / 0.6) : L < 7.4 ? 1 : 1 - E.io((L - 7.4) / 0.6); return w;
}
const ringFx = (fx, p, age, col, r = 110) => fx.push({ k: 'ring', p, age: age * 0.34, o: { r, life: 0.34, col } });
const burstFx = (fx, p, age, col, r = 80) => fx.push({ k: 'burst', p, age: age * 0.34, o: { r, life: 0.3, col, n: 7 } });
const JC = { perfect: '#ffe14d', great: '#ff9ad2', good: '#9fe6ff' };

// ───────── 1. ミルクとスプーン ─────────
function milk(st) {
  const g = G.milk, { b, t } = st; hideAll([SH, KI]); const fx = (g.fx = []);
  const C = drive(auto(st.calls, b + 0.55), b + 0.55, { hold: 0.12, rel: 0.45 }), R = drive(st.notes, b, { hold: 0.3, rel: 0.6 });   // ミルクは拍ちょうどに着く（0.55 拍前に出る）
  const SEAT = 308, CX = -470, tw = turnOf(st);
  if (g.pitcher.parent !== g.root) g.root.add(g.pitcher); if (g.spoon.parent !== g.root) g.root.add(g.spoon); g.pitcher.visible = g.spoon.visible = true;
  // しあ：いすの上に立って、ミルクを「ぽとっ」
  const B0 = add(base(SH), { spine: [28, 0, 0], head: [2, 0, 0], thighL: [-6, 0, 0], thighR: [-6, 0, 0], kneeL: [10, 0, 0], kneeR: [10, 0, 0], upperArmR: [-72, 0, -8], elbowR: [-18, 0, 0] });
  let S = add(B0, nori(SH, b, 0.4)); S = mix(S, add(B0, { upperArmR: [-16, 0, 0], spine: [-7, 0, 0], head: [-8, 0, 0], ear: 0.5 }), C.p); S = mix(S, add(B0, { upperArmR: [16, 0, 2], spine: [10, 0, 0], head: [12, 0, 0] }), C.a);
  S = look(S, 14, tw); S.x = CX; S.yaw = 62; S.lift = SEAT; S = finish(SH, S, st, false); S.x = CX; S.yaw = 62; S.lift = Math.max(SEAT, (S.lift || 0));
  // きあ：同じリズムで、スプーンを「チン」
  const H0 = { upperArmL: [-58, 0, 10], elbowL: [-40, 0, 0] };
  let K = add(add(base(KI), nori(KI, b, 0.5)), H0);
  K = mix(K, add(add(base(KI), H0), { upperArmL: [-46, 0, 6], elbowL: [-22, 0, 0], spine: [-10, 0, 0], head: [-10, 0, 0], ear: 0.6 }), R.p);
  K = mix(K, add(add(base(KI), H0), { upperArmL: [-14, 0, -2], elbowL: [6, 0, 0], spine: [14, 0, 0], head: [14, 0, 0], sq: 0.03 }), R.a);
  K = mix(K, add(add(base(KI), H0), { upperArmL: [-60, 0, 20], spine: [-20, 0, 0], head: [-18, 0, 14], upperArmR: [-20, 0, -70], elbowR: [-50, 0, 0], eyes: 1 }), R.f);
  K.x = 340 + 26 * R.f; K.yaw = -52; K = finish(KI, K, st, true); K.x = 340 + 26 * R.f; K.yaw = -52;
  poseSet(SH, S, t); poseSet(KI, K, t);
  const cheerS = st.b >= st.end && st.grade >= 1 ? clamp((st.b - st.end) / 0.3) : 0;
  g.pitcher.position.copy(handWorld(SH, 'R', [0, -30, 0])); g.pitcher.rotation.set(0, 0, -D(15 + 82 * clamp(C.a) - 20 * C.p) * (1 - cheerS));
  // スプーン：先はかならずカップの中。押した瞬間に沈んで、1 周まわる
  { const hand = handWorld(KI, 'L', [0, -20, 0]), sp = R.age < 0.9 ? Math.PI * 2 * E.out(R.age / 0.9) : 0, ang = 0.6 + sp + 0.12 * Math.sin(t * 2), dip = R.a, up = 210 * Math.max(R.p * 0.7, cheerS) + 300 * R.f;
    const tip = new V3(Math.cos(ang) * 64 + 40 * R.f, 520 - 34 * dip + up, Math.sin(ang) * 50), dir = tip.clone().sub(hand), len = Math.max(60, dir.length());
    g.spoon.position.copy(hand); g.spoon.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir.normalize()); g.spoon.scale.set(0.85, len / 290, 0.85); }
  // しずく（0.55 拍で落ちて、拍ちょうどに着く）
  g.drop.visible = false; g.stream.visible = false; g.sugar.forEach((s) => (s.visible = false));
  const top = new V3(0, 557, 0);
  for (const c of st.calls) { const u = (b - c.b + 0.55) / 0.55; if (u >= 0 && u < 1) { const p0 = new V3(70, 80, 0); g.pitcher.localToWorld(p0); g.drop.visible = true; g.drop.position.set(lerp(p0.x, -20, u), lerp(p0.y, top.y, u * u), lerp(p0.z, 0, u)); }
    ringFx(fx, [0, 590, 0], b - c.b, '#ffffff', 120); }
  // ミルクのしぶき（着いたとき・混ぜたとき・失敗して飛んだとき）
  const lastC = st.calls.filter((c) => c.b <= b).pop(), ca = Math.min(lastC ? b - lastC.b : 9, R.age), fa = R.missAge;
  g.crown.forEach((m, i) => { const a = i / 8 * Math.PI * 2; const on = ca >= 0 && ca < 0.8, bad = fa < 1.1; m.visible = on || bad;
    if (bad) { const u = fa / 1.1; m.position.set(lerp(0, 300 + 60 * Math.cos(a), u), 560 + 4 * (330 + 60 * Math.sin(a * 2)) * u * (1 - u) + 340 * u, Math.sin(a) * 70 + 120 * u); }
    else if (on) { const u = ca / 0.8, r = 20 + 95 * E.out(u); m.position.set(Math.cos(a) * r - 10, top.y + 95 * Math.sin(Math.PI * u), Math.sin(a) * r); } });
  if (R.n) { ringFx(fx, [0, 600, 0], R.age, JC[R.n.j] || '#fff', 190); fx.push({ k: 'glint', p: [0, 700, 60], age: R.age * 0.34, o: { col: JC[R.n.j] || '#ffe066', size: 130, life: 0.4 } }); }
  fx.push({ k: 'steam', p: [0, 620, 0], t, amt: 0.8 });
  latte(g, st, R);
  return { punch: 0.02 * env(R.age, 0.05, 0.4) + 0.008 * env(lastC ? b - lastC.b : 9, 0.03, 0.3), shake: fa < 0.8 ? 8 * (1 - fa / 0.8) : 0, headP: KI };
}
/** コーヒーの表面：当たった数だけ、ラテアートのハートが大きくなる（変わったときだけ描く） */
function latte(g, st, R) {
  const ok = st.notes.filter((n) => n.hit != null).length, key = `${ok}/${st.notes.length}`; if (g.latKey === key) return; g.latKey = key;
  const { x: X, t: tex } = g.lat; X.setTransform(1, 0, 0, 1, 0, 0); const gr = X.createRadialGradient(256, 256, 20, 256, 256, 256); gr.addColorStop(0, '#8a5733'); gr.addColorStop(0.8, '#6b3e22'); gr.addColorStop(1, '#3a2010'); X.fillStyle = gr; X.fillRect(0, 0, 512, 512);
  const s = 5 + 8 * ok / Math.max(1, st.notes.length); X.fillStyle = '#fff4e2'; X.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2; X.lineTo(256 + 16 * Math.sin(a) ** 3 * s, 262 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s); } X.fill(); tex.needsUpdate = true;
}

// ───────── 2. スマホでぽちぽち ─────────
const SIT = { thighL: [-90, 0, 0], thighR: [-90, 0, 0], kneeL: [90, 0, 0], kneeR: [90, 0, 0] };
function click(st) {
  const g = G.click, { b, t } = st; hideAll([SH, KI]); if (g.bench) g.bench.position.z = 20;      // ベンチは 2 人のうしろへ（座る板が胴の前に出ると、首だけ浮いて見える）
  const fx = (g.fx = []), tw = turnOf(st);
  const C = drive(auto(st.calls, b), b, { hold: 0.1, rel: 0.4 }), R = drive(st.notes, b, { hold: 0.1, rel: 0.4 });
  const HOLD = { upperArmL: [-34, 0, 14], upperArmR: [-34, 0, -14], elbowL: [-78, 0, 0], elbowR: [-78, 0, 0], head: [20, 0, 0] };
  const mk = (c, x, yaw, W, lookY, own) => {
    const B = add(add(base(c), SIT), HOLD); let Q = add(B, { head: [5 * dipF(((b % 1) + 1) % 1), 0, 0], spine: [0, 0, 3 * Math.sin(Math.PI * b / 2)] });
    Q = mix(Q, add(B, { upperArmR: [-26, 0, 0], elbowR: [-22, 0, 0], head: [-10, 0, 0], ear: 0.7 }), W.p);
    Q = mix(Q, add(B, { upperArmR: [14, 0, 0], elbowR: [18, 0, 0], head: [14, 0, 0], spine: [8, 0, 0], sq: 0.05 }), W.a);
    Q = mix(Q, add(B, { upperArmL: [-70, 0, 40], upperArmR: [-80, 0, -40], elbowL: [30, 0, 0], elbowR: [30, 0, 0], head: [-40, 0, 12], spine: [-12, 0, 0], eyes: 0 }), W.f);
    Q = look(Q, lookY[0], lookY[1]); Q.x = x; Q.yaw = yaw; Q.z = 40; const lift0 = Q.lift || 0; Q = finish(c, Q, st, own); Q.x = x; Q.yaw = yaw; Q.z = 40; Q.lift = Math.max(lift0, (Q.lift || 0) * 0.5); return Q;
  };
  poseSet(KI, mk(KI, -250, 14, C, [24, tw * 0.9], false), t); poseSet(SH, mk(SH, 250, -14, R, [-24, (1 - tw) * 0.9], true), t);
  [[KI, 0, 14, C], [SH, 1, -14, R]].forEach(([c, i, yaw, W]) => { const p = g.phones[i], a = handWorld(c, 'L', [0, -36, 0]), bb = handWorld(c, 'R', [0, -36, 0]); // できたときは、外側の手でスマホを高くかかげる
    const joy = st.grade >= 1 ? E.io(clamp((b - st.end) / 0.35)) : 0;
    p.position.copy(a.lerp(bb, lerp(W.a > 0 || W.p > 0 ? 0.25 : 0.5, i ? 0 : 1, joy))); p.position.y += 14 + 70 * joy; p.position.z += 34;
    // 失敗：スマホがつるっと飛び上がる
    const u = clamp(W.missAge / 1.5); if (W.missAge < 1.5) p.position.y += 4 * 330 * u * (1 - u); p.position.y -= 12 * W.a; p.rotation.set(D(34) * (1 - joy) + (W.missAge < 1.5 ? u * Math.PI * 4 : 0), D(yaw), joy * D(i ? 14 : -14) * Math.cos(Math.PI * b), 'YXZ'); p.visible = true;
    const top = [p.position.x, p.position.y + 100, p.position.z];
    if (W.n) { fx.push({ k: 'glint', p: top, age: W.age * 0.34, o: { col: i ? JC[W.n.j] || '#d7b4ff' : '#ffd97a', size: 110, life: 0.36 } }); fx.push({ k: 'heart', p: [top[0] + (W.k % 2 ? 70 : -70), top[1] + 90, top[2]], age: W.age * 0.34, o: { size: 34, life: 0.7, col: i ? '#ff7ac2' : '#ffb84d' } }); } });
  return { punch: 0.016 * env(R.age, 0.05, 0.35) + 0.006 * env(C.age, 0.03, 0.3), shake: R.missAge < 0.7 ? 7 * (1 - R.missAge / 0.7) : 0, headP: SH };
}

// ───────── 3. ころころリフティング ─────────
function juggle(st) {
  const g = G.juggle, { b, t } = st; hideAll([SH, KI]); const fx = (g.fx = []), tw = turnOf(st), kx = -330, sx = 330;
  const calls = auto(st.calls, b), C = drive(calls, b, { hold: 0.12, rel: 0.55 }), R = drive(st.notes, b, { hold: 0.12, rel: 0.6 });
  const PT = { kL: new V3(kx + 78, 372, 40), kR: new V3(kx + 50, 372, 60), foot: new V3(kx + 130, 160, 50), head: new V3(sx - 20, 850, 20), gnd: new V3(sx - 150, 70, 90), hand: new V3(kx + 60, 520, 60) };
  // 2 小節ごと：ひざで受ける（お手本）→ 3 拍目のあとに けって渡す → ヘディング（あなた）→ 高く返す
  const n = Math.max(1, Math.round(st.end / 8)), kicks = Array.from({ length: n }, (_, i) => ({ b: i * 8 + 3, k: i, hit: b >= i * 8 + 3 ? i * 8 + 3 : null })), F = drive(kicks, b, { hold: 0.2, rel: 0.6, pre: 0.6 });
  // ボールの通り道：当たる所と時刻をならべて、放物線でつなぐ
  const ev = [[-4, 'hand', 0]];
  for (let i = 0; i < n; i++) {
    const cs = st.calls.filter((c) => c.b >= i * 8 && c.b < i * 8 + 4), ns = st.notes.filter((x) => x.b >= i * 8 + 4 && x.b < i * 8 + 8);
    if (i === 0) ev.push([-0.9, 'hand', 0]);
    cs.forEach((c, j) => ev.push([c.b, j % 2 ? 'kR' : 'kL', 0])); ev.push([i * 8 + 3, 'foot', 0]);
    ns.forEach((x) => { ev.push([x.hit != null ? x.hit : x.b, 'head', x.miss != null ? 2 : x.hit != null || b < x.b ? 0 : 1]); if (x.miss != null) ev.push([x.miss + 0.25, 'gnd', 0]); });
  }
  ev.push([st.end, 'hand', 0]); ev.push([st.end + 90, 'hand', 0]);
  let i0 = 0; for (let i = 0; i < ev.length - 1; i++) if (b >= ev[i][0]) i0 = i;
  const [h0, p0, s0] = ev[i0], [h1, p1] = ev[i0 + 1], u = clamp((b - h0) / Math.max(0.05, h1 - h0)), len = h1 - h0;
  const pass = (p0 === 'foot') || (p1 === 'kL' && p0 !== 'kR' && p0 !== 'hand') || (p1 === 'hand' && p0 !== 'hand');
  let ht = p0 === 'hand' && p1 === 'hand' ? 0 : pass ? 420 : Math.min(420, 60 + 190 * len * len); if (p1 === 'gnd') ht = 0;
  let pos = arc(PT[p0], PT[p1], u, ht);
  if (s0 === 1) pos = PT.head.clone().add(new V3(-20, -160 * (b - h0), 30));                              // まだ押していない：頭の上で待つ
  g.ball.position.copy(pos); g.ball.rotation.set(t * 4, t * 3, 0); g.ball.visible = true;
  // きあ：ひざで「ぽん」→ けって渡す
  const KNEE = (s) => ({ ['thigh' + s]: [-82, 0, 0], ['knee' + s]: [92, 0, 0], upperArmL: [-10, 0, 58], upperArmR: [-10, 0, -58], spine: [6, 0, 0], head: [16, 0, 0] });
  let K = add(base(KI), nori(KI, b, 0.45)); const kn = C.k % 2 ? 'R' : 'L';
  K = mix(K, add(base(KI), { kneeL: [34, 0, 0], kneeR: [34, 0, 0], thighL: [-16, 0, 0], thighR: [-16, 0, 0], upperArmL: [0, 0, 30], upperArmR: [0, 0, -30], head: [-6, 0, 0], sq: 0.05 }), C.p * 0.8);
  K = mix(K, add(base(KI), KNEE(kn)), C.a);
  K = mix(K, add(base(KI), { thighR: [34, 0, 0], kneeR: [64, 0, 0], spine: [10, 0, 0], upperArmL: [-20, 0, 40] }), F.p); K = mix(K, add(base(KI), { thighR: [-86, 0, 0], kneeR: [8, 0, 0], spine: [-12, 0, 0], upperArmL: [-40, 0, 70], upperArmR: [30, 0, -40], head: [-6, 0, 0], mouth: 1 }), F.a);
  K = look(K, 0, 0); K.x = kx; K.yaw = 50; K = finish(KI, K, st, false); K.x = kx; K.yaw = 50;
  // しあ：ジャンプして「ごつん」
  let S = add(base(SH), nori(SH, b, 0.5)); S = add(S, { head: [-16, 0, 0] }, tw * 0.8);
  S = mix(S, add(base(SH), { thighL: [-34, 0, 0], thighR: [-34, 0, 0], kneeL: [68, 0, 0], kneeR: [68, 0, 0], spine: [8, 0, 0], head: [-26, 0, 0], upperArmL: [24, 0, 26], upperArmR: [24, 0, -26], sq: 0.05, ear: 0.6 }), R.p);
  S = mix(S, add(base(SH), { head: [-14, 0, 0], spine: [-8, 0, 0], upperArmL: [-14, 0, 80], upperArmR: [-14, 0, -80], thighL: [-26, 0, 0], thighR: [-26, 0, 0], kneeL: [46, 0, 0], kneeR: [46, 0, 0], ear: 1.4, sq: -0.05, lift: 96 }), R.a);
  // 失敗：顔に当たって、うしろへのけぞる
  S = mix(S, add(base(SH), { spine: [-26, 0, 0], head: [-34, 0, 16], upperArmL: [-60, 0, 60], upperArmR: [-60, 0, -60], elbowL: [-60, 0, 0], elbowR: [-60, 0, 0], thighL: [-40, 0, 0], kneeL: [30, 0, 0], eyes: 1 }), R.f);
  S.x = sx + 40 * R.f; S.yaw = -50; S = finish(SH, S, st, true); S.x = sx + 40 * R.f; S.yaw = -50;
  poseSet(KI, K, t); poseSet(SH, S, t);
  if (b >= st.end - 0.02) { const h = handWorld(KI, 'R', [0, -70, 40]); g.ball.position.lerpVectors(pos, h, clamp((b - st.end + 0.02) / 0.3)); }
  for (const c of st.calls) ringFx(fx, PT[c.k % 2 ? 'kR' : 'kL'].toArray(), b - c.b, '#ffe066', 100);
  if (R.n) { ringFx(fx, PT.head.toArray(), R.age, JC[R.n.j] || '#fff', 170); burstFx(fx, PT.head.toArray(), R.age, JC[R.n.j] || '#fff', 80); }
  if (R.missAge < 1.4) fx.push({ k: 'stars', p: [sx + 20, 960, 40], age: R.missAge * 0.34, o: { life: 0.9, r: 90 } });
  return { punch: 0.02 * env(R.age, 0.05, 0.4) + 0.02 * env(F.age, 0.03, 0.4) + 0.006 * env(C.age, 0.03, 0.3), shake: R.missAge < 0.8 ? 10 * (1 - R.missAge / 0.8) : 0, headP: SH };
}

// ───────── 4. かぞえうた ─────────
/** 箱の場所：お手本が 3 つまでなら 3 箱、4 つなら 4 箱（どちらも画面にぴったり入る） */
const BX3 = [-120, 235, 590], BX4 = [-195, 85, 365, 645];
function count(st) {
  const g = G.count, { b, t } = st, nb = st.notes.some((x) => x.k > 2) ? 4 : 3, BX = nb === 4 ? BX4 : BX3, big = nb === 4 ? 1 : 1.1, kids = [KI, SH2, KI2, MINI[1]].slice(0, nb); hideAll([SH, ...kids]); g.boxes.forEach((x, i) => (x.visible = i < nb)); MINI[1].baseScale = 0.8; const fx = (g.fx = []), tw = turnOf(st), hx = -600;
  const C = drive(auto(st.calls, b), b, { hold: 0.1, rel: 0.4 }), R = drive(st.notes, b), bar = Math.max(0, Math.min(Math.round(st.end / 8) - 1, Math.floor(st.b / 8)));
  // しあ：ハンマーで木の台を「コンコン」
  const A0 = { upperArmR: [-62, 0, -12], elbowR: [-44, 0, 0] };
  let S = add(add(base(SH), nori(SH, b, 0.4)), A0);
  S = mix(S, add(base(SH), { upperArmR: [-150, 0, -24], elbowR: [-46, 0, 0], spine: [-12, 0, 0], head: [-10, 0, 0], ear: 0.6 }), C.p); S = mix(S, add(base(SH), { upperArmR: [-58, 0, -6], elbowR: [-4, 0, 0], spine: [20, 0, 0], head: [12, 0, 0], sq: 0.04 }), C.a);
  S = add(S, { head: [-8, 18, 0], ear: 0.4 }, tw); S.x = hx; S.z = 260; S.yaw = 48; S = finish(SH, S, st, false); S.x = hx; S.z = 260; S.yaw = 48;
  poseSet(SH, S, t);
  { const hw = handWorld(SH, 'R', [0, -20, 0]), up = handWorld(SH, 'R', [0, 60, 0]); g.hammer.position.copy(hw); g.hammer.quaternion.setFromUnitVectors(new V3(0, -1, 0), hw.clone().sub(up).normalize()); g.hammer.scale.setScalar(0.92); g.hammer.visible = true; }
  if (!g.block) { g.block = new THREE.Group(); const m = mesh(new THREE.CylinderGeometry(120, 132, 210, 28), 0xc98a4b); m.position.y = 105; const top = mesh(new THREE.CylinderGeometry(122, 122, 14, 28), 0xf2cf9a); top.position.y = 214; const band = mesh(new THREE.CylinderGeometry(131, 134, 26, 28, 1, true), 0xff7aa8); band.position.y = 60; g.block.add(m, top, band); g.root.add(g.block); }
  g.block.visible = true; g.block.position.set(hx + 268, 0, 330); { const w = env(C.age, 0.05, 0.4); g.block.scale.set(1 + 0.07 * w, 1 - 0.1 * w, 1 + 0.07 * w); }
  if (C.n) { ringFx(fx, [hx + 268, 230, 330], C.age, '#ffe066', 120); burstFx(fx, [hx + 268, 240, 330], C.age, '#fff3a0', 60); }
  // 箱：お手本の音の数だけ順番にガタッ。あなたが押すと、その順番に飛び出す
  const callsB = st.calls.filter((c) => c.b >= bar * 8 && c.b < bar * 8 + 4), notesB = st.notes.filter((n) => n.b >= bar * 8 + 4 && n.b < bar * 8 + 8);
  const close = bar * 8 + 7.4, vis = st.b >= st.end ? 1 : 1 - clamp((b - close) / 0.5);
  kids.forEach((c, i) => {
    let up = 0, bad = 0, sh = 0;
    for (const n of notesB) if (n.k % 4 === i) { if (n.hit != null) { const d = b - n.hit; up = Math.max(up, d < 0 ? 0 : (st.b >= st.end && st.grade < 1 ? 0.55 : 1) * (d < 0.35 ? E.back(d / 0.35) : 1)); } else if (n.miss != null) bad = Math.max(bad, env(b - n.miss, 0.5, 0.9)); else if (b > n.b - 0.8) sh = Math.max(sh, clamp((b - n.b + 0.8) / 0.8)); }
    for (const q of callsB) if (q.k % 4 === i) sh = Math.max(sh, env(b - q.b, 0.05, 0.5));
    up *= vis;
    let Q = add(base(c), groove(c, b + i * 0.13, 0.5 * up)); Q = mix(Q, add(base(c), { ...CHEER }), clamp(up * 1.2) * (1 - clamp((b % 1) * 0.6))); Q.x = BX[i]; Q.z = 0; Q.yaw = [8, 4, -4, -8][i]; const tall = i === 3 ? 0.8 : 1;
    if (bad > 0) Q = mix(Q, add(base(c), { head: [14, 0, 10], eyes: 1 }), 1);
    if (i % 2 === 0) Q = add(Q, { thighL: [0, 0, -8], thighR: [0, 0, 8] });      // きあのズボンのすそは広いので、足をそろえて箱の中に入れる
    Q.lift = (-720 + 840 * Math.max(up, bad * 0.48) + (st.b >= st.end && st.grade >= 1 ? 60 * Math.abs(Math.sin(Math.PI * b)) : 0)) / tall; Q.x = BX[i]; Q.z = 0;
    c.root.visible = up > 0.02 || bad > 0.02; if (c.root.visible) poseSet(c, Q, t);
    const bx = g.boxes[i], w = Math.max(sh, bad); bx.visible = true; bx.position.set(BX[i], 0, 0); bx.rotation.z = 0.07 * w * Math.sin(t * 42 + i); bx.scale.set((nb === 4 ? 0.62 : 0.72) * (1 + 0.06 * w), 0.8 * big * (1 - 0.06 * w), 0.66 * big);
    for (const n of notesB) if (n.k % 4 === i) { if (n.hit != null) { const col = JC[n.j] || '#ffe066'; fx.push({ k: 'glint', p: [BX[i], 760, 60], age: (b - n.hit) * 0.34, o: { col, size: 170, life: 0.42 } }); burstFx(fx, [BX[i], 420, 120], b - n.hit, col, 100); } else if (n.miss != null) fx.push({ k: 'sweat', p: [BX[i] + 90, 560, 60], age: (b - n.miss) * 0.34, o: { life: 0.8 } }); }
  });
  return { punch: 0.022 * env(R.age, 0.05, 0.4) + 0.008 * env(C.age, 0.03, 0.3), shake: R.missAge < 0.7 ? 8 * (1 - R.missAge / 0.7) : 0, headP: null };
}

// ───────── 5. バンド ─────────
function band(st) {
  const g = G.band, { b, t } = st; hideAll([SH, KI]); const fx = (g.fx = []), tw = turnOf(st);
  for (const [c, ins] of [[SH, g.gt], [KI, g.bs]]) { if (!ins.userData.mounted) mount(c, ins, (cc) => applyPose(cc, { ...base(cc), _raw: 1 }, cc.lastT ?? 0)); ins.visible = true; }
  const C = drive(auto(st.calls, b), b, { hold: 0.16, rel: 0.5 }), R = drive(st.notes, b, { hold: 0.16, rel: 0.5 });
  const play = (c, ins, x, side, W, own) => {
    let P = add(base(c), nori(c, b, 0.7, 0.6));
    // 右手：ためで振り上げて、弾いた瞬間に振り下ろす
    const s = W.a > 0 ? lerp(1, -1, E.out4(Math.min(1, W.age / 0.12 + 0.35))) * W.a + (1 - W.a) * 0.2 : lerp(0.2, 1, W.p), gp = gripPose(c, ins, Math.asin(clamp(s, -1, 1)) / (2 * Math.PI), false);
    if (gp) Object.assign(P, gp);
    P = add(P, { spine: [-6, side * 6, 0], head: [-6, 0, 0], thighL: [-12, 0, 8], thighR: [-12, 0, -8], kneeL: [22, 0, 0], kneeR: [22, 0, 0] }, W.p);
    P = add(P, { spine: [-12, side * 10, side * -4], head: [-16, 0, side * 6], thighL: [-20, 0, 12], kneeL: [30, 0, 0], thighR: [8, 0, -14], mouth: 1, ear: 1 }, W.a);
    P = add(P, { spine: [44, 0, side * 14], head: [30, 0, side * -18], kneeL: [56, 0, 0], kneeR: [56, 0, 0], thighL: [-30, 0, 0], thighR: [-30, 0, 0] }, W.f); if (W.f > 0.3) P.eyes = 1; if (W.missAge < 1.6) fx.push({ k: 'sweat', p: [x - side * 150, 900, 120], age: W.missAge * 0.34, o: { life: 0.7 } });
    P.x = x; P.yaw = side * 14; if (st.b >= st.end) { const d = st.b - st.end; if (st.grade >= 1) { P.lift = 150 * Math.abs(Math.sin(Math.PI * d)); P = add(P, { spine: [-10, 0, 0], head: [-14, 0, 0], mouth: 1, ear: 1 }, clamp(d / 0.3)); } else if (own) P = add(P, { spine: [20, 0, 0], head: [26, 0, 0], eyes: 0.6 }, clamp(d / 0.4)); }
    P.x = x; P.yaw = side * 14; return P;
  };
  poseSet(SH, play(SH, g.gt, -300, 1, C, false), t); poseSet(KI, play(KI, g.bs, 300, -1, R, true), t);
  // 音符がぽんぽん飛び出す
  for (const c of st.calls) note(fx, -120, 700, b - c.b, c.k, '#d7b4ff'); if (R.n) { note(fx, 120, 700, R.age, R.k, JC[R.n.j] || '#ffe066'); ringFx(fx, [300, 420, 160], R.age, JC[R.n.j] || '#fff', 190); }
  if (C.n) ringFx(fx, [-300, 420, 160], C.age, '#c9a6ff', 130);
  void tw; return { punch: 0.024 * env(R.age, 0.05, 0.4) + 0.012 * env(C.age, 0.04, 0.3), shake: R.missAge < 0.7 ? 9 * (1 - R.missAge / 0.7) : 0, headP: KI };
}
const note = (fx, x, y, age, k, col) => fx.push({ k: 'note', p: [x + (k % 3 - 1) * 90, y + (k % 2) * 60, 200], age: age * 0.34, o: { col, life: 0.75, size: 40 } });

// ───────── 6. あめのバスてい ─────────
function puddle(st) {
  const g = G.puddle, { b, t } = st; hideAll([SH, KI]); const fx = (g.fx = []), tw = turnOf(st), kx = -290, sx = 290;
  const C = drive(auto(st.calls, b), b, { hold: 0.2, rel: 0.55 }), R = drive(st.notes, b, { hold: 0.2, rel: 0.55 });
  if (g.um.parent !== g.root) g.root.add(g.um); if (g.um2.parent !== g.root) g.root.add(g.um2); g.um.visible = g.um2.visible = true; g.sign.visible = false;
  const mk = (c, x, yaw, W, own, ly) => {
    const h = own ? 'L' : 'R', o = own ? 'R' : 'L', q = own ? 1 : -1, U = { ['upperArm' + h]: [-36, 0, 34 * q], ['elbow' + h]: [-112, 0, 0] }, B = add(base(c), U), s = (W.next ? W.next.k : 0) % 2 ? 'R' : 'L', s1 = W.k % 2 ? 'R' : 'L';
    let P = add(add(base(c), nori(c, b, 0.45)), U);
    P = mix(P, add(B, { ['thigh' + s]: [-88, 0, 0], ['knee' + s]: [84, 0, 0], ['upperArm' + o]: [-20, 0, -46 * q], spine: [-6, 0, 0], head: [6, 0, 0], ear: 0.6, lift: 14 }), W.p);
    P = mix(P, add(B, { ['thigh' + s1]: [-26, 0, 0], ['knee' + s1]: [22, 0, 0], spine: [14, 0, 0], head: [12, 0, 0], ['upperArm' + o]: [-10, 0, -70 * q], sq: 0.1, ear: 1.2 }), W.a);
    // 失敗：つるっとすべって、しりもち
    if (W.f > 0) { P = mix(P, add(base(c), { ...U, thighL: [-96, 0, 10], thighR: [-96, 0, -10], kneeL: [16, 0, 0], kneeR: [16, 0, 0], spine: [-10, 0, 0], head: [-14, 0, 10], ['upperArm' + o]: [30, 0, -60 * q], eyes: 1 }), W.f); }
    P = look(P, ly[0], ly[1]); P.x = x; P.yaw = yaw; P = finish(c, P, st, own); P.x = x; P.yaw = yaw; return P;
  };
  poseSet(KI, mk(KI, kx, 22, C, false, [20, tw]), t); poseSet(SH, mk(SH, sx, -22, R, true, [-20, 1 - tw]), t);
  for (const [um, c, r, k] of [[g.um, KI, -6, 1], [g.um2, SH, 6, 0.86]]) { um.position.copy(handWorld(c, c === SH ? 'L' : 'R', [0, -20, 0])); um.position.y += 34; um.rotation.set(0, 0, D(-r * 1.5 + 3 * Math.sin(b * Math.PI) + (c === SH ? -40 * R.f : 0))); um.scale.setScalar(k); }
  // 水たまり（足もとに 1 つずつ）と、しぶき
  g.pud.forEach((p, i) => { p.visible = i < 2; if (i < 2) { const W = i ? R : C, w = env(W.age, 0.05, 0.6); p.position.set(i ? sx : kx, 3, 60); p.scale.set(1.75 * (1 + 0.07 * w), 0.74 * (1 + 0.07 * w), 1); } });
  if (!g.spl) { g.spl = Array.from({ length: 14 }, () => { const m = mesh(new THREE.SphereGeometry(15, 8, 6), 0xbfe0ff); g.root.add(m); return m; }); }
  const S1 = Math.min(C.age, R.age, R.missAge), side = S1 === C.age ? kx : sx, big = S1 === R.missAge ? 1.6 : S1 === R.age ? 1.15 : 0.9;
  g.spl.forEach((m, i) => { const u = S1 / 1.15; m.visible = u >= 0 && u < 1; if (!m.visible) return; const a = i / 14 * Math.PI * 2, v = 0.7 + 0.6 * hash(i * 3.1); m.position.set(side + Math.cos(a) * (60 + 210 * u * v) * big, 12 + 4 * 190 * v * big * u * (1 - u), 60 + Math.sin(a) * 90 * u + 60); m.scale.setScalar((1.25 - u) * (0.7 + 0.7 * hash(i))); });
  if (C.n) ringFx(fx, [kx, 14, 90], C.age, '#eaf4ff', 170); if (R.n) { ringFx(fx, [sx, 14, 90], R.age, JC[R.n.j] || '#fff', 220); burstFx(fx, [sx, 60, 130], R.age, JC[R.n.j] || '#fff', 100); }
  return { punch: 0.02 * env(R.age, 0.05, 0.4) + 0.012 * env(C.age, 0.04, 0.35), shake: Math.max(R.missAge < 0.9 ? 14 * (1 - R.missAge / 0.9) : 0, 5 * env(R.age, 0.02, 0.25)), headP: SH, rain: 1 };
}

// ───────── 7. ちびしあ行進 ─────────
const MX = [-20, 190, 400, 610];
function march(st) {
  const g = G.march, { b, t } = st, ms = MINI.slice(0, 4); hideAll([KI, ...ms]); const fx = (g.fx = []), tw = turnOf(st);
  const C = drive(auto(st.calls, b), b, { hold: 0.14, rel: 0.45 }), R = drive(st.notes, b, { hold: 0.2, rel: 0.5 });
  if (g.baton.parent !== g.root) g.root.add(g.baton); g.baton.visible = true;
  // きあ：指揮棒を「ピッ」と振り下ろす
  let K = add(add(base(KI), nori(KI, b, 0.5)), { upperArmL: [-30, 0, 44], elbowL: [-40, 0, 0], upperArmR: [-96, 0, -20], elbowR: [-34, 0, 0] });
  K = mix(K, add(base(KI), { upperArmR: [-168, 0, -18], elbowR: [-8, 0, 0], upperArmL: [-40, 0, 60], elbowL: [-50, 0, 0], head: [-12, 0, 0], spine: [-8, 0, 0], ear: 0.6 }), C.p); K = mix(K, add(base(KI), { upperArmR: [-66, 0, -10], elbowR: [-6, 0, 0], upperArmL: [-20, 0, 50], elbowL: [-60, 0, 0], head: [10, 0, 0], spine: [12, 0, 0], sq: 0.04 }), C.a);
  K = add(K, { head: [4, 10, 0] }, tw); K.x = -430; K.z = -40; K.yaw = 40; K = finish(KI, K, st, false); K.x = -430; K.z = -40; K.yaw = 40; poseSet(KI, K, t);
  { const hp = handWorld(KI, 'R', [0, -30, 0]), ep = handWorld(KI, 'R', [0, 60, 0]), dir = hp.clone().sub(ep).normalize(); g.baton.position.copy(hp); g.baton.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir); g.baton.scale.setScalar(1.25); }
  if (C.n) fx.push({ k: 'glint', p: [-240, 520, 160], age: C.age * 0.34, o: { col: '#ffe066', size: 130, life: 0.36 } });
  // ちびしあ：いっせいに足ぶみ＋手をあげる
  ms.forEach((c, i) => {
    const lag = i * 0.03, s = R.k % 2 ? 'R' : 'L', sn = (R.next ? R.next.k : 0) % 2 ? 'R' : 'L'; let P = add(base(c), groove(c, b + i * 0.02, 0.8));
    P = mix(P, add(base(c), { ['thigh' + sn]: [-80, 0, 0], ['knee' + sn]: [88, 0, 0], head: [-6, 0, 0], ear: 0.6 }), R.p);
    const a = R.age > lag ? R.a : 0; P = mix(P, add(base(c), { ['upperArm' + s]: [-20, 0, s === 'L' ? 158 : -158], ['elbow' + s]: [-14, 0, 0], ['upperArm' + (s === 'L' ? 'R' : 'L')]: [-20, 0, s === 'L' ? -40 : 40], ['thigh' + s]: [-14, 0, 0], ['knee' + s]: [20, 0, 0], head: [-12, 0, 0], ear: 1.4, sq: 0.06 }), a);
    // 失敗：ドミノだおし
    const fw = clamp((R.missAge - i * 0.16) / 0.3) * R.f, fall = R.missAge < 9 ? fw : 0; if (fall > 0) P = mix(P, add(base(c), { upperArmL: [-90, 0, 30], upperArmR: [-90, 0, -30], thighL: [10, 0, 0], thighR: [-10, 0, 0], eyes: 1 }), fall);
    P.x = MX[i]; P.z = 60 - (i % 2) * 130; P.yaw = -22; P = finish(c, P, st, true); P.x = MX[i]; P.z = 60 - (i % 2) * 130; P.yaw = -22;
    c.baseScale = 0.66; c.root.visible = true; poseSet(c, P, t); c.root.rotation.z = -D(72) * E.back(clamp(fall)) * (fall > 0 ? 1 : 0); c.root.updateMatrixWorld(true);
    if (R.n && R.age < 0.8) fx.push({ k: 'puff', p: [MX[i], 10, 100], age: R.age * 0.34, o: { life: 0.3, s: 0.5 } });
  });
  if (R.n) ringFx(fx, [295, 330, 120], R.age, JC[R.n.j] || '#fff', 330);
  return { punch: 0.024 * env(R.age, 0.05, 0.4) + 0.008 * env(C.age, 0.03, 0.3), shake: Math.max(R.missAge < 1 ? 10 * (1 - R.missAge) : 0, 5 * env(R.age, 0.02, 0.25)), headP: null };
}

export const PLAY = { milk, click, juggle, count, band, puddle, march };
/** 1 コマぶんのポーズを作る（描くのは engine.js） */
export function playFrame(name, st) { setCam({ fov: 14, ...CAM[name] }); return PLAY[name](st); }
/** ほかのゲームへ移るとき：かたむけたままのちびキャラなどを元に戻す */
export function resetPlay() { MINI.forEach((c) => { c.root.rotation.z = 0; c.baseScale = 0.5; }); MINI[1].baseScale = 0.5; if (G.count.block) G.count.block.visible = false; if (G.puddle.spl) G.puddle.spl.forEach((m) => (m.visible = false)); if (G.milk) G.milk.latKey = null; }
