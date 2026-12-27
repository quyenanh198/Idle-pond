// The pond's saves. Chat (same host) decides who is playing, from its own session cookie; each player has one
// Durable Object that holds their pond.
import { DurableObject } from 'cloudflare:workers';

const MAX_SAVE_BYTES = 64 * 1024;
const IDENTITY_TTL_MS = 30_000;
const identities = new Map();

export class PondSave extends DurableObject {
  // The page opened last owns the pond, so one left open elsewhere cannot overwrite it.
  async open(session) {
    await this.ctx.storage.put('session', session);
    const save = await this.ctx.storage.get('save');
    return { rev: save?.rev ?? 0, state: save?.state ?? null };
  }

  async save(session, state) {
    if ((await this.ctx.storage.get('session')) !== session) return null;
    const rev = ((await this.ctx.storage.get('save'))?.rev ?? 0) + 1;
    await this.ctx.storage.put('save', { rev, state });
    return rev;
  }
}

/** The signed-in Chat user, or null. Throws when Chat cannot answer, which is not the same as signed out. */
async function whoIs(request, env) {
  const cookie = (request.headers.get('cookie') ?? '').split(';').map((part) => part.trim()).find((part) => part.startsWith('lb_session='));
  if (!cookie) return null;
  const known = identities.get(cookie);
  if (known && known.until > Date.now()) return known.user;
  // Through the binding: a plain fetch within the zone would skip the Chat Worker.
  const response = await env.CHAT.fetch('https://chat.lazybutts.com/api/me', { headers: { cookie } });
  if (!response.ok && response.status !== 401) throw new Error(`chat answered ${response.status}`);
  const body = response.ok ? await response.json() : null;
  const user = body?.id == null ? null : { id: String(body.id), name: String(body.display_name || body.username || '').slice(0, 40) };
  if (identities.size > 500) identities.clear();
  if (user) identities.set(cookie, { user, until: Date.now() + IDENTITY_TTL_MS });
  return user;
}

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

async function handle(request, env) {
  const { pathname } = new URL(request.url);
  const opening = request.method === 'POST' && pathname === '/pond/api/open';
  const saving = request.method === 'PUT' && pathname === '/pond/api/save';
  if (!opening && !saving) return json({ error: 'not_found' }, 404);
  // A JSON body cannot be sent from another site without a preflight, which this never answers.
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'json_required' }, 415);
  if (Number(request.headers.get('content-length')) > MAX_SAVE_BYTES) return json({ error: 'too_large' }, 413);

  let user;
  try {
    user = await whoIs(request, env);
  } catch {
    return json({ error: 'chat_unavailable' }, 503);
  }
  if (!user) return opening ? json({ user: null }) : json({ error: 'signed_out' }, 401);

  const text = await request.text();
  if (text.length > MAX_SAVE_BYTES) return json({ error: 'too_large' }, 413);
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return json({ error: 'bad_request' }, 400);
  }
  if (!isObject(body) || typeof body.session !== 'string' || !body.session || body.session.length > 64) return json({ error: 'bad_request' }, 400);

  const pond = env.PONDS.get(env.PONDS.idFromName(user.id));
  if (opening) return json({ user, ...(await pond.open(body.session)) });
  if (body.user !== user.id) return json({ error: 'account_changed' }, 409);
  if (!isObject(body.state) || !Array.isArray(body.state.koiList)) return json({ error: 'bad_request' }, 400);
  const rev = await pond.save(body.session, body.state);
  return rev === null ? json({ error: 'opened_elsewhere' }, 409) : json({ rev });
}

export default { fetch: handle };
