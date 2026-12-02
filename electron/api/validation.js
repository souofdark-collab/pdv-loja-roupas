// Schemas Zod para validação de entrada das rotas Express.
// Runtime: valida + coerce antes de chegar ao banco (evita bugs string×number).
// Tipos: consumers TS podem usar `z.infer<typeof SchemaName>` para inferência.
const { z } = require('zod');

// Helper: aceita número OU string numérica e converte. Usado para campos que
// vêm do `req.body` onde o frontend pode enviar string ("5") ou number (5).
const numericInt = z.coerce.number().int();
const numericPositiveInt = z.coerce.number().int().positive();
const numericNonNegative = z.coerce.number().nonnegative();
const numericPositive = z.coerce.number().positive();

// ─────────────────────────────────────────────────────────────────────────────
// Vendas
// ─────────────────────────────────────────────────────────────────────────────

const VendaItemSchema = z.object({
  produto_id: numericPositiveInt,
  estoque_id: numericPositiveInt,
  quantidade: numericPositiveInt,
  preco_unitario: numericNonNegative,
  desconto_item: numericNonNegative.optional().default(0)
});

// `usuario_id` agora vem da sessão (req.user.id) — schema o aceita como
// opcional só para compat com clientes/testes legados. Handler usa req.user.id
// se houver, senão cai pra body como fallback.
const VendaCreateSchema = z.object({
  cliente_id: numericPositiveInt.nullable().optional(),
  usuario_id: numericPositiveInt.optional(),
  vendedor_id: numericPositiveInt.nullable().optional(),
  forma_pagamento: z.string().min(1),
  parcelas: numericPositiveInt.nullable().optional(),
  desconto: numericNonNegative.optional().default(0),
  frete: numericNonNegative.optional().default(0),
  itens: z.array(VendaItemSchema).min(1),
  // Pagamento misto: 2 a 3 formas cuja soma fecha com o total da venda.
  pagamentos: z.array(z.object({
    forma_pagamento: z.string().min(1),
    valor: numericPositive,
    parcelas: numericPositiveInt.nullable().optional()
  })).min(2).max(3).optional(),
  // Vencimento do fiado (AAAA-MM-DD). Sem ele, 30 dias.
  vencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  // Senha de gerente/admin quando o desconto passa do limite configurado.
  admin_credentials: z.object({
    login: z.string().min(1),
    senha: z.string().min(1)
  }).optional()
});

// VendaUpdate aceita `admin_credentials` para o fluxo de elevação no
// cancelamento (handler valida bcrypt server-side, ver vendas.js).
const VendaUpdateSchema = z.object({
  forma_pagamento: z.string().optional(),
  status: z.enum(['finalizada', 'cancelada']).optional(),
  usuario_id: numericPositiveInt.optional(),
  motivo_cancelamento: z.string().optional(),
  admin_credentials: z.object({
    login: z.string().min(1),
    senha: z.string().min(1)
  }).optional(),
  // Confirma o cancelamento da venda mesmo que a SEFAZ recuse cancelar a NFC-e.
  cancelar_sem_nota: z.boolean().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Produtos
// ─────────────────────────────────────────────────────────────────────────────

// Campos fiscais (Fase 1 NFC-e). Aceitam string vazia ou null para "não
// preenchido"; quando vier conteúdo, valida o formato. NCM/CEST/CFOP têm
// tamanhos fixos definidos pela SEFAZ; CSOSN é whitelist do Simples Nacional.
const optionalDigits = (n) =>
  z.string()
    .nullable()
    .optional()
    .refine(
      v => v == null || v === '' || new RegExp(`^\\d{${n}}$`).test(v),
      { message: `deve ter ${n} dígitos numéricos` }
    );

const CSOSN_VALIDOS = ['101','102','103','201','202','203','300','400','500','900'];
const optionalCsosn = z.string().nullable().optional().refine(
  v => v == null || v === '' || CSOSN_VALIDOS.includes(v),
  { message: `CSOSN inválido (use ${CSOSN_VALIDOS.join(', ')})` }
);

const ProdutoFiscalFields = {
  ncm: optionalDigits(8),
  cest: optionalDigits(7),
  cfop: optionalDigits(4),
  origem_mercadoria: z.coerce.number().int().min(0).max(8).nullable().optional(),
  csosn: optionalCsosn,
  unidade_comercial: z.string().nullable().optional(),
  pis_cst: optionalDigits(2),
  cofins_cst: optionalDigits(2)
};

const ProdutoVariacaoSchema = z.object({
  tamanho: z.string().nullable().optional().default(''),
  cor: z.string().nullable().optional().default(''),
  // Coluna `estoque.quantidade` e `estoque.minimo` são INTEGER. SQLite armazena
  // decimal silenciosamente em coluna INTEGER (type affinity flexível) — então
  // forçamos int aqui pra evitar drift de "1.5 unidade" no banco.
  quantidade: numericInt.nonnegative().optional().default(0),
  minimo: numericInt.nonnegative().optional().default(5),
  codigo_barras: z.string().nullable().optional()
});

// Campos gerenciais (não-fiscais) — ver migrations 007/009. Defaults 0 mantêm
// compat com produtos legados.
const ProdutoTaxasGerenciaisFields = {
  taxa_import_pct: numericNonNegative.nullable().optional(),
  taxa_venda_pct: numericNonNegative.nullable().optional(),
  frete: numericNonNegative.nullable().optional(),
  // preco_av: usado SÓ na impressão da etiqueta. Não entra em vendas/CPV.
  preco_av: numericNonNegative.nullable().optional()
};

const ProdutoCreateSchema = z.object({
  nome: z.string().min(1),
  descricao: z.string().nullable().optional(),
  preco_custo: numericNonNegative.optional().default(0),
  preco_venda: numericNonNegative.optional().default(0),
  categoria_id: numericPositiveInt.nullable().optional(),
  codigo_barras: z.string().nullable().optional(),
  num_variacoes: numericPositiveInt.optional().default(1),
  variacoes: z.array(ProdutoVariacaoSchema).min(1).optional(),
  usuario_id: numericPositiveInt.nullable().optional(),
  ...ProdutoFiscalFields,
  ...ProdutoTaxasGerenciaisFields
});

const ProdutoUpdateSchema = z.object({
  nome: z.string().min(1).optional(),
  descricao: z.string().nullable().optional(),
  preco_custo: numericNonNegative.optional(),
  preco_venda: numericNonNegative.optional(),
  categoria_id: numericPositiveInt.nullable().optional(),
  codigo_barras: z.string().nullable().optional(),
  ativo: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
  usuario_id: numericPositiveInt.optional(),
  ...ProdutoFiscalFields,
  ...ProdutoTaxasGerenciaisFields
});

// ─────────────────────────────────────────────────────────────────────────────
// Estoque
// ─────────────────────────────────────────────────────────────────────────────

const EstoqueMovimentacaoSchema = z.object({
  estoque_id: numericPositiveInt,
  tipo: z.enum(['entrada', 'saida', 'ajuste']),
  quantidade: numericInt,  // ajuste pode ser negativo/zero
  motivo: z.string().nullable().optional(),
  usuario_id: numericPositiveInt.nullable().optional()
});

const EstoqueCreateSchema = z.object({
  produto_id: numericPositiveInt,
  tamanho: z.string().nullable().optional().default(''),
  cor: z.string().nullable().optional().default(''),
  quantidade: numericNonNegative.optional().default(0),
  minimo: numericNonNegative.optional().default(5),
  codigo_barras: z.string().nullable().optional()
});

const EstoqueUpdateSchema = z.object({
  quantidade: numericNonNegative.optional(),
  minimo: numericNonNegative.optional(),
  tamanho: z.string().nullable().optional(),
  cor: z.string().nullable().optional(),
  codigo_barras: z.string().nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Trocas
// ─────────────────────────────────────────────────────────────────────────────

const TrocaCreateSchema = z.object({
  venda_id: numericPositiveInt.nullable().optional(),
  produto_id: numericPositiveInt,
  estoque_id: numericPositiveInt.nullable().optional(),
  quantidade: numericPositiveInt.optional().default(1),
  motivo: z.string().min(1),
  tipo: z.enum(['troca', 'devolucao']).optional().default('troca'),
  novo_produto_id: numericPositiveInt.nullable().optional(),
  novo_estoque_id: numericPositiveInt.nullable().optional(),
  observacao: z.string().nullable().optional(),
  usuario_id: numericPositiveInt.nullable().optional()
});

const TrocaUpdateSchema = z.object({
  status: z.enum(['pendente', 'concluida', 'recusada']).optional(),
  observacao: z.string().nullable().optional(),
  novo_estoque_id: numericPositiveInt.nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Fiado
// ─────────────────────────────────────────────────────────────────────────────

const FiadoPagamentoSchema = z.object({
  venda_id: numericPositiveInt,
  cliente_id: numericPositiveInt.nullable().optional(),
  valor: numericPositive,
  forma_pagamento: z.string().min(1).optional().default('dinheiro'),
  usuario_id: numericPositiveInt.nullable().optional(),
  observacao: z.string().nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Caixa
// ─────────────────────────────────────────────────────────────────────────────

const CaixaAberturaSchema = z.object({
  usuario_id: numericPositiveInt.nullable().optional(),
  valor_inicial: numericNonNegative.optional().default(0),
  observacao: z.string().nullable().optional()
});

const CaixaFechamentoSchema = z.object({
  usuario_id: numericPositiveInt.nullable().optional(),
  valor_final: numericNonNegative.nullable().optional(),
  observacao: z.string().nullable().optional()
});

const CaixaMovimentoSchema = z.object({
  tipo: z.enum(['sangria', 'suprimento']),
  valor: numericPositive,
  motivo: z.string().max(200).nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Clientes
// ─────────────────────────────────────────────────────────────────────────────

const ClienteCreateSchema = z.object({
  nome: z.string().min(1),
  cpf: z.string().nullable().optional().default(''),
  telefone: z.string().nullable().optional().default(''),
  email: z.string().nullable().optional().default(''),
  endereco: z.string().nullable().optional().default(''),
  data_nascimento: z.string().nullable().optional(),
  limite_credito: numericNonNegative.optional().default(0),
  criado_por_usuario_id: numericPositiveInt.nullable().optional()
});

const ClienteUpdateSchema = z.object({
  nome: z.string().min(1).optional(),
  cpf: z.string().nullable().optional(),
  telefone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  endereco: z.string().nullable().optional(),
  data_nascimento: z.string().nullable().optional(),
  limite_credito: numericNonNegative.optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Categorias
// ─────────────────────────────────────────────────────────────────────────────

const CategoriaCreateSchema = z.object({
  nome: z.string().min(1),
  descricao: z.string().nullable().optional().default('')
});

const CategoriaUpdateSchema = z.object({
  nome: z.string().min(1).optional(),
  descricao: z.string().nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Despesas
// ─────────────────────────────────────────────────────────────────────────────

const DespesaCategoriaCreateSchema = z.object({
  nome: z.string().min(1),
  descricao: z.string().nullable().optional().default('')
});

const DespesaCategoriaUpdateSchema = z.object({
  nome: z.string().min(1).optional(),
  descricao: z.string().nullable().optional()
});

const DespesaCreateSchema = z.object({
  descricao: z.string().min(1),
  valor: numericNonNegative.optional().default(0),
  categoria_id: numericPositiveInt.nullable().optional(),
  recorrencia: z.string().nullable().optional().default('nenhuma'),
  vencimento: z.string().nullable().optional(),
  // origem_id liga ocorrência gerada à despesa-matriz; só usado internamente
  // pela materialização. Aceitamos no schema pra eventual uso de admin/scripts.
  origem_id: numericPositiveInt.nullable().optional()
});

const DespesaUpdateSchema = z.object({
  descricao: z.string().min(1).optional(),
  valor: numericNonNegative.optional(),
  categoria_id: numericPositiveInt.nullable().optional(),
  recorrencia: z.string().nullable().optional(),
  vencimento: z.string().nullable().optional(),
  origem_id: numericPositiveInt.nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Usuários
// ─────────────────────────────────────────────────────────────────────────────

// Cargos válidos do sistema. Cobertos pelo frontend (`Usuarios.jsx` <select>)
// e pelos checks de UI (`user.cargo === 'admin'`/`'vendedor'`). Schema rejeita
// qualquer string fora — fecha vetor de mass-assignment de cargos arbitrários.
const CARGOS_VALIDOS = ['admin', 'gerente', 'vendedor', 'caixa'];
const cargoSchema = z.enum(CARGOS_VALIDOS);

// Senha mínima de 8 caracteres (Fase 3). Não força complexidade adicional
// — pode ser revisitado quando virar multi-loja/rede.
const SENHA_MIN = 8;
const senhaSchema = z.string().min(SENHA_MIN, `Senha deve ter pelo menos ${SENHA_MIN} caracteres`);

const UsuarioCreateSchema = z.object({
  nome: z.string().min(1),
  login: z.string().min(1),
  senha: senhaSchema,
  cargo: cargoSchema.optional().default('caixa'),
  comissao: numericNonNegative.optional().default(0)
});

const UsuarioUpdateSchema = z.object({
  nome: z.string().min(1).optional(),
  login: z.string().min(1).optional(),
  senha: senhaSchema.optional(),
  cargo: cargoSchema.optional(),
  comissao: numericNonNegative.optional(),
  ativo: z.union([z.literal(0), z.literal(1), z.boolean()]).optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// NFC-e
// ─────────────────────────────────────────────────────────────────────────────

const EmitirNFCeSchema = z.object({
  venda_id: numericPositiveInt,
  usuario_id: numericPositiveInt.nullable().optional()
});

// ─────────────────────────────────────────────────────────────────────────────
// Formas de pagamento
// ─────────────────────────────────────────────────────────────────────────────

const FormaPagamentoCreateSchema = z.object({
  nome: z.string().min(1).max(60),
  ativa: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
  ordem: z.coerce.number().int().nonnegative().optional()
});
const FormaPagamentoUpdateSchema = FormaPagamentoCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────────────────
// Promoções — `tipo` é string livre (frontend policia via <select>) para não
// quebrar dados legados. Comprimento limitado como sanidade.
// ─────────────────────────────────────────────────────────────────────────────

const PromocaoRegraSchema = z.object({
  produto_id: numericPositiveInt.nullable().optional(),
  categoria_id: numericPositiveInt.nullable().optional()
});

const PromocaoCreateSchema = z.object({
  nome: z.string().min(1).max(120),
  tipo: z.string().min(1).max(40),
  valor: numericNonNegative,
  inicio: z.string().nullable().optional(),
  fim: z.string().nullable().optional(),
  aplicavel_a: z.string().max(40).nullable().optional(),
  ativa: z.union([z.literal(0), z.literal(1), z.boolean()]).optional(),
  regras: z.array(PromocaoRegraSchema).optional().default([])
});

const PromocaoUpdateSchema = PromocaoCreateSchema.partial();

// ─────────────────────────────────────────────────────────────────────────────
// Configurações — aceita dicionário flexível chave→string. Chaves são livres
// porque o frontend adiciona configs novas (tema, impressora, taxas) sem
// migrations. Só valida que o payload é objeto com valores string-coercíveis.
// ─────────────────────────────────────────────────────────────────────────────

const ConfiguracoesPutSchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .refine(obj => Object.keys(obj).length > 0, 'Payload vazio');

// ─────────────────────────────────────────────────────────────────────────────
// Query strings — formatos de data em filtros de relatórios e listagens. Usa
// .passthrough() para não bloquear outros parâmetros (forma_pagamento, tipo,
// limit etc.) que cada rota interpreta livremente.
// ─────────────────────────────────────────────────────────────────────────────

// Regex mais estrita que `\d{4}-\d{2}-\d{2}`: mês 01-12 e dia 01-31. Bloqueia
// valores impossíveis (2026-13-99) sem custo de Date.parse. Não pega "30 de
// fevereiro" — aceita-se essa folga em troca de implementação simples.
const dateString = z.string().regex(
  /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
  'esperado formato YYYY-MM-DD'
);
const DateRangeQuerySchema = z.object({
  inicio: dateString.optional(),
  fim: dateString.optional(),
  data: dateString.optional(),
  data_inicio: dateString.optional(),
  data_fim: dateString.optional()
}).passthrough();

// ─────────────────────────────────────────────────────────────────────────────
// Helper de middleware: aplica schema em `req.body`, responde 400 se falhar.
// Substitui req.body pelos dados parseados/coagidos para uso no handler.
// ─────────────────────────────────────────────────────────────────────────────

function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const field = first.path.join('.');
      return res.status(400).json({
        error: field ? `${field}: ${first.message}` : first.message,
        issues: parsed.error.issues
      });
    }
    req.body = parsed.data;
    next();
  };
}

// Versão para validar `req.query` em GETs. Só responde 400 — não substitui
// req.query (Express define como objeto frozen em algumas versões e só queremos
// barrar entrada inválida, sem mudar o shape lido pelos handlers).
function validateQuery(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const field = first.path.join('.');
      return res.status(400).json({
        error: field ? `query ${field}: ${first.message}` : first.message,
        issues: parsed.error.issues
      });
    }
    next();
  };
}

module.exports = {
  validate,
  validateQuery,
  DateRangeQuerySchema,
  CARGOS_VALIDOS,
  VendaItemSchema,
  VendaCreateSchema,
  VendaUpdateSchema,
  ProdutoCreateSchema,
  ProdutoUpdateSchema,
  ProdutoVariacaoSchema,
  EstoqueMovimentacaoSchema,
  EstoqueCreateSchema,
  EstoqueUpdateSchema,
  TrocaCreateSchema,
  TrocaUpdateSchema,
  FiadoPagamentoSchema,
  CaixaAberturaSchema,
  CaixaFechamentoSchema,
  CaixaMovimentoSchema,
  ClienteCreateSchema,
  ClienteUpdateSchema,
  CategoriaCreateSchema,
  CategoriaUpdateSchema,
  DespesaCategoriaCreateSchema,
  DespesaCategoriaUpdateSchema,
  DespesaCreateSchema,
  DespesaUpdateSchema,
  UsuarioCreateSchema,
  UsuarioUpdateSchema,
  ConfiguracoesPutSchema,
  EmitirNFCeSchema,
  FormaPagamentoCreateSchema,
  FormaPagamentoUpdateSchema,
  PromocaoCreateSchema,
  PromocaoUpdateSchema,
  PromocaoRegraSchema
};
