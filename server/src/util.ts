import type { Env } from './env';

export type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

const HEAD = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
export const json = (v: unknown, status = 200, more: Record<string, string> = {}): Response => new Response(JSON.stringify(v), { status, headers: { ...HEAD, ...more } });

/** The body of a request as an object, or null when it is too big or no object. Read in pieces, so a huge one is dropped early. */
export async function read(req: Request, max = 120_000): Promise<Obj | null> {
  if (!req.body) return {};
  const parts: Uint8Array[] = []; let size = 0; const r = req.body.getReader();
  for (;;) { const { done, value } = await r.read(); if (done) break; size += value.byteLength; if (size > max) { await r.cancel(); return null; } parts.push(value); }
  const all = new Uint8Array(size); let at = 0; for (const p of parts) { all.set(p, at); at += p.byteLength; }
  if (!size) return {};
  try { const v: unknown = JSON.parse(new TextDecoder().decode(all)); return isObj(v) ? v : null; } catch { return null; }
}

/** a whole number inside its limits, or the fallback */
export const int = (v: unknown, lo: number, hi: number, d = lo): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
export const word = (v: unknown, re: RegExp): string => (typeof v === 'string' && re.test(v) ? v : '');
export const words = (v: unknown, re: RegExp, max: number): string[] => (Array.isArray(v) ? [...new Set(v.filter((q): q is string => typeof q === 'string' && re.test(q)))].slice(0, max) : []);

const ABC = 'abcdefghijkmnpqrstuvwxyz23456789';
/** unguessable text */
export function secret(n: number, abc = ABC): string { const b = crypto.getRandomValues(new Uint8Array(n)); let s = ''; for (const x of b) s += abc[x % abc.length]; return s; }
export async function hash(s: string): Promise<string> { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))); let o = ''; for (const x of b) o += x.toString(16).padStart(2, '0'); return o; }
/** compares two hashes without telling by its speed how much was right */
export function same(a: string, b: string): boolean { if (a.length !== b.length || !a.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export const ID = /^[a-z0-9]{10}$/, KEY = /^[a-z0-9]{24}$/, HERO = /^[a-z]{2,10}$/;
export const day = (t = Date.now()): number => Math.floor(t / 864e5);
/** a name is three numbers: two words from the game's lists, and a number */
export const name3 = (v: unknown): [number, number, number] => (Array.isArray(v) ? [int(v[0], 0, 63), int(v[1], 0, 63), int(v[2], 0, 99)] : [0, 0, 0]);

/** asks another of our rooms something */
export async function ask(env: Env, room: string, role: string, what: string, data: Obj = {}): Promise<Obj> {
  const r = await env.ROOMS.get(env.ROOMS.idFromName(room)).fetch(`https://room/${role}/${what}`, { method: 'POST', body: JSON.stringify({ ...data, room }) });
  const v: unknown = await r.json(); return isObj(v) ? v : {};
}
/** what everybody may know about a player */
export interface Card { id: string; name: [number, number, number]; face: string; tr: number; top: number; win: number; loss: number; row: number }
