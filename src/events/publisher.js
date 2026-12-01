import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';

export function createAwsClientOptions({ awsRegion, awsAccessKeyId, awsSecretAccessKey, endpoint }) {
  const options = {
    region: awsRegion,
  };
  if (endpoint) {
    options.endpoint = endpoint;
  }
  if (awsAccessKeyId && awsSecretAccessKey) {
    options.credentials = {
      accessKeyId: awsAccessKeyId,
      secretAccessKey: awsSecretAccessKey,
    };
  }
  return options;
}

export function createEventPublisher({
  eventPublisher,
  awsRegion,
  awsAccessKeyId,
  awsSecretAccessKey,
  sqsEndpoint,
  queueReceiptResultsUrl,
  snsTopicArn,
  sqsClient,
  snsClient,
}) {
  if (eventPublisher === 'sqs-routes') {
    const client = sqsClient ?? new SQSClient(createAwsClientOptions({
      awsRegion,
      awsAccessKeyId,
      awsSecretAccessKey,
      endpoint: sqsEndpoint,
    }));
    return {
      async publish(envelope) {
        if (!queueReceiptResultsUrl) {
          throw new Error('Falta configurar QUEUE_RECEIPT_RESULTS_URL');
        }
        await client.send(new SendMessageCommand({
          QueueUrl: queueReceiptResultsUrl,
          MessageBody: JSON.stringify(envelope),
          MessageAttributes: {
            eventType: {
              DataType: 'String',
              StringValue: envelope.eventType,
            },
          },
        }));
      },
    };
  }

  if (eventPublisher === 'sns') {
    const client = snsClient ?? new SNSClient(createAwsClientOptions({
      awsRegion,
      awsAccessKeyId,
      awsSecretAccessKey,
    }));
    return {
      async publish(envelope) {
        if (!snsTopicArn) {
          throw new Error('Falta configurar SNS_TOPIC_ARN');
        }
        await client.send(new PublishCommand({
          TopicArn: snsTopicArn,
          Message: JSON.stringify(envelope),
          MessageAttributes: {
            eventType: {
              DataType: 'String',
              StringValue: envelope.eventType,
            },
          },
        }));
      },
    };
  }

  throw new Error(`Publicador de eventos no soportado: ${String(eventPublisher)}`);
}
