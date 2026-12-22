/**
 * The host gives us one kind of room. Its name says what it is for: `lobby`, `league`, `p-<player>`, or a duel
 * (`m-…` between strangers, `f-…` between friends). Sockets may sleep, so everything a room must remember is in its storage.
 */
import { DurableObject } from 'cloudflare:workers';
import type { Env } from './env';
import { League } from './league';
import { Lobby } from './lobby';
import { Match } from './match';
import { Player } from './player';
import { isObj, json, read, type Obj } from './util';

type Role = 'lobby' | 'league' | 'player' | 'match';
export class Room extends DurableObject<Env> {
  private lobby?: Lobby; private league?: League; private match?: Match; private player?: Player;
  constructor(ctx: DurableObjectState, env: Env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('.', '.')); }
  private asLobby(): Lobby { return (this.lobby ??= new Lobby(this.ctx, this.env)); }
  private asMatch(): Match { return (this.match ??= new Match(this.ctx, this.env)); }

  override async fetch(req: Request): Promise<Response> {
    const [, role, what = ''] = new URL(req.url).pathname.split('/') as [string, Role, string];
    if (req.headers.get('Upgrade') === 'websocket') {
      const pair = new WebSocketPair(), ws = pair[1]; this.ctx.acceptWebSocket(ws); if (role === 'lobby') this.asLobby().open(ws); else this.asMatch().open(ws, what);
      if ((await this.ctx.storage.get('role')) !== role) await this.ctx.storage.put('role', role); return new Response(null, { status: 101, webSocket: pair[0] });
    }
    const q = await read(req, 200_000); if (!q) return json({ no: 'size' });
    switch (role) { case 'player': return (this.player ??= new Player(this.ctx, this.env)).handle(what, q); case 'league': return (this.league ??= new League(this.ctx)).handle(what, q); case 'lobby': return this.asLobby().handle(what, q); default: return json({ no: 'role' }); }
  }
  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string' || raw.length > 8000) return; let m: unknown; try { m = JSON.parse(raw); } catch { return; } if (!isObj(m)) return; const role = (ws.deserializeAttachment() as { role?: Role } | null)?.role;
    try { if (role === 'lobby') await this.asLobby().message(ws, m as Obj); else if (role === 'match') await this.asMatch().message(ws, m as Obj); } catch (e) { console.error('message failed', e instanceof Error ? e.stack : String(e)); try { ws.send('{"t":"no","why":"server"}'); } catch { /* gone */ } }
  }
  override async webSocketClose(ws: WebSocket): Promise<void> { const role = (ws.deserializeAttachment() as { role?: Role } | null)?.role; try { ws.close(1000); } catch { /* closed already */ } if (role === 'match') await this.asMatch().closed(); }
  override async webSocketError(ws: WebSocket): Promise<void> { await this.webSocketClose(ws); }
  override async alarm(): Promise<void> { const role = await this.ctx.storage.get<Role>('role'); if (role === 'lobby') await this.asLobby().alarm(); else if (role === 'match') await this.asMatch().alarm(); }
}
