import Fastify from 'fastify'
import cors from '@fastify/cors'
import multipart from '@fastify/multipart'
import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import { jsonSchemaTransform, serializerCompiler, validatorCompiler, type ZodTypeProvider } from 'fastify-type-provider-zod'
import { z } from 'zod'

import authPlugin from './plugins/auth.js'
import { authRoutes } from './routes/auth.js'
import { coreografiasRoutes } from './routes/coreografias.js'
import { linksRoutes } from './routes/links.js'

const app = Fastify({ logger: true }).withTypeProvider<ZodTypeProvider>()

app.setValidatorCompiler(validatorCompiler)
app.setSerializerCompiler(serializerCompiler)

await app.register(cors, {
  origin: process.env.FRONTEND_URL ?? 'http://localhost:3001',
})

await app.register(multipart)

await app.register(swagger, {
  openapi: {
    info: { title: 'Seven8 API', description: 'API da plataforma Seven8', version: '0.1.0' },
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  },
  transform: jsonSchemaTransform,
})

await app.register(swaggerUi, { routePrefix: '/docs' })

await app.register(authPlugin)

app.get('/health', {
  schema: {
    tags: ['Utilitários'],
    summary: 'Health check',
    response: { 200: z.object({ status: z.string() }) },
  },
  handler: async () => ({ status: 'ok' }),
})

await app.register(authRoutes, { prefix: '/auth' })
await app.register(coreografiasRoutes, { prefix: '/coreografias' })
await app.register(linksRoutes, { prefix: '/links' })

const port = Number(process.env.PORT) || 1234

try {
  await app.listen({ port, host: '0.0.0.0' })
} catch (err) {
  app.log.error(err)
  process.exit(1)
}
