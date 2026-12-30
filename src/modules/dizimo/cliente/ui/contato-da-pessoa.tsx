import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import type { Contato } from '../../dominio/contato'

/** O telefone, ou por que ele não aparece (DIZ-001-R02). */
export function ContatoDaPessoa({
  contato,
  observacao,
}: {
  contato: Contato
  observacao: string | null
}) {
  return (
    <>
      {contato.telefone !== null ? (
        <span className="block text-corpo whitespace-nowrap text-tinta tabular-nums">
          {formatarTelefone(contato.telefone)}
        </span>
      ) : (
        <span className="block text-corpo text-tinta-fraca">{contato.aviso}</span>
      )}
      {[contato.telefone === null ? null : contato.responsavel, observacao].map((texto) =>
        texto ? (
          <span key={texto} className="block text-micro text-tinta-fraca">
            {texto}
          </span>
        ) : null,
      )}
    </>
  )
}
