import { useEffect, useMemo, useState } from 'react';
const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const formatMesAno = (mesAno) => {
  const [ano, mes] = mesAno.split('-');
  const indiceMes = Math.max(0, Math.min(11, Number(mes) - 1));
  return `${MESES[indiceMes]}/${ano}`;
};
function custoTotalProduto(produto) {
  if (!produto) return 0;
  const custo = Number(produto.preco_custo || 0);
  const taxaImportPct = Number(produto.taxa_import_pct || 0);
  const frete = Number(produto.frete || 0);
  return custo + (custo * taxaImportPct) / 100 + frete;
}
function precoVendaProduto(produto) {
  return produto ? Number(produto.preco_venda || 0) : 0;
}
export default function ControleCaixa() {
  const [tab, setTab] = useState('estoque_total');
  const [estoque, setEstoque] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [vendas, setVendas] = useState([]);
  const [vendaItens, setVendaItens] = useState([]);
  const [despesas, setDespesas] = useState([]);
  const [trocas, setTrocas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtroMesCaixa, setFiltroMesCaixa] = useState('todos');
  const [filtroMesFaturamento, setFiltroMesFaturamento] = useState('todos');
  const [erroCarga, setErroCarga] = useState(null);
  useEffect(() => {
    Promise.all([
      window.api.get('/api/estoque'),
      window.api.get('/api/produtos'),
      window.api.get('/api/vendas'),
      window.api.get('/api/venda-itens'),
      window.api.get('/api/despesas'),
      window.api.get('/api/trocas'),
    ])
      .then(([estoqueRes, produtosRes, vendasRes, vendaItensRes, despesasRes, trocasRes]) => {
        setEstoque(estoqueRes);
        setProdutos(produtosRes);
        setVendas(vendasRes);
        setVendaItens(vendaItensRes);
        setDespesas(despesasRes);
        setTrocas(trocasRes);
        setLoading(false);
      })
      .catch((err) => {
        setErroCarga(err?.message || 'Falha ao carregar os dados');
        setLoading(false);
      });
  }, []);
  const formatarMoeda = (valor) =>
    `R$ ${Number(valor || 0)
      .toFixed(2)
      .replace('.', ',')
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
  const formatarPercentual = (valor) => `${Number(valor || 0).toFixed(1)}%`;
  const produtoMap = {};
  produtos.forEach((produto) => {
    produtoMap[produto.id] = produto;
  });
  const rows = estoque
    .filter((item) => item.quantidade > 0)
    .map((item) => {
      const produto = produtoMap[item.produto_id] || {};
      const custoUnitario = custoTotalProduto(produto);
      const precoUnitario = precoVendaProduto(produto);
      const quantidade = Number(item.quantidade || 0);
      const custoTotalItem = custoUnitario * quantidade;
      const vendaTotalItem = precoUnitario * quantidade;
      const lucroItem = vendaTotalItem - custoTotalItem;
      const margemItem = vendaTotalItem > 0 ? (lucroItem / vendaTotalItem) * 100 : 0;
      return {
        ...item,
        preco_custo: custoUnitario,
        preco_venda: precoUnitario,
        totalCusto: custoTotalItem,
        totalVenda: vendaTotalItem,
        lucro: lucroItem,
        margem: margemItem,
      };
    });
  const estTotalCusto = rows.reduce((acc, item) => acc + item.totalCusto, 0);
  const estTotalVenda = rows.reduce((acc, item) => acc + item.totalVenda, 0);
  const estTotalLucro = rows.reduce((acc, item) => acc + item.lucro, 0);
  const estMargemGeral = estTotalVenda > 0 ? (estTotalLucro / estTotalVenda) * 100 : 0;
  const estTotalItens = rows.reduce((acc, item) => acc + item.quantidade, 0);
  const vendasFinalizadas = vendas.filter((venda) => venda.status === 'finalizada');
  const vendasCanceladas = vendas.filter((venda) => venda.status === 'cancelada');
  const receitaRealizada = vendasFinalizadas.reduce((acc, venda) => acc + Number(venda.total || 0), 0);
  const totalDescontos = vendasFinalizadas.reduce((acc, venda) => acc + Number(venda.desconto || 0), 0);
  const ticketMedio = vendasFinalizadas.length > 0 ? receitaRealizada / vendasFinalizadas.length : 0;
  const trocasPendentes = trocas.filter((troca) => troca.status === 'pendente');
  trocas.filter((troca) => troca.status === 'concluida');
  const mesesDisponiveis = useMemo(() => {
    const meses = new Set();
    vendasFinalizadas.forEach((venda) => {
      if (venda.data) {
        meses.add(String(venda.data).slice(0, 7));
      }
    });
    despesas.forEach((despesa) => {
      if (despesa.data) {
        meses.add(String(despesa.data).slice(0, 7));
      }
    });
    return Array.from(meses).filter(Boolean).sort().reverse();
  }, [vendasFinalizadas, despesas]);
  const dataNoMesCaixa = (data) => filtroMesCaixa === 'todos' || (data || '').startsWith(filtroMesCaixa);
  const vendasPeriodo = vendasFinalizadas.filter((venda) => dataNoMesCaixa(venda.data));
  const despesasPeriodo = despesas.filter((despesa) => dataNoMesCaixa(despesa.data));
  const receitaPeriodo = vendasPeriodo.reduce((acc, venda) => acc + Number(venda.total || 0), 0);
  const descontosPeriodo = vendasPeriodo.reduce((acc, venda) => acc + Number(venda.desconto || 0), 0);
  const totalDespesas = despesasPeriodo.reduce((acc, despesa) => acc + Number(despesa.valor || 0), 0);
  const taxasCartao = vendasPeriodo.reduce((acc, venda) => acc + Number(venda.valor_taxa_cartao || 0), 0);
  const idsVendasPeriodo = new Set(vendasPeriodo.map((venda) => venda.id));
  const cpv = vendaItens
    .filter((vendaItem) => idsVendasPeriodo.has(vendaItem.venda_id))
    .reduce((acc, vendaItem) => {
      const produtoItem = produtoMap[vendaItem.produto_id];
      return acc + custoTotalProduto(produtoItem) * Number(vendaItem.quantidade || 0);
    }, 0);
  const lucroBruto = receitaPeriodo - taxasCartao - cpv;
  const saldoCaixa = lucroBruto - totalDespesas;
  const despesasPorCat = {};
  despesasPeriodo.forEach((despesa) => {
    const categoria = despesa.categoria_nome || 'Sem categoria';
    if (!despesasPorCat[categoria]) {
      despesasPorCat[categoria] = 0;
    }
    despesasPorCat[categoria] += Number(despesa.valor || 0);
  });
  const dataNoMesFaturamento = (data) =>
    filtroMesFaturamento === 'todos' || (data || '').startsWith(filtroMesFaturamento);
  const vendasFaturamento = vendasFinalizadas.filter((venda) => dataNoMesFaturamento(venda.data));
  new Set(vendasFaturamento.map((venda) => venda.id));
  const totalFaturado = vendasFaturamento.reduce((acc, venda) => acc + Number(venda.total || 0), 0);
  const taxasFaturamento = vendasFaturamento.reduce(
    (acc, venda) => acc + Number(venda.valor_taxa_cartao || 0),
    0,
  );
  const liquidoFaturamento = totalFaturado - taxasFaturamento;
  const taxaCartaoFaturamento = taxasFaturamento;
  const descontosFaturamento = vendasFaturamento.reduce((acc, venda) => acc + Number(venda.desconto || 0), 0);
  const ticketMedioFaturamento = vendasFaturamento.length > 0 ? totalFaturado / vendasFaturamento.length : 0;
  const vendasFaturamentoOrdenadas = vendas
    .filter((venda) => dataNoMesFaturamento(venda.data))
    .sort((vendaA, vendaB) => new Date(vendaB.data) - new Date(vendaA.data));
  if (erroCarga)
    return (
      <div
        style={{
          padding: 32,
          color: 'var(--danger)',
        }}
      >
        Não foi possível carregar o Controle de Caixa: {erroCarga}
      </div>
    );
  if (loading)
    return (
      <div
        style={{
          padding: 32,
        }}
      >
        Carregando...
      </div>
    );
  const tabStyle = (aba) => ({
    padding: '10px 20px',
    background: tab === aba ? 'var(--accent)' : 'transparent',
    color: tab === aba ? 'white' : 'var(--text-secondary)',
    border: '1px solid var(--border)',
    borderBottom: tab === aba ? '1px solid var(--accent)' : '1px solid var(--border)',
    borderRadius: tab === aba ? '8px 8px 0 0' : 0,
    cursor: 'pointer',
    fontSize: 14,
    marginBottom: -1,
    position: 'relative',
  });
  return (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Controle de Caixa
      </h1>
      <div
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 24,
          borderBottom: '1px solid var(--border)',
          paddingBottom: 0,
          flexWrap: 'wrap',
        }}
      >
        <button style={tabStyle('estoque_total')} onClick={() => setTab('estoque_total')}>
          Estoque Total
        </button>
        <button style={tabStyle('estoque_atual')} onClick={() => setTab('estoque_atual')}>
          Controle de Vendas
        </button>
        <button style={tabStyle('receita_despesas')} onClick={() => setTab('receita_despesas')}>
          Receita x Despesas
        </button>
        <button style={tabStyle('faturamento')} onClick={() => setTab('faturamento')}>
          Faturamento
        </button>
      </div>
      {tab === 'estoque_total' && (
        <div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Total de Itens em Estoque
              </div>
              <div
                style={{
                  fontSize: 32,
                  fontWeight: 700,
                }}
              >
                {estTotalItens}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {rows.length} SKUs
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Custo + taxa de importação + frete"
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Capital Investido
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--warning)',
                }}
              >
                {formatarMoeda(estTotalCusto)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Custo + taxa import + frete
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Venda menos taxa de venda — receita líquida prevista"
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Receita Líquida Prevista
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--accent)',
                }}
              >
                {formatarMoeda(estTotalVenda)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Já descontada a taxa de venda
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Receita líquida menos custo total real"
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Lucro Líquido Previsto
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--success)',
                }}
              >
                {formatarMoeda(estTotalLucro)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Margem geral: {formatarPercentual(estMargemGeral)}
              </div>
            </div>
          </div>
          <div className="card">
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Detalhamento por Item de Estoque
            </h3>
            <div
              style={{
                maxHeight: 'calc(100vh - 420px)',
                minHeight: 480,
                overflowY: 'auto',
              }}
            >
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Tamanho / Cor</th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Qtd
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                      title="Custo + taxa import + frete"
                    >
                      Custo Real
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                      title="Venda menos taxa de venda"
                    >
                      Venda Líquida
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Total Custo
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Receita Líquida
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Lucro Previsto
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Margem
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr key={item.id}>
                      <td>{item.produto_nome}</td>
                      <td
                        style={{
                          color: 'var(--text-secondary)',
                          fontSize: 13,
                        }}
                      >
                        {item.tamanho || '-'} / {item.cor || '-'}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                        }}
                      >
                        {item.quantidade}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                        }}
                      >
                        {formatarMoeda(item.preco_custo)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                        }}
                      >
                        {formatarMoeda(item.preco_venda)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--warning)',
                        }}
                      >
                        {formatarMoeda(item.totalCusto)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--accent)',
                        }}
                      >
                        {formatarMoeda(item.totalVenda)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: item.lucro >= 0 ? 'var(--success)' : 'var(--danger)',
                          fontWeight: 600,
                        }}
                      >
                        {formatarMoeda(item.lucro)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: item.margem >= 0 ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {formatarPercentual(item.margem)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr
                    style={{
                      fontWeight: 700,
                      borderTop: '2px solid var(--border)',
                    }}
                  >
                    <td colSpan={5}>TOTAL</td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--warning)',
                      }}
                    >
                      {formatarMoeda(estTotalCusto)}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--accent)',
                      }}
                    >
                      {formatarMoeda(estTotalVenda)}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--success)',
                      }}
                    >
                      {formatarMoeda(estTotalLucro)}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--success)',
                      }}
                    >
                      {formatarPercentual(estMargemGeral)}
                    </td>
                  </tr>
                </tfoot>
              </table>
              {rows.length === 0 && (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 32,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhum item em estoque
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {tab === 'estoque_atual' && (
        <div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Total de Vendas
              </div>
              <div
                style={{
                  fontSize: 32,
                  fontWeight: 700,
                  color: 'var(--accent)',
                }}
              >
                {vendasFinalizadas.length}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {vendasCanceladas.length} cancelada(s)
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Receita Realizada
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--success)',
                }}
              >
                {formatarMoeda(receitaRealizada)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Vendas finalizadas
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Ticket Médio
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--warning)',
                }}
              >
                {formatarMoeda(ticketMedio)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Por venda finalizada
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Descontos Concedidos
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--danger)',
                }}
              >
                {formatarMoeda(totalDescontos)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Total em descontos
              </div>
            </div>
          </div>
          <div
            className="card"
            style={{
              marginBottom: 16,
            }}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Detalhamento de Vendas
            </h3>
            <div
              style={{
                maxHeight: 260,
                overflowY: 'auto',
              }}
            >
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data</th>
                    <th>Cliente</th>
                    <th>Pagamento</th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Desconto
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Total
                    </th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...vendas]
                    .sort((vendaA, vendaB) => new Date(vendaB.data) - new Date(vendaA.data))
                    .map((venda) => (
                      <tr key={venda.id}>
                        <td
                          style={{
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                        >
                          #{venda.id}
                        </td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {new Date(venda.data).toLocaleString('pt-BR')}
                        </td>
                        <td>{venda.cliente_nome || '-'}</td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {venda.forma_pagamento || '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            color: 'var(--danger)',
                            fontSize: 12,
                          }}
                        >
                          {Number(venda.desconto || 0) > 0 ? formatarMoeda(venda.desconto) : '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 600,
                            color: 'var(--success)',
                          }}
                        >
                          {formatarMoeda(venda.total)}
                        </td>
                        <td>
                          {venda.status === 'finalizada' && (
                            <span className="badge badge-success">Finalizada</span>
                          )}
                          {venda.status === 'cancelada' && (
                            <span className="badge badge-danger">Cancelada</span>
                          )}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {vendas.length === 0 && (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma venda registrada
                </p>
              )}
            </div>
          </div>
          <div className="card">
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Trocas e Devoluções
              {trocasPendentes.length > 0 && (
                <span
                  className="badge badge-warning"
                  style={{
                    marginLeft: 10,
                  }}
                >
                  {trocasPendentes.length} pendente(s)
                </span>
              )}
            </h3>
            <div
              style={{
                maxHeight: 200,
                overflowY: 'auto',
              }}
            >
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data</th>
                    <th>Tipo</th>
                    <th>Motivo</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {trocas.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        style={{
                          textAlign: 'center',
                          padding: 20,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        Nenhuma troca ou devolução
                      </td>
                    </tr>
                  ) : (
                    [...trocas]
                      .sort((trocaA, trocaB) => new Date(trocaB.criado_em) - new Date(trocaA.criado_em))
                      .map((troca) => (
                        <tr key={troca.id}>
                          <td
                            style={{
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            #{troca.id}
                          </td>
                          <td
                            style={{
                              fontSize: 12,
                            }}
                          >
                            {troca.criado_em ? new Date(troca.criado_em).toLocaleString('pt-BR') : '-'}
                          </td>
                          <td>
                            {troca.tipo === 'troca' ? (
                              <span
                                className="badge"
                                style={{
                                  background: '#9b59b6',
                                  color: 'white',
                                }}
                              >
                                Troca
                              </span>
                            ) : (
                              <span className="badge badge-danger">Devolução</span>
                            )}
                          </td>
                          <td
                            style={{
                              fontSize: 13,
                            }}
                          >
                            {troca.motivo}
                          </td>
                          <td>
                            {troca.status === 'pendente' && (
                              <span className="badge badge-warning">Pendente</span>
                            )}
                            {troca.status === 'concluida' && (
                              <span className="badge badge-success">Concluída</span>
                            )}
                            {troca.status === 'recusada' && (
                              <span className="badge badge-danger">Recusada</span>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {tab === 'receita_despesas' && (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
              flexWrap: 'wrap',
            }}
          >
            <label
              style={{
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              Período:
            </label>
            <select
              value={filtroMesCaixa}
              onChange={(evt) => setFiltroMesCaixa(evt.target.value)}
              style={{
                padding: '6px 10px',
                fontSize: 14,
                minWidth: 200,
              }}
            >
              <option value="todos">Todos os meses</option>
              {mesesDisponiveis.map((mes) => (
                <option key={mes} value={mes}>
                  {formatMesAno(mes)}
                </option>
              ))}
            </select>
            {filtroMesCaixa !== 'todos' && (
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 12px',
                  fontSize: 12,
                }}
                onClick={() => setFiltroMesCaixa('todos')}
              >
                Limpar filtro
              </button>
            )}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 16,
              marginBottom: 16,
            }}
          >
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Receita Realizada
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'var(--success)',
                }}
              >
                {formatarMoeda(receitaPeriodo)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {vendasPeriodo.length} vendas finalizadas
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Custo dos Produtos Vendidos = soma de (custo + import + frete) × qtd vendida. Usa custo atual do produto."
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                CPV
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'var(--warning)',
                }}
              >
                {formatarMoeda(cpv)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Custo dos produtos vendidos
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Taxas de Cartão
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'var(--warning)',
                }}
              >
                {formatarMoeda(taxasCartao)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {receitaPeriodo > 0
                  ? `${formatarPercentual((taxasCartao / receitaPeriodo) * 100)} da receita`
                  : 'Sobre cartão'}
              </div>
            </div>
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Receita − CPV − Taxa de cartão. Antes das despesas operacionais."
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Lucro Bruto
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: lucroBruto >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {formatarMoeda(lucroBruto)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Receita − CPV − taxa cartão
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Total de Despesas
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: 'var(--danger)',
                }}
              >
                {formatarMoeda(totalDespesas)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {despesasPeriodo.length} despesa(s) registrada(s)
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Lucro bruto − despesas operacionais"
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Saldo do Caixa
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: saldoCaixa >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {formatarMoeda(saldoCaixa)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Lucro bruto − despesas
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Margem Líquida
              </div>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  color: saldoCaixa >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {receitaPeriodo > 0 ? formatarPercentual((saldoCaixa / receitaPeriodo) * 100) : '—'}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Saldo / receita
              </div>
            </div>
          </div>
          {receitaPeriodo > 0 && (
            <div
              className="card"
              style={{
                marginBottom: 16,
              }}
            >
              <h3
                style={{
                  marginBottom: 12,
                }}
              >
                Distribuição do Caixa
              </h3>
              <div
                style={{
                  marginBottom: 8,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 12,
                    marginBottom: 4,
                    flexWrap: 'wrap',
                    gap: 8,
                  }}
                >
                  <span
                    style={{
                      color: 'var(--warning)',
                    }}
                  >
                    CPV {formatarPercentual((cpv / receitaPeriodo) * 100)}
                  </span>
                  <span
                    style={{
                      color: 'var(--warning)',
                    }}
                  >
                    Taxas {formatarPercentual((taxasCartao / receitaPeriodo) * 100)}
                  </span>
                  <span
                    style={{
                      color: 'var(--danger)',
                    }}
                  >
                    Despesas {formatarPercentual((totalDespesas / receitaPeriodo) * 100)}
                  </span>
                  <span
                    style={{
                      color: 'var(--success)',
                    }}
                  >
                    Saldo {formatarPercentual(Math.max(0, (saldoCaixa / receitaPeriodo) * 100))}
                  </span>
                </div>
                <div
                  style={{
                    height: 20,
                    background: 'var(--border)',
                    borderRadius: 4,
                    overflow: 'hidden',
                    display: 'flex',
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, (cpv / receitaPeriodo) * 100)}%`,
                      background: 'var(--warning)',
                      transition: 'width 0.4s',
                      opacity: 0.6,
                    }}
                  />
                  <div
                    style={{
                      width: `${Math.min(100, (taxasCartao / receitaPeriodo) * 100)}%`,
                      background: 'var(--warning)',
                      transition: 'width 0.4s',
                    }}
                  />
                  <div
                    style={{
                      width: `${Math.min(100, (totalDespesas / receitaPeriodo) * 100)}%`,
                      background: 'var(--danger)',
                      transition: 'width 0.4s',
                    }}
                  />
                  <div
                    style={{
                      flex: 1,
                      background: 'var(--success)',
                      opacity: 0.7,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 16,
            }}
          >
            <div className="card">
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Despesas por Categoria
              </h3>
              <div
                style={{
                  maxHeight: 280,
                  overflowY: 'auto',
                }}
              >
                <table>
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      <th
                        style={{
                          textAlign: 'right',
                        }}
                      >
                        Total
                      </th>
                      <th
                        style={{
                          textAlign: 'right',
                        }}
                      >
                        % Receita
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(despesasPorCat)
                      .sort((entradaA, entradaB) => entradaB[1] - entradaA[1])
                      .map(([categoria, valor]) => (
                        <tr key={categoria}>
                          <td>{categoria}</td>
                          <td
                            style={{
                              textAlign: 'right',
                              color: 'var(--danger)',
                              fontWeight: 600,
                            }}
                          >
                            {formatarMoeda(valor)}
                          </td>
                          <td
                            style={{
                              textAlign: 'right',
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {receitaPeriodo > 0 ? formatarPercentual((valor / receitaPeriodo) * 100) : '—'}
                          </td>
                        </tr>
                      ))}
                    {despesasPeriodo.length === 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          style={{
                            textAlign: 'center',
                            padding: 20,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          Nenhuma despesa
                        </td>
                      </tr>
                    )}
                  </tbody>
                  {despesasPeriodo.length > 0 && (
                    <tfoot>
                      <tr
                        style={{
                          fontWeight: 700,
                          borderTop: '2px solid var(--border)',
                        }}
                      >
                        <td>TOTAL</td>
                        <td
                          style={{
                            textAlign: 'right',
                            color: 'var(--danger)',
                          }}
                        >
                          {formatarMoeda(totalDespesas)}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                        >
                          {receitaPeriodo > 0
                            ? formatarPercentual((totalDespesas / receitaPeriodo) * 100)
                            : '—'}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
            <div className="card">
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Resumo Financeiro
              </h3>
              <table>
                <tbody>
                  <tr>
                    <td
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      Receita Bruta
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        fontWeight: 600,
                        color: 'var(--success)',
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {formatarMoeda(receitaPeriodo)}
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                        color: 'var(--warning)',
                      }}
                      title="Custo dos produtos vendidos (custo + import + frete)"
                    >
                      ( − ) CPV
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--warning)',
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {formatarMoeda(cpv)}
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                        color: 'var(--warning)',
                      }}
                    >
                      ( − ) Taxas de Cartão
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--warning)',
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {formatarMoeda(taxasCartao)}
                    </td>
                  </tr>
                  <tr
                    style={{
                      fontWeight: 600,
                    }}
                  >
                    <td
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      Lucro Bruto
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                        color: lucroBruto >= 0 ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {formatarMoeda(lucroBruto)}
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                        color: 'var(--danger)',
                      }}
                    >
                      ( − ) Total de Despesas
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--danger)',
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {formatarMoeda(totalDespesas)}
                    </td>
                  </tr>
                  <tr>
                    <td
                      style={{
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                      title="Não entram no saldo, apenas informativo"
                    >
                      Descontos concedidos
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        padding: '10px 8px',
                        borderBottom: '1px solid var(--border)',
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {formatarMoeda(descontosPeriodo)}
                    </td>
                  </tr>
                  <tr
                    style={{
                      fontWeight: 700,
                      fontSize: 15,
                    }}
                  >
                    <td
                      style={{
                        padding: '12px 8px',
                      }}
                    >
                      Saldo Líquido do Caixa
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        padding: '12px 8px',
                        color: saldoCaixa >= 0 ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {formatarMoeda(saldoCaixa)}
                    </td>
                  </tr>
                </tbody>
              </table>
              <p
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                  marginTop: 12,
                }}
              >
                ℹ️ CPV usa o custo atual cadastrado no produto (não snapshot histórico). Mudanças posteriores
                em custo/frete/taxa retroagem.
              </p>
            </div>
          </div>
        </div>
      )}
      {tab === 'faturamento' && (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 16,
              flexWrap: 'wrap',
            }}
          >
            <label
              style={{
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              Período:
            </label>
            <select
              value={filtroMesFaturamento}
              onChange={(evt) => setFiltroMesFaturamento(evt.target.value)}
              style={{
                padding: '6px 10px',
                fontSize: 14,
                minWidth: 200,
              }}
            >
              <option value="todos">Todos os meses</option>
              {mesesDisponiveis.map((mes) => (
                <option key={mes} value={mes}>
                  {formatMesAno(mes)}
                </option>
              ))}
            </select>
            {filtroMesFaturamento !== 'todos' && (
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 12px',
                  fontSize: 12,
                }}
                onClick={() => setFiltroMesFaturamento('todos')}
              >
                Limpar filtro
              </button>
            )}
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: 16,
              marginBottom: 24,
            }}
          >
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Total Faturado
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--accent)',
                }}
              >
                {formatarMoeda(totalFaturado)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {vendasFaturamento.length} venda(s) finalizada(s)
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
              title="Faturado − taxa de cartão"
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Líquido após Taxas
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--success)',
                }}
              >
                {formatarMoeda(liquidoFaturamento)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Taxa cartão: {formatarMoeda(taxasFaturamento)}
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Ticket Médio
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--warning)',
                }}
              >
                {formatarMoeda(ticketMedioFaturamento)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Por venda finalizada
              </div>
            </div>
            <div
              className="card"
              style={{
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 6,
                }}
              >
                Descontos Concedidos
              </div>
              <div
                style={{
                  fontSize: 26,
                  fontWeight: 700,
                  color: 'var(--danger)',
                }}
              >
                {formatarMoeda(descontosFaturamento)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {totalFaturado > 0
                  ? `${formatarPercentual((descontosFaturamento / totalFaturado) * 100)} do faturado`
                  : '—'}
              </div>
            </div>
          </div>
          <div className="card">
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Detalhamento de Vendas
            </h3>
            <div
              style={{
                maxHeight: 'calc(100vh - 460px)',
                minHeight: 360,
                overflowY: 'auto',
              }}
            >
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data</th>
                    <th>Cliente</th>
                    <th>Vendedor</th>
                    <th>Pagamento</th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Parcelas
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Total
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Taxa
                    </th>
                    <th
                      style={{
                        textAlign: 'right',
                      }}
                    >
                      Líquido
                    </th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {vendasFaturamentoOrdenadas.map((venda) => {
                    const vendaInativa = venda.status === 'cancelada' || venda.status === 'devolvida';
                    const taxaCartao = Number(venda.valor_taxa_cartao || 0);
                    const liquido = Number(venda.total || 0) - taxaCartao;
                    const estiloLinha = vendaInativa
                      ? {
                          textDecoration: 'line-through',
                          opacity: 0.6,
                        }
                      : {};
                    return (
                      <tr key={venda.id} style={estiloLinha}>
                        <td
                          style={{
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                        >
                          #{venda.id}
                        </td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {new Date(venda.data).toLocaleString('pt-BR')}
                        </td>
                        <td>{venda.cliente_nome || '-'}</td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {venda.vendedor_nome || venda.usuario_nome || '-'}
                        </td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {venda.forma_pagamento || '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontSize: 12,
                          }}
                        >
                          {venda.parcelas || '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 600,
                          }}
                        >
                          {formatarMoeda(venda.total)}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontSize: 12,
                            color: 'var(--warning)',
                          }}
                          title={`Taxa cartão: ${formatarMoeda(taxaCartao)}`}
                        >
                          {taxaCartao > 0 ? formatarMoeda(taxaCartao) : '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 600,
                            color: 'var(--success)',
                          }}
                        >
                          {formatarMoeda(liquido)}
                        </td>
                        <td>
                          {venda.status === 'finalizada' && (
                            <span className="badge badge-success">Finalizada</span>
                          )}
                          {venda.status === 'cancelada' && (
                            <span className="badge badge-danger">Cancelada</span>
                          )}
                          {venda.status === 'devolvida' && (
                            <span
                              className="badge"
                              style={{
                                background: '#9b59b6',
                                color: 'white',
                              }}
                            >
                              Devolvida
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                {vendasFaturamento.length > 0 && (
                  <tfoot>
                    <tr
                      style={{
                        fontWeight: 700,
                        borderTop: '2px solid var(--border)',
                      }}
                    >
                      <td colSpan={6}>
                        TOTAL ({vendasFaturamento.length} venda{vendasFaturamento.length === 1 ? '' : 's'})
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--accent)',
                        }}
                      >
                        {formatarMoeda(totalFaturado)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--warning)',
                        }}
                      >
                        {formatarMoeda(taxaCartaoFaturamento)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--success)',
                        }}
                      >
                        {formatarMoeda(liquidoFaturamento)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
              {vendasFaturamentoOrdenadas.length === 0 && (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 32,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma venda no período selecionado
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
