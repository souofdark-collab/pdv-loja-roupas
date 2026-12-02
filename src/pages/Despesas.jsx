import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { exportPDF } from '../utils/pdfExport';
import { useEscapeKey } from '../utils/useEscapeKey';

export default function Despesas({ user }) {
  const [l, f] = useState([]);
  const [h, y] = useState([]);
  const [p, j] = useState(false);
  const [g, m] = useState(false);
  const [a, s] = useState(null);
  const [d, u] = useState({
    descricao: '',
    valor: '',
    categoria_id: '',
    recorrencia: 'nenhuma',
    vencimento: '',
  });
  const [v, w] = useState({
    nome: '',
    descricao: '',
  });
  const [_, P] = useState(null);
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(p, () => {
    j(false);
    s(null);
  });
  useEscapeKey(g, () => G());
  const [J, z] = useState(() => {
    const V = new Date();
    return `${V.getFullYear()}-${String(V.getMonth() + 1).padStart(2, '0')}`;
  });
  useEffect(() => {
    T();
  }, []);
  const T = () => {
    window.api.get('/api/despesas').then(f);
    window.api.get('/api/despesas-categorias').then(y);
  };
  const q = (V = null) => {
    if (V) {
      s(V.id);
      u({
        descricao: V.descricao,
        valor: V.valor,
        categoria_id: V.categoria_id || '',
        recorrencia: V.recorrencia || 'nenhuma',
        vencimento: V.vencimento || '',
      });
    } else {
      s(null);
      u({
        descricao: '',
        valor: '',
        categoria_id: '',
        recorrencia: 'nenhuma',
        vencimento: '',
      });
    }
    j(true);
  };
  const S = async (V) => {
    V.preventDefault();
    const ce = {
      descricao: (d.descricao || '').trim(),
      valor: Number(d.valor),
      categoria_id: d.categoria_id || null,
      recorrencia: d.recorrencia || 'nenhuma',
      vencimento: d.vencimento || null,
    };
    try {
      await withLoading('Salvando despesa...', () =>
        a ? window.api.put(`/api/despesas/${a}`, ce) : window.api.post('/api/despesas', ce),
      );
      j(false);
      s(null);
      T();
    } catch (L) {
      const ae = getErrorMessage(L);
      showAlert(ae, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const E = async (V) => {
    askConfirm('Excluir esta despesa?', async () => {
      await window.api.delete(`/api/despesas/${V}`);
      T();
    });
  };
  const I = async (V) => {
    V.preventDefault();
    await withLoading('Salvando categoria...', () =>
      _ ? window.api.put(`/api/despesas-categorias/${_}`, v) : window.api.post('/api/despesas-categorias', v),
    );
    w({
      nome: '',
      descricao: '',
    });
    P(null);
    m(false);
    T();
  };
  const G = () => {
    w({
      nome: '',
      descricao: '',
    });
    P(null);
    m(false);
  };
  const te = async (V) => {
    askConfirm('Excluir esta categoria?', async () => {
      await window.api.delete(`/api/despesas-categorias/${V}`);
      T();
    });
  };
  const oe = l.filter((V) => V.data && V.data.startsWith(J));
  const X = oe.reduce((V, ce) => V + Number(ce.valor), 0);
  const fe = (V) => `R$ ${Number(V).toFixed(2)}`;
  const ie = () => {
    const V = ['Descrição', 'Categoria', 'Valor', 'Recorrência', 'Vencimento', 'Data'];
    const ce = oe.map((ae) => [
      ae.descricao,
      ae.categoria_nome || '-',
      fe(ae.valor),
      K(ae.recorrencia),
      ae.vencimento ? new Date(ae.vencimento + 'T00:00:00').toLocaleDateString('pt-BR') : '-',
      new Date(ae.data + 'T00:00:00').toLocaleDateString('pt-BR'),
    ]);
    const L = `Despesas - ${new Date(J + '-01T00:00:00').toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    })}`;
    exportPDF({
      title: L,
      headers: V,
      data: ce,
      footer: `Total: ${fe(X)} | ${oe.length} despesas`,
      filename: `despesas-${J}.pdf`,
    });
  };
  const K = (V) =>
    V === 'mensal'
      ? 'Mensal'
      : V === 'quinzenal'
        ? 'Quinzenal'
        : V === 'anual'
          ? 'Anual'
          : V === 'nenhuma' || !V
            ? 'Única'
            : '-';
  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 24,
        }}
      >
        <h1>Despesas</h1>
        <div
          style={{
            display: 'flex',
            gap: 8,
          }}
        >
          <button className="btn-secondary" onClick={() => m(true)}>
            Categorias
          </button>
          <button className="btn-primary" onClick={() => q()}>
            + Nova Despesa
          </button>
        </div>
      </div>
      <div
        className="card"
        style={{
          marginBottom: 24,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
          }}
        >
          <div
            style={{
              flex: 1,
            }}
          >
            <label
              style={{
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              Mês de referência
            </label>
            <input
              type="month"
              value={J}
              onChange={(V) => z(V.target.value)}
              style={{
                marginTop: 4,
              }}
            />
          </div>
          <div
            style={{
              textAlign: 'right',
            }}
          >
            <p
              style={{
                fontSize: 13,
                color: 'var(--text-secondary)',
                marginBottom: 0,
              }}
            >
              Total do mês
            </p>
            <p
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: 'var(--danger)',
                marginBottom: 0,
              }}
            >
              {fe(X)}
            </p>
          </div>
          <button className="btn-secondary" onClick={ie}>
            Exportar PDF
          </button>
        </div>
      </div>
      {g && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(V) => V.stopPropagation()}
            style={{
              maxWidth: 760,
              width: '92vw',
              maxHeight: '88vh',
              overflowY: 'auto',
            }}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Categorias de Despesas
            </h3>
            <form
              onSubmit={I}
              style={{
                marginBottom: 16,
              }}
            >
              <div className="form-row">
                <div className="form-group">
                  <label>Nome *</label>
                  <input
                    value={v.nome}
                    onChange={(V) =>
                      w({
                        ...v,
                        nome: V.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Descrição</label>
                  <input
                    value={v.descricao}
                    onChange={(V) =>
                      w({
                        ...v,
                        descricao: V.target.value,
                      })
                    }
                  />
                </div>
                <div
                  className="form-group"
                  style={{
                    alignSelf: 'flex-end',
                  }}
                >
                  <button type="submit" className="btn-success">
                    {_ ? 'Atualizar' : 'Salvar'}
                  </button>
                </div>
              </div>
            </form>
            <div
              style={{
                maxHeight: 360,
                overflowY: 'auto',
              }}
            >
              <table>
                <thead>
                  <tr>
                    <th>Nome</th>
                    <th>Descrição</th>
                    <th>Qtd Despesas</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {h.map((V) => (
                    <tr key={V.id}>
                      <td>{V.nome}</td>
                      <td>{V.descricao || '-'}</td>
                      <td>{l.filter((ce) => ce.categoria_id === V.id).length}</td>
                      <td
                        style={{
                          display: 'flex',
                          gap: 4,
                        }}
                      >
                        <button
                          className="btn-warning"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => {
                            P(V.id);
                            w({
                              nome: V.nome,
                              descricao: V.descricao || '',
                            });
                          }}
                        >
                          Editar
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => te(V.id)}
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {h.length === 0 && (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 12,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma categoria cadastrada
                </p>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginTop: 16,
              }}
            >
              <button type="button" className="btn-secondary" onClick={G}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      {p && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(V) => V.stopPropagation()}
            style={{
              maxWidth: 760,
              width: '92vw',
              maxHeight: '88vh',
              overflowY: 'auto',
            }}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              {a ? 'Editar Despesa' : 'Nova Despesa'}
            </h3>
            <form onSubmit={S}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Descrição *</label>
                  <input
                    value={d.descricao}
                    onChange={(V) =>
                      u({
                        ...d,
                        descricao: V.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Valor *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={d.valor}
                    onChange={(V) =>
                      u({
                        ...d,
                        valor: V.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Categoria</label>
                  <select
                    value={d.categoria_id}
                    onChange={(V) =>
                      u({
                        ...d,
                        categoria_id: V.target.value,
                      })
                    }
                  >
                    <option value="">Sem categoria</option>
                    {h.map((V) => (
                      <option key={V.id} value={V.id}>
                        {V.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Recorrência</label>
                  <select
                    value={d.recorrencia}
                    onChange={(V) =>
                      u({
                        ...d,
                        recorrencia: V.target.value,
                      })
                    }
                  >
                    <option value="nenhuma">Única</option>
                    <option value="mensal">Mensal</option>
                    <option value="quinzenal">Quinzenal</option>
                    <option value="anual">Anual</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Vencimento</label>
                  <input
                    type="date"
                    value={d.vencimento}
                    onChange={(V) =>
                      u({
                        ...d,
                        vencimento: V.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  justifyContent: 'flex-end',
                  marginTop: 8,
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    j(false);
                    s(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {a ? 'Atualizar Despesa' : 'Salvar Despesa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="card">
        <div
          style={{
            maxHeight: 480,
            overflowY: 'auto',
          }}
        >
          <table>
            <thead>
              <tr>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>Valor</th>
                <th>Recorrência</th>
                <th>Vencimento</th>
                <th>Data</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {oe.map((V) => (
                <tr key={V.id}>
                  <td>{V.descricao}</td>
                  <td>{V.categoria_nome || '-'}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--danger)',
                    }}
                  >
                    {fe(V.valor)}
                  </td>
                  <td>{K(V.recorrencia)}</td>
                  <td>
                    {V.vencimento ? new Date(V.vencimento + 'T00:00:00').toLocaleDateString('pt-BR') : '-'}
                  </td>
                  <td>{new Date(V.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
                  <td
                    style={{
                      display: 'flex',
                      gap: 4,
                    }}
                  >
                    <button
                      className="btn-warning"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => q(V)}
                    >
                      Editar
                    </button>
                    <button
                      className="btn-danger"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => E(V.id)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {oe.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma despesa neste mês
            </p>
          )}
        </div>
      </div>
      {modalEl}
    </div>
  );
}
