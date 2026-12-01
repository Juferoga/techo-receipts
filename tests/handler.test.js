import assert from 'node:assert/strict';
import test from 'node:test';
import { createHandler } from '../src/handler.js';
import { createLogger } from '../src/observability/logger.js';
import { createMetrics } from '../src/observability/metrics.js';
import { PaymentReceiptTemplate } from '../src/pdf/paymentReceiptTemplate.js';

function makeRecord(overrides = {}) {
  const envelope = {
    eventId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    eventType: 'receipt.requested',
    version: 1,
    occurredAt: '2026-12-01T15:30:00Z',
    requestId: 'req-100',
    traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
    source: 'payments',
    data: {
      receiptId: '11111111-1111-4111-8111-111111111111',
      receiptNumber: 'REC-2026-0001',
      paymentId: '22222222-2222-4222-8222-222222222222',
      invoiceId: '33333333-3333-4333-8333-333333333333',
      tenantUserId: 'camilo.ruiz',
      period: '2026-12',
      amount: 1450000,
      paidAt: '2026-12-01T15:30:00Z',
      objectKey: 'receipts/22222222-2222-4222-8222-222222222222.pdf',
    },
    ...overrides,
  };
  return {
    messageId: 'msg-1',
    body: JSON.stringify(envelope),
  };
}

test('handler genera el PDF, lo sube a S3 de forma idempotente y publica receipt.generated', async () => {
  const uploaded = [];
  const published = [];
  const metrics = createMetrics();
  const handle = createHandler({
    template: new PaymentReceiptTemplate(),
    storage: {
      async uploadPdf(input) {
        uploaded.push(input);
      },
    },
    publisher: {
      async publish(envelope) {
        published.push(envelope);
      },
    },
    logger: createLogger(() => {}),
    metrics,
  });

  const record = makeRecord();
  const firstResult = await handle({ Records: [record] }, {});
  const secondResult = await handle({ Records: [record] }, {});

  assert.deepEqual(firstResult, { batchItemFailures: [] });
  assert.deepEqual(secondResult, { batchItemFailures: [] });
  assert.equal(uploaded.length, 2);
  assert.equal(uploaded[0].objectKey, 'receipts/22222222-2222-4222-8222-222222222222.pdf');
  assert.deepEqual(uploaded[0].pdfBuffer, uploaded[1].pdfBuffer);
  assert.ok(uploaded[0].pdfBuffer.toString('latin1').startsWith('%PDF-1.4\n'));

  assert.equal(published.length, 2);
  assert.equal(published[0].eventType, 'receipt.generated');
  assert.equal(published[0].source, 'receipts');
  assert.deepEqual(published[0].data, {
    receiptId: '11111111-1111-4111-8111-111111111111',
    paymentId: '22222222-2222-4222-8222-222222222222',
    objectKey: 'receipts/22222222-2222-4222-8222-222222222222.pdf',
  });
});

test('handler publica receipt.failed cuando falla la carga en S3', async () => {
  const published = [];
  const handle = createHandler({
    template: new PaymentReceiptTemplate(),
    storage: {
      async uploadPdf() {
        throw new Error('S3 sin respuesta');
      },
    },
    publisher: {
      async publish(envelope) {
        published.push(envelope);
      },
    },
    logger: createLogger(() => {}),
    metrics: createMetrics(),
  });

  const result = await handle({ Records: [makeRecord()] }, {});
  assert.deepEqual(result, { batchItemFailures: [] });
  assert.equal(published.length, 1);
  assert.equal(published[0].eventType, 'receipt.failed');
  assert.deepEqual(published[0].data, {
    receiptId: '11111111-1111-4111-8111-111111111111',
    paymentId: '22222222-2222-4222-8222-222222222222',
    reason: 'S3 sin respuesta',
  });
});

test('handler reporta batchItemFailures en mensajes inválidos o fallos de publicación', async () => {
  const handle = createHandler({
    template: new PaymentReceiptTemplate(),
    storage: {
      async uploadPdf() {},
    },
    publisher: {
      async publish() {
        throw new Error('cola inaccesible');
      },
    },
    logger: createLogger(() => {}),
    metrics: createMetrics(),
  });

  const result = await handle({
    Records: [
      { messageId: 'msg-invalid', body: 'no-json' },
      { ...makeRecord(), messageId: 'msg-pub-fail' },
    ],
  }, {});

  assert.deepEqual(result, {
    batchItemFailures: [
      { itemIdentifier: 'msg-invalid' },
      { itemIdentifier: 'msg-pub-fail' },
    ],
  });
});

test('handler reporta batchItemFailures cuando fallan S3 y la publicación de receipt.failed', async () => {
  const handle = createHandler({
    template: new PaymentReceiptTemplate(),
    storage: {
      async uploadPdf() {
        throw new Error('');
      },
    },
    publisher: {
      async publish() {
        throw new Error('broker caído');
      },
    },
    logger: createLogger(() => {}),
    metrics: createMetrics(),
  });

  const result = await handle({ Records: [makeRecord()] }, {});
  assert.deepEqual(result, {
    batchItemFailures: [{ itemIdentifier: 'msg-1' }],
  });
});
