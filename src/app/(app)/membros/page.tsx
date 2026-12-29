import { exigirPapel } from '@/lib/auth/guards'

import { EmConstrucao } from '../em-construcao'

export default async function Pagina() {
  // Primeira linha de toda rota e de toda server action, mesmo com RLS cobrindo.
  await exigirPapel('paroco', 'secretaria', 'tesouraria', 'pastoral_dizimo', 'acao_social', 'admin')

  return <EmConstrucao modulo="pessoas" />
}
