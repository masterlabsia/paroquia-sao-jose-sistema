'use client'

import { useRouter } from 'next/navigation'

import { CampoSelecao } from '@/componentes/campo'

import { COOKIE_PAPEL, type PapelImpressao } from '../../dominio/recibo'
import { guardarPreferencia } from './preferencia'

const OPCOES = [
  { valor: 'bobina', texto: 'Bobina de 80 mm' },
  { valor: 'a4', texto: 'Folha A4' },
]

export function EscolhaPapel({ papel }: { papel: PapelImpressao }) {
  const roteador = useRouter()
  return (
    <CampoSelecao
      rotulo="Papel da impressora"
      ajuda="Vale só para este computador."
      opcoes={OPCOES}
      vazio={null}
      defaultValue={papel}
      onChange={(evento) => {
        guardarPreferencia(COOKIE_PAPEL, evento.target.value)
        roteador.refresh()
      }}
    />
  )
}
