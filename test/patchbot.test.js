import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../index.js';

describe('PatchBot Worker Tests', () => {
  it('serves /health with 200 OK and valid schema', async () => {
    const res = await worker.fetch(new Request('http://localhost/health'));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.version, '1.1.0');
    assert.equal(data.service, 'patchbot');
  });

  it('serves /.well-known/x402 discovery manifest', async () => {
    const res = await worker.fetch(new Request('http://localhost/.well-known/x402'));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.x402Version, 2);
    assert.equal(data.routes[0].path, '/api/batch-verify');
    assert.equal(data.routes[0].priceUsd, 0.005);
  });

  it('audits clean patch successfully', async () => {
    const res = await worker.fetch(new Request('http://localhost/api/verify-patch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: 'test-repo',
        diff: '--- a/file.js\n+++ b/file.js\n@@ -1 +1 @@\n-const x = 1;\n+const x = 2;'
      })
    }));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.passed, true);
    assert.equal(data.issues_count, 0);
  });

  it('detects eval and secrets in malicious patch', async () => {
    const res = await worker.fetch(new Request('http://localhost/api/verify-patch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: 'test-repo',
        diff: '+++ b/bad.js\n+const token = "mock_secret_key_1234567890";\n+eval("payload");'
      })
    }));
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.ok, true);
    assert.equal(data.passed, false);
    assert.equal(data.issues.length, 2);
  });

  it('returns 402 on unpaid batch verify', async () => {
    const res = await worker.fetch(new Request('http://localhost/api/batch-verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patches: [{ diff: 'test' }] })
    }));
    assert.equal(res.status, 402);
    assert.ok(res.headers.get('PAYMENT-REQUIRED'));
  });
});
