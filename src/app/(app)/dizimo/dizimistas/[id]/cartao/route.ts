import { NextResponse } from 'next/server'

import { consultarCartao } from '@/modules/dizimo/servidor/acoes/consultar-lotes'

// Rota, e não server action, pelo mesmo motivo do `estado` do lote: a ação entra
// na fila à frente do registro e ainda recarrega a mesa inteira.
export async function GET(_: Request, { params }: RouteContext<'/dizimo/dizimistas/[id]/cartao'>) {
  const { id } = await params
  return NextResponse.json(await consultarCartao(id), {
    headers: { 'cache-control': 'no-store' },
  })
}
