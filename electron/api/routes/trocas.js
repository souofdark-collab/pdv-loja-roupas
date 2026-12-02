const express = require('express');
const { validate, TrocaCreateSchema, TrocaUpdateSchema } = require('../validation');
const { computeValorTaxa } = require('../taxa-cartao');

module.exports = (db) => {
  const router = express.Router();

  // Listar trocas
  router.get('/trocas', (req, res) => {
    const { limit, offset } = req.query;
    const trocas = db.select('trocas');
    const vendas = db.select('vendas');
    const clientes = db.select('clientes');
    const produtos = db.select('produtos');
    const usuarios = db.select('usuarios');

    const result = trocas.map(t => {
      const venda = vendas.find(v => v.id === t.venda_id);
      const produto = produtos.find(p => p.id === t.produto_id);
      const novoProduto = produtos.find(p => p.id === t.novo_produto_id);
      return {
        ...t,
        produto_nome: produto ? produto.nome : '',
        novo_produto_nome: novoProduto ? novoProduto.nome : '',
        cliente_nome: (clientes.find(c => c.id === (venda ? venda.cliente_id : null)) || {}).nome || '-',
        usuario_nome: (usuarios.find(u => u.id === t.usuario_id) || {}).nome || '',
        venda_data: venda ? venda.data : ''
      };
    }).sort((a, b) => new Date(b.criado_em) - new Date(a.criado_em));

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

  // Criar troca
  router.post('/trocas', validate(TrocaCreateSchema), (req, res) => {
    const { venda_id, produto_id, estoque_id, quantidade, motivo, tipo, novo_produto_id, novo_estoque_id, observacao } = req.body;
    const usuario_id = (req.user && req.user.id) || req.body.usuario_id;

    const now = new Date().toISOString();
    const result = db.insert('trocas', {
      venda_id: venda_id || null,
      produto_id,
      estoque_id: estoque_id || null,
      quantidade: quantidade || 1,
      motivo,
      tipo: tipo || 'troca',
      novo_produto_id: novo_produto_id || null,
      novo_estoque_id: novo_estoque_id || null,
      observacao: observacao || '',
      status: 'pendente',
      usuario_id: usuario_id || null,
      criado_em: now
    });

    const troca = db.findOne('trocas', { id: result.lastInsertRowid });
    res.json(troca);
  });

  // Atualizar status da troca
  router.put('/trocas/:id', validate(TrocaUpdateSchema), (req, res) => {
    const { status, observacao, novo_estoque_id } = req.body;
    const troca = db.findOne('trocas', { id: Number(req.params.id) });
    if (!troca) return res.status(404).json({ error: 'Troca não encontrada' });

    const updateData = {};
    if (status) updateData.status = status;
    if (observacao !== undefined) updateData.observacao = observacao;
    if (novo_estoque_id !== undefined) updateData.novo_estoque_id = novo_estoque_id;

    const finalizing = status === 'concluida' && troca.status !== 'concluida';

    if (!finalizing) {
      db.update('trocas', req.params.id, updateData);
      return res.json(db.findOne('trocas', { id: Number(req.params.id) }));
    }

    const now = new Date().toISOString();
    updateData.concluida_em = now;

    // Find original sale item to determine correct estoque_id and qty
    const vendaItens = db.select('venda_itens');
    let itemOriginal = null;
    if (troca.estoque_id) {
      itemOriginal = vendaItens.find(vi => vi.venda_id === troca.venda_id && vi.estoque_id === troca.estoque_id);
    }
    if (!itemOriginal) {
      itemOriginal = vendaItens.find(vi => vi.venda_id === troca.venda_id && vi.produto_id === troca.produto_id);
    }

    const qtdTroca = Number(troca.quantidade) || (itemOriginal ? itemOriginal.quantidade : 1);
    const estoqueIdAlvo = troca.estoque_id || (itemOriginal ? itemOriginal.estoque_id : null);

    // Pre-compute and validate new item stock BEFORE opening the transaction.
    // Avoids partial state where the original stock is restored but the new
    // item debit fails — prior behavior let retries double-restore.
    let novoEstItem = null;
    let novoEstResolvedId = null;
    if (troca.tipo === 'troca') {
      const novoEstIdInput = novo_estoque_id || troca.novo_estoque_id;
      if (novoEstIdInput) {
        const est = db.findOne('estoque', { id: Number(novoEstIdInput) });
        if (!est) return res.status(400).json({ error: `Item de estoque #${novoEstIdInput} não encontrado` });
        if (est.quantidade < qtdTroca) {
          return res.status(400).json({ error: `Estoque insuficiente no item de troca. Disponível: ${est.quantidade}, necessário: ${qtdTroca}` });
        }
        novoEstItem = est;
        novoEstResolvedId = est.id;
      } else if (troca.novo_produto_id) {
        const est = db.select('estoque').find(e => e.produto_id === troca.novo_produto_id && e.quantidade >= qtdTroca);
        if (!est) return res.status(400).json({ error: 'Nenhum item de estoque disponível para o produto de troca' });
        novoEstItem = est;
        novoEstResolvedId = est.id;
        updateData.novo_estoque_id = est.id;
      }
    }

    if (troca.tipo === 'devolucao') {
      updateData.valor_devolvido = itemOriginal ? itemOriginal.preco_unitario * qtdTroca : 0;
    }

    const user = troca.usuario_id ? db.findOne('usuarios', { id: troca.usuario_id }) : null;
    const produto = db.findOne('produtos', { id: troca.produto_id });

    const commit = db.transaction(() => {
      // 1) Restore stock of the returned item
      if (estoqueIdAlvo) {
        const estItem = db.findOne('estoque', { id: estoqueIdAlvo });
        if (estItem) {
          db.update('estoque', estoqueIdAlvo, { quantidade: (estItem.quantidade || 0) + qtdTroca });
          db.insert('estoque_movimentacoes', {
            estoque_id: estoqueIdAlvo,
            tipo: 'entrada',
            quantidade: qtdTroca,
            motivo: `${troca.tipo === 'devolucao' ? 'Devolução' : 'Troca'} #${troca.id}`,
            usuario_id: troca.usuario_id,
            criado_em: now
          });
        }
      }

      // 2) Debit new item (only for troca, pre-validated above)
      if (troca.tipo === 'troca' && novoEstItem) {
        db.update('estoque', novoEstResolvedId, { quantidade: novoEstItem.quantidade - qtdTroca });
        db.insert('estoque_movimentacoes', {
          estoque_id: novoEstResolvedId,
          tipo: 'saida',
          quantidade: qtdTroca,
          motivo: `Troca #${troca.id} (item entregue)`,
          usuario_id: troca.usuario_id,
          criado_em: now
        });
      }

      // 2.5) Refletir a troca no histórico da venda: substituir o item original
      // pelo novo produto em `venda_itens`, com o PREÇO ATUAL do novo produto, e
      // recalcular os totais da venda. Só roda quando há venda, item original
      // localizado e produto de troca. Devolução e troca avulsa não alteram o
      // histórico.
      let swapInfo = '';
      if (troca.tipo === 'troca' && troca.venda_id && itemOriginal && novoEstResolvedId && troca.novo_produto_id) {
        const novoProduto = db.findOne('produtos', { id: troca.novo_produto_id });
        const precoNovo = novoProduto ? Number(novoProduto.preco_venda) || 0 : 0;
        const tamNovo = novoEstItem ? (novoEstItem.tamanho || '') : '';
        const corNova = novoEstItem ? (novoEstItem.cor || '') : '';

        if (Number(itemOriginal.quantidade) === qtdTroca) {
          // Quantidade casa exatamente — substitui a linha inteira.
          db.update('venda_itens', itemOriginal.id, {
            produto_id: troca.novo_produto_id,
            estoque_id: novoEstResolvedId,
            preco_unitario: precoNovo,
            tamanho: tamNovo,
            cor: corNova
          });
        } else {
          // Troca parcial — reduz a linha original e cria uma nova linha só pra
          // quantidade trocada, preservando o restante do item original.
          db.update('venda_itens', itemOriginal.id, {
            quantidade: Number(itemOriginal.quantidade) - qtdTroca
          });
          db.insert('venda_itens', {
            venda_id: troca.venda_id,
            produto_id: troca.novo_produto_id,
            estoque_id: novoEstResolvedId,
            quantidade: qtdTroca,
            preco_unitario: precoNovo,
            desconto_item: 0,
            tamanho: tamNovo,
            cor: corNova
          });
        }

        // Recalcula os totais da venda com o mesmo critério do POST /vendas:
        // subtotal = Σ(preço × qtd); total = subtotal − desconto + frete. Taxa de
        // cartão usa a `pct` já gravada na venda (não reconsulta config).
        const venda = db.findOne('vendas', { id: troca.venda_id });
        if (venda) {
          const itensAtuais = db.select('venda_itens').filter(i => i.venda_id === troca.venda_id);
          const novoSubtotal = itensAtuais.reduce((s, i) => s + (Number(i.preco_unitario) || 0) * (Number(i.quantidade) || 0), 0);
          const descontoVenda = Number(venda.desconto) || 0;
          const freteVenda = Number(venda.frete) || 0;
          const novoTotal = Number((novoSubtotal - descontoVenda + freteVenda).toFixed(2));
          const pct = Number(venda.taxa_cartao_pct) || 0;
          const novaTaxa = computeValorTaxa(novoTotal, pct);
          const novoLiquido = Number((novoTotal - novaTaxa).toFixed(2));
          db.update('vendas', troca.venda_id, {
            subtotal: Number(novoSubtotal.toFixed(2)),
            total: novoTotal,
            valor_taxa_cartao: novaTaxa,
            valor_liquido: novoLiquido
          });
          swapInfo = ` | Venda atualizada: ${produto ? produto.nome : `#${troca.produto_id}`} → ${novoProduto ? novoProduto.nome : `#${troca.novo_produto_id}`} | Novo total: R$ ${novoTotal.toFixed(2)}`;
        }
      }

      // 3) Audit log
      db.insert('log_acoes', {
        usuario_id: troca.usuario_id || null,
        usuario_nome: user ? user.nome : 'Sistema',
        acao: troca.tipo === 'devolucao' ? 'Devolução Concluída' : 'Troca Concluída',
        detalhes: `${produto ? produto.nome : `Produto #${troca.produto_id}`} | Qtd: ${qtdTroca} | Venda #${troca.venda_id}${swapInfo}`,
        criado_em: now
      });

      db.update('trocas', req.params.id, updateData);
    });

    commit();
    res.json(db.findOne('trocas', { id: Number(req.params.id) }));
  });

  return router;
};
