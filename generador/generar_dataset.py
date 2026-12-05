#!/usr/bin/env python3
"""Genera el dataset de prueba de Megashop (50 clientes, 40 productos, 200 pedidos = 290 documentos)
y produce los scripts mongo/02_datos.js y redis/01_carga.redis. Semilla fija => reproducible."""
import random, json, os, re
from datetime import datetime, timedelta

random.seed(2026)
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")

NOMBRES = ["Lucia","Carlos","Maria","Jose","Ana","Luis","Rosa","Jorge","Carmen","Pedro","Sofia","Miguel","Valeria","Diego","Camila","Andres","Daniela","Renato","Fiorella","Gustavo"]
APELLIDOS = ["Quispe","Huaman","Flores","Rojas","Mendoza","Vargas","Castro","Torres","Ramos","Chavez","Salazar","Paredes","Rios","Cardenas","Delgado"]
DISTRITOS = ["Miraflores","San Isidro","Surco","La Molina","San Borja","Barranco","Jesús María","Lince","Magdalena","Pueblo Libre"]
CALLES = ["Av. Larco","Av. Arequipa","Calle Los Pinos","Av. Javier Prado","Jr. Junín","Av. Brasil","Calle Las Begonias","Av. Benavides"]
CATALOGO = {
 "Bebidas":[("Agua mineral 625ml",2.5),("Gaseosa cola 1.5L",7.9),("Jugo de naranja 1L",6.5),("Cerveza lager 330ml",4.8),("Chicha morada 1L",6.0),("Té helado 500ml",3.5)],
 "Lácteos":[("Leche entera 1L",5.2),("Yogurt natural 1L",8.4),("Queso fresco 250g",9.9),("Mantequilla 200g",7.5),("Huevos x12",13.5),("Leche light 1L",5.6)],
 "Frutas y Verduras":[("Palta Hass kg",14.0),("Plátano de seda kg",4.5),("Tomate kg",5.0),("Cebolla roja kg",3.8),("Papa blanca kg",3.2),("Limón kg",6.5)],
 "Abarrotes":[("Arroz extra 5kg",24.9),("Aceite vegetal 1L",10.5),("Azúcar rubia 1kg",4.7),("Fideos spaghetti 500g",3.9),("Atún en aceite 170g",6.8),("Menestras lentejas 500g",6.2)],
 "Snacks":[("Papas fritas 150g",5.5),("Galletas de soda x6",3.0),("Chocolate 100g",6.9),("Maní salado 200g",5.8)],
 "Limpieza":[("Detergente 1kg",12.9),("Lejía 1L",4.5),("Papel higiénico x12",19.9),("Lavavajilla 750ml",8.9)],
 "Panadería":[("Pan francés x10",4.0),("Pan de molde",8.5),("Torta tres leches",32.0),("Croissant x4",12.0)],
}
ESTADOS = ["pendiente","confirmado","en_preparacion","en_camino","entregado"]
PAGOS = ["yape","plin","tarjeta","efectivo"]
f = lambda d: d.strftime("%Y-%m-%dT%H:%M:%SZ")

clientes, productos, pedidos = [], [], []
for i in range(1, 51):
    n, a = random.choice(NOMBRES), random.choice(APELLIDOS)
    clientes.append({"_id": f"CLI-{i:04d}", "nombre": n, "apellido": a,
        "email": f"{n.lower()}.{a.lower()}{i}@correo.pe",
        "telefono": f"9{random.randint(10000000,99999999)}",
        "direccion": {"distrito": random.choice(DISTRITOS), "calle": f"{random.choice(CALLES)} {random.randint(100,2500)}"},
        "fecha_registro": f(datetime(2026,1,1)+timedelta(days=random.randint(0,240))),
        "puntos": random.randint(0,500), "activo": random.random() > 0.08})
k = 1
for cat, lst in CATALOGO.items():
    for nom, pr in lst:
        productos.append({"_id": f"PRO-{k:03d}", "nombre": nom, "categoria": cat, "precio": pr, "stock": random.randint(20,400)}); k += 1
ini = datetime(2026,9,1)
for i in range(1, 201):
    c = random.choice(clientes)
    fecha = ini + timedelta(days=random.randint(0,85), hours=random.randint(8,21), minutes=random.randint(0,59))
    items, total = [], 0.0
    for p in random.sample(productos, random.randint(1,5)):
        q = random.randint(1,4); sub = round(p["precio"]*q, 2); total += sub
        items.append({"producto_id": p["_id"], "nombre": p["nombre"], "cantidad": q, "precio_unit": p["precio"], "subtotal": sub})
    final = "cancelado" if random.random() < 0.07 else random.choices(ESTADOS, weights=[4,4,4,6,82])[0]
    seq = ESTADOS[:ESTADOS.index(final)+1] if final != "cancelado" else ["pendiente","cancelado"]
    hist, t = [], fecha
    for e in seq:
        hist.append({"estado": e, "fecha": f(t)}); t += timedelta(minutes=random.randint(5,25))
    pedidos.append({"_id": f"PED-{i:05d}", "cliente_id": c["_id"], "fecha_pedido": f(fecha),
        "estado_actual": final, "items": items, "total": round(total + 5, 2), "costo_delivery": 5.0,
        "metodo_pago": random.choice(PAGOS), "distrito_entrega": c["direccion"]["distrito"], "historial_estados": hist})

def js(o):  # JSON -> literal mongosh con ISODate
    return re.sub(r'"(\d{4}-\d\d-\d\dT[\d:]+Z)"', r'ISODate("\1")', json.dumps(o, ensure_ascii=False))

with open(os.path.join(BASE,"mongo","02_datos.js"),"w",encoding="utf-8") as fh:
    fh.write('// Carga de datos de prueba Megashop (generado con generador/generar_dataset.py)\n// Uso: mongosh 02_datos.js   (ejecutar despues de 01_esquema_indices.js)\nuse("megashop");\n')
    for nombre, col in (("clientes",clientes),("productos",productos),("pedidos",pedidos)):
        fh.write(f'db.{nombre}.insertMany([\n' + ",\n".join("  "+js(d) for d in col) + "\n]);\n")
    fh.write('print("Clientes: " + db.clientes.countDocuments() + " | Productos: " + db.productos.countDocuments() + " | Pedidos: " + db.pedidos.countDocuments());\n')

L = ["FLUSHDB"]
for c in clientes:
    L.append(f'HSET cliente:{c["_id"]} nombre "{c["nombre"]} {c["apellido"]}" telefono {c["telefono"]} distrito "{c["direccion"]["distrito"]}" puntos {c["puntos"]} activo {1 if c["activo"] else 0}')
for p in pedidos:
    L.append(f'SET pedido:{p["_id"]}:estado {p["estado_actual"]}')
    if p["estado_actual"] not in ("entregado","cancelado"):
        L.append(f'SADD pedidos:activos {p["_id"]}')
ventas = {}
for p in pedidos:
    if p["estado_actual"] == "cancelado": continue
    for it in p["items"]: ventas[it["producto_id"]] = ventas.get(it["producto_id"],0)+it["cantidad"]
for pid, q in ventas.items(): L.append(f"ZADD ranking:productos {q} {pid}")
open(os.path.join(BASE,"redis","01_carga.redis"),"w",encoding="utf-8").write("\n".join(L)+"\n")
json.dump({"clientes":clientes,"productos":productos,"pedidos":pedidos}, open("/home/claude/dataset.json","w"), ensure_ascii=False)
print(len(clientes), len(productos), len(pedidos), "-> total", len(clientes)+len(productos)+len(pedidos), "| comandos redis:", len(L))
