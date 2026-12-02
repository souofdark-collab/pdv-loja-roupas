import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { useEscapeKey } from '../utils/useEscapeKey';

export default function Promocoes() {
  const [i, l] = useState([]);
  const [f, h] = useState([]);
  const [y, p] = useState([]);
  const [j, g] = useState(false);
  const [m, a] = useState(null);
  const [s, d] = useState({
    nome: '',
    tipo: 'percentual',
    valor: '',
    inicio: '',
    fim: '',
    aplicavel_a: 'tudo',
    ativa: 1,
  });
  const [u, v] = useState([]);
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(j, () => {
    d({
      nome: '',
      tipo: 'percentual',
      valor: '',
      inicio: '',
      fim: '',
      aplicavel_a: 'tudo',
      ativa: 1,
    });
    v([]);
    g(false);
    a(null);
  });
  useEffect(() => {
    A();
  }, []);
  const A = () => {
    window.api.get('/api/promocoes').then(l);
    window.api.get('/api/categorias').then(h);
    window.api.get('/api/produtos').then(p);
  };
  const $ = (S = null) => {
    if (S) {
      a(S.id);
      d({
        nome: S.nome,
        tipo: S.tipo,
        valor: S.valor,
        inicio: S.inicio || '',
        fim: S.fim || '',
        aplicavel_a: S.aplicavel_a,
        ativa: S.ativa,
      });
      window.api
        .get(`/api/promocoes/${S.id}/regras`)
        .then((E) => {
          v(E || []);
          g(true);
        })
        .catch(() => {
          v([]);
          g(true);
        });
      return;
    } else {
      a(null);
      d({
        nome: '',
        tipo: 'percentual',
        valor: '',
        inicio: '',
        fim: '',
        aplicavel_a: 'tudo',
        ativa: 1,
      });
      v([]);
    }
    g(true);
  };
  const ee = async (S) => {
    S.preventDefault();
    const E = {
      ...s,
      valor: Number(s.valor),
      ativa: Number(s.ativa),
      regras: u,
    };
    try {
      await withLoading('Salvando promoção...', () =>
        m ? window.api.put(`/api/promocoes/${m}`, E) : window.api.post('/api/promocoes', E),
      );
      d({
        nome: '',
        tipo: 'percentual',
        valor: '',
        inicio: '',
        fim: '',
        aplicavel_a: 'tudo',
        ativa: 1,
      });
      v([]);
      g(false);
      a(null);
      A();
    } catch (I) {
      const G = getErrorMessage(I);
      showAlert(G, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const J = () => {
    if (s.aplicavel_a === 'categoria') {
      v([
        ...u,
        {
          categoria_id: '',
          produto_id: null,
        },
      ]);
    } else {
      if (s.aplicavel_a === 'produto') {
        v([
          ...u,
          {
            categoria_id: null,
            produto_id: '',
          },
        ]);
      }
    }
  };
  const z = (S, E, I) => {
    v(
      u.map((G, te) =>
        te === S
          ? {
              ...G,
              [E]: I,
            }
          : G,
      ),
    );
  };
  const T = async (S) => {
    askConfirm('Excluir esta promoção?', async () => {
      try {
        await window.api.delete(`/api/promocoes/${S}`);
        A();
      } catch (E) {
        const I = getErrorMessage(E);
        showAlert(I, {
          title: 'Erro ao excluir',
          danger: true,
        });
      }
    });
  };
  const q = (S) => `R$ ${Number(S).toFixed(2)}`;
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
        <h1>Promoções</h1>
        <button className="btn-primary" onClick={() => $()}>
          + Nova Promoção
        </button>
      </div>
      {j && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(S) => S.stopPropagation()}
            style={{
              maxWidth: 820,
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
              {m ? 'Editar Promoção' : 'Nova Promoção'}
            </h3>
            <form onSubmit={ee}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Nome *</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={s.nome}
                    onChange={(S) =>
                      d({
                        ...s,
                        nome: S.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Tipo *</label>
                  <select
                    value={s.tipo}
                    onChange={(S) =>
                      d({
                        ...s,
                        tipo: S.target.value,
                      })
                    }
                  >
                    <option value="percentual">Percentual (%)</option>
                    <option value="valor">Valor Fixo (R$)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Valor *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={s.valor}
                    onChange={(S) =>
                      d({
                        ...s,
                        valor: S.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Início</label>
                  <input
                    type="date"
                    value={s.inicio}
                    onChange={(S) =>
                      d({
                        ...s,
                        inicio: S.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Fim</label>
                  <input
                    type="date"
                    value={s.fim}
                    onChange={(S) =>
                      d({
                        ...s,
                        fim: S.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Aplicável a</label>
                  <select
                    value={s.aplicavel_a}
                    onChange={(S) =>
                      d({
                        ...s,
                        aplicavel_a: S.target.value,
                        regras: [],
                      })
                    }
                  >
                    <option value="tudo">Toda a Loja</option>
                    <option value="categoria">Categoria Específica</option>
                    <option value="produto">Produto Específico</option>
                  </select>
                </div>
              </div>
              {s.aplicavel_a !== 'tudo' && (
                <div className="form-group">
                  <label>Regras</label>
                  {u.map((S, E) => (
                    <div
                      key={E}
                      style={{
                        display: 'flex',
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      {s.aplicavel_a === 'categoria' && (
                        <select value={S.categoria_id} onChange={(I) => z(E, 'categoria_id', I.target.value)}>
                          <option value="">Selecione categoria...</option>
                          {f.map((I) => (
                            <option key={I.id} value={I.id}>
                              {I.nome}
                            </option>
                          ))}
                        </select>
                      )}
                      {s.aplicavel_a === 'produto' && (
                        <select value={S.produto_id} onChange={(I) => z(E, 'produto_id', I.target.value)}>
                          <option value="">Selecione produto...</option>
                          {y.map((I) => (
                            <option key={I.id} value={I.id}>
                              {I.nome}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={J}
                    style={{
                      marginTop: 8,
                    }}
                  >
                    + Adicionar Regra
                  </button>
                </div>
              )}
              <div className="form-group">
                <label>Status</label>
                <select
                  value={s.ativa}
                  onChange={(S) =>
                    d({
                      ...s,
                      ativa: Number(S.target.value),
                    })
                  }
                >
                  <option value={1}>Ativa</option>
                  <option value={0}>Inativa</option>
                </select>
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
                    g(false);
                    a(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {m ? 'Atualizar Promoção' : 'Salvar Promoção'}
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
                <th>Nome</th>
                <th>Tipo</th>
                <th>Valor</th>
                <th>Início</th>
                <th>Fim</th>
                <th>Aplicável</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {i.map((S) => (
                <tr key={S.id}>
                  <td>{S.nome}</td>
                  <td>{S.tipo === 'percentual' ? '%' : 'R$'}</td>
                  <td>{S.tipo === 'percentual' ? `${S.valor}%` : q(S.valor)}</td>
                  <td>{S.inicio ? new Date(S.inicio).toLocaleDateString('pt-BR') : '-'}</td>
                  <td>{S.fim ? new Date(S.fim).toLocaleDateString('pt-BR') : '-'}</td>
                  <td>{S.aplicavel_a}</td>
                  <td>
                    {S.ativa ? (
                      <span className="badge badge-success">Ativa</span>
                    ) : (
                      <span className="badge badge-danger">Inativa</span>
                    )}
                  </td>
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
                      onClick={() => $(S)}
                    >
                      Editar
                    </button>
                    <button
                      className="btn-danger"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => T(S.id)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {i.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma promoção cadastrada
            </p>
          )}
        </div>
      </div>
      {modalEl}
    </div>
  );
}
