export interface DadosDaParoquia {
  /** Até duas chaves PIX, na ordem em que a mesa mostra. */
  pix: string[]
  whatsapp: string
  secretariaRegistra: boolean
  /** Embaixo do nome da paróquia, em todo recibo. */
  reciboCabecalho: string
  /** No fim do recibo: um versículo, por exemplo. */
  reciboMensagem: string
  /** O mês em que o Dízimo passou a ser registrado aqui, no dia 1 (DIZ-003-R01). */
  inicioDoUso: string | null
}

export interface ResultadoParoquia {
  erro?: string
}

export const LIMITE_PIX = 140
export const LIMITE_WHATSAPP = 30
/** Os mesmos do banco (0008). */
export const LIMITE_CABECALHO = 200
export const LIMITE_MENSAGEM = 300
