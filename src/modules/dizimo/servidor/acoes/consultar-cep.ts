'use server'

import { exigirPapel } from '@/lib/auth/guards'

import type { Endereco } from '../../dominio/cadastro'
import { ESCREVEM_CADASTRO } from '../papeis'

/**
 * Sai do servidor e leva só o CEP: nem nome, nem número da casa, nem o IP de
 * quem digitou. Falhou ou demorou, devolve `null` e a pessoa escreve à mão.
 */
export async function consultarCep(cep: string): Promise<Endereco | null> {
  await exigirPapel(...ESCREVEM_CADASTRO)
  const digitos = typeof cep === 'string' ? cep.replace(/\D/g, '') : ''
  if (digitos.length !== 8) return null
  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${digitos}/json/`, {
      signal: AbortSignal.timeout(3000),
      cache: 'no-store',
    })
    if (!resposta.ok) return null
    const lido = (await resposta.json()) as Record<string, unknown>
    if (lido.erro) return null
    const texto = (chave: string, limite: number) =>
      typeof lido[chave] === 'string' ? lido[chave].slice(0, limite) : ''
    return {
      logradouro: texto('logradouro', 150),
      bairro: texto('bairro', 80),
      cidade: texto('localidade', 80),
      uf: texto('uf', 2),
    }
  } catch {
    return null
  }
}
