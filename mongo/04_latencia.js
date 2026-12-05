// Megashop - Medición simple de latencia en MongoDB (mongosh megashop 04_latencia.js)
// Se compara con redis/03_latencia.sh. Los tiempos dependen de la máquina: pega tus resultados en el README.
use("megashop");
const N = 1000;

function medir(etiqueta, fn) {
  const t0 = Date.now();
  for (let i = 0; i < N; i++) fn(i);
  const ms = Date.now() - t0;
  print(etiqueta + ": " + N + " lecturas en " + ms + " ms -> " + (ms / N).toFixed(3) + " ms por lectura");
}

medir("MongoDB findOne por _id (PED-00002)        ", () => db.pedidos.findOne({ _id: "PED-00002" }));
medir("MongoDB find por cliente_id (con índice)   ", () => db.pedidos.find({ cliente_id: "CLI-0001" }).toArray());
medir("MongoDB find por cliente_id (sin índice)   ", () => db.pedidos.find({ cliente_id: "CLI-0001" }).hint({ $natural: 1 }).toArray());
