/**
 * 公開用のビルド（GitHub Pages 用とアーティファクト用の index.html を作る）
 *
 *   NM=/path/to/node_modules node tools/publish/build.mjs <出力フォルダ>
 *
 * 必要なパッケージ：react react-dom three html-to-image esbuild tailwindcss@4 @tailwindcss/node @tailwindcss/oxide
 * できるもの：
 *   <出力>/artifact/index.html … 1 枚のページ（head の OGP なし）
 *   <出力>/pages/index.html    … OGP つき。bgm・sfx・rh・ogp.png もまとめてコピー
 *   <出力>/test/index.html     … 確認用（three とフォントを手もとから読む。LOCAL=1 のときだけ）
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NM = path.resolve(process.env.NM || path.join(ROOT, 'node_modules'));
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'dist-publish'));
const req = createRequire(path.join(NM, 'x.js'));
const esbuild = req('esbuild');
const { compile } = req('@tailwindcss/node');
const { Scanner } = req('@tailwindcss/oxide');

const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const TITLE = src.match(/<title>(.*?)<\/title>/)[1];
const STYLE = src.match(/<style>([\s\S]*?)<\/style>/)[1];
const META = (src.match(/^\s*<meta (?:name|property)="(?:description|og:|twitter:)[^\n]*$/gm) || []).map((s) => s.trim()).join('\n');
const BOOT = src.match(/<div id="root">([\s\S]*?)<\/div><\/div>|<div id="root">()<\/div>/)?.[0] ?? '<div id="root"></div>';
const ICONS = (src.match(/^\s*<(?:link rel="(?:icon|apple-touch-icon|manifest)"|meta name="theme-color")[^\n]*$/gm) || []).map((s) => s.trim()).join('\n');
const FONTS = `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mochiy+Pop+One&display=swap" rel="stylesheet">`;
const MAP = `<script type="importmap">
{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js","three/":"https://cdn.jsdelivr.net/npm/three@0.170.0/"}}
</script>`;
const BASE = `:root { --bg: #ffffff; --fg: #1e293b; --accent: #ec4899; --sun: #fcd34d; --sky: #bae6fd; color-scheme: light; }
html, body, #root { height: 100%; margin: 0; }
body { background: var(--bg); color: var(--fg); overflow: hidden; }
`;

// 1. Tailwind
const css = await (async () => {
  const input = fs.readFileSync(path.join(ROOT, 'index.css'), 'utf8');
  const c = await compile(input, { base: NM, onDependency: () => {} });
  const scanner = new Scanner({ sources: [
    { base: path.join(ROOT, 'components'), pattern: '**/*.{ts,tsx}', negated: false },
    { base: ROOT, pattern: '*.{ts,tsx}', negated: false },
    { base: path.join(ROOT, 'utils'), pattern: '**/*.ts', negated: false },
  ] });
  return c.build(scanner.scan());
})();

// 2. JS（three だけは外。public/rh と同じ 1 つを使う）
const r = await esbuild.build({
  entryPoints: [path.join(ROOT, 'index.tsx')], bundle: true, write: false, format: 'esm', minify: true, target: 'es2022',
  jsx: 'automatic', external: ['three'], nodePaths: [NM], loader: { '.css': 'empty' }, charset: 'ascii', logLevel: 'warning',
  define: { 'process.env.ASSET_BASE': '"./"', 'process.env.TAP_ONLY': JSON.stringify(process.env.TAP_ONLY || ''), 'process.env.NODE_ENV': '"production"' },
});
const js = r.outputFiles[0].text;

const head = `<title>${TITLE}</title>
<style>
${BASE}${STYLE}</style>`;
const body = `${BOOT}
<script type="module">
${js}
</script>`;
const page = (fonts, map, extra = '') => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover, user-scalable=no">
${META}
${ICONS}
${head}
${fonts}
<style>
${css}
</style>
${map}
${extra}</head>
<body>
${body}
</body>
</html>
`;
const write = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const cp = (a, b) => fs.cpSync(path.join(ROOT, a), b, { recursive: true });

// Claude のアーティファクト用：ずかんや検索のための説明（claude:search）をタイトルのすぐあとに入れる
const SEARCH = '<meta name="claude:search" content="曲に合わせて「な」と言う・押すだけのリズムゲーム（音ゲー）。YouTuber のしあしあになって、チャンネル登録者数のノルマを目指す。登録者が増えると、配信する場所が四畳半の部屋から宇宙ステージまで 3D の背景で出世していく。23 種類のエンディング、炎上対応、画面チェンジ、シェア用のカードがある。">';
write(path.join(OUT, 'artifact/index.html'), page(FONTS, MAP).replace('</title>', `</title>\n${SEARCH}`));
const assets = (d) => { cp('bgm', path.join(d, 'bgm')); cp('sfx', path.join(d, 'sfx')); cp('public', d); };
if (process.env.LOCAL) {
  const d = path.join(OUT, 'test');
  fs.mkdirSync(d, { recursive: true });
  const v = path.join(d, 'vendor'); fs.mkdirSync(v, { recursive: true });
  for (const f of ['three.module.js', 'three.core.js']) { const p = path.join(NM, 'three/build', f); if (fs.existsSync(p)) fs.copyFileSync(p, path.join(v, f)); }
  const ff = path.join(NM, '@fontsource/mochiy-pop-one'); if (fs.existsSync(ff)) fs.cpSync(ff, path.join(v, 'mochiy'), { recursive: true });
  write(path.join(d, 'index.html'), page('<link rel="stylesheet" href="vendor/mochiy/index.css">', '<script type="importmap">{"imports":{"three":"./vendor/three.module.js"}}</script>', '<script src="/hook.js"></script>\n'));
  if (!fs.existsSync(path.join(d, 'bgm'))) assets(d); else { cp('sfx', path.join(d, 'sfx')); cp('public', d); }
} else {
  const d = path.join(OUT, 'pages');
  fs.rmSync(d, { recursive: true, force: true });
  write(path.join(d, 'index.html'), page(FONTS, MAP));
  write(path.join(d, '.nojekyll'), '');
  assets(d);
}
console.log('js', (js.length / 1024).toFixed(0) + 'KB', 'css', (css.length / 1024).toFixed(0) + 'KB', '→', OUT);
