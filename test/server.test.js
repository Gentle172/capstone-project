import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { createApp } from '../src/http/app.js';
import { createRouter } from '../src/http/router.js';
import { TRANSITIONS, canTransition, assertTransition } from '../src/domain/bookingStateMachine.js';

let server;
let port;

before(async () => {
  server = createApp();
  await new Promise((done) => server.listen(0, done));
  port = server.address().port;
});
after(() => server.close());

// node:http sends the path exactly as written; fetch would tidy ".." away.
function raw(path, { method = 'GET', body } = {}) {
  return new Promise((done, fail) => {
    const req = request({ port, path, method }, (res) => {
      let text = '';
      res.on('data', (chunk) => (text += chunk));
      res.on('end', () => done({ status: res.statusCode, text }));
    });
    req.on('error', fail);
    req.end(body);
  });
}

test('every listed booking move is allowed and every other one is refused', () => {
  const allowed = new Set([
    'pending>paid', 'pending>cancelled', 'paid>checked_in', 'paid>refunded', 'paid>cancelled',
  ]);
  const states = Object.keys(TRANSITIONS);
  for (const from of states) {
    for (const to of states) {
      assert.equal(canTransition(from, to), allowed.has(`${from}>${to}`), `${from}>${to}`);
    }
  }
  assert.throws(() => assertTransition('cancelled', 'paid'), { code: 'INVALID_TRANSITION' });
  assert.throws(() => assertTransition('toString', 'paid'), { code: 'INVALID_TRANSITION' });
});

test('the router matches method and path and reads params', () => {
  const router = createRouter();
  router.add('GET', '/api/events/:id', () => {});
  assert.deepEqual(router.match('GET', '/api/events/42').params, { id: '42' });
  assert.equal(router.match('POST', '/api/events/42'), null);
  assert.equal(router.match('GET', '/api/events/'), null);
});

test('/health answers over real HTTP', async () => {
  const res = await raw('/health');
  assert.equal(res.status, 200);
  assert.deepEqual(JSON.parse(res.text), { status: 'ok' });
});

test('unknown API paths give a JSON 404 in the shared error shape', async () => {
  const res = await raw('/api/nothing');
  assert.equal(res.status, 404);
  assert.equal(JSON.parse(res.text).error.code, 'NOT_FOUND');
});

test('static requests cannot escape the public folder', async () => {
  for (const path of ['/../package.json', '/..%2fpackage.json', '/%2e%2e/package.json', '/%zz']) {
    const res = await raw(path);
    assert.equal(res.status, 404, path);
    assert.ok(!res.text.includes('ticketing-capstone'), path);
  }
});
