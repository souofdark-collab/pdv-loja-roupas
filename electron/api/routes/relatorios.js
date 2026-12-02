const express = require('express');
const { localDateString, isToday, isThisWeek, isThisMonth, dateBetween } = require('../date-utils');
const { validateQuery, DateRangeQuerySchema } = require('../validation');

const { makeAuthMiddleware } = require('../auth-middleware');
const { pagamentosDaVenda, indexarPagamentos } = require('../pagamentos-util');

module.exports = (db) => {
  const router = express.Router();
  // Relatórios gerenciais (menu Relatórios) = admin/gerente; fechamento de
  // caixa também para o caixa. Dashboard e estoque-mínimo ficam abertos a
  // todos os logados (tela inicial e badge do menu).
  const { requireManager, requireOperador } = makeAuthMiddleware(db);
  const dateGuard = validateQuery(DateRangeQuerySchema);

  // O dashboard devolve `aviso_backup` para admin/gerente quando o backup
  // automático falhou ou está velho (main.js grava backup_ultimo_ok /
  // backup_ultimo_erro a cada execução).
  router.get('/relatorios/dashboard', (req, res) => {
    const avisoBackup = () => {
      if (!req.user || !['admin', 'gerente'].includes(req.user.cargo)) return null;
      const cfg = (chave) => (db.findOne('configuracoes', { chave }) || {}).valor || '';
      const erro = cfg('backup_ultimo_erro');
      const ultimo = cfg('backup_ultimo_ok');
      if (erro) return erro;
      if (ultimo && Date.now() - new Date(ultimo).getTime() > 48 * 60 * 60 * 1000) {
        return `O último backup automático foi em ${new Date(ultimo).toLocaleDateString('pt-BR')}. Verifique se o sistema está fazendo backup.`;
      }
      return null;
    };
    try {
    // Ignore cancelled/returned sales from dashboard figures — they aren't revenue.
    const vendasAll = db.select('vendas').filter(v => v && v.data && v.status !== 'cancelada' && v.status !== 'devolvida');
    const produtos = db.select('produtos');
    const estoque = db.select('estoque');
    const vendas = vendasAll;

    // Vendas do dia
    const vendasHoje = vendas.filter(v => isToday(v.data));
    const vendasSemana = vendas.filter(v => isThisWeek(v.data));
    const vendasMes = vendas.filter(v => isThisMonth(v.data));

    // Por forma de pagamento (hoje)
    // Venda com pagamento misto entra em cada forma com a sua parte.
    const porPag = {};
    const pagPorVenda = indexarPagamentos(db);
    vendasHoje.forEach(v => {
      for (const p of pagamentosDaVenda(db, v, pagPorVenda)) {
        if (!porPag[p.forma_pagamento]) porPag[p.forma_pagamento] = { forma_pagamento: p.forma_pagamento, qtd: 0, valor: 0 };
        porPag[p.forma_pagamento].qtd++;
        porPag[p.forma_pagamento].valor += p.valor;
      }
    });

    // Top produtos (7 dias)
    const topProdMap = {};
    const vendaItens = db.select('venda_itens');
    const vendasSemanaIds = new Set(vendasSemana.map(v => v.id));
    vendaItens.forEach(vi => {
      if (!vendasSemanaIds.has(vi.venda_id)) return;
      if (!topProdMap[vi.produto_id]) topProdMap[vi.produto_id] = { nome: '', qtd_vendida: 0, total: 0 };
      topProdMap[vi.produto_id].qtd_vendida += vi.quantidade;
      topProdMap[vi.produto_id].total += vi.quantidade * vi.preco_unitario;
    });
    const categorias = db.select('categorias');
    // Fix names
    vendaItens.forEach(vi => {
      const p = produtos.find(pr => pr.id === vi.produto_id);
      if (topProdMap[vi.produto_id]) topProdMap[vi.produto_id].nome = p ? p.nome : '';
    });
    const topProdFinal = Object.values(topProdMap).sort((a, b) => b.qtd_vendida - a.qtd_vendida).slice(0, 10);

    // Estoque baixo
    const estoqueBaixo = estoque
      .filter(e => e.quantidade <= e.minimo)
      .map(e => {
        const p = produtos.find(pr => pr.id === e.produto_id);
        return { ...e, produto_nome: p ? p.nome : '' };
      })
      .sort((a, b) => a.quantidade - b.quantidade)
      .slice(0, 10);

    // Ticket médio
    const ticketMedio = vendasMes.length > 0 ? vendasMes.reduce((s, v) => s + v.total, 0) / vendasMes.length : 0;

    // Vendas por dia (últimos 7 dias)
    const grafico7dias = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const diaStr = localDateString(d);
      const diaVendasCorretas = vendas.filter(v => v.data && v.data.startsWith(diaStr));
      grafico7dias.push({
        dia: diaStr,
        label: d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit' }),
        qtd: diaVendasCorretas.length,
        valor: diaVendasCorretas.reduce((s, v) => s + v.total, 0)
      });
    }

    const taxasHoje = vendasHoje.reduce((s, v) => s + Number(v.valor_taxa_cartao || 0), 0);
    const taxasSemana = vendasSemana.reduce((s, v) => s + Number(v.valor_taxa_cartao || 0), 0);
    const taxasMes = vendasMes.reduce((s, v) => s + Number(v.valor_taxa_cartao || 0), 0);

    // Aniversariantes do mês corrente. data_nascimento esperado em ISO
    // 'YYYY-MM-DD'; clientes legados vêm com NULL e são pulados.
    // Comparamos só o componente mês/dia — ano de nascimento é irrelevante
    // pra esse card.
    const mesCorrente = new Date().getMonth() + 1;
    const aniversariantesMes = db.select('clientes')
      .filter(c => {
        if (!c.data_nascimento) return false;
        const m = String(c.data_nascimento).match(/^\d{4}-(\d{2})-(\d{2})/);
        if (!m) return false;
        return Number(m[1]) === mesCorrente;
      })
      .map(c => {
        const m = String(c.data_nascimento).match(/^\d{4}-(\d{2})-(\d{2})/);
        return {
          id: c.id,
          nome: c.nome,
          telefone: c.telefone || '',
          dia: Number(m[2]),
          mes: Number(m[1])
        };
      })
      .sort((a, b) => a.dia - b.dia);

    res.json({
      vendas_hoje: { qtd: vendasHoje.length, valor: vendasHoje.reduce((s, v) => s + v.total, 0), taxas: taxasHoje },
      vendas_semana: { qtd: vendasSemana.length, valor: vendasSemana.reduce((s, v) => s + v.total, 0), taxas: taxasSemana },
      vendas_mes: { qtd: vendasMes.length, valor: vendasMes.reduce((s, v) => s + v.total, 0), taxas: taxasMes },
      por_pagamento: Object.values(porPag),
      top_produtos: topProdFinal,
      estoque_baixo: estoqueBaixo,
      ticket_medio: ticketMedio,
      grafico_7dias: grafico7dias,
      aniversariantes_mes: aniversariantesMes,
      aviso_backup: avisoBackup()
    });
    } catch (err) {
      // Captura qualquer erro inesperado (dado corrompido, divisão por zero, etc.)
      // pra devolver mensagem útil no frontend em vez de o handler crashar
      // silenciosamente. Stack vai pro console do main process.
      console.error('[/relatorios/dashboard] erro:', err);
      res.status(500).json({ error: `Falha ao montar dashboard: ${err.message}` });
    }
  });

  router.get('/relatorios/vendas', requireManager, dateGuard, (req, res) => {
    const { inicio, fim, forma_pagamento, status } = req.query;
    let vendas = db.select('vendas');
    const clientes = db.select('clientes');
    const usuarios = db.select('usuarios');

    // Filtro de status:
    //   undefined / 'finalizada' → só vendas finalizadas (default — caso comum:
    //     "vendas por período" não inclui canceladas).
    //   'cancelada' → canceladas e devolvidas (relatório de canceladas).
    //   'todas' → escape hatch (sem filtro).
    // Mudança de default: callers anteriores que chamavam sem status viam tudo.
    // Hoje só Relatorios.jsx consome; revisado.
    const statusFilter = status || 'finalizada';
    if (statusFilter === 'finalizada') {
      vendas = vendas.filter(v => v.status === 'finalizada');
    } else if (statusFilter === 'cancelada') {
      vendas = vendas.filter(v => v.status === 'cancelada' || v.status === 'devolvida');
    }
    // 'todas' → sem filtro

    if (inicio) vendas = vendas.filter(v => v.data >= inicio);
    if (fim) vendas = vendas.filter(v => dateBetween(v.data, inicio || v.data, fim));
    if (forma_pagamento) vendas = vendas.filter(v => v.forma_pagamento === forma_pagamento);

    vendas.sort((a, b) => new Date(b.data) - new Date(a.data));

    const result = vendas.map(v => ({
      ...v,
      cliente_nome: (clientes.find(c => c.id === v.cliente_id) || {}).nome || null,
      usuario_nome: (usuarios.find(u => u.id === v.usuario_id) || {}).nome || '',
      vendedor_nome: v.vendedor_id ? ((usuarios.find(u => u.id === v.vendedor_id) || {}).nome || '') : ''
    }));

    const totalGeral = result.reduce((s, v) => s + v.total, 0);
    res.json({ vendas: result, resumo: { total_geral: totalGeral, qtd: result.length } });
  });

  router.get('/relatorios/produtos', requireManager, dateGuard, (req, res) => {
    const { tipo, inicio, fim } = req.query;
    const produtos = db.select('produtos');
    const categorias = db.select('categorias');
    const vendaItens = db.select('venda_itens');
    const vendas = db.select('vendas').filter(v => v.status !== 'cancelada' && v.status !== 'devolvida');

    if (tipo === 'mais-vendidos') {
      const filteredVendas = (inicio && fim) ? vendas.filter(v => dateBetween(v.data, inicio, fim)) : vendas;
      const vendaIds = new Set(filteredVendas.map(v => v.id));
      const prodMap = {};
      vendaItens.forEach(vi => {
        if (!vendaIds.has(vi.venda_id)) return;
        if (!prodMap[vi.produto_id]) prodMap[vi.produto_id] = { qtd_vendida: 0, total: 0 };
        prodMap[vi.produto_id].qtd_vendida += vi.quantidade;
        prodMap[vi.produto_id].total += vi.quantidade * vi.preco_unitario;
      });
      const result = Object.entries(prodMap).map(([id, data]) => {
        const p = produtos.find(pr => pr.id === Number(id));
        const c = p ? categorias.find(cat => cat.id === p.categoria_id) : null;
        return { nome: p ? p.nome : '', categoria: c ? c.nome : '', ...data };
      }).sort((a, b) => b.qtd_vendida - a.qtd_vendida).slice(0, 20);
      res.json(result);
    } else if (tipo === 'estoque-valor') {
      const estoque = db.select('estoque');
      const result = {};
      estoque.forEach(e => {
        if (!result[e.produto_id]) result[e.produto_id] = { qtd_total: 0 };
        result[e.produto_id].qtd_total += e.quantidade;
      });
      const final = Object.entries(result).map(([id, data]) => {
        const p = produtos.find(pr => pr.id === Number(id));
        const c = p ? categorias.find(cat => cat.id === p.categoria_id) : null;
        return {
          nome: p ? p.nome : '',
          categoria: c ? c.nome : '',
          qtd_total: data.qtd_total,
          valor_venda: data.qtd_total * (p ? p.preco_venda : 0),
          valor_custo: data.qtd_total * (p ? p.preco_custo : 0)
        };
      }).sort((a, b) => b.valor_venda - a.valor_venda);
      res.json(final);
    } else if (tipo === 'por-vendedor') {
      const usuarios = db.select('usuarios');
      const filteredVendas = (inicio && fim) ? vendas.filter(v => dateBetween(v.data, inicio, fim)) : vendas;
      const vendedorMap = {};
      filteredVendas.forEach(v => {
        const uid = v.vendedor_id || v.usuario_id || 'sem-vendedor';
        if (!vendedorMap[uid]) vendedorMap[uid] = { usuario_id: uid, nome: '', qtd_vendas: 0, total: 0 };
        vendedorMap[uid].qtd_vendas++;
        vendedorMap[uid].total += v.total;
      });
      const result = Object.values(vendedorMap).map(v => {
        const u = usuarios.find(usr => usr.id === v.usuario_id);
        v.nome = u ? u.nome : 'Sem vendedor';
        return v;
      }).sort((a, b) => b.total - a.total);
      res.json(result);
    } else {
      res.json([]);
    }
  });

  // Fechamento de Caixa
  router.get('/relatorios/fechamento', requireOperador, dateGuard, (req, res) => {
    const { data, data_inicio, data_fim } = req.query;

    let inicio, fim;
    if (data_inicio && data_fim) {
      inicio = data_inicio;
      fim = data_fim;
    } else {
      const d = data || localDateString();
      inicio = d;
      fim = d;
    }

    const inRange = (dateStr) => {
      if (!dateStr) return false;
      const d = dateStr.split('T')[0];
      return d >= inicio && d <= fim;
    };

    const vendas = db.select('vendas').filter(v =>
      inRange(v.data) && v.status !== 'cancelada' && v.status !== 'devolvida'
    );
    const despesas = db.select('despesas').filter(d => inRange(d.data));

    const devolucoesPeriodo = db.select('trocas').filter(t =>
      t.tipo === 'devolucao' && t.status === 'concluida' && inRange(t.concluida_em)
    );
    const totalDevolucoes = devolucoesPeriodo.reduce((s, t) => s + (t.valor_devolvido || 0), 0);
    const usuarios = db.select('usuarios');
    const formasPagamento = db.select('formas_pagamento');

    // Agrupa pelas formas cadastradas MAIS as que aparecem nas vendas do
    // período — uma forma renomeada/excluída não pode sumir do detalhamento
    // (a soma das formas tem de fechar com total_vendas).
    // Pagamento misto entra em cada forma com a sua parte.
    const pagPorVenda = indexarPagamentos(db);
    const partesPeriodo = vendas.flatMap(v => pagamentosDaVenda(db, v, pagPorVenda));
    const nomesFormas = [...new Set([
      ...formasPagamento.map(fp => fp.nome),
      ...partesPeriodo.map(p => p.forma_pagamento).filter(Boolean)
    ])];
    const porPagamento = nomesFormas.map(nome => {
      const partes = partesPeriodo.filter(p => p.forma_pagamento === nome);
      return {
        nome,
        qtd: partes.length,
        total: partes.reduce((s, p) => s + Number(p.valor), 0)
      };
    });

    const totalVendas = vendas.reduce((s, v) => s + Number(v.total), 0);
    const totalDespesas = despesas.reduce((s, d) => s + Number(d.valor), 0);
    const totalTaxasCartao = vendas.reduce((s, v) => s + Number(v.valor_taxa_cartao || 0), 0);
    // "Dinheiro em Caixa" = total bruto de vendas finalizadas (qualquer forma:
    // dinheiro, cartão, pix, fiado). Antes filtrava só forma_pagamento contendo
    // "dinheiro", mas a regra de negócio é exibir o total que entrou em caixa
    // por todas as vendas. Devoluções/cancelamentos já estão fora de `vendas`.
    const dinheiroEmCaixa = totalVendas;
    const ticketMedio = vendas.length > 0 ? totalVendas / vendas.length : 0;
    const liquidoFinal = totalVendas - totalDespesas - totalDevolucoes - totalTaxasCartao;

    const porUsuario = {};
    vendas.forEach(v => {
      const uid = v.usuario_id || 'sem';
      if (!porUsuario[uid]) {
        const u = uid !== 'sem' ? usuarios.find(u => u.id === Number(uid)) : null;
        porUsuario[uid] = { usuario_id: uid, nome: u ? u.nome : 'Desconhecido', qtd: 0, total: 0 };
      }
      porUsuario[uid].qtd++;
      porUsuario[uid].total += Number(v.total);
    });

    res.json({
      data: inicio === fim ? inicio : `${inicio} a ${fim}`,
      data_inicio: inicio,
      data_fim: fim,
      vendas: vendas.length,
      total_vendas: totalVendas,
      total_despesas: totalDespesas,
      total_devolucoes: totalDevolucoes,
      total_taxas_cartao: totalTaxasCartao,
      devolucoes_qtd: devolucoesPeriodo.length,
      liquido: liquidoFinal,
      dinheiro_em_caixa: dinheiroEmCaixa,
      ticket_medio: ticketMedio,
      por_pagamento: porPagamento,
      por_usuario: Object.values(porUsuario).sort((a, b) => b.total - a.total),
      vendas_detalhes: vendas.map(v => ({
        id: v.id,
        data: v.data,
        cliente: v.cliente_id || null,
        usuario_nome: (usuarios.find(u => u.id === v.usuario_id) || {}).nome || '',
        forma_pagamento: v.forma_pagamento,
        parcelas: v.parcelas || null,
        total: v.total,
        taxa_cartao_pct: Number(v.taxa_cartao_pct || 0),
        valor_taxa_cartao: Number(v.valor_taxa_cartao || 0),
        valor_liquido: Number(v.valor_liquido != null ? v.valor_liquido : v.total)
      }))
    });
  });

  // Relatório de comissões por vendedor
  router.get('/relatorios/comissoes', requireManager, dateGuard, (req, res) => {
    const { data_inicio, data_fim } = req.query;
    const inRange = (dateStr) => {
      if (!dateStr) return false;
      const d = dateStr.split('T')[0];
      return (!data_inicio || d >= data_inicio) && (!data_fim || d <= data_fim);
    };

    const usuarios = db.select('usuarios');
    const vendas = db.select('vendas').filter(v => v.status !== 'cancelada' && inRange(v.data));

    const resultado = usuarios
      .filter(u => u.ativo && u.comissao > 0)
      .map(u => {
        const vendasVendedor = vendas.filter(v => {
          if (v.vendedor_id != null && v.vendedor_id !== '') return Number(v.vendedor_id) === u.id;
          return v.usuario_id === u.id;
        });
        // Comissão não incide sobre frete (migration 014): base = total − frete.
        const totalVendas = vendasVendedor.reduce((s, v) => s + (Number(v.total) - Number(v.frete || 0)), 0);
        const comissaoValor = totalVendas * (Number(u.comissao) / 100);
        return {
          usuario_id: u.id,
          nome: u.nome,
          cargo: u.cargo,
          comissao_pct: u.comissao,
          qtd_vendas: vendasVendedor.length,
          total_vendas: totalVendas,
          comissao_valor: comissaoValor
        };
      })
      .filter(r => r.qtd_vendas > 0)
      .sort((a, b) => b.comissao_valor - a.comissao_valor);

    res.json(resultado);
  });

  // Margem de lucro por produto (período)
  router.get('/relatorios/margem-lucro', requireManager, dateGuard, (req, res) => {
    const { data_inicio, data_fim } = req.query;
    const inRange = (iso) => {
      if (!iso) return false;
      const d = iso.split('T')[0];
      return (!data_inicio || d >= data_inicio) && (!data_fim || d <= data_fim);
    };
    const produtos = db.select('produtos');
    const vendas = db.select('vendas').filter(v => v.status !== 'cancelada' && inRange(v.data));
    const vendaIds = new Set(vendas.map(v => v.id));
    const itens = db.select('venda_itens').filter(i => vendaIds.has(i.venda_id));
    const fatorDesconto = new Map(vendas.map(v => {
      const sub = Number(v.subtotal) || 0;
      return [v.id, sub > 0 ? Math.max(0, 1 - (Number(v.desconto) || 0) / sub) : 1];
    }));

    const porProduto = {};
    itens.forEach(i => {
      const p = produtos.find(p => p.id === i.produto_id);
      if (!p) return;
      if (!porProduto[i.produto_id]) {
        porProduto[i.produto_id] = {
          produto_id: i.produto_id,
          nome: p.nome,
          qtd: 0, receita: 0, custo: 0
        };
      }
      const row = porProduto[i.produto_id];
      row.qtd += Number(i.quantidade) || 0;
      // Receita líquida do desconto da venda (à vista, interna, global ficam
      // em vendas.desconto, não no preço da linha): rateio proporcional.
      row.receita += (Number(i.preco_unitario) || 0) * (Number(i.quantidade) || 0) * (fatorDesconto.get(i.venda_id) ?? 1);
      row.custo += (Number(p.preco_custo) || 0) * (Number(i.quantidade) || 0);
    });
    const result = Object.values(porProduto).map(r => {
      const lucro = r.receita - r.custo;
      const margem_pct = r.receita > 0 ? (lucro / r.receita) * 100 : 0;
      return { ...r, lucro, margem_pct };
    }).sort((a, b) => b.lucro - a.lucro);
    res.json(result);
  });

  // Ranking de clientes por valor comprado
  router.get('/relatorios/ranking-clientes', requireManager, dateGuard, (req, res) => {
    const { data_inicio, data_fim } = req.query;
    const inRange = (iso) => {
      if (!iso) return false;
      const d = iso.split('T')[0];
      return (!data_inicio || d >= data_inicio) && (!data_fim || d <= data_fim);
    };
    const clientes = db.select('clientes');
    const vendas = db.select('vendas').filter(v => v.status !== 'cancelada' && v.cliente_id && inRange(v.data));

    const porCliente = {};
    vendas.forEach(v => {
      if (!porCliente[v.cliente_id]) {
        const c = clientes.find(cl => cl.id === v.cliente_id);
        porCliente[v.cliente_id] = {
          cliente_id: v.cliente_id,
          nome: c ? c.nome : 'Cliente removido',
          telefone: c ? c.telefone : '',
          qtd_compras: 0,
          total_gasto: 0,
          ultima_compra: null
        };
      }
      const row = porCliente[v.cliente_id];
      row.qtd_compras++;
      row.total_gasto += Number(v.total) || 0;
      if (!row.ultima_compra || v.data > row.ultima_compra) row.ultima_compra = v.data;
    });
    const result = Object.values(porCliente)
      .map(r => ({ ...r, ticket_medio: r.qtd_compras > 0 ? r.total_gasto / r.qtd_compras : 0 }))
      .sort((a, b) => b.total_gasto - a.total_gasto);
    res.json(result);
  });

  // Giro de estoque (vendas vs estoque atual)
  router.get('/relatorios/giro-estoque', requireManager, (req, res) => {
    const dias = Math.max(1, Number(req.query.dias) || 30);
    const limite = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
    const produtos = db.select('produtos').filter(p => p.ativo);
    const estoque = db.select('estoque');
    const vendas = db.select('vendas').filter(v => v.status !== 'cancelada' && v.data && v.data >= limite);
    const vendaIds = new Set(vendas.map(v => v.id));
    const itens = db.select('venda_itens').filter(i => vendaIds.has(i.venda_id));

    const vendidoPorProduto = {};
    itens.forEach(i => {
      vendidoPorProduto[i.produto_id] = (vendidoPorProduto[i.produto_id] || 0) + (Number(i.quantidade) || 0);
    });

    const result = produtos.map(p => {
      const estAtual = estoque.filter(e => e.produto_id === p.id).reduce((s, e) => s + (Number(e.quantidade) || 0), 0);
      const vendido = vendidoPorProduto[p.id] || 0;
      const media_diaria = vendido / dias;
      const dias_restantes = media_diaria > 0 ? estAtual / media_diaria : null;
      return {
        produto_id: p.id,
        nome: p.nome,
        estoque_atual: estAtual,
        vendido_periodo: vendido,
        media_diaria: Number(media_diaria.toFixed(2)),
        dias_restantes: dias_restantes === null ? null : Math.round(dias_restantes)
      };
    }).filter(r => r.vendido_periodo > 0 || r.estoque_atual > 0)
      .sort((a, b) => b.vendido_periodo - a.vendido_periodo);
    res.json({ dias, produtos: result });
  });

  // Comparativo mês atual vs mês anterior
  router.get('/relatorios/comparativo-mensal', requireManager, (req, res) => {
    const hoje = new Date();
    const anoAtual = hoje.getFullYear();
    const mesAtual = hoje.getMonth();
    const mesAnt = new Date(anoAtual, mesAtual - 1, 1);
    const prefAtual = `${anoAtual}-${String(mesAtual + 1).padStart(2, '0')}`;
    const prefAnt = `${mesAnt.getFullYear()}-${String(mesAnt.getMonth() + 1).padStart(2, '0')}`;

    const vendas = db.select('vendas').filter(v => v.status !== 'cancelada' && v.data);
    const agrega = (pref) => {
      const v = vendas.filter(x => x.data.startsWith(pref));
      const total = v.reduce((s, x) => s + (Number(x.total) || 0), 0);
      return { qtd: v.length, total, ticket_medio: v.length ? total / v.length : 0 };
    };
    const atual = agrega(prefAtual);
    const anterior = agrega(prefAnt);
    const variacao_pct = anterior.total > 0 ? ((atual.total - anterior.total) / anterior.total) * 100 : null;
    res.json({ mes_atual: prefAtual, mes_anterior: prefAnt, atual, anterior, variacao_pct });
  });

  // Saída de notas fiscais (NFC-e autorizadas) por período — filtro mensal na UI.
  // Data-base é a competência fiscal: quando a nota saiu (autorização), caindo
  // para emissão/criação se não houver. Só notas 'autorizada' (as que
  // efetivamente saíram); rejeitada/erro/cancelada ficam de fora.
  router.get('/relatorios/notas-fiscais', requireManager, dateGuard, (req, res) => {
    const { inicio, fim } = req.query;
    const vendas = db.select('vendas');
    const clientes = db.select('clientes');
    const usuarios = db.select('usuarios');

    // Competência da nota: dia (YYYY-MM-DD) da autorização/emissão/criação.
    const competenciaDe = (n) => {
      const ref = n.data_autorizacao || n.data_emissao || n.criado_em;
      return ref ? String(ref).split('T')[0] : null;
    };

    const notas = db.select('notas_fiscais')
      .filter(n => n.status === 'autorizada')
      .filter(n => {
        const dia = competenciaDe(n);
        if (!dia) return false;
        if (inicio && dia < inicio) return false;
        if (fim && !dateBetween(dia, inicio || dia, fim)) return false;
        return true;
      })
      .map(n => {
        const v = vendas.find(x => x.id === n.venda_id) || null;
        const c = v && v.cliente_id ? clientes.find(cl => cl.id === v.cliente_id) : null;
        const u = n.usuario_id ? usuarios.find(us => us.id === n.usuario_id) : null;
        const dia = competenciaDe(n);
        return {
          id: n.id,
          venda_id: n.venda_id,
          numero: n.numero,
          serie: n.serie,
          chave: n.chave || '',
          data: n.data_autorizacao || n.data_emissao || n.criado_em,
          competencia: dia,
          cliente_nome: c ? c.nome : null,
          usuario_nome: u ? u.nome : '',
          valor: v ? Number(v.total) || 0 : 0,
          status: n.status
        };
      })
      .sort((a, b) => (a.numero || 0) - (b.numero || 0));

    const valorTotal = notas.reduce((s, n) => s + n.valor, 0);
    res.json({ notas, resumo: { qtd: notas.length, valor_total: valorTotal } });
  });

  // Alertas de estoque mínimo
  router.get('/relatorios/estoque-minimo', (req, res) => {
    const estoque = db.select('estoque').filter(e => e.quantidade <= e.minimo);
    const produtos = db.select('produtos');
    const result = estoque.map(e => {
      const p = produtos.find(p => p.id === e.produto_id) || {};
      return {
        estoque_id: e.id,
        produto_id: e.produto_id,
        nome: p.nome || 'Produto removido',
        tamanho: e.tamanho,
        cor: e.cor,
        quantidade: e.quantidade,
        minimo: e.minimo
      };
    }).filter(e => e.nome !== 'Produto removido');
    res.json(result);
  });

  return router;
};
