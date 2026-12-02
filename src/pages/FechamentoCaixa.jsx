import { useEffect, useState } from 'react';
import { exportPDF } from '../utils/pdfExport';
function hojeISO(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}
function mesAtualISO(data = new Date()) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}`;
}
export default function FechamentoCaixa({ user }) {
  const [fechamento, setFechamento] = useState(null);
  const [periodo, setPeriodo] = useState('diario');
  const [data, setData] = useState(hojeISO());
  const [mes, setMes] = useState(mesAtualISO());
  const [quinzena, setQuinzena] = useState('1');
  const [erroCarga, setErroCarga] = useState(null);
  useEffect(() => {
    loadFechamento();
  }, [periodo, data, mes, quinzena]);
  const getDateRange = () => {
    if (periodo === 'diario')
      return {
        data_inicio: data,
        data_fim: data,
      };
    const [anoRef, mesNumero] = mes.split('-').map(Number);
    const ultimoDia = new Date(anoRef, mesNumero, 0).getDate();
    return periodo === 'quinzenal'
      ? quinzena === '1'
        ? {
            data_inicio: `${mes}-01`,
            data_fim: `${mes}-15`,
          }
        : {
            data_inicio: `${mes}-16`,
            data_fim: `${mes}-${String(ultimoDia).padStart(2, '0')}`,
          }
      : {
          data_inicio: `${mes}-01`,
          data_fim: `${mes}-${String(ultimoDia).padStart(2, '0')}`,
        };
  };
  const loadFechamento = () => {
    const { data_inicio, data_fim } = getDateRange();
    window.api
      .get(`/api/relatorios/fechamento?data_inicio=${data_inicio}&data_fim=${data_fim}`)
      .then((dados) => {
        setErroCarga(null);
        setFechamento(dados);
      })
      .catch((err) => setErroCarga(err?.message || 'Falha ao carregar o fechamento'));
  };
  const getPeriodoLabel = () => {
    const { data_inicio, data_fim } = getDateRange();
    if (periodo === 'diario') return new Date(data_inicio + 'T00:00:00').toLocaleDateString('pt-BR');
    if (periodo === 'quinzenal') {
      const nomeQuinzena = quinzena === '1' ? '1ª Quinzena' : '2ª Quinzena';
      const [anoQuinzena, mesQuinzena] = mes.split('-');
      return `${nomeQuinzena} de ${new Date(
        Number(anoQuinzena),
        Number(mesQuinzena) - 1,
        1,
      ).toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      })}`;
    }
    const [anoMensal, mesMensal] = mes.split('-');
    return new Date(Number(anoMensal), Number(mesMensal) - 1, 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  };
  const getFilename = () => {
    const { data_inicio, data_fim } = getDateRange();
    return periodo === 'diario'
      ? `fechamento-caixa-${data_inicio}.pdf`
      : periodo === 'quinzenal'
        ? `fechamento-quinzenal-${data_inicio}-${data_fim}.pdf`
        : `fechamento-mensal-${mes}.pdf`;
  };
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  const exportToPDF = () => {
    if (!fechamento) return;
    const titulo = `Fechamento de Caixa - ${getPeriodoLabel()}`;
    const cabecalhos = ['Resumo', 'Valor'];
    const linhas = [
      ['Total Vendas', formatCurrency(fechamento.total_vendas)],
      ['Despesas', formatCurrency(fechamento.total_despesas)],
      [
        'Devoluções',
        fechamento.devolucoes_qtd > 0
          ? `-${formatCurrency(fechamento.total_devolucoes)} (${fechamento.devolucoes_qtd}x)`
          : 'Nenhuma',
      ],
      [
        'Taxas Cartão',
        fechamento.total_taxas_cartao > 0 ? `-${formatCurrency(fechamento.total_taxas_cartao)}` : 'Nenhuma',
      ],
      ['Líquido', formatCurrency(fechamento.liquido)],
      ['Total em Caixa', formatCurrency(fechamento.dinheiro_em_caixa)],
      ['Ticket Médio', formatCurrency(fechamento.ticket_medio)],
    ];
    if (fechamento.por_pagamento && fechamento.por_pagamento.some((pagamento) => pagamento.qtd > 0)) {
      linhas.push(['', '']);
      linhas.push(['Forma de Pagamento', 'Qtd / Total']);
      fechamento.por_pagamento
        .filter((pagamento) => pagamento.qtd > 0)
        .forEach((pagamento) => {
          linhas.push([pagamento.nome, `${pagamento.qtd} - ${formatCurrency(pagamento.total)}`]);
        });
    }
    if (fechamento.por_usuario && fechamento.por_usuario.length > 0) {
      linhas.push(['', '']);
      linhas.push(['Vendedor', 'Qtd / Total']);
      fechamento.por_usuario.forEach((vendedor) => {
        linhas.push([vendedor.nome, `${vendedor.qtd} - ${formatCurrency(vendedor.total)}`]);
      });
    }
    if (fechamento.vendas_detalhes && fechamento.vendas_detalhes.length > 0) {
      linhas.push(['', '']);
      linhas.push(['# Venda', 'Data / Pagamento / Total / Taxa / Líquido']);
      fechamento.vendas_detalhes.forEach((venda) => {
        const descricaoVenda = `${new Date(venda.data).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        })} - ${venda.forma_pagamento}${venda.parcelas > 1 ? ` ${venda.parcelas}x` : ''} - ${formatCurrency(venda.total)}`;
        const textoTaxa =
          venda.valor_taxa_cartao > 0
            ? ` - Taxa ${Number(venda.taxa_cartao_pct).toFixed(2)}%: -${formatCurrency(venda.valor_taxa_cartao)} - Líq: ${formatCurrency(venda.valor_liquido)}`
            : '';
        linhas.push([`#${venda.id}`, descricaoVenda + textoTaxa]);
      });
    }
    const rodape = `Total: ${formatCurrency(fechamento.total_vendas)} | Líquido: ${formatCurrency(fechamento.liquido)}`;
    exportPDF({
      title: titulo,
      headers: cabecalhos,
      data: linhas,
      footer: rodape,
      filename: getFilename(),
    });
  };
  return fechamento ? (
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
            value={periodo}
            onChange={(evt) => setPeriodo(evt.target.value)}
            style={{
              width: 'auto',
            }}
          >
            <option value="diario">Diário</option>
            <option value="quinzenal">Quinzenal</option>
            <option value="mensal">Mensal</option>
          </select>
          {periodo === 'diario' && (
            <input
              type="date"
              value={data}
              onChange={(evt) => setData(evt.target.value)}
              style={{
                width: 'auto',
              }}
            />
          )}
          {(periodo === 'quinzenal' || periodo === 'mensal') && (
            <input
              type="month"
              value={mes}
              onChange={(evt) => setMes(evt.target.value)}
              style={{
                width: 'auto',
              }}
            />
          )}
          {periodo === 'quinzenal' && (
            <select
              value={quinzena}
              onChange={(evt) => setQuinzena(evt.target.value)}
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
            onClick={exportToPDF}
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
          {getPeriodoLabel()}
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
            {formatCurrency(fechamento.total_vendas)}
          </p>
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            {fechamento.vendas} vendas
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
            {formatCurrency(fechamento.total_despesas)}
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
            {fechamento.devolucoes_qtd > 0
              ? `-${formatCurrency(fechamento.total_devolucoes)}`
              : formatCurrency(0)}
          </p>
          <p
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
            }}
          >
            {fechamento.devolucoes_qtd} devolução(ões)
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
            {fechamento.total_taxas_cartao > 0
              ? `-${formatCurrency(fechamento.total_taxas_cartao)}`
              : formatCurrency(0)}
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
              color: fechamento.liquido >= 0 ? 'var(--success)' : 'var(--danger)',
            }}
          >
            {formatCurrency(fechamento.liquido)}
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
            {formatCurrency(fechamento.dinheiro_em_caixa)}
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
            {formatCurrency(fechamento.ticket_medio)}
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
            {fechamento.por_pagamento
              .filter((pagamento) => pagamento.qtd > 0)
              .map((pagamento) => (
                <tr key={pagamento.nome}>
                  <td>{pagamento.nome}</td>
                  <td>{pagamento.qtd}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent)',
                    }}
                  >
                    {formatCurrency(pagamento.total)}
                  </td>
                </tr>
              ))}
            {fechamento.por_pagamento.every((pagamento) => pagamento.qtd === 0) && (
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
      {fechamento.por_usuario.length > 0 && (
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
              {fechamento.por_usuario.map((vendedor) => (
                <tr key={vendedor.usuario_id}>
                  <td>{vendedor.nome}</td>
                  <td>{vendedor.qtd}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent)',
                    }}
                  >
                    {formatCurrency(vendedor.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {fechamento.vendas_detalhes.length > 0 && (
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
                {fechamento.vendas_detalhes.map((venda) => (
                  <tr key={venda.id}>
                    <td>{venda.id}</td>
                    <td>
                      {new Date(venda.data).toLocaleString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td>
                      {venda.forma_pagamento}
                      {venda.parcelas > 1 ? ` ${venda.parcelas}x` : ''}
                    </td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: 'var(--accent)',
                      }}
                    >
                      {formatCurrency(venda.total)}
                    </td>
                    <td
                      style={{
                        color: venda.valor_taxa_cartao > 0 ? 'var(--danger)' : 'var(--text-secondary)',
                      }}
                    >
                      {venda.valor_taxa_cartao > 0
                        ? `-${formatCurrency(venda.valor_taxa_cartao)} (${Number(venda.taxa_cartao_pct).toFixed(2)}%)`
                        : '—'}
                    </td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: 'var(--success)',
                      }}
                    >
                      {venda.valor_taxa_cartao > 0
                        ? formatCurrency(venda.valor_liquido)
                        : formatCurrency(venda.total)}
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
    <p style={{ color: erroCarga ? 'var(--danger)' : undefined }}>
      {erroCarga ? 'Não foi possível carregar o fechamento: ' + erroCarga : 'Carregando...'}
    </p>
  );
}
