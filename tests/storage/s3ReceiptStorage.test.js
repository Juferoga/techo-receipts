import assert from 'node:assert/strict';
import test from 'node:test';
import { createS3Client, createS3ReceiptStorage } from '../../src/storage/s3ReceiptStorage.js';

test('createS3Client activa forcePathStyle cuando hay S3_ENDPOINT', async () => {
  const localClient = createS3Client({
    awsRegion: 'us-east-1',
    s3Endpoint: 'http://s3:9000',
    s3AccessKey: 'techo-local',
    s3SecretKey: 'techo-local-secret',
  });
  assert.equal(localClient.config.forcePathStyle, true);
  const creds = await localClient.config.credentials();
  assert.equal(creds.accessKeyId, 'techo-local');

  const awsClient = createS3Client({
    awsRegion: 'us-east-1',
  });
  assert.equal(awsClient.config.forcePathStyle, false);
});

test('createS3ReceiptStorage sube el PDF con content-type application/pdf', async () => {
  const sent = [];
  const fakeClient = {
    async send(command) {
      sent.push(command);
      return {};
    },
  };
  const storage = createS3ReceiptStorage({
    awsRegion: 'us-east-1',
    s3Bucket: 'techo-files',
    client: fakeClient,
  });

  const pdfBuffer = Buffer.from('%PDF-1.4\n%%EOF\n');
  await storage.uploadPdf({
    objectKey: 'receipts/22222222-2222-4222-8222-222222222222.pdf',
    pdfBuffer,
  });

  assert.equal(sent.length, 1);
  assert.equal(sent[0].input.Bucket, 'techo-files');
  assert.equal(sent[0].input.Key, 'receipts/22222222-2222-4222-8222-222222222222.pdf');
  assert.equal(sent[0].input.ContentType, 'application/pdf');
  assert.deepEqual(sent[0].input.Body, pdfBuffer);
});
