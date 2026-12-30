import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier'
import boundaries from 'eslint-plugin-boundaries'

// As SEIS REGRAS DE DEPENDÊNCIA do plano §3.1 são impostas aqui, não por
// convenção. O plano §3.7 dizia que `eslint-plugin-boundaries` era peça móvel
// demais para uma fronteira só; com cinco, ele se paga — `no-restricted-imports`
// com zonas fica ilegível nesse volume.
//
// A ordem dos elementos importa: o primeiro padrão que casa vence. Por isso
// `lib-admin` vem antes de `lib`, `servidor-acoes` antes de `servidor` e
// `cliente-ui` antes de `cliente`.
const elementos = [
  // ATENÇÃO: padrão de ELEMENTO casa PASTA, não arquivo. Escrever
  // 'src/lib/**/*' aqui não classifica nada — todo arquivo sai `isUnknown` e as
  // regras simplesmente não rodam, sem erro nenhum. Lint verde com zero
  // fronteira imposta é o pior resultado possível, e foi o que aconteceu na
  // primeira versão deste arquivo. Verificado com `boundaries/debug`.
  { type: 'app', pattern: 'src/app' },
  { type: 'componentes', pattern: 'src/componentes' },
  { type: 'lib-admin', pattern: 'src/lib/db/admin' },
  { type: 'lib', pattern: 'src/lib' },
  { type: 'dominio', pattern: 'src/modules/*/dominio', capture: ['modulo'] },
  { type: 'servidor-acoes', pattern: 'src/modules/*/servidor/acoes', capture: ['modulo'] },
  { type: 'servidor', pattern: 'src/modules/*/servidor', capture: ['modulo'] },
  { type: 'cliente-ui', pattern: 'src/modules/*/cliente/ui', capture: ['modulo'] },
  { type: 'cliente', pattern: 'src/modules/*/cliente', capture: ['modulo'] },
]

// `modulo.ts`, `registro.ts` e `proxy.ts` são ARQUIVOS soltos, não pastas —
// por isso vão em `boundaries/files`, não em `boundaries/elements`.
const arquivos = [
  { category: 'manifesto', pattern: 'src/modules/*/modulo.ts', capture: ['modulo'] },
  { category: 'registro', pattern: 'src/modules/registro.ts' },
  { category: 'proxy', pattern: 'src/proxy.ts' },
]

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,

  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      // O alias `@/*` já é resolvido pelas settings que vêm de
      // `eslint-config-next/typescript`; não precisa de `import/resolver` aqui.
      'boundaries/elements': elementos,
      'boundaries/files': arquivos,
      'boundaries/include': ['src/**/*'],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          message:
            'Fronteira violada: {{from.type}} não pode importar este destino. As seis regras de dependência estão no plano §3.1 e em CLAUDE.md.',
          policies: [
            // REGRA 1. `dominio/` não importa NADA além de si mesmo: nem Next,
            // nem Supabase, nem lib, nem outro módulo. É o que faz a regra de
            // negócio rodar em teste sem banco e sem servidor.
            {
              from: [{ element: { type: 'dominio' } }],
              allow: [
                { to: { element: { type: 'dominio', captured: { modulo: '{{from.modulo}}' } } } },
              ],
              message: 'dominio/ é puro: não importa Next, Supabase, lib nem outro módulo.',
            },

            // REGRA 3 e 5. `servidor/` alcança o próprio domínio, lib e
            // componentes — e de outro módulo, só o `dominio/`.
            {
              from: [{ element: { type: 'servidor' } }, { element: { type: 'servidor-acoes' } }],
              allow: [
                { to: { element: { type: 'dominio' } } },
                { to: { element: { type: 'lib' } } },
                { to: { element: { type: 'componentes' } } },
                { to: { element: { type: 'servidor', captured: { modulo: '{{from.modulo}}' } } } },
                {
                  to: {
                    element: { type: 'servidor-acoes', captured: { modulo: '{{from.modulo}}' } },
                  },
                },
              ],
              message:
                'servidor/ importa dominio/ e lib/, nunca cliente/. De outro módulo, só o dominio/.',
            },

            // CAMINHO B (plano §3.7): só `servidor/acoes`, a mesma zona autorizada
            // do `no-restricted-imports` lá embaixo. `servidor/dados` não.
            {
              from: [{ element: { type: 'servidor-acoes' } }],
              allow: [{ to: { element: { type: 'lib-admin' } } }],
            },

            // REGRA 2 e 5. `cliente/` NUNCA importa de `servidor/`.
            {
              from: [{ element: { type: 'cliente' } }, { element: { type: 'cliente-ui' } }],
              allow: [
                { to: { element: { type: 'dominio' } } },
                { to: { element: { type: 'lib' } } },
                { to: { element: { type: 'componentes' } } },
                { to: { element: { type: 'cliente', captured: { modulo: '{{from.modulo}}' } } } },
                {
                  to: {
                    element: { type: 'cliente-ui', captured: { modulo: '{{from.modulo}}' } },
                  },
                },
              ],
              message:
                'cliente/ nunca importa de servidor/. A comunicação é por server action importada pela rota, ou por props de RSC.',
            },

            // REGRA 4. `app/` alcança só `cliente/ui` e `servidor/acoes` —
            // nunca `dados/` nem `dominio/` direto.
            {
              from: [{ element: { type: 'app' } }],
              allow: [
                { to: { element: { type: 'cliente-ui' } } },
                { to: { element: { type: 'servidor-acoes' } } },
                { to: { element: { type: 'lib' } } },
                { to: { element: { type: 'componentes' } } },
                { to: { file: { categories: 'registro' } } },
                { to: { element: { type: 'app' } } },
              ],
              message:
                'app/ alcança só cliente/ui e servidor/acoes (mais lib e componentes). Nunca dados/ nem dominio/.',
            },

            // REGRA 6. `lib/` NUNCA importa de `modules/`. A dependência só
            // desce. É por isso que o registro de manifestos vive em modules/.
            {
              from: [{ element: { type: 'lib' } }],
              allow: [{ to: { element: { type: 'lib' } } }],
              message: 'lib/ nunca importa de modules/. A dependência só desce.',
            },
            {
              from: [{ element: { type: 'lib-admin' } }],
              allow: [
                { to: { element: { type: 'lib' } } },
                { to: { element: { type: 'lib-admin' } } },
              ],
              message: 'lib/db/admin importa só lib/. Nunca modules/.',
            },

            {
              from: [{ element: { type: 'componentes' } }],
              allow: [
                { to: { element: { type: 'componentes' } } },
                { to: { element: { type: 'lib' } } },
              ],
            },
            // `manifesto`, `registro` e `proxy` são CATEGORIAS DE ARQUIVO
            // (`boundaries/files`), não tipos de elemento. O seletor tem de
            // ser `{ file: { category } }`. Com `{ element: { type } }` a
            // política simplesmente não casa, e como o default é `disallow` o
            // lint reprova o arquivo correto com mensagem vazia.
            {
              from: [{ file: { categories: 'manifesto' } }],
              allow: [
                { to: { element: { type: 'lib' } } },
                { to: { element: { type: 'dominio', captured: { modulo: '{{from.modulo}}' } } } },
              ],
            },
            {
              from: [{ file: { categories: 'registro' } }],
              allow: [
                { to: { file: { categories: 'manifesto' } } },
                { to: { element: { type: 'lib' } } },
              ],
            },
            {
              from: [{ file: { categories: 'proxy' } }],
              allow: [
                { to: { element: { type: 'lib' } } },
                { to: { file: { categories: 'registro' } } },
              ],
            },
          ],
        },
      ],

      // CAMINHO B isolado. `lib/db/admin` só é alcançável a partir de zonas
      // autorizadas — alterar esta lista É a "revisão dedicada" da regra 5 do
      // caminho B (CLAUDE.md).
      'boundaries/external': 'off',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/lib/db/admin/*', '@/lib/db/admin/*'],
              message:
                'Caminho B: importe lib/db/admin apenas de servidor/acoes ou de scripts autorizados. Alterar esta lista exige revisão dedicada.',
            },
          ],
        },
      ],
    },
  },

  // As zonas autorizadas do caminho B. Lista curta de propósito.
  {
    files: [
      'src/lib/db/admin/**/*.ts',
      'src/modules/*/servidor/acoes/**/*.ts',
      'scripts/**/*',
      'tests/caminho-b/**/*',
      'tests/rls/**/*',
    ],
    rules: { 'no-restricted-imports': 'off' },
  },

  // A service key nunca sai do servidor, e NUNCA ganha prefixo NEXT_PUBLIC_.
  // Anti-requisito nº 1 do PRD, barrado na sintaxe antes do code review.
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][property.name=/SERVICE_ROLE|SERVICE_KEY|SECRET/]",
          message:
            'Service key nunca no cliente e nunca em variável NEXT_PUBLIC_. Anti-requisito nº 1 do PRD.',
        },
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][property.name=/^NEXT_PUBLIC_.*(SERVICE_ROLE|SECRET|DATABASE_URL)/]",
          message: 'NEXT_PUBLIC_ em segredo. Se "não aparecia no cliente", é porque não deve.',
        },
      ],
    },
  },

  // `DATABASE_URL_ADMIN` só pode ser lida dentro de lib/db/admin.
  //
  // `no-restricted-properties` NÃO serve aqui: ele casa `process.env` inteiro e
  // baniria toda leitura de variável de ambiente, inclusive as duas
  // NEXT_PUBLIC_ que os clients precisam. Tem de ser selector.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/db/admin/**/*'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "MemberExpression[object.object.name='process'][object.property.name='env'][property.name=/DATABASE_URL_ADMIN|SERVICE_ROLE|SERVICE_KEY/]",
          message:
            'DATABASE_URL_ADMIN e a service key só existem dentro de lib/db/admin. Caminho B tem uma porta só.',
        },
      ],
    },
  },

  // Prettier por último: desliga as regras de estilo do ESLint. Sem isto os
  // dois brigam a cada save.
  prettier,

  globalIgnores([
    '.next/**',
    'playwright-report/**',
    'test-results/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'docs/**',
    'supabase/.temp/**',
    'supabase/.branches/**',
    // Gerado por `npm run tipos`. Estilo do gerador não é problema nosso.
    'src/lib/db/tipos-supabase.ts',
    'src/lib/db/schema.ts',
    'src/lib/db/relations.ts',
  ]),
])

export default eslintConfig
