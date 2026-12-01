import assert from 'node:assert/strict';
import test from 'node:test';
import { childTraceparent, resolveRequestId, traceIdOf } from '../../src/observability/correlation.js';

test('resolveRequestId conserva un identificador válido y reemplaza el inválido', () => {
  assert.equal(resolveRequestId('req-123.abc_4'), 'req-123.abc_4');
  const generated = resolveRequestId('invalido con espacios');
  assert.match(generated, /^[0-9a-f-]{36}$/);
  assert.match(resolveRequestId(undefined), /^[0-9a-f-]{36}$/);
});

test('childTraceparent conserva traceId y banderas cuando el padre es válido', () => {
  const parent = '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
  const child = childTraceparent(parent);
  assert.equal(traceIdOf(child), '4bf92f3577b34da6a3ce929d0e0e4736');
  assert.notEqual(child, parent);
  assert.ok(child.endsWith('-01'));
});

test('childTraceparent genera una traza nueva cuando el padre falta o es inválido', () => {
  const child = childTraceparent('invalido');
  assert.match(child, /^00-[0-9a-f]{32}-[0-9a-f]{16}-00$/);
});
