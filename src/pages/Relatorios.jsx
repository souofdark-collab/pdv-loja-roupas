import { useState } from 'react';
import { exportPDF } from '../utils/pdfExport';

export default function Relatorios() {
  const [i, l] = useState('vendas');
  const [f, h] = useState('');
  const [y, p] = useState('');
  const j = (() => {
    const z = new Date();
    return `${z.getFullYear()}-${String(z.getMonth() + 1).padStart(2, '0')}`;
  })();
  const [g, m] = useState(j);
  const [a, s] = useState(null);
  const [d, u] = useState(false);
  const v = (z) => `R$ ${(Number(z) || 0).toFixed(2)}`;
  const w = (z) => {
    const [T, q] = z.split('-').map(Number);
    const S = `${z}-01`;
    const E = new Date(T, q, 0).getDate();
    const I = `${z}-${String(E).padStart(2, '0')}`;
    return {
      inicio: S,
      fim: I,
    };
  };
  const _ = async () => {
    u(true);
    try {
      let z;
      if (i === 'vendas') {
        const T = new URLSearchParams();
        if (f) {
          T.append('inicio', f);
        }
        if (y) {
          T.append('fim', y);
        }
        z = await window.api.get(`/api/relatorios/vendas?${T}`);
      } else if (i === 'vendas-canceladas') {
        const T = new URLSearchParams({
          status: 'cancelada',
        });
        if (f) {
          T.append('inicio', f);
        }
        if (y) {
          T.append('fim', y);
        }
        z = await window.api.get(`/api/relatorios/vendas?${T}`);
      } else if (i === 'mais-vendidos') {
        const T = new URLSearchParams({
          tipo: 'mais-vendidos',
        });
        if (f) {
          T.append('inicio', f);
        }
        if (y) {
          T.append('fim', y);
        }
        z = await window.api.get(`/api/relatorios/produtos?${T}`);
      } else if (i === 'estoque-valor')
        z = await window.api.get('/api/relatorios/produtos?tipo=estoque-valor');
      else if (i === 'por-vendedor') {
        const T = new URLSearchParams({
          tipo: 'por-vendedor',
        });
        if (f) {
          T.append('inicio', f);
        }
        if (y) {
          T.append('fim', y);
        }
        z = await window.api.get(`/api/relatorios/produtos?${T}`);
      } else if (i === 'comissoes') {
        const T = new URLSearchParams();
        if (f) {
          T.append('data_inicio', f);
        }
        if (y) {
          T.append('data_fim', y);
        }
        z = await window.api.get(`/api/relatorios/comissoes?${T}`);
      } else if (i === 'margem-lucro') {
        const T = new URLSearchParams();
        if (f) {
          T.append('data_inicio', f);
        }
        if (y) {
          T.append('data_fim', y);
        }
        z = await window.api.get(`/api/relatorios/margem-lucro?${T}`);
      } else if (i === 'ranking-clientes') {
        const T = new URLSearchParams();
        if (f) {
          T.append('data_inicio', f);
        }
        if (y) {
          T.append('data_fim', y);
        }
        z = await window.api.get(`/api/relatorios/ranking-clientes?${T}`);
      } else if (i === 'giro-estoque') z = await window.api.get('/api/relatorios/giro-estoque?dias=30');
      else if (i === 'comparativo-mensal') z = await window.api.get('/api/relatorios/comparativo-mensal');
      else if (i === 'notas-fiscais') {
        const { inicio, fim } = w(g);
        const S = new URLSearchParams({
          inicio,
          fim,
        });
        z = await window.api.get(`/api/relatorios/notas-fiscais?${S}`);
      }
      s(z);
    } catch (z) {
      console.error(z);
    }
    u(false);
  };
  const P = () => {
    if (!a) return;
    let z;
    let T;
    let q;
    if (i === 'vendas' && a.vendas) {
      q = 'Relatório de Vendas por Período';
      z = ['#', 'Data', 'Cliente', 'Vendedor', 'Pagamento', 'Total'];
      T = a.vendas.map((E) => [
        E.id,
        new Date(E.data).toLocaleString('pt-BR'),
        E.cliente_nome || '-',
        E.vendedor_nome || E.usuario_nome || '-',
        E.forma_pagamento,
        v(E.total),
      ]);
    } else {
      if (i === 'vendas-canceladas' && a.vendas) {
        q = 'Relatório de Vendas Canceladas';
        z = ['#', 'Data', 'Cliente', 'Status', 'Motivo', 'Total'];
        T = a.vendas.map((E) => [
          E.id,
          new Date(E.data).toLocaleString('pt-BR'),
          E.cliente_nome || '-',
          E.status === 'devolvida' ? 'Devolvida' : 'Cancelada',
          E.motivo_cancelamento || '-',
          v(E.total),
        ]);
      } else {
        if (i === 'mais-vendidos' && a.length) {
          q = 'Produtos Mais Vendidos';
          z = ['Produto', 'Categoria', 'Qtd Vendida', 'Total'];
          T = a.map((E) => [E.nome, E.categoria || '-', E.qtd_vendida, v(E.total)]);
        } else {
          if (i === 'estoque-valor' && a.length) {
            q = 'Valor em Estoque';
            z = ['Produto', 'Categoria', 'Qtd', 'Valor Venda', 'Valor Custo'];
            T = a.map((E) => [E.nome, E.categoria || '-', E.qtd_total, v(E.valor_venda), v(E.valor_custo)]);
          } else {
            if (i === 'por-vendedor' && a.length) {
              q = 'Vendas por Vendedor';
              z = ['Vendedor', 'Qtd Vendas', 'Total'];
              T = a.map((E) => [E.nome, E.qtd_vendas, v(E.total)]);
            } else {
              if (i === 'comissoes' && a.length) {
                q = 'Relatório de Comissões';
                z = ['Vendedor', 'Comissão %', 'Qtd Vendas', 'Total Vendas', 'Comissão R$'];
                T = a.map((E) => [
                  E.nome,
                  `${E.comissao_pct}%`,
                  E.qtd_vendas,
                  v(E.total_vendas),
                  v(E.comissao_valor),
                ]);
              } else {
                if (i === 'margem-lucro' && Array.isArray(a) && a.length) {
                  q = 'Margem de Lucro por Produto';
                  z = ['Produto', 'Qtd', 'Receita', 'Custo', 'Lucro', 'Margem %'];
                  T = a.map((E) => [
                    E.nome,
                    E.qtd,
                    v(E.receita),
                    v(E.custo),
                    v(E.lucro),
                    `${E.margem_pct.toFixed(1)}%`,
                  ]);
                } else {
                  if (i === 'ranking-clientes' && Array.isArray(a) && a.length) {
                    q = 'Ranking de Clientes';
                    z = ['#', 'Cliente', 'Telefone', 'Compras', 'Ticket Médio', 'Total Gasto'];
                    T = a.map((E, I) => [
                      I + 1,
                      E.nome,
                      E.telefone || '-',
                      E.qtd_compras,
                      v(E.ticket_medio),
                      v(E.total_gasto),
                    ]);
                  } else {
                    if (i === 'giro-estoque' && a.produtos) {
                      q = `Giro de Estoque — ${a.dias} dias`;
                      z = ['Produto', 'Estoque Atual', 'Vendido', 'Média Diária', 'Dias Restantes'];
                      T = a.produtos.map((E) => [
                        E.nome,
                        E.estoque_atual,
                        E.vendido_periodo,
                        E.media_diaria,
                        E.dias_restantes === null ? '—' : `${E.dias_restantes}`,
                      ]);
                    } else {
                      if (i === 'notas-fiscais' && a.notas) {
                        q = `Saída de Notas Fiscais — ${g}`;
                        z = ['Nº', 'Série', 'Data', 'Cliente', 'Venda', 'Valor'];
                        T = a.notas.map((E) => [
                          E.numero ?? '-',
                          E.serie ?? '-',
                          E.data ? new Date(E.data).toLocaleDateString('pt-BR') : '-',
                          E.cliente_nome || 'Consumidor',
                          `#${E.venda_id}`,
                          v(E.valor),
                        ]);
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    const S = a.resumo
      ? `Total Geral: ${v(a.resumo.total_geral != null ? a.resumo.total_geral : a.resumo.valor_total)}`
      : `${T.length} registros`;
    exportPDF({
      title: q,
      headers: z,
      data: T,
      footer: S,
      filename: `relatorio-${i}-${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };
  const k = (z) => {
    const T = String(z ?? '');
    return T.includes(',') ||
      T.includes('"') ||
      T.includes(`
`)
      ? '"' + T.replace(/"/g, '""') + '"'
      : T;
  };
  const A = () => {
    if (!a) return;
    let z = '';
    if (i === 'vendas' && a.vendas) {
      z = `ID,Data,Cliente,Vendedor,Pagamento,Total
`;
      a.vendas.forEach((E) => {
        z +=
          [
            E.id,
            new Date(E.data).toLocaleString('pt-BR'),
            E.cliente_nome || '-',
            E.vendedor_nome || E.usuario_nome || '-',
            E.forma_pagamento,
            E.total,
          ]
            .map(k)
            .join(',') +
          `
`;
      });
    } else {
      if (i === 'vendas-canceladas' && a.vendas) {
        z = `ID,Data,Cliente,Status,Motivo,Total
`;
        a.vendas.forEach((E) => {
          z +=
            [
              E.id,
              new Date(E.data).toLocaleString('pt-BR'),
              E.cliente_nome || '-',
              E.status === 'devolvida' ? 'Devolvida' : 'Cancelada',
              E.motivo_cancelamento || '-',
              E.total,
            ]
              .map(k)
              .join(',') +
            `
`;
        });
      } else {
        if (i === 'mais-vendidos' && a.length) {
          z = `Produto,Categoria,Qtd Vendida,Total
`;
          a.forEach((E) => {
            z +=
              [E.nome, E.categoria || '-', E.qtd_vendida, E.total].map(k).join(',') +
              `
`;
          });
        } else {
          if (i === 'estoque-valor' && a.length) {
            z = `Produto,Categoria,Qtd Total,Valor Venda,Valor Custo
`;
            a.forEach((E) => {
              z +=
                [E.nome, E.categoria || '-', E.qtd_total, E.valor_venda, E.valor_custo].map(k).join(',') +
                `
`;
            });
          } else {
            if (i === 'por-vendedor' && a.length) {
              z = `Vendedor,Qtd Vendas,Total
`;
              a.forEach((E) => {
                z +=
                  [E.nome, E.qtd_vendas, E.total].map(k).join(',') +
                  `
`;
              });
            } else {
              if (i === 'margem-lucro' && Array.isArray(a)) {
                z = `Produto,Qtd,Receita,Custo,Lucro,Margem %
`;
                a.forEach((E) => {
                  z +=
                    [E.nome, E.qtd, E.receita, E.custo, E.lucro, E.margem_pct.toFixed(2)].map(k).join(',') +
                    `
`;
                });
              } else {
                if (i === 'ranking-clientes' && Array.isArray(a)) {
                  z = `Cliente,Telefone,Compras,Ticket Médio,Total Gasto,Última Compra
`;
                  a.forEach((E) => {
                    z +=
                      [
                        E.nome,
                        E.telefone || '',
                        E.qtd_compras,
                        E.ticket_medio.toFixed(2),
                        E.total_gasto.toFixed(2),
                        E.ultima_compra || '',
                      ]
                        .map(k)
                        .join(',') +
                      `
`;
                  });
                } else {
                  if (i === 'giro-estoque' && a.produtos) {
                    z = `Produto,Estoque Atual,Vendido,Média Diária,Dias Restantes
`;
                    a.produtos.forEach((E) => {
                      z +=
                        [E.nome, E.estoque_atual, E.vendido_periodo, E.media_diaria, E.dias_restantes ?? '']
                          .map(k)
                          .join(',') +
                        `
`;
                    });
                  } else {
                    if (i === 'notas-fiscais' && a.notas) {
                      z = `Numero,Serie,Chave,Data,Cliente,Venda,Valor
`;
                      a.notas.forEach((E) => {
                        z +=
                          [
                            E.numero ?? '',
                            E.serie ?? '',
                            E.chave || '',
                            E.data ? new Date(E.data).toLocaleDateString('pt-BR') : '',
                            E.cliente_nome || 'Consumidor',
                            E.venda_id,
                            E.valor,
                          ]
                            .map(k)
                            .join(',') +
                          `
`;
                      });
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    const T = new Blob([z], {
      type: 'text/csv',
    });
    const q = URL.createObjectURL(T);
    const S = document.createElement('a');
    S.href = q;
    S.download = `relatorio-${i}-${new Date().toISOString().split('T')[0]}.csv`;
    S.click();
    URL.revokeObjectURL(q);
  };
  const $ = (z) =>
    String(z ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const ee = () => {
    let z = '';
    let T = [];
    let q = [];
    if (i === 'vendas' && a != null && a.vendas) {
      z = 'Vendas por Período';
      T = ['ID', 'Data', 'Cliente', 'Vendedor', 'Pagamento', 'Total'];
      q = a.vendas.map((S) => [
        S.id,
        new Date(S.data).toLocaleString('pt-BR'),
        S.cliente_nome || '-',
        S.vendedor_nome || S.usuario_nome || '-',
        S.forma_pagamento,
        Number(S.total).toFixed(2),
      ]);
    } else {
      if (i === 'vendas-canceladas' && a != null && a.vendas) {
        z = 'Vendas Canceladas';
        T = ['ID', 'Data', 'Cliente', 'Status', 'Motivo', 'Total'];
        q = a.vendas.map((S) => [
          S.id,
          new Date(S.data).toLocaleString('pt-BR'),
          S.cliente_nome || '-',
          S.status === 'devolvida' ? 'Devolvida' : 'Cancelada',
          S.motivo_cancelamento || '-',
          Number(S.total).toFixed(2),
        ]);
      } else {
        if (i === 'mais-vendidos' && a != null && a.length) {
          z = 'Mais Vendidos';
          T = ['Produto', 'Categoria', 'Qtd Vendida', 'Total'];
          q = a.map((S) => [S.nome, S.categoria || '-', S.qtd_vendida, Number(S.total).toFixed(2)]);
        } else {
          if (i === 'estoque-valor' && a != null && a.length) {
            z = 'Valor em Estoque';
            T = ['Produto', 'Categoria', 'Qtd Total', 'Valor Venda', 'Valor Custo'];
            q = a.map((S) => [
              S.nome,
              S.categoria || '-',
              S.qtd_total,
              Number(S.valor_venda).toFixed(2),
              Number(S.valor_custo).toFixed(2),
            ]);
          } else {
            if (i === 'por-vendedor' && a != null && a.length) {
              z = 'Vendas por Vendedor';
              T = ['Vendedor', 'Qtd Vendas', 'Total'];
              q = a.map((S) => [S.nome, S.qtd_vendas, Number(S.total).toFixed(2)]);
            } else {
              if (i === 'comissoes' && a != null && a.length) {
                z = 'Comissões por Vendedor';
                T = ['Vendedor', 'Comissão %', 'Qtd Vendas', 'Total Vendas', 'Comissão R$'];
                q = a.map((S) => [
                  S.nome,
                  S.comissao_pct,
                  S.qtd_vendas,
                  Number(S.total_vendas).toFixed(2),
                  Number(S.comissao_valor).toFixed(2),
                ]);
              } else {
                if (i === 'margem-lucro' && Array.isArray(a)) {
                  z = 'Margem de Lucro';
                  T = ['Produto', 'Qtd', 'Receita', 'Custo', 'Lucro', 'Margem %'];
                  q = a.map((S) => [
                    S.nome,
                    S.qtd,
                    Number(S.receita).toFixed(2),
                    Number(S.custo).toFixed(2),
                    Number(S.lucro).toFixed(2),
                    Number(S.margem_pct).toFixed(2),
                  ]);
                } else {
                  if (i === 'ranking-clientes' && Array.isArray(a)) {
                    z = 'Ranking de Clientes';
                    T = ['Cliente', 'Telefone', 'Compras', 'Ticket Médio', 'Total Gasto', 'Última Compra'];
                    q = a.map((S) => [
                      S.nome,
                      S.telefone || '',
                      S.qtd_compras,
                      Number(S.ticket_medio).toFixed(2),
                      Number(S.total_gasto).toFixed(2),
                      S.ultima_compra || '',
                    ]);
                  } else {
                    if (i === 'giro-estoque' && a != null && a.produtos) {
                      z = `Giro de Estoque (${a.dias} dias)`;
                      T = ['Produto', 'Estoque Atual', 'Vendido', 'Média Diária', 'Dias Restantes'];
                      q = a.produtos.map((S) => [
                        S.nome,
                        S.estoque_atual,
                        S.vendido_periodo,
                        S.media_diaria,
                        S.dias_restantes ?? '',
                      ]);
                    } else {
                      if (i === 'notas-fiscais' && a != null && a.notas) {
                        z = `Saída de Notas Fiscais (${g})`;
                        T = ['Número', 'Série', 'Chave', 'Data', 'Cliente', 'Venda', 'Valor'];
                        q = a.notas.map((S) => [
                          S.numero ?? '',
                          S.serie ?? '',
                          S.chave || '',
                          S.data ? new Date(S.data).toLocaleDateString('pt-BR') : '',
                          S.cliente_nome || 'Consumidor',
                          S.venda_id,
                          Number(S.valor).toFixed(2),
                        ]);
                      } else {
                        if (i === 'comparativo-mensal' && Array.isArray(a)) {
                          z = 'Comparativo Mensal';
                          T = ['Mês', 'Qtd Vendas', 'Receita', 'Ticket Médio'];
                          q = a.map((S) => [
                            S.mes,
                            S.qtd_vendas,
                            Number(S.receita).toFixed(2),
                            Number(S.ticket_medio).toFixed(2),
                          ]);
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    return {
      title: z,
      headers: T,
      rows: q,
    };
  };
  const J = () => {
    if (!a) return;
    const { title, headers, rows } = ee();
    if (!headers.length) return;
    const S = (ie) => typeof ie == 'number' || (typeof ie == 'string' && /^-?\d+(\.\d+)?$/.test(ie));
    const E = (ie) =>
      ie
        .map((K) =>
          S(K)
            ? `<Cell><Data ss:Type="Number">${$(K)}</Data></Cell>`
            : `<Cell><Data ss:Type="String">${$(K)}</Data></Cell>`,
        )
        .join('');
    const I = `<Row>${headers.map((ie) => `<Cell ss:StyleID="sH"><Data ss:Type="String">${$(ie)}</Data></Cell>`).join('')}</Row>`;
    const G = rows.map((ie) => `<Row>${E(ie)}</Row>`).join('');
    const te = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="sH"><Font ss:Bold="1"/><Interior ss:Color="#D9E1F2" ss:Pattern="Solid"/></Style>
 </Styles>
 <Worksheet ss:Name="${$(title || 'Relatorio')}">
  <Table>
   ${I}
   ${G}
  </Table>
 </Worksheet>
</Workbook>`;
    const oe = new Blob(['\uFEFF', te], {
      type: 'application/vnd.ms-excel',
    });
    const X = URL.createObjectURL(oe);
    const fe = document.createElement('a');
    fe.href = X;
    fe.download = `relatorio-${i}-${new Date().toISOString().split('T')[0]}.xls`;
    fe.click();
    URL.revokeObjectURL(X);
  };
  return (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Relatórios
      </h1>
      <div
        className="card"
        style={{
          marginBottom: 24,
        }}
      >
        <div className="form-row">
          <div className="form-group">
            <label>Tipo de Relatório</label>
            <select
              value={i}
              onChange={(z) => {
                l(z.target.value);
                s(null);
              }}
            >
              <option value="vendas">Vendas por Período</option>
              <option value="vendas-canceladas">Vendas Canceladas</option>
              <option value="mais-vendidos">Mais Vendidos</option>
              <option value="estoque-valor">Valor em Estoque</option>
              <option value="por-vendedor">Vendas por Vendedor</option>
              <option value="comissoes">Comissões por Vendedor</option>
              <option value="margem-lucro">Margem de Lucro por Produto</option>
              <option value="ranking-clientes">Ranking de Clientes</option>
              <option value="giro-estoque">Giro de Estoque (30 dias)</option>
              <option value="comparativo-mensal">Comparativo Mensal</option>
              <option value="notas-fiscais">Saída de Notas Fiscais</option>
            </select>
          </div>
          {i === 'notas-fiscais' ? (
            <div className="form-group">
              <label>Mês/Ano</label>
              <input type="month" value={g} onChange={(z) => m(z.target.value)} />
            </div>
          ) : (
            <>
              <div className="form-group">
                <label>Data Início</label>
                <input type="date" value={f} onChange={(z) => h(z.target.value)} />
              </div>
              <div className="form-group">
                <label>Data Fim</label>
                <input type="date" value={y} onChange={(z) => p(z.target.value)} />
              </div>
            </>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginTop: 8,
          }}
        >
          <button className="btn-primary" onClick={_} disabled={d}>
            {d ? 'Gerando...' : 'Gerar Relatório'}
          </button>
          {a && (
            <>
              <button className="btn-secondary" onClick={A}>
                Exportar CSV
              </button>
              <button className="btn-secondary" onClick={J}>
                Exportar Excel
              </button>
              <button className="btn-secondary" onClick={P}>
                Exportar PDF
              </button>
            </>
          )}
        </div>
      </div>
      {a && (
        <div className="card">
          {i === 'vendas' && a.vendas && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Resultado: {a.vendas.length} vendas{a.resumo && ` | Total: ${v(a.resumo.total_geral)}`}
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Data</th>
                    <th>Cliente</th>
                    <th>Vendedor</th>
                    <th>Pagamento</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {a.vendas.map((z) => (
                    <tr key={z.id}>
                      <td>{z.id}</td>
                      <td>{new Date(z.data).toLocaleString('pt-BR')}</td>
                      <td>{z.cliente_nome || '-'}</td>
                      <td>{z.vendedor_nome || z.usuario_nome || '-'}</td>
                      <td>{z.forma_pagamento}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {v(z.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {i === 'vendas-canceladas' && a.vendas && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Resultado: {a.vendas.length} venda(s) cancelada(s)/devolvida(s)
              </h3>
              {a.vendas.length === 0 ? (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma venda cancelada no período.
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Data</th>
                      <th>Cliente</th>
                      <th>Status</th>
                      <th>Motivo</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.vendas.map((z) => (
                      <tr key={z.id}>
                        <td>{z.id}</td>
                        <td>{new Date(z.data).toLocaleString('pt-BR')}</td>
                        <td>{z.cliente_nome || '-'}</td>
                        <td>
                          {z.status === 'devolvida' ? (
                            <span
                              className="badge"
                              style={{
                                background: '#9b59b6',
                                color: 'white',
                              }}
                            >
                              Devolvida
                            </span>
                          ) : (
                            <span className="badge badge-danger">Cancelada</span>
                          )}
                        </td>
                        <td
                          style={{
                            fontSize: 13,
                            maxWidth: 280,
                          }}
                          title={z.motivo_cancelamento || ''}
                        >
                          {z.motivo_cancelamento || '-'}
                        </td>
                        <td
                          style={{
                            textDecoration: 'line-through',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {v(z.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {i === 'mais-vendidos' && a.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Produtos Mais Vendidos
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Qtd Vendida</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {a.map((z) => (
                    <tr key={z.nome}>
                      <td>{z.nome}</td>
                      <td>{z.categoria || '-'}</td>
                      <td>{z.qtd_vendida}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {v(z.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {i === 'estoque-valor' && a.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Valor em Estoque
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Categoria</th>
                    <th>Qtd</th>
                    <th>Valor Venda</th>
                    <th>Valor Custo</th>
                  </tr>
                </thead>
                <tbody>
                  {a.map((z) => (
                    <tr key={z.nome}>
                      <td>{z.nome}</td>
                      <td>{z.categoria || '-'}</td>
                      <td>{z.qtd_total}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {v(z.valor_venda)}
                      </td>
                      <td>{v(z.valor_custo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {i === 'por-vendedor' && a.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Vendas por Vendedor
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Qtd Vendas</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {a.map((z) => (
                    <tr key={z.usuario_id}>
                      <td>{z.nome}</td>
                      <td>{z.qtd_vendas}</td>
                      <td
                        style={{
                          fontWeight: 600,
                        }}
                      >
                        {v(z.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {i === 'comissoes' && Array.isArray(a) && a.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Comissões por Vendedor
                {f &&
                  y &&
                  ` — ${new Date(f + 'T00:00:00').toLocaleDateString('pt-BR')} a ${new Date(y + 'T00:00:00').toLocaleDateString('pt-BR')}`}
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Vendedor</th>
                    <th>Comissão %</th>
                    <th>Qtd Vendas</th>
                    <th>Total Vendas</th>
                    <th>Comissão R$</th>
                  </tr>
                </thead>
                <tbody>
                  {a.map((z) => (
                    <tr key={z.usuario_id}>
                      <td>
                        <strong>{z.nome}</strong>
                      </td>
                      <td>{z.comissao_pct}%</td>
                      <td>{z.qtd_vendas}</td>
                      <td>{v(z.total_vendas)}</td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: 'var(--success)',
                        }}
                      >
                        {v(z.comissao_valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div
                style={{
                  marginTop: 12,
                  textAlign: 'right',
                  fontWeight: 700,
                  fontSize: 16,
                }}
              >
                Total Comissões: {v(a.reduce((z, T) => z + T.comissao_valor, 0))}
              </div>
            </>
          )}
          {i === 'margem-lucro' && Array.isArray(a) && a.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Margem de Lucro por Produto
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Qtd</th>
                    <th>Receita</th>
                    <th>Custo</th>
                    <th>Lucro</th>
                    <th>Margem %</th>
                  </tr>
                </thead>
                <tbody>
                  {a.map((z) => (
                    <tr key={z.produto_id}>
                      <td>{z.nome}</td>
                      <td>{z.qtd}</td>
                      <td>{v(z.receita)}</td>
                      <td>{v(z.custo)}</td>
                      <td
                        style={{
                          fontWeight: 600,
                          color: z.lucro >= 0 ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {v(z.lucro)}
                      </td>
                      <td>{Number(z.margem_pct || 0).toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div
                style={{
                  marginTop: 12,
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                Lucro Total: {v(a.reduce((z, T) => z + T.lucro, 0))}
              </div>
            </>
          )}
          {i === 'ranking-clientes' && Array.isArray(a) && a.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Ranking de Clientes
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Cliente</th>
                    <th>Telefone</th>
                    <th>Compras</th>
                    <th>Ticket Médio</th>
                    <th>Total Gasto</th>
                    <th>Última Compra</th>
                  </tr>
                </thead>
                <tbody>
                  {a.map((z, T) => (
                    <tr key={z.cliente_id}>
                      <td>{T + 1}</td>
                      <td>
                        <strong>{z.nome}</strong>
                      </td>
                      <td>{z.telefone || '-'}</td>
                      <td>{z.qtd_compras}</td>
                      <td>{v(z.ticket_medio)}</td>
                      <td
                        style={{
                          fontWeight: 700,
                          color: 'var(--accent)',
                        }}
                      >
                        {v(z.total_gasto)}
                      </td>
                      <td
                        style={{
                          fontSize: 12,
                        }}
                      >
                        {z.ultima_compra ? new Date(z.ultima_compra).toLocaleDateString('pt-BR') : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {i === 'giro-estoque' && a.produtos && a.produtos.length > 0 && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Giro de Estoque — últimos {a.dias} dias
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Produto</th>
                    <th>Estoque Atual</th>
                    <th>Vendido</th>
                    <th>Média Diária</th>
                    <th>Dias Restantes</th>
                  </tr>
                </thead>
                <tbody>
                  {a.produtos.map((z) => (
                    <tr key={z.produto_id}>
                      <td>{z.nome}</td>
                      <td>{z.estoque_atual}</td>
                      <td>{z.vendido_periodo}</td>
                      <td>{z.media_diaria}</td>
                      <td
                        style={{
                          color:
                            z.dias_restantes !== null && z.dias_restantes < 7 ? 'var(--danger)' : 'inherit',
                          fontWeight: z.dias_restantes !== null && z.dias_restantes < 7 ? 600 : 400,
                        }}
                      >
                        {z.dias_restantes === null ? '—' : `${z.dias_restantes} dias`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {i === 'comparativo-mensal' && a.atual && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Comparativo Mensal
              </h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                  gap: 12,
                }}
              >
                <div
                  className="card"
                  style={{
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Mês Anterior ({a.mes_anterior})
                  </p>
                  <p
                    style={{
                      fontSize: 26,
                      fontWeight: 700,
                    }}
                  >
                    {v(a.anterior.total)}
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {a.anterior.qtd} vendas | Ticket: {v(a.anterior.ticket_medio)}
                  </p>
                </div>
                <div
                  className="card"
                  style={{
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Mês Atual ({a.mes_atual})
                  </p>
                  <p
                    style={{
                      fontSize: 26,
                      fontWeight: 700,
                      color: 'var(--accent)',
                    }}
                  >
                    {v(a.atual.total)}
                  </p>
                  <p
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {a.atual.qtd} vendas | Ticket: {v(a.atual.ticket_medio)}
                  </p>
                </div>
                <div
                  className="card"
                  style={{
                    background: 'var(--bg-secondary)',
                  }}
                >
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Variação
                  </p>
                  <p
                    style={{
                      fontSize: 32,
                      fontWeight: 700,
                      color:
                        a.variacao_pct === null
                          ? 'var(--text-secondary)'
                          : a.variacao_pct >= 0
                            ? 'var(--success)'
                            : 'var(--danger)',
                    }}
                  >
                    {a.variacao_pct === null
                      ? '—'
                      : `${a.variacao_pct >= 0 ? '+' : ''}${a.variacao_pct.toFixed(1)}%`}
                  </p>
                </div>
              </div>
            </>
          )}
          {i === 'notas-fiscais' && a.notas && (
            <>
              <h3
                style={{
                  marginBottom: 16,
                }}
              >
                Saída de Notas Fiscais — {g}
                {a.resumo && ` | ${a.resumo.qtd} nota(s) | Total: ${v(a.resumo.valor_total)}`}
              </h3>
              {a.notas.length === 0 ? (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma nota autorizada no mês.
                </p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Nº</th>
                      <th>Série</th>
                      <th>Data</th>
                      <th>Cliente</th>
                      <th>Venda</th>
                      <th>Chave</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {a.notas.map((z) => (
                      <tr key={z.id}>
                        <td>{z.numero ?? '-'}</td>
                        <td>{z.serie ?? '-'}</td>
                        <td>{z.data ? new Date(z.data).toLocaleDateString('pt-BR') : '-'}</td>
                        <td>{z.cliente_nome || 'Consumidor'}</td>
                        <td>#{z.venda_id}</td>
                        <td
                          style={{
                            fontSize: 11,
                            fontFamily: 'monospace',
                            wordBreak: 'break-all',
                            maxWidth: 220,
                          }}
                          title={z.chave}
                        >
                          {z.chave || '-'}
                        </td>
                        <td
                          style={{
                            fontWeight: 600,
                          }}
                        >
                          {v(z.valor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
          {(i === 'mais-vendidos' ||
            i === 'estoque-valor' ||
            i === 'por-vendedor' ||
            i === 'comissoes' ||
            i === 'margem-lucro' ||
            i === 'ranking-clientes') &&
            Array.isArray(a) &&
            a.length === 0 && (
              <p
                style={{
                  textAlign: 'center',
                  padding: 20,
                  color: 'var(--text-secondary)',
                }}
              >
                Sem dados para exibir
              </p>
            )}
          {i === 'giro-estoque' && a.produtos && a.produtos.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Sem movimentação no período
            </p>
          )}
          {i === 'vendas' && a.vendas && a.vendas.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma venda no período
            </p>
          )}
        </div>
      )}
    </div>
  );
}
