import Link from 'next/link'

import { Aviso } from '@/componentes/aviso'

import type { Parecido } from '../../dominio/cadastro'
import { contextoDoItem } from './contexto-item'

const MOTIVO: Record<Parecido['motivo'], string> = {
  nome: 'nome parecido',
  telefone: 'mesmo telefone',
}

/** Avisa e não bloqueia: nome repete, e família divide telefone. */
export function Parecidos({
  itens,
  titulo = 'Confira se a pessoa já está inscrita:',
}: {
  itens: Parecido[]
  titulo?: string
}) {
  return (
    <div aria-live="polite">
      {itens.length > 0 ? (
        <Aviso tom="atencao">
          <p className="font-medium">{titulo}</p>
          <ul className="mt-1">
            {itens.map((item) => (
              <li key={item.id}>
                {/* Outra aba: o que já foi digitado aqui não se perde. */}
                <Link
                  href={`/dizimo/dizimistas/${item.id}`}
                  target="_blank"
                  prefetch={false}
                  className="inline-flex min-h-11 flex-wrap items-center gap-x-2 underline underline-offset-4"
                >
                  {item.codigo} · {item.nome}
                  <span className="sr-only"> (abre em outra aba)</span>
                </Link>
                <span className="text-micro">
                  {' '}
                  {[MOTIVO[item.motivo], contextoDoItem(item)].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </Aviso>
      ) : null}
    </div>
  )
}
