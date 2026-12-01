import { ReceiptDocumentTemplate } from './receiptDocumentTemplate.js';

function formatPesos(amount) {
  const grouped = String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `$ ${grouped} COP`;
}

function formatBogotaDate(isoInstant) {
  const date = new Date(isoInstant);
  if (Number.isNaN(date.getTime())) {
    return String(isoInstant);
  }
  const formatter = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${formatter.format(date)} COT`;
}

export class PaymentReceiptTemplate extends ReceiptDocumentTemplate {
  buildHeader(receipt) {
    return [
      'TECHO - Comprobante de pago',
      `Número de recibo: ${receipt.receiptNumber}`,
    ];
  }

  buildBody(receipt) {
    return [
      `Identificador de recibo: ${receipt.receiptId}`,
      `Identificador de pago: ${receipt.paymentId}`,
      `Cuenta de cobro: ${receipt.invoiceId}`,
      `Inquilino: ${receipt.tenantUserId}`,
      `Periodo: ${receipt.period}`,
      `Valor pagado: ${formatPesos(receipt.amount)}`,
      `Fecha de pago: ${formatBogotaDate(receipt.paidAt)}`,
    ];
  }

  buildFooter(receipt) {
    return [
      'Conserva este comprobante como respaldo de tu pago.',
      ...super.buildFooter(receipt),
    ];
  }
}
