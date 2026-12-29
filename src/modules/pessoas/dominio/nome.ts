const MINUSCULAS = new Set(['da', 'das', 'de', 'do', 'dos', 'e', 'di', 'du'])

/** "MARIA DA SILVA" → "Maria da Silva". Nome já em caixa mista fica como está. */
export function normalizarNome(nome: string): string {
  const limpo = nome.trim().replace(/\s+/g, ' ')
  if (limpo !== limpo.toLocaleUpperCase('pt-BR')) return limpo
  return limpo
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((palavra, i) =>
      i > 0 && MINUSCULAS.has(palavra)
        ? palavra
        : palavra.replace(
            /(^|[-'’])(\p{L})/gu,
            (_, antes: string, letra: string) => antes + letra.toLocaleUpperCase('pt-BR'),
          ),
    )
    .join(' ')
}

/** Igual a `sem_acento()` do banco, que gera a coluna `nome_busca`. */
export const semAcento = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/**
 * As palavras de uma busca, prontas para `like`. O que não é letra nem número
 * vira `_` (um caractere qualquer): cobre "D'Ávila" e impede que `%` digitado
 * traga a base inteira.
 */
export const palavrasDeBusca = (texto: string): string[] =>
  semAcento(texto)
    .split(/\s+/)
    .map((palavra) => palavra.replace(/[^a-z0-9]/g, '_'))
    .filter((palavra) => /[a-z0-9]/.test(palavra))
    .slice(0, 8)
