import { randomUUID } from 'node:crypto';
import { childTraceparent, resolveRequestId } from '../observability/correlation.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const USER_ID = /^[!-+\x2D-~]{1,128}$/;
const PERIOD = /^\d{4}-(0[1-9]|1[0-2])$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T.+(Z|[+-]\d{2}:\d{2})$/;
const OBJECT_KEY = /^receipts\/[A-Za-z0-9._-]+\.pdf$/;
const SUPPORTED_VERSION = 1;
const EXPECTED_EVENT_TYPE = 'receipt.requested';

export class InvalidEventError extends Error {
  name = 'InvalidEventError';
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUuid(value) {
  return typeof value === 'string' && UUID.test(value);
}

function isNonEmptyText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

function isInstant(value) {
  return typeof value === 'string'
    && INSTANT.test(value)
    && !Number.isNaN(Date.parse(value));
}

function parseJson(rawBody) {
  if (typeof rawBody !== 'string') {
    throw new InvalidEventError('El cuerpo del mensaje debe ser texto JSON');
  }
  try {
    return JSON.parse(rawBody);
  } catch {
    throw new InvalidEventError('El mensaje no es JSON válido');
  }
}

const receiptRequestedValidators = {
  receiptId: isUuid,
  receiptNumber: isNonEmptyText,
  paymentId: isUuid,
  invoiceId: isUuid,
  tenantUserId: (value) => typeof value === 'string' && USER_ID.test(value),
  period: (value) => typeof value === 'string' && PERIOD.test(value),
  amount: (value) => Number.isSafeInteger(value) && value >= 0,
  paidAt: isInstant,
  objectKey: (value) => typeof value === 'string' && OBJECT_KEY.test(value),
};

export function parseReceiptRequested(rawBody) {
  const envelope = parseJson(rawBody);
  if (!isObject(envelope) || !isObject(envelope.data)) {
    throw new InvalidEventError('El mensaje no tiene la forma del sobre de evento');
  }
  const { eventId, eventType, version, data } = envelope;
  if (!isUuid(eventId)) {
    throw new InvalidEventError('El eventId no es un UUID');
  }
  if (eventType !== EXPECTED_EVENT_TYPE) {
    throw new InvalidEventError(`Tipo de evento no soportado: ${String(eventType)}`);
  }
  if (version !== SUPPORTED_VERSION) {
    throw new InvalidEventError(`Versión de evento no soportada: ${String(version)}`);
  }
  const invalidFields = Object.entries(receiptRequestedValidators)
    .filter(([field, validator]) => !validator(data[field]))
    .map(([field]) => field);
  if (invalidFields.length > 0) {
    throw new InvalidEventError(`Campos inválidos en ${EXPECTED_EVENT_TYPE}: ${invalidFields.join(', ')}`);
  }
  return {
    eventId: eventId.toLowerCase(),
    eventType,
    data,
    requestId: resolveRequestId(envelope.requestId),
    traceparent: childTraceparent(envelope.traceparent),
  };
}

export function buildEventEnvelope({
  eventType,
  requestId,
  traceparent,
  data,
  eventId = randomUUID(),
  occurredAt = new Date().toISOString(),
}) {
  return {
    eventId,
    eventType,
    version: SUPPORTED_VERSION,
    occurredAt,
    requestId: resolveRequestId(requestId),
    traceparent: childTraceparent(traceparent),
    source: 'receipts',
    data,
  };
}
