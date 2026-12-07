# Seven8 API

API backend da plataforma **Seven8** — app de coreografia para professoras de dança.

📋 **[Acessar documentação das rotas](https://seven8-api.vercel.app/docs)**

---

## Equipe

| Papel | Nome |
|---|---|
| Desenvolvimento | João Paulo Pugialli da Silva Souza |
| UX/UI | Antônio Alves |

---

## Sobre o projeto

API REST da plataforma Seven8, construída com Fastify 5 e Prisma 7 sobre PostgreSQL serverless (Neon). Permite que professoras criem conta, salvem coreografias com música, vídeo e documentos, e compartilhem um link público para que alunas vejam sua posição em cada formação.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Fastify 5 (TypeScript) |
| Validação | Zod + `fastify-type-provider-zod` |
| ORM | Prisma 7 |
| Banco de dados | PostgreSQL (Neon) |
| Autenticação | JWT (`@fastify/jwt`) |
| Hash de senha | Argon2 |
| Storage de arquivos | Cloudinary |
| Runtime | Node.js 22+ |
| Package manager | pnpm |

---

## Requisitos

- Node.js 22+
- pnpm

---

## Variáveis de ambiente

Crie um arquivo `.env.local` na raiz (veja `.env.example` para o template):

```env
# Banco de dados (Neon PostgreSQL)
DATABASE_URL=
DATABASE_URL_UNPOOLED=

# JWT
JWT_SECRET=
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Cloudinary
CLOUDINARY_URL=cloudinary://<api_key>:<api_secret>@<cloud_name>

# Servidor
PORT=1234
FRONTEND_URL=http://localhost:3001
```

> **Por que dois DATABASE_URL?** O Neon usa connection pooling (PgBouncer). O Prisma precisa da URL direta (`UNPOOLED`) para rodar migrations; a pooled é usada pela aplicação em execução.

---

## Deploy (Vercel)

O `vercel.json` já roteia todas as requisições para `api/index.ts`, que inicializa o app Fastify como função serverless e reutiliza a instância entre warm starts.

Configure as variáveis de ambiente no painel da Vercel (**Settings → Environment Variables**):

- `DATABASE_URL`
- `DATABASE_URL_UNPOOLED`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `JWT_REFRESH_EXPIRES_IN`
- `CLOUDINARY_URL`
- `FRONTEND_URL`

---

## Instalação e uso

```bash
# Instalar dependências
pnpm install

# Gerar cliente Prisma
pnpm db:generate

# Aplicar schema no banco (desenvolvimento)
pnpm db:push

# Rodar migrations (produção)
pnpm db:migrate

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

### Autenticação

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/signup` | Criar conta (`nome`, `email`, `senha`) |
| POST | `/auth/login` | Login — retorna `accessToken` + `refreshToken` |
| POST | `/auth/refresh` | Renovar access token via `refreshToken` |
| POST | `/auth/logout` | Invalidar refresh token |

### Coreografias

Requerem `Authorization: Bearer <accessToken>`.

| Método | Rota | Descrição |
|---|---|---|
| GET | `/coreografias` | Listar coreografias da professora logada |
| POST | `/coreografias` | Criar nova coreografia |
| GET | `/coreografias/:id` | Buscar coreografia por ID |
| PATCH | `/coreografias/:id` | Atualizar coreografia |
| DELETE | `/coreografias/:id` | Apagar coreografia |

### Arquivos

Requerem `Authorization: Bearer <accessToken>`. Envio via `multipart/form-data`.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/coreografias/:id/musica` | Upload de música |
| POST | `/coreografias/:id/video` | Upload de vídeo |
| POST | `/coreografias/:id/documento` | Upload de documento |

### Vista da aluna (pública)

| Método | Rota | Descrição |
|---|---|---|
| POST | `/coreografias/:id/link` | Gerar link público para compartilhar |
| GET | `/links/:linkId` | Dados públicos da coreografia para a aluna |

---

## Versionamento

Este projeto segue o padrão **Semantic Versioning (semver)**: `MAJOR.MINOR.PATCH`

- **MAJOR** — mudanças que quebram compatibilidade
- **MINOR** — novas funcionalidades sem quebrar o que existe
- **PATCH** — correções de bugs e ajustes menores

> Para o histórico completo de alterações, consulte o [CHANGELOG.md](./CHANGELOG.md).
