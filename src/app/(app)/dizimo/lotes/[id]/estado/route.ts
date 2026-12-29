import { NextResponse } from 'next/server'

import { consultarEstado } from '@/modules/dizimo/servidor/acoes/consultar-lotes'

// Rota, e não server action: ação entra na fila das outras, e a atualização da
// mesa seguraria o registro que a pessoa acabou de mandar. O acesso é conferido
// em `consultarEstado`, na primeira linha, como em toda leitura.
export async function GET(_: Request, { params }: RouteContext<'/dizimo/lotes/[id]/estado'>) {
  const { id } = await params
  return NextResponse.json(await consultarEstado(id), {
    headers: { 'cache-control': 'no-store' },
  })
}
