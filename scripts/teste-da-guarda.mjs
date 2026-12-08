/*
 * O TESTE DA GUARDA DO EDITOR NA API (migração do Coreo, etapa 2).
 *
 * Roda contra a Api no ar (padrão http://localhost:5694, `API=...` para outra) e contra o banco dela. Cada rodada cria
 * duas contas com o prefixo `coreo-teste-` no e-mail, que `scripts/apagar-contas-de-teste.ts` apaga (com as coreografias
 * e as músicas delas). Nada daqui toca em conta que não seja de teste.
 *
 *   node --test scripts/teste-da-guarda.mjs
 */
import { test, after } from 'node:test'
import assert from 'node:assert/strict'

const API = process.env.API ?? 'http://localhost:5694'
const rodada = Date.now().toString(36)
const json = (r) => r.json()

async function conta(sufixo) {
  const email = `coreo-teste-${rodada}-${sufixo}@exemplo.test`
  const senha = `senha-de-teste-${rodada}`
  const c = await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: `Teste ${sufixo}`, email, senha }) })
  assert.equal(c.status, 201, 'a conta de teste nasce')
  const l = await json(await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, senha }) }))
  const pedir = (metodo, caminho, corpo) =>
    fetch(`${API}${caminho}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${l.accessToken}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
      body: corpo ? JSON.stringify(corpo) : undefined,
    })
  return { email, pedir }
}

const doc = (nome, n) => JSON.stringify({ versao: 2, coreografia: { id: 'x', nome, formacoes: n } })

const a = await conta('a')
const b = await conta('b')
const id = `c-teste-${rodada}`

after(() => console.log(`\ncontas desta rodada: ${a.email}, ${b.email} (apagar: pnpm tsx --env-file=.env.local scripts/apagar-contas-de-teste.ts)`))

let m1, m2
test('criar com o id do editor (nunca subiu: base null) e repetir não duplica', async () => {
  const r = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 1), mexidaEmBase: null })
  assert.equal(r.status, 201)
  const c = await r.json()
  assert.equal(c.id, id)
  m1 = c.mexidaEm
  const de_novo = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 1), mexidaEmBase: null })
  assert.equal(de_novo.status, 200, 'a mesma subida, repetida (a resposta tinha se perdido), não é conflito')
  assert.equal((await de_novo.json()).mexidaEm, m1, 'e não regrava')
  const lista = await (await a.pedir('GET', '/coreografias')).json()
  assert.equal(lista.filter((x) => x.id === id).length, 1, 'uma só na lista')
})

test('atualizar em cima da versão certa grava, e a data anda', async () => {
  const r = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 2), mexidaEmBase: m1 })
  assert.equal(r.status, 200)
  m2 = (await r.json()).mexidaEm
  assert.ok(new Date(m2) > new Date(m1), `a data anda (${m1} → ${m2})`)
})

test('gravar em cima de versão velha é recusado, e a resposta traz a versão da conta', async () => {
  const r = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 99), mexidaEmBase: m1 })
  assert.equal(r.status, 409)
  const c = await r.json()
  assert.equal(c.motivo, 'mudou')
  assert.equal(c.coreoJson, doc('Valsa', 2), 'a versão da conta vem junto')
  assert.equal(c.mexidaEm, m2)
  const lida = await (await a.pedir('GET', `/coreografias/${id}`)).json()
  assert.equal(lida.coreoJson, doc('Valsa', 2), 'e nada foi apagado')
})

test('a base nula com outra versão na conta também é conflito (não grava por cima)', async () => {
  const r = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 7), mexidaEmBase: null })
  assert.equal(r.status, 409)
  assert.equal((await r.json()).motivo, 'mudou')
})

test('dois aparelhos gravando no mesmo instante, em cima da mesma versão: só um passa', async () => {
  const [r1, r2] = await Promise.all([
    a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('celular', 3), mexidaEmBase: m2 }),
    a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('computador', 3), mexidaEmBase: m2 }),
  ])
  assert.deepEqual([r1.status, r2.status].sort(), [200, 409])
  const venceu = r1.status === 200 ? doc('celular', 3) : doc('computador', 3)
  const lida = await (await a.pedir('GET', `/coreografias/${id}`)).json()
  assert.equal(lida.coreoJson, venceu, 'a conta tem a do que passou')
  m2 = lida.mexidaEm
})

test('o PATCH de antes continua (sem base grava; com base velha recusa)', async () => {
  const sem = await a.pedir('PATCH', `/coreografias/${id}`, { turma: 'Infantil' })
  assert.equal(sem.status, 200)
  const novo = (await sem.json()).mexidaEm
  const velha = await a.pedir('PATCH', `/coreografias/${id}`, { turma: 'Juvenil', mexidaEmBase: m2 })
  assert.equal(velha.status, 409)
  const certa = await a.pedir('PATCH', `/coreografias/${id}`, { turma: 'Juvenil', mexidaEmBase: novo })
  assert.equal(certa.status, 200)
  m2 = (await certa.json()).mexidaEm
})

test('o id de outra conta não é gravado nem lido', async () => {
  const r = await b.pedir('PUT', `/coreografias/${id}`, { nome: 'Intrusa', coreoJson: doc('Intrusa', 1), mexidaEmBase: null })
  assert.equal(r.status, 409)
  const c = await r.json()
  assert.equal(c.motivo, 'id-em-uso')
  assert.equal(c.coreoJson, null, 'nada da outra conta vaza')
  assert.equal((await b.pedir('GET', `/coreografias/${id}`)).status, 404)
})

test('a música: a Api assina, o arquivo vai direto ao Cloudinary, e só um endereço desta conta é gravado', async () => {
  const s = await a.pedir('POST', `/coreografias/${id}/musica/assinatura`)
  assert.equal(s.status, 200)
  const { url, campos } = await s.json()
  assert.match(url, /^https:\/\/api\.cloudinary\.com\/v1_1\/[^/]+\/video\/upload$/)
  /* um WAV de 0,1 s de silêncio */
  const n = 800
  const wav = Buffer.alloc(44 + n * 2)
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(8000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40)
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.append(k, v)
  f.append('file', new Blob([wav], { type: 'audio/wav' }), 'silencio.wav')
  const enviado = await fetch(url, { method: 'POST', body: f })
  const e = await enviado.json()
  assert.equal(enviado.status, 200, `o Cloudinary aceita o envio assinado: ${JSON.stringify(e).slice(0, 200)}`)
  const antes = (await (await a.pedir('GET', `/coreografias/${id}`)).json()).mexidaEm
  const g = await a.pedir('PATCH', `/coreografias/${id}`, { musicaUrl: e.secure_url })
  assert.equal(g.status, 200)
  const gravada = await g.json()
  assert.equal(gravada.musicaUrl, e.secure_url)
  assert.equal(gravada.mexidaEm, antes, 'só o endereço da música não é versão nova (o outro aparelho não vê conflito)')
  /* e quem tinha a versão de antes ainda grava em cima dela */
  const depois = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 8), mexidaEmBase: antes })
  assert.equal(depois.status, 200)
  m2 = (await depois.json()).mexidaEm
  const outra = await a.pedir('PATCH', `/coreografias/${id}`, { musicaUrl: 'https://exemplo.test/musica.mp3' })
  assert.equal(outra.status, 400, 'um endereço de fora não é gravado')
  /* a assinatura não serve para outra pasta: o Cloudinary recusa se um campo assinado muda */
  const f2 = new FormData()
  for (const [k, v] of Object.entries({ ...campos, folder: 'seven8/musicas/outra-conta' })) f2.append(k, v)
  f2.append('file', new Blob([wav], { type: 'audio/wav' }), 'silencio.wav')
  assert.notEqual((await fetch(url, { method: 'POST', body: f2 })).status, 200, 'trocar a pasta invalida a assinatura')
})

test('apagada em outro aparelho: gravar com base é recusado como "apagada", e não ressuscita sozinha', async () => {
  assert.equal((await a.pedir('DELETE', `/coreografias/${id}`)).status, 200)
  const r = await a.pedir('PUT', `/coreografias/${id}`, { nome: 'Valsa', coreoJson: doc('Valsa', 5), mexidaEmBase: m2 })
  assert.equal(r.status, 409)
  assert.equal((await r.json()).motivo, 'apagada')
  assert.equal((await a.pedir('GET', `/coreografias/${id}`)).status, 404)
})
