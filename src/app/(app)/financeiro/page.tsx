import { exigirPapel } from '@/lib/auth/guards'

import { EmConstrucao } from '../em-construcao'

export default async function Pagina() {
  // Primeira linha de toda rota e de toda server action, mesmo com RLS cobrindo.
  await exigirPapel('paroco', 'tesouraria', 'cantina', 'conselho_economico', 'admin')

  return <EmConstrucao modulo="financeiro" />
}
