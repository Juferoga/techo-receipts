import assert from 'node:assert/strict';
import test from 'node:test';
import { createLogger } from '../../src/observability/logger.js';

test('createLogger escribe una línea JSON por evento', () => {
  const lines = [];
  const logger = createLogger((line) => lines.push(line));
  logger.info('Inicio', { port: 8402 });
  logger.warn('Aviso');
  logger.error('Fallo', { code: 'ERR' });

  assert.equal(lines.length, 3);
  const first = JSON.parse(lines[0]);
  assert.equal(first.level, 'INFO');
  assert.equal(first.service, 'receipts');
  assert.equal(first.message, 'Inicio');
  assert.equal(first.port, 8402);
  assert.equal(JSON.parse(lines[1]).level, 'WARN');
  assert.equal(JSON.parse(lines[2]).level, 'ERROR');
});
