import 'server-only'

import { criarClienteServidor } from '@/lib/supabase/server'

/**
 * Ações que NÃO são escrita e por isso não passam pelo trigger `fn_audit`.
 *
 * `insert`, `update` e `delete` estão fora de propósito: são exclusivos do
 * trigger. A RPC no banco recusa qualquer outra coisa — este tipo só antecipa a
 * recusa para o `tsc`.
 */
export type AcaoRegistravel = 'select_sensivel' | 'login' | 'export'

/**
 * O `ator_id` NÃO é parâmetro: a RPC o tira de `auth.uid()`. É o que impede um
 * usuário autenticado de plantar entrada em nome de outro — sem isso, todo o
 * valor probatório do log iria embora.
 */
export async function registrarAuditoria(entrada: {
  acao: AcaoRegistravel
  entidade: string
  entidadeId?: string
  detalhe?: Record<string, unknown>
}): Promise<void> {
  const supabase = await criarClienteServidor()
  const { error } = await supabase.rpc('audit_registrar', {
    p_acao: entrada.acao,
    p_entidade: entrada.entidade,
    p_entidade_id: entrada.entidadeId ?? undefined,
    p_detalhe: (entrada.detalhe ?? undefined) as never,
  })

  if (error) {
    // Falha de auditoria não é aviso. PRD §6.1.4 e §6.1.5 tornam o registro de
    // leitura sensível e de exportação parte do requisito — entregar o dado sem
    // registrar seria cumprir metade da regra e esconder a outra metade.
    throw new Error(`Falha ao registrar auditoria (${entrada.acao}): ${error.message}`)
  }
}

/**
 * Exportação registra o filtro aplicado e a contagem de linhas (PRD §6.1.5).
 * Existe como função própria para que nenhuma tela invente o formato do detalhe.
 */
export async function registrarExportacao(entrada: {
  entidade: string
  filtro: Record<string, unknown>
  linhas: number
}): Promise<void> {
  await registrarAuditoria({
    acao: 'export',
    entidade: entrada.entidade,
    detalhe: { filtro: entrada.filtro, linhas: entrada.linhas },
  })
}
