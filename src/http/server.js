import http from 'node:http';
import { resolveRequestId } from '../observability/correlation.js';

const UNLOGGED_ROUTES = new Set(['/health', '/metrics']);

function writeProblem(res, { status, title, detail, instance, code, requestId }) {
  const payload = JSON.stringify({
    type: 'about:blank',
    title,
    status,
    detail,
    instance,
    code,
    requestId,
    errors: [],
  });
  res.writeHead(status, {
    'Content-Type': 'application/problem+json',
    'X-Request-Id': requestId,
  });
  res.end(payload);
}

export function createRequestListener({ registry, logger }) {
  return async (req, res) => {
    const startedAt = performance.now();
    const requestId = resolveRequestId(req.headers['x-request-id']);
    res.setHeader('X-Request-Id', requestId);

    const method = req.method ?? 'GET';
    const rawUrl = req.url ?? '/';
    const pathname = new URL(rawUrl, 'http://receipts.internal').pathname;

    let route = 'unmatched';
    if (method === 'GET' && (pathname === '/health' || pathname === '/metrics')) {
      route = pathname;
    }

    res.once('finish', () => {
      if (!UNLOGGED_ROUTES.has(route)) {
        logger.info('Petición atendida', {
          requestId,
          method,
          route,
          status: res.statusCode,
          durationMs: Math.round(performance.now() - startedAt),
        });
      }
    });

    try {
      if (route === '/health') {
        res.writeHead(200, {
          'Content-Type': 'application/json',
          'X-Request-Id': requestId,
        });
        res.end(JSON.stringify({ status: 'UP' }));
        return;
      }

      if (route === '/metrics') {
        const body = await registry.metrics();
        res.writeHead(200, {
          'Content-Type': registry.contentType,
          'X-Request-Id': requestId,
        });
        res.end(body);
        return;
      }

      writeProblem(res, {
        status: 404,
        title: 'No encontrado',
        detail: 'El recurso que pides no existe.',
        instance: pathname,
        code: 'NOT_FOUND',
        requestId,
      });
    } catch (error) {
      logger.error('Falló una petición HTTP', {
        requestId,
        reason: error.message,
      });
      writeProblem(res, {
        status: 500,
        title: 'Error interno del servidor',
        detail: 'No pudimos atender tu petición.',
        instance: pathname,
        code: 'INTERNAL_ERROR',
        requestId,
      });
    }
  };
}

export function createHttpServer({ registry, logger }) {
  return http.createServer(createRequestListener({ registry, logger }));
}
