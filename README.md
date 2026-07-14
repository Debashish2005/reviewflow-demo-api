# ReviewFlow Demo API

A deliberately small order-management API used as a controlled benchmark for
ReviewFlow AI. The `main` branch contains the correct implementation. Separate
benchmark branches will introduce one reviewable defect each and become GitHub
pull requests.

## Features

- Product listing, search and creation
- Authenticated user profile
- Transactional order creation and stock updates
- Ownership-protected order deletion
- Asynchronous payment processing
- Parameterized SQL queries
- Automated API tests

The project uses SQLite through `better-sqlite3`, Express, Supertest and the
Node test runner. Authentication is intentionally represented by an
`x-user-id` header because authentication itself is outside the benchmark's
scope.

## Run locally

```bash
npm install
npm test
npm start
```

The API listens on `http://localhost:3000`.

Example request:

```bash
curl -H "x-user-id: 1" http://localhost:3000/users/me
```

## Docker

```bash
docker build -t reviewflow-demo-api .
docker run --rm -p 3000:3000 reviewflow-demo-api
```

## Benchmark design

Each benchmark branch must:

1. Start from the clean `main` branch.
2. Introduce exactly one controlled problem.
3. Use a normal feature-oriented pull-request title that does not reveal the
   problem.
4. Remain unmerged so ReviewFlow can analyze it repeatedly.

Expected findings belong in the ReviewFlow evaluation fixtures, not in pull
request descriptions or in content sent to the language model.
