const POR_PAGINA = 50

/** `pagina` vem do endereço. A lista encolhe enquanto se trabalha: além do fim, a última. */
export function paginar<T>(itens: readonly T[], pagina: unknown) {
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA))
  const pedida = Number(pagina)
  const atual = Number.isInteger(pedida) ? Math.min(Math.max(pedida, 1), paginas) : 1
  return {
    itens: itens.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA),
    pagina: atual,
    paginas,
  }
}
