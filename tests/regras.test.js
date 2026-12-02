// Regras de negócio corrigidas na auditoria de dez/2026: limite de desconto no
// servidor, arredondamento, cancelamento com NFC-e, trocas/devoluções, fiado,
// promoções e permissões por cargo.
import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import request from 'supertest';
import { buildApp, freshTmpDir } from './helpers/buildApp.js';

let api;
let db;
let tokenAdmin;
let tokenVendedor;
let seq = 0;

const com = (token) => ({
  get: (url) => request(api).get(url).set('Authorization', `Bearer ${token}`),
  post: (url) => request(api).post(url).set('Authorization', `Bearer ${token}`),
  put: (url) => request(api).put(url).set('Authorization', `Bearer ${token}`),
  delete: (url) => request(api).delete(url).set('Authorization', `Bearer ${token}`),
});
let admin;
let vendedor;

const setConfig = (chave, valor) => {
  const atual = db.findOne('configuracoes', { chave });
  if (atual) db.update('configuracoes', atual.id, { valor: String(valor) });
  else db.insert('configuracoes', { chave, valor: String(valor) });
};

function seedProduto({ nome = 'Peça', preco = 100, qtd = 10, custo = 40, preco_av = 0, categoria_id = null } = {}) {
  const produto = db.insert('produtos', {
    nome, preco_custo: custo, preco_venda: preco, preco_av, categoria_id,
    codigo_barras: 'R' + Date.now() + '-' + (++seq), ativo: 1,
    criado_em: new Date().toISOString()
  });
  const estoque = db.insert('estoque', {
    produto_id: produto.lastInsertRowid, quantidade: qtd, minimo: 1, tamanho: 'M', cor: 'Azul',
    codigo_barras: 'R' + Date.now() + '-' + (++seq)
  });
  return { produto_id: produto.lastInsertRowid, estoque_id: estoque.lastInsertRowid };
}

const vender = (cliente, itens, extra = {}) =>
  cliente.post('/api/vendas').send({ forma_pagamento: 'Dinheiro', itens, ...extra });

const qtdEstoque = (id) => db.findOne('estoque', { id }).quantidade;

beforeAll(async () => {
  const ctx = buildApp(freshTmpDir());
  api = ctx.app;
  db = ctx.db;
  const res = await request(api).post('/api/login').send({ login: 'admin', senha: 'admin123' });
  tokenAdmin = res.body.token;
  admin = com(tokenAdmin);
  const criado = await admin.post('/api/usuarios').send({ nome: 'Vera', login: 'vera', senha: 'senha12345', cargo: 'vendedor' });
  expect(criado.status).toBe(200);
  const login = await request(api).post('/api/login').send({ login: 'vera', senha: 'senha12345' });
  tokenVendedor = login.body.token;
  expect(tokenVendedor).toBeTruthy();
  vendedor = com(tokenVendedor);
});

describe('Desconto e arredondamento no servidor', () => {
  it('recusa desconto maior que o subtotal (nada de total negativo)', async () => {
    const p = seedProduto({ preco: 100 });
    const res = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }], { desconto: 150 });
    expect(res.status).toBe(400);
    expect(qtdEstoque(p.estoque_id)).toBe(10);
  });

  it('grava valores em centavos inteiros', async () => {
    const p = seedProduto({ preco: 19.99 });
    const res = await vender(admin, [{ ...p, quantidade: 3, preco_unitario: 19.99 }], { desconto: 5.997 });
    expect(res.status).toBe(200);
    expect(res.body.subtotal).toBe(59.97);
    expect(res.body.desconto).toBe(6);
    expect(res.body.total).toBe(53.97);
  });

  it('vendedor acima do limite precisa da senha do gerente/admin; dentro do limite não', async () => {
    setConfig('desconto_max_sem_senha', 10);
    const p = seedProduto({ preco: 100 });
    const item = [{ ...p, quantidade: 1, preco_unitario: 100 }];

    const dentro = await vender(vendedor, item, { desconto: 10 });
    expect(dentro.status).toBe(200);

    const acima = await vender(vendedor, item, { desconto: 50 });
    expect(acima.status).toBe(403);
    expect(acima.body.code).toBe('DESCONTO_REQUER_AUTORIZACAO');

    const comSenha = await vender(vendedor, item, { desconto: 50, admin_credentials: { login: 'admin', senha: 'admin123' } });
    expect(comSenha.status).toBe(200);

    // Baixar o preço da linha também conta como desconto.
    const precoBaixo = await vender(vendedor, [{ ...p, quantidade: 1, preco_unitario: 40 }]);
    expect(precoBaixo.status).toBe(403);

    // Admin vende direto.
    const doAdmin = await vender(admin, item, { desconto: 50 });
    expect(doAdmin.status).toBe(200);
    setConfig('desconto_max_sem_senha', 0);
  });

  it('preço à vista cadastrado e promoção vigente não contam para o limite', async () => {
    setConfig('desconto_max_sem_senha', 10);
    const p = seedProduto({ preco: 100, preco_av: 70 });
    const avista = await vender(vendedor, [{ ...p, quantidade: 1, preco_unitario: 100 }], { desconto: 30 });
    expect(avista.status).toBe(200);

    const promo = db.insert('promocoes', { nome: 'Liquida', tipo: 'percentual', valor: 40, aplicavel_a: 'produto', ativa: 1 });
    const q = seedProduto({ preco: 100 });
    db.insert('promocoes_regras', { promocao_id: promo.lastInsertRowid, produto_id: q.produto_id });
    const comPromo = await vender(vendedor, [{ ...q, quantidade: 1, preco_unitario: 60 }]);
    expect(comPromo.status).toBe(200);
    db.delete('promocoes', promo.lastInsertRowid);
    setConfig('desconto_max_sem_senha', 0);
  });

  it('duas linhas do mesmo item não passam do saldo', async () => {
    const p = seedProduto({ qtd: 3 });
    const res = await vender(admin, [
      { ...p, quantidade: 2, preco_unitario: 100 },
      { ...p, quantidade: 2, preco_unitario: 100 }
    ]);
    expect(res.status).toBe(400);
    expect(qtdEstoque(p.estoque_id)).toBe(3);
  });
});

describe('Edição e cancelamento de venda', () => {
  afterEach(() => { delete globalThis.fetch.__mock; });

  it('venda cancelada não volta a "finalizada"', async () => {
    const p = seedProduto();
    const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }]);
    await admin.put(`/api/vendas/${v.body.id}`).send({ status: 'cancelada', motivo_cancelamento: 'teste' });
    expect(qtdEstoque(p.estoque_id)).toBe(10);
    const volta = await admin.put(`/api/vendas/${v.body.id}`).send({ status: 'finalizada' });
    expect(volta.status).toBe(400);
    expect(db.findOne('vendas', { id: v.body.id }).status).toBe('cancelada');
  });

  it('trocar a forma de pagamento recalcula taxa e exige gerente', async () => {
    setConfig('taxas_cartao', JSON.stringify({ debito: 2, credito_1: 5 }));
    const p = seedProduto();
    const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }]);
    const negado = await vendedor.put(`/api/vendas/${v.body.id}`).send({ forma_pagamento: 'Cartão Crédito' });
    expect(negado.status).toBe(401);
    const ok = await admin.put(`/api/vendas/${v.body.id}`).send({ forma_pagamento: 'Cartão Crédito' });
    expect(ok.status).toBe(200);
    expect(ok.body.taxa_cartao_pct).toBe(5);
    expect(ok.body.valor_taxa_cartao).toBe(5);
    expect(ok.body.valor_liquido).toBe(95);
  });

  it('cancelar venda com NFC-e autorizada cancela a nota; se a SEFAZ recusar, pede confirmação', async () => {
    setConfig('nfce_ambiente', '2');
    setConfig('nfce_focus_token_homolog', 'token-teste');
    const fetchOriginal = globalThis.fetch;
    const novaVendaComNota = async () => {
      const p = seedProduto();
      const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }]);
      const nota = db.insert('notas_fiscais', {
        venda_id: v.body.id, tipo: 'NFCe', ambiente: 2, status: 'autorizada',
        ref_externa: 'ref-' + (++seq), numero: 10 + seq, criado_em: new Date().toISOString()
      });
      return { venda: v.body, notaId: nota.lastInsertRowid, p };
    };
    const responder = (status, body) => async () => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

    try {
      // 1) SEFAZ aceita
      globalThis.fetch = responder(200, { status: 'cancelado' });
      const a = await novaVendaComNota();
      const r1 = await admin.put(`/api/vendas/${a.venda.id}`).send({ status: 'cancelada', motivo_cancelamento: 'cliente desistiu da compra' });
      expect(r1.status).toBe(200);
      expect(db.findOne('notas_fiscais', { id: a.notaId }).status).toBe('cancelada');

      // 2) SEFAZ recusa (fora do prazo): venda continua ativa
      globalThis.fetch = responder(422, { mensagem: 'Prazo de cancelamento expirado' });
      const b = await novaVendaComNota();
      const r2 = await admin.put(`/api/vendas/${b.venda.id}`).send({ status: 'cancelada', motivo_cancelamento: 'cliente desistiu da compra' });
      expect(r2.status).toBe(409);
      expect(r2.body.code).toBe('NFCE_NAO_CANCELADA');
      expect(db.findOne('vendas', { id: b.venda.id }).status).toBe('finalizada');
      expect(qtdEstoque(b.p.estoque_id)).toBe(9);

      // 3) operador confirma cancelar só a venda
      const r3 = await admin.put(`/api/vendas/${b.venda.id}`).send({
        status: 'cancelada', motivo_cancelamento: 'cliente desistiu da compra', cancelar_sem_nota: true
      });
      expect(r3.status).toBe(200);
      expect(db.findOne('vendas', { id: b.venda.id }).status).toBe('cancelada');
      expect(db.findOne('notas_fiscais', { id: b.notaId }).status).toBe('autorizada');
      const log = db.select('log_acoes').filter(l => l.acao === 'Cancelamento de Venda').slice(-1)[0];
      expect(log.detalhes).toMatch(/continua autorizada/);
    } finally {
      globalThis.fetch = fetchOriginal;
    }
  });
});

describe('Trocas e devoluções', () => {
  it('devolução concluída grava a data, entra no fechamento e não repete', async () => {
    const p = seedProduto({ preco: 100 });
    const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }], { desconto: 20 });
    const dev = await admin.post('/api/trocas').send({ venda_id: v.body.id, ...p, quantidade: 1, motivo: 'defeito', tipo: 'devolucao' });
    expect(dev.status).toBe(200);
    const ok = await admin.put(`/api/trocas/${dev.body.id}`).send({ status: 'concluida' });
    expect(ok.status).toBe(200);
    expect(ok.body.concluida_em).toBeTruthy();
    expect(ok.body.valor_devolvido).toBe(80); // proporcional ao desconto de 20%
    expect(qtdEstoque(p.estoque_id)).toBe(10);

    const hoje = ok.body.concluida_em.slice(0, 10);
    const fech = await admin.get(`/api/relatorios/fechamento?data_inicio=${hoje}&data_fim=${hoje}`);
    expect(fech.body.devolucoes_qtd).toBeGreaterThanOrEqual(1);
    expect(fech.body.total_devolucoes).toBeGreaterThanOrEqual(80);

    // segunda devolução do mesmo item
    const outra = await admin.post('/api/trocas').send({ venda_id: v.body.id, ...p, quantidade: 1, motivo: 'de novo', tipo: 'devolucao' });
    expect(outra.status).toBe(400);

    // cancelar a venda depois não devolve a peça outra vez
    await admin.put(`/api/vendas/${v.body.id}`).send({ status: 'cancelada', motivo_cancelamento: 'teste' });
    expect(qtdEstoque(p.estoque_id)).toBe(10);
  });

  it('recusa quantidade maior que a vendida e produto que não é da venda', async () => {
    const p = seedProduto();
    const outro = seedProduto();
    const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }]);
    const muito = await admin.post('/api/trocas').send({ venda_id: v.body.id, ...p, quantidade: 3, motivo: 'x', tipo: 'devolucao' });
    expect(muito.status).toBe(400);
    const alheio = await admin.post('/api/trocas').send({ venda_id: v.body.id, ...outro, quantidade: 1, motivo: 'x', tipo: 'devolucao' });
    expect(alheio.status).toBe(400);
  });

  it('troca pela mesma variação mantém o saldo e o preço pago', async () => {
    const p = seedProduto({ preco: 100, qtd: 1 });
    const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 80 }]);
    expect(qtdEstoque(p.estoque_id)).toBe(0);
    const t = await admin.post('/api/trocas').send({
      venda_id: v.body.id, ...p, quantidade: 1, motivo: 'defeito', tipo: 'troca',
      novo_produto_id: p.produto_id, novo_estoque_id: p.estoque_id
    });
    const ok = await admin.put(`/api/trocas/${t.body.id}`).send({ status: 'concluida' });
    expect(ok.status).toBe(200);
    expect(qtdEstoque(p.estoque_id)).toBe(0); // +1 devolvida, −1 entregue
    expect(db.findOne('vendas', { id: v.body.id }).total).toBe(80);
  });
});

describe('Fiado', () => {
  it('não aceita pagamento em venda quitada e zera resíduo de centavo', async () => {
    const cli = db.insert('clientes', { nome: 'Cliente Fiado', criado_em: new Date().toISOString() });
    const p = seedProduto({ preco: 100 });
    const v = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }], { forma_pagamento: 'Fiado', cliente_id: cli.lastInsertRowid });
    expect(v.body.saldo_devedor).toBe(100);
    const pg = await admin.post('/api/fiado/pagamento').send({ venda_id: v.body.id, valor: 100 });
    expect(pg.status).toBe(200);
    expect(pg.body.novo_saldo).toBe(0);
    const repetido = await admin.post('/api/fiado/pagamento').send({ venda_id: v.body.id, valor: 100 });
    expect(repetido.status).toBe(400);
    expect(db.select('fiado_pagamentos', { venda_id: v.body.id }).length).toBe(1);
  });

  it('cliente com fiado em aberto não pode ser excluído', async () => {
    const cli = db.insert('clientes', { nome: 'Devedor', criado_em: new Date().toISOString() });
    const p = seedProduto();
    await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }], { forma_pagamento: 'Fiado', cliente_id: cli.lastInsertRowid });
    const res = await admin.delete(`/api/clientes/${cli.lastInsertRowid}`);
    expect(res.status).toBe(400);
  });
});

describe('Promoções', () => {
  it('promoção vale até o último dia, inclusive', async () => {
    const d = new Date();
    const hoje = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const promo = db.insert('promocoes', { nome: 'Só hoje', tipo: 'percentual', valor: 10, aplicavel_a: 'tudo', ativa: 1, inicio: hoje, fim: hoje });
    const vencida = db.insert('promocoes', { nome: 'Vencida', tipo: 'percentual', valor: 10, aplicavel_a: 'tudo', ativa: 1, inicio: '2020-01-01', fim: '2020-01-02' });
    const res = await vendedor.get('/api/promocoes/ativas');
    const nomes = res.body.map(p => p.nome);
    expect(nomes).toContain('Só hoje');
    expect(nomes).not.toContain('Vencida');
    db.delete('promocoes', promo.lastInsertRowid);
    db.delete('promocoes', vencida.lastInsertRowid);
  });
});

describe('Permissões por cargo', () => {
  it('vendedor não altera formas de pagamento, despesas, promoções nem vê relatórios gerenciais', async () => {
    expect((await vendedor.post('/api/formas-pagamento').send({ nome: 'X', ativa: 1 })).status).toBe(403);
    expect((await vendedor.delete('/api/formas-pagamento/1')).status).toBe(403);
    expect((await vendedor.post('/api/promocoes').send({ nome: 'X', tipo: 'percentual', valor: 90 })).status).toBe(403);
    expect((await vendedor.delete('/api/despesas/1')).status).toBe(403);
    expect((await vendedor.delete('/api/clientes/1')).status).toBe(403);
    expect((await vendedor.get('/api/relatorios/comissoes')).status).toBe(403);
    expect((await vendedor.get('/api/relatorios/margem-lucro')).status).toBe(403);
    // mas continua vendo o dashboard e as promoções ativas
    expect((await vendedor.get('/api/relatorios/dashboard')).status).toBe(200);
    expect((await vendedor.get('/api/promocoes/ativas')).status).toBe(200);
  });
});

describe('Estoque', () => {
  it('novo item sem código recebe código próprio; edição de quantidade gera movimentação', async () => {
    const p = seedProduto();
    const novo = await admin.post('/api/estoque').send({ produto_id: p.produto_id, tamanho: 'G', cor: 'Preto', quantidade: 2, minimo: 1 });
    expect(novo.status).toBe(200);
    expect(novo.body.codigo_barras).toMatch(/^789\d{10}$/);

    const antes = db.select('estoque_movimentacoes', { estoque_id: novo.body.id }).length;
    const ed = await admin.put(`/api/estoque/${novo.body.id}`).send({ quantidade: 7 });
    expect(ed.status).toBe(200);
    expect(qtdEstoque(novo.body.id)).toBe(7);
    expect(db.select('estoque_movimentacoes', { estoque_id: novo.body.id }).length).toBe(antes + 1);
  });

  it('item já vendido não pode ser excluído', async () => {
    const p = seedProduto();
    await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }]);
    const res = await admin.delete(`/api/estoque/${p.estoque_id}`);
    expect(res.status).toBe(400);
  });
});

describe('Pagamento misto', () => {
  it('grava as partes, calcula a taxa só sobre o cartão e divide nos relatórios', async () => {
    setConfig('taxas_cartao', JSON.stringify({ debito: 2, credito_1: 5 }));
    const p = seedProduto({ preco: 100 });
    const res = await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 100 }], {
      forma_pagamento: 'Dinheiro + Cartão Crédito',
      pagamentos: [
        { forma_pagamento: 'Dinheiro', valor: 40 },
        { forma_pagamento: 'Cartão Crédito', valor: 60, parcelas: 1 }
      ]
    });
    expect(res.status).toBe(200);
    expect(res.body.forma_pagamento).toBe('Dinheiro + Cartão Crédito');
    expect(res.body.valor_taxa_cartao).toBe(3); // 5% de 60
    expect(res.body.valor_liquido).toBe(97);
    expect(res.body.pagamentos.length).toBe(2);

    const hoje = res.body.data.slice(0, 10);
    const fech = await admin.get(`/api/relatorios/fechamento?data_inicio=${hoje}&data_fim=${hoje}`);
    const soma = fech.body.por_pagamento.reduce((s, f) => s + f.total, 0);
    expect(Math.abs(soma - fech.body.total_vendas)).toBeLessThan(0.01);
    expect(fech.body.por_pagamento.find(f => f.nome === 'Dinheiro + Cartão Crédito')).toBeUndefined();
  });

  it('recusa partes que não fecham com o total e fiado no misto', async () => {
    const p = seedProduto({ preco: 100 });
    const item = [{ ...p, quantidade: 1, preco_unitario: 100 }];
    const naoFecha = await vender(admin, item, {
      pagamentos: [{ forma_pagamento: 'Dinheiro', valor: 40 }, { forma_pagamento: 'PIX', valor: 50 }]
    });
    expect(naoFecha.status).toBe(400);
    const comFiado = await vender(admin, item, {
      pagamentos: [{ forma_pagamento: 'Dinheiro', valor: 40 }, { forma_pagamento: 'Fiado', valor: 60 }]
    });
    expect(comFiado.status).toBe(400);
    expect(qtdEstoque(p.estoque_id)).toBe(10);
  });

  it('NFC-e leva uma entrada por forma, somando o total da nota', async () => {
    const { createRequire } = await import('module');
    const req = createRequire(import.meta.url);
    const { buildPayload } = req('../electron/api/nfce/build-payload.js');
    const payload = buildPayload({
      venda: { desconto: 0, forma_pagamento: 'Dinheiro + PIX', parcelas: null },
      itens: [{ id: 1, produto_id: 1, quantidade: 1, preco_unitario: 99.99 }],
      produtos: [{ id: 1, nome: 'Peça', ncm: '61091000', csosn: '102' }],
      cliente: null,
      configs: { empresa_cnpj: '00000000000191' },
      pagamentos: [{ forma_pagamento: 'Dinheiro', valor: 33.33 }, { forma_pagamento: 'PIX', valor: 66.66 }]
    });
    expect(payload.formas_pagamento.length).toBe(2);
    expect(payload.formas_pagamento[0].forma_pagamento).toBe('01');
    expect(payload.formas_pagamento[1].forma_pagamento).toBe('17');
    const soma = payload.formas_pagamento.reduce((s, f) => s + f.valor_pagamento, 0);
    expect(Math.round(soma * 100)).toBe(Math.round(payload.valor_total * 100));
  });
});

describe('Caixa', () => {
  it('abre, soma dinheiro, registra sangria/suprimento e fecha com conferência', async () => {
    expect((await vendedor.post('/api/caixa/abertura').send({ valor_inicial: 100 })).status).toBe(403);
    // O resumo conta vendas a partir do SEGUNDO da abertura; espera virar o segundo
    // para as vendas dos testes anteriores ficarem de fora.
    await new Promise(r => setTimeout(r, 1100));
    const ab = await admin.post('/api/caixa/abertura').send({ valor_inicial: 100 });
    expect(ab.status).toBe(200);

    const p = seedProduto({ preco: 50 });
    await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 50 }]); // dinheiro
    await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 50 }], { forma_pagamento: 'PIX' });
    await vender(admin, [{ ...p, quantidade: 1, preco_unitario: 50 }], {
      pagamentos: [{ forma_pagamento: 'Dinheiro', valor: 20 }, { forma_pagamento: 'PIX', valor: 30 }]
    });

    expect((await admin.post('/api/caixa/movimento').send({ tipo: 'suprimento', valor: 30, motivo: 'troco' })).status).toBe(200);
    expect((await admin.post('/api/caixa/movimento').send({ tipo: 'sangria', valor: 5000 })).status).toBe(400);
    expect((await admin.post('/api/caixa/movimento').send({ tipo: 'sangria', valor: 80, motivo: 'banco' })).status).toBe(200);

    const atual = await admin.get('/api/caixa/atual');
    // 100 inicial + 50 + 20 em dinheiro + 30 suprimento − 80 sangria
    expect(atual.body.resumo.dinheiro_vendas).toBe(70);
    expect(atual.body.resumo.dinheiro_esperado).toBe(120);

    const fecha = await admin.put(`/api/caixa/fechamento/${ab.body.id}`).send({ valor_final: 115 });
    expect(fecha.status).toBe(200);
    expect(fecha.body.valor_esperado).toBe(120);
    expect(fecha.body.diferenca).toBe(-5);
    expect((await admin.get('/api/caixa/atual')).body).toBeNull();
    expect((await admin.put(`/api/caixa/fechamento/${ab.body.id}`).send({ valor_final: 1 })).status).toBe(400);
  });
});

describe('Fiado: limite e vencimento', () => {
  it('respeita o limite de crédito do cliente e grava o vencimento', async () => {
    const cli = db.insert('clientes', { nome: 'Com Limite', limite_credito: 150, criado_em: new Date().toISOString() });
    const cliente_id = cli.lastInsertRowid;
    const p = seedProduto({ preco: 100 });
    const item = [{ ...p, quantidade: 1, preco_unitario: 100 }];
    const v1 = await vender(admin, item, { forma_pagamento: 'Fiado', cliente_id, vencimento: '2030-01-15' });
    expect(v1.status).toBe(200);
    expect(v1.body.vencimento).toBe('2030-01-15');
    const v2 = await vender(admin, item, { forma_pagamento: 'Fiado', cliente_id });
    expect(v2.status).toBe(400);
    expect(v2.body.code).toBe('LIMITE_CREDITO');

    const lista = await admin.get('/api/fiado/clientes');
    const linha = lista.body.find(l => l.cliente_id === cliente_id);
    expect(linha.total_aberto).toBe(100);
    expect(linha.limite_credito).toBe(150);
  });
});
