# Guion del video (máx. 5:00) – Megashop NoSQL
Grabar pantalla con terminal visible (OBS, Zoom o Teams). Hablan los 3 integrantes.

| Tiempo | Qué se muestra | Qué se dice |
|---|---|---|
| 0:00–0:30 | Diapositiva del problema | Megashop usa hojas de cálculo: duplicados, inconsistencias y lentitud. Solución: MongoDB + Redis. |
| 0:30–1:15 | `mongo/01_esquema_indices.js` y un documento de `pedidos` | 3 colecciones; ítems embebidos en el pedido, cliente referenciado; índices por cliente, fecha y estado. |
| 1:15–1:45 | Terminal: `mongosh 01_…` y `02_…` | Se crean colecciones e insertan 286 documentos. Mostrar `db.pedidos.countDocuments()` → 200. |
| 1:45–3:00 | Terminal: `mongosh 03_consultas.js` | Explicar cada consulta: por cliente, rango de fechas, agregación por distrito/top productos, actualización de estado, eliminación y `explain` (IXSCAN). |
| 3:00–3:30 | Explicación de Redis (tabla de claves) | Redis solo guarda lo crítico/temporal: estados, sesiones, carritos, ranking. |
| 3:30–4:30 | Terminal: `redis-cli < 01_carga.redis` y `02_operaciones.redis` | SET/GET, EX/TTL, HGETALL/HINCRBY, SET, ZSET, DEL. Esperar 3 s y mostrar `GET promo:flash` → (nil). |
| 4:30–5:00 | Diapositiva de comparación | Ventajas vs. alternativa relacional; conclusión. |
