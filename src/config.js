const VALID_PUBLISHERS = new Set(['sqs-routes', 'sns']);

function optionalString(value) {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function parsePort(value) {
  const raw = optionalString(value) ?? '8402';
  if (!/^\d+$/.test(raw)) {
    throw new Error(`Puerto inválido: ${raw}`);
  }
  const port = Number.parseInt(raw, 10);
  if (port < 1 || port > 65535) {
    throw new Error(`Puerto fuera de rango: ${raw}`);
  }
  return port;
}

export function loadConfig(env = process.env) {
  const eventPublisher = optionalString(env.EVENT_PUBLISHER) ?? 'sqs-routes';
  if (!VALID_PUBLISHERS.has(eventPublisher)) {
    throw new Error(`EVENT_PUBLISHER no soportado: ${eventPublisher}`);
  }
  return {
    appEnv: optionalString(env.APP_ENV) ?? 'local',
    port: parsePort(env.PORT),
    awsRegion: optionalString(env.AWS_REGION) ?? 'us-east-1',
    awsAccessKeyId: optionalString(env.AWS_ACCESS_KEY_ID),
    awsSecretAccessKey: optionalString(env.AWS_SECRET_ACCESS_KEY),
    eventPublisher,
    sqsEndpoint: optionalString(env.SQS_ENDPOINT),
    queueReceiptRequestsUrl: optionalString(env.QUEUE_RECEIPT_REQUESTS_URL),
    queueReceiptResultsUrl: optionalString(env.QUEUE_RECEIPT_RESULTS_URL),
    snsTopicArn: optionalString(env.SNS_TOPIC_ARN),
    s3Endpoint: optionalString(env.S3_ENDPOINT),
    s3Bucket: optionalString(env.S3_BUCKET) ?? 'techo-files',
    s3AccessKey: optionalString(env.S3_ACCESS_KEY),
    s3SecretKey: optionalString(env.S3_SECRET_KEY),
  };
}
