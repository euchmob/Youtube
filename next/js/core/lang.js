// Two languages. Texts live beside the code that shows them: L('עברית', 'English') or tr(['עברית', 'English']).
let l = 0;
export const setLang = (v) => { l = v ? 1 : 0; };
export const lang = () => l;
export const L = (he, en) => (l ? en : he);
export const tr = (a) => (typeof a === 'string' ? a : a ? a[l] : '');
// 1234 -> 1,234   12345 -> 12.3K
export const num = (v) => { v = Math.round(v); const a = Math.abs(v); return a < 10000 ? v.toLocaleString('en-US') : a < 1e6 ? (v / 1000).toFixed(a < 1e5 ? 1 : 0).replace(/\.0$/, '') + 'K' : (v / 1e6).toFixed(a < 1e8 ? 1 : 0).replace(/\.0$/, '') + 'M'; };
