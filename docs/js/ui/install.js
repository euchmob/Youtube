// "Put the game on your phone": knows which browser this is and shows the right steps.
import { h, icon } from './dom.js';
import { t, tr, S } from '../data/strings.js';

const ua = navigator.userAgent, mq = (q) => { try { return matchMedia(q).matches; } catch { return false; } };
export const IOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// pages opened inside another app cannot add anything to the Home Screen
const inApp = IOS && (!/Safari\//.test(ua) || /Instagram|FBA[NV]|TikTok|musical_ly|Snapchat|Line\//.test(ua));
export const installed = () => navigator.standalone === true || mq('(display-mode: standalone)') || mq('(display-mode: fullscreen)');
let offer = null; addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; window.app?.scr?.install?.(); }); addEventListener('appinstalled', () => { offer = null; window.app?.scr?.install?.(); });
export const canInstall = () => !!document.querySelector('link[rel=manifest]') && !installed() && (IOS || !!offer);

export async function install(app) {
  if (offer) { const o = offer; offer = null; try { await o.prompt(); await o.userChoice; } catch { /* closed */ } app.scr?.install?.(); return null; }
  const close = () => { app.audio.play('close'); e.remove(); }, put = (s) => tr(s).split(/(\{\w+\})/).map((x) => (/^\{\w+\}$/.test(x) ? icon(x.slice(1, -1), 'key') : x)), step = (s, i) => h('div.step', h('b.no', String(i + 1)), h('p', put(s)));
  const link = location.href.split(/[?#]/)[0], copy = h('button.btn.small.sky', { click: async () => { let ok = true; try { await navigator.clipboard.writeText(link); } catch { const r = h('textarea', { style: 'position:fixed;top:0;opacity:0;font-size:16px;user-select:text;-webkit-user-select:text' }); r.value = link; document.body.append(r); r.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } r.remove(); } app.audio.play(ok ? 'buy' : 'error'); copy.lastChild.textContent = ok ? t('copied') : link; } }, icon('link'), h('span', t('copy')));
  const e = h('div.dim.sheetdim', { click: (x) => { if (x.target === e) close(); } }, h('div.panel.sheet.install', h('div.row', h('img', { src: 'icons/icon-192.png', alt: '', width: 192, height: 192 }), h('h3.grow', t('insT')), h('button.rb', { 'aria-label': t('cancel'), click: close }, icon('x'))), h('div.scroll.col', h('p.lead', t('insS')), ...(inApp ? [S.insApp, ...S.ins] : S.ins).map(step), h('p.note', t('insNote')), h('div.row.asks', inApp ? null : h('small.grow', t('insNo')), copy))));
  app.ui.append(e); app.audio.play('open'); return e;
}
