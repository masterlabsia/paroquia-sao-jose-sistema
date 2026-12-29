const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

/** Para argumento de server action: vem do navegador, e o tipo não vale nada. */
export const ehUuid = (valor: unknown): valor is string =>
  typeof valor === 'string' && UUID.test(valor)
