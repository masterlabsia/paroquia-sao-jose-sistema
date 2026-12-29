'use client'

import { useEffect } from 'react'

import { Aviso } from '@/componentes/aviso'

/**
 * "Inscrição feita", uma vez só. O aviso chega pela URL; tirá-lo de lá faz com
 * que recarregar, voltar ou mudar a ficha não anuncie de novo o que já passou.
 */
export function AvisoDeFeito({ feito, codigo }: { feito: 'inscrito' | 'salvo'; codigo: number }) {
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname)
  }, [])

  return (
    <Aviso tom="certo" role="status">
      {feito === 'inscrito' ? (
        <>
          Inscrição feita. O código é <strong>{codigo}</strong>.
        </>
      ) : (
        'Cadastro salvo.'
      )}
    </Aviso>
  )
}
