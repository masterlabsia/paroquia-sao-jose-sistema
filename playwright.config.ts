import { defineConfig, devices } from '@playwright/test'

const URL_BASE = 'http://localhost:3000'

// Terceira suíte, separada das duas do Vitest: exige Supabase local de pé
// (`npx supabase start`) e um navegador. O arquivo termina em `.spec.ts` para
// não casar com os `include` do Vitest, que são `.test.ts`.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  // Sem retry: teste que só passa na segunda tentativa está escondendo corrida.
  retries: 0,
  // O `next dev` compila cada rota no primeiro acesso.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL_BASE,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    url: `${URL_BASE}/login`,
    // Aproveita o `npm run dev` que já estiver aberto.
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
