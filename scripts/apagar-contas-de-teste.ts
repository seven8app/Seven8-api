/*
 * APAGA AS CONTAS DE TESTE (migração do Coreo, etapa 2): toda conta cujo e-mail começa com `coreo-teste-`, com as
 * coreografias e os tokens dela (o banco apaga em cascata) e as músicas que ela enviou ao Cloudinary.
 *
 *   pnpm tsx --env-file=.env.local scripts/apagar-contas-de-teste.ts            mostra o que apagaria
 *   pnpm tsx --env-file=.env.local scripts/apagar-contas-de-teste.ts --apagar   apaga
 *
 * Só toca no prefixo de teste. Antes do alpha, o banco inteiro precisa ser limpo ou separado (plano da migração).
 */
import { prisma } from '../src/lib/prisma.js'
import { cloudinary } from '../src/lib/cloudinary.js'

const PREFIXO = 'coreo-teste-'
const apagar = process.argv.includes('--apagar')

const contas = await prisma.usuario.findMany({
  where: { email: { startsWith: PREFIXO } },
  select: { id: true, email: true, _count: { select: { coreografias: true } } },
})
console.log(`${contas.length} contas de teste (${PREFIXO}*):`)
for (const c of contas) console.log(`  ${c.email}  ${c._count.coreografias} coreografias`)

if (apagar && contas.length) {
  for (const c of contas) {
    if (!c.email.startsWith(PREFIXO)) throw new Error('conta fora do prefixo: ' + c.email)
    const r = await cloudinary.api.delete_resources_by_prefix(`seven8/musicas/${c.id}/`, { resource_type: 'video' }).catch((e: unknown) => ({ erro: String(e) }))
    const n = 'deleted' in r ? Object.keys(r.deleted).length : 0
    if (n) console.log(`  ${c.email}: ${n} músicas apagadas no Cloudinary`)
  }
  const r = await prisma.usuario.deleteMany({ where: { email: { startsWith: PREFIXO } } })
  console.log(`apagadas: ${r.count} contas (e, em cascata, as coreografias e os tokens delas)`)
} else if (contas.length) {
  console.log('(nada apagado: rode com --apagar)')
}
await prisma.$disconnect()
