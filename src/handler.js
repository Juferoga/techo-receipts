import { loadConfig } from './config.js';
import { buildEventEnvelope, parseReceiptRequested } from './events/envelope.js';
import { createEventPublisher } from './events/publisher.js';
import { traceIdOf } from './observability/correlation.js';
import { createLogger } from './observability/logger.js';
import { createMetrics } from './observability/metrics.js';
import { PaymentReceiptTemplate } from './pdf/paymentReceiptTemplate.js';
import { createS3ReceiptStorage } from './storage/s3ReceiptStorage.js';

function sanitizeReason(error) {
  const message = typeof error?.message === 'string' ? error.message.trim() : '';
  if (message === '') {
    return 'No fue posible generar el recibo';
  }
  return message.slice(0, 250);
}

export function createHandler({ template, storage, publisher, logger, metrics }) {
  return async function handleSqsEvent(event, _context) {
    const records = Array.isArray(event?.Records) ? event.Records : [];
    const batchItemFailures = [];

    for (const record of records) {
      let parsed;
      try {
        parsed = parseReceiptRequested(record?.body);
      } catch (error) {
        metrics?.receiptsProcessed.inc({ result: 'invalid' });
        logger.warn('Mensaje de recibo inválido', {
          messageId: record?.messageId,
          reason: error.message,
        });
        if (record?.messageId) {
          batchItemFailures.push({ itemIdentifier: record.messageId });
        }
        continue;
      }

      const { eventId, data, requestId, traceparent } = parsed;
      const traceId = traceIdOf(traceparent);

      try {
        const pdfBuffer = template.render(data);
        await storage.uploadPdf({
          objectKey: data.objectKey,
          pdfBuffer,
        });
      } catch (error) {
        const reason = sanitizeReason(error);
        metrics?.receiptsProcessed.inc({ result: 'failed' });
        logger.error('Falló la generación o carga del recibo', {
          eventId,
          requestId,
          traceId,
          receiptId: data.receiptId,
          paymentId: data.paymentId,
          reason,
        });

        try {
          const failedEnvelope = buildEventEnvelope({
            eventType: 'receipt.failed',
            requestId,
            traceparent,
            data: {
              receiptId: data.receiptId,
              paymentId: data.paymentId,
              reason,
            },
          });
          await publisher.publish(failedEnvelope);
        } catch (publishError) {
          logger.error('Falló la publicación de receipt.failed', {
            eventId,
            requestId,
            traceId,
            receiptId: data.receiptId,
            paymentId: data.paymentId,
            reason: publishError.message,
          });
          if (record?.messageId) {
            batchItemFailures.push({ itemIdentifier: record.messageId });
          }
        }
        continue;
      }

      try {
        const generatedEnvelope = buildEventEnvelope({
          eventType: 'receipt.generated',
          requestId,
          traceparent,
          data: {
            receiptId: data.receiptId,
            paymentId: data.paymentId,
            objectKey: data.objectKey,
          },
        });
        await publisher.publish(generatedEnvelope);
        metrics?.receiptsProcessed.inc({ result: 'generated' });
        logger.info('Recibo generado y publicado', {
          eventId,
          requestId,
          traceId,
          receiptId: data.receiptId,
          paymentId: data.paymentId,
          objectKey: data.objectKey,
        });
      } catch (publishError) {
        metrics?.receiptsProcessed.inc({ result: 'failed' });
        logger.error('Falló la publicación de receipt.generated', {
          eventId,
          requestId,
          traceId,
          receiptId: data.receiptId,
          paymentId: data.paymentId,
          reason: publishError.message,
        });
        if (record?.messageId) {
          batchItemFailures.push({ itemIdentifier: record.messageId });
        }
      }
    }

    return { batchItemFailures };
  };
}

let defaultHandler;

export async function handler(event, context) {
  if (!defaultHandler) {
    const config = loadConfig();
    const logger = createLogger();
    const metrics = createMetrics();
    const template = new PaymentReceiptTemplate();
    const storage = createS3ReceiptStorage(config);
    const publisher = createEventPublisher(config);
    defaultHandler = createHandler({
      template,
      storage,
      publisher,
      logger,
      metrics,
    });
  }
  return defaultHandler(event, context);
}
