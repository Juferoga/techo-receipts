import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config.js';

test('loadConfig usa valores por defecto sin localhost', () => {
  const config = loadConfig({});
  assert.equal(config.appEnv, 'local');
  assert.equal(config.port, 8402);
  assert.equal(config.awsRegion, 'us-east-1');
  assert.equal(config.eventPublisher, 'sqs-routes');
  assert.equal(config.s3Bucket, 'techo-files');
  assert.equal(config.s3Endpoint, undefined);
  assert.equal(config.sqsEndpoint, undefined);
  assert.equal(config.queueReceiptRequestsUrl, undefined);
});

test('loadConfig lee variables explícitas', () => {
  const config = loadConfig({
    APP_ENV: 'prod',
    PORT: '9001',
    AWS_REGION: 'us-west-2',
    EVENT_PUBLISHER: 'sns',
    SNS_TOPIC_ARN: 'arn:aws:sns:us-west-2:000000000000:techo-domain-events',
    S3_ENDPOINT: 'http://s3:9000',
    S3_BUCKET: 'techo-demo',
    S3_ACCESS_KEY: 'demo-key',
    S3_SECRET_KEY: 'demo-secret',
  });
  assert.equal(config.appEnv, 'prod');
  assert.equal(config.port, 9001);
  assert.equal(config.eventPublisher, 'sns');
  assert.equal(config.s3Endpoint, 'http://s3:9000');
  assert.equal(config.s3Bucket, 'techo-demo');
});

test('loadConfig rechaza puerto inválido y publicador desconocido', () => {
  assert.throws(() => loadConfig({ PORT: 'abc' }), /Puerto inválido/);
  assert.throws(() => loadConfig({ PORT: '70000' }), /Puerto fuera de rango/);
  assert.throws(() => loadConfig({ EVENT_PUBLISHER: 'kafka' }), /EVENT_PUBLISHER no soportado/);
});
