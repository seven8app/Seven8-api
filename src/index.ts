import Fastify from 'fastify'
import cors from '@fastify/cors'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'

const app = Fastify({ logger: true })

await app.register(cors, {
  origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
})

await app.register(swagger, {
  openapi: {
    info: {
      title: 'Seven8 API',
      description: 'Documentação da API do Seven8',
      version: '0.1.0',
    },
  },
})

await app.register(swaggerUi, {
  routePrefix: '/docs',
})

app.get('/health', {
  schema: {
    tags: ['Health'],
    summary: 'Health check',
    response: {
      200: {
        type: 'object',
        properties: {
          status: { type: 'string' },
        },
      },
    },
  },
  handler: async () => ({ status: 'ok' }),
})

const port = Number(process.env.PORT) || 1234

try {
  await app.listen({ port, host: '0.0.0.0' })
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
