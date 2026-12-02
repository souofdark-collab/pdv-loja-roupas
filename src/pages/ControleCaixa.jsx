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

const formatMesAno = (i) => {
  const [l, f] = i.split('-');
  const h = Math.max(0, Math.min(11, Number(f) - 1));
  return `${MESES[h]}/${l}`;
};

function custoTotalProduto(i) {
  if (!i) return 0;
  const l = Number(i.preco_custo || 0);
  const f = Number(i.taxa_import_pct || 0);
  const h = Number(i.frete || 0);
  return l + (l * f) / 100 + h;
}

function precoVendaProduto(i) {
  return i ? Number(i.preco_venda || 0) : 0;
}

export default function ControleCaixa() {
  const [i, l] = useState('estoque_total');
  const [f, h] = useState([]);
  const [y, p] = useState([]);
  const [j, g] = useState([]);
  const [m, a] = useState([]);
  const [s, d] = useState([]);
  const [u, v] = useState([]);
  const [w, _] = useState(true);
  const [P, k] = useState('todos');
  const [A, $] = useState('todos');
  useEffect(() => {
    Promise.all([
      window.api.get('/api/estoque'),
      window.api.get('/api/produtos'),
      window.api.get('/api/vendas'),
      window.api.get('/api/venda-itens'),
      window.api.get('/api/despesas'),
      window.api.get('/api/trocas'),
    ]).then(([B, we, Fe, Ze, dt, At]) => {
      h(B);
      p(we);
      g(Fe);
      a(Ze);
      d(dt);
      v(At);
      _(false);
    });
  }, []);
  const ee = (B) =>
    `R$ ${Number(B || 0)
      .toFixed(2)
      .replace('.', ',')
      .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
  const J = (B) => `${Number(B || 0).toFixed(1)}%`;
  const z = {};
  y.forEach((B) => {
    z[B.id] = B;
  });
  const T = f
    .filter((B) => B.quantidade > 0)
    .map((B) => {
      const we = z[B.produto_id] || {};
      const Fe = custoTotalProduto(we);
      const Ze = precoVendaProduto(we);
      const dt = Number(B.quantidade || 0);
      const At = Fe * dt;
      const zt = Ze * dt;
      const Dn = zt - At;
      const yt = zt > 0 ? (Dn / zt) * 100 : 0;
      return {
        ...B,
        preco_custo: Fe,
        preco_venda: Ze,
        totalCusto: At,
        totalVenda: zt,
        lucro: Dn,
        margem: yt,
      };
    });
  const q = T.reduce((B, we) => B + we.totalCusto, 0);
  const S = T.reduce((B, we) => B + we.totalVenda, 0);
  const E = T.reduce((B, we) => B + we.lucro, 0);
  const I = S > 0 ? (E / S) * 100 : 0;
  const G = T.reduce((B, we) => B + we.quantidade, 0);
  const te = j.filter((B) => B.status === 'finalizada');
  const oe = j.filter((B) => B.status === 'cancelada');
  const X = te.reduce((B, we) => B + Number(we.total || 0), 0);
  const fe = te.reduce((B, we) => B + Number(we.desconto || 0), 0);
  const ie = te.length > 0 ? X / te.length : 0;
  const K = u.filter((B) => B.status === 'pendente');
  u.filter((B) => B.status === 'concluida');
  const V = useMemo(() => {
    const B = new Set();
    te.forEach((we) => {
      if (we.data) {
        B.add(String(we.data).slice(0, 7));
      }
    });
    s.forEach((we) => {
      if (we.data) {
        B.add(String(we.data).slice(0, 7));
      }
    });
    return Array.from(B).filter(Boolean).sort().reverse();
  }, [te, s]);
  const ce = (B) => P === 'todos' || (B || '').startsWith(P);
  const L = te.filter((B) => ce(B.data));
  const ae = s.filter((B) => ce(B.data));
  const de = L.reduce((B, we) => B + Number(we.total || 0), 0);
  const Se = L.reduce((B, we) => B + Number(we.desconto || 0), 0);
  const N = ae.reduce((B, we) => B + Number(we.valor || 0), 0);
  const W = L.reduce((B, we) => B + Number(we.valor_taxa_cartao || 0), 0);
  const be = new Set(L.map((B) => B.id));
  const ge = m
    .filter((B) => be.has(B.venda_id))
    .reduce((B, we) => {
      const Fe = z[we.produto_id];
      return B + custoTotalProduto(Fe) * Number(we.quantidade || 0);
    }, 0);
  const ke = de - W - ge;
  const Te = ke - N;
  const Z = {};
  ae.forEach((B) => {
    const we = B.categoria_nome || 'Sem categoria';
    if (!Z[we]) {
      Z[we] = 0;
    }
    Z[we] += Number(B.valor || 0);
  });
  const se = (B) => A === 'todos' || (B || '').startsWith(A);
  const Oe = te.filter((B) => se(B.data));
  new Set(Oe.map((B) => B.id));
  const Ae = Oe.reduce((B, we) => B + Number(we.total || 0), 0);
  const $e = Oe.reduce((B, we) => B + Number(we.valor_taxa_cartao || 0), 0);
  const qe = Ae - $e;
  const Q = $e;
  const R = Oe.reduce((B, we) => B + Number(we.desconto || 0), 0);
  const ye = Oe.length > 0 ? Ae / Oe.length : 0;
  const _e = j.filter((B) => se(B.data)).sort((B, we) => new Date(we.data) - new Date(B.data));
  if (w)
    return (
      <div
        style={{
          padding: 32,
        }}
      >
        Carregando...
      </div>
    );
  const je = (B) => ({
    padding: '10px 20px',
    background: i === B ? 'var(--accent)' : 'transparent',
    color: i === B ? 'white' : 'var(--text-secondary)',
    border: '1px solid var(--border)',
    borderBottom: i === B ? '1px solid var(--accent)' : '1px solid var(--border)',
    borderRadius: i === B ? '8px 8px 0 0' : 0,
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
        <button style={je('estoque_total')} onClick={() => l('estoque_total')}>
          Estoque Total
        </button>
        <button style={je('estoque_atual')} onClick={() => l('estoque_atual')}>
          Controle de Vendas
        </button>
        <button style={je('receita_despesas')} onClick={() => l('receita_despesas')}>
          Receita x Despesas
        </button>
        <button style={je('faturamento')} onClick={() => l('faturamento')}>
          Faturamento
        </button>
      </div>
      {i === 'estoque_total' && (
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
                {G}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {T.length} SKUs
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
                {ee(q)}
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
                {ee(S)}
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
                {ee(E)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Margem geral: {J(I)}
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
                  {T.map((B) => (
                    <tr key={B.id}>
                      <td>{B.produto_nome}</td>
                      <td
                        style={{
                          color: 'var(--text-secondary)',
                          fontSize: 13,
                        }}
                      >
                        {B.tamanho || '-'} / {B.cor || '-'}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          fontWeight: 600,
                        }}
                      >
                        {B.quantidade}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                        }}
                      >
                        {ee(B.preco_custo)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                        }}
                      >
                        {ee(B.preco_venda)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--warning)',
                        }}
                      >
                        {ee(B.totalCusto)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--accent)',
                        }}
                      >
                        {ee(B.totalVenda)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: B.lucro >= 0 ? 'var(--success)' : 'var(--danger)',
                          fontWeight: 600,
                        }}
                      >
                        {ee(B.lucro)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: B.margem >= 0 ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {J(B.margem)}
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
                      {ee(q)}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--accent)',
                      }}
                    >
                      {ee(S)}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--success)',
                      }}
                    >
                      {ee(E)}
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        color: 'var(--success)',
                      }}
                    >
                      {J(I)}
                    </td>
                  </tr>
                </tfoot>
              </table>
              {T.length === 0 && (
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
      {i === 'estoque_atual' && (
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
                {te.length}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {oe.length} cancelada(s)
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
                {ee(X)}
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
                {ee(ie)}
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
                {ee(fe)}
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
                  {[...j]
                    .sort((B, we) => new Date(we.data) - new Date(B.data))
                    .map((B) => (
                      <tr key={B.id}>
                        <td
                          style={{
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                        >
                          #{B.id}
                        </td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {new Date(B.data).toLocaleString('pt-BR')}
                        </td>
                        <td>{B.cliente_nome || '-'}</td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {B.forma_pagamento || '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            color: 'var(--danger)',
                            fontSize: 12,
                          }}
                        >
                          {Number(B.desconto || 0) > 0 ? ee(B.desconto) : '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 600,
                            color: 'var(--success)',
                          }}
                        >
                          {ee(B.total)}
                        </td>
                        <td>
                          {B.status === 'finalizada' && (
                            <span className="badge badge-success">Finalizada</span>
                          )}
                          {B.status === 'cancelada' && <span className="badge badge-danger">Cancelada</span>}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {j.length === 0 && (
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
              {K.length > 0 && (
                <span
                  className="badge badge-warning"
                  style={{
                    marginLeft: 10,
                  }}
                >
                  {K.length} pendente(s)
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
                  {u.length === 0 ? (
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
                    [...u]
                      .sort((B, we) => new Date(we.criado_em) - new Date(B.criado_em))
                      .map((B) => (
                        <tr key={B.id}>
                          <td
                            style={{
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            #{B.id}
                          </td>
                          <td
                            style={{
                              fontSize: 12,
                            }}
                          >
                            {B.criado_em ? new Date(B.criado_em).toLocaleString('pt-BR') : '-'}
                          </td>
                          <td>
                            {B.tipo === 'troca' ? (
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
                            {B.motivo}
                          </td>
                          <td>
                            {B.status === 'pendente' && <span className="badge badge-warning">Pendente</span>}
                            {B.status === 'concluida' && (
                              <span className="badge badge-success">Concluída</span>
                            )}
                            {B.status === 'recusada' && <span className="badge badge-danger">Recusada</span>}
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
      {i === 'receita_despesas' && (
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
              value={P}
              onChange={(B) => k(B.target.value)}
              style={{
                padding: '6px 10px',
                fontSize: 14,
                minWidth: 200,
              }}
            >
              <option value="todos">Todos os meses</option>
              {V.map((B) => (
                <option key={B} value={B}>
                  {formatMesAno(B)}
                </option>
              ))}
            </select>
            {P !== 'todos' && (
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 12px',
                  fontSize: 12,
                }}
                onClick={() => k('todos')}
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
                {ee(de)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {L.length} vendas finalizadas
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
                {ee(ge)}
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
                {ee(W)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {de > 0 ? `${J((W / de) * 100)} da receita` : 'Sobre cartão'}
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
                  color: ke >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {ee(ke)}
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
                {ee(N)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {ae.length} despesa(s) registrada(s)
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
                  color: Te >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {ee(Te)}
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
                  color: Te >= 0 ? 'var(--success)' : 'var(--danger)',
                }}
              >
                {de > 0 ? J((Te / de) * 100) : '—'}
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
          {de > 0 && (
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
                    CPV {J((ge / de) * 100)}
                  </span>
                  <span
                    style={{
                      color: 'var(--warning)',
                    }}
                  >
                    Taxas {J((W / de) * 100)}
                  </span>
                  <span
                    style={{
                      color: 'var(--danger)',
                    }}
                  >
                    Despesas {J((N / de) * 100)}
                  </span>
                  <span
                    style={{
                      color: 'var(--success)',
                    }}
                  >
                    Saldo {J(Math.max(0, (Te / de) * 100))}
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
                      width: `${Math.min(100, (ge / de) * 100)}%`,
                      background: 'var(--warning)',
                      transition: 'width 0.4s',
                      opacity: 0.6,
                    }}
                  />
                  <div
                    style={{
                      width: `${Math.min(100, (W / de) * 100)}%`,
                      background: 'var(--warning)',
                      transition: 'width 0.4s',
                    }}
                  />
                  <div
                    style={{
                      width: `${Math.min(100, (N / de) * 100)}%`,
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
                    {Object.entries(Z)
                      .sort((B, we) => we[1] - B[1])
                      .map(([B, we]) => (
                        <tr key={B}>
                          <td>{B}</td>
                          <td
                            style={{
                              textAlign: 'right',
                              color: 'var(--danger)',
                              fontWeight: 600,
                            }}
                          >
                            {ee(we)}
                          </td>
                          <td
                            style={{
                              textAlign: 'right',
                              fontSize: 12,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {de > 0 ? J((we / de) * 100) : '—'}
                          </td>
                        </tr>
                      ))}
                    {ae.length === 0 && (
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
                  {ae.length > 0 && (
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
                          {ee(N)}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                        >
                          {de > 0 ? J((N / de) * 100) : '—'}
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
                      {ee(de)}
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
                      {ee(ge)}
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
                      {ee(W)}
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
                        color: ke >= 0 ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {ee(ke)}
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
                      {ee(N)}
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
                      {ee(Se)}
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
                        color: Te >= 0 ? 'var(--success)' : 'var(--danger)',
                      }}
                    >
                      {ee(Te)}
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
      {i === 'faturamento' && (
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
              value={A}
              onChange={(B) => $(B.target.value)}
              style={{
                padding: '6px 10px',
                fontSize: 14,
                minWidth: 200,
              }}
            >
              <option value="todos">Todos os meses</option>
              {V.map((B) => (
                <option key={B} value={B}>
                  {formatMesAno(B)}
                </option>
              ))}
            </select>
            {A !== 'todos' && (
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 12px',
                  fontSize: 12,
                }}
                onClick={() => $('todos')}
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
                {ee(Ae)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {Oe.length} venda(s) finalizada(s)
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
                {ee(qe)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                Taxa cartão: {ee($e)}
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
                {ee(ye)}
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
                {ee(R)}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'var(--text-secondary)',
                }}
              >
                {Ae > 0 ? `${J((R / Ae) * 100)} do faturado` : '—'}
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
                  {_e.map((B) => {
                    const we = B.status === 'cancelada' || B.status === 'devolvida';
                    const Fe = Number(B.valor_taxa_cartao || 0);
                    const Ze = Number(B.total || 0) - Fe;
                    const dt = we
                      ? {
                          textDecoration: 'line-through',
                          opacity: 0.6,
                        }
                      : {};
                    return (
                      <tr key={B.id} style={dt}>
                        <td
                          style={{
                            color: 'var(--text-secondary)',
                            fontSize: 12,
                          }}
                        >
                          #{B.id}
                        </td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {new Date(B.data).toLocaleString('pt-BR')}
                        </td>
                        <td>{B.cliente_nome || '-'}</td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {B.vendedor_nome || B.usuario_nome || '-'}
                        </td>
                        <td
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {B.forma_pagamento || '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontSize: 12,
                          }}
                        >
                          {B.parcelas || '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 600,
                          }}
                        >
                          {ee(B.total)}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontSize: 12,
                            color: 'var(--warning)',
                          }}
                          title={`Taxa cartão: ${ee(Fe)}`}
                        >
                          {Fe > 0 ? ee(Fe) : '-'}
                        </td>
                        <td
                          style={{
                            textAlign: 'right',
                            fontWeight: 600,
                            color: 'var(--success)',
                          }}
                        >
                          {ee(Ze)}
                        </td>
                        <td>
                          {B.status === 'finalizada' && (
                            <span className="badge badge-success">Finalizada</span>
                          )}
                          {B.status === 'cancelada' && <span className="badge badge-danger">Cancelada</span>}
                          {B.status === 'devolvida' && (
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
                {Oe.length > 0 && (
                  <tfoot>
                    <tr
                      style={{
                        fontWeight: 700,
                        borderTop: '2px solid var(--border)',
                      }}
                    >
                      <td colSpan={6}>
                        TOTAL ({Oe.length} venda{Oe.length === 1 ? '' : 's'})
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--accent)',
                        }}
                      >
                        {ee(Ae)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--warning)',
                        }}
                      >
                        {ee(Q)}
                      </td>
                      <td
                        style={{
                          textAlign: 'right',
                          color: 'var(--success)',
                        }}
                      >
                        {ee(qe)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
              {_e.length === 0 && (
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
