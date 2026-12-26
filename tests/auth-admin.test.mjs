import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { onRequest as authHandler } from '../functions/api/auth/[[path]].js';
import { onRequest as usageHandler, onRequestPost as usagePostHandler } from '../functions/api/usage/event.js';
import { onRequest as adminHandler } from '../functions/api/admin/[[path]].js';
import {
  SESSION_COOKIE,
  createSessionCookie,
  linkOAuthIdentity,
  recordUsageEvent,
  upsertOAuthUser,
} from '../functions/api/_lib/auth.js';

const MIGRATION_SQL = readFileSync(
  new URL('../migrations/0001_auth_usage.sql', import.meta.url),
  'utf8'
);

/**
 * In-memory Cloudflare D1 mock backed by node:sqlite DatabaseSync.
 */
function createMockD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys = ON;');
  sqlite.exec(MIGRATION_SQL);

  function wrapStatement(sql, bound = []) {
    return {
      sql,
      bound,
      bind(...params) {
        return wrapStatement(sql, params.map(v => (v === undefined ? null : v)));
      },
      async first(col) {
        const stmt = sqlite.prepare(sql);
        const row = stmt.get(...bound);
        if (!row) return null;
        return col ? row[col] : { ...row };
      },
      async all() {
        const stmt = sqlite.prepare(sql);
        const rows = stmt.all(...bound).map(r => ({ ...r }));
        return { results: rows, success: true };
      },
      async run() {
        const stmt = sqlite.prepare(sql);
        const info = stmt.run(...bound);
        return { success: true, meta: { changes: info.changes, last_row_id: info.lastInsertRowid } };
      },
    };
  }

  return {
    sqlite,
    prepare(sql) {
      return wrapStatement(sql);
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const out = [];
        for (const s of statements) {
          out.push(await s.run());
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

function makeEnv(overrides = {}) {
  return {
    DB: createMockD1(),
    SESSION_SECRET: 'test-session-secret-at-least-32-chars-long!',
    GOOGLE_CLIENT_ID: 'google-client-id',
    GOOGLE_CLIENT_SECRET: 'google-client-secret',
    LINE_CHANNEL_ID: 'line-channel-id',
    LINE_CHANNEL_SECRET: 'line-channel-secret',
    ...overrides,
  };
}

function makeReq(path, { method = 'GET', cookie = '', body = null } = {}) {
  const headers = new Headers();
  if (cookie) headers.set('Cookie', cookie);
  let payload = undefined;
  if (body !== null) {
    headers.set('Content-Type', 'application/json');
    payload = JSON.stringify(body);
  }
  return new Request(`https://familytime365.pages.dev${path}`, {
    method,
    headers,
    body: payload,
  });
}

function extractCookiePair(response, cookieName) {
  const setCookies = response.headers.getSetCookie
    ? response.headers.getSetCookie()
    : [response.headers.get('Set-Cookie')].filter(Boolean);
  for (const header of setCookies) {
    const first = header.split(';')[0].trim();
    if (first.startsWith(`${cookieName}=`)) return first;
  }
  return '';
}

test('1. /api/auth/config reflects configured OAuth providers', async () => {
  const envBoth = makeEnv();
  const r1 = await authHandler({ request: makeReq('/api/auth/config'), env: envBoth });
  assert.equal(r1.status, 200);
  assert.deepEqual(await r1.json(), { googleEnabled: true, lineEnabled: true });

  const envGoogleOnly = makeEnv({ LINE_CHANNEL_ID: '', LINE_CHANNEL_SECRET: '' });
  const r2 = await authHandler({ request: makeReq('/api/auth/config'), env: envGoogleOnly });
  assert.deepEqual(await r2.json(), { googleEnabled: true, lineEnabled: false });

  const envNone = makeEnv({
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    LINE_CHANNEL_ID: '',
    LINE_CHANNEL_SECRET: '',
  });
  const r3 = await authHandler({ request: makeReq('/api/auth/config'), env: envNone });
  assert.deepEqual(await r3.json(), { googleEnabled: false, lineEnabled: false });
});

test('2. /api/auth/me returns 200 unauthenticated, 200 active, and 403 revoked', async () => {
  const env = makeEnv();

  // Unauthenticated -> 200 { authenticated: false, user: null } (no 401 console noise)
  const rUnauth = await authHandler({ request: makeReq('/api/auth/me'), env });
  assert.equal(rUnauth.status, 200);
  assert.deepEqual(await rUnauth.json(), { authenticated: false, user: null });

  // Active user
  const created = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-sub-1',
    email: 'parent@example.com',
    displayName: 'Parent One',
    avatarUrl: 'https://example.com/a.png',
  });
  const sessionCookie = (await createSessionCookie(created.user, makeReq('/'), env)).split(';')[0];

  const rActive = await authHandler({ request: makeReq('/api/auth/me', { cookie: sessionCookie }), env });
  assert.equal(rActive.status, 200);
  const activeBody = await rActive.json();
  assert.equal(activeBody.authenticated, true);
  assert.equal(activeBody.user.email, 'parent@example.com');
  assert.equal(activeBody.user.isAdmin, false);
  assert.equal(activeBody.user.identities.length, 1);

  // Revoked user -> 403 and clears cookie
  await env.DB.prepare("UPDATE users SET status = 'revoked', revoked_reason = 'policy' WHERE id = ?")
    .bind(created.user.id)
    .run();

  const rRevoked = await authHandler({ request: makeReq('/api/auth/me', { cookie: sessionCookie }), env });
  assert.equal(rRevoked.status, 403);
  const revokedBody = await rRevoked.json();
  assert.equal(revokedBody.authenticated, false);
  assert.equal(revokedBody.revoked, true);
  assert.match(rRevoked.headers.get('Set-Cookie') || '', /Max-Age=0/);
});

test('3. OAuth start/callback creates users + user_identities and logs login event', async () => {
  const env = makeEnv();
  const origFetch = globalThis.fetch;

  try {
    // Start Google OAuth
    const startRes = await authHandler({
      request: makeReq('/api/auth/google/start?returnTo=/story.html?s=ice-cream-money'),
      env,
    });
    assert.equal(startRes.status, 302);
    const loc = new URL(startRes.headers.get('Location'));
    assert.equal(loc.origin, 'https://accounts.google.com');
    const stateNonce = loc.searchParams.get('state');
    assert.ok(stateNonce);
    const stateCookie = extractCookiePair(startRes, 'ft365_oauth_state');
    assert.ok(stateCookie);

    // Mock Google token + userinfo
    globalThis.fetch = async url => {
      if (String(url).includes('oauth2.googleapis.com/token')) {
        return new Response(JSON.stringify({ access_token: 'mock-access-token' }), { status: 200 });
      }
      if (String(url).includes('openidconnect.googleapis.com/v1/userinfo')) {
        return new Response(
          JSON.stringify({
            sub: 'google-1001',
            email: 'reader@example.com',
            name: 'Reader Family',
            picture: 'https://example.com/pic.jpg',
          }),
          { status: 200 }
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const cbRes = await authHandler({
      request: makeReq(`/api/auth/google/callback?code=abc123&state=${encodeURIComponent(stateNonce)}`, {
        cookie: stateCookie,
      }),
      env,
    });
    assert.equal(cbRes.status, 302);
    assert.equal(cbRes.headers.get('Location'), '/story.html?s=ice-cream-money');
    const sessionPair = extractCookiePair(cbRes, SESSION_COOKIE);
    assert.ok(sessionPair);

    // Verify DB rows
    const users = (await env.DB.prepare('SELECT * FROM users').all()).results;
    assert.equal(users.length, 1);
    assert.equal(users[0].email, 'reader@example.com');
    const ids = (await env.DB.prepare('SELECT * FROM user_identities').all()).results;
    assert.equal(ids.length, 1);
    assert.equal(ids[0].provider, 'google');
    const events = (await env.DB.prepare('SELECT * FROM usage_events').all()).results;
    assert.equal(events.length, 1);
    assert.equal(events[0].event_type, 'login');

    // Logout clears cookie and logs logout event
    const logoutRes = await authHandler({
      request: makeReq('/api/auth/logout', { method: 'POST', cookie: sessionPair }),
      env,
    });
    assert.equal(logoutRes.status, 200);
    assert.match(logoutRes.headers.get('Set-Cookie') || '', /Max-Age=0/);
    const afterLogout = (await env.DB.prepare("SELECT * FROM usage_events WHERE event_type = 'logout'").all()).results;
    assert.equal(afterLogout.length, 1);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('4. Bidirectional Google <-> LINE linking, atomic merge, and safe unlinking', async () => {
  const env = makeEnv();

  // Case A: User signs in with Google, links brand-new LINE identity
  const gUser = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-alice',
    email: 'alice@example.com',
    displayName: 'Alice',
  });
  const linkNew = await linkOAuthIdentity(env, gUser.user.id, {
    provider: 'line',
    providerSub: 'l-alice',
    displayName: 'Alice LINE',
  });
  assert.equal(linkNew.ok, true);
  assert.equal(linkNew.merged, false);
  assert.equal(linkNew.identities.length, 2);

  // Case B: Separate Google user & LINE user each have usage_events -> atomic merge into 1 person!
  const userA = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-bob',
    email: 'bob@example.com',
    displayName: 'Bob Google',
  });
  await recordUsageEvent(env, userA.user.id, { eventType: 'story_view', storySlug: 'ice-cream-money' });

  const userB = await upsertOAuthUser(env, {
    provider: 'line',
    providerSub: 'l-bob',
    displayName: 'Bob LINE',
    avatarUrl: 'https://example.com/bob-line.png',
  });
  await recordUsageEvent(env, userB.user.id, { eventType: 'narration_play', storySlug: 'george-and-father' });
  await recordUsageEvent(env, userB.user.id, { eventType: 'video_play', storySlug: 'george-and-father' });

  // Bob (logged in with Google) links his existing LINE account -> atomic merge!
  const merged = await linkOAuthIdentity(env, userA.user.id, {
    provider: 'line',
    providerSub: 'l-bob',
    displayName: 'Bob LINE',
  });
  assert.equal(merged.ok, true);
  assert.equal(merged.merged, true);
  assert.equal(merged.identities.length, 2);
  assert.equal(merged.user.login_count, 2);

  // Duplicate userB row must be deleted
  const oldRow = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userB.user.id).first();
  assert.equal(oldRow, null);

  // All usage_events from userB must now belong to userA
  const bobEvents = (
    await env.DB.prepare('SELECT event_type, story_slug FROM usage_events WHERE user_id = ?')
      .bind(userA.user.id)
      .all()
  ).results;
  const slugs = bobEvents.map(e => e.story_slug).filter(Boolean);
  assert.ok(slugs.includes('ice-cream-money'));
  assert.ok(slugs.includes('george-and-father'));
  assert.ok(bobEvents.some(e => e.event_type === 'account_linked'));

  // Unlinking primary provider ('google') succeeds when 2 linked and promotes 'line' to users.provider
  const bobCookie = (await createSessionCookie(merged.user, makeReq('/'), env)).split(';')[0];
  const unlinkRes = await authHandler({
    request: makeReq('/api/auth/unlink', {
      method: 'POST',
      cookie: bobCookie,
      body: { provider: 'google' },
    }),
    env,
  });
  assert.equal(unlinkRes.status, 200);
  const unlinkData = await unlinkRes.json();
  assert.equal(unlinkData.ok, true);
  assert.equal(unlinkData.user.provider, 'line');
  assert.equal(unlinkData.user.identities.length, 1);

  // Unlinking the last remaining identity must be rejected (400)
  const unlinkLastRes = await authHandler({
    request: makeReq('/api/auth/unlink', {
      method: 'POST',
      cookie: bobCookie,
      body: { provider: 'line' },
    }),
    env,
  });
  assert.equal(unlinkLastRes.status, 400);
  assert.equal((await unlinkLastRes.json()).error, 'cannot_unlink_last_identity');
});

test('5. Usage tracking POST /api/usage/event validates auth, revoked status, method, and eventType', async () => {
  const env = makeEnv();

  // Non-POST returns 405
  const rGet = await usageHandler({ request: makeReq('/api/usage/event', { method: 'GET' }), env });
  assert.equal(rGet.status, 405);

  // Unauthenticated returns 401
  const rUnauth = await usagePostHandler({
    request: makeReq('/api/usage/event', { method: 'POST', body: { eventType: 'page_view' } }),
    env,
  });
  assert.equal(rUnauth.status, 401);

  const u = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-usage-1',
    email: 'usage@example.com',
    displayName: 'Usage Tester',
  });
  const cookie = (await createSessionCookie(u.user, makeReq('/'), env)).split(';')[0];

  // Invalid eventType returns 400
  const rBad = await usagePostHandler({
    request: makeReq('/api/usage/event', {
      method: 'POST',
      cookie,
      body: { eventType: 'hack_attempt' },
    }),
    env,
  });
  assert.equal(rBad.status, 400);

  // Valid eventType records event
  const rOk = await usagePostHandler({
    request: makeReq('/api/usage/event', {
      method: 'POST',
      cookie,
      body: {
        eventType: 'story_view',
        storySlug: 'ice-cream-money',
        storyTitle: '霜淇淋的錢',
        lang: 'zh',
        meta: { mode: 'toddler' },
      },
    }),
    env,
  });
  assert.equal(rOk.status, 200);
  assert.deepEqual(await rOk.json(), { ok: true });

  const row = await env.DB.prepare(
    "SELECT * FROM usage_events WHERE user_id = ? AND event_type = 'story_view'"
  )
    .bind(u.user.id)
    .first();
  assert.equal(row.story_slug, 'ice-cream-money');
  assert.equal(row.story_title, '霜淇淋的錢');
  assert.equal(row.lang, 'zh');

  // Revoked user returns 403
  await env.DB.prepare("UPDATE users SET status = 'revoked' WHERE id = ?").bind(u.user.id).run();
  const rRevoked = await usagePostHandler({
    request: makeReq('/api/usage/event', {
      method: 'POST',
      cookie,
      body: { eventType: 'page_view' },
    }),
    env,
  });
  assert.equal(rRevoked.status, 403);
});

test('6. Admin API: access control, linked Google admin via LINE login, >500 pagination, activity, revoke/restore/delete', async () => {
  const env = makeEnv();

  // Regular user gets 403 on admin endpoints
  const regular = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-regular',
    email: 'regular@example.com',
    displayName: 'Regular User',
  });
  const regularCookie = (await createSessionCookie(regular.user, makeReq('/'), env)).split(';')[0];

  const rForbidden = await adminHandler({
    request: makeReq('/api/admin/overview', { cookie: regularCookie }),
    env,
  });
  assert.equal(rForbidden.status, 403);

  // Owner logs in via LINE (no email on LINE), then links Google with isaiah.overcomer@gmail.com
  const ownerLine = await upsertOAuthUser(env, {
    provider: 'line',
    providerSub: 'l-owner',
    displayName: 'Isaiah LINE',
  });
  assert.equal(ownerLine.isAdmin, false);

  const linkedOwner = await linkOAuthIdentity(env, ownerLine.user.id, {
    provider: 'google',
    providerSub: 'g-owner',
    email: 'isaiah.overcomer@gmail.com',
    displayName: 'Isaiah Google',
  });
  assert.equal(linkedOwner.ok, true);
  assert.equal(linkedOwner.isAdmin, true);

  const adminCookie = (await createSessionCookie(linkedOwner.user, makeReq('/'), env)).split(';')[0];

  // Insert 520 more users to verify NO 500 CAP on /api/admin/users
  const now = new Date().toISOString();
  env.DB.sqlite.exec('BEGIN');
  const insertUser = env.DB.sqlite.prepare(
    'INSERT INTO users (id, provider, provider_sub, email, display_name, status, session_version, login_count, created_at, last_login_at, last_active_at) VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)'
  );
  const insertId = env.DB.sqlite.prepare(
    'INSERT INTO user_identities (user_id, provider, provider_sub, email, display_name, linked_at, last_login_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (let i = 1; i <= 520; i++) {
    const uid = `bulk-user-${String(i).padStart(4, '0')}`;
    const prov = i % 2 === 0 ? 'google' : 'line';
    const sub = `sub-${i}`;
    const mail = prov === 'google' ? `family${i}@example.com` : null;
    const name = `Family Member ${i}`;
    insertUser.run(uid, prov, sub, mail, name, 'active', now, now, now);
    insertId.run(uid, prov, sub, mail, name, now, now);
  }
  env.DB.sqlite.exec('COMMIT');

  // Overview reflects all 522 users (regular + owner + 520 bulk) and 1 linked user
  const ovRes = await adminHandler({
    request: makeReq('/api/admin/overview', { cookie: adminCookie }),
    env,
  });
  assert.equal(ovRes.status, 200);
  const ov = await ovRes.json();
  assert.equal(ov.totalUsers, 522);
  assert.equal(ov.linkedUsers, 1);

  // Pagination beyond 500: page 11 with limit 50 -> 22 users on page 11!
  const p11Res = await adminHandler({
    request: makeReq('/api/admin/users?page=11&limit=50', { cookie: adminCookie }),
    env,
  });
  assert.equal(p11Res.status, 200);
  const p11 = await p11Res.json();
  assert.equal(p11.total, 522);
  assert.equal(p11.totalPages, 11);
  assert.equal(p11.users.length, 22);
  assert.equal(p11.hasMore, false);

  // Provider=both filter finds the linked owner (1 row)
  const bothRes = await adminHandler({
    request: makeReq('/api/admin/users?provider=both', { cookie: adminCookie }),
    env,
  });
  const both = await bothRes.json();
  assert.equal(both.total, 1);
  assert.equal(both.users[0].identities.length, 2);

  // Full-DB search across user_identities finds bulk user #519
  const searchRes = await adminHandler({
    request: makeReq('/api/admin/users?q=Family%20Member%20519', { cookie: adminCookie }),
    env,
  });
  const searchData = await searchRes.json();
  assert.equal(searchData.total, 1);
  assert.equal(searchData.users[0].id, 'bulk-user-0519');

  // User activity timeline
  await recordUsageEvent(env, regular.user.id, {
    eventType: 'search',
    query: '誠實',
    lang: 'zh',
  });
  const actRes = await adminHandler({
    request: makeReq(`/api/admin/users/${regular.user.id}/activity`, { cookie: adminCookie }),
    env,
  });
  assert.equal(actRes.status, 200);
  const act = await actRes.json();
  assert.equal(act.user.id, regular.user.id);
  assert.ok(act.events.some(e => e.eventType === 'search' && e.query === '誠實'));

  // Admin cannot revoke or delete self
  const selfRevoke = await adminHandler({
    request: makeReq(`/api/admin/users/${linkedOwner.user.id}/revoke`, {
      method: 'POST',
      cookie: adminCookie,
      body: { reason: 'test' },
    }),
    env,
  });
  assert.equal(selfRevoke.status, 400);

  const selfDelete = await adminHandler({
    request: makeReq(`/api/admin/users/${linkedOwner.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    }),
    env,
  });
  assert.equal(selfDelete.status, 400);

  // Revoke regular user -> immediately invalidates session & blocks re-login
  const revokeRes = await adminHandler({
    request: makeReq(`/api/admin/users/${regular.user.id}/revoke`, {
      method: 'POST',
      cookie: adminCookie,
      body: { reason: 'spam' },
    }),
    env,
  });
  assert.equal(revokeRes.status, 200);

  const meAfterRevoke = await authHandler({
    request: makeReq('/api/auth/me', { cookie: regularCookie }),
    env,
  });
  assert.equal(meAfterRevoke.status, 403);

  const reloginBlocked = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-regular',
    email: 'regular@example.com',
    displayName: 'Regular User',
  });
  assert.equal(reloginBlocked.revoked, true);

  // Restore regular user -> old cookie still invalid because session_version bumped, fresh login works!
  const restoreRes = await adminHandler({
    request: makeReq(`/api/admin/users/${regular.user.id}/restore`, {
      method: 'POST',
      cookie: adminCookie,
    }),
    env,
  });
  assert.equal(restoreRes.status, 200);

  const oldCookieAfterRestore = await authHandler({
    request: makeReq('/api/auth/me', { cookie: regularCookie }),
    env,
  });
  assert.equal((await oldCookieAfterRestore.json()).authenticated, false);

  const reloginOk = await upsertOAuthUser(env, {
    provider: 'google',
    providerSub: 'g-regular',
    email: 'regular@example.com',
    displayName: 'Regular User',
  });
  assert.equal(reloginOk.revoked, false);

  // Delete regular user -> cascades identities and usage_events
  const delRes = await adminHandler({
    request: makeReq(`/api/admin/users/${regular.user.id}`, {
      method: 'DELETE',
      cookie: adminCookie,
    }),
    env,
  });
  assert.equal(delRes.status, 200);
  const deletedUser = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(regular.user.id).first();
  const deletedIds = (
    await env.DB.prepare('SELECT * FROM user_identities WHERE user_id = ?').bind(regular.user.id).all()
  ).results;
  const deletedEvents = (
    await env.DB.prepare('SELECT * FROM usage_events WHERE user_id = ?').bind(regular.user.id).all()
  ).results;
  assert.equal(deletedUser, null);
  assert.equal(deletedIds.length, 0);
  assert.equal(deletedEvents.length, 0);
});

test('7. sw.js bypasses /api/, _routes.json includes /api/*, HTML pages & frontend safety rules', () => {
  const root = new URL('../', import.meta.url);
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  assert.match(sw, /family-story-365-shell-v38/);
  assert.match(sw, /\.\/assets\/auth-admin\.css\?v=1/);
  assert.match(sw, /\.\/assets\/auth-admin\.js/);
  assert.match(sw, /if\s*\(\s*url\.pathname\.startsWith\(['"]\/api\/['"]\)\s*\)\s*return;/);

  const routes = JSON.parse(readFileSync(new URL('_routes.json', root), 'utf8'));
  assert.ok(routes.include.includes('/api/*'));

  for (const page of ['index.html', 'story.html', 'book.html']) {
    const html = readFileSync(new URL(page, root), 'utf8');
    assert.match(html, /assets\/auth-admin\.css\?v=1/);
    assert.match(html, /assets\/auth-admin\.js/);
  }
  const indexHtml = readFileSync(new URL('index.html', root), 'utf8');
  assert.match(indexHtml, /v1\.1\.0（2026\/12\/26）/);

  // Security & copy rules on frontend auth-admin.js
  const frontendJs = readFileSync(new URL('assets/auth-admin.js', root), 'utf8');
  assert.doesNotMatch(frontendJs, /\.innerHTML\b/);
  assert.doesNotMatch(frontendJs, /借著/);
  assert.doesNotMatch(frontendJs, /[\u271d\u271e\u2020\u271a\u271f]|十字架/);
});
