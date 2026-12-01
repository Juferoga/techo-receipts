import { Counter, Registry, collectDefaultMetrics } from 'prom-client';

export function createMetrics() {
  const registry = new Registry();
  collectDefaultMetrics({ register: registry });
  const receiptsProcessed = new Counter({
    name: 'techo_receipts_processed_total',
    help: 'Total de solicitudes de recibo procesadas',
    labelNames: ['result'],
    registers: [registry],
  });
  return {
    registry,
    receiptsProcessed,
  };
}
