import assert from 'node:assert/strict';
import test from 'node:test';
import { createMetrics } from '../../src/observability/metrics.js';

test('createMetrics registra el contador de recibos procesados', async () => {
  const { registry, receiptsProcessed } = createMetrics();
  receiptsProcessed.inc({ result: 'generated' });
  const text = await registry.metrics();
  assert.match(text, /techo_receipts_processed_total\{result="generated"\} 1/);
});
