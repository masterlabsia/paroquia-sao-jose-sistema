import { describe, expect, it } from 'vitest'

import { lerBase, prepararImportacao } from './importacao'
import { lerCadastro, lerCompletar } from './leitura-cadastro'

const HOJE = '2027-01-03'

function ler(campos: Record<string, string>) {
  const formulario = new FormData()
  const minimo = { nome: 'Rosa Teste', telefone: '21 90000-0000' }
  for (const [c, v] of Object.entries({ ...minimo, ...campos })) formulario.set(c, v)
  return lerCadastro(formulario, HOJE)
}
const erros = (campos: Record<string, string>) => {
  const lido = ler(campos)
  return 'erros' in lido ? Object.keys(lido.erros) : []
}
const dados = (campos: Record<string, string>) => {
  const lido = ler(campos)
  if ('erros' in lido) throw new Error(JSON.stringify(lido.erros))
  return lido.dados
}

describe('M15: leitura do formulário', () => {
  it('aceita só nome e telefone, e aponta o campo que falta', () => {
    expect(dados({})).toMatchObject({ nome: 'Rosa Teste', telefone: '21900000000', endereco: {} })
    expect(erros({ nome: ' ', telefone: '' })).toEqual(['nome', 'telefone'])
    expect(erros({ telefone: '123' })).toEqual(['telefone'])
  })

  it('cidade e UF já preenchidas não viram endereço sozinhas', () => {
    expect(dados({ cidade: 'Rio de Janeiro', uf: 'RJ' }).endereco).toEqual({})
    expect(dados({ cidade: 'Rio de Janeiro', uf: 'rj', cep: '20000-000' }).endereco).toEqual({
      cidade: 'Rio de Janeiro',
      uf: 'RJ',
      cep: '20000000',
    })
    expect(erros({ cep: '123' })).toEqual(['cep'])
  })

  it('aniversário: ano opcional, 29/02 vale, data impossível não', () => {
    const nascer = (dia: string, mes: string, ano = '') => ({
      nascimento_dia: dia,
      nascimento_mes: mes,
      nascimento_ano: ano,
    })
    expect(dados(nascer('29', '2'))).toMatchObject({ nascimento_dia: 29, nascimento_ano: null })
    expect(erros(nascer('29', '2', '2001'))).toEqual(['nascimento_dia'])
    expect(erros(nascer('12', ''))).toEqual(['nascimento_mes'])
    expect(erros(nascer('', '', '1980'))).toEqual(['nascimento_dia'])
    expect(erros(nascer('4', '1', '2027'))).toEqual(['nascimento_ano'])
    expect(erros(nascer('4', '1', '80'))).toEqual(['nascimento_ano'])
  })

  it('casamento com ou sem barras; "desde" é mês e ano', () => {
    expect(dados({ casamento_em: '12051990' }).casamento_em).toBe('1990-05-12')
    expect(erros({ casamento_em: '31/02/1990' })).toEqual(['casamento_em'])
    expect(dados({ desde_mes: '3', desde_ano: '2015' }).dizimista_desde).toBe('2015-03-01')
    expect(erros({ desde_ano: '2015' })).toEqual(['desde_mes'])
    expect(erros({ desde_mes: '2', desde_ano: '2027' })).toEqual(['desde_ano'])
  })

  it('M17: responsável só vai junto quando é mirim', () => {
    expect(dados({ responsavel_nome: 'Ana' }).responsavel_nome).toBeNull()
    expect(dados({ mirim: 'on', responsavel_nome: 'Ana' }).responsavel_nome).toBe('Ana')
  })

  it('M16: o aviso só é enviado quando marcado', () => {
    expect(dados({})).not.toHaveProperty('aviso_versao')
    expect(dados({ aviso: 'on' }).aviso_versao).toBe('1')
  })
})

describe('DIZ-003-R05: completar só o que falta', () => {
  type Pessoa = Parameters<typeof lerCompletar>[1]
  const completar = (campos: Record<string, string>, pessoa: Partial<Pessoa> = {}) => {
    const formulario = new FormData()
    for (const [c, v] of Object.entries(campos)) formulario.set(c, v)
    return lerCompletar(
      formulario,
      {
        aniversario: null,
        telefone: null,
        mirim: false,
        temResponsavel: false,
        pendencias: [],
        ...pessoa,
      },
      HOJE,
    )
  }
  const errosDe = (...args: Parameters<typeof completar>) => {
    const lido = completar(...args)
    return 'erros' in lido ? Object.keys(lido.erros) : []
  }
  const doze = { nascimento_dia: '12', nascimento_mes: '1' }

  it('grava só o que foi preenchido, e recusa data impossível', () => {
    expect(completar({ ...doze, telefone: '' })).toEqual({
      dados: { nascimento_dia: 12, nascimento_mes: 1 },
      codigoResponsavel: null,
      mantidos: [],
    })
    expect(errosDe({ nascimento_dia: '31', nascimento_mes: '2' })).toEqual(['nascimento_dia'])
    expect(errosDe({ nascimento_dia: '12' })).toEqual(['nascimento_mes'])
    expect(errosDe({ telefone: '123' })).toEqual(['telefone'])
    expect(completar({})).toMatchObject({ dados: {}, mantidos: [] })
  })

  it('o que outra pessoa completou antes fica, e a tela sabe', () => {
    const lido = completar(
      { ...doze, telefone: '21 90000-0001' },
      { aniversario: { dia: 3, mes: 5 } },
    )
    expect(lido).toMatchObject({ dados: { telefone: '21900000001' }, mantidos: ['aniversario'] })
    expect(lido).not.toHaveProperty('dados.nascimento_dia')
  })

  it('telefone a conferir: marcar ou repetir o número confirma; outro número troca', () => {
    const importado = { telefone: '21900000000', pendencias: ['ddd_presumido'] }
    const confirma = { dados: { pendencias_resolvidas: expect.arrayContaining(['ddd_presumido']) } }
    expect(completar({ telefone_certo: 'on' }, importado)).toMatchObject(confirma)
    expect(completar({ telefone: '90000-0000' }, importado)).toMatchObject(confirma)
    expect(completar({ telefone_certo: 'on', telefone: '11 90000-0000' }, importado)).toMatchObject(
      { dados: { telefone: '11900000000' } },
    )
    expect(errosDe({ telefone_certo: 'on' })).toEqual(['telefone'])
  })

  it('responsável só para mirim, e o repetido só com a marca', () => {
    expect(completar({ responsavel_nome: 'Ana' })).toMatchObject({ dados: {} })
    expect(completar({ responsavel_codigo: '7' }, { mirim: true })).toMatchObject({
      dados: {},
      codigoResponsavel: 7,
    })
    expect(errosDe({ responsavel_codigo: 'x' }, { mirim: true })).toEqual(['responsavel_codigo'])
    expect(completar({ nao_repetido: 'on' }, { pendencias: ['possivel_repetido'] })).toMatchObject({
      dados: { pendencias_resolvidas: ['possivel_repetido'] },
    })
  })
})

describe('importação, com arquivo fictício', () => {
  const BASE = `# Painel

R$ 10,00

1 de 8 dizimistas

Jan

**Contribuíram este mês**

ROSA DE TESTE\\
01/01/2027 · Dinheiro **R$ 10,00**

**Ainda não contribuíram**

Bruno Exemplo\\
· 90000-0001

Bruno Exemplo\\
· 90000-0002

Carla Modelo Fictícia\\
· 21 90000-0003

Carla Modelo Fictisia\\
· (21) 2000-0004

Davi Exemplo\\
· 2000-0005

Elisa Amostra\\
· 21 900000-00000

Z\\
· 21 90000-0008
`
  const { linhas, esperado } = lerBase(BASE)
  const prontas = prepararImportacao(linhas)
  const pendencias = (nome: string) =>
    prontas.filter((l) => l.nome === nome).map((l) => l.pendencias)

  it('lê todos, confere o total e ordena por nome', () => {
    expect(esperado).toBe(8)
    expect(linhas).toHaveLength(8)
    expect(prontas[0]!.nome).toBe('Bruno Exemplo')
    expect(prontas.at(-2)).toMatchObject({ nome: 'Rosa de Teste', telefone: null })
  })

  it('marca o que precisa ser conferido, sem unir ninguém', () => {
    expect(pendencias('Bruno Exemplo')).toEqual([
      ['ddd_presumido', 'possivel_repetido'],
      ['ddd_presumido', 'possivel_repetido'],
    ])
    expect(pendencias('Carla Modelo Fictícia')).toEqual([['possivel_repetido']])
    expect(pendencias('Davi Exemplo')).toEqual([['ddd_presumido']])
    expect(pendencias('Elisa Amostra')).toEqual([['telefone_invalido']])
    expect(pendencias('Rosa de Teste')).toEqual([['sem_telefone']])
    expect(pendencias('Z')).toEqual([['nome_incompleto']])
  })

  it('a chave é estável e única: repetir não duplica', () => {
    const chaves = prontas.map((l) => l.chave)
    expect(new Set(chaves).size).toBe(8)
    expect(prepararImportacao(lerBase(BASE).linhas).map((l) => l.chave)).toEqual(chaves)
  })
})
