// Megashop - Esquema (validadores JSON Schema/BSON) e índices
// Uso: mongosh 01_esquema_indices.js
use("megashop");
db.dropDatabase();

db.createCollection("clientes", { validator: { $jsonSchema: {
  bsonType: "object", required: ["_id","nombre","apellido","email","telefono","direccion"],
  properties: {
    _id: { bsonType: "string", pattern: "^CLI-[0-9]{4}$" },
    nombre: { bsonType: "string" }, apellido: { bsonType: "string" },
    email: { bsonType: "string" }, telefono: { bsonType: "string" },
    direccion: { bsonType: "object", required: ["distrito","calle"] },
    fecha_registro: { bsonType: "date" }, puntos: { bsonType: "number", minimum: 0 }, activo: { bsonType: "bool" } } } } });

db.createCollection("productos", { validator: { $jsonSchema: {
  bsonType: "object", required: ["_id","nombre","categoria","precio","stock"],
  properties: { _id: { bsonType: "string" }, precio: { bsonType: "number", minimum: 0 }, stock: { bsonType: "number", minimum: 0 } } } } });

db.createCollection("pedidos", { validator: { $jsonSchema: {
  bsonType: "object", required: ["_id","cliente_id","fecha_pedido","estado_actual","items","total"],
  properties: {
    _id: { bsonType: "string", pattern: "^PED-[0-9]{5}$" },
    cliente_id: { bsonType: "string" }, fecha_pedido: { bsonType: "date" },
    estado_actual: { enum: ["pendiente","confirmado","en_preparacion","en_camino","entregado","cancelado"] },
    items: { bsonType: "array", minItems: 1, items: { bsonType: "object", required: ["producto_id","cantidad","precio_unit","subtotal"] } },
    total: { bsonType: "number", minimum: 0 } } } } });

// Índices alineados con las consultas del negocio
db.clientes.createIndex({ email: 1 }, { unique: true });
db.clientes.createIndex({ "direccion.distrito": 1 });
db.pedidos.createIndex({ cliente_id: 1, fecha_pedido: -1 });   // historial por cliente
db.pedidos.createIndex({ fecha_pedido: 1 });                    // consultas por rango de fechas
db.pedidos.createIndex({ estado_actual: 1 });                   // tablero de pedidos por estado
db.productos.createIndex({ categoria: 1 });
print("Esquema e índices creados.");
