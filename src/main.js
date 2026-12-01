import { SQSClient } from '@aws-sdk/client-sqs';
import { loadConfig } from './config.js';
import { createSqsConsumer } from './events/consumer.js';
import { createAwsClientOptions, createEventPublisher } from './events/publisher.js';
import { createHandler } from './handler.js';
import { createHttpServer } from './http/server.js';
import { createLogger } from './observability/logger.js';
import { createMetrics } from './observability/metrics.js';
import { PaymentReceiptTemplate } from './pdf/paymentReceiptTemplate.js';
import { createS3ReceiptStorage } from './storage/s3ReceiptStorage.js';

export function createApplication({
  config = loadConfig(),
  logger = createLogger(),
  metrics = createMetrics(),
  template = new PaymentReceiptTemplate(),
  storage = createS3ReceiptStorage(config),
  publisher = createEventPublisher(config),
  sqsClient,
} = {}) {
  const receiptHandler = createHandler({
    template,
    storage,
    publisher,
    logger,
    metrics,
  });

  const server = createHttpServer({
    registry: metrics.registry,
    logger,
  });

  let consumer = null;
  if (config.queueReceiptRequestsUrl) {
    const client = sqsClient ?? new SQSClient(createAwsClientOptions({
      awsRegion: config.awsRegion,
      awsAccessKeyId: config.awsAccessKeyId,
      awsSecretAccessKey: config.awsSecretAccessKey,
      endpoint: config.sqsEndpoint,
    }));
    consumer = createSqsConsumer({
      sqsClient: client,
      queueUrl: config.queueReceiptRequestsUrl,
      handler: receiptHandler,
      logger,
    });
  }

  return {
    config,
    server,
    consumer,
    handler: receiptHandler,
    async start() {
      await new Promise((resolve) => {
        server.listen(config.port, '0.0.0.0', resolve);
      });
      logger.info('Servidor local iniciado', {
        port: config.port,
        consumerEnabled: Boolean(consumer),
      });
      if (consumer) {
        consumer.start();
      }
    },
    async stop() {
      if (consumer) {
        await consumer.stop();
      }
      await new Promise((resolve) => {
        server.close(resolve);
      });
    },
  };
}

const isEntrypoint = process.argv[1] && import.meta.url === `file://${process.argv[1]}`;

if (isEntrypoint) {
  const app = createApplication();
  app.start().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exit(1);
  });

  const shutdown = () => {
    app.stop().finally(() => process.exit(0));
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
