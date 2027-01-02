import { NextResponse } from 'next/server'

import { consultarAvisoDaMesa } from '@/modules/dizimo/servidor/acoes/consultar-lotes'

// Rota, e não server action, pelo mesmo motivo do `estado` do lote: a ação entra
// na fila à frente do registro e ainda recarrega a mesa inteira.
export async function GET(_: Request, { params }: RouteContext<'/dizimo/dizimistas/[id]/aviso'>) {
  const { id } = await params
  return NextResponse.json(await consultarAvisoDaMesa(id), {
    headers: { 'cache-control': 'no-store' },
  })
}
