import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { nanoid } from 'nanoid'
import { prisma } from '../lib/prisma.js'
import { cloudinary } from '../lib/cloudinary.js'

const CoreografiaSchema = z.object({
  id: z.string(),
  nome: z.string(),
  local: z.string(),
  turma: z.string(),
  musicaUrl: z.string().nullable(),
  videoUrl: z.string().nullable(),
  documentoUrl: z.string().nullable(),
  linkId: z.string().nullable(),
  criadaEm: z.date(),
  mexidaEm: z.date(),
})

export const coreografiasRoutes: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.autenticar)

  app.get('/', {
    schema: {
      tags: ['Coreografias'],
      summary: 'Listar coreografias da professora',
      response: { 200: z.array(CoreografiaSchema) },
    },
    handler: async (req) => {
      return prisma.coreografia.findMany({
        where: { usuarioId: req.user.sub },
        orderBy: { mexidaEm: 'desc' },
        select: {
          id: true, nome: true, local: true, turma: true,
          musicaUrl: true, videoUrl: true, documentoUrl: true,
          linkId: true, criadaEm: true, mexidaEm: true,
        },
      })
    },
  })

  app.post('/', {
    schema: {
      tags: ['Coreografias'],
      summary: 'Criar coreografia',
      body: z.object({
        nome: z.string().min(1),
        local: z.string().default(''),
        turma: z.string().default(''),
        coreoJson: z.string(),
      }),
      response: { 201: CoreografiaSchema },
    },
    handler: async (req, reply) => {
      const coreo = await prisma.coreografia.create({
        data: { ...req.body, usuarioId: req.user.sub },
      })
      return reply.code(201).send(coreo)
    },
  })

  app.get('/:id', {
    schema: {
      tags: ['Coreografias'],
      summary: 'Buscar coreografia por ID',
      params: z.object({ id: z.string() }),
      response: {
        200: CoreografiaSchema.extend({ coreoJson: z.string() }),
        404: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const coreo = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!coreo) return reply.code(404).send({ erro: 'Coreografia não encontrada' })
      return coreo
    },
  })

  app.patch('/:id', {
    schema: {
      tags: ['Coreografias'],
      summary: 'Atualizar coreografia',
      params: z.object({ id: z.string() }),
      body: z.object({
        nome: z.string().min(1).optional(),
        local: z.string().optional(),
        turma: z.string().optional(),
        coreoJson: z.string().optional(),
      }),
      response: {
        200: CoreografiaSchema,
        404: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const existe = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!existe) return reply.code(404).send({ erro: 'Coreografia não encontrada' })

      const coreo = await prisma.coreografia.update({
        where: { id: req.params.id },
        data: req.body,
      })
      return coreo
    },
  })

  app.delete('/:id', {
    schema: {
      tags: ['Coreografias'],
      summary: 'Apagar coreografia',
      params: z.object({ id: z.string() }),
      response: {
        200: z.object({ ok: z.boolean() }),
        404: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const existe = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!existe) return reply.code(404).send({ erro: 'Coreografia não encontrada' })

      await prisma.coreografia.delete({ where: { id: req.params.id } })
      return { ok: true }
    },
  })

  // --- uploads Cloudinary ---

  const uploadRoute = (campo: 'musicaUrl' | 'videoUrl' | 'documentoUrl', pasta: string) =>
    async (req: any, reply: any) => {
      const existe = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!existe) return reply.code(404).send({ erro: 'Coreografia não encontrada' })

      const data = await req.file()
      if (!data) return reply.code(400).send({ erro: 'Arquivo não enviado' })

      const buffer = await data.toBuffer()

      const resultado = await new Promise<{ secure_url: string }>((resolve, reject) => {
        cloudinary.uploader.upload_stream(
          { folder: `seven8/${pasta}/${req.user.sub}`, resource_type: 'auto' },
          (err, res) => (err ? reject(err) : resolve(res as { secure_url: string })),
        ).end(buffer)
      })

      const coreo = await prisma.coreografia.update({
        where: { id: req.params.id },
        data: { [campo]: resultado.secure_url },
      })

      return coreo
    }

  app.post('/:id/musica', {
    schema: { tags: ['Arquivos'], summary: 'Upload de música', params: z.object({ id: z.string() }) },
    handler: uploadRoute('musicaUrl', 'musicas'),
  })

  app.post('/:id/video', {
    schema: { tags: ['Arquivos'], summary: 'Upload de vídeo', params: z.object({ id: z.string() }) },
    handler: uploadRoute('videoUrl', 'videos'),
  })

  app.post('/:id/documento', {
    schema: { tags: ['Arquivos'], summary: 'Upload de documento', params: z.object({ id: z.string() }) },
    handler: uploadRoute('documentoUrl', 'documentos'),
  })

  // --- link público ---

  app.post('/:id/link', {
    schema: {
      tags: ['Links'],
      summary: 'Gerar link público para a aluna',
      params: z.object({ id: z.string() }),
      response: {
        200: z.object({ linkId: z.string(), url: z.string() }),
        404: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const existe = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!existe) return reply.code(404).send({ erro: 'Coreografia não encontrada' })

      const linkId = existe.linkId ?? nanoid(10)

      await prisma.coreografia.update({
        where: { id: req.params.id },
        data: { linkId },
      })

      const baseUrl = process.env.FRONTEND_URL ?? 'http://localhost:3001'
      return { linkId, url: `${baseUrl}/c/${linkId}` }
    },
  })
}
