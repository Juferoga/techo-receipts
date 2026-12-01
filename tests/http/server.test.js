import assert from 'node:assert/strict';
import test from 'node:test';
import { createHttpServer } from '../../src/http/server.js';
import { createLogger } from '../../src/observability/logger.js';
import { createMetrics } from '../../src/observability/metrics.js';

async function withServer({ registry, logger }, run) {
  const server = createHttpServer({ registry, logger });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /health y GET /metrics responden 200 sin escribir logs de petición', async () => {
  const logs = [];
  const { registry } = createMetrics();
  await withServer({ registry, logger: createLogger((line) => logs.push(JSON.parse(line))) }, async (baseUrl) => {
    const health = await fetch(`${baseUrl}/health`, {
      headers: { 'X-Request-Id': 'req-health-1' },
    });
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-request-id'), 'req-health-1');
    assert.deepEqual(await health.json(), { status: 'UP' });

    const metrics = await fetch(`${baseUrl}/metrics`);
    assert.equal(metrics.status, 200);
    assert.match(await metrics.text(), /techo_receipts_processed_total/);
  });

  assert.equal(logs.length, 0);
});

test('Rutas desconocidas e incluso /error responden 404 problem+json y registran una línea JSON', async () => {
  const logs = [];
  const { registry } = createMetrics();
  await withServer({ registry, logger: createLogger((line) => logs.push(JSON.parse(line))) }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/error`);
    assert.equal(response.status, 404);
    assert.match(response.headers.get('content-type'), /application\/problem\+json/);
    const body = await response.json();
    assert.equal(body.type, 'about:blank');
    assert.equal(body.status, 404);
    assert.equal(body.code, 'NOT_FOUND');
    assert.equal(body.instance, '/error');
    assert.deepEqual(body.errors, []);
    assert.equal(body.requestId, response.headers.get('x-request-id'));
  });

  assert.equal(logs.length, 1);
  assert.equal(logs[0].method, 'GET');
  assert.equal(logs[0].route, 'unmatched');
  assert.equal(logs[0].status, 404);
  assert.equal(typeof logs[0].durationMs, 'number');
});

test('Fallo interno en /metrics responde 500 problem+json', async () => {
  const logs = [];
  const brokenRegistry = {
    contentType: 'text/plain',
    async metrics() {
      throw new Error('fallo simulado');
    },
  };
  await withServer({ registry: brokenRegistry, logger: createLogger((line) => logs.push(JSON.parse(line))) }, async (baseUrl) => {
    const response = await fetch(`${baseUrl}/metrics`);
    assert.equal(response.status, 500);
    assert.match(response.headers.get('content-type'), /application\/problem\+json/);
    const body = await response.json();
    assert.equal(body.code, 'INTERNAL_ERROR');
    assert.equal(body.status, 500);
  });
  assert.ok(logs.some((entry) => entry.level === 'ERROR'));
});
