/**
 * O IP de quem usa o sistema, para a auditoria. Na Netlify, só este cabeçalho é
 * garantido: `x-forwarded-for` é de uso interno dela, e o navegador pode enviar o
 * seu. Fica de reserva para o desenvolvimento e outra hospedagem.
 */
export function ipDoCliente(cabecalhos: Pick<Headers, 'get'>): string | null {
  return (
    cabecalhos.get('x-nf-client-connection-ip')?.trim() ||
    cabecalhos.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    null
  )
}
