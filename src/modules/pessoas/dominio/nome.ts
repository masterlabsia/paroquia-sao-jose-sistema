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
