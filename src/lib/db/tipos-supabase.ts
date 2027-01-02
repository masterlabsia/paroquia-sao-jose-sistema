export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          acao: string
          ator_id: string | null
          ator_origem: string | null
          ator_papel: Database['public']['Enums']['papel_sistema'] | null
          campos_sensiveis_alterados: string[] | null
          entidade: string
          entidade_id: string | null
          id: number
          ip: unknown
          ocorrido_em: string
          payload_diff: Json | null
          user_agent: string | null
        }
        Insert: {
          acao: string
          ator_id?: string | null
          ator_origem?: string | null
          ator_papel?: Database['public']['Enums']['papel_sistema'] | null
          campos_sensiveis_alterados?: string[] | null
          entidade: string
          entidade_id?: string | null
          id?: never
          ip?: unknown
          ocorrido_em?: string
          payload_diff?: Json | null
          user_agent?: string | null
        }
        Update: {
          acao?: string
          ator_id?: string | null
          ator_origem?: string | null
          ator_papel?: Database['public']['Enums']['papel_sistema'] | null
          campos_sensiveis_alterados?: string[] | null
          entidade?: string
          entidade_id?: string | null
          id?: never
          ip?: unknown
          ocorrido_em?: string
          payload_diff?: Json | null
          user_agent?: string | null
        }
        Relationships: []
      }
      cartao_aniversario: {
        Row: {
          ano: number
          assinado_em: string | null
          assinado_por: string | null
          dizimista_id: string
          entregue_em: string | null
          entregue_por: string | null
          id: string
        }
        Insert: {
          ano: number
          assinado_em?: string | null
          assinado_por?: string | null
          dizimista_id: string
          entregue_em?: string | null
          entregue_por?: string | null
          id?: string
        }
        Update: {
          ano?: number
          assinado_em?: string | null
          assinado_por?: string | null
          dizimista_id?: string
          entregue_em?: string | null
          entregue_por?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'cartao_aniversario_dizimista_id_fkey'
            columns: ['dizimista_id']
            isOneToOne: false
            referencedRelation: 'dizimista'
            referencedColumns: ['id']
          },
        ]
      }
      contribuicao: {
        Row: {
          competencia: string
          data_pagamento: string
          dizimista_id: string
          envio_id: string
          estornado_em: string | null
          estornado_por: string | null
          forma: Database['public']['Enums']['forma_contribuicao']
          id: string
          lancado_em: string
          lancado_por: string
          lote_id: string
          motivo_estorno: string | null
          substitui_id: string | null
          valor: number
        }
        Insert: {
          competencia: string
          data_pagamento: string
          dizimista_id: string
          envio_id: string
          estornado_em?: string | null
          estornado_por?: string | null
          forma: Database['public']['Enums']['forma_contribuicao']
          id?: string
          lancado_em?: string
          lancado_por: string
          lote_id: string
          motivo_estorno?: string | null
          substitui_id?: string | null
          valor: number
        }
        Update: {
          competencia?: string
          data_pagamento?: string
          dizimista_id?: string
          envio_id?: string
          estornado_em?: string | null
          estornado_por?: string | null
          forma?: Database['public']['Enums']['forma_contribuicao']
          id?: string
          lancado_em?: string
          lancado_por?: string
          lote_id?: string
          motivo_estorno?: string | null
          substitui_id?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: 'contribuicao_dizimista_id_fkey'
            columns: ['dizimista_id']
            isOneToOne: false
            referencedRelation: 'dizimista'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'contribuicao_lote_id_fkey'
            columns: ['lote_id']
            isOneToOne: false
            referencedRelation: 'lote_lancamento'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'contribuicao_substitui_id_fkey'
            columns: ['substitui_id']
            isOneToOne: true
            referencedRelation: 'contribuicao'
            referencedColumns: ['id']
          },
        ]
      }
      correcao_pedida: {
        Row: {
          aprovada: boolean | null
          competencia: string | null
          contribuicao_id: string
          decidido_em: string | null
          decidido_por: string | null
          dizimista_id: string | null
          envio_id: string | null
          forma: Database['public']['Enums']['forma_contribuicao'] | null
          id: string
          lote_id: string
          motivo: string
          motivo_recusa: string | null
          pedido_em: string
          pedido_por: string
          valor: number | null
        }
        Insert: {
          aprovada?: boolean | null
          competencia?: string | null
          contribuicao_id: string
          decidido_em?: string | null
          decidido_por?: string | null
          dizimista_id?: string | null
          envio_id?: string | null
          forma?: Database['public']['Enums']['forma_contribuicao'] | null
          id?: string
          lote_id: string
          motivo: string
          motivo_recusa?: string | null
          pedido_em?: string
          pedido_por: string
          valor?: number | null
        }
        Update: {
          aprovada?: boolean | null
          competencia?: string | null
          contribuicao_id?: string
          decidido_em?: string | null
          decidido_por?: string | null
          dizimista_id?: string | null
          envio_id?: string | null
          forma?: Database['public']['Enums']['forma_contribuicao'] | null
          id?: string
          lote_id?: string
          motivo?: string
          motivo_recusa?: string | null
          pedido_em?: string
          pedido_por?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'correcao_pedida_contribuicao_id_fkey'
            columns: ['contribuicao_id']
            isOneToOne: false
            referencedRelation: 'contribuicao'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'correcao_pedida_dizimista_id_fkey'
            columns: ['dizimista_id']
            isOneToOne: false
            referencedRelation: 'dizimista'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'correcao_pedida_lote_id_fkey'
            columns: ['lote_id']
            isOneToOne: false
            referencedRelation: 'lote_lancamento'
            referencedColumns: ['id']
          },
        ]
      }
      dizimista: {
        Row: {
          atualizado_em: string | null
          atualizado_por: string | null
          codigo: number
          criado_em: string
          criado_por: string | null
          dizimista_desde: string | null
          id: string
          importacao_chave: string | null
          inativado_em: string | null
          inativado_por: string | null
          mirim: boolean
          missa_habitual: string | null
          motivo_inativacao: string | null
          pastorais: string | null
          pendencias: string[]
          pessoa_id: string
          responsavel_dizimista_id: string | null
          responsavel_nome: string | null
          responsavel_parentesco: string | null
          status: Database['public']['Enums']['status_dizimista']
        }
        Insert: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          codigo?: never
          criado_em?: string
          criado_por?: string | null
          dizimista_desde?: string | null
          id?: string
          importacao_chave?: string | null
          inativado_em?: string | null
          inativado_por?: string | null
          mirim?: boolean
          missa_habitual?: string | null
          motivo_inativacao?: string | null
          pastorais?: string | null
          pendencias?: string[]
          pessoa_id: string
          responsavel_dizimista_id?: string | null
          responsavel_nome?: string | null
          responsavel_parentesco?: string | null
          status?: Database['public']['Enums']['status_dizimista']
        }
        Update: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          codigo?: never
          criado_em?: string
          criado_por?: string | null
          dizimista_desde?: string | null
          id?: string
          importacao_chave?: string | null
          inativado_em?: string | null
          inativado_por?: string | null
          mirim?: boolean
          missa_habitual?: string | null
          motivo_inativacao?: string | null
          pastorais?: string | null
          pendencias?: string[]
          pessoa_id?: string
          responsavel_dizimista_id?: string | null
          responsavel_nome?: string | null
          responsavel_parentesco?: string | null
          status?: Database['public']['Enums']['status_dizimista']
        }
        Relationships: [
          {
            foreignKeyName: 'dizimista_pessoa_id_fkey'
            columns: ['pessoa_id']
            isOneToOne: true
            referencedRelation: 'pessoa'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'dizimista_responsavel_dizimista_id_fkey'
            columns: ['responsavel_dizimista_id']
            isOneToOne: false
            referencedRelation: 'dizimista'
            referencedColumns: ['id']
          },
        ]
      }
      lote_aprovacao: {
        Row: {
          aprovado_em: string
          caiu_em: string | null
          id: string
          lote_id: string
          pessoa: string
        }
        Insert: {
          aprovado_em?: string
          caiu_em?: string | null
          id?: string
          lote_id: string
          pessoa: string
        }
        Update: {
          aprovado_em?: string
          caiu_em?: string | null
          id?: string
          lote_id?: string
          pessoa?: string
        }
        Relationships: [
          {
            foreignKeyName: 'lote_aprovacao_lote_id_fkey'
            columns: ['lote_id']
            isOneToOne: false
            referencedRelation: 'lote_lancamento'
            referencedColumns: ['id']
          },
        ]
      }
      lote_indicacao: {
        Row: {
          id: string
          indicado: string
          indicado_em: string
          indicado_por: string
          lote_id: string
          motivo: string
          no_lugar_de: string | null
        }
        Insert: {
          id?: string
          indicado: string
          indicado_em?: string
          indicado_por: string
          lote_id: string
          motivo: string
          no_lugar_de?: string | null
        }
        Update: {
          id?: string
          indicado?: string
          indicado_em?: string
          indicado_por?: string
          lote_id?: string
          motivo?: string
          no_lugar_de?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'lote_indicacao_lote_id_fkey'
            columns: ['lote_id']
            isOneToOne: false
            referencedRelation: 'lote_lancamento'
            referencedColumns: ['id']
          },
        ]
      }
      lote_lancamento: {
        Row: {
          aberto_em: string
          aberto_por: string
          conferencia_pedida_em: string | null
          conferencia_pedida_por: string | null
          contado_credito: number | null
          contado_debito: number | null
          contado_dinheiro: number | null
          data: string
          fechado_em: string | null
          fechado_por: string | null
          horario: string | null
          id: string
          justificativa: string | null
          origem: Database['public']['Enums']['origem_lote']
          recebido_por: string | null
          sem_conferencia: boolean
          status: Database['public']['Enums']['status_lote']
          versao: number
        }
        Insert: {
          aberto_em?: string
          aberto_por: string
          conferencia_pedida_em?: string | null
          conferencia_pedida_por?: string | null
          contado_credito?: number | null
          contado_debito?: number | null
          contado_dinheiro?: number | null
          data: string
          fechado_em?: string | null
          fechado_por?: string | null
          horario?: string | null
          id?: string
          justificativa?: string | null
          origem: Database['public']['Enums']['origem_lote']
          recebido_por?: string | null
          sem_conferencia?: boolean
          status?: Database['public']['Enums']['status_lote']
          versao?: number
        }
        Update: {
          aberto_em?: string
          aberto_por?: string
          conferencia_pedida_em?: string | null
          conferencia_pedida_por?: string | null
          contado_credito?: number | null
          contado_debito?: number | null
          contado_dinheiro?: number | null
          data?: string
          fechado_em?: string | null
          fechado_por?: string | null
          horario?: string | null
          id?: string
          justificativa?: string | null
          origem?: Database['public']['Enums']['origem_lote']
          recebido_por?: string | null
          sem_conferencia?: boolean
          status?: Database['public']['Enums']['status_lote']
          versao?: number
        }
        Relationships: []
      }
      paroquia: {
        Row: {
          cnpj: string | null
          contato: Json | null
          diocese: string | null
          dizimo_inicio_do_uso: string | null
          endereco: Json | null
          id: string
          logo_url: string | null
          nome: string
          recibo_cabecalho: string | null
          recibo_mensagem: string | null
          secretaria_registra_dizimo: boolean
        }
        Insert: {
          cnpj?: string | null
          contato?: Json | null
          diocese?: string | null
          dizimo_inicio_do_uso?: string | null
          endereco?: Json | null
          id?: string
          logo_url?: string | null
          nome: string
          recibo_cabecalho?: string | null
          recibo_mensagem?: string | null
          secretaria_registra_dizimo?: boolean
        }
        Update: {
          cnpj?: string | null
          contato?: Json | null
          diocese?: string | null
          dizimo_inicio_do_uso?: string | null
          endereco?: Json | null
          id?: string
          logo_url?: string | null
          nome?: string
          recibo_cabecalho?: string | null
          recibo_mensagem?: string | null
          secretaria_registra_dizimo?: boolean
        }
        Relationships: []
      }
      pessoa: {
        Row: {
          atualizado_em: string | null
          atualizado_por: string | null
          aviso_em: string | null
          aviso_por: string | null
          aviso_versao: string | null
          casamento_em: string | null
          criado_em: string
          criado_por: string | null
          email: string | null
          endereco: Json
          id: string
          nascimento_ano: number | null
          nascimento_dia: number | null
          nascimento_mes: number | null
          nome: string
          nome_busca: string | null
          nome_preferido: string | null
          observacao_contato: string | null
          paroquia_id: string
          preferencia_contato: string | null
          telefone: string | null
          telefone_secundario: string | null
          telefone_whatsapp: boolean
        }
        Insert: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          aviso_em?: string | null
          aviso_por?: string | null
          aviso_versao?: string | null
          casamento_em?: string | null
          criado_em?: string
          criado_por?: string | null
          email?: string | null
          endereco?: Json
          id?: string
          nascimento_ano?: number | null
          nascimento_dia?: number | null
          nascimento_mes?: number | null
          nome: string
          nome_busca?: string | null
          nome_preferido?: string | null
          observacao_contato?: string | null
          paroquia_id: string
          preferencia_contato?: string | null
          telefone?: string | null
          telefone_secundario?: string | null
          telefone_whatsapp?: boolean
        }
        Update: {
          atualizado_em?: string | null
          atualizado_por?: string | null
          aviso_em?: string | null
          aviso_por?: string | null
          aviso_versao?: string | null
          casamento_em?: string | null
          criado_em?: string
          criado_por?: string | null
          email?: string | null
          endereco?: Json
          id?: string
          nascimento_ano?: number | null
          nascimento_dia?: number | null
          nascimento_mes?: number | null
          nome?: string
          nome_busca?: string | null
          nome_preferido?: string | null
          observacao_contato?: string | null
          paroquia_id?: string
          preferencia_contato?: string | null
          telefone?: string | null
          telefone_secundario?: string | null
          telefone_whatsapp?: boolean
        }
        Relationships: [
          {
            foreignKeyName: 'pessoa_paroquia_id_fkey'
            columns: ['paroquia_id']
            isOneToOne: false
            referencedRelation: 'paroquia'
            referencedColumns: ['id']
          },
        ]
      }
      recibo: {
        Row: {
          conteudo: Json
          emitido_em: string
          emitido_por: string
          envio_id: string | null
          id: string
          lote_id: string | null
          modelo: Database['public']['Enums']['modelo_recibo']
          numero: number
          periodo_fim: string | null
          periodo_inicio: string | null
          via_de: string | null
        }
        Insert: {
          conteudo: Json
          emitido_em?: string
          emitido_por: string
          envio_id?: string | null
          id?: string
          lote_id?: string | null
          modelo: Database['public']['Enums']['modelo_recibo']
          numero?: never
          periodo_fim?: string | null
          periodo_inicio?: string | null
          via_de?: string | null
        }
        Update: {
          conteudo?: Json
          emitido_em?: string
          emitido_por?: string
          envio_id?: string | null
          id?: string
          lote_id?: string | null
          modelo?: Database['public']['Enums']['modelo_recibo']
          numero?: never
          periodo_fim?: string | null
          periodo_inicio?: string | null
          via_de?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'recibo_lote_id_fkey'
            columns: ['lote_id']
            isOneToOne: false
            referencedRelation: 'lote_lancamento'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'recibo_via_de_fkey'
            columns: ['via_de']
            isOneToOne: false
            referencedRelation: 'recibo'
            referencedColumns: ['id']
          },
        ]
      }
      usuario_papel: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          ativo: boolean | null
          auth_user_id: string
          autorizacao: string | null
          autorizado_em: string | null
          concedido_em: string | null
          concedido_por: string | null
          id: string
          motivo: string | null
          papel: Database['public']['Enums']['papel_sistema']
          rejeitado_em: string | null
          rejeitado_por: string | null
          revogado_em: string | null
          revogado_por: string | null
          solicitado_em: string
          solicitado_por: string
          status: Database['public']['Enums']['status_papel']
        }
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          ativo?: boolean | null
          auth_user_id: string
          autorizacao?: string | null
          autorizado_em?: string | null
          concedido_em?: string | null
          concedido_por?: string | null
          id?: string
          motivo?: string | null
          papel: Database['public']['Enums']['papel_sistema']
          rejeitado_em?: string | null
          rejeitado_por?: string | null
          revogado_em?: string | null
          revogado_por?: string | null
          solicitado_em?: string
          solicitado_por: string
          status?: Database['public']['Enums']['status_papel']
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          ativo?: boolean | null
          auth_user_id?: string
          autorizacao?: string | null
          autorizado_em?: string | null
          concedido_em?: string | null
          concedido_por?: string | null
          id?: string
          motivo?: string | null
          papel?: Database['public']['Enums']['papel_sistema']
          rejeitado_em?: string | null
          rejeitado_por?: string | null
          revogado_em?: string | null
          revogado_por?: string | null
          solicitado_em?: string
          solicitado_por?: string
          status?: Database['public']['Enums']['status_papel']
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      aniversariantes_do_mes: {
        Args: {
          p_ano: number
          p_contribuiu?: boolean
          p_mes: number
          p_situacao?: string
        }
        Returns: {
          codigo: number
          contribuiu: boolean
          dia: number
          id: string
          nome: string
          situacao: string
          total: number
        }[]
      }
      aprovar_com_autorizacao: {
        Args: {
          p_autorizacao: string
          p_autorizado_em: string
          p_papeis: Database['public']['Enums']['papel_sistema'][]
          p_usuario: string
        }
        Returns: number
      }
      aprovar_lote: {
        Args: { p_lote: string; p_versao: number }
        Returns: undefined
      }
      assinar_cartoes: {
        Args: { p_ano: number; p_dizimistas: string[] }
        Returns: number
      }
      atualizar_dizimista: {
        Args: { p_dados: Json; p_id: string }
        Returns: undefined
      }
      audit_registrar: {
        Args: {
          p_acao: string
          p_detalhe?: Json
          p_entidade: string
          p_entidade_id?: string
        }
        Returns: number
      }
      auditoria_aberta_ao_conselho: {
        Args: { p_entidade: string }
        Returns: boolean
      }
      auditoria_do_conselho: {
        Args: { p_antes?: number; p_limite?: number }
        Returns: {
          acao: string
          ator_id: string
          ator_origem: string
          ator_papel: Database['public']['Enums']['papel_sistema']
          campos: string[]
          entidade: string
          entidade_id: string
          id: number
          ip: unknown
          ocorrido_em: string
          payload_diff: Json
          user_agent: string
        }[]
      }
      bootstrap_fundadores: {
        Args: { p_email_admin: string; p_email_paroco: string }
        Returns: {
          conta: string
          email: string
          papel: Database['public']['Enums']['papel_sistema']
        }[]
      }
      conferentes_do_lote: {
        Args: { p_lote: string }
        Returns: {
          confere: string
          trabalhou: string
        }[]
      }
      corrigir_contribuicao: {
        Args: {
          p_competencia: string
          p_contribuicao: string
          p_dizimista: string
          p_envio: string
          p_forma: Database['public']['Enums']['forma_contribuicao']
          p_motivo: string
          p_valor: number
        }
        Returns: string
      }
      decidir_correcao: {
        Args: { p_aprova: boolean; p_motivo?: string; p_pedido: string }
        Returns: undefined
      }
      desfazer_cartao: {
        Args: { p_ano: number; p_dizimista: string; p_situacao: string }
        Returns: undefined
      }
      dizimistas_basico: {
        Args: never
        Returns: {
          codigo: number
          id: string
          nome: string
        }[]
      }
      emitir_recibo: {
        Args: {
          p_cupom?: boolean
          p_envio?: string
          p_fim?: string
          p_inicio?: string
          p_lote?: string
          p_modelo: Database['public']['Enums']['modelo_recibo']
        }
        Returns: string
      }
      entregar_cartao: {
        Args: { p_ano: number; p_dizimista: string }
        Returns: {
          agora: boolean
          em: string
          quem: string
        }[]
      }
      fechar_lote: {
        Args: {
          p_credito?: number
          p_debito?: number
          p_dinheiro?: number
          p_justificativa?: string
          p_lote: string
        }
        Returns: Database['public']['Enums']['status_lote']
      }
      gravar_dizimista: {
        Args: { p_dados: Json; p_id: string }
        Returns: undefined
      }
      historico_do_registro: {
        Args: { p_entidade: string; p_id: string }
        Returns: {
          acao: string
          campos: string[]
          detalhe: string
          entidade: string
          ocorrido_em: string
          quem: string
        }[]
      }
      hoje: { Args: never; Returns: string }
      indicar_conferente: {
        Args: {
          p_indicado: string
          p_lote: string
          p_motivo: string
          p_no_lugar_de: string
        }
        Returns: undefined
      }
      inscrever_dizimista: {
        Args: { p_dados: Json }
        Returns: {
          codigo: number
          id: string
        }[]
      }
      lote_diverge: {
        Args: { p_lote: Database['public']['Tables']['lote_lancamento']['Row'] }
        Returns: boolean
      }
      lote_mudou: {
        Args: { p_lote: Database['public']['Tables']['lote_lancamento']['Row'] }
        Returns: undefined
      }
      mudar_situacao_dizimista: {
        Args: { p_ativo: boolean; p_id: string; p_motivo?: string }
        Returns: undefined
      }
      nomes_da_equipe: {
        Args: never
        Returns: {
          id: string
          nome: string
        }[]
      }
      papeis_do_usuario: {
        Args: { p_user?: string }
        Returns: Database['public']['Enums']['papel_sistema'][]
      }
      papel_principal: {
        Args: { p_user?: string }
        Returns: Database['public']['Enums']['papel_sistema']
      }
      passar_fechamento: {
        Args: { p_indicado: string; p_lote: string; p_motivo: string }
        Returns: undefined
      }
      pedir_conferencia: {
        Args: {
          p_credito?: number
          p_debito?: number
          p_dinheiro?: number
          p_justificativa?: string
          p_lote: string
        }
        Returns: undefined
      }
      pedir_correcao: {
        Args: {
          p_competencia?: string
          p_contribuicao: string
          p_dizimista?: string
          p_envio?: string
          p_forma?: Database['public']['Enums']['forma_contribuicao']
          p_motivo: string
          p_valor?: number
        }
        Returns: string
      }
      pode_recibo: {
        Args: {
          p_lote: string
          p_modelo: Database['public']['Enums']['modelo_recibo']
        }
        Returns: boolean
      }
      quem_aprova_o_lote: {
        Args: { p_lote: string }
        Returns: {
          aprovado_em: string
          pessoa: string
        }[]
      }
      quem_fecha_o_lote: { Args: { p_lote: string }; Returns: string }
      quem_pode_ser_indicado: {
        Args: never
        Returns: {
          fecha: boolean
          id: string
          nome: string
        }[]
      }
      quem_trabalhou_no_lote: {
        Args: { p_lote: string }
        Returns: {
          pessoa: string
        }[]
      }
      reimprimir_recibo: { Args: { p_recibo: string }; Returns: string }
      resumo_dos_lotes: {
        Args: { p_fim?: string; p_inicio?: string }
        Returns: {
          contribuicoes: number
          credito: number
          data: string
          debito: number
          dinheiro: number
          em_conferencia: boolean
          horario: string
          id: string
          origem: Database['public']['Enums']['origem_lote']
          pix: number
          quantas_credito: number
          quantas_debito: number
          quantas_dinheiro: number
          quantas_pix: number
          sem_conferencia: boolean
          status: Database['public']['Enums']['status_lote']
          total: number
        }[]
      }
      secretaria_registra: { Args: never; Returns: boolean }
      sem_acento: { Args: { p_texto: string }; Returns: string }
      tem_papel: {
        Args: {
          p_papeis: Database['public']['Enums']['papel_sistema'][]
          p_user?: string
        }
        Returns: boolean
      }
      totais_dos_lotes: { Args: { p_lotes: string[] }; Returns: Json }
      ultima_contribuicao_dos_ativos: {
        Args: never
        Returns: {
          codigo: number
          id: string
          inscrito_em: string
          mirim: boolean
          nome: string
          observacao_contato: string
          preferencia_contato: string
          responsavel_nome: string
          telefone: string
          ultima_competencia: string
        }[]
      }
      usuarios_do_sistema: {
        Args: never
        Returns: {
          email: string
          id: string
          nome: string
          ultimo_acesso: string
        }[]
      }
    }
    Enums: {
      forma_contribuicao: 'dinheiro' | 'debito' | 'credito' | 'pix'
      modelo_recibo: 'devolucao' | 'entrega_especie' | 'extrato_lote' | 'extrato_periodo'
      origem_lote: 'missa' | 'secretaria' | 'pix_direto'
      papel_sistema:
        | 'admin'
        | 'paroco'
        | 'secretaria'
        | 'tesouraria'
        | 'pastoral_dizimo'
        | 'acao_social'
        | 'cantina'
        | 'conselho_economico'
      status_dizimista: 'ativo' | 'inativo'
      status_lote: 'aberto' | 'fechado' | 'divergente'
      status_papel: 'solicitado' | 'aprovado' | 'rejeitado' | 'revogado'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      forma_contribuicao: ['dinheiro', 'debito', 'credito', 'pix'],
      modelo_recibo: ['devolucao', 'entrega_especie', 'extrato_lote', 'extrato_periodo'],
      origem_lote: ['missa', 'secretaria', 'pix_direto'],
      papel_sistema: [
        'admin',
        'paroco',
        'secretaria',
        'tesouraria',
        'pastoral_dizimo',
        'acao_social',
        'cantina',
        'conselho_economico',
      ],
      status_dizimista: ['ativo', 'inativo'],
      status_lote: ['aberto', 'fechado', 'divergente'],
      status_papel: ['solicitado', 'aprovado', 'rejeitado', 'revogado'],
    },
  },
} as const
