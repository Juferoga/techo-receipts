import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

export function createS3Client({ awsRegion, s3Endpoint, s3AccessKey, s3SecretKey }) {
  const options = {
    region: awsRegion,
  };
  if (s3Endpoint) {
    options.endpoint = s3Endpoint;
    options.forcePathStyle = true;
  }
  if (s3AccessKey && s3SecretKey) {
    options.credentials = {
      accessKeyId: s3AccessKey,
      secretAccessKey: s3SecretKey,
    };
  }
  return new S3Client(options);
}

export function createS3ReceiptStorage({
  awsRegion,
  s3Endpoint,
  s3Bucket,
  s3AccessKey,
  s3SecretKey,
  client,
}) {
  const s3Client = client ?? createS3Client({
    awsRegion,
    s3Endpoint,
    s3AccessKey,
    s3SecretKey,
  });

  return {
    async uploadPdf({ objectKey, pdfBuffer }) {
      await s3Client.send(new PutObjectCommand({
        Bucket: s3Bucket,
        Key: objectKey,
        Body: pdfBuffer,
        ContentType: 'application/pdf',
      }));
    },
  };
}
