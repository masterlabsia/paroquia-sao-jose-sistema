/** O dia de hoje na paróquia, `aaaa-mm-dd`. O servidor roda em UTC. */
export const hojeNaParoquia = (agora: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora)

/** "03/01/2027 às 08:40", no fuso da paróquia. */
export function dataHora(instante: string): string {
  const [data, hora] = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  })
    .format(new Date(instante))
    .split(/,?\s+/)
  return `${data} às ${hora}`
}

/** A hora de agora na paróquia, `hh:mm`. */
export const horaNaParoquia = (agora: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(agora)
