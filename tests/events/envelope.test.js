import assert from 'node:assert/strict';
import test from 'node:test';
import {
  InvalidEventError,
  buildEventEnvelope,
  parseReceiptRequested,
} from '../../src/events/envelope.js';

const validEnvelope = {
  eventId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  eventType: 'receipt.requested',
  version: 1,
  occurredAt: '2026-12-01T15:30:00Z',
  requestId: 'req-001',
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
};

test('parseReceiptRequested acepta un sobre válido', () => {
  const parsed = parseReceiptRequested(JSON.stringify(validEnvelope));
  assert.equal(parsed.eventId, validEnvelope.eventId);
  assert.equal(parsed.eventType, 'receipt.requested');
  assert.equal(parsed.requestId, 'req-001');
  assert.equal(parsed.data.receiptNumber, 'REC-2026-0001');
});

test('parseReceiptRequested rechaza sobres inválidos', () => {
  assert.throws(() => parseReceiptRequested(null), InvalidEventError);
  assert.throws(() => parseReceiptRequested('{no-json'), InvalidEventError);
  assert.throws(() => parseReceiptRequested(JSON.stringify([])), InvalidEventError);
  assert.throws(
    () => parseReceiptRequested(JSON.stringify({ ...validEnvelope, eventId: 'bad' })),
    InvalidEventError,
  );
  assert.throws(
    () => parseReceiptRequested(JSON.stringify({ ...validEnvelope, eventType: 'payment.registered' })),
    InvalidEventError,
  );
  assert.throws(
    () => parseReceiptRequested(JSON.stringify({ ...validEnvelope, version: 2 })),
    InvalidEventError,
  );
  assert.throws(
    () => parseReceiptRequested(JSON.stringify({
      ...validEnvelope,
      data: { ...validEnvelope.data, objectKey: '../escape.pdf' },
    })),
    InvalidEventError,
  );
});

test('buildEventEnvelope construye el sobre estándar de receipts', () => {
  const envelope = buildEventEnvelope({
    eventType: 'receipt.generated',
    requestId: 'req-001',
    traceparent: validEnvelope.traceparent,
    data: {
      receiptId: validEnvelope.data.receiptId,
      paymentId: validEnvelope.data.paymentId,
      objectKey: validEnvelope.data.objectKey,
    },
  });
  assert.equal(envelope.eventType, 'receipt.generated');
  assert.equal(envelope.version, 1);
  assert.equal(envelope.source, 'receipts');
  assert.equal(envelope.requestId, 'req-001');
  assert.match(envelope.eventId, /^[0-9a-f-]{36}$/);
  assert.match(envelope.occurredAt, /^\d{4}-\d{2}-\d{2}T/);
});
