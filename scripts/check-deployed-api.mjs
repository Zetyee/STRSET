import assert from 'node:assert/strict';
import { test } from 'node:test';

function parseOrigin(value) {
  try {
    const url = new URL(value);
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (
      (url.protocol === 'https:' || (url.protocol === 'http:' && local)) &&
      !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash
    ) return url.origin;
  } catch {
    return null;
  }
  return null;
}

const origin = parseOrigin(process.argv[2]);
if (!origin) {
  console.error('Usage: node scripts/check-deployed-api.mjs <HTTPS origin or local HTTP origin>');
  process.exit(2);
}

async function request(path, options = {}) {
  const headers = new Headers({ Accept: options.accept ?? 'application/json' });
  if (options.body) {
    headers.set('Content-Type', 'application/json');
    headers.set('Origin', origin);
  }
  return fetch(new URL(path, origin), {
    method: options.method ?? 'GET',
    headers,
    body: options.body && JSON.stringify(options.body),
    redirect: 'manual',
    signal: AbortSignal.timeout(10_000),
  });
}

function checkUncached(response) {
  const directives = (response.headers.get('cache-control') ?? '').split(',');
  const cdnStatus = response.headers.get('cf-cache-status') ?? '';
  const age = response.headers.get('age');
  assert.ok(directives.some(directive => directive.trim().toLowerCase() === 'no-store'), 'Expected Cache-Control: no-store');
  assert.doesNotMatch(cdnStatus, /^(hit|stale|updating|revalidated)$/i, 'Response was served from Cloudflare cache');
  assert.ok(age === null || age === '0', 'Response reported a nonzero Age');
}

function checkError(data) {
  assert.ok(typeof data?.error === 'string' && data.error.length > 0, 'Expected a JSON error message');
}

const contracts = [
  {
    method: 'GET',
    path: '/api/server-time?contract-check=1',
    status: 200,
    count: 2,
    verify(data) {
      assert.ok(Number.isSafeInteger(data?.serverNowMs) && data.serverNowMs > 0, 'Expected a server timestamp');
      assert.equal(Date.parse(data.serverNowIso), data.serverNowMs, 'Expected matching numeric and ISO timestamps');
    },
  },
  { method: 'GET', path: '/api/__startsehat_contract_missing__', status: 404, verify: checkError },
  {
    method: 'POST',
    path: '/api/nutrition/identify-food',
    body: { query: '', language: 'id' },
    status: 400,
    verify: checkError,
  },
  {
    method: 'POST',
    path: '/api/nutrition/analyze-photo',
    body: { mimeType: 'image/jpeg', language: 'id' },
    status: 400,
    verify(data) {
      checkError(data);
      assert.equal(data.code, 'EMPTY_IMAGE');
    },
  },
];

for (const contract of contracts) {
  test(`${contract.method} ${contract.path}`, async suite => {
    for (let attempt = 1; attempt <= (contract.count ?? 1); attempt += 1) {
      const response = await request(contract.path, contract);
      await suite.test(`response ${attempt}: status and JSON`, async () => {
        const contentType = response.headers.get('content-type') ?? '';
        assert.equal(response.status, contract.status, `Expected ${contract.status}; received ${response.status} (${contentType})`);
        assert.match(contentType, /^application\/json(?:\s*;|$)/i);
        contract.verify(await response.json());
      });
      await suite.test(`response ${attempt}: no caching`, () => checkUncached(response));
      if (response.body && !response.bodyUsed) await response.body.cancel();
    }
  });
}

test('GET /dashboard remains an HTML SPA route', async () => {
  const response = await request('/dashboard', { accept: 'text/html' });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type') ?? '', /^text\/html(?:\s*;|$)/i);
  assert.match(await response.text(), /\bid=["']root["']/i, 'Expected the SPA root');
});
