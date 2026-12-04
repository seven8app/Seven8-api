# Seven8 API — Contexto do projeto

> Leia este arquivo para entrar em contexto rapidamente em qualquer sessão.

## O que é

API backend da plataforma **Seven8** (nome de trabalho: Coreo) — app para professoras de dança montarem e revisarem formações coreográficas.

**Motor viral:** professora compartilha link → aluna abre no browser sem instalar nada → vê onde fica em cada formação.

**Produto:** Antônio (design/PO) + João (dev).

---

## Arquitetura geral

| Camada | Tech | Detalhe |
|---|---|---|
| App nativo | Expo (iOS + Android) | Editor local-first, funciona offline sem login — inegociável |
| Vista da aluna | Web (TypeScript + Canvas) | Reutiliza `src/core/` do repo coreo |
| **Backend (este repo)** | Fastify 5 + Prisma 7 + Neon | Autenticação, storage e links públicos |

**Repositório frontend/produto:** https://github.com/seven8app/coreo (commit estável: `f06724c`, branch `master`)

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Fastify 5 (TypeScript) |
| Validação | Zod + `fastify-type-provider-zod` |
| ORM | Prisma 7 |
| Banco | PostgreSQL — Neon (serverless) |
| Autenticação | JWT access token (15m) + refresh token (7d) |
| Hash de senha | Argon2 |
| Storage de arquivos | Cloudinary |
| Deploy | Vercel (função serverless em `api/index.ts`) |
| Package manager | pnpm |

---

## Estrutura de rotas

| Escopo | Rotas | Auth |
|---|---|---|
| Utilitários | `GET /health` | — |
| Auth | `POST /auth/signup` `POST /auth/login` `POST /auth/refresh` `POST /auth/logout` | — |
| Coreografias | `GET /coreografias` `POST /coreografias` `GET/PATCH/DELETE /coreografias/:id` | Bearer JWT |
| Uploads | `POST /coreografias/:id/musica\|video\|documento` | Bearer JWT |
| Link público | `POST /coreografias/:id/link` `GET /links/:linkId` | Geração: JWT / Vista: pública |

Documentação interativa: https://seven8-api.vercel.app/docs

---

## Estrutura de arquivos

```
src/
  app.ts              — buildApp() compartilhado entre dev e serverless
  index.ts            — entry point local (pnpm dev)
  plugins/
    auth.ts           — JWT plugin + decorator autenticar
  routes/
    auth.ts           — signup, login, refresh, logout
    coreografias.ts   — CRUD + uploads Cloudinary + geração de link
    links.ts          — vista pública da aluna
  lib/
    prisma.ts         — PrismaClient com adapter Neon
    cloudinary.ts     — SDK Cloudinary (auto-config via CLOUDINARY_URL)
api/
  index.ts            — handler serverless Vercel (reutiliza instância Fastify)
prisma/
  schema.prisma       — models: Usuario, RefreshToken, Coreografia
prisma.config.ts      — datasource com DATABASE_URL_UNPOOLED (Prisma 7)
vercel.json           — roteia tudo para api/index.ts
```

---

## Variáveis de ambiente

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Neon pooled (app em execução) |
| `DATABASE_URL_UNPOOLED` | Neon direto (migrations/Prisma config) |
| `JWT_SECRET` | Assinar tokens JWT |
| `JWT_EXPIRES_IN` | Expiração do access token (ex: `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | Expiração do refresh token (ex: `7d`) |
| `CLOUDINARY_URL` | `cloudinary://<key>:<secret>@<cloud>` |
| `FRONTEND_URL` | CORS origin permitida |

---

## Gotchas conhecidos

- **Prisma 7**: não aceita `url` no `schema.prisma`; a URL fica em `prisma.config.ts`
- **pnpm no Vercel**: requer `shamefully-hoist=true` no `.npmrc` para evitar problemas de symlink
- **`content-disposition`**: fixado em `0.5.4` via `pnpm.overrides` — `@fastify/static@10` usa `require()` mas a v3 é ESM-only
- **argon2**: módulo nativo; listado em `pnpm.onlyBuiltDependencies` para ser compilado no ambiente correto
- **Serverless handler**: `api/index.ts` mantém a instância Fastify entre warm starts via variável de módulo

---

## Decisões de escopo (V1 vs V2+)

**V1 (este repo):** professora cria conta, salva coreografias, faz upload de mídia, gera link público para a aluna ver sua posição.

**Fora da V1:** colaboração entre professoras, exportar vídeo, app da aluna, analytics.
