const crypto = require('crypto');

// Tabelas incluídas em export/restore (e no backup automático pro Drive).
// NÃO inclui:
//   - sessoes: tokens efêmeros, restaurar sessões antigas é antipattern.
//   - schema_migrations: controle interno do migrator (recria no boot).
const ALL_TABLES = [
  'usuarios', 'clientes', 'categorias', 'produtos',
  'estoque', 'estoque_movimentacoes', 'vendas',
  'venda_itens', 'promocoes', 'promocoes_regras',
  'despesas_categorias', 'despesas',
  'configuracoes', 'formas_pagamento',
  'trocas', 'historico_precos', 'log_acoes', 'abertura_caixa',
  'fiado_pagamentos', 'notas_fiscais',
  'venda_pagamentos', 'caixa_movimentos'
];

const hashPayload = (data) => {
  const json = JSON.stringify(data);
  return crypto.createHash('sha256').update(json).digest('hex');
};

// Monta o payload de backup no mesmo formato do GET /backup/export (versão 2.1
// com campo integrity). Usado tanto pela rota HTTP quanto pelo backup automático
// no main process — fonte única pra não divergir a lista de tabelas/hash.
const buildBackupPayload = (db) => {
  const data = {};
  for (const table of ALL_TABLES) {
    data[table] = db._data[table] || [];
  }
  return { version: '2.1', exportDate: new Date().toISOString(), data, integrity: hashPayload(data) };
};

module.exports = { ALL_TABLES, hashPayload, buildBackupPayload };
