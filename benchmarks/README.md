# Benchmarks

## Cómo ejecutar

```bash
cd benchmarks
./run.sh
```

## Escenarios

- `single_seat.js`: 1000 usuarios compiten por 1 asiento.
- `many_seats.js`: rampa de tráfico sobre 500 asientos.
- `verify.py`: valida invariantes directamente en PostgreSQL.

## Resultados esperados

| Estrategia | Ventas (esperado) | p95 | p99 | Req/s |
|---|---|---|---|---|
| naive | >1 (bug) | … | … | … |
| pessimistic | 1 | … | … | … |
| optimistic | 1 | … | … | … |
| redis_hold | 1 | … | … | … |

Rellena la tabla con tus mediciones reales y anota el hardware usado.
