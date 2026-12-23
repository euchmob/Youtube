// Reads packed meshes. The quick reader is WebAssembly; where a page may not use that, one in plain script does the same work, slower.
import { MeshoptDecoder as quick } from '../vendor/meshopt.js';
export let mesh = quick;
export const ready = (async () => { try { if (!quick.supported) throw new Error('no WebAssembly'); await quick.ready; } catch { mesh = (await import('../vendor/meshopt-slow.js')).MeshoptDecoder; } })();
