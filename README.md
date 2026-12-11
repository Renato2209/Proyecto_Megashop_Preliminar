<div align="center">

# ZEGEL – Escuela de Tecnología

## Base de datos no relacional para Megashop
### MongoDB + Redis

</div>

| | |
|---|---|
| **Curso** | Base de Datos no Relacionales |
| **Evaluación** | Parcial |
| **Grupo** | 7 |
| **Docente** | Contreras Martinez, Felix Rafael |

**Integrantes**
- Arbaiza Lora, Abel Alexander
- Lozano Santiago, Norma Elizabeth
- Domínguez Pusari, Renato Franco

---

## 1. Contexto y análisis del caso

Megashop es una plataforma de e-commerce de delivery que organiza sus pedidos en hojas de cálculo. Esto genera **duplicados** (un mismo cliente repetido), **inconsistencias** (datos distintos según quién edite) y **lentitud** al recuperar información de clientes y pedidos. Como la empresa aún no tiene una infraestructura de bases de datos, se propone una arquitectura **poliglota**:

- **MongoDB** (documental): almacén persistente y fuente de verdad de clientes, productos y pedidos.
- **Redis** (clave-valor en memoria): datos críticos de acceso inmediato y datos temporales.

**Entidades clave:** clientes, pedidos, ítems (productos dentro de un pedido) y estados de pedido (`pendiente → confirmado → en_preparacion → en_camino → entregado` / `cancelado`).

### Tipos de bases NoSQL frente a SQL

| Tipo | Ventaja principal | Limitación | Uso en Megashop |
|---|---|---|---|
| Documento (MongoDB) | Esquema flexible; el pedido con sus ítems es un solo documento | Joins limitados; posible duplicación de datos | **Sí:** pedidos, clientes, productos |
| Clave-valor (Redis) | Latencia de submilisegundo, TTL nativo | Datos en RAM (costosos); se consulta solo por clave | **Sí:** estados, sesiones, carritos, ranking |
| Columnar (Cassandra) | Escritura masiva y analítica distribuida | Modelado rígido por consulta; operación compleja | No (posible escala futura de analítica) |
| Grafos (Neo4j) | Relaciones complejas y recomendaciones | Menor eficiencia en agregaciones | No (posible recomendador futuro) |
| Relacional (SQL) | ACID, joins, integridad referencial | Esquema rígido; escalado horizontal difícil | Alternativa evaluada (sección 7) |

---

## 2. Contenido del proyecto

| Ruta | Descripción |
|---|---|
| `docker-compose.yml` | Archivo de configuración: levanta MongoDB 7 y Redis 7 (Redis con `maxmemory 256mb` y `allkeys-lru`) |
| `mongo/01_esquema_indices.js` | Colecciones con validadores JSON Schema e índices |
| `mongo/02_datos.js` | Dataset de prueba: 50 clientes + 36 productos + 200 pedidos = **286 documentos** |
| `mongo/03_consultas.js` | 5 consultas: por cliente, rango de fechas, agregación, actualización, eliminación (+ `explain`) |
| `mongo/04_latencia.js` | Medición simple de latencia en MongoDB |
| `redis/01_carga.redis` | Carga en Redis (50 hashes de clientes, 200 estados de pedido, set de activos, ranking) |
| `redis/02_operaciones.redis` | SET/GET, expiración (TTL), hashes, sets, sorted sets, DEL |
| `redis/03_latencia.sh` | Medición simple de latencia en Redis |
| `generador/generar_dataset.py` | Regenera todo el dataset (semilla fija 2026) |
| `docs/guion_video.md` | Guion cronometrado del video (≤ 5 min) |

### Clonar y ejecutar

Requisito: Docker Desktop abierto (motor en ejecución).

```bash
git clone https://github.com/Renato2209/Grupo5_preliminar.git
cd Grupo5_preliminar
docker compose up -d

# MongoDB (orden obligatorio)
docker exec -it megashop-mongo mongosh /scripts/01_esquema_indices.js
docker exec -it megashop-mongo mongosh /scripts/02_datos.js
docker exec -it megashop-mongo mongosh /scripts/03_consultas.js
docker exec -it megashop-mongo mongosh /scripts/04_latencia.js

# Redis
docker exec -i megashop-redis redis-cli < redis/01_carga.redis
docker exec -i megashop-redis redis-cli < redis/02_operaciones.redis
docker exec -i megashop-redis sh < redis/03_latencia.sh
# Para mostrar la expiración: esperar 3 s y ejecutar
docker exec -it megashop-redis redis-cli GET promo:flash      # -> (nil)
```

Sin Docker: `mongosh mongo/01_esquema_indices.js` … y `redis-cli < redis/01_carga.redis`.

> `03_consultas.js` modifica el estado de `PED-00002`. Para volver al estado inicial se vuelven a ejecutar `01_esquema_indices.js` y `02_datos.js`.

---

## 3. Esquema de datos en MongoDB (documentos BSON)

Base `megashop` con tres colecciones. Se usan identificadores únicos legibles (`CLI-0001`, `PRO-001`, `PED-00001`), fechas como tipo `date` y validación con JSON Schema (`01_esquema_indices.js`).

### Colección `clientes` (50 documentos)

```js
{
  _id: "CLI-0001",
  nombre: "Jose", apellido: "Vargas",
  email: "jose.vargas1@correo.pe",          // índice único
  telefono: "977446522",
  direccion: { distrito: "Magdalena", calle: "Av. Arequipa 1014" },
  fecha_registro: ISODate("2026-08-18T00:00:00Z"),
  puntos: 307,
  activo: true
}
```

### Colección `productos` (36 documentos)

```js
{ _id: "PRO-001", nombre: "Agua mineral 625ml", categoria: "Bebidas", precio: 2.5, stock: 201 }
```

### Colección `pedidos` (200 documentos)

```js
{
  _id: "PED-00002",
  cliente_id: "CLI-0028",                    // referencia al cliente
  fecha_pedido: ISODate("2026-10-16T20:49:00Z"),
  estado_actual: "confirmado",
  metodo_pago: "plin",
  distrito_entrega: "Lince",
  costo_delivery: 5.0,
  total: 67.2,
  items: [                                    // ítems embebidos
    { producto_id: "PRO-011", nombre: "Huevos x12",       cantidad: 2, precio_unit: 13.5, subtotal: 27.0 },
    { producto_id: "PRO-034", nombre: "Pan de molde",     cantidad: 2, precio_unit: 8.5,  subtotal: 17.0 },
    { producto_id: "PRO-002", nombre: "Gaseosa cola 1.5L",cantidad: 1, precio_unit: 7.9,  subtotal: 7.9  },
    { producto_id: "PRO-012", nombre: "Leche light 1L",   cantidad: 1, precio_unit: 5.6,  subtotal: 5.6  },
    { producto_id: "PRO-021", nombre: "Azúcar rubia 1kg", cantidad: 1, precio_unit: 4.7,  subtotal: 4.7  }
  ],
  historial_estados: [                        // trazabilidad embebida
    { estado: "pendiente",  fecha: ISODate("2026-10-16T20:49:00Z") },
    { estado: "confirmado", fecha: ISODate("2026-10-16T21:03:00Z") }
  ]
}
```

### Decisiones de modelado

- **Ítems e historial embebidos en el pedido:** siempre se leen juntos, así que un pedido completo se obtiene en una sola lectura, sin joins. Cada ítem guarda `nombre` y `precio_unit` al momento de la compra, de modo que el precio histórico no cambia si el catálogo se actualiza (duplicación intencional).
- **Cliente referenciado por `cliente_id`:** evita duplicar sus datos en cada pedido (el problema de las hojas de cálculo) y permite actualizar su dirección en un único lugar.
- **Validadores JSON Schema:** exigen campos obligatorios, formato del `_id` (`^PED-[0-9]{5}$`), `estado_actual` dentro de una lista cerrada y `items` con al menos un elemento.

### Índices (`01_esquema_indices.js`)

| Índice | Para qué |
|---|---|
| `clientes: {email: 1}` único | Evita clientes duplicados |
| `clientes: {"direccion.distrito": 1}` | Búsquedas de clientes por distrito |
| `pedidos: {cliente_id: 1, fecha_pedido: -1}` | Historial de un cliente, ya ordenado por fecha |
| `pedidos: {fecha_pedido: 1}` | Consultas por rango de fechas |
| `pedidos: {estado_actual: 1}` | Tablero de pedidos por estado |
| `productos: {categoria: 1}` | Catálogo por categoría |

**Escalabilidad:** `pedidos` puede fragmentarse (sharding) por `cliente_id` con clave hash, ya que la consulta más frecuente es el historial de un cliente.

---

## 4. Esquema de datos en Redis (clave-valor) y justificación

| Clave (patrón) | Estructura | Contenido / TTL | Por qué en Redis |
|---|---|---|---|
| `cliente:{id}` | HASH | nombre, teléfono, distrito, puntos, activo | Lectura inmediata de datos críticos en atención y checkout |
| `pedido:{id}:estado` | STRING | Estado actual del pedido | Consulta de seguimiento muy frecuente |
| `pedidos:activos` | SET | IDs de pedidos en curso | Pertenencia y conteo en O(1) |
| `sesion:{token}` | STRING + TTL | ID de cliente, 1800 s | Expiración automática de sesiones |
| `carrito:{cliente}` | HASH + TTL | producto → cantidad, 24 h | Datos temporales; `HINCRBY` atómico |
| `ranking:productos` | ZSET | puntaje = unidades vendidas | Top-N ordenado sin recalcular |

**Por qué estas estructuras viven en Redis:** guarda solo lo que debe responder en milisegundos o es temporal (estados, sesiones, carritos, ranking). La fuente de verdad permanente es MongoDB. Para uso eficiente de memoria, Redis se configura con `maxmemory 256mb` y política `allkeys-lru`, y los datos temporales llevan TTL para que no crezcan sin control. Las claves siguen un patrón consistente `entidad:{id}:atributo`.

---

## 5. Datos de prueba

El dataset se genera con `generador/generar_dataset.py` (semilla fija 2026, reproducible):

| Colección / estructura | Registros |
|---|---|
| `clientes` | 50 |
| `productos` | 36 |
| `pedidos` | 200 |
| **Total MongoDB** | **286 documentos** (mínimo pedido: 200) |
| Redis | 50 hashes de clientes, 200 estados de pedido, 1 set de activos (26 pedidos), 1 ranking de 36 productos |

Distribución de pedidos por estado: entregado 156 · cancelado 18 · en_camino 12 · confirmado 5 · en_preparacion 5 · pendiente 4. Fechas entre 2026-09-01 y 2026-11-25.

---

## 6. Consultas implementadas y resultados

### MongoDB (`mongo/03_consultas.js`)

**1) Búsqueda por cliente** (`find`, proyección, `sort`, `limit`)

```js
db.pedidos.find({ cliente_id: "CLI-0001" },
                { fecha_pedido: 1, estado_actual: 1, total: 1 })
          .sort({ fecha_pedido: -1 }).limit(5)
```
Resultado: 5 pedidos del cliente; el más reciente es `PED-00158` (cancelado, S/ 108.10), seguido de `PED-00179` (entregado, S/ 31.00).

**2) Rango de fechas combinado con estado**

```js
db.pedidos.find({
  fecha_pedido: { $gte: ISODate("2026-10-01T00:00:00Z"), $lt: ISODate("2026-11-01T00:00:00Z") },
  estado_actual: "entregado" })
```
Resultado: **58 pedidos entregados** en octubre de un total de **75 pedidos** en ese rango.

**3) Agregación simple**

```js
db.pedidos.aggregate([
  { $match: { estado_actual: { $ne: "cancelado" } } },
  { $group: { _id: "$distrito_entrega", pedidos: { $sum: 1 }, ventas: { $sum: "$total" } } },
  { $sort: { ventas: -1 } } ])
```
Resultado (top 3): Jesús María: 37 pedidos, S/ 2,524.70 · San Isidro: 24 pedidos, S/ 1,985.70 · San Borja: 22 pedidos, S/ 1,629.20.

Top productos (`$unwind` sobre los ítems embebidos): Lavavajilla 750ml con 59 unidades · Jugo de naranja 1L con 58 unidades.

**4) Actualización** (`$set` + `$push` para conservar la trazabilidad)

```js
db.pedidos.updateOne({ _id: "PED-00002" },
  { $set: { estado_actual: "en_preparacion" },
    $push: { historial_estados: { estado: "en_preparacion", fecha: new Date() } } })
```
Resultado: `matchedCount: 1, modifiedCount: 1`.

**5) Eliminación**

```js
db.pedidos.insertOne({ _id: "PED-99999", ... })     // pedido de prueba completo
db.pedidos.deleteOne({ _id: "PED-99999" })
```
Resultado: `deletedCount: 1`. La colección vuelve a tener 200 pedidos.

**6) Plan de ejecución** (demuestra el uso de índices)

```js
db.pedidos.find({ cliente_id: "CLI-0001" }).explain("executionStats")                  // con índice
db.pedidos.find({ cliente_id: "CLI-0001" }).hint({ $natural: 1 }).explain("executionStats") // sin índice
```
Resultado real: con el índice `{cliente_id, fecha_pedido}` el plan usa `IXSCAN` y examina solo los 5 documentos del cliente; sin índice usa `COLLSCAN` y recorre los 200 documentos de la colección.

### Redis (`redis/02_operaciones.redis`)

Ejecutado en un servidor Redis real tras cargar `01_carga.redis`:

| Operación | Comando | Resultado |
|---|---|---|
| SET / GET | `GET pedido:PED-00002:estado` | `"confirmado"` |
| SET / GET | `SET pedido:PED-00002:estado en_preparacion` | `OK` |
| Expiración | `SET sesion:tok_9f3a CLI-0001 EX 1800` → `TTL sesion:tok_9f3a` | `OK` → `1800` |
| Expiración | `SET promo:flash "-20% bebidas" EX 2` → (tras 3 s) `GET promo:flash` | `OK` → `(nil)` |
| Hash | `HGETALL cliente:CLI-0001` | nombre `Jose Vargas`, teléfono `977446522`, distrito `Magdalena`, puntos `307`, activo `1` |
| Hash | `HINCRBY cliente:CLI-0001 puntos 15` | `322` |
| Hash + TTL | `HSET carrito:CLI-0001 PRO-001 2 PRO-007 1 PRO-015 3` + `EXPIRE carrito:CLI-0001 86400` | carrito de 3 productos con TTL de 24 h |
| Set | `SCARD pedidos:activos` | `26` |
| ZSET | `ZREVRANGE ranking:productos 0 4 WITHSCORES` | `PRO-032` (59), `PRO-003` (58), `PRO-012` (57), `PRO-030` (50), `PRO-024` (48) |
| Eliminación | `DEL carrito:CLI-0001` → `EXISTS carrito:CLI-0001` | `1` → `0` |

### Latencia: Redis frente a MongoDB

Se miden con `redis/03_latencia.sh` (`redis-benchmark`, p50) y `mongo/04_latencia.js` (promedio de 1000 lecturas desde `mongosh`). Prueba real en Docker sobre el dataset de 200 pedidos:

| Lectura | Latencia por operación |
|---|---|
| Redis `GET pedido:PED-00002:estado` | 0.135 ms (p50) |
| Redis `HGETALL cliente:CLI-0001` | 0.143 ms (p50) |
| MongoDB `findOne` por `_id` | 2.807 ms |
| MongoDB `find` por `cliente_id` con índice | 3.446 ms |
| MongoDB `find` por `cliente_id` sin índice | 2.820 ms |

**Análisis:**
- Redis respondió unas **20 veces más rápido** que MongoDB (≈0.14 ms frente a ≈2.8 ms) en lecturas simples. Esto justifica usar Redis para el seguimiento de estados y los datos del cliente, que se consultan constantemente.
- Los tiempos de MongoDB incluyen la sobrecarga de ejecutar cada consulta desde `mongosh` dentro de Docker, por lo que sirven para comparar órdenes de magnitud y no son una medición pura del servidor.
- Con solo 200 pedidos el índice no reduce el tiempo total (3.4 ms con índice frente a 2.8 ms sin índice): la colección es tan pequeña que recorrerla entera es igual de rápido y la diferencia se pierde en el ruido. Donde sí se ve el efecto del índice es en el trabajo realizado, como muestra `explain()`:

| Plan (`explain("executionStats")`) | Etapa | Documentos examinados | Devueltos |
|---|---|---|---|
| Con índice `{cliente_id, fecha_pedido}` | `IXSCAN` | 5 | 5 |
| Sin índice (`hint({$natural: 1})`) | `COLLSCAN` | 200 | 5 |

  El índice examina 40 veces menos documentos. Con miles o millones de pedidos, esa diferencia se traduce en una mejora de tiempo muy grande.

---

## 7. Justificación técnica y comparación con una alternativa relacional

### Justificación del modelo elegido

- **Rendimiento:** el pedido completo (cabecera, ítems e historial) se lee con una sola operación y un índice, sin joins. Redis atiende el seguimiento y la sesión desde memoria; las consultas por cliente y fecha usan índices (verificable con `explain()`) en lugar de recorrer toda la colección.
- **Consistencia de datos:** identificadores únicos, índice único de `email` y validadores JSON Schema eliminan los duplicados e inconsistencias de las hojas de cálculo.
- **Escalabilidad:** sharding de `pedidos` por cliente en MongoDB; Redis con TTL y LRU evita el crecimiento sin control de datos temporales.
- **Mantenimiento:** agregar campos (por ejemplo propina o cupón) no exige migraciones; solo se actualiza el validador.
- **Limitaciones aceptadas:** el precio del ítem se duplica a propósito (precio histórico); el stock no se actualiza de forma transaccional con el pedido salvo que se usen transacciones multidocumento; Redis guarda copias de datos de MongoDB, por lo que deben sincronizarse (por ejemplo, actualizar la clave de Redis cuando cambia el estado del pedido).

### Comparación con una alternativa relacional (PostgreSQL / MySQL)

| Aspecto | Propuesta NoSQL (MongoDB + Redis) | Alternativa relacional |
|---|---|---|
| Modelo | 1 documento por pedido (ítems e historial embebidos) | Tablas `cliente`, `pedido`, `detalle_pedido`, `historial_estado` |
| Lectura de un pedido | Una consulta, sin joins | JOIN de 3–4 tablas |
| Cambios de esquema | Flexibles, sin migración bloqueante | `ALTER TABLE` y migraciones |
| Transacciones / integridad | Transacciones limitadas; integridad por validadores | ACID completo y claves foráneas (**ventaja**) |
| Consultas analíticas ad hoc | Pipeline de agregación (más verboso) | SQL estándar, más simple (**ventaja**) |
| Escalado y baja latencia | Sharding nativo; Redis en memoria | Escalado vertical; réplicas de lectura; caché adicional |

**Conclusión:** para una plataforma en crecimiento con lecturas frecuentes de pedidos, la combinación MongoDB + Redis reduce la latencia y la complejidad de modelado. Una base relacional sería preferible si el negocio priorizara contabilidad con integridad transaccional estricta; ambas pueden coexistir.

---

## 8. Evidencia en video

El video no se sube al repositorio (por su peso); se enlaza desde aquí. Guion cronometrado en `docs/guion_video.md`: inserción, consultas y eliminación en MongoDB y Redis, y breve explicación del modelo.

Enlace del video: https://youtu.be/qlHfZJLwg90
