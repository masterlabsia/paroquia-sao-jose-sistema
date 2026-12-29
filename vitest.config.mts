import { fileURLToPath } from 'node:url'

import { defineConfig } from 'vitest/config'

const alias = { '@': fileURLToPath(new URL('./src', import.meta.url)) }

// `server-only` lança fora do bundler do Next: o pacote resolve para a variante
// de cliente quando não há a condição `react-server`. Sem isto, todo teste que
// tocar em `lib/auth`, `lib/supabase` ou `lib/db/admin` morre com
// "This module cannot be imported from a Client Component module".
const conditions = ['react-server']

// `resolve.conditions` só vale para o que o Vite transforma. `server-only` é
// externo, e quem o resolve é o Node: a condição tem de ir aqui também.
const ssr = { resolve: { conditions, externalConditions: conditions } }

// DUAS SUÍTES, NÃO UMA (plano §5.0). A separação é o que permite o `pre-push`
// ser rápido: sem ela, todo push exigiria `supabase start`, e gancho lento vira
// `--no-verify` na terceira semana.
export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias, conditions },
        ssr,
        test: {
          name: 'unit',
          environment: 'node',
          // Puro: roda em milissegundos, sem Docker. É o que o pre-push chama.
          include: [
            'tests/unit/**/*.test.ts',
            'tests/arquitetura/**/*.test.ts',
            // Análise estática de import — não precisa de banco, apesar de o
            // plano §5.2 listar junto dos testes de caminho B.
            'tests/caminho-b/importacoes.test.ts',
            'src/modules/*/dominio/**/*.test.ts',
            'src/modules/*/servidor/**/*.test.ts',
          ],
        },
      },
      {
        resolve: { alias, conditions },
        ssr,
        test: {
          name: 'integracao',
          environment: 'node',
          // Exige `npx supabase start`. Só esta suíte tem globalSetup.
          include: [
            'tests/rls/**/*.test.ts',
            'tests/auditoria/**/*.test.ts',
            'tests/caminho-b/**/*.test.ts',
          ],
          exclude: ['tests/caminho-b/importacoes.test.ts'],
          globalSetup: ['./tests/setup/ambiente.ts'],
          // RLS de verdade bate no PostgREST; 5s não basta em máquina fria.
          testTimeout: 30_000,
          hookTimeout: 60_000,
          // As contas de teste são compartilhadas: paralelismo daria corrida
          // em `usuario_papel`.
          fileParallelism: false,
        },
      },
    ],
  },
})
