import type { IncomingMessage, ServerResponse } from 'node:http'
import { buildApp } from '../src/app.js'
import type { FastifyInstance } from 'fastify'

let app: FastifyInstance | null = null

async function getApp(): Promise<FastifyInstance> {
  if (app) return app
  app = await buildApp()
  await app.ready()
  return app
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const fastify = await getApp()
    fastify.server.emit('request', req, res)
  } catch (err) {
    console.error('[seven8] falha ao inicializar app:', err)
    res.writeHead(500, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ erro: 'Erro interno do servidor', detalhe: String(err) }))
    app = null
  }
}
