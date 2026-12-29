/**
 * Despeja a cobertura de RLS, tabela a tabela. A saída vai para
 * `docs/runbook.md` a cada deploy de fase (plano §5.2).
 *
 * Roda pelo caminho B de propósito, chamando a única `adminQuery_` da Fase 0.
 * Assim o padrão tem um consumidor real — e a consulta registra a si mesma em
 * `audit_log`, como toda função do módulo.
 *
 * Duas exigências de execução, ambas no script do package.json:
 *   - condição `react-server`, senão `server-only` lança fora do bundler do Next;
 *   - extensão `.mts`, porque o projeto não é "type": "module" e um `.ts` seria
 *     tratado como CJS, onde top-level await não compila.
 */
import { config } from 'dotenv'

config({ path: '.env.local' })

const { adminQuery_verificarCoberturaRls } = await import('@/lib/db/admin/consultas')

const linhas = await adminQuery_verificarCoberturaRls('job:verificacao-de-fase')

const faltando = linhas.filter(
  (l) => !l.rls_habilitada || l.policies === 0 || (!l.tem_trigger_auditoria && l.tabela !== 'audit_log'),
)

console.log(`\nCobertura de RLS — ${linhas.length} tabela(s) em public\n`)
console.table(
  linhas.map((l) => ({
    tabela: l.tabela,
    RLS: l.rls_habilitada ? 'sim' : 'NÃO',
    policies: l.policies,
    auditoria: l.tabela === 'audit_log' ? 'n/a (recursão)' : l.tem_trigger_auditoria ? 'sim' : 'NÃO',
  })),
)

if (faltando.length > 0) {
  console.error(
    `\nFALHA: ${faltando.length} tabela(s) fora do padrão: ${faltando.map((l) => l.tabela).join(', ')}\n`,
  )
  process.exit(1)
}

console.log('Todas as tabelas com RLS, policy e trigger de auditoria.\n')
process.exit(0)
