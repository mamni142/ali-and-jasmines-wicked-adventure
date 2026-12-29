// npm run build: one small, minified game in dist/ for the public page. The sources still run as they are: open index.html?src
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), at = p => path.join(root, p), walk = d => fs.readdirSync(at(d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : `${d}/${e.name}`);
// The mark of whatever shapes the world: when it changes, browsers throw away the shapes they had kept
const shape = [...walk('world'), ...walk('characters'), 'engine/util.js', 'vendor/BufferGeometryUtils.js'].filter(f => f.endsWith('.js')).sort(), BUILD = crypto.createHash('sha256').update(shape.map(f => fs.readFileSync(at(f), 'utf8')).join('\n')).digest('hex').slice(0, 16);
const base = { absWorkingDir: root, bundle: true, format: 'esm', target: 'es2022', minify: true, legalComments: 'none', treeShaking: true, metafile: true, alias: { 'three/webgpu': './vendor/three.webgpu.js', 'three/tsl': './vendor/three.tsl.js', three: './vendor/three.webgpu.js' }, entryNames: '[name]-[hash]', chunkNames: 'part-[hash]', outdir: 'dist', logLevel: 'warning' };
fs.rmSync(at('dist'), { recursive: true, force: true });
const w = await build({ ...base, entryPoints: { worker: 'world/worker.js' }, define: { BUILD: JSON.stringify(BUILD), WORKER: '""' } }), entry = (m, src) => Object.entries(m.outputs).find(([, o]) => o.entryPoint === src)[0].replace(/\\/g, '/');
const worker = path.basename(entry(w.metafile, 'world/worker.js')), g = await build({ ...base, entryPoints: { game: 'main.js' }, splitting: true, define: { BUILD: JSON.stringify(BUILD), WORKER: JSON.stringify(worker) } }), game = entry(g.metafile, 'main.js');
const c = await build({ ...base, entryPoints: { style: 'ui/all.css' }, external: ['http*'] }), css = Object.keys(c.metafile.outputs)[0].replace(/\\/g, '/');
fs.copyFileSync(at('net/peerjs.min.js'), at('dist/peerjs.min.js'));
let html = fs.readFileSync(at('index.html'), 'utf8'); html = html.replace(/dist\/game-[A-Z0-9]+\.js/g, game).replace(/dist\/style-[A-Z0-9]+\.css/g, css); fs.writeFileSync(at('index.html'), html);
for (const f of fs.readdirSync(at('dist'))) console.log(f, Math.round(fs.statSync(at('dist/' + f)).size / 1024) + ' kB');
