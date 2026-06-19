# Sync por lotes (sin respaldo local)

El catálogo se actualiza en **lotes de hasta 100 juegos**, uno por hora, sin timeout.

## Ciclo completo (~5 horas)

| Hora | Lote | Qué hace |
|------|------|----------|
| 1 | Pagos #1 | Hasta 100 juegos en oferta (80%+ descuento) |
| 2 | Pagos #2 | Siguiente 100 pagos |
| 3 | Pagos #3 | Completa hasta 250 pagos |
| 4 | Gratis | Hasta 100 juegos gratis |
| 5 | Limpieza | Borra juegos del ciclo anterior |

Total objetivo: **~350 juegos** (250 pagos + 100 gratis).

## Cron

Programá en Dashboard → **Integrations → Cron**:

- Schedule: `0 * * * *` (cada hora)
- Edge Function: `sync-deal-catalog`
- Body: `{}`

## Migración

Ejecutá en SQL Editor la migración `008_batch_sync_metadata.sql` (columnas de estado del lote).

## App

- **Actualizar juegos** = fuerza el **siguiente lote** de inmediato.
- Sin respaldo local: todo corre en el servidor.
- El catálogo se va llenando progresivamente entre lotes.
