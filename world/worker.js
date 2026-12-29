// The workshop: carves shapes beside the game, so the game itself need not stop for them.
import { Kit } from './props.js';
import { defineAll } from './parts.js';
const kit = new Kit(null); defineAll(kit); postMessage({ keys: [...kit.sources.keys()] });
const bufs = (v, T = new Set()) => { if (ArrayBuffer.isView(v)) T.add(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(q => bufs(q, T)); return [...T]; };
onmessage = ({ data: key }) => { try { const data = kit.sources.get(key).make(); postMessage({ key, data }, bufs(data)); } catch (e) { postMessage({ key, fail: String(e) }); } };
