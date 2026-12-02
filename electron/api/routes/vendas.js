const express = require('express');
const bcrypt = require('bcryptjs');
const {
  validate,
  validateQuery,
  VendaCreateSchema,
  VendaUpdateSchema,
  DateRangeQuerySchema
} = require('../validation');
const { loadTaxas, computeTaxaCartao, computeValorTaxa } = require('../taxa-cartao');
const { localNowISO } = require('../date-utils');
const { checkLock, registerFailure, clearFailures } = require('../login-throttle');
const { round2, promocoesAtivas, reducaoPromocaoProduto, descontoPromocaoGeral } = require('../promocoes-util');
const { quantidadeDevolvida } = require('../trocas-util');
const { cancelarNota } = require('../nfce/service');

const { isFiadoForma } = require('../pagamentos-util');
const { localDateString } = require('../date-utils');

module.exports = (db) => {
  const router = express.Router();

  // Helper: confere privilégio gerencial antes de cancelar venda. Aceita
  // (1) usuário logado já é admin/gerente, OU (2) `admin_credentials: { login,
  // senha }` no body — bcrypt-comparado server-side. Vetor antigo: o frontend
  // confiava em `res.cargo === 'admin'` e mandava PUT sem prova; agora o server
  // valida. Nome do parâmetro `admin_credentials` é mantido por compat (aceita
  // gerente também).
  function isAdminElevation(body, currentUser, acao = 'cancelar venda') {
    const isManager = (u) => u && (u.cargo === 'admin' || u.cargo === 'gerente');
    if (isManager(currentUser)) return { ok: true, admin: currentUser };
    const cred = body && body.admin_credentials;
    if (!cred || typeof cred.login !== 'string' || typeof cred.senha !== 'string') {
      return { ok: false, status: 401, error: `Credenciais de admin ou gerente obrigatórias para ${acao}` };
    }
    // Mesmo lockout do /login — bcrypt de senha de admin/gerente sem throttle
    // seria brute-force livre a partir de uma sessão de caixa.
    const lock = checkLock(cred.login);
    if (lock.locked) {
      return { ok: false, status: 429, error: `Muitas tentativas. Tente novamente em ${Math.ceil(lock.waitMs / 60000)} minuto(s).` };
    }
    const adminUser = db.findOne('usuarios', { login: cred.login.trim(), ativo: 1 });
    if (!adminUser || !adminUser.senha_hash || !bcrypt.compareSync(cred.senha, adminUser.senha_hash)) {
      registerFailure(cred.login);
      return { ok: false, status: 401, error: 'Login ou senha incorretos' };
    }
    if (!isManager(adminUser)) {
      return { ok: false, status: 403, error: 'Usuário informado não é admin nem gerente' };
    }
    clearFailures(cred.login);
    return { ok: true, admin: adminUser };
  }

  router.get('/vendas', validateQuery(DateRangeQuerySchema), (req, res) => {
    const { inicio, fim, limit, offset } = req.query;
    let vendas = db.select('vendas');
    if (inicio && fim) {
      vendas = vendas.filter(v => v.data >= inicio && v.data <= fim + 'T23:59:59');
    }
    const clientes = db.select('clientes');
    const usuarios = db.select('usuarios');
    const result = vendas.map(v => ({
      ...v,
      cliente_nome: (clientes.find(c => c.id === v.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === v.usuario_id) || {}).nome || '',
      vendedor_nome: v.vendedor_id ? ((usuarios.find(u => u.id === v.vendedor_id) || {}).nome || '') : ''
    }));
    result.sort((a, b) => new Date(b.data) - new Date(a.data));

    // Paginação opcional — quando `limit` é passado, retorna shape envelopado.
    // Sem limit, mantém compat com clientes antigos retornando array cru.
    if (limit !== undefined) {
      const lim = Math.max(1, Math.min(Number(limit) || 100, 1000));
      const off = Math.max(0, Number(offset) || 0);
      return res.json({
        items: result.slice(off, off + lim),
        total: result.length,
        limit: lim,
        offset: off
      });
    }
    res.json(result);
  });

  // Lista todos os itens de venda — usado pelo ControleCaixa pra calcular
  // CPV (custo dos produtos vendidos) cruzando com vendas e produtos atuais.
  // Sem paginação por ora; loja pequena cabe em payload único. Se virar
  // gargalo, adicionar ?inicio=&fim= filtrando por venda.data via JOIN.
  router.get('/venda-itens', (req, res) => {
    res.json(db.select('venda_itens'));
  });

  router.get('/vendas/:id', (req, res) => {
    const venda = db.findOne('vendas', { id: Number(req.params.id) });
    if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });

    const clientes = db.select('clientes');
    const usuarios = db.select('usuarios');
    const itens = db.select('venda_itens').filter(i => i.venda_id === Number(req.params.id));
    const produtos = db.select('produtos');

    const estoqueAll = db.select('estoque');
    const itensComNome = itens.map(i => {
      const estItem = estoqueAll.find(e => e.id === i.estoque_id) || {};
      return {
        ...i,
        produto_nome: (produtos.find(p => p.id === i.produto_id) || {}).nome || '',
        tamanho: i.tamanho || estItem.tamanho || '',
        cor: i.cor || estItem.cor || ''
      };
    });

    res.json({
      ...venda,
      cliente_nome: (clientes.find(c => c.id === venda.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === venda.usuario_id) || {}).nome || '',
      vendedor_nome: venda.vendedor_id ? ((usuarios.find(u => u.id === venda.vendedor_id) || {}).nome || '') : '',
      itens: itensComNome,
      pagamentos: db.select('venda_pagamentos', { venda_id: venda.id })
    });
  });

  router.put('/vendas/:id', validate(VendaUpdateSchema), async (req, res, next) => {
    try {
      const { forma_pagamento, status, motivo_cancelamento } = req.body;
      const vendaId = Number(req.params.id);
      const venda = db.findOne('vendas', { id: vendaId });
      if (!venda) return res.status(404).json({ error: 'Venda não encontrada' });

      const mudaForma = forma_pagamento !== undefined && forma_pagamento && forma_pagamento !== venda.forma_pagamento;
      const cancelando = status === 'cancelada' && venda.status !== 'cancelada';
      if (!mudaForma && !cancelando && (status === undefined || status === venda.status)) {
        return res.json(venda);
      }

      // Venda cancelada é definitiva: o estoque já voltou e a nota (se havia)
      // foi tratada. "Descancelar" deixaria estoque e fiscal inconsistentes.
      if (venda.status === 'cancelada') {
        return res.status(400).json({ error: 'Venda cancelada não pode ser alterada. Registre uma nova venda.' });
      }

      // Fuso local (não UTC) — senão isToday/isThisMonth do dashboard quebram
      // depois das 21h em America/Fortaleza.
      const now = localNowISO();

      if (cancelando) {
        // Cancelamento exige admin/gerente: ou o usuário logado já é, ou o body
        // traz admin_credentials: { login, senha } válido.
        const elevation = isAdminElevation(req.body, req.user);
        if (!elevation.ok) {
          return res.status(elevation.status || 401).json({ error: elevation.error });
        }
        if (!motivo_cancelamento || !String(motivo_cancelamento).trim()) {
          return res.status(400).json({ error: 'Motivo do cancelamento é obrigatório' });
        }
        const adminUser = elevation.admin;
        // Quem registra na auditoria é quem está logado (não quem aprovou).
        const ator = req.user || adminUser;

        // NFC-e autorizada precisa ser cancelada na SEFAZ junto (prazo legal de
        // 30 min). Se a SEFAZ recusar, a venda NÃO é cancelada, a menos que o
        // operador confirme (cancelar_sem_nota) — aí fica registrado no log
        // que a nota continua válida e precisa de tratamento com o contador.
        const notasAutorizadas = db.select('notas_fiscais', { venda_id: vendaId }).filter(n => n.status === 'autorizada');
        let avisoNota = '';
        for (const nota of notasAutorizadas) {
          const r = await cancelarNota(db, nota, motivo_cancelamento, ator);
          if (r.ok) continue;
          if (!req.body.cancelar_sem_nota) {
            return res.status(409).json({
              error: `A NFC-e nº ${nota.numero || '?'} desta venda não pôde ser cancelada na SEFAZ: ${r.error}`,
              code: 'NFCE_NAO_CANCELADA'
            });
          }
          avisoNota = ` | ATENÇÃO: NFC-e nº ${nota.numero || '?'} continua autorizada (${r.error})`;
        }

        const commitCancel = db.transaction(() => {
          db.update('vendas', vendaId, { status: 'cancelada', motivo_cancelamento, saldo_devedor: 0 });

          const itens = db.select('venda_itens', { venda_id: vendaId });
          for (const item of itens) {
            if (!item.estoque_id) continue;
            const estoqueItem = db.findOne('estoque', { id: item.estoque_id });
            if (!estoqueItem) continue;
            // O que já voltou por devolução concluída não volta de novo.
            const qtdVoltar = Math.max(0, Number(item.quantidade || 0) - quantidadeDevolvida(db, item));
            if (qtdVoltar === 0) continue;
            db.update('estoque', item.estoque_id, {
              quantidade: Number(estoqueItem.quantidade || 0) + qtdVoltar
            });
            db.insert('estoque_movimentacoes', {
              estoque_id: item.estoque_id,
              tipo: 'entrada',
              quantidade: qtdVoltar,
              motivo: `Cancelamento Venda #${vendaId}`,
              usuario_id: ator.id,
              criado_em: now
            });
          }

          // Pedidos de troca/devolução ainda pendentes perdem o sentido.
          for (const t of db.select('trocas', { venda_id: vendaId })) {
            if (t.status === 'pendente') {
              db.update('trocas', t.id, { status: 'recusada', observacao: `${t.observacao ? t.observacao + ' | ' : ''}Venda cancelada` });
            }
          }

          db.insert('log_acoes', {
            usuario_id: ator.id,
            usuario_nome: ator.nome,
            acao: 'Cancelamento de Venda',
            detalhes: `Venda #${vendaId} | Total: R$ ${Number(venda.total).toFixed(2)} | Motivo: ${motivo_cancelamento}${ator.id !== adminUser.id ? ` | Aprovado por: ${adminUser.nome}` : ''}${avisoNota}`,
            criado_em: now
          });
        });
        commitCancel();
        return res.json(db.findOne('vendas', { id: vendaId }));
      }

      // Troca de forma de pagamento: só gerente/admin, com taxa de cartão,
      // líquido e fiado recalculados e registro na auditoria.
      if (mudaForma) {
        const elevation = isAdminElevation(req.body, req.user, 'alterar a forma de pagamento');
        if (!elevation.ok) {
          return res.status(elevation.status || 401).json({ error: elevation.error });
        }
        if (db.select('venda_pagamentos', { venda_id: vendaId }).length > 0) {
          return res.status(400).json({ error: 'Venda com pagamento misto não pode ter a forma alterada' });
        }
        const eraFiado = isFiadoForma(venda.forma_pagamento);
        const seraFiado = isFiadoForma(forma_pagamento);
        if (seraFiado && !venda.cliente_id) {
          return res.status(400).json({ error: 'Cliente obrigatório para venda fiado' });
        }
        if (eraFiado && db.select('fiado_pagamentos', { venda_id: vendaId }).length > 0) {
          return res.status(400).json({ error: 'Esta venda fiado já tem pagamentos registrados; a forma não pode ser alterada' });
        }
        const total = Number(venda.total) || 0;
        const { pct } = computeTaxaCartao({ forma_pagamento, parcelas: venda.parcelas, taxas: loadTaxas(db) });
        const valorTaxa = computeValorTaxa(total, pct);
        const ator = req.user || elevation.admin;
        db.transaction(() => {
          db.update('vendas', vendaId, {
            forma_pagamento,
            taxa_cartao_pct: pct,
            valor_taxa_cartao: valorTaxa,
            valor_liquido: round2(total - valorTaxa),
            saldo_devedor: seraFiado ? total : 0,
            vencimento: seraFiado ? (venda.vencimento || localDateString(new Date(Date.now() + 30 * 86400000))) : null
          });
          db.insert('log_acoes', {
            usuario_id: ator.id,
            usuario_nome: ator.nome,
            acao: 'Venda Alterada',
            detalhes: `Venda #${vendaId} | Forma de pagamento: ${venda.forma_pagamento} → ${forma_pagamento}`,
            criado_em: now
          });
        })();
      }
      res.json(db.findOne('vendas', { id: vendaId }));
    } catch (err) {
      next(err);
    }
  });

  router.post('/vendas', validate(VendaCreateSchema), (req, res) => {
    const { cliente_id, vendedor_id, itens, desconto, parcelas, frete } = req.body;
    // Pagamento misto: a venda guarda o resumo ("Dinheiro + PIX") e cada parte
    // vai para venda_pagamentos.
    const partes = Array.isArray(req.body.pagamentos) && req.body.pagamentos.length > 1 ? req.body.pagamentos : null;
    const forma_pagamento = partes ? partes.map(p => p.forma_pagamento).join(' + ') : req.body.forma_pagamento;
    if (partes && partes.some(p => isFiadoForma(p.forma_pagamento))) {
      return res.status(400).json({ error: 'Fiado não pode fazer parte de um pagamento misto' });
    }
    // `usuario_id` agora vem da sessão, NÃO do body. Em testes legados que
    // passam usuario_id no body, fazemos fallback (compat enquanto os testes
    // não foram atualizados — ver tests/smoke.test.js).
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;
    if (!usuario_id) {
      return res.status(401).json({ error: 'Sessão obrigatória para registrar venda' });
    }

    const isFiado = isFiadoForma(forma_pagamento);
    if (isFiado && !cliente_id) return res.status(400).json({ error: 'Cliente obrigatório para venda fiado' });

    // Validate stock before writing anything. Basic shape (IDs, quantidade > 0)
    // already enforced by VendaCreateSchema; here we just check availability.
    // Soma por estoque_id: duas linhas do mesmo item não podem, juntas, passar
    // do saldo.
    const qtdPorEstoque = new Map();
    for (const item of itens) {
      qtdPorEstoque.set(item.estoque_id, (qtdPorEstoque.get(item.estoque_id) || 0) + item.quantidade);
    }
    for (const item of itens) {
      const estoqueItem = db.findOne('estoque', { id: item.estoque_id });
      if (!estoqueItem) {
        return res.status(400).json({ error: `Item de estoque #${item.estoque_id} não encontrado` });
      }
      if (estoqueItem.produto_id !== item.produto_id) {
        return res.status(400).json({ error: `Item de estoque #${item.estoque_id} não pertence ao produto #${item.produto_id}` });
      }
      if (estoqueItem.quantidade < qtdPorEstoque.get(item.estoque_id)) {
        const produto = db.findOne('produtos', { id: item.produto_id });
        return res.status(400).json({
          error: `Estoque insuficiente para "${produto ? produto.nome : 'produto #' + item.produto_id}". Disponível: ${estoqueItem.quantidade}, Solicitado: ${qtdPorEstoque.get(item.estoque_id)}`
        });
      }
    }

    // Tudo em centavos inteiros (2 casas): preço da linha, subtotal, desconto.
    // Sem isso um desconto de 10% sobre 59,97 grava total 53,973 — que não
    // fecha com a NFC-e nem zera em fiado.
    for (const item of itens) item.preco_unitario = round2(item.preco_unitario);
    let subtotal = 0;
    for (const item of itens) {
      subtotal += item.preco_unitario * item.quantidade;
    }
    subtotal = round2(subtotal);
    const descontoVal = round2(desconto || 0);
    if (descontoVal > subtotal + 0.001) {
      return res.status(400).json({ error: 'O desconto não pode ser maior que o subtotal da venda' });
    }

    // Limite de desconto (configuração desconto_max_sem_senha, em %). A tela
    // pede a senha do gerente, mas quem garante é o servidor. Não contam para
    // o limite: promoções vigentes e a diferença para o preço à vista
    // cadastrado no produto — são preços definidos pela loja, não desconto
    // dado pelo vendedor. Venda a preço de custo ("compra interna") estoura o
    // limite e portanto sempre exige autorização.
    const limitePct = Number((db.findOne('configuracoes', { chave: 'desconto_max_sem_senha' }) || {}).valor) || 0;
    if (limitePct > 0 && subtotal > 0) {
      const promos = promocoesAtivas(db);
      let abaixoDaTabela = 0;   // preço da linha menor que o permitido
      let diferencaAvista = 0;
      const itensComCategoria = [];
      for (const item of itens) {
        const produto = db.findOne('produtos', { id: item.produto_id });
        if (!produto) return res.status(400).json({ error: `Produto #${item.produto_id} não encontrado` });
        const tabela = Number(produto.preco_venda) || 0;
        const minimoSemSenha = tabela - reducaoPromocaoProduto(promos, produto);
        abaixoDaTabela += Math.max(0, minimoSemSenha - item.preco_unitario) * item.quantidade;
        const av = Number(produto.preco_av) || 0;
        if (av > 0 && av < item.preco_unitario) diferencaAvista += (item.preco_unitario - av) * item.quantidade;
        itensComCategoria.push({ categoria_id: produto.categoria_id, preco_unitario: item.preco_unitario, quantidade: item.quantidade });
      }
      const descontoLivre = descontoPromocaoGeral(promos, itensComCategoria) + diferencaAvista;
      const descontoDoVendedor = abaixoDaTabela + Math.max(0, descontoVal - descontoLivre);
      if (descontoDoVendedor > subtotal * limitePct / 100 + 0.01) {
        const elevation = isAdminElevation(req.body, req.user, 'autorizar este desconto');
        if (!elevation.ok) {
          return res.status(elevation.status === 401 && !(req.body.admin_credentials) ? 403 : (elevation.status || 403)).json({
            error: elevation.error,
            code: 'DESCONTO_REQUER_AUTORIZACAO',
            limite_pct: limitePct
          });
        }
        req.descontoAprovadoPor = elevation.admin;
      }
    }
    // Frete (migration 014): cobrado do cliente em vendas com entrega.
    // Soma no total e entra na base da taxa de cartão (operadora cobra sobre
    // o valor efetivamente debitado, frete incluso).
    const freteVal = round2(frete);
    const total = round2(subtotal - descontoVal + freteVal);

    // Taxa de cartão: por parte no pagamento misto, sobre o total na forma única.
    const taxas = loadTaxas(db);
    let taxa_cartao_pct;
    let valor_taxa_cartao;
    let partesCalculadas = null;
    if (partes) {
      const soma = round2(partes.reduce((s, p) => s + round2(p.valor), 0));
      if (Math.abs(soma - total) > 0.01) {
        return res.status(400).json({ error: `A soma das formas de pagamento (R$ ${soma.toFixed(2)}) não fecha com o total da venda (R$ ${total.toFixed(2)})` });
      }
      partesCalculadas = partes.map(p => {
        const valor = round2(p.valor);
        const { pct } = computeTaxaCartao({ forma_pagamento: p.forma_pagamento, parcelas: p.parcelas, taxas });
        return {
          forma_pagamento: p.forma_pagamento, valor, parcelas: p.parcelas || null,
          taxa_cartao_pct: pct, valor_taxa_cartao: computeValorTaxa(valor, pct)
        };
      });
      valor_taxa_cartao = round2(partesCalculadas.reduce((s, p) => s + p.valor_taxa_cartao, 0));
      taxa_cartao_pct = total > 0 ? round2(valor_taxa_cartao / total * 100) : 0; // taxa efetiva
    } else {
      taxa_cartao_pct = computeTaxaCartao({ forma_pagamento, parcelas, taxas }).pct;
      valor_taxa_cartao = computeValorTaxa(total, taxa_cartao_pct);
    }
    const valor_liquido = Number((total - valor_taxa_cartao).toFixed(2));

    // Fiado: limite de crédito do cliente (0 = sem limite) e vencimento.
    let vencimento = null;
    if (isFiado) {
      const cliente = db.findOne('clientes', { id: cliente_id });
      if (!cliente) return res.status(400).json({ error: 'Cliente não encontrado' });
      const limite = Number(cliente.limite_credito) || 0;
      if (limite > 0) {
        const emAberto = db.select('vendas', { cliente_id })
          .filter(v => v.status === 'finalizada')
          .reduce((s, v) => s + (Number(v.saldo_devedor) || 0), 0);
        if (emAberto + total > limite + 0.001) {
          return res.status(400).json({
            error: `Limite de crédito excedido: ${cliente.nome} tem R$ ${emAberto.toFixed(2)} em aberto e limite de R$ ${limite.toFixed(2)}. Esta venda (R$ ${total.toFixed(2)}) ultrapassa o limite.`,
            code: 'LIMITE_CREDITO'
          });
        }
      }
      if (req.body.vencimento) {
        vencimento = req.body.vencimento;
      } else {
        const d = new Date();
        d.setDate(d.getDate() + 30);
        vencimento = localDateString(d);
      }
    }

    // Fuso local (não UTC) — senão a venda some de "Vendas Hoje" depois das
    // 21h em America/Fortaleza (toISOString vira o dia seguinte em UTC).
    const now = localNowISO();

    // All persistence happens in one SQLite transaction: if any step fails,
    // nothing is written (no orphan vendas, no double-debit of estoque).
    const commitSale = db.transaction(() => {
      const result = db.insert('vendas', {
        cliente_id: cliente_id || null, usuario_id, vendedor_id: vendedor_id || null,
        subtotal, desconto: descontoVal, total, frete: freteVal, forma_pagamento,
        parcelas: (partesCalculadas ? (partesCalculadas.find(p => p.parcelas) || {}).parcelas : parcelas) || null,
        taxa_cartao_pct, valor_taxa_cartao, valor_liquido,
        saldo_devedor: isFiado ? total : 0,
        vencimento,
        status: 'finalizada', data: now
      });

      const vendaId = result.lastInsertRowid;
      for (const p of partesCalculadas || []) {
        db.insert('venda_pagamentos', { venda_id: vendaId, ...p });
      }

      for (const item of itens) {
        const estItemForInsert = db.findOne('estoque', { id: item.estoque_id }) || {};
        db.insert('venda_itens', {
          venda_id: vendaId,
          produto_id: item.produto_id,
          estoque_id: item.estoque_id,
          quantidade: item.quantidade,
          preco_unitario: item.preco_unitario,
          desconto_item: item.desconto_item || 0,
          tamanho: estItemForInsert.tamanho || '',
          cor: estItemForInsert.cor || ''
        });

        const estoqueItem = db.findOne('estoque', { id: item.estoque_id });
        if (estoqueItem) {
          db.update('estoque', item.estoque_id, { quantidade: estoqueItem.quantidade - item.quantidade });
        }

        db.insert('estoque_movimentacoes', {
          estoque_id: item.estoque_id,
          tipo: 'saida',
          quantidade: item.quantidade,
          motivo: `Venda #${vendaId}`,
          usuario_id,
          criado_em: now
        });
      }

      const u = db.findOne('usuarios', { id: usuario_id });
      db.insert('log_acoes', {
        usuario_id,
        usuario_nome: u ? u.nome : 'Desconhecido',
        acao: 'Nova Venda',
        detalhes: `Venda #${vendaId} | Total: R$ ${total.toFixed(2)} | ${itens.length} item(s) | ${forma_pagamento}${descontoVal > 0 ? ` | Desconto: R$ ${descontoVal.toFixed(2)}` : ''}${req.descontoAprovadoPor && req.descontoAprovadoPor.id !== usuario_id ? ` | Desconto aprovado por: ${req.descontoAprovadoPor.nome}` : ''}`,
        criado_em: now
      });

      return vendaId;
    });

    const vendaId = commitSale();

    // Return full sale data
    const venda = db.findOne('vendas', { id: vendaId });
    const clientes = db.select('clientes');
    const produtos = db.select('produtos');
    const usuarios = db.select('usuarios');
    const vendaItens = db.select('venda_itens').filter(i => i.venda_id === vendaId).map(i => ({
      ...i,
      produto_nome: (produtos.find(p => p.id === i.produto_id) || {}).nome || ''
    }));

    res.json({
      ...venda,
      cliente_nome: (clientes.find(c => c.id === venda.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === venda.usuario_id) || {}).nome || '',
      vendedor_nome: venda.vendedor_id ? ((usuarios.find(u => u.id === venda.vendedor_id) || {}).nome || '') : '',
      itens: vendaItens,
      pagamentos: db.select('venda_pagamentos', { venda_id: vendaId })
    });
  });

  return router;
};
