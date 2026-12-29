import { Cartao } from '@/componentes/cartao'
import { ListaDados } from '@/componentes/lista-dados'
import { dataHora } from '@/lib/hoje'
import { formatarTelefone } from '@/modules/pessoas/dominio/telefone'

import { PREFERENCIAS_CONTATO, type Dizimista } from '../../dominio/cadastro'
import { MESES, nomeDaCompetencia } from '../../dominio/competencia'
import { formatarData } from '../../dominio/data'
import type { EventoHistorico } from '../../dominio/historico'

function nascimento(d: Dizimista) {
  if (!d.aniversario) return null
  const data = `${d.aniversario.dia} de ${MESES[d.aniversario.mes - 1]}`
  return d.nascimentoAno ? `${data} de ${d.nascimentoAno}` : data
}

export function FichaDizimista({ dizimista: d }: { dizimista: Dizimista }) {
  const { endereco: e } = d
  const secoes = [
    {
      titulo: 'Contato',
      itens: [
        {
          rotulo: 'Telefone principal',
          valor:
            d.telefone &&
            `${formatarTelefone(d.telefone)}${d.telefoneWhatsapp ? ' · WhatsApp' : ''}`,
        },
        {
          rotulo: 'Outro telefone',
          valor: d.telefoneSecundario && formatarTelefone(d.telefoneSecundario),
        },
        { rotulo: 'E-mail', valor: d.email },
        {
          rotulo: 'Prefere contato por',
          valor: d.preferenciaContato && PREFERENCIAS_CONTATO[d.preferenciaContato],
        },
        { rotulo: 'Como prefere ser chamado', valor: d.nomePreferido },
        { rotulo: 'Observação para contato', valor: d.observacaoContato },
      ],
    },
    {
      titulo: 'Onde mora',
      itens: [
        {
          rotulo: 'Endereço',
          valor: [e.logradouro, e.numero, e.complemento].filter(Boolean).join(', '),
        },
        { rotulo: 'Bairro', valor: e.bairro },
        { rotulo: 'Cidade', valor: [e.cidade, e.uf].filter(Boolean).join(', ') },
        { rotulo: 'CEP', valor: e.cep?.replace(/^(\d{5})(\d{3})$/, '$1-$2') },
        { rotulo: 'Ponto de referência', valor: e.referencia },
      ],
    },
    {
      titulo: 'Datas e participação',
      itens: [
        { rotulo: 'Nascimento', valor: nascimento(d) },
        { rotulo: 'Aniversário de casamento', valor: d.casamentoEm && formatarData(d.casamentoEm) },
        { rotulo: 'Missa que costuma frequentar', valor: d.missaHabitual },
        { rotulo: 'Pastorais ou grupos', valor: d.pastorais },
        {
          rotulo: 'Dizimista desde',
          valor: d.dizimistaDesde && nomeDaCompetencia(d.dizimistaDesde),
        },
      ],
    },
    ...(d.mirim
      ? [
          {
            titulo: 'Responsável pelo dizimista mirim',
            itens: [
              { rotulo: 'Nome', valor: d.responsavel.nome },
              { rotulo: 'Parentesco', valor: d.responsavel.parentesco },
              { rotulo: 'Código de dizimista', valor: d.responsavel.codigo?.toString() },
            ],
          },
        ]
      : []),
    {
      titulo: 'Registro',
      itens: [
        {
          rotulo: 'Inscrição',
          valor: d.inscritoPor
            ? `Inscrito por ${d.inscritoPor} em ${dataHora(d.inscritoEm)}`
            : `Veio da lista antiga em ${dataHora(d.inscritoEm)}`,
        },
        {
          rotulo: 'Aviso de privacidade',
          valor: d.avisoEm
            ? `Lido por ${d.avisoPor} em ${dataHora(d.avisoEm)}`
            : 'Ainda não foi lido para a pessoa',
        },
      ],
    },
  ]

  return (
    <Cartao className="p-0">
      {secoes.map(({ titulo, itens }) => (
        <section key={titulo} className="border-b border-linha p-5 last:border-b-0">
          <h2 className="mb-4 text-subtitulo text-tinta">{titulo}</h2>
          <ListaDados itens={itens} />
        </section>
      ))}
    </Cartao>
  )
}

const VISIVEIS = 10

export function Historico({ eventos }: { eventos: EventoHistorico[] }) {
  const linhas = (parte: EventoHistorico[]) => (
    <ul>
      {parte.map((evento) => (
        <li key={evento.ocorridoEm + evento.quem} className="border-t border-linha px-5 py-3">
          <p className="text-corpo text-tinta">{evento.texto}</p>
          <p className="text-micro text-tinta-fraca">
            {evento.quem}, {dataHora(evento.ocorridoEm)}
          </p>
        </li>
      ))}
    </ul>
  )
  return (
    <Cartao className="p-0">
      <div className="px-5 py-4">
        <h2 className="text-subtitulo text-tinta">Histórico</h2>
        <p className="mt-1 text-apoio text-tinta-fraca">
          O que mudou, quem mudou e quando. Os dados antigos não aparecem.
        </p>
      </div>
      {linhas(eventos.slice(0, VISIVEIS))}
      {eventos.length > VISIVEIS ? (
        <details className="border-t border-linha">
          <summary className="flex min-h-11 cursor-pointer items-center px-5 text-rotulo text-azul">
            Ver os {eventos.length - VISIVEIS} mais antigos
          </summary>
          {linhas(eventos.slice(VISIVEIS))}
        </details>
      ) : null}
    </Cartao>
  )
}
