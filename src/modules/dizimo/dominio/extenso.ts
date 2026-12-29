const ATE_19 =
  'zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove'.split(
    ' ',
  )
const DEZENAS = '  vinte trinta quarenta cinquenta sessenta setenta oitenta noventa'.split(' ')
const CENTENAS =
  ' cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos'.split(
    ' ',
  )

function ate999(n: number): string {
  if (n === 100) return 'cem'
  const partes: string[] = []
  if (n >= 100) partes.push(CENTENAS[Math.floor(n / 100)]!)
  const resto = n % 100
  if (resto >= 20) {
    partes.push(DEZENAS[Math.floor(resto / 10)]!)
    if (resto % 10) partes.push(ATE_19[resto % 10]!)
  } else if (resto) partes.push(ATE_19[resto]!)
  return partes.join(' e ')
}

function inteiro(n: number): string {
  const milhoes = Math.floor(n / 1_000_000)
  const milhares = Math.floor((n % 1_000_000) / 1000)
  const unidades = n % 1000
  const grupos: { valor: number; texto: string }[] = []
  if (milhoes) {
    grupos.push({
      valor: milhoes,
      texto: `${ate999(milhoes)} ${milhoes === 1 ? 'milhão' : 'milhões'}`,
    })
  }
  if (milhares) {
    grupos.push({ valor: milhares, texto: milhares === 1 ? 'mil' : `${ate999(milhares)} mil` })
  }
  if (unidades) grupos.push({ valor: unidades, texto: ate999(unidades) })

  // "mil e cem", "mil e vinte", mas "mil duzentos e trinta".
  return grupos
    .map(({ valor, texto }, i) => {
      if (i === 0) return texto
      const ultimo = i === grupos.length - 1
      return `${ultimo && (valor < 100 || valor % 100 === 0) ? ' e ' : ' '}${texto}`
    })
    .join('')
}

/** Valor por extenso para o recibo. Até 999 milhões. */
export function porExtenso(valor: number): string {
  const total = Math.round(valor * 100)
  if (!Number.isFinite(valor) || total <= 0 || total >= 100_000_000_000) {
    throw new RangeError('porExtenso: valor fora do intervalo.')
  }
  const reais = Math.floor(total / 100)
  const centavos = total % 100
  const partes: string[] = []
  if (reais) {
    const de = reais % 1_000_000 === 0 ? 'de ' : ''
    partes.push(`${inteiro(reais)} ${de}${reais === 1 ? 'real' : 'reais'}`)
  }
  if (centavos) partes.push(`${ate999(centavos)} ${centavos === 1 ? 'centavo' : 'centavos'}`)
  return partes.join(' e ')
}
