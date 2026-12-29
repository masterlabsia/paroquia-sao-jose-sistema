import 'server-only'

import { createHash } from 'node:crypto'

import { normalizarNome, semAcento } from '@/modules/pessoas/dominio/nome'
import { lerTelefone } from '@/modules/pessoas/dominio/telefone'

// SDD 001, seção 11. Só leitura de texto: quem fala com o banco é o script.

export interface LinhaBase {
  nome: string
  telefoneOriginal: string
}

/** O banco recusa nome de uma letra. Fica fora, e alguém inscreve à mão. */
export const NOME_INCOMPLETO = 'nome_incompleto'

export interface LinhaImportacao extends LinhaBase {
  chave: string
  telefone: string | null
  pendencias: string[]
}

/**
 * Lê o texto copiado do painel antigo. Depois do primeiro título em negrito, as
 * linhas de texto são nomes; a que começa com "·" é o telefone do nome acima; a
 * que começa com data é o valor do mês, que não se importa.
 */
export function lerBase(conteudo: string): { linhas: LinhaBase[]; esperado: number | null } {
  const linhas: LinhaBase[] = []
  let lista = false
  for (const bruta of conteudo.split('\n')) {
    const linha = bruta.replace(/\\$/, '').trim()
    if (linha.startsWith('**')) {
      lista = true
    } else if (lista && linha.startsWith('·')) {
      const ultima = linhas.at(-1)
      if (!ultima || ultima.telefoneOriginal) throw new Error('Telefone sem nome acima.')
      ultima.telefoneOriginal = linha.slice(1).trim()
    } else if (lista && linha && !/^\d{2}\/\d{2}\/\d{4}/.test(linha)) {
      linhas.push({ nome: linha, telefoneOriginal: '' })
    }
  }
  // "2 de 924 dizimistas": o próprio painel diz quantos são.
  const total = /^\d+ de (\d+) /m.exec(conteudo)
  return { linhas, esperado: total ? Number(total[1]) : null }
}

/** Uma letra trocada, a mais ou a menos. */
function quaseIgual(a: string, b: string): boolean {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 8) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  let f = 0
  while (f < Math.min(a.length, b.length) - i && a[a.length - 1 - f] === b[b.length - 1 - f]) f++
  return Math.max(a.length, b.length) - i - f <= 1
}

export function prepararImportacao(linhas: readonly LinhaBase[]): LinhaImportacao[] {
  const nomes = linhas.map((l) => semAcento(l.nome).replace(/[^a-z0-9]/g, ''))
  const vistas = new Map<string, number>()

  return linhas
    .map((linha, i) => {
      const { telefone, situacao } = lerTelefone(linha.telefoneOriginal)
      const pendencias = situacao === 'ok' ? [] : [situacao as string]
      if (nomes.some((outro, j) => j !== i && quaseIgual(nomes[i]!, outro))) {
        pendencias.push('possivel_repetido')
      }
      const nome = normalizarNome(linha.nome)
      if (nome.length < 2) pendencias.push(NOME_INCOMPLETO)
      // A ordem de ocorrência entra na chave: duas linhas idênticas são duas
      // pessoas até alguém conferir.
      const base = `${nomes[i]}|${linha.telefoneOriginal.replace(/\D/g, '')}`
      const vez = (vistas.get(base) ?? 0) + 1
      vistas.set(base, vez)
      const chave = createHash('sha256').update(`${base}|${vez}`).digest('hex')
      return { ...linha, nome, telefone, pendencias, chave }
    })
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
