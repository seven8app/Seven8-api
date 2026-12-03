import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'

export const linksRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/:linkId', {
    schema: {
      tags: ['Links'],
      summary: 'Vista pública da coreografia (aluna)',
      params: z.object({ linkId: z.string() }),
      response: {
        200: z.object({
          nome: z.string(),
          turma: z.string(),
          coreoJson: z.string(),
          musicaUrl: z.string().nullable(),
          videoUrl: z.string().nullable(),
        }),
        404: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const coreo = await prisma.coreografia.findUnique({
        where: { linkId: req.params.linkId },
        select: { nome: true, turma: true, coreoJson: true, musicaUrl: true, videoUrl: true },
      })
      if (!coreo) return reply.code(404).send({ erro: 'Link não encontrado' })
      return coreo
    },
  })
}
