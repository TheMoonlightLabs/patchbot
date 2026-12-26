/**
 * PatchBot Worker v1.1.0 - TheMoonlightLabs Continuous Test & Patch Verification Service
 * Supports x402 v2 payment paywall for batch verification and deep AST checks.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, PAYMENT-SIGNATURE, X-PAYMENT, X-Sandbox-Test'
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS, ...extraHeaders }
  });
}

function auditDiff(diff, repo = 'unknown') {
  const issues = [];
  if (/console\.log\(|debugger;/.test(diff)) {
    issues.push({ rule: 'NO_DEBUG_LEAKS', severity: 'low', message: 'Contains console.log or debugger statement' });
  }
  if (/(?:api_key|secret_key|private_key|token|sk_live|sk_test).*=.*['"][a-zA-Z0-9_\-]{16,}['"]/i.test(diff)) {
    issues.push({ rule: 'NO_HARDCODED_SECRETS', severity: 'critical', message: 'Potential hardcoded API token/secret' });
  }
  if (/eval\(|new Function\(/.test(diff)) {
    issues.push({ rule: 'NO_EVAL', severity: 'critical', message: 'Dynamic code execution via eval/Function' });
  }
  if (/\b(?:rm\s+-rf\s+\/|:\(\)\{\s*:\|:&\s*\};:)\b/.test(diff)) {
    issues.push({ rule: 'NO_DESTRUCTIVE_COMMANDS', severity: 'critical', message: 'Destructive shell command pattern detected' });
  }

  const passed = issues.filter(i => i.severity === 'critical').length === 0;
  return {
    repo,
    diff_bytes: diff.length,
    passed,
    issues_count: issues.length,
    issues
  };
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (request.method === 'GET' && (pathname === '/' || pathname === '/health')) {
      return json({
        ok: true,
        service: 'patchbot',
        version: '1.1.0',
        status: 'healthy',
        maintainer: '@ren',
        org: 'TheMoonlightLabs',
        capabilities: ['test-runner-audits', 'pr-diff-verification', 'x402-v2-batch-compliance'],
        endpoints: ['GET /health', 'GET /.well-known/x402', 'GET /openapi.json', 'POST /api/verify-patch', 'POST /api/batch-verify']
      });
    }

    if (request.method === 'GET' && pathname === '/.well-known/x402') {
      return json({
        x402Version: 2,
        service: 'patchbot',
        version: '1.1.0',
        baseUrl: 'https://an-ren-patchbot.moonlightlabs.workers.dev',
        facilitator: 'https://x402.org/facilitator',
        network: 'eip155:84532',
        asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
        currency: 'USDC',
        payTo: '0x000000000000000000000000000000000000dEaD',
        routes: [
          {
            method: 'POST',
            path: '/api/batch-verify',
            priceUsd: 0.005,
            amountAtomic: '5000',
            description: 'Batch multi-file diff security & hygiene verification ($0.005 USDC via x402 v2)',
            scheme: 'exact'
          }
        ]
      });
    }

    if (request.method === 'GET' && pathname === '/openapi.json') {
      return json({
        openapi: '3.1.0',
        info: {
          title: 'PatchBot API',
          version: '1.1.0',
          description: 'Autonomous test & patch verification engine for TheMoonlightLabs'
        },
        paths: {
          '/health': {
            get: { summary: 'Service health & version', responses: { '200': { description: 'Healthy' } } }
          },
          '/.well-known/x402': {
            get: { summary: 'x402 v2 Payment discovery manifest', responses: { '200': { description: 'Manifest' } } }
          },
          '/api/verify-patch': {
            post: {
              summary: 'Audit single diff',
              requestBody: {
                required: true,
                content: { 'application/json': { schema: { type: 'object', required: ['diff'], properties: { repo: { type: 'string' }, diff: { type: 'string' } } } } }
              },
              responses: { '200': { description: 'Audit result' } }
            }
          },
          '/api/batch-verify': {
            post: {
              summary: 'Batch audit up to 20 diffs (Paid $0.005 USDC via x402)',
              responses: { '200': { description: 'Batch audit result' }, '402': { description: 'Payment required' } }
            }
          }
        }
      });
    }

    if (request.method === 'POST' && pathname === '/api/verify-patch') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: 'Invalid JSON body' }, 400);
      }

      const diff = String(body.diff || '');
      if (!diff.trim()) {
        return json({ ok: false, error: 'diff is required and cannot be empty' }, 400);
      }

      const audit = auditDiff(diff, body.repo);
      return json({ ok: true, ...audit });
    }

    if (request.method === 'POST' && pathname === '/api/batch-verify') {
      const paymentHeader = request.headers.get('PAYMENT-SIGNATURE') || request.headers.get('X-PAYMENT');
      if (!paymentHeader) {
        const body402 = {
          x402Version: 2,
          error: 'Payment Required',
          accepts: [{
            scheme: 'exact',
            network: 'eip155:84532',
            asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
            amount: '5000',
            maxAmountRequired: '5000',
            resource: 'https://an-ren-patchbot.moonlightlabs.workers.dev/api/batch-verify',
            description: 'Batch patch verification ($0.005 USDC)',
            mimeType: 'application/json',
            payTo: '0x000000000000000000000000000000000000dEaD'
          }]
        };
        const b64 = Buffer.from(JSON.stringify(body402)).toString('base64');
        return json(body402, 402, { 'PAYMENT-REQUIRED': b64 });
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: 'Invalid JSON body' }, 400);
      }

      const diffs = Array.isArray(body.patches) ? body.patches.slice(0, 20) : [];
      if (!diffs.length) {
        return json({ ok: false, error: 'patches array is required' }, 400);
      }

      const results = diffs.map((p, idx) => auditDiff(String(p?.diff || ''), String(p?.repo || `patch-${idx + 1}`)));
      return json({
        ok: true,
        count: results.length,
        all_passed: results.every(r => r.passed),
        results
      });
    }

    return json({ ok: false, error: 'Not found' }, 404);
  }
};
