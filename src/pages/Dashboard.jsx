import { useEffect, useState } from 'react';
import { getErrorMessage } from '../utils/errors';

export default function Dashboard({ onOpenModal }) {
  const [l, f] = useState(null);
  const [h, y] = useState(true);
  const [p, j] = useState(null);
  if (
    (useEffect(() => {
      let m = false;
      const a = () => {
        window.api
          .get('/api/relatorios/dashboard')
          .then((d) => {
            if (!m) {
              f(d);
              j(null);
              y(false);
            }
          })
          .catch((d) => {
            if (!m) {
              j(getErrorMessage(d));
              y(false);
            }
          });
      };
      a();
      const s = () => a();
      window.addEventListener('pdv:venda-finalizada', s);
      return () => {
        m = true;
        window.removeEventListener('pdv:venda-finalizada', s);
      };
    }, []),
    h)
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
  if (p)
    return (
      <p
        style={{
          color: 'var(--danger)',
        }}
      >
        Erro ao carregar dados: {p}
      </p>
    );
  if (!l)
    return (
      <p
        style={{
          color: 'var(--danger)',
        }}
      >
        Erro ao carregar dados
      </p>
    );
  const g = (m) => `R$ ${Number(m).toFixed(2)}`;
  return (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Dashboard
      </h1>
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
            {l.vendas_hoje.qtd}
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            {g(l.vendas_hoje.valor)}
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
            {l.vendas_semana.qtd}
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            {g(l.vendas_semana.valor)}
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
            {l.vendas_mes.qtd}
          </p>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
            }}
          >
            {g(l.vendas_mes.valor)}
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
            {g(l.ticket_medio)}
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
        {l.grafico_7dias && l.grafico_7dias.length > 0 ? (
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
              const m = Math.max(...l.grafico_7dias.map((a) => a.valor), 1);
              return l.grafico_7dias.map((a, s) => {
                const d = (a.valor / m) * 140;
                return (
                  <div
                    key={s}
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
                      {a.valor > 0 ? g(a.valor) : '-'}
                    </span>
                    <div
                      style={{
                        width: '100%',
                        height: Math.max(d, 4),
                        background: a.valor > 0 ? 'var(--accent)' : 'var(--border)',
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
                      {a.qtd}
                    </span>
                    <span
                      style={{
                        fontSize: 10,
                        color: 'var(--text-secondary)',
                        textTransform: 'capitalize',
                      }}
                    >
                      {a.label}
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
        const a = [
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
        const s = l.aniversariantes_mes || [];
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
              🎂 Aniversariantes de {a}
            </h3>
            {s.length === 0 ? (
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
                {s.map((d) => (
                  <div
                    key={d.id}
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
                      {String(d.dia).padStart(2, '0')}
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
                        {d.nome}
                      </div>
                      {d.telefone && (
                        <div
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {d.telefone}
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
          {l.top_produtos.length === 0 ? (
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
                {l.top_produtos.map((m, a) => (
                  <tr key={a}>
                    <td>{m.nome}</td>
                    <td>{m.qtd_vendida}</td>
                    <td>{g(m.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {l.estoque_baixo.length > 0 && (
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
            ⚠️ Atenção: Estoque Baixo ({l.estoque_baixo.length}{' '}
            {l.estoque_baixo.length === 1 ? 'item' : 'itens'})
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
              {l.estoque_baixo.map((m, a) => (
                <tr
                  key={a}
                  style={
                    m.quantidade === 0
                      ? {
                          background: 'rgba(220,53,69,0.1)',
                        }
                      : {}
                  }
                >
                  <td>
                    <strong>{m.produto_nome}</strong>
                  </td>
                  <td>{m.tamanho}</td>
                  <td>{m.cor}</td>
                  <td>
                    <span className={`badge ${(m.quantidade === 0, 'badge-danger')}`}>{m.quantidade}</span>
                  </td>
                  <td>{m.minimo}</td>
                  <td
                    style={{
                      color: 'var(--danger)',
                      fontWeight: 600,
                    }}
                  >
                    {m.quantidade === 0 ? 'SEM ESTOQUE' : `-${m.minimo - m.quantidade}`}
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
