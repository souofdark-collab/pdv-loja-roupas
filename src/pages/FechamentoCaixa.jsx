import { useEffect, useState } from 'react';
import { exportPDF } from '../utils/pdfExport';

function hojeISO(i = new Date()) {
  const l = i.getFullYear();
  const f = String(i.getMonth() + 1).padStart(2, '0');
  const h = String(i.getDate()).padStart(2, '0');
  return `${l}-${f}-${h}`;
}

function mesAtualISO(i = new Date()) {
  const l = i.getFullYear();
  const f = String(i.getMonth() + 1).padStart(2, '0');
  return `${l}-${f}`;
}

export default function FechamentoCaixa({ user }) {
  const [l, f] = useState(null);
  const [h, y] = useState('diario');
  const [p, j] = useState(hojeISO());
  const [g, m] = useState(mesAtualISO());
  const [a, s] = useState('1');
  useEffect(() => {
    u();
  }, [h, p, g, a]);
  const d = () => {
    if (h === 'diario')
      return {
        data_inicio: p,
        data_fim: p,
      };
    const [k, A] = g.split('-').map(Number);
    const $ = new Date(k, A, 0).getDate();
    return h === 'quinzenal'
      ? a === '1'
        ? {
            data_inicio: `${g}-01`,
            data_fim: `${g}-15`,
          }
        : {
            data_inicio: `${g}-16`,
            data_fim: `${g}-${String($).padStart(2, '0')}`,
          }
      : {
          data_inicio: `${g}-01`,
          data_fim: `${g}-${String($).padStart(2, '0')}`,
        };
  };
  const u = () => {
    const { data_inicio, data_fim } = d();
    window.api.get(`/api/relatorios/fechamento?data_inicio=${data_inicio}&data_fim=${data_fim}`).then(f);
  };
  const v = () => {
    const { data_inicio, data_fim } = d();
    if (h === 'diario') return new Date(data_inicio + 'T00:00:00').toLocaleDateString('pt-BR');
    if (h === 'quinzenal') {
      const J = a === '1' ? '1ª Quinzena' : '2ª Quinzena';
      const [z, T] = g.split('-');
      return `${J} de ${new Date(Number(z), Number(T) - 1, 1).toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      })}`;
    }
    const [$, ee] = g.split('-');
    return new Date(Number($), Number(ee) - 1, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  };
  const w = () => {
    const { data_inicio, data_fim } = d();
    return h === 'diario'
      ? `fechamento-caixa-${data_inicio}.pdf`
      : h === 'quinzenal'
        ? `fechamento-quinzenal-${data_inicio}-${data_fim}.pdf`
        : `fechamento-mensal-${g}.pdf`;
  };
  const _ = (k) => `R$ ${Number(k).toFixed(2)}`;
  const P = () => {
    if (!l) return;
    const k = `Fechamento de Caixa - ${v()}`;
    const A = ['Resumo', 'Valor'];
    const $ = [
      ['Total Vendas', _(l.total_vendas)],
      ['Despesas', _(l.total_despesas)],
      ['Devoluções', l.devolucoes_qtd > 0 ? `-${_(l.total_devolucoes)} (${l.devolucoes_qtd}x)` : 'Nenhuma'],
      ['Taxas Cartão', l.total_taxas_cartao > 0 ? `-${_(l.total_taxas_cartao)}` : 'Nenhuma'],
      ['Líquido', _(l.liquido)],
      ['Total em Caixa', _(l.dinheiro_em_caixa)],
      ['Ticket Médio', _(l.ticket_medio)],
    ];
    if (l.por_pagamento && l.por_pagamento.some((J) => J.qtd > 0)) {
      $.push(['', '']);
      $.push(['Forma de Pagamento', 'Qtd / Total']);
      l.por_pagamento
        .filter((J) => J.qtd > 0)
        .forEach((J) => {
          $.push([J.nome, `${J.qtd} - ${_(J.total)}`]);
        });
    }
    if (l.por_usuario && l.por_usuario.length > 0) {
      $.push(['', '']);
      $.push(['Vendedor', 'Qtd / Total']);
      l.por_usuario.forEach((J) => {
        $.push([J.nome, `${J.qtd} - ${_(J.total)}`]);
      });
    }
    if (l.vendas_detalhes && l.vendas_detalhes.length > 0) {
      $.push(['', '']);
      $.push(['# Venda', 'Data / Pagamento / Total / Taxa / Líquido']);
      l.vendas_detalhes.forEach((J) => {
        const z = `${new Date(J.data).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })} - ${J.forma_pagamento}${J.parcelas > 1 ? ` ${J.parcelas}x` : ''} - ${_(J.total)}`;
        const T =
          J.valor_taxa_cartao > 0
            ? ` - Taxa ${Number(J.taxa_cartao_pct).toFixed(2)}%: -${_(J.valor_taxa_cartao)} - Líq: ${_(J.valor_liquido)}`
            : '';
        $.push([`#${J.id}`, z + T]);
      });
    }
    const ee = `Total: ${_(l.total_vendas)} | Líquido: ${_(l.liquido)}`;
    exportPDF({
      title: k,
      headers: A,
      data: $,
      footer: ee,
      filename: w(),
    });
  };
  return l ? (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <h1>Fechamento de Caixa</h1>
        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <select
            value={h}
            onChange={(k) => y(k.target.value)}
            style={{
              width: 'auto',
            }}
          >
            <option value="diario">Diário</option>
            <option value="quinzenal">Quinzenal</option>
            <option value="mensal">Mensal</option>
          </select>
          {h === 'diario' && (
            <input
              type="date"
              value={p}
              onChange={(k) => j(k.target.value)}
              style={{
                width: 'auto',
              }}
            />
          )}
          {(h === 'quinzenal' || h === 'mensal') && (
            <input
              type="month"
              value={g}
              onChange={(k) => m(k.target.value)}
              style={{
                width: 'auto',
              }}
            />
          )}
          {h === 'quinzenal' && (
            <select
              value={a}
              onChange={(k) => s(k.target.value)}
              style={{
                width: 'auto',
              }}
            >
              <option value="1">1ª Quinzena (1-15)</option>
              <option value="2">2ª Quinzena (16-fim)</option>
            </select>
          )}
          <button
            className="btn-secondary"
            onClick={P}
            style={{
              marginLeft: 8,
            }}
          >
            Exportar PDF
          </button>
        </div>
      </div>
      <p
        style={{
          fontSize: 13,
          color: 'var(--text-secondary)',
          marginBottom: 16,
        }}
      >
        Período:{' '}
        <strong
          style={{
            color: 'var(--text-primary)',
          }}
        >
          {v()}
        </strong>
      </p>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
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
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Total Vendas
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: 'var(--accent)',
            }}
          >
            {_(l.total_vendas)}
          </p>
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            {l.vendas} vendas
          </p>
        </div>
        <div
          className="card"
          style={{
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Despesas
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: 'var(--danger)',
            }}
          >
            {_(l.total_despesas)}
          </p>
        </div>
        <div
          className="card"
          style={{
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Devoluções
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: 'var(--danger)',
            }}
          >
            {l.devolucoes_qtd > 0 ? `-${_(l.total_devolucoes)}` : _(0)}
          </p>
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            {l.devolucoes_qtd} devolução(ões)
          </p>
        </div>
        <div
          className="card"
          style={{
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Taxas Cartão
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: 'var(--danger)',
            }}
          >
            {l.total_taxas_cartao > 0 ? `-${_(l.total_taxas_cartao)}` : _(0)}
          </p>
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            juros operadora
          </p>
        </div>
        <div
          className="card"
          style={{
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Líquido
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: l.liquido >= 0 ? 'var(--success)' : 'var(--danger)',
            }}
          >
            {_(l.liquido)}
          </p>
        </div>
        <div
          className="card"
          style={{
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Total em Caixa
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: 'var(--success)',
            }}
          >
            {_(l.dinheiro_em_caixa)}
          </p>
        </div>
        <div
          className="card"
          style={{
            textAlign: 'center',
          }}
        >
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 4,
            }}
          >
            Ticket Médio
          </p>
          <p
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: 'var(--accent)',
            }}
          >
            {_(l.ticket_medio)}
          </p>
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
            marginBottom: 12,
          }}
        >
          Por Forma de Pagamento
        </h3>
        <table>
          <thead>
            <tr>
              <th>Forma</th>
              <th>Qtd</th>
              <th>Valor</th>
            </tr>
          </thead>
          <tbody>
            {l.por_pagamento
              .filter((k) => k.qtd > 0)
              .map((k) => (
                <tr key={k.nome}>
                  <td>{k.nome}</td>
                  <td>{k.qtd}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent)',
                    }}
                  >
                    {_(k.total)}
                  </td>
                </tr>
              ))}
            {l.por_pagamento.every((k) => k.qtd === 0) && (
              <tr>
                <td
                  colSpan="3"
                  style={{
                    textAlign: 'center',
                    padding: 16,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma venda no período
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {l.por_usuario.length > 0 && (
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
            Vendas por Usuário
          </h3>
          <table>
            <thead>
              <tr>
                <th>Usuário</th>
                <th>Qtd Vendas</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {l.por_usuario.map((k) => (
                <tr key={k.usuario_id}>
                  <td>{k.nome}</td>
                  <td>{k.qtd}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent)',
                    }}
                  >
                    {_(k.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {l.vendas_detalhes.length > 0 && (
        <div className="card">
          <h3
            style={{
              marginBottom: 12,
            }}
          >
            Detalhe das Vendas
          </h3>
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 8,
            }}
          >
            Taxas recalculadas com os percentuais atuais em Configurações → Taxas Cartão.
          </p>
          <div
            style={{
              maxHeight: '40vh',
              overflow: 'auto',
            }}
          >
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Data/Hora</th>
                  <th>Pagamento</th>
                  <th>Total</th>
                  <th>Taxa</th>
                  <th>Líquido</th>
                </tr>
              </thead>
              <tbody>
                {l.vendas_detalhes.map((k) => (
                  <tr key={k.id}>
                    <td>{k.id}</td>
                    <td>
                      {new Date(k.data).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td>
                      {k.forma_pagamento}
                      {k.parcelas > 1 ? ` ${k.parcelas}x` : ''}
                    </td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: 'var(--accent)',
                      }}
                    >
                      {_(k.total)}
                    </td>
                    <td
                      style={{
                        color: k.valor_taxa_cartao > 0 ? 'var(--danger)' : 'var(--text-secondary)',
                      }}
                    >
                      {k.valor_taxa_cartao > 0
                        ? `-${_(k.valor_taxa_cartao)} (${Number(k.taxa_cartao_pct).toFixed(2)}%)`
                        : '—'}
                    </td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: 'var(--success)',
                      }}
                    >
                      {k.valor_taxa_cartao > 0 ? _(k.valor_liquido) : _(k.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  ) : (
    <p>Carregando...</p>
  );
}
