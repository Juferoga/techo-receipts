import assert from 'node:assert/strict';
import test from 'node:test';
import { createAwsClientOptions, createEventPublisher } from '../../src/events/publisher.js';

const sampleEnvelope = {
  eventId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  eventType: 'receipt.generated',
  version: 1,
  occurredAt: '2026-12-01T15:30:00Z',
  requestId: 'req-001',
  traceparent: '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01',
  source: 'receipts',
  data: {
    receiptId: '11111111-1111-4111-8111-111111111111',
    paymentId: '22222222-2222-4222-8222-222222222222',
    objectKey: 'receipts/22222222-2222-4222-8222-222222222222.pdf',
  },
};

test('createAwsClientOptions incluye endpoint y credenciales cuando se entregan', () => {
  const local = createAwsClientOptions({
    awsRegion: 'us-east-1',
    awsAccessKeyId: 'local',
    awsSecretAccessKey: 'local',
    endpoint: 'http://queue:9324',
  });
  assert.equal(local.endpoint, 'http://queue:9324');
  assert.deepEqual(local.credentials, { accessKeyId: 'local', secretAccessKey: 'local' });

  const aws = createAwsClientOptions({ awsRegion: 'us-east-1' });
  assert.equal(aws.endpoint, undefined);
  assert.equal(aws.credentials, undefined);
});

test('createEventPublisher publica en SQS con atributo eventType', async () => {
  const sent = [];
  const publisher = createEventPublisher({
    eventPublisher: 'sqs-routes',
    awsRegion: 'us-east-1',
    queueReceiptResultsUrl: 'http://queue:9324/000000000000/techo-receipt-results',
    sqsClient: {
      async send(command) {
        sent.push(command);
        return {};
      },
    },
  });

  await publisher.publish(sampleEnvelope);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].input.QueueUrl, 'http://queue:9324/000000000000/techo-receipt-results');
  assert.equal(sent[0].input.MessageAttributes.eventType.StringValue, 'receipt.generated');
  assert.deepEqual(JSON.parse(sent[0].input.MessageBody), sampleEnvelope);
});

test('createEventPublisher publica en SNS con atributo eventType', async () => {
  const sent = [];
  const publisher = createEventPublisher({
    eventPublisher: 'sns',
    awsRegion: 'us-east-1',
    snsTopicArn: 'arn:aws:sns:us-east-1:000000000000:techo-domain-events',
    snsClient: {
      async send(command) {
        sent.push(command);
        return {};
      },
    },
  });

  await publisher.publish(sampleEnvelope);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].input.TopicArn, 'arn:aws:sns:us-east-1:000000000000:techo-domain-events');
  assert.equal(sent[0].input.MessageAttributes.eventType.StringValue, 'receipt.generated');
  assert.deepEqual(JSON.parse(sent[0].input.Message), sampleEnvelope);
});

test('createEventPublisher falla si falta configuración o modo no soportado', async () => {
  const missingSqs = createEventPublisher({
    eventPublisher: 'sqs-routes',
    awsRegion: 'us-east-1',
    sqsClient: { async send() {} },
  });
  await assert.rejects(() => missingSqs.publish(sampleEnvelope), /QUEUE_RECEIPT_RESULTS_URL/);

  const missingSns = createEventPublisher({
    eventPublisher: 'sns',
    awsRegion: 'us-east-1',
    snsClient: { async send() {} },
  });
  await assert.rejects(() => missingSns.publish(sampleEnvelope), /SNS_TOPIC_ARN/);

  assert.throws(() => createEventPublisher({ eventPublisher: 'otro' }), /no soportado/);
});
