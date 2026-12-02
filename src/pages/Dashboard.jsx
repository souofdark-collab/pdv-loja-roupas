import { useEffect, useState } from 'react';
import { getErrorMessage } from '../utils/errors';
export default function Dashboard({ onOpenModal }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(null);
  if (
    (useEffect(() => {
      let cancelado = false;
      const carregarDados = () => {
        window.api
          .get('/api/relatorios/dashboard')
          .then((res) => {
            if (!cancelado) {
              setData(res);
              setErro(null);
              setLoading(false);
            }
          })
          .catch((err) => {
            if (!cancelado) {
              setErro(getErrorMessage(err));
              setLoading(false);
            }
          });
      };
      carregarDados();
      const handleVendaFinalizada = () => carregarDados();
      window.addEventListener('pdv:venda-finalizada', handleVendaFinalizada);
      return () => {
        cancelado = true;
        window.removeEventListener('pdv:venda-finalizada', handleVendaFinalizada);
      };
    }, []),
    loading)
  )
    return (
      <p
        style={{
          color: 'var(--text-secondary)',
        }}
      >
        Carregando...
      </p>
    );
  if (erro)
    return (
      <p
        style={{
          color: 'var(--danger)',
        }}
      >
        Erro ao carregar dados: {erro}
      </p>
    );
  if (!data)
    return (
      <p
        style={{
          color: 'var(--danger)',
        }}
      >
        Erro ao carregar dados
      </p>
    );
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  return (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Dashboard
      </h1>
      {data.aviso_backup && (
        <div
          style={{
            marginBottom: 16,
            padding: '12px 16px',
            borderRadius: 8,
            border: '1px solid var(--danger)',
            background: 'rgba(200,0,0,0.08)',
            color: 'var(--text-primary)',
            fontSize: 14,
          }}
        >
          <strong>⚠ Backup:</strong> {data.aviso_backup}
        </div>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <div
          className="card"
          style={{
            cursor: 'pointer',
            textAlign: 'center',
            padding: '20px 16px',
          }}
          onClick={() => onOpenModal('pdv')}
        >
          <p
            style={{
              fontSize: 24,
              marginBottom: 4,
            }}
          >
            🛒
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            Iniciar Venda
          </p>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--accent)',
              marginBottom: 0,
            }}
          >
            F1
          </p>
        </div>
        <div
          className="card"
          style={{
            cursor: 'pointer',
            textAlign: 'center',
            padding: '20px 16px',
          }}
          onClick={() => onOpenModal('vendas-hoje')}
        >
          <p
            style={{
              fontSize: 24,
              marginBottom: 4,
            }}
          >
            📋
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            Vendas Hoje
          </p>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--accent)',
              marginBottom: 0,
            }}
          >
            F6
          </p>
        </div>
        <div
          className="card"
          style={{
            cursor: 'pointer',
            textAlign: 'center',
            padding: '20px 16px',
          }}
          onClick={() => onOpenModal('vendas-semana')}
        >
          <p
            style={{
              fontSize: 24,
              marginBottom: 4,
            }}
          >
            📊
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            Vendas na Semana
          </p>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--accent)',
              marginBottom: 0,
            }}
          >
            F7
          </p>
        </div>
        <div
          className="card"
          style={{
            cursor: 'pointer',
            textAlign: 'center',
            padding: '20px 16px',
          }}
          onClick={() => onOpenModal('vendas-mes')}
        >
          <p
            style={{
              fontSize: 24,
              marginBottom: 4,
            }}
          >
            📅
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            Vendas no Mês
          </p>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--accent)',
              marginBottom: 0,
            }}
          >
            F8
          </p>
        </div>
        <div
          className="card"
          style={{
            cursor: 'pointer',
            textAlign: 'center',
            padding: '20px 16px',
          }}
          onClick={() => onOpenModal('vendas-geral')}
        >
          <p
            style={{
              fontSize: 24,
              marginBottom: 4,
            }}
          >
            📜
          </p>
          <p
            style={{
              fontSize: 14,
              fontWeight: 600,
              marginBottom: 4,
            }}
          >
            Histórico de Vendas
          </p>
          <p
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: 'var(--accent)',
              marginBottom: 0,
            }}
          >
            F9
          </p>
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div className="card">
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Vendas Hoje
          </p>
          <p
            style={{
              fontSize: 32,
              fontWeight: 700,
              color: 'var(--accent)',
            }}
          >
            {data.vendas_hoje.qtd}
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            {formatCurrency(data.vendas_hoje.valor)}
          </p>
        </div>
        <div className="card">
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Vendas na Semana
          </p>
          <p
            style={{
              fontSize: 32,
              fontWeight: 700,
              color: 'var(--success)',
            }}
          >
            {data.vendas_semana.qtd}
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            {formatCurrency(data.vendas_semana.valor)}
          </p>
        </div>
        <div className="card">
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Vendas no Mês
          </p>
          <p
            style={{
              fontSize: 32,
              fontWeight: 700,
              color: 'var(--warning)',
            }}
          >
            {data.vendas_mes.qtd}
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            {formatCurrency(data.vendas_mes.valor)}
          </p>
        </div>
        <div className="card">
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Ticket Médio (Mês)
          </p>
          <p
            style={{
              fontSize: 32,
              fontWeight: 700,
            }}
          >
            {formatCurrency(data.ticket_medio)}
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
            marginBottom: 16,
          }}
        >
          Vendas - Últimos 7 Dias
        </h3>
        {data.grafico_7dias && data.grafico_7dias.length > 0 ? (
          <div
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'flex-end',
              height: 180,
              padding: '0 10px',
            }}
          >
            {(() => {
              const maiorValor = Math.max(...data.grafico_7dias.map((dia) => dia.valor), 1);
              return data.grafico_7dias.map((diaGrafico, idx) => {
                const alturaBarra = (diaGrafico.valor / maiorValor) * 140;
                return (
                  <div
                    key={idx}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {diaGrafico.valor > 0 ? formatCurrency(diaGrafico.valor) : '-'}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        height: Math.max(alturaBarra, 4),
                        background: diaGrafico.valor > 0 ? 'var(--accent)' : 'var(--border)',
                        borderRadius: '4px 4px 0 0',
                        transition: 'height 0.3s',
                        minHeight: 4,
                      }}
                    />
                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {diaGrafico.qtd}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        color: 'var(--text-secondary)',
                        textTransform: 'capitalize',
                      }}
                    >
                      {diaGrafico.label}
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        ) : (
          <p
            style={{
              color: 'var(--text-secondary)',
              textAlign: 'center',
              padding: 40,
            }}
          >
            Nenhuma venda registrada ainda
          </p>
        )}
      </div>
      {(() => {
        const nomeMes = [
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
        ][new Date().getMonth()];
        const aniversariantes = data.aniversariantes_mes || [];
        return (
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
              🎂 Aniversariantes de {nomeMes}
            </h3>
            {aniversariantes.length === 0 ? (
              <p
                style={{
                  color: 'var(--text-secondary)',
                }}
              >
                Nenhum aniversariante este mês
              </p>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
                  gap: 8,
                }}
              >
                {aniversariantes.map((aniversariante) => (
                  <div
                    key={aniversariante.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px',
                      background: 'var(--bg-card)',
                      borderRadius: 6,
                    }}
                  >
                    <div
                      style={{
                        minWidth: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: 'var(--accent)',
                        color: 'white',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 14,
                      }}
                    >
                      {String(aniversariante.dia).padStart(2, '0')}
                    </div>
                    <div
                      style={{
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 14,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {aniversariante.nome}
                      </div>
                      {aniversariante.telefone && (
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {aniversariante.telefone}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr',
          gap: 16,
        }}
      >
        <div className="card">
          <h3
            style={{
              marginBottom: 16,
            }}
          >
            Mais Vendidos (7 dias)
          </h3>
          {data.top_produtos.length === 0 ? (
            <p
              style={{
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma venda recente
            </p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Qtd</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {data.top_produtos.map((produto, idx) => (
                  <tr key={idx}>
                    <td>{produto.nome}</td>
                    <td>{produto.qtd_vendida}</td>
                    <td>{formatCurrency(produto.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {data.estoque_baixo.length > 0 && (
        <div
          className="card"
          style={{
            marginTop: 16,
            border: '1px solid var(--danger)',
            background: 'rgba(220,53,69,0.05)',
          }}
        >
          <h3
            style={{
              marginBottom: 4,
              color: 'var(--danger)',
            }}
          >
            ⚠️ Atenção: Estoque Baixo ({data.estoque_baixo.length}{' '}
            {data.estoque_baixo.length === 1 ? 'item' : 'itens'})
          </h3>
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              marginBottom: 12,
            }}
          >
            Os seguintes produtos precisam de reposição urgente:
          </p>
          <table>
            <thead>
              <tr>
                <th>Produto</th>
                <th>Tamanho</th>
                <th>Cor</th>
                <th>Qtd Atual</th>
                <th>Qtd Mínima</th>
                <th>Falta</th>
              </tr>
            </thead>
            <tbody>
              {data.estoque_baixo.map((item, idx) => (
                <tr
                  key={idx}
                  style={
                    item.quantidade === 0
                      ? {
                          background: 'rgba(220,53,69,0.1)',
                        }
                      : {}
                  }
                >
                  <td>
                    <strong>{item.produto_nome}</strong>
                  </td>
                  <td>{item.tamanho}</td>
                  <td>{item.cor}</td>
                  <td>
                    <span className={`badge ${(item.quantidade === 0, 'badge-danger')}`}>
                      {item.quantidade}
                    </span>
                  </td>
                  <td>{item.minimo}</td>
                  <td
                    style={{
                      color: 'var(--danger)',
                      fontWeight: 600,
                    }}
                  >
                    {item.quantidade === 0 ? 'SEM ESTOQUE' : `-${item.minimo - item.quantidade}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
