import 'server-only'

import { notFound, redirect } from 'next/navigation'

import { exigeMfa, temAlgumPapel, type PapelSistema } from '@/lib/auth/papeis'
import { obterNivelMfa, obterPapeis, obterUsuario } from '@/lib/auth/sessao'

/**
 * Primeira linha de TODA server action, mesmo com RLS cobrindo o caso.
 *
 * É a camada 1 do modelo de defesa em profundidade: a RLS (camada 2) protege o
 * dado, mas não impede a ação de rodar efeito colateral antes de o banco
 * recusar — enviar e-mail, gravar arquivo, chamar serviço externo. E no caminho
 * B a camada 2 não existe.
 */
export async function exigirPapel(...papeis: PapelSistema[]): Promise<PapelSistema[]> {
  const usuario = await obterUsuario()
  if (!usuario) redirect('/login')

  const meus = await obterPapeis()
  if (papeis.length > 0 && !temAlgumPapel(meus, papeis)) {
    // 404, não 403, e não `throw`.
    //
    // `throw` devolvia HTTP 500 e página de erro do Next — para uma negativa de
    // acesso, que é caso esperado, não falha do sistema. Além de feio, polui o
    // log de erro com autorização normal e esconde incidente de verdade.
    //
    // 404 em vez de 403 porque não confirma que a rota existe. É a mesma lógica
    // da mensagem única do login (plano §3.6): não transformar a aplicação em
    // oráculo da matriz de permissões para quem está sondando.
    //
    // O Next 16 tem `forbidden()`, que daria um 403 com UI própria, mas ainda é
    // experimental e exige `experimental.authInterrupts`. Fundação não se apoia
    // em flag experimental — reavaliar quando estabilizar.
    notFound()
  }
  return meus
}

/**
 * MFA para pároco, tesouraria e admin (plano §3.6).
 *
 * Deliberadamente NÃO é `aal = 'aal2'` dentro de policy de RLS: funciona, mas
 * quebra a suíte de testes e vira restrição impossível de depurar sob pressão.
 * Fica como hardening da Fase 3.
 */
export async function exigirMfa(): Promise<void> {
  const meus = await obterPapeis()
  if (!exigeMfa(meus)) return

  const { atual, proximo } = await obterNivelMfa()
  if (proximo === 'aal2' && atual !== 'aal2') {
    redirect(atual === null ? '/conta/mfa' : '/login/mfa')
  }
}
