// Megashop - Consultas MongoDB (mongosh megashop 03_consultas.js)
// Para volver al estado inicial: ejecutar de nuevo 01_esquema_indices.js y 02_datos.js
use("megashop");

// 1) BÚSQUEDA POR CLIENTE con proyección y orden (find, projection, sort, limit)
print("\n== 1. Pedidos del cliente CLI-0001 (más recientes primero) ==");
db.pedidos.find(
  { cliente_id: "CLI-0001" },
  { _id: 1, fecha_pedido: 1, estado_actual: 1, total: 1 }
).sort({ fecha_pedido: -1 }).limit(5).forEach(printjson);

// 2) RANGO DE FECHAS ($gte/$lt) combinado con filtro de estado
print("\n== 2. Pedidos entregados entre 01-oct y 31-oct-2026 ==");
db.pedidos.find(
  { fecha_pedido: { $gte: ISODate("2026-10-01T00:00:00Z"), $lt: ISODate("2026-11-01T00:00:00Z") },
    estado_actual: "entregado" },
  { _id: 1, cliente_id: 1, fecha_pedido: 1, total: 1 }
).sort({ fecha_pedido: 1 }).limit(5).forEach(printjson);
print("Entregados en el rango: " + db.pedidos.countDocuments({
  fecha_pedido: { $gte: ISODate("2026-10-01T00:00:00Z"), $lt: ISODate("2026-11-01T00:00:00Z") },
  estado_actual: "entregado" }));
print("Total de pedidos en el rango: " + db.pedidos.countDocuments({
  fecha_pedido: { $gte: ISODate("2026-10-01T00:00:00Z"), $lt: ISODate("2026-11-01T00:00:00Z") } }));

// 3) AGREGACIÓN: ventas por distrito (excluye cancelados)
print("\n== 3a. Ventas por distrito de entrega ==");
db.pedidos.aggregate([
  { $match: { estado_actual: { $ne: "cancelado" } } },
  { $group: { _id: "$distrito_entrega", pedidos: { $sum: 1 }, ventas: { $sum: "$total" }, ticket_promedio: { $avg: "$total" } } },
  { $sort: { ventas: -1 } },
  { $limit: 5 }
]).forEach(printjson);

// 3b) AGREGACIÓN: Top 5 productos más vendidos ($unwind sobre el arreglo embebido)
print("\n== 3b. Top 5 productos más vendidos ==");
db.pedidos.aggregate([
  { $match: { estado_actual: { $ne: "cancelado" } } },
  { $unwind: "$items" },
  { $group: { _id: "$items.nombre", unidades: { $sum: "$items.cantidad" } } },
  { $sort: { unidades: -1 } },
  { $limit: 5 }
]).forEach(printjson);

// 4) ACTUALIZACIÓN: avanzar el estado y registrar la trazabilidad ($set + $push)
print("\n== 4. Actualizar estado de PED-00002 a 'en_preparacion' ==");
printjson(db.pedidos.updateOne(
  { _id: "PED-00002" },
  { $set: { estado_actual: "en_preparacion" },
    $push: { historial_estados: { estado: "en_preparacion", fecha: new Date() } } }
));
printjson(db.pedidos.findOne({ _id: "PED-00002" }, { estado_actual: 1, historial_estados: 1 }));

// 5) ELIMINACIÓN: se inserta un pedido de prueba completo y se elimina (el dataset queda en 200 pedidos)
print("\n== 5. Insertar y eliminar un pedido de prueba ==");
db.pedidos.insertOne({
  _id: "PED-99999", cliente_id: "CLI-0001", fecha_pedido: new Date(), estado_actual: "pendiente",
  metodo_pago: "efectivo", distrito_entrega: "Magdalena", costo_delivery: 5.0,
  items: [{ producto_id: "PRO-001", nombre: "Agua mineral 625ml", cantidad: 1, precio_unit: 2.5, subtotal: 2.5 }],
  total: 7.5,
  historial_estados: [{ estado: "pendiente", fecha: new Date() }]
});
print("Pedidos tras insertar: " + db.pedidos.countDocuments());
printjson(db.pedidos.deleteOne({ _id: "PED-99999" }));
print("Pedidos tras eliminar: " + db.pedidos.countDocuments());

// 6) PLAN DE EJECUCIÓN: demuestra el uso del índice (IXSCAN) frente a recorrer toda la colección (COLLSCAN)
print("\n== 6. explain(): con índice vs. sin índice (búsqueda por cliente) ==");
function resumen(etiqueta, cursor) {
  const p = cursor.explain("executionStats");
  const ws = p.queryPlanner.winningPlan;
  const etapa = ws.inputStage ? ws.inputStage.stage : ws.stage;
  print(etiqueta + " -> etapa: " + etapa + " | docs examinados: " + p.executionStats.totalDocsExamined +
        " | devueltos: " + p.executionStats.nReturned + " | ms: " + p.executionStats.executionTimeMillis);
}
resumen("Con índice   ", db.pedidos.find({ cliente_id: "CLI-0001" }));
resumen("Sin índice   ", db.pedidos.find({ cliente_id: "CLI-0001" }).hint({ $natural: 1 }));
