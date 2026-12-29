const FORMATO = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 1234.5 → "1.234,50", sem o "R$": quem o escreve é `Valor` ou `reais`. */
export const numeroBr = (valor: number) => FORMATO.format(valor)
// Espaço que não quebra: o "R$" não fica sozinho no fim da linha.
export const reais = (valor: number) =>
  `${valor < 0 ? '-' : ''}R$\u00a0${numeroBr(Math.abs(valor))}`

const MAXIMO = 1_000_000

/**
 * O que a pessoa digitou, em reais. "1.234" é mil duzentos e trinta e quatro;
 * "50.5" é do teclado numérico. O que deixa dúvida devolve `null`, porque valor
 * adivinhado errado só aparece no fechamento.
 */
export function lerValor(texto: string): number | null {
  const limpo = texto.replace(/^\s*R\$/i, '').replace(/\s/g, '')
  const comMilhar = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(limpo)
  if (!comMilhar && !/^\d+([.,]\d{1,2})?$/.test(limpo)) return null
  const valor = Number(
    comMilhar ? limpo.replace(/\./g, '').replace(',', '.') : limpo.replace(',', '.'),
  )
  return valor <= MAXIMO ? valor : null
}
