import assert from 'node:assert/strict';
import test from 'node:test';
import { createSqsConsumer } from '../../src/events/consumer.js';
import { createLogger } from '../../src/observability/logger.js';

test('createSqsConsumer borra los mensajes exitosos y conserva los fallidos', async () => {
  const deleted = [];
  const sqsClient = {
    async send(command) {
      if (command.constructor.name === 'ReceiveMessageCommand') {
        return {
          Messages: [
            { MessageId: 'm-1', ReceiptHandle: 'rh-1', Body: '{}' },
            { MessageId: 'm-2', ReceiptHandle: 'rh-2', Body: '{}' },
          ],
        };
      }
      deleted.push(command.input.ReceiptHandle);
      return {};
    },
  };

  const consumer = createSqsConsumer({
    sqsClient,
    queueUrl: 'http://queue:9324/000000000000/techo-receipt-requests',
    handler: async () => ({ batchItemFailures: [{ itemIdentifier: 'm-2' }] }),
    logger: createLogger(() => {}),
  });

  const count = await consumer.pollOnce();
  assert.equal(count, 2);
  assert.deepEqual(deleted, ['rh-1']);
});

test('createSqsConsumer maneja colas vacías y errores de sondeo en start/stop', async () => {
  let calls = 0;
  const logs = [];
  const sqsClient = {
    async send() {
      calls += 1;
      if (calls === 1) {
        throw new Error('cola no disponible');
      }
      return { Messages: [] };
    },
  };

  const consumer = createSqsConsumer({
    sqsClient,
    queueUrl: 'http://queue:9324/000000000000/techo-receipt-requests',
    handler: async () => ({ batchItemFailures: [] }),
    logger: createLogger((line) => logs.push(JSON.parse(line))),
    pollErrorDelayMs: 5,
  });

  consumer.start();
  consumer.start();
  await new Promise((resolve) => setTimeout(resolve, 25));
  await consumer.stop();

  assert.ok(calls >= 2);
  assert.ok(logs.some((entry) => entry.level === 'ERROR'));
});
