import { CabecalhoPagina } from '@/componentes/cabecalho-pagina'
import { EstadoVazio } from '@/componentes/estado-vazio'
import { MODULOS } from '@/modules/registro'

// Tela de módulo sem funcionalidade (Fase 0). Sem número nem dado de exemplo:
// quem usa não tem como distinguir exemplo de registro de verdade.
export function EmConstrucao({ modulo: id }: { modulo: string }) {
  const modulo = MODULOS.find((m) => m.id === id)
  if (!modulo) throw new Error(`Módulo sem manifesto no registro: ${id}`)

  return (
    <div className="flex flex-col gap-6">
      <CabecalhoPagina titulo={modulo.rotulo} descricao={modulo.descricao} />
      <EstadoVazio titulo="Esta tela ainda está em construção">
        Seu acesso já está liberado. Assim que a tela ficar pronta, ela aparece aqui.
      </EstadoVazio>
    </div>
  )
}
