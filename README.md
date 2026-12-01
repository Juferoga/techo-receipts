# techo-receipts

Función Lambda en Node 22 que escucha eventos `receipt.requested` desde SQS (`techo-receipt-requests`), genera el comprobante de pago en formato PDF 1.4, lo sube de forma idempotente a S3 en `receipts/{paymentId}.pdf` y publica `receipt.generated` o `receipt.failed` según el resultado.

## Cómo se corre

Construye la imagen y arranca el servidor local (puerto `8402` por defecto):

```sh
docker build -t techo/receipts:dev .
docker run --rm -p 127.0.0.1:8402:8402 --env-file .env.example techo/receipts:dev
```

El servidor local expone `GET /health` (`{"status":"UP"}`) y `GET /metrics` (formato Prometheus). Si defines `QUEUE_RECEIPT_REQUESTS_URL`, también consume mensajes de esa cola SQS en segundo plano. Para despliegue en AWS, `serverless.yml` declara la función `generateReceipt` sobre `src/handler.handler` con Serverless Framework `3.40.0`.

## Cómo se prueba

Las pruebas unitarias y el umbral de cobertura (80 % en líneas, ramas y funciones) corren dentro de la etapa `test` del `Dockerfile`:

```sh
docker build --target test .
```

## Observabilidad

Cada petición HTTP escribe una línea JSON con `requestId`, `method`, `route`, `status` y `durationMs`, excepto `GET /health` y `GET /metrics`. Las rutas desconocidas responden `404` en `application/problem+json`. La métrica `techo_receipts_processed_total{result}` cuenta solicitudes `generated`, `failed` e `invalid`.

Los patrones aplicados están documentados en [PATRONES.md](PATRONES.md).

## Aviso académico

Proyecto académico, no es un canal oficial de la Universidad Distrital. Cada comprobante PDF generado incluye este aviso en su pie de página. Los datos de ejemplo son falsos.

## Licencia

El código y el contenido propio de este repo se publican bajo la [GNU General Public License, versión 2](LICENSE), sin versiones posteriores (SPDX `GPL-2.0-only`). Las dependencias conservan sus propias licencias.
