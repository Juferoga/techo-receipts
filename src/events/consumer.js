import { DeleteMessageCommand, ReceiveMessageCommand } from '@aws-sdk/client-sqs';

export function createSqsConsumer({
  sqsClient,
  queueUrl,
  handler,
  logger,
  waitTimeSeconds = 10,
  maxNumberOfMessages = 10,
  pollErrorDelayMs = 1000,
}) {
  let running = false;
  let loopPromise = null;

  async function pollOnce() {
    const response = await sqsClient.send(new ReceiveMessageCommand({
      QueueUrl: queueUrl,
      MaxNumberOfMessages: maxNumberOfMessages,
      WaitTimeSeconds: waitTimeSeconds,
    }));
    const messages = response?.Messages ?? [];
    if (messages.length === 0) {
      return 0;
    }

    const records = messages.map((message) => ({
      messageId: message.MessageId,
      receiptHandle: message.ReceiptHandle,
      body: message.Body,
    }));

    const result = await handler({ Records: records }, {});
    const failedIds = new Set((result?.batchItemFailures ?? []).map((item) => item.itemIdentifier));

    for (const message of messages) {
      if (!failedIds.has(message.MessageId) && message.ReceiptHandle) {
        await sqsClient.send(new DeleteMessageCommand({
          QueueUrl: queueUrl,
          ReceiptHandle: message.ReceiptHandle,
        }));
      }
    }

    return messages.length;
  }

  function start() {
    if (running) {
      return;
    }
    running = true;
    loopPromise = (async () => {
      while (running) {
        try {
          const count = await pollOnce();
          if (count === 0 && running) {
            await new Promise((resolve) => setImmediate(resolve));
          }
        } catch (error) {
          if (!running) {
            break;
          }
          logger.error('Falló la consulta a la cola SQS', {
            reason: error.message,
          });
          await new Promise((resolve) => setTimeout(resolve, pollErrorDelayMs));
        }
      }
    })();
  }

  async function stop() {
    running = false;
    if (loopPromise) {
      await loopPromise;
      loopPromise = null;
    }
  }

  return {
    pollOnce,
    start,
    stop,
  };
}
