import assert from 'node:assert/strict';
import test from 'node:test';
import { PaymentReceiptTemplate } from '../../src/pdf/paymentReceiptTemplate.js';
import { ReceiptDocumentTemplate } from '../../src/pdf/receiptDocumentTemplate.js';

const sampleReceipt = {
  receiptId: '11111111-1111-4111-8111-111111111111',
  receiptNumber: 'REC-2026-0001',
  paymentId: '22222222-2222-4222-8222-222222222222',
  invoiceId: '33333333-3333-4333-8333-333333333333',
  tenantUserId: 'camilo.ruiz',
  period: '2026-12',
  amount: 1450000,
  paidAt: '2026-12-01T15:30:00Z',
  objectKey: 'receipts/22222222-2222-4222-8222-222222222222.pdf',
};

test('PaymentReceiptTemplate genera un PDF 1.4 válido con detalles y aviso académico', () => {
  const template = new PaymentReceiptTemplate();
  const pdf = template.render(sampleReceipt);

  assert.ok(Buffer.isBuffer(pdf));
  const content = pdf.toString('latin1');
  assert.ok(content.startsWith('%PDF-1.4\n'));
  assert.ok(content.includes('xref\n0 6\n'));
  assert.ok(content.includes('trailer\n<< /Size 6 /Root 1 0 R >>'));
  assert.ok(content.trimEnd().endsWith('%%EOF'));
  assert.ok(content.includes('TECHO - Comprobante de pago'));
  assert.ok(content.includes('REC-2026-0001'));
  assert.ok(content.includes('$ 1.450.000 COP'));
  assert.ok(content.includes('2026-12-01 10:30 COT'));
  assert.ok(content.includes('Universidad Distrital.'));
});

test('ReceiptDocumentTemplate escapa caracteres especiales y exige subclases', () => {
  const base = new ReceiptDocumentTemplate();
  assert.throws(() => base.render(null), /datos del recibo/);
  assert.throws(() => base.render({ ...sampleReceipt, receiptNumber: '' }), /número de recibo/);
  assert.throws(() => base.render({ ...sampleReceipt, paymentId: '' }), /identificador de pago/);
  assert.throws(() => base.render({ ...sampleReceipt, amount: -10 }), /entero positivo/);
  assert.throws(() => base.render(sampleReceipt), /buildHeader/);
  assert.throws(() => base.buildBody(sampleReceipt), /buildBody/);

  const template = new PaymentReceiptTemplate();
  const pdf = template.render({
    ...sampleReceipt,
    receiptNumber: 'REC-(1)\\A\t',
    paidAt: 'fecha-no-iso',
  });
  const content = pdf.toString('latin1');
  assert.ok(content.includes('REC-\\(1\\)\\\\A ' ));
  assert.ok(content.includes('fecha-no-iso'));
});
