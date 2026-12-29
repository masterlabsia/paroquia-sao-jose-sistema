export interface DadosDaParoquia {
  /** Até duas chaves PIX, na ordem em que a mesa mostra. */
  pix: string[]
  whatsapp: string
  secretariaRegistra: boolean
}

export interface ResultadoParoquia {
  erro?: string
}

export const LIMITE_PIX = 140
export const LIMITE_WHATSAPP = 30
