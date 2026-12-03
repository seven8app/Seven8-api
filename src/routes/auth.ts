import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import * as argon2 from 'argon2'
import { prisma } from '../lib/prisma.js'

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000

export const authRoutes: FastifyPluginAsyncZod = async (app) => {
  app.post('/signup', {
    schema: {
      tags: ['Auth'],
      summary: 'Criar conta',
      body: z.object({
        nome: z.string().min(1),
        email: z.string().email(),
        senha: z.string().min(8),
      }),
      response: {
        201: z.object({ id: z.string(), nome: z.string(), email: z.string() }),
        409: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const existe = await prisma.usuario.findUnique({ where: { email: req.body.email } })
      if (existe) return reply.code(409).send({ erro: 'E-mail já cadastrado' })

      const hash = await argon2.hash(req.body.senha)
      const usuario = await prisma.usuario.create({
        data: { nome: req.body.nome, email: req.body.email, senha: hash },
      })

      return reply.code(201).send({ id: usuario.id, nome: usuario.nome, email: usuario.email })
    },
  })

  app.post('/login', {
    schema: {
      tags: ['Auth'],
      summary: 'Login',
      body: z.object({
        email: z.string().email(),
        senha: z.string(),
      }),
      response: {
        200: z.object({ accessToken: z.string(), refreshToken: z.string() }),
        401: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const usuario = await prisma.usuario.findUnique({ where: { email: req.body.email } })
      if (!usuario) return reply.code(401).send({ erro: 'Credenciais inválidas' })

      const senhaOk = await argon2.verify(usuario.senha, req.body.senha)
      if (!senhaOk) return reply.code(401).send({ erro: 'Credenciais inválidas' })

      const accessToken = app.jwt.sign(
        { sub: usuario.id, email: usuario.email },
        { expiresIn: process.env.JWT_EXPIRES_IN ?? '15m' },
      )

      const refreshToken = app.jwt.sign(
        { sub: usuario.id, email: usuario.email },
        { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d' },
      )

      await prisma.refreshToken.create({
        data: {
          token: refreshToken,
          usuarioId: usuario.id,
          expiraEm: new Date(Date.now() + REFRESH_TTL_MS),
        },
      })

      return { accessToken, refreshToken }
    },
  })

  app.post('/refresh', {
    schema: {
      tags: ['Auth'],
      summary: 'Renovar access token',
      body: z.object({ refreshToken: z.string() }),
      response: {
        200: z.object({ accessToken: z.string() }),
        401: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const registro = await prisma.refreshToken.findUnique({
        where: { token: req.body.refreshToken },
        include: { usuario: true },
      })

      if (!registro || registro.expiraEm < new Date()) {
        return reply.code(401).send({ erro: 'Refresh token inválido ou expirado' })
      }

      const accessToken = app.jwt.sign(
        { sub: registro.usuario.id, email: registro.usuario.email },
        { expiresIn: process.env.JWT_EXPIRES_IN ?? '15m' },
      )

      return { accessToken }
    },
  })

  app.post('/logout', {
    schema: {
      tags: ['Auth'],
      summary: 'Logout — invalida o refresh token',
      body: z.object({ refreshToken: z.string() }),
      response: {
        200: z.object({ ok: z.boolean() }),
      },
    },
    handler: async (req) => {
      await prisma.refreshToken.deleteMany({ where: { token: req.body.refreshToken } })
      return { ok: true }
    },
  })
}
