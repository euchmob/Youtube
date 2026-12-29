import { Grass } from './grass.js';
import { getTex } from './core.js';
export default async ({ g, ter, sky }) => { const gr = new Grass(g, ter); gr.flowers(await getTex('assets/tex/leaf_c.webp', { srgb: true })); const u = gr.update.bind(gr); gr.update = c => { gr.setRegion(sky.id); u(c); }; return gr; };
