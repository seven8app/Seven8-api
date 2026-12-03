# Seven8 API

API backend da plataforma **Seven8**.

📋 **[Acessar documentação das rotas](https://seven8-api.vercel.app/docs)**

---

## Equipe

| Papel | Nome |
|---|---|
| Desenvolvimento | João Paulo Pugialli da Silva Souza |

---

## Sobre o projeto

API REST da plataforma Seven8, construída com Fastify 5 e Prisma 7 sobre PostgreSQL serverless (Neon).

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Fastify 5 (TypeScript) |
| ORM | Prisma 7 |
| Banco de dados | PostgreSQL (Neon) |
| Runtime | Node.js 22+ |
| Package manager | pnpm |

---

## Requisitos

- Node.js 22+
- pnpm

---

## Variáveis de ambiente

Crie um arquivo `.env.local` na raiz com as seguintes variáveis:

```env
# Banco de dados (Neon PostgreSQL)
DATABASE_URL=

# Servidor
PORT=1234
FRONTEND_URL=http://localhost:3001
```

---

## Deploy (Vercel)

Configure as variáveis de ambiente no painel da Vercel (**Settings → Environment Variables**):

- `DATABASE_URL`
- `FRONTEND_URL`

---

## Instalação e uso

```bash
# Instalar dependências
pnpm install

# Gerar cliente Prisma
pnpm db:generate

# Aplicar schema no banco
pnpm db:push

# Rodar em desenvolvimento (hot reload)
pnpm dev

# Build de produção
pnpm build
pnpm start

# Abrir Prisma Studio
pnpm db:studio
```

---

## Endpoints

### Utilitários

| Método | Rota | Descrição |
|---|---|---|
| GET | `/health` | Verifica se a API está no ar |

---

## Versionamento

Este projeto segue o padrão **Semantic Versioning (semver)**: `MAJOR.MINOR.PATCH`

- **MAJOR** — mudanças que quebram compatibilidade
- **MINOR** — novas funcionalidades sem quebrar o que existe
- **PATCH** — correções de bugs e ajustes menores

> Para o histórico completo de alterações, consulte o [CHANGELOG.md](./CHANGELOG.md).
