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

/** A resposta da gravação recusada: por quê, e a versão que está na conta (para o aparelho não precisar pedir de novo). */
const ConflitoSchema = z.object({
  motivo: z.enum(['mudou', 'apagada', 'id-em-uso']),
  mexidaEm: z.date().nullable(),
  nome: z.string().nullable(),
  coreoJson: z.string().nullable(),
})

const conflitoDe = (c: { mexidaEm: Date; nome: string; coreoJson: string }) => ({
  motivo: 'mudou' as const,
  mexidaEm: c.mexidaEm,
  nome: c.nome,
  coreoJson: c.coreoJson,
})

/**
 * Grava só se a coreografia ainda está na versão `base`. A conferência e a gravação são UMA operação no banco (o `where`
 * do `updateMany` leva a data): dois aparelhos gravando ao mesmo tempo não passam os dois pela conferência.
 */
async function gravarSeNaoMudou(
  id: string,
  usuarioId: string,
  base: Date,
  dados: { nome?: string; local?: string; turma?: string; coreoJson?: string; musicaUrl?: string | null },
) {
  const r = await prisma.coreografia.updateMany({ where: { id, usuarioId, mexidaEm: base }, data: dados })
  if (r.count === 1) {
    const coreo = await prisma.coreografia.findUniqueOrThrow({ where: { id } })
    return { ok: true as const, coreo }
  }
  const atual = await prisma.coreografia.findFirst({ where: { id, usuarioId } })
  return {
    ok: false as const,
    conflito: atual ? conflitoDe(atual) : { motivo: 'apagada' as const, mexidaEm: null, nome: null, coreoJson: null },
  }
}

/** A música que o navegador enviou é desta conta: veio do nosso Cloudinary, na pasta da professora. */
function musicaDaConta(url: string, usuarioId: string): boolean {
  const nuvem = cloudinary.config().cloud_name
  return !!nuvem && url.startsWith(`https://res.cloudinary.com/${nuvem}/`) && url.includes(`/seven8/musicas/${usuarioId}/`)
}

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
        /* a música que o navegador já enviou ao Cloudinary com a assinatura (`POST /:id/musica/assinatura`) */
        musicaUrl: z.string().url().nullable().optional(),
        /* a conferência de versão (opcional, para o editor de antes continuar como está): a data da última mudança que
           quem grava viu. Se a coreografia mudou depois dela, a gravação é recusada com 409, em vez de apagar a outra */
        mexidaEmBase: z.string().datetime().optional(),
      }),
      response: {
        200: CoreografiaSchema,
        400: z.object({ erro: z.string() }),
        404: z.object({ erro: z.string() }),
        409: ConflitoSchema,
      },
    },
    handler: async (req, reply) => {
      const { mexidaEmBase, ...dados } = req.body
      const existe = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!existe) return reply.code(404).send({ erro: 'Coreografia não encontrada' })
      if (dados.musicaUrl && !musicaDaConta(dados.musicaUrl, req.user.sub)) {
        return reply.code(400).send({ erro: 'A música não é desta conta' })
      }

      if (mexidaEmBase) {
        const r = await gravarSeNaoMudou(req.params.id, req.user.sub, new Date(mexidaEmBase), dados)
        if (!r.ok) return reply.code(409).send(r.conflito)
        return r.coreo
      }

      /* SÓ O ENDEREÇO DA MÚSICA não é versão nova da coreografia: o documento não mudou (a música já estava nele, pelo
         nome). Se a data andasse, o outro aparelho veria a coreografia "mudada em outro aparelho" e faria uma cópia sem
         motivo. A data fica a de antes (o Prisma usa a data dada em vez de carimbar a de agora) */
      const soMusica = Object.keys(dados).length > 0 && Object.keys(dados).every((k) => k === 'musicaUrl')
      const coreo = await prisma.coreografia.update({
        where: { id: req.params.id },
        data: soMusica ? { ...dados, mexidaEm: existe.mexidaEm } : dados,
      })
      return coreo
    },
  })

  /*
   * GRAVAR COM O ID DO EDITOR (migração do Coreo, etapa 2). O editor cria a coreografia no aparelho, com o id dele, e só
   * depois ela sobe: o mesmo pedido cria ou atualiza, e repeti-lo (a rede caiu antes da resposta) não duplica nada.
   *
   * A CONFERÊNCIA DE VERSÃO é obrigatória aqui: `mexidaEmBase` é a data da última versão que o aparelho recebeu da conta
   * (`null` quando ela nunca subiu). Se a conta mudou depois disso, a gravação é recusada com 409 e a resposta traz a
   * versão da conta, para o aparelho guardar as mudanças dele numa cópia (decisão do Antônio, 07/dez/2026) em vez de
   * apagar o trabalho do outro aparelho.
   */
  app.put('/:id', {
    schema: {
      tags: ['Coreografias'],
      summary: 'Criar ou atualizar coreografia com o id do editor, conferindo a versão',
      params: z.object({ id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) }),
      body: z.object({
        nome: z.string().min(1),
        local: z.string().default(''),
        turma: z.string().default(''),
        coreoJson: z.string(),
        mexidaEmBase: z.string().datetime().nullable(),
      }),
      response: {
        200: CoreografiaSchema,
        201: CoreografiaSchema,
        409: ConflitoSchema,
      },
    },
    handler: async (req, reply) => {
      const { mexidaEmBase, ...dados } = req.body
      const id = req.params.id
      const atual = await prisma.coreografia.findUnique({ where: { id } })

      if (!atual) {
        /* nunca subiu: nasce na conta. Já tinha subido e não está mais: foi apagada em outro aparelho */
        if (mexidaEmBase !== null) return reply.code(409).send({ motivo: 'apagada' as const, mexidaEm: null, nome: null, coreoJson: null })
        try {
          const coreo = await prisma.coreografia.create({ data: { ...dados, id, usuarioId: req.user.sub } })
          return reply.code(201).send(coreo)
        } catch {
          /* outro pedido com o mesmo id chegou primeiro (a mesma subida, repetida): confere de novo */
          const outra = await prisma.coreografia.findUnique({ where: { id } })
          if (outra && outra.usuarioId === req.user.sub && outra.coreoJson === dados.coreoJson) return outra
          return reply.code(409).send(outra && outra.usuarioId === req.user.sub ? conflitoDe(outra) : { motivo: 'id-em-uso' as const, mexidaEm: null, nome: null, coreoJson: null })
        }
      }
      if (atual.usuarioId !== req.user.sub) return reply.code(409).send({ motivo: 'id-em-uso' as const, mexidaEm: null, nome: null, coreoJson: null })

      if (mexidaEmBase === null) {
        /* o aparelho acha que ela nunca subiu, e ela está na conta: a subida anterior chegou e a resposta se perdeu (igual:
           nada a fazer), ou é outra versão (conflito) */
        if (atual.coreoJson === dados.coreoJson) return atual
        return reply.code(409).send(conflitoDe(atual))
      }
      const r = await gravarSeNaoMudou(id, req.user.sub, new Date(mexidaEmBase), dados)
      if (!r.ok) return reply.code(409).send(r.conflito)
      return r.coreo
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

  /*
   * A MÚSICA VAI DIRETO DO NAVEGADOR AO CLOUDINARY (migração do Coreo, etapa 2; João: "Pode enviar direto sim"). O envio de
   * antes (`POST /:id/musica`, abaixo) passa o arquivo inteiro pela função da Vercel, que tem teto de tamanho por pedido.
   * Aqui a Api só assina: devolve o endereço e os campos que o navegador manda junto com o arquivo. A pasta é a da
   * professora, e o nome leva o id da coreografia, então a assinatura não serve para gravar em outro lugar. Depois do
   * envio, o navegador grava o endereço com `PATCH /:id { musicaUrl }`, que confere que a música é desta conta.
   */
  app.post('/:id/musica/assinatura', {
    schema: {
      tags: ['Arquivos'],
      summary: 'Assinatura para enviar a música direto ao Cloudinary',
      params: z.object({ id: z.string() }),
      response: {
        200: z.object({ url: z.string(), campos: z.record(z.string(), z.string()) }),
        404: z.object({ erro: z.string() }),
        500: z.object({ erro: z.string() }),
      },
    },
    handler: async (req, reply) => {
      const existe = await prisma.coreografia.findFirst({
        where: { id: req.params.id, usuarioId: req.user.sub },
      })
      if (!existe) return reply.code(404).send({ erro: 'Coreografia não encontrada' })
      const { cloud_name: nuvem, api_key: chave, api_secret: segredo } = cloudinary.config()
      if (!nuvem || !chave || !segredo) return reply.code(500).send({ erro: 'Cloudinary sem configuração' })
      const assinados = {
        folder: `seven8/musicas/${req.user.sub}`,
        public_id: `${existe.id}-${Date.now().toString(36)}`,
        timestamp: String(Math.floor(Date.now() / 1000)),
      }
      const signature = cloudinary.utils.api_sign_request(assinados, segredo)
      /* (áudio no Cloudinary é do tipo "video") */
      return { url: `https://api.cloudinary.com/v1_1/${nuvem}/video/upload`, campos: { ...assinados, api_key: chave, signature } }
    },
  })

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
