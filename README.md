# SeatVault

![Node](https://img.shields.io/badge/Node.js-20-339933?style=for-the-badge&logo=node.js&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![k6](https://img.shields.io/badge/Benchmark-k6-7D64C8?style=for-the-badge&logo=grafana&logoColor=white)
![License](https://img.shields.io/badge/Licencia-MIT-green?style=for-the-badge)

Sistema de reserva de asientos para eventos con control de concurrencia. Implementa **cuatro estrategias de bloqueo de asiento** y las compara bajo carga extrema con k6: 1.000 usuarios simultáneos intentando comprar **el mismo asiento**.

El proyecto demuestra, con números reales, por qué una operación "leer y escribir" es insuficiente cuando hay concurrencia, y qué garantías aporta cada mecanismo de bloqueo.

## Tabla de contenidos

- [Resultados clave](#resultados-clave)
- [Arquitectura](#arquitectura)
- [Estrategias de bloqueo](#estrategias-de-bloqueo)
- [API](#api)
- [Instalación](#instalación)
- [Benchmark con k6](#benchmark-con-k6)
- [Interpretación](#interpretación)
- [Troubleshooting](#troubleshooting)
- [Estructura del repo](#estructura-del-repo)
- [Licencia](#licencia)

## Resultados clave

Con 1.000 usuarios concurrentes y un solo asiento libre:

| Estrategia | `seats_sold` | `seats_conflict` | p95 | Veredicto |
|---|---:|---:|---:|---|
| `naive` | **83** | 917 | 603.8 ms | **Bug de carrera**: 83 usuarios compraron el mismo asiento |
| `pessimistic` | 1 | 999 | 720.94 ms | Correcto: exclusividad estricta |
| `optimistic` | 1 | 999 | **310.68 ms** | Correcto y el más rápido |
| `redis_hold` | 1 | 999 | 418.17 ms | Correcto, con expiración automática |

**La conclusión en una línea:** `naive` permite 83 ventas del mismo asiento; las otras tres estrategias garantizan exactamente 1.

## Arquitectura

```mermaid
flowchart LR
  k6["k6<br/>1.000 usuarios"] --> app["API NestJS<br/>:3000"]
  app --> db[("PostgreSQL 16<br/>:5432")]
  app --> redis[("Redis 7<br/>:6379")]
```

- `app`: API NestJS en puerto 3000
- `db`: PostgreSQL en puerto 5432
- `redis`: Redis en puerto 6379

## Estrategias de bloqueo

El endpoint `POST /events/:eventId/seats/:seatId/hold?strategy=X` acepta cuatro estrategias:

| Estrategia | Mecanismo | Garantía |
|---|---|---|
| `naive` | Lectura-escritura sin lock | No garantiza exclusividad (bug de carrera, a propósito) |
| `pessimistic` | `SELECT ... FOR UPDATE` dentro de una transacción | Exclusividad estricta |
| `optimistic` | `UPDATE ... WHERE version = X` (optimistic locking) | Exclusividad vía versionado |
| `redis_hold` | `SETNX` con TTL en Redis | Exclusividad con expiración automática |

### Cómo se comportan

- **`naive`** lee la disponibilidad del asiento y escribe el hold en dos pasos sin sincronización. Con suficiente concurrencia, varios usuarios leen "libre" antes de que nadie escriba, y todos reservan. Es la implementación que el resto del proyecto corrige.
- **`pessimistic`** bloquea la fila del asiento con `FOR UPDATE` al inicio de la transacción. Es la garantía más fuerte, al costo de mayor latencia (p95 = 721 ms) por la contención sobre la misma fila.
- **`optimistic`** no bloquea nada al leer: intenta escribir condicionado a una versión y reintenta o falla si la versión cambió. Es el más rápido (p95 = 311 ms) porque evita esperas por lock, aunque su rendimiento degrada con más contención sobre el mismo registro.
- **`redis_hold`** hace `SETNX` con TTL en Redis, fuera de la base de datos. Es rápido y expira solo (`HOLD_TTL_SECONDS`), útil para holds temporales, pero la fuente de verdad definitiva sigue siendo Postgres.

## API

### Health check

```powershell
curl http://localhost:3000/health
```

Devuelve `{"ok":true}`.

### Crear evento

```powershell
POST /events
Content-Type: application/json

{
  "name": "Concierto",
  "seatCount": 50
}
```

### Reservar asiento

```powershell
POST /events/:eventId/seats/:seatId/hold?strategy=pessimistic
Content-Type: application/json
Idempotency-Key: <uuid>

{
  "userId": "user-1"
}
```

Respuestas:

- `201` con `holdId` y `token` si el asiento quedó reservado
- `409` si el asiento ya está ocupado

> La cabecera `Idempotency-Key` permite reintentos seguros: la misma clave devuelve el mismo resultado sin crear un segundo hold.

## Instalación

### Requisitos

- Docker Desktop
- Node.js 20+
- k6 (`winget install --id GrafanaLabs.k6 -e`)

### 1. Levantar el stack

```powershell
docker compose up -d
docker compose ps   # los tres contenedores deben estar "Up"
```

### 2. Variables de entorno

Crea un `.env` en la raíz:

```env
PORT=3000
DATABASE_URL=postgresql://app:app@localhost:5432/booking
REDIS_URL=redis://localhost:6379
JWT_SECRET=change-me
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
HOLD_TTL_SECONDS=10
```

### 3. Migraciones y seed

```powershell
docker compose exec app npx prisma migrate deploy
docker compose exec app npx prisma db seed
```

### 4. Verificar

```powershell
curl http://localhost:3000/health   # {"ok":true}
```

## Benchmark con k6

### Script

`benchmarks/scenarios/single_seat.js` lanza 1.000 usuarios simultáneos contra un solo asiento y cuenta cuántos lograron reservarlo (`201`) frente a cuántos fueron rechazados (`409`).

### Ejecutar

Desde la carpeta `benchmarks`:

```powershell
cd benchmarks

$env:STRATEGY="naive";       $env:SEAT="S40"; k6 run scenarios/single_seat.js
$env:STRATEGY="pessimistic"; $env:SEAT="S41"; k6 run scenarios/single_seat.js
$env:STRATEGY="optimistic";  $env:SEAT="S42"; k6 run scenarios/single_seat.js
$env:STRATEGY="redis_hold";  $env:SEAT="S44"; k6 run scenarios/single_seat.js
```

> **Importante:** usa un asiento distinto por corrida para que cada estrategia empiece con el asiento libre.

### Capturas

#### Docker Compose

![Docker Compose](docs/docker-compose.png)

#### Health check

![Health check](docs/health-check.png)

#### k6 — naive (bug de carrera)

![k6 naive](docs/k6-naive.png)

#### k6 — pessimistic (correcto)

![k6 pessimistic](docs/k6-pessimistic.png)

## Interpretación

- `naive` permite 83 ventas del mismo asiento: es el bug de carrera que el proyecto demuestra. Cada "venta" es una reserva que creyó ser la única.
- `pessimistic`, `optimistic` y `redis_hold` garantizan exactamente 1 venta y rechazan a los otros 999 con `409`.
- En latencia (p95), `optimistic` es el más rápido (310 ms), seguido de `redis_hold` (418 ms), `naive` (604 ms) y `pessimistic` (721 ms).
- Trade-off principal: `optimistic` gana en velocidad porque no espera locks, pero asume baja contención; `pessimistic` es el más lento porque serializa a todos los competidores sobre la misma fila, a cambio de la garantía más simple de razonar.

## Troubleshooting

### `ECONNREFUSED 127.0.0.1:3000`

- Verifica que Docker esté arriba: `docker compose ps`
- Verifica que la API responda: `curl http://localhost:3000/health`
- Si k6 corre dentro de Docker, usa `http://host.docker.internal:3000` en vez de `localhost`
- Si k6 corre local y sigue fallando, usa la IP de tu adaptador de red (ej. `http://192.168.0.43:3000`)

### `Cannot find module 'scenarios/single_seat.js'`

- Ejecuta k6 desde la carpeta `benchmarks`, no desde la raíz del repo
- O usa la ruta completa: `k6 run benchmarks\scenarios\single_seat.js`

### `events/undefined` en la URL

- Asegúrate de que `EVENT_ID` esté definido como variable de entorno o hardcodeado en el script

### Errores 500 en la app

- Revisa `docker compose logs app --tail 30`
- Causa probable: el pool de conexiones de Postgres (10 por defecto)

## Estructura del repo

```text
concurrent-seat-locker/
├── src/                       # Código NestJS
├── prisma/                    # Schema y migraciones
├── scripts/
│   └── race.js                # Benchmark en Node
├── benchmarks/
│   └── scenarios/
│       └── single_seat.js     # Benchmark k6
├── docs/                      # Capturas
├── docker-compose.yml
├── .env
└── README.md
```

## Licencia

Este proyecto se distribuye bajo la [Licencia MIT](https://github.com/darwinjcn/concurrent-seat-locker/blob/main/LICENSE), una de las licencias de código abierto más permisivas y utilizadas.

En términos prácticos, la licencia MIT te permite:

- **Usar** el software para cualquier propósito, personal o comercial.
- **Copiar, modificar y distribuir** el código, en original o en versiones derivadas.
- **Incorporarlo** en proyectos propios, incluso privativos, sin obligación de liberarlos.

El único requisito es conservar el aviso de copyright y el texto de la licencia en todas las copias o partes sustanciales del software. El software se proporciona "tal cual", **sin garantía de ningún tipo** y sus autores no se hacen responsables por daños derivados de su uso.

El texto completo está en el archivo [LICENSE](https://github.com/darwinjcn/concurrent-seat-locker/blob/main/LICENSE).