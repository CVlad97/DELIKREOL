const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const esbuild = require('esbuild');

async function harness(slug, channel) {
  const key = 'only-local-mock-worker-token-1234567890';
  const digest = crypto.createHash('sha256').update(key).digest('hex');
  const source = fs.readFileSync(`supabase/functions/${slug}/index.ts`, 'utf8')
    .replace(/const WORKER_HASH = "[0-9a-f]{64}";/, `const WORKER_HASH = "${digest}";`);
  const { code } = await esbuild.transform(source, { loader: 'ts', format: 'cjs', target: 'es2022' });
  let handler;
  const records = {
    notification: { id: 'notice-1', order_id: 'order-1', attempts: 0, status: 'queued', sent_at: null, channel },
    order: { id: 'order-1', partner_notified_at: null },
  };
  const updates = [];
  const fakeAdmin = {
    from(table) {
      let operation = '', patch = null;
      const filters = [];
      const builder = {
        select() { operation = 'select'; return this; },
        update(value) { operation = 'update'; patch = value; return this; },
        eq(k, v) { filters.push([k, v]); return this; },
        is(k, v) { filters.push([k, v]); return this; },
        async maybeSingle() {
          const row = table === 'partner_notifications' ? records.notification : records.order;
          return { data: filters.every(([k, v]) => row[k] === v) ? { ...row } : null, error: null };
        },
        then(resolve, reject) {
          const row = table === 'partner_notifications' ? records.notification : records.order;
          const matches = filters.every(([k, v]) => row[k] === v);
          if (matches && operation === 'update') {
            Object.assign(row, patch);
            updates.push({ table, patch });
          }
          return Promise.resolve({ data: matches ? row : null, error: null }).then(resolve, reject);
        },
      };
      return builder;
    },
  };
  vm.runInNewContext(code, {
    require: (id) => id.startsWith('npm:@supabase/supabase-js') ? { createClient: () => fakeAdmin } : {},
    module: { exports: {} }, exports: {},
    Deno: { env: { get: () => '' }, serve: (fn) => { handler = fn; } },
    TextEncoder, TextDecoder, URL, Request, Response, crypto: crypto.webcrypto, console,
  }, { timeout: 1000 });
  assert.equal(typeof handler, 'function');
  async function ack(status) {
    const request = new Request('https://local.test/', {
      method: 'POST', headers: { 'x-delikreol-worker-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'ack', id: 'notice-1', status }),
    });
    const response = await handler(request);
    return { status: response.status, body: await response.json() };
  }
  return { records, updates, ack };
}

for (const [slug, channel] of [['vendor-push-gateway','webpush'],['whatsapp-webhook','whatsapp']]) {
  describe(slug + ' delivery acknowledgement', () => {
    it('marks order notified only on confirmed send, without double counting retries', async () => {
      const ctx = await harness(slug, channel);
      assert.equal(ctx.records.order.partner_notified_at, null);
      const sent = await ctx.ack('sent');
      assert.equal(sent.status, 200);
      assert.equal(sent.body.ok, true);
      assert.equal(ctx.records.notification.status, 'sent');
      assert.ok(ctx.records.notification.sent_at);
      assert.equal(ctx.records.order.partner_notified_at, ctx.records.notification.sent_at);
      assert.equal(ctx.records.notification.attempts, 1);
      const repeat = await ctx.ack('sent');
      assert.equal(repeat.body.existing, true);
      assert.equal(ctx.records.notification.attempts, 1);
    });
    it('does not mark order notified for a failed send or incorrect channel', async () => {
      const ctx = await harness(slug, channel);
      const failed = await ctx.ack('failed');
      assert.equal(failed.status, 200);
      assert.equal(ctx.records.order.partner_notified_at, null);
      ctx.records.notification.channel = 'other';
      const wrong = await ctx.ack('sent');
      assert.equal(wrong.status, 404);
      assert.equal(ctx.records.order.partner_notified_at, null);
    });
    it('repairs a sent notification whose order update was interrupted', async () => {
      const ctx = await harness(slug, channel);
      ctx.records.notification.status = 'sent';
      ctx.records.notification.sent_at = '2026-12-09T12:00:00.000Z';
      const repaired = await ctx.ack('sent');
      assert.equal(repaired.status, 200);
      assert.equal(ctx.records.order.partner_notified_at, ctx.records.notification.sent_at);
      assert.equal(ctx.records.notification.attempts, 0);
    });
  });
}
