import { readFileSync } from 'node:fs'

import fg from 'fast-glob'
import { describe, expect, it } from 'vitest'

// Análise estática. Roda na suíte `unit` (milissegundos, sem Docker) apesar de
// o plano §5.2 listar junto do caminho B: é leitura de arquivo, não de banco, e
// o valor dela é justamente estar no `pre-push`.
//
// No caminho B a camada 2 (RLS) não existe. As camadas 1 e 3 são obrigatórias, e
// estas três verificações são o que as sustenta.

const RAIZ_ADMIN = 'src/lib/db/admin'

/**
 * Zonas autorizadas a importar o caminho B. Esta lista é a "revisão dedicada"
 * da regra 5 do CLAUDE.md: mexer nela é o gesto que exige revisão, e o teste
 * existe para que o gesto seja visível no diff.
 */
const ZONAS_AUTORIZADAS = [
  'src/lib/db/admin/**',
  'src/modules/*/servidor/acoes/**',
  'scripts/**',
  'tests/**',
]

function ehAutorizado(arquivo: string): boolean {
  return ZONAS_AUTORIZADAS.some((zona) => fg.sync(zona).includes(arquivo))
}

describe('caminho B — isolamento do módulo', () => {
  it('ninguém importa lib/db/admin fora das zonas autorizadas', () => {
    const fontes = fg.sync(['src/**/*.{ts,tsx}', 'scripts/**/*.{ts,mjs}'])
    const infratores: string[] = []

    for (const arquivo of fontes) {
      const conteudo = readFileSync(arquivo, 'utf8')
      const importa = /(?:from\s+|import\(\s*)['"](@\/lib\/db\/admin|.*\/lib\/db\/admin)/.test(
        conteudo,
      )
      if (importa && !ehAutorizado(arquivo)) infratores.push(arquivo)
    }

    expect(infratores).toEqual([])
  })

  it('toda export de consulta leva o prefixo adminQuery_', () => {
    // `conexao.ts` e `wrapper.ts` são infraestrutura do módulo (a conexão e o
    // envelope obrigatório). Todo o RESTO é superfície de consulta, e superfície
    // de consulta sem o prefixo é função que ninguém reconhece como caminho B
    // ao ler uma chamada isolada.
    const infra = new Set([`${RAIZ_ADMIN}/conexao.ts`, `${RAIZ_ADMIN}/wrapper.ts`])
    const consultas = fg.sync(`${RAIZ_ADMIN}/**/*.ts`).filter((a) => !infra.has(a))

    expect(consultas.length).toBeGreaterThan(0)

    const forasDoPadrao: string[] = []
    for (const arquivo of consultas) {
      const conteudo = readFileSync(arquivo, 'utf8')
      for (const [, nome] of conteudo.matchAll(/export\s+(?:async\s+)?function\s+(\w+)/g)) {
        if (!nome.startsWith('adminQuery_')) forasDoPadrao.push(`${arquivo}: ${nome}`)
      }
    }

    expect(forasDoPadrao).toEqual([])
  })

  it('toda consulta passa por comContextoAdmin — camadas 1 e 3 são obrigatórias', () => {
    const infra = new Set([`${RAIZ_ADMIN}/conexao.ts`, `${RAIZ_ADMIN}/wrapper.ts`])
    const consultas = fg.sync(`${RAIZ_ADMIN}/**/*.ts`).filter((a) => !infra.has(a))

    for (const arquivo of consultas) {
      const conteudo = readFileSync(arquivo, 'utf8')
      // Sem o envelope não há `SET LOCAL` de ator nem registro em audit_log.
      expect(conteudo, `${arquivo} não usa comContextoAdmin`).toContain('comContextoAdmin')
    }
  })
})

describe('anti-requisito nº 1 do PRD — a service key nunca vaza', () => {
  it('nenhuma variável NEXT_PUBLIC_ carrega segredo', () => {
    // Parece paranoia até o dia em que alguém prefixa uma variável com
    // NEXT_PUBLIC_ porque "não estava aparecendo no cliente".
    const arquivos = fg.sync(
      ['src/**/*.{ts,tsx}', 'scripts/**/*', '.env.example', '*.ts', '*.mts', '*.mjs'],
      { dot: true },
    )
    const proibido = /NEXT_PUBLIC_\w*(SERVICE_ROLE|SERVICE_KEY|SECRET|DATABASE_URL)/i
    const infratores = arquivos.filter((a) => proibido.test(readFileSync(a, 'utf8')))

    expect(infratores).toEqual([])
  })

  it('.env.example declara só as variáveis previstas', () => {
    const linhas = readFileSync('.env.example', 'utf8')
      .split('\n')
      .filter((l) => /^[A-Z][A-Z0-9_]*=/.test(l))
      .map((l) => l.split('=')[0])

    expect(linhas.sort()).toEqual([
      'DATABASE_URL_ADMIN',
      'DATABASE_URL_INTROSPECCAO',
      'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      'NEXT_PUBLIC_SUPABASE_URL',
    ])
  })

  it('a service key não aparece em nenhum fonte', () => {
    const arquivos = fg.sync(['src/**/*.{ts,tsx}', 'scripts/**/*'])
    const infratores = arquivos.filter((a) =>
      /SUPABASE_SERVICE_ROLE|service_role_key|SERVICE_ROLE_KEY/.test(readFileSync(a, 'utf8')),
    )
    expect(infratores).toEqual([])
  })
})
