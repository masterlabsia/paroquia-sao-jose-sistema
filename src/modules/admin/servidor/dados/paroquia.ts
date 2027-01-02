import 'server-only'

import type { Json } from '@/lib/db/tipos-supabase'
import { criarClienteServidor } from '@/lib/supabase/server'

export async function buscarParoquia() {
  const supabase = await criarClienteServidor()
  const { data, error } = await supabase
    .from('paroquia')
    .select(
      'id, contato, secretaria_registra_dizimo, recibo_cabecalho, recibo_mensagem, dizimo_inicio_do_uso',
    )
    .limit(1)
    .maybeSingle()
  if (error) throw new Error(`Não foi possível carregar a paróquia: ${error.message}`)
  if (!data) return null
  return {
    id: data.id,
    contato: (data.contato ?? {}) as Record<string, Json | undefined>,
    secretariaRegistra: data.secretaria_registra_dizimo,
    reciboCabecalho: data.recibo_cabecalho ?? '',
    reciboMensagem: data.recibo_mensagem ?? '',
    inicioDoUso: data.dizimo_inicio_do_uso,
  }
}
