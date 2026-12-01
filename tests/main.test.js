import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config.js';
import { createApplication } from '../src/main.js';
import { createLogger } from '../src/observability/logger.js';

test('createApplication inicia y detiene el servidor local con y sin consumidor SQS', async () => {
  const baseConfig = loadConfig({ PORT: '8402' });
  const appWithoutConsumer = createApplication({
    config: { ...baseConfig, port: 0 },
    logger: createLogger(() => {}),
    storage: { async uploadPdf() {} },
    publisher: { async publish() {} },
  });
  assert.equal(appWithoutConsumer.consumer, null);
  await appWithoutConsumer.start();
  await appWithoutConsumer.stop();

  const appWithConsumer = createApplication({
    config: {
      ...baseConfig,
      port: 0,
      queueReceiptRequestsUrl: 'http://queue:9324/000000000000/techo-receipt-requests',
    },
    logger: createLogger(() => {}),
    storage: { async uploadPdf() {} },
    publisher: { async publish() {} },
    sqsClient: {
      async send() {
        return { Messages: [] };
      },
    },
  });
  assert.ok(appWithConsumer.consumer !== null);
  await appWithConsumer.start();
  await appWithConsumer.stop();
});
