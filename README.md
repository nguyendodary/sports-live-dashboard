# Sports Dashboard — Real-time Live Commentary Platform

A high-performance real-time sports dashboard built with Node.js, WebSockets, and PostgreSQL. Designed to handle high-frequency live commentary updates with minimal latency.

![Tests](https://img.shields.io/badge/tests-58%2F58%20passing-brightgreen)
![Docker](https://img.shields.io/badge/Docker-ready-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)

## Features

- **Real-time Updates**: WebSocket-powered instant commentary broadcast to all connected clients
- **High Performance**: Handles 1000+ commentary events with efficient broadcasting
- **Production-Ready**: Rate limiting, error handling, graceful shutdown
- **PostgreSQL + Drizzle ORM**: Type-safe database operations
- **Zod Validation**: Schema validation for all inputs
- **Comprehensive Tests**: 58 automated tests covering API, WebSocket, and validation
- **Docker Support**: One-command deployment with docker-compose

## Tech Stack

| Layer | Technology |
|-------|------------|
| Runtime | Node.js 22 |
| API | Express.js |
| Database | PostgreSQL 18 + Drizzle ORM |
| Real-time | ws (native WebSocket) |
| Validation | Zod |
| Testing | Vitest + Supertest |
| Container | Docker + docker-compose |

## Quick Start

### Option 1: Docker (Recommended)

```bash
# 1. Clone & navigate to project
cd sports-dashboard

# 2. Start all services (PostgreSQL + App + pgAdmin)
docker-compose up -d --build

# 3. Verify services are running
docker-compose ps

# 4. Access the dashboard
open http://localhost:3000
```

### Option 2: Local Development

```bash
# Prerequisites: Node.js 22+ && PostgreSQL 18+

# 1. Clone & navigate to project
cd sports-dashboard

# 2. Install dependencies
npm install

# 3. Create database
# (PostgreSQL must be running)
createdb sports_dashboard

# 4. Create tables
psql -d sports_dashboard -c "
CREATE TABLE matches (
  id SERIAL PRIMARY KEY,
  home_team TEXT NOT NULL,
  away_team TEXT NOT NULL,
  score TEXT NOT NULL DEFAULT '0 - 0',
  status TEXT NOT NULL DEFAULT 'live',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE commentaries (
  id SERIAL PRIMARY KEY,
  match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  timestamp TIMESTAMP NOT NULL DEFAULT NOW()
);"

# 5. Seed sample data
npm run seed

# 6. Start development server
npm run dev
```

## Project Structure

```
sports-dashboard/
├── src/
│   ├── server.ts          # Entry point (HTTP + WebSocket server)
│   ├── app.ts            # Express routes & middleware
│   ├── websocket.ts      # WebSocket server & broadcast logic
│   ├── db/
│   │   ├── schema.ts     # Drizzle schema (matches, commentaries)
│   │   ├── index.ts      # PostgreSQL connection pool
│   │   └── seed.ts       # Sample data seeder
│   ├── middleware/
│   │   └── rateLimiter.ts # Sliding window rate limiter
│   ├── validation/
│   │   └── schemas.ts    # Zod validation schemas
│   ├── public/
│   │   └── index.html   # Frontend UI
│   └── __tests__/
│       ├── schemas.test.ts    # Zod validation tests
│       ├── api.test.ts        # REST API integration tests
│       └── websocket.test.ts  # WebSocket tests
├── Dockerfile            # Multi-stage build
├── docker-compose.yml   # PostgreSQL + App + pgAdmin
├── vitest.config.ts     # Test configuration
├── drizzle.config.ts    # Drizzle Kit configuration
├── tsconfig.json
├── package.json
└── README.md
```

## API Endpoints

### GET /matches

Returns all matches ordered by ID.

```bash
curl http://localhost:3000/matches
```

Response:
```json
[
  {
    "id": 14,
    "homeTeam": "Arsenal",
    "awayTeam": "Man City",
    "score": "2 - 2",
    "status": "live",
    "createdAt": "2026-03-27T14:58:18.948Z"
  }
]
```

### POST /matches

Create a new match.

```bash
curl -X POST http://localhost:3000/matches \
  -H "Content-Type: application/json" \
  -d '{"homeTeam": "Liverpool", "awayTeam": "Chelsea"}'
```

### POST /matches/:id/commentary

Add commentary to a match. This triggers a WebSocket broadcast to all connected clients.

```bash
curl -X POST http://localhost:3000/matches/14/commentary \
  -H "Content-Type: application/json" \
  -d '{"content": "GOAL! Saka scores from close range!"}'
```

### WebSocket

Connect to receive real-time commentary updates.

```bash
# Using wscat (npm install -g wscat)
wscat -c ws://localhost:3000
```

Server sends welcome message on connect:
```json
{"type":"connected","message":"Welcome to the Sports Dashboard"}
```

When commentary is added, all clients receive:
```json
{
  "type": "commentary",
  "data": {
    "id": 2450,
    "matchId": 14,
    "content": "GOAL!",
    "timestamp": "2026-03-27T15:48:00.189Z",
    "match": { "id": 14, "homeTeam": "Arsenal", "awayTeam": "Man City", ... }
  }
}
```

## Docker Commands

### Start all services

```bash
docker-compose up -d
```

### View logs

```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f app
docker-compose logs -f postgres
```

### Stop all services

```bash
docker-compose down
```

### Rebuild and start

```bash
docker-compose up -d --build
```

### Seed data in Docker

```bash
# Run seed script inside app container
docker-compose exec app npm run seed
```

### Access PostgreSQL

```bash
# Direct via docker
docker-compose exec postgres psql -U postgres -d sports_dashboard

# Via pgAdmin (http://localhost:5050)
# Login: admin@local.dev / admin
```

### Remove all data

```bash
docker-compose down -v
```

## Testing

### Run all tests

```bash
npm test
```

### Run tests in watch mode

```bash
npm run test:watch
```

### Test coverage

```bash
npx vitest --coverage
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | 3000 | HTTP server port |
| `NODE_ENV` | development | Environment mode |
| `DB_HOST` | localhost | PostgreSQL host |
| `DB_PORT` | 5432 | PostgreSQL port |
| `DB_USER` | postgres | Database user |
| `DB_PASSWORD` | postgres | Database password |
| `DB_NAME` | sports_dashboard | Database name |

## Rate Limiting

- **Limit**: 100 requests per 60 seconds per IP
- **Excess**: Returns `429 Too Many Requests`
- **Reset**: Window slides per request

## Security Features

- SQL injection prevention via Drizzle ORM parameterized queries
- Input validation via Zod schemas
- Rate limiting to prevent DDoS
- Non-root Docker user (uid 1001)
- Health checks for container orchestration

## Performance

- Connection pool: 20 PostgreSQL connections
- WebSocket broadcast: O(n) where n = connected clients
- Each broadcast wrapped in try-catch (one client failure won't break others)
- Static file serving for frontend

## Troubleshooting

### PostgreSQL connection refused

```bash
# Check if PostgreSQL is running
docker-compose ps

# Check logs
docker-compose logs postgres

# Ensure database is created
docker-compose exec postgres psql -U postgres -c "CREATE DATABASE sports_dashboard;"
```

### Port already in use

```bash
# Check what's using port 3000
netstat -ano | findstr :3000

# Stop the process or change PORT in .env
```

### WebSocket connection fails

```bash
# Check app logs
docker-compose logs app

# Verify health check
curl http://localhost:3000/matches
```

### Container exits immediately

```bash
# Check logs
docker-compose logs app

# Common causes: DATABASE_URL wrong, port conflict
```

## License

MIT
