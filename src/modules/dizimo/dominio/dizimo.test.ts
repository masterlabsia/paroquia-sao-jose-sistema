import { describe, expect, it } from 'vitest'

import {
  precisaDeAcompanhamento,
  primeiraLista,
  quemAcompanhar,
  type PessoaAtiva,
} from './acompanhamento'
import {
  agruparAniversarios,
  anoDoCartao,
  dataNoAno,
  fraseDoAlerta,
  grupoDoAniversario,
  mesesDoPainel,
  naSemana,
} from './aniversario'
import {
  cartaoAEntregar,
  fraseDaEntrega,
  fraseDePreparar,
  mesAPreparar,
  mesesDosNaoRetirados,
  naoRetirados,
  podeAssinar,
} from './cartao'
import { competenciaDe, lerMes, mesesAoRedor, nomeDaCompetencia, somarMeses } from './competencia'
import {
  enderecoDeCompletar,
  enderecoDoProximo,
  fraseDoQueFalta,
  lerFalta,
  listarACompletar,
  oQueFalta,
  proximoACompletar,
  sugestaoDaMesa,
  type DadosQueFaltam,
} from './completar'
import { contatoDe } from './contato'
import { porExtenso } from './extenso'
import { diferencas, formaPelaSigla, totaisPorForma } from './lote'
import {
  corrigidoDepoisDeFechar,
  nomeDoLote,
  quemRegistrou,
  type EstadoDoLote,
  type Lote,
  type Registro,
} from './mesa'
import {
  agruparPorEnvio,
  lerEscolhaRecibo,
  lerPapel,
  linhasDoExtrato,
  nomeDosMeses,
  type ContribuicaoDaPessoa,
} from './recibo'
import { lerAno, mesesDoAno } from './resumo'
import { resumirHistorico, type RegistroHistorico } from './historico'
import {
  faltaAprovar,
  faseDoFechamento,
  fraseDeQuemFecha,
  paraConferir,
  paraFechar,
} from './conferencia'
import { correcoesEsperando } from './correcao'
import {
  enderecoDoPeriodo,
  fraseDeAbertos,
  lerPeriodo,
  nomeDoPeriodo,
  periodoDasDatas,
  somarLotes,
  trocarTipo,
  vizinho,
} from './periodo'
import { extratoDoLote, textoDoExtrato } from './extrato'
import { diasDaSecretaria } from './secretaria'
import { lerAbertura } from './abertura'
import { lerMissa, missaSugerida, missasSemLote, nomeDaMissa } from './missa'

describe('competência', () => {
  it('é sempre o dia 1 e atravessa o ano', () => {
    expect(competenciaDe('2026-12-29')).toBe('2026-12-01')
    expect(somarMeses('2026-12-01', 1)).toBe('2027-01-01')
    expect(somarMeses('2026-02-01', -3)).toBe('2025-11-01')
    expect(nomeDaCompetencia('2026-03-01')).toBe('março de 2026')
  })
})

describe('DIZ-001-R12: missas sem lote', () => {
  // 2027-01-03 é domingo; 2027-01-02, sábado.
  const missa = (data: string, horario: string) => ({ origem: 'missa' as const, data, horario })
  const tem = (hoje: string, hora: string, data: string, horario: string) =>
    missasSemLote(hoje, hora, []).some((m) => m.data === data && m.horario === horario)

  it.each([
    ['2027-01-03', '09:30', false],
    ['2027-01-03', '09:59', false],
    ['2027-01-03', '10:00', true],
    ['2027-01-04', '08:00', true],
    ['2027-01-10', '08:59', true],
    ['2027-01-10', '09:00', false],
    ['2027-01-11', '08:00', false],
  ])('a de domingo, 9h, em %s às %s → %s', (hoje, hora, aparece) =>
    expect(tem(hoje, hora, '2027-01-03', '09:00')).toBe(aparece),
  )

  it('traz as que faltam, da mais recente à mais antiga', () => {
    const lotes = [
      missa('2027-01-03', '09:00'),
      { origem: 'secretaria' as const, data: '2027-01-03', horario: null },
      // Outro horário, no mesmo dia, não vale pela missa da grade.
      missa('2027-01-02', '17:00'),
    ]
    expect(missasSemLote('2027-01-04', '08:00', lotes)).toEqual([
      { data: '2027-01-03', horario: '18:00' },
      { data: '2027-01-03', horario: '07:00' },
      { data: '2027-01-02', horario: '18:00' },
      { data: '2027-01-02', horario: '16:00' },
    ])
  })

  it('atravessa a virada do ano', () => {
    // 2027-01-01 é sexta: as missas são as de 26 e 27 de dezembro.
    expect(missasSemLote('2027-01-01', '12:00', []).map((m) => m.data)).toEqual([
      '2026-12-27',
      '2026-12-27',
      '2026-12-27',
      '2026-12-26',
      '2026-12-26',
    ])
  })

  it('diz a missa pelo dia e pela hora', () => {
    expect(nomeDaMissa({ data: '2027-01-03', horario: '09:00' })).toBe('Domingo, 9h')
  })

  it.each([
    [
      { data: '2027-01-03', horario: '09:00' },
      { data: '2027-01-03', horario: '09:00' },
    ],
    // Só a data vale: o horário não é da grade daquele dia.
    [
      { data: '2027-01-03', horario: '16:00' },
      { data: '2027-01-03', horario: '07:00' },
    ],
    [
      { data: '2027-01-03', horario: 'x' },
      { data: '2027-01-03', horario: '07:00' },
    ],
    [{ data: '2027-01-04' }, { data: '2027-01-04', horario: null }],
    [{ data: '2027-02-31', horario: '09:00' }, null],
    [{ data: '2027-01-17', horario: '09:00' }, null],
    [{ data: ['2027-01-03'], horario: '09:00' }, null],
    [{ horario: '09:00' }, null],
  ])('do endereço %j → %j', (endereco, lida) =>
    expect(lerMissa(endereco, '2027-01-10')).toEqual(lida),
  )
})

describe('M04: missa sugerida', () => {
  // 2027-01-03 é domingo; 2027-01-02, sábado.
  it.each([
    ['2027-01-03', '08:10', '09:00'],
    ['2027-01-03', '07:59', '07:00'],
    ['2027-01-03', '05:00', '07:00'],
    ['2027-01-03', '10:00', '09:00'],
    ['2027-01-03', '19:30', '18:00'],
    ['2027-01-02', '17:00', '18:00'],
    ['2027-01-04', '09:00', null],
  ])('%s às %s → %s', (data, hora, missa) => expect(missaSugerida(data, hora)).toBe(missa))
})

describe('M10 e M24: formas e diferença', () => {
  it('aceita as siglas do papel', () => {
    expect(formaPelaSigla(' cd ')).toBe('debito')
    expect(formaPelaSigla('dh')).toBe('dinheiro')
    expect(formaPelaSigla('xx')).toBeNull()
  })

  it('soma em centavos e ignora estorno', () => {
    const totais = totaisPorForma([
      { forma: 'dinheiro', valor: 0.1, estornadoEm: null },
      { forma: 'dinheiro', valor: 0.2, estornadoEm: null },
      { forma: 'debito', valor: 50, estornadoEm: '2027-01-03T12:00:00Z' },
    ])
    expect(totais).toEqual({ dinheiro: 0.3, debito: 0, credito: 0, pix: 0, total: 0.3 })
  })

  it('aponta só a forma que não bate; cartão não informado não é diferença', () => {
    const registrado = { dinheiro: 100, debito: 50, credito: 20, pix: 10 }
    expect(diferencas(registrado, { dinheiro: 100, debito: 45, credito: null })).toEqual([
      { forma: 'debito', diferenca: -5 },
    ])
    expect(diferencas(registrado, { dinheiro: 100 })).toEqual([])
  })
})

describe('M19 e M33: aniversários', () => {
  it('29/02 cai em 28/02 nos anos comuns', () => {
    expect(dataNoAno({ dia: 29, mes: 2 }, 2027)).toBe('2027-02-28')
    expect(dataNoAno({ dia: 29, mes: 2 }, 2028)).toBe('2028-02-29')
  })

  it('semana que cruza o ano sai completa', () => {
    // Quarta, 30/12/2026: semana de 27/12 a 02/01.
    expect(naSemana({ dia: 1, mes: 1 }, '2026-12-30')).toBe(true)
    expect(naSemana({ dia: 31, mes: 12 }, '2027-01-01')).toBe(true)
    expect(naSemana({ dia: 3, mes: 1 }, '2026-12-30')).toBe(false)
  })

  it('separa hoje, semana e resto do mês', () => {
    expect(grupoDoAniversario({ dia: 30, mes: 12 }, '2026-12-30')).toBe('hoje')
    expect(grupoDoAniversario({ dia: 1, mes: 1 }, '2026-12-30')).toBe('semana')
    expect(grupoDoAniversario({ dia: 5, mes: 12 }, '2026-12-30')).toBe('mes')
    expect(grupoDoAniversario({ dia: 5, mes: 6 }, '2026-12-30')).toBeNull()
  })

  it('M34: o cartão vale do mês anterior ao seguinte, na virada do ano também', () => {
    expect(anoDoCartao({ dia: 5, mes: 1 }, '2026-12-28')).toBe(2027)
    expect(anoDoCartao({ dia: 20, mes: 12 }, '2027-01-31')).toBe(2026)
    expect(anoDoCartao({ dia: 20, mes: 12 }, '2027-02-01')).toBeNull()
  })
})

describe('DIZ-001-R01: aniversários no painel', () => {
  const pessoa = (nome: string, dia: number, mes: number) => ({ nome, aniversario: { dia, mes } })
  const nomes = (hoje: string, ...pessoas: ReturnType<typeof pessoa>[]) => {
    const { hoje: noDia, semana, mes } = agruparAniversarios(pessoas, hoje)
    return [noDia, semana, mes].map((grupo) => grupo.map((p) => p.nome))
  }

  it('cada pessoa em um grupo só, na ordem do dia', () => {
    expect(
      nomes(
        '2026-12-30',
        pessoa('João', 1, 1),
        pessoa('Rui', 20, 12),
        pessoa('Lia', 30, 12),
        pessoa('Eva', 31, 12),
        pessoa('Ana', 5, 12),
        pessoa('Fora', 5, 1),
      ),
    ).toEqual([['Lia'], ['Eva', 'João'], ['Ana', 'Rui']])
  })

  it('29/02 entra em "Hoje" no dia 28 dos anos comuns, e no dia certo dos bissextos', () => {
    expect(nomes('2027-02-28', pessoa('Rita', 29, 2))).toEqual([['Rita'], [], []])
    expect(nomes('2028-02-28', pessoa('Rita', 29, 2))).toEqual([[], ['Rita'], []])
  })

  it('busca também o mês vizinho quando a semana o alcança', () => {
    expect(mesesDoPainel('2026-12-30')).toEqual([12, 1])
    expect(mesesDoPainel('2027-01-01')).toEqual([12, 1])
    expect(mesesDoPainel('2026-12-16')).toEqual([12])
  })
})

describe('DIZ-001-R03: alerta no Painel geral', () => {
  it.each([
    [1, 3, '1 aniversário hoje, mais 3 nesta semana'],
    [2, 0, '2 aniversários hoje'],
    [0, 1, '1 aniversário nesta semana'],
    [0, 4, '4 aniversários nesta semana'],
    [0, 0, null],
  ])('%i hoje e %i na semana → %s', (hoje, semana, frase) =>
    expect(fraseDoAlerta({ hoje, semana })).toBe(frase),
  )
})

describe('DIZ-001-R04: mês no endereço', () => {
  it.each([
    ['2027-01', '2027-01-01'],
    ['2027-13', '2026-12-01'],
    ['janeiro', '2026-12-01'],
    [undefined, '2026-12-01'],
    [['2027-01', '2027-02'], '2026-12-01'],
  ])('%s → %s', (mes, inicio) => expect(lerMes(mes, '2026-12-29')).toBe(inicio))
})

describe('DIZ-001-R07: prazo de assinar', () => {
  it.each([
    ['2027-01-01', '2026-11-30', false],
    ['2027-01-01', '2026-12-01', true],
    ['2027-01-01', '2027-02-28', true],
    ['2027-01-01', '2027-03-01', false],
    // Mesmo mês, outro ano.
    ['2026-01-01', '2026-12-29', false],
  ])('cartões de %s em %s → %s', (inicio, hoje, pode) =>
    expect(podeAssinar(inicio, hoje)).toBe(pode),
  )
})

describe('DIZ-001-R06: aviso para preparar os cartões do mês seguinte', () => {
  it.each([
    ['2026-12-19', null],
    ['2026-12-20', '2027-01-01'],
    ['2026-12-31', '2027-01-01'],
    ['2027-01-01', null],
    ['2027-01-20', '2027-02-01'],
  ])('em %s → %s', (hoje, mes) => expect(mesAPreparar(hoje)).toBe(mes))

  it('diz quantos faltam; com todos assinados, não há aviso', () => {
    expect(fraseDePreparar(18)).toBe('18 cartões a preparar')
    expect(fraseDePreparar(1)).toBe('1 cartão a preparar')
    expect(fraseDePreparar(0)).toBeNull()
  })
})

describe('DIZ-001-R08: cartão a entregar na mesa', () => {
  const cartao = (ano: number, assinado: boolean, entregue = false) => ({ ano, assinado, entregue })

  it.each([
    ['sem cartão', [], null],
    ['não assinado', [cartao(2026, false)], null],
    ['assinado, sem prazo', [cartao(2024, true)], 2024],
    ['entregue', [cartao(2026, true, true)], null],
    ['o do ano seguinte já assinado', [cartao(2026, true), cartao(2027, true)], 2027],
    ['o do ano seguinte ainda não', [cartao(2027, false), cartao(2026, true)], 2026],
    ['o do ano seguinte já entregue', [cartao(2027, true, true), cartao(2026, true)], null],
  ])('%s', (_, cartoes, ano) => expect(cartaoAEntregar(cartoes)).toBe(ano))

  it('diz o dia, ou o ano quando a data saiu do cadastro', () => {
    expect(fraseDaEntrega({ dia: 12, mes: 1 }, 2027)).toBe('Aniversário em 12/01: entregar cartão')
    expect(fraseDaEntrega(null, 2027)).toBe('Cartão de aniversário de 2027: entregar')
  })
})

describe('DIZ-001-R10: cartões não retirados', () => {
  const pessoa = (dia: number, mes: number, ano: number, assinado = true, entregue = false) => ({
    aniversario: { dia, mes },
    cartoes: [{ ano, assinado, entregue }],
  })

  it.each([
    ['2027-01-12', false],
    ['2027-01-13', true],
    ['2027-02-28', true],
    ['2027-03-01', false],
  ])('aniversário em 12/01, assinado e sem entrega, em %s → %s', (hoje, aparece) =>
    expect(naoRetirados([pessoa(12, 1, 2027)], hoje)).toHaveLength(aparece ? 1 : 0),
  )

  it('a preparar, entregue ou de outro ano não conta', () => {
    const fora = [
      pessoa(12, 1, 2027, false),
      pessoa(12, 1, 2027, true, true),
      pessoa(12, 1, 2026),
      { aniversario: { dia: 12, mes: 1 }, cartoes: [] },
    ]
    expect(naoRetirados(fora, '2027-01-13')).toEqual([])
  })

  it('29/02 vale 28/02 no ano comum', () => {
    expect(naoRetirados([pessoa(29, 2, 2027)], '2027-02-28')).toEqual([])
    expect(naoRetirados([pessoa(29, 2, 2027)], '2027-03-01')).toHaveLength(1)
  })

  it('do mais antigo ao mais novo, na virada do ano também', () => {
    const janeiro = pessoa(5, 1, 2027)
    const dezembro = pessoa(30, 12, 2026)
    expect(naoRetirados([janeiro, dezembro], '2027-01-10')).toEqual([dezembro, janeiro])
    expect(mesesDosNaoRetirados('2027-01-10')).toEqual([12, 1])
  })
})

describe('DIZ-001-R02: contato conforme a preferência', () => {
  const base = {
    telefone: '21988880000',
    preferenciaContato: null,
    mirim: false,
    responsavelNome: null,
  }

  it('mostra o telefone, e diz de quem é quando é do responsável', () => {
    expect(contatoDe(base)).toEqual({ telefone: '21988880000', responsavel: null })
    expect(contatoDe({ ...base, mirim: true, responsavelNome: 'Ana' })).toMatchObject({
      responsavel: 'Responsável: Ana',
    })
    // O nome do responsável é opcional no cadastro (M17).
    expect(contatoDe({ ...base, mirim: true })).toMatchObject({
      responsavel: 'Telefone do responsável',
    })
  })

  it('quem prefere não receber não tem o telefone mostrado', () => {
    expect(
      contatoDe({ ...base, preferenciaContato: 'nenhum', mirim: true, responsavelNome: 'Ana' }),
    ).toEqual({ telefone: null, aviso: 'Prefere não receber contato' })
  })

  it('sem telefone, diz isso', () => {
    expect(contatoDe({ ...base, telefone: null })).toEqual({
      telefone: null,
      aviso: 'Sem telefone',
    })
  })
})

describe('acompanhamento pastoral', () => {
  const base = { inscritoEm: '2026-01-01', inicioDoUso: '2027-01-15', hoje: '2027-05-10' }

  it('só conta mês completo desde o início do uso', () => {
    expect(precisaDeAcompanhamento({ ...base, competencias: [] })).toBe(true)
    expect(precisaDeAcompanhamento({ ...base, hoje: '2027-04-30', competencias: [] })).toBe(false)
  })

  it('uma contribuição em qualquer dos três meses, ou no atual, tira da lista', () => {
    expect(precisaDeAcompanhamento({ ...base, competencias: ['2027-02-01'] })).toBe(false)
    expect(precisaDeAcompanhamento({ ...base, competencias: ['2027-05-01'] })).toBe(false)
    expect(precisaDeAcompanhamento({ ...base, competencias: ['2027-01-01'] })).toBe(true)
  })

  it('inscrito há pouco não aparece', () => {
    expect(precisaDeAcompanhamento({ ...base, inscritoEm: '2027-02-10', competencias: [] })).toBe(
      false,
    )
  })
})

describe('DIZ-003-R02 e R03: quem acompanhar', () => {
  const pessoa = (nome: string, dados: Partial<PessoaAtiva> = {}): PessoaAtiva => ({
    id: nome,
    codigo: 1,
    nome,
    contato: { telefone: null, aviso: 'Sem telefone' },
    observacaoContato: null,
    inscritoEm: '2026-12-10',
    ultima: null,
    ...dados,
  })
  const nomes = (pessoas: PessoaAtiva[], hoje: string, inicio = '2027-01-01') =>
    quemAcompanhar(pessoas, inicio, hoje).map((p) => p.nome)

  it('José contribuiu só em janeiro: aparece em 1º de maio, e sai ao contribuir', () => {
    const jose = pessoa('José', { ultima: '2027-01-01' })
    expect(nomes([jose], '2027-04-30')).toEqual([])
    expect(nomes([jose], '2027-05-01')).toEqual(['José'])
    expect(nomes([{ ...jose, ultima: '2027-05-01' }], '2027-05-20')).toEqual([])
  })

  it('Lia, inscrita no meio de março, só conta a partir de abril', () => {
    const lia = pessoa('Lia', { inscritoEm: '2027-03-10' })
    expect(nomes([lia], '2027-06-01')).toEqual([])
    expect(nomes([lia], '2027-07-01')).toEqual(['Lia'])
  })

  it('em ordem de nome, com acento no lugar, e não de quem está há mais tempo', () => {
    const lista = [pessoa('Zélia'), pessoa('Álvaro', { ultima: '2027-01-01' }), pessoa('Bento')]
    expect(nomes(lista, '2027-05-01')).toEqual(['Álvaro', 'Bento', 'Zélia'])
  })

  it('ninguém aparece antes de três meses completos do início', () => {
    expect(primeiraLista('2027-01-01')).toBe('2027-04-01')
    expect(nomes([pessoa('Ana')], '2027-03-31')).toEqual([])
    expect(nomes([pessoa('Ana')], '2027-04-01')).toEqual(['Ana'])
  })
})

describe('DIZ-003-R04: o que falta no cadastro', () => {
  const pessoa = (dados: Partial<DadosQueFaltam> = {}): DadosQueFaltam => ({
    aniversario: { dia: 12, mes: 1 },
    telefone: '21900000000',
    mirim: false,
    temResponsavel: false,
    pendencias: [],
    ...dados,
  })

  it.each<[string, Partial<DadosQueFaltam>, string[], string]>([
    ['sem aniversário', { aniversario: null }, ['aniversario'], 'Falta o aniversário.'],
    ['sem telefone', { telefone: null }, ['telefone'], 'Falta o telefone.'],
    [
      'telefone com DDD presumido',
      { pendencias: ['ddd_presumido'] },
      ['telefone'],
      'Telefone a conferir.',
    ],
    ['mirim sem responsável', { mirim: true }, ['responsavel'], 'Falta o responsável.'],
    [
      'repetido, e sem aniversário',
      { aniversario: null, pendencias: ['possivel_repetido'] },
      ['aniversario', 'repetido'],
      'Falta o aniversário. Possível cadastro repetido.',
    ],
  ])('%s', (_, dados, faltas, frase) => {
    expect(oQueFalta(pessoa(dados))).toEqual(faltas)
    expect(fraseDoQueFalta(pessoa(dados))).toBe(frase)
  })

  it('completo, ou mirim com responsável, não falta nada', () => {
    expect(oQueFalta(pessoa())).toEqual([])
    expect(oQueFalta(pessoa({ mirim: true, temResponsavel: true }))).toEqual([])
  })

  it('filtra, conta e pagina; além do fim, vale a última página', () => {
    const lista = [
      ...Array.from({ length: 60 }, () => pessoa({ aniversario: null })),
      pessoa({ telefone: null }),
      pessoa(),
    ]
    const todos = listarACompletar(lista, { falta: null, pagina: undefined })
    expect(todos).toMatchObject({ total: 61, achadas: 61, pagina: 1, paginas: 2 })
    expect(todos.contagem).toEqual({ aniversario: 60, telefone: 1, responsavel: 0, repetido: 0 })
    expect(todos.pessoas).toHaveLength(50)
    const fim = listarACompletar(lista, { falta: null, pagina: '9' })
    expect(fim.pagina).toBe(2)
    expect(fim.pessoas).toHaveLength(11)
    for (const pagina of ['-1', '0', 'x', '1.5', ['2', '3']]) {
      expect(listarACompletar(lista, { falta: null, pagina }).pagina).toBe(1)
    }
    const semTelefone = listarACompletar(lista, { falta: 'telefone', pagina: '1' })
    expect(semTelefone).toMatchObject({ total: 61, achadas: 1, paginas: 1 })
    expect(listarACompletar(lista, { falta: 'repetido', pagina: '1' }).pessoas).toEqual([])
  })

  it('DIZ-003-R06: uma sugestão só, na ordem, e nunca o repetido', () => {
    const tudo = { aniversario: null, telefone: null, mirim: true }
    expect(sugestaoDaMesa(pessoa(tudo))).toEqual({ falta: 'aniversario', telefone: null })
    expect(sugestaoDaMesa(pessoa({ telefone: null, mirim: true }))?.falta).toBe('telefone')
    expect(sugestaoDaMesa(pessoa({ mirim: true }))?.falta).toBe('responsavel')
    const importado = pessoa({ pendencias: ['ddd_presumido'] })
    expect(sugestaoDaMesa(importado)).toEqual({ falta: 'telefone', telefone: importado.telefone })
    expect(sugestaoDaMesa(pessoa({ pendencias: ['possivel_repetido'] }))).toBeNull()
  })

  it('DIZ-003-R05: o próximo segue a lista e o filtro, mesmo se a pessoa já saiu dela', () => {
    const com = (id: string, dados: Partial<DadosQueFaltam> = {}) => ({
      ...pessoa(dados),
      id,
      codigo: 1,
      nome: id,
    })
    const lista = [
      com('a', { aniversario: null }),
      com('b'),
      com('c', { telefone: null }),
      com('d', { aniversario: null }),
    ]
    expect(proximoACompletar(lista, 'a', null)).toBe('c')
    expect(proximoACompletar(lista, 'a', 'aniversario')).toBe('d')
    expect(proximoACompletar(lista, 'b', null)).toBe('c')
    expect(proximoACompletar(lista, 'd', null)).toBeNull()
    expect(proximoACompletar(lista, 'x', null)).toBeNull()
    expect(enderecoDoProximo('c', 'telefone')).toBe('/dizimo/completar/c?falta=telefone')
    expect(enderecoDoProximo(null, null)).toBe('/dizimo/completar?fim=1')
  })

  it('o endereço guarda o filtro e a página', () => {
    expect(lerFalta('telefone')).toBe('telefone')
    expect(lerFalta('email')).toBeNull()
    expect(enderecoDeCompletar({ falta: null })).toBe('/dizimo/completar')
    expect(enderecoDeCompletar({ falta: 'telefone', pagina: 2 })).toBe(
      '/dizimo/completar?falta=telefone&pagina=2',
    )
  })
})

describe('valor por extenso', () => {
  it.each([
    [1, 'um real'],
    [0.01, 'um centavo'],
    [100, 'cem reais'],
    [121.5, 'cento e vinte e um reais e cinquenta centavos'],
    [1000, 'mil reais'],
    [1100, 'mil e cem reais'],
    [1020, 'mil e vinte reais'],
    [1234.56, 'mil duzentos e trinta e quatro reais e cinquenta e seis centavos'],
    [21000, 'vinte e um mil reais'],
    [2_000_000, 'dois milhões de reais'],
  ])('%s → %s', (valor, texto) => expect(porExtenso(valor)).toBe(texto))

  it('recusa zero e negativo', () => {
    expect(() => porExtenso(0)).toThrow(RangeError)
    expect(() => porExtenso(-1)).toThrow(RangeError)
  })
})

describe('N03: histórico', () => {
  const linha = (dados: Partial<RegistroHistorico>): RegistroHistorico => ({
    ocorridoEm: '2027-01-03T11:40:00Z',
    quem: 'Ana',
    acao: 'update',
    entidade: 'pessoa',
    campos: [],
    ...dados,
  })

  it('junta em um ato as linhas da mesma gravação', () => {
    const eventos = resumirHistorico([
      linha({ campos: ['telefone', 'nascimento_dia', 'nascimento_mes', 'atualizado_em'] }),
      linha({ entidade: 'dizimista', campos: ['pastorais', 'atualizado_por'] }),
      linha({ ocorridoEm: '2027-01-02T11:40:00Z', acao: 'insert', entidade: 'dizimista' }),
      linha({ ocorridoEm: '2027-01-02T11:40:00Z', campos: ['nome'] }),
    ])
    expect(eventos.map((e) => e.texto)).toEqual([
      'Alterou: telefone, aniversário, pastorais',
      'Inscreveu',
    ])
  })
})

describe('DIZ-001-R11: o cartão no histórico', () => {
  it.each([
    ['assinou', 'Marcou o cartão de aniversário como assinado'],
    ['entregou', 'Entregou o cartão de aniversário'],
    ['desfez_assinatura', 'Desfez a assinatura do cartão de aniversário'],
    ['desfez_entrega', 'Desfez a entrega do cartão de aniversário'],
  ])('%s → %s', (acao, texto) => {
    const registro = {
      ocorridoEm: '2027-01-03T11:40:00Z',
      quem: 'Rita',
      acao,
      entidade: 'cartao_aniversario',
      campos: ['assinado_em', 'assinado_por'],
    }
    expect(resumirHistorico([registro])[0]!.texto).toBe(texto)
  })
})

describe('o resumo do Conselho (DIZ-002-R06)', () => {
  it('o ano do endereço, ou o atual quando não serve', () => {
    expect(lerAno('2026', '2027-03-10')).toBe(2026)
    for (const ano of [undefined, '', '26', '1999', '2028', ['2026'], '2026-01']) {
      expect(lerAno(ano, '2027-03-10'), String(ano)).toBe(2027)
    }
  })

  it('mês sem lote não é zero, e o que não chegou não aparece', () => {
    const linhas = [
      { mes: '2027-01-01', total: 60, contribuintes: null },
      { mes: '2027-03-01', total: 0, contribuintes: null },
    ]
    expect(mesesDoAno(2027, linhas, '2027-03-10')).toEqual([
      { mes: '2027-01-01', nome: 'janeiro', emAndamento: false, soma: linhas[0] },
      { mes: '2027-02-01', nome: 'fevereiro', emAndamento: false, soma: null },
      { mes: '2027-03-01', nome: 'março', emAndamento: true, soma: linhas[1] },
    ])
    expect(mesesDoAno(2026, [], '2027-03-10')).toHaveLength(12)
  })
})

describe('a mesa', () => {
  const registro = (dados: Partial<Registro> = {}): Registro => ({
    id: '1',
    dizimista: { id: 'd', codigo: 1, nome: 'Rosa Teste' },
    competencia: '2027-01-01',
    valor: 50,
    forma: 'dinheiro',
    dataPagamento: '2027-01-03',
    quem: 'Ana',
    em: '2027-01-03T12:10:00Z',
    estornadoEm: null,
    estornadoPor: null,
    motivoEstorno: null,
    corrige: false,
    envio: 'e',
    ...dados,
  })

  it('M04: dá nome ao lote', () => {
    const missa = { origem: 'missa', data: '2027-01-03', horario: '09:00' } as const
    expect(nomeDoLote(missa)).toBe('Missa de domingo, 9h')
    expect(nomeDoLote({ ...missa, data: '2027-01-02', horario: '18:30' })).toBe(
      'Missa de sábado, 18h30',
    )
    expect(nomeDoLote({ ...missa, origem: 'pix_direto', horario: null })).toBe('PIX direto')
  })

  it('M26: conta quem registrou, sem as estornadas', () => {
    const lista = [
      registro(),
      registro({ quem: 'Rita' }),
      registro({ quem: 'Rita' }),
      registro({ estornadoEm: '2027-01-03T12:20:00Z' }),
    ]
    expect(quemRegistrou(lista)).toEqual([
      { quem: 'Rita', total: 2 },
      { quem: 'Ana', total: 1 },
    ])
  })

  it('percebe correção feita depois do fechamento', () => {
    const estado = (fechadoEm: string | null, r: Registro) =>
      ({ lote: { fechadoEm }, registros: [r] }) as unknown as EstadoDoLote
    expect(corrigidoDepoisDeFechar(estado(null, registro()))).toBe(false)
    expect(corrigidoDepoisDeFechar(estado('2027-01-03T13:00:00+00:00', registro()))).toBe(false)
    const estornada = registro({ estornadoEm: '2027-01-03T14:00:00Z' })
    expect(corrigidoDepoisDeFechar(estado('2027-01-03T13:00:00+00:00', estornada))).toBe(true)
  })

  it('N03: histórico do lote em palavras', () => {
    const linha = { quem: 'Ana', entidade: 'lote_lancamento', campos: [] as string[] }
    const eventos = resumirHistorico([
      { ...linha, ocorridoEm: '3', acao: 'update', campos: ['contado_dinheiro', 'status'] },
      { ...linha, ocorridoEm: '2', acao: 'update', campos: ['horario'] },
      { ...linha, ocorridoEm: '1', acao: 'insert' },
    ])
    expect(eventos.map((e) => e.texto)).toEqual([
      'Fechou o lote',
      'Mudou o horário da missa',
      'Abriu o lote',
    ])
  })
})

describe('recibos', () => {
  const uma: ContribuicaoDaPessoa = {
    envio: 'a',
    competencia: '2027-02-01',
    valor: 0.1,
    forma: 'pix',
    data: '2027-01-03',
    estornada: false,
  }

  it('vários meses de uma vez são uma linha só; o mês estornado fica à parte', () => {
    const grupos = agruparPorEnvio([
      uma,
      { ...uma, competencia: '2027-01-01', valor: 0.2 },
      { ...uma, competencia: '2027-03-01', estornada: true },
      { ...uma, envio: 'b' },
    ])
    expect(grupos.map((g) => [g.envio, g.meses.length, g.total, g.estornada])).toEqual([
      ['a', 2, 0.3, false],
      ['a', 1, 0.1, true],
      ['b', 1, 0.1, false],
    ])
    expect(nomeDosMeses(grupos[0]!.meses)).toBe('janeiro de 2027 a fevereiro de 2027')
    expect(nomeDosMeses(grupos[2]!.meses)).toBe('fevereiro de 2027')
  })

  it('M24: o extrato aponta só a forma que não bateu', () => {
    const linhas = linhasDoExtrato(
      { dinheiro: 50, debito: 20, credito: 0, pix: 10 },
      { dinheiro: 45, debito: 20 },
    )
    expect(linhas.map((l) => l.diferenca)).toEqual([-5, null, null, null])
  })

  it('DIZ-002-R01: a quantidade vem antes da forma, e o extrato antigo fica sem ela', () => {
    const valores = { dinheiro: 50, debito: 0, credito: 200, pix: 10 }
    const rotulos = (quantas?: typeof valores) =>
      linhasDoExtrato({ ...valores, quantas }, {}).map((l) => l.rotulo)
    expect(rotulos({ dinheiro: 2, debito: 0, credito: 10, pix: 1 })).toEqual([
      '2x Dinheiro',
      '0x Cartão de débito',
      '10x Cartão de crédito',
      '1x PIX',
    ])
    expect(rotulos()).toEqual(['Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'PIX'])
  })

  it('preferência adulterada no cookie volta ao padrão', () => {
    expect(lerPapel('a4')).toBe('a4')
    expect(lerPapel('x')).toBe('bobina')
    expect(lerEscolhaRecibo('cupom')).toBe('cupom')
    expect(lerEscolhaRecibo(undefined)).toBe('nao')
  })
})

describe('DIZ-004: a conferência na mesa', () => {
  it('R10: quantas correções esperam', () => {
    expect(correcoesEsperando(1)).toBe('1 correção esperando aprovação')
    expect(correcoesEsperando(2)).toBe('2 correções esperando aprovação')
  })

  const base = { em: null, eu: false, noLugarDe: [] }
  const joao = { ...base, id: 'j', quem: 'João' }
  const ana = { ...base, id: 'a', quem: 'Ana' }
  const aprovada = { em: '2027-01-03T14:40:00Z' }

  it.each([
    [[joao, ana], 'Falta a aprovação de João e Ana.'],
    [[{ ...joao, ...aprovada }, ana], 'Falta a aprovação de Ana.'],
    [[joao, ana, { ...ana, quem: 'Pedro' }], 'Falta a aprovação de João, Ana e Pedro.'],
    [[{ ...joao, ...aprovada }], null],
  ])('R02: quem falta', (aprovacoes, frase) => expect(faltaAprovar(aprovacoes)).toBe(frase))

  it.each([
    ['sozinho fecha direto', false, [], 'fechar'],
    ['com outra pessoa, pede', false, [joao], 'pedir'],
    ['espera quem falta', true, [{ ...joao, ...aprovada }, ana], 'esperar'],
    ['todos aprovaram', true, [{ ...joao, ...aprovada }], 'fechar'],
  ] as const)('R02, R04 e R08: %s', (_, emConferencia, aprovacoes, fase) =>
    expect(faseDoFechamento({ lote: { emConferencia }, aprovacoes })).toBe(fase),
  )

  it('R05 e R06: quem pode ser indicado', () => {
    const pessoas = [
      { id: 'r', nome: 'Rosa', fecha: true },
      { id: 'j', nome: 'João', fecha: true },
      { id: 'p', nome: 'Padre', fecha: false },
    ]
    const nomes = (lista: readonly { nome: string }[]) => lista.map((p) => p.nome)
    expect(nomes(paraConferir(pessoas, 'r', 'j'))).toEqual(['Padre'])
    expect(nomes(paraFechar(pessoas, 'r'))).toEqual(['João'])
  })

  it('R01 e R06: quem fecha', () => {
    expect(fraseDeQuemFecha('Rosa', { id: 'r', nome: 'Rosa', indicadoPor: null })).toBe(
      'Aberto por Rosa. Só quem abriu fecha este lote.',
    )
    expect(fraseDeQuemFecha('Rosa', { id: 'j', nome: 'João', indicadoPor: 'Padre' })).toBe(
      'Aberto por Rosa. Quem fecha é João, por indicação de Padre.',
    )
  })

  const linha = (dados: Partial<RegistroHistorico>): RegistroHistorico => ({
    ocorridoEm: '2027-01-03T11:40:00Z',
    quem: 'Ana',
    acao: 'update',
    entidade: 'lote_lancamento',
    campos: [],
    ...dados,
  })
  const caiu = linha({ entidade: 'lote_aprovacao', campos: ['caiu_em'], detalhe: 'João' })
  it.each([
    [
      [linha({ campos: ['conferencia_pedida_em', 'conferencia_pedida_por'] })],
      'Pediu a conferência',
    ],
    [[linha({ entidade: 'lote_aprovacao', acao: 'insert' })], 'Conferiu e aprovou'],
    [
      [
        linha({ entidade: 'contribuicao' }),
        linha({ entidade: 'contribuicao', acao: 'insert' }),
        linha({
          entidade: 'correcao_pedida',
          acao: 'aprovou',
          detalhe: 'a correção pedida por João: valor errado',
        }),
      ],
      'Aprovou a correção pedida por João: valor errado',
    ],
    [
      [linha({ entidade: 'lote_indicacao', acao: 'insert', detalhe: 'João para fechar: viajou' })],
      'Indicou João para fechar: viajou',
    ],
    [
      [linha({ entidade: 'contribuicao', acao: 'insert' }), linha({ campos: ['versao'] }), caiu],
      'Registrou uma contribuição. Caiu a aprovação de João',
    ],
    [
      [linha({ campos: ['conferencia_pedida_em'] }), caiu, { ...caiu, detalhe: 'Rita' }],
      'Mudou o dinheiro contado. Caíram as aprovações de João e Rita',
    ],
  ])('R09: o histórico conta', (linhas, texto) =>
    expect(resumirHistorico(linhas).map((e) => e.texto)).toEqual([texto]),
  )
})

describe('DIZ-002-R01 e R03: o total do período', () => {
  const lote = (dados: object) => ({
    situacao: 'fechado' as const,
    contribuicoes: 1,
    total: 0,
    formas: { dinheiro: 0, debito: 0, credito: 0, pix: 0 },
    quantas: { dinheiro: 0, debito: 0, credito: 0, pix: 0 },
    ...dados,
  })

  it('soma os lotes por forma, sem erro de centavo', () => {
    expect(
      somarLotes([
        lote({
          total: 0.1,
          formas: { dinheiro: 0.1, debito: 0, credito: 0, pix: 0 },
          quantas: { dinheiro: 1, debito: 0, credito: 0, pix: 0 },
        }),
        lote({
          situacao: 'aberto',
          contribuicoes: 3,
          total: 50.2,
          formas: { dinheiro: 0.2, debito: 0, credito: 0, pix: 50 },
          quantas: { dinheiro: 2, debito: 0, credito: 0, pix: 1 },
        }),
        lote({ situacao: 'divergente', contribuicoes: 0 }),
      ]),
    ).toEqual({
      total: 50.3,
      formas: { dinheiro: 0.3, debito: 0, credito: 0, pix: 50 },
      quantas: { dinheiro: 3, debito: 0, credito: 0, pix: 1 },
      contribuicoes: 4,
      abertos: 1,
    })
  })

  it('avisa quantos lotes ainda estão abertos', () => {
    expect(fraseDeAbertos(1)).toBe('1 lote ainda aberto: os valores podem mudar')
    expect(fraseDeAbertos(2)).toBe('2 lotes ainda abertos: os valores podem mudar')
  })
})

describe('DIZ-002-R02: o fim de semana', () => {
  const hoje = '2026-12-30' // quarta
  const virada = { tipo: 'fim-de-semana', inicio: '2026-12-28', fim: '2027-01-03' } as const
  const dezembro = { tipo: 'mes', inicio: '2026-12-01', fim: '2026-12-31' } as const

  it('vai de segunda a domingo, atravessando o ano', () => {
    expect(lerPeriodo({ domingo: '2027-01-03' }, hoje)).toEqual(virada)
    // Qualquer dia da semana leva à semana dele.
    expect(lerPeriodo({ domingo: '2026-12-28' }, hoje)).toEqual(virada)
    expect(lerPeriodo({ domingo: '2027-01-04' }, hoje).inicio).toBe('2027-01-04')
  })

  it.each([
    ['segunda', '2026-12-28', '2026-12-27'],
    ['sexta', '2027-01-01', '2026-12-27'],
    ['sábado', '2027-01-02', '2027-01-03'],
    ['domingo', '2027-01-03', '2027-01-03'],
  ])('sem data válida, na %s abre o certo', (_, dia, domingo) => {
    expect(lerPeriodo({ domingo: '2027-02-31' }, dia).fim).toBe(domingo)
    expect(lerPeriodo({ domingo: '' }, dia).fim).toBe(domingo)
  })

  it('sem nada no endereço, ou com mês inválido, abre o mês atual', () => {
    expect(lerPeriodo({}, hoje)).toEqual(dezembro)
    expect(lerPeriodo({ mes: '2026-13' }, hoje)).toEqual(dezembro)
    expect(lerPeriodo({ mes: '2026-02' }, hoje).fim).toBe('2026-02-28')
  })

  it('anda para o anterior e o seguinte', () => {
    expect(vizinho(virada, 1)).toMatchObject({ inicio: '2027-01-04', fim: '2027-01-10' })
    expect(vizinho(virada, -1)).toMatchObject({ inicio: '2026-12-21', fim: '2026-12-27' })
    expect(vizinho(dezembro, 1)).toMatchObject({ inicio: '2027-01-01', fim: '2027-01-31' })
  })

  it('ao trocar o tipo, fica perto de onde estava', () => {
    expect(trocarTipo(dezembro, hoje).fim).toBe('2026-12-27')
    expect(trocarTipo(lerPeriodo({ mes: '2026-10' }, hoje), hoje).fim).toBe('2026-10-25')
    expect(trocarTipo(virada, '2027-02-10').inicio).toBe('2027-01-01')
  })

  it('na semana de hoje, volta ao mês de hoje, e não ao do domingo', () => {
    const sabado = '2026-10-31'
    const semana = trocarTipo(lerPeriodo({}, sabado), sabado)
    expect(semana.fim).toBe('2026-11-01')
    expect(trocarTipo(semana, sabado).inicio).toBe('2026-10-01')
  })

  it('das datas de um extrato guardado', () => {
    expect(periodoDasDatas(virada.inicio, virada.fim)).toEqual(virada)
    expect(periodoDasDatas(dezembro.inicio, dezembro.fim)).toEqual(dezembro)
    // Segunda, dia 1.
    expect(periodoDasDatas('2027-02-01', '2027-02-07')?.tipo).toBe('fim-de-semana')
    // Nem semana nem mês inteiros.
    expect(periodoDasDatas('2027-01-10', '2027-01-20')).toBeNull()
    expect(periodoDasDatas('2027-01-05', '2027-01-11')).toBeNull()
  })

  it('o nome e o endereço', () => {
    expect(nomeDoPeriodo(virada)).toBe('28/12/2026 a 03/01/2027')
    expect(nomeDoPeriodo(dezembro)).toBe('dezembro de 2026')
    expect(enderecoDoPeriodo(virada)).toBe('/dizimo/prestacao-de-contas?domingo=2027-01-03')
    expect(enderecoDoPeriodo(dezembro)).toBe('/dizimo/prestacao-de-contas?mes=2026-12')
  })
})

describe('DIZ-002-R08: os dias da Secretaria', () => {
  const lote = (data: string, origem = 'secretaria' as const) => ({ id: data, data, origem })

  it('de segunda a sábado, cada dia com os lotes dele', () => {
    const dias = diasDaSecretaria('2026-12-28', [
      lote('2026-12-30'),
      lote('2026-12-30'),
      { ...lote('2026-12-29'), origem: 'missa' as const },
    ])
    expect(dias.map((d) => [d.data, d.lotes.length])).toEqual([
      ['2026-12-28', 0],
      ['2026-12-29', 0],
      ['2026-12-30', 2],
      ['2026-12-31', 0],
      ['2027-01-01', 0],
      ['2027-01-02', 0],
    ])
  })

  it('o domingo só aparece se tiver lote: senão, o valor somaria sem se ver', () => {
    expect(diasDaSecretaria('2026-12-28', [lote('2027-01-03')]).at(-1)?.data).toBe('2027-01-03')
  })

  it.each([
    [{ origem: 'secretaria', data: '2026-12-29' }, ['secretaria', '2026-12-29', null]],
    // Sábado: se a pessoa trocar para missa, o horário já é do dia.
    [{ origem: 'secretaria', data: '2026-12-26' }, ['secretaria', '2026-12-26', '16:00']],
    [{ origem: 'secretaria', data: '2026-12-31' }, ['secretaria', '2026-12-30', null]],
    [{ origem: 'secretaria', data: '2027-02-31' }, ['secretaria', '2026-12-30', null]],
    [{ origem: 'outra', data: '2026-12-27', horario: '09:00' }, ['missa', '2026-12-27', '09:00']],
    [{}, ['missa', '2026-12-30', null]],
  ])('do endereço %o', (endereco, [origem, data, horario]) =>
    expect(lerAbertura(endereco, '2026-12-30', '10:00')).toEqual({ origem, data, horario }),
  )
})

describe('DIZ-002-R05: o texto para o grupo', () => {
  const totais = {
    total: 300,
    formas: { dinheiro: 200, debito: 0, credito: 0, pix: 100 },
    quantas: { dinheiro: 2, debito: 0, credito: 0, pix: 1 },
    contribuicoes: 3,
    abertos: 0,
  }
  const emReais = (valor: number) => `R$ ${valor},00`

  it('traz o que é, as formas, a quantidade e o total', () => {
    expect(textoDoExtrato(['Missa de domingo, 9h', '03/01/2027'], totais, emReais)).toBe(
      [
        'Dízimo',
        'Missa de domingo, 9h',
        '03/01/2027',
        '',
        '2x Dinheiro: R$ 200,00',
        '0x Cartão de débito: R$ 0,00',
        '0x Cartão de crédito: R$ 0,00',
        '1x PIX: R$ 100,00',
        '',
        '3 contribuições',
        'Total: R$ 300,00',
      ].join('\n'),
    )
  })

  it('do lote: sem as estornadas, e sem nenhum nome dos que o lote traz', () => {
    const registro = (id: string, valor: number, estornadoEm: string | null = null): Registro => ({
      id,
      dizimista: { id: 'd', codigo: 4321, nome: 'Rosa Teste' },
      competencia: '2027-01-01',
      valor,
      forma: 'dinheiro',
      dataPagamento: '2027-01-05',
      quem: 'Ana',
      em: '2027-01-05T12:10:00Z',
      estornadoEm,
      estornadoPor: estornadoEm && 'Bento',
      motivoEstorno: null,
      corrige: false,
      envio: id,
    })
    const lote: Lote = {
      id: 'l',
      origem: 'secretaria',
      data: '2027-01-05',
      horario: null,
      situacao: 'divergente',
      recebidoPor: 'Marta',
      abertoPor: 'Ana',
      abertoEm: '2027-01-05T12:00:00Z',
      fechadoPor: 'Ana',
      fechadoEm: '2027-01-05T13:00:00Z',
      contado: { dinheiro: 40 },
      justificativa: 'Rosa levou o troco',
      semConferencia: true,
      emConferencia: false,
      versao: 1,
    }
    const registros = [registro('a', 50), registro('b', 7, '2027-01-05T12:20:00Z')]
    expect(extratoDoLote({ lote, registros }, emReais)).toBe(
      [
        'Dízimo',
        'Recebido na Secretaria',
        '05/01/2027',
        '',
        '1x Dinheiro: R$ 50,00',
        '0x Cartão de débito: R$ 0,00',
        '0x Cartão de crédito: R$ 0,00',
        '0x PIX: R$ 0,00',
        '',
        '1 contribuição',
        'Total: R$ 50,00',
      ].join('\n'),
    )
  })

  it('com lote aberto, diz que pode mudar', () => {
    const texto = textoDoExtrato(['janeiro de 2027'], { ...totais, abertos: 2 }, emReais)
    expect(texto.endsWith('\n\n2 lotes ainda abertos: os valores podem mudar.')).toBe(true)
  })
})

describe('meses que uma lista oferece', () => {
  it('um ano para cada lado, e o gravado entra mesmo fora da faixa', () => {
    const meses = mesesAoRedor('2027-01-15')
    expect([meses.length, meses[0], meses.at(-1)]).toEqual([25, '2026-01-01', '2028-01-01'])
    expect(mesesAoRedor('2027-01-15', '2026-05-01')).toEqual(meses)
    expect(mesesAoRedor('2027-01-15', '2025-12-01')).toEqual(['2025-12-01', ...meses])
  })
})
