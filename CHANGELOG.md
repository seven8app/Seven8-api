# Changelog

## [0.1.1] - 2026-12-03

### Added
- `@fastify/swagger` e `@fastify/swagger-ui` — documentação disponível em `/docs`
- Rota `/health` com schema documentado

### Fixed
- `prisma generate` adicionado ao `build` script — corrige erro de tipo `PrismaClient` no build da Vercel
- `url = env("DATABASE_URL")` adicionado ao datasource do schema Prisma

---

## [0.1.0] - 2026-12-03

### Added
- Setup do projeto: Fastify 5, Prisma 7, TypeScript, pnpm
- `@fastify/cors` configurado com suporte a `FRONTEND_URL`
- Adaptador Neon (`@prisma/adapter-neon`) para PostgreSQL serverless
- `prisma.config.ts` com configuração do adapter
- Scripts de desenvolvimento, build e banco de dados (`db:generate`, `db:push`, `db:migrate`, `db:studio`)
