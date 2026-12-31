export const FORMAS = ['dinheiro', 'debito', 'credito', 'pix'] as const
export type Forma = (typeof FORMAS)[number]

export const ROTULO_FORMA: Record<Forma, string> = {
  dinheiro: 'Dinheiro',
  debito: 'Cartão de débito',
  credito: 'Cartão de crédito',
  pix: 'PIX',
}

/** As siglas que a Pastoral já usa no papel (M10). */
export const SIGLA_FORMA: Record<Forma, string> = {
  dinheiro: 'DH',
  debito: 'CD',
  credito: 'CC',
  pix: 'PIX',
}

export function formaPelaSigla(texto: string): Forma | null {
  const sigla = texto.trim().toUpperCase()
  return FORMAS.find((forma) => SIGLA_FORMA[forma] === sigla) ?? null
}

export const fraseDeContribuicoes = (quantas: number) =>
  quantas === 1 ? '1 contribuição' : `${quantas} contribuições`

/** "10x PIX". Sem a quantidade, em extrato de antes dela, só o nome. */
export const formaComQuantas = (forma: Forma, quantas?: number) =>
  quantas === undefined ? ROTULO_FORMA[forma] : `${quantas}x ${ROTULO_FORMA[forma]}`

/** Estornada não conta. As quatro somam o número de contribuições. */
export function quantasPorForma(
  contribuicoes: readonly { forma: Forma; estornadoEm: string | null }[],
): Record<Forma, number> {
  const quantas = { dinheiro: 0, debito: 0, credito: 0, pix: 0 }
  for (const { forma, estornadoEm } of contribuicoes) {
    if (estornadoEm === null) quantas[forma] += 1
  }
  return quantas
}

// Dinheiro é somado em centavos: em ponto flutuante, 0,1 + 0,2 não fecha caixa.
export const emCentavos = (valor: number) => Math.round(valor * 100)

export function totaisPorForma(
  contribuicoes: readonly { forma: Forma; valor: number; estornadoEm: string | null }[],
): Record<Forma, number> & { total: number } {
  const totais = { dinheiro: 0, debito: 0, credito: 0, pix: 0, total: 0 }
  for (const { forma, valor, estornadoEm } of contribuicoes) {
    if (estornadoEm !== null) continue
    totais[forma] += emCentavos(valor)
    totais.total += emCentavos(valor)
  }
  for (const chave of [...FORMAS, 'total'] as const) totais[chave] /= 100
  return totais
}

export type Contado = Partial<Record<'dinheiro' | 'debito' | 'credito', number | null>>

/**
 * Contado menos registrado, só onde não bate (M24). Cartão não informado não é
 * diferença: o relatório da máquina é opcional. Espelha `fn_lote_regras`.
 */
export function diferencas(registrado: Record<Forma, number>, contado: Contado) {
  return (['dinheiro', 'debito', 'credito'] as const).flatMap((forma) => {
    const valor = contado[forma]
    if (valor === null || valor === undefined) return []
    const centavos = emCentavos(valor) - emCentavos(registrado[forma])
    return centavos === 0 ? [] : [{ forma, diferenca: centavos / 100 }]
  })
}
