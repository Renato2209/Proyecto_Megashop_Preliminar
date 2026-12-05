#!/bin/sh
# Megashop - Medición simple de latencia en Redis (usar después de redis/01_carga.redis)
# Uso: docker exec -i megashop-redis sh < redis/03_latencia.sh
# Se compara con mongo/04_latencia.js. Los tiempos dependen de la máquina: pega tus resultados en el README.
redis-benchmark -q -n 10000 -c 1 GET pedido:PED-00002:estado
redis-benchmark -q -n 10000 -c 1 HGETALL cliente:CLI-0001
