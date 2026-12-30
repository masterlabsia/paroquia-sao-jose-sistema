import type { ComponentProps, ReactNode } from 'react'
import { useId } from 'react'

import { cn } from '@/lib/utils'

interface Moldura {
  rotulo: string
  erro?: string
  /** Some quando há erro: uma mensagem por vez embaixo do campo. */
  ajuda?: string
  /** Escreve "(opcional)" no rótulo. */
  opcional?: boolean
}

export interface CampoProps extends ComponentProps<'input'>, Moldura {
  /** Coordenada, CPF, valor, data, hora e código vão em mono. */
  mono?: boolean
}

const CONTROLE = 'min-h-11 rounded-campo border bg-superficie px-3 text-corpo text-tinta'

function MolduraCampo({
  id,
  rotulo,
  erro,
  ajuda,
  opcional,
  children,
}: Moldura & { id: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* Rótulo SEMPRE visível e associado. Placeholder-como-rótulo é proibição
          literal do design system — e some no momento em que o usuário digita,
          que é justamente quando ele precisa conferir o que era o campo. */}
      <label htmlFor={id} className="text-rotulo text-tinta">
        {rotulo}
        {opcional ? <span className="font-normal text-tinta-fraca"> (opcional)</span> : null}
      </label>
      {children}
      {erro ? (
        // Status nunca só por cor: vem com texto.
        <p id={`${id}-nota`} role="alert" className="text-micro text-vermelho">
          {erro}
        </p>
      ) : ajuda ? (
        <p id={`${id}-nota`} className="text-micro text-tinta-fraca">
          {ajuda}
        </p>
      ) : null}
    </div>
  )
}

export function Campo({
  rotulo,
  erro,
  ajuda,
  opcional,
  mono,
  className,
  id,
  ...props
}: CampoProps) {
  const gerado = useId()
  const idCampo = id ?? gerado

  return (
    <MolduraCampo id={idCampo} rotulo={rotulo} erro={erro} ajuda={ajuda} opcional={opcional}>
      <input
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro || ajuda ? `${idCampo}-nota` : undefined}
        className={cn(
          CONTROLE,
          'transition-colors placeholder:text-tinta-sutil',
          erro ? 'border-vermelho' : 'border-linha-forte',
          mono && 'font-mono tabular-nums',
          className,
        )}
        {...props}
      />
    </MolduraCampo>
  )
}

export interface CampoSelecaoProps extends ComponentProps<'select'>, Moldura {
  opcoes: readonly { valor: string; texto: string }[]
  /** O texto da opção em branco. `null`: não há opção em branco. */
  vazio?: string | null
}

/** Lista nativa: abre com o teclado e, no celular, usa a do próprio aparelho. */
export function CampoSelecao({
  rotulo,
  erro,
  ajuda,
  opcional,
  opcoes,
  vazio = 'Não informado',
  className,
  id,
  ...props
}: CampoSelecaoProps) {
  const gerado = useId()
  const idCampo = id ?? gerado

  return (
    <MolduraCampo id={idCampo} rotulo={rotulo} erro={erro} ajuda={ajuda} opcional={opcional}>
      <select
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro || ajuda ? `${idCampo}-nota` : undefined}
        className={cn(CONTROLE, erro ? 'border-vermelho' : 'border-linha-forte', className)}
        {...props}
      >
        {vazio === null ? null : <option value="">{vazio}</option>}
        {opcoes.map((opcao) => (
          <option key={opcao.valor} value={opcao.valor}>
            {opcao.texto}
          </option>
        ))}
      </select>
    </MolduraCampo>
  )
}

export interface CampoTextoProps extends ComponentProps<'textarea'>, Moldura {}

/** Texto de várias linhas. */
export function CampoTexto({
  rotulo,
  erro,
  ajuda,
  opcional,
  className,
  id,
  ...props
}: CampoTextoProps) {
  const gerado = useId()
  const idCampo = id ?? gerado

  return (
    <MolduraCampo id={idCampo} rotulo={rotulo} erro={erro} ajuda={ajuda} opcional={opcional}>
      <textarea
        id={idCampo}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro || ajuda ? `${idCampo}-nota` : undefined}
        className={cn(CONTROLE, 'py-2', erro ? 'border-vermelho' : 'border-linha-forte', className)}
        {...props}
      />
    </MolduraCampo>
  )
}
