import { config } from 'dotenv'

// globalSetup da suíte `integracao` — e SÓ dela. A suíte `unit` não tem
// globalSetup de propósito: é o que a mantém em milissegundos e o que faz o
// gancho de pre-push continuar rápido o bastante para ninguém contorná-lo.

export default async function setup() {
  config({ path: '.env.local' })

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !chave) {
    throw new Error(
      'Faltam NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY em .env.local.',
    )
  }

  try {
    const resposta = await fetch(`${url}/rest/v1/`, { headers: { apikey: chave } })
    if (!resposta.ok && resposta.status !== 404) {
      throw new Error(`PostgREST respondeu ${resposta.status}`)
    }
  } catch (causa) {
    throw new Error(
      'A suíte de integração exige o Supabase local de pé.\n' +
        '  npx supabase start && npx supabase db reset\n' +
        `Causa: ${causa instanceof Error ? causa.message : String(causa)}`,
    )
  }
}
