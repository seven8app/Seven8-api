# Changelog

## [Não publicado] - migração do editor do Coreo, etapa 2

### Added
- `PUT /coreografias/:id` — cria ou atualiza com o id que o editor gerou no aparelho, conferindo a versão (`mexidaEmBase`, obrigatório: `null` quando ela nunca subiu). Repetir o mesmo envio não duplica. Recusa com `409` (`motivo`: `mudou`, `apagada` ou `id-em-uso`) e devolve a versão da conta
- `POST /coreografias/:id/musica/assinatura` — assina o envio da música direto do navegador ao Cloudinary (pasta da professora, nome com o id da coreografia), sem passar o arquivo pela função da Vercel
- `scripts/teste-da-guarda.mjs` — 9 testes contra a Api no ar (contas com prefixo `coreo-teste-`)
- `scripts/apagar-contas-de-teste.ts` — apaga as contas `coreo-teste-*`, as coreografias e as músicas delas

### Changed
- `PATCH /coreografias/:id` aceita `mexidaEmBase` (opcional): com ele, a gravação em cima de versão velha é recusada com `409`. Sem ele, grava como antes. Aceita também `musicaUrl`, só da pasta da professora no Cloudinary
- A conferência e a gravação são uma operação só no banco (`updateMany` com a data no `where`): dois aparelhos gravando ao mesmo tempo não passam os dois

---

# Changelog

## [0.2.3] - 2026-12-04

### Fixed
- `pnpm.overrides`: `content-disposition` fixado em `0.5.4` — `@fastify/static@10` usa `require()` para carregá-lo, mas a v3 é ESM-only, causando `ERR_REQUIRE_ESM` no runtime do Vercel
- `api/index.ts`: removido campo `detalhe` do response de erro (evita leak de stack trace em produção); `console.error` mantido para logs internos do Vercel

---

## [0.2.2] - 2026-12-03

### Fixed
- `vercel.json`: removido `buildCommand: "prisma generate"` — o `postinstall` já executa o generate; o `buildCommand` falhava com exit 127 porque `prisma` não está no PATH da shell do Vercel

---

## [0.2.1] - 2026-12-03

### Fixed
- `api/index.ts` criado — handler serverless para Vercel; reutiliza a instância Fastify entre warm starts
- `vercel.json` criado — roteia todas as requisições para `api/index.ts`
- `src/app.ts` extraído — `buildApp()` separa configuração do `listen()`, compartilhado entre dev e serverless
- `tsconfig.json`: `rootDir` ajustado para `.` e `api/` incluído no `include`
- `.claude/`, `.agents/`, `.windsurf/` e `skills-lock.json` adicionados ao `.gitignore`

---

## [0.2.0] - 2026-12-03

### Added
- Autenticação JWT: signup, login, refresh token e logout
- Hash de senha com Argon2
- CRUD completo de coreografias por usuário autenticado
- Upload de música, vídeo e documento via Cloudinary (`POST /coreografias/:id/musica|video|documento`)
- Geração de link público por coreografia (`POST /coreografias/:id/link`)
- Endpoint público `GET /links/:linkId` para a vista da aluna
- Schema Prisma: `Usuario`, `RefreshToken`, `Coreografia`
- Validação e documentação automática com Zod + `fastify-type-provider-zod`
- Plugin `autenticar` via decorator do Fastify — reutilizado em todas as rotas protegidas

---

## [0.1.1] - 2026-12-03

### Added
- `@fastify/swagger` e `@fastify/swagger-ui` — documentação disponível em `/docs`
- Rota `/health` com schema Zod documentado

### Fixed
- `prisma generate` adicionado ao `build` script — corrige erro de tipo `PrismaClient` no build da Vercel
- `url` removido do `datasource` no `schema.prisma` — Prisma 7 exige que a URL fique em `prisma.config.ts`

---

## [0.1.0] - 2026-12-03

### Added
- Setup do projeto: Fastify 5, Prisma 7, TypeScript, pnpm
- `@fastify/cors` configurado com suporte a `FRONTEND_URL`
- Adaptador Neon (`@prisma/adapter-neon`) para PostgreSQL serverless
- `prisma.config.ts` com configuração do adapter
- Scripts de desenvolvimento, build e banco de dados (`db:generate`, `db:push`, `db:migrate`, `db:studio`)
