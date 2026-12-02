import { useEffect, useMemo, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { fuzzyMatch } from '../utils/fuzzySearch';
import { exportPDF } from '../utils/pdfExport';
import { useEscapeKey } from '../utils/useEscapeKey';

function ProdutoSearch({ produtos, value, onChange, placeholder, autoFocus }) {
  const [p, j] = useState('');
  const [g, m] = useState(false);
  const a = produtos.find((d) => String(d.id) === String(value));
  const s = p ? produtos.filter((d) => fuzzyMatch(d.nome, p)) : produtos;
  return (
    <div>
      <input
        value={g ? p : a ? a.nome : ''}
        placeholder={a ? a.nome : placeholder || 'Buscar produto...'}
        autoFocus={autoFocus}
        onFocus={() => {
          m(true);
          j('');
        }}
        onChange={(d) => {
          j(d.target.value);
          m(true);
        }}
        onBlur={() => setTimeout(() => m(false), 150)}
      />
      {g && (
        <div
          style={{
            marginTop: 4,
            maxHeight: 220,
            overflowY: 'auto',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            borderRadius: 6,
          }}
        >
          {value && (
            <div
              onMouseDown={() => {
                onChange('');
                m(false);
                j('');
              }}
              style={{
                padding: '8px 10px',
                cursor: 'pointer',
                borderBottom: '1px solid var(--border)',
                color: 'var(--text-secondary)',
                fontSize: 13,
              }}
            >
              Limpar seleção
            </div>
          )}
          {s.length === 0 ? (
            <div
              style={{
                padding: '8px 10px',
                color: 'var(--text-secondary)',
                fontSize: 13,
              }}
            >
              Nenhum produto encontrado
            </div>
          ) : (
            s.slice(0, 100).map((d) => (
              <div
                key={d.id}
                onMouseDown={() => {
                  onChange(String(d.id));
                  m(false);
                  j('');
                }}
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                {d.nome}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function EstoqueSearch({ estoque, produtos, value, onChange, placeholder }) {
  const [p, j] = useState('');
  const [g, m] = useState(false);
  const a = estoque.filter((w) => w.quantidade > 0);
  const s = (w) => {
    const _ = produtos.find((P) => P.id === w.produto_id);
    return _ ? _.nome : w.produto_nome || `#${w.produto_id}`;
  };
  const d = (w) => `${s(w)} (${w.tamanho || '-'}/${w.cor || '-'}) — disp: ${w.quantidade}`;
  const u = a.find((w) => String(w.id) === String(value));
  const v = p ? a.filter((w) => fuzzyMatch(`${s(w)} ${w.tamanho || ''} ${w.cor || ''}`, p)) : a;
  return (
    <div>
      <input
        value={g ? p : u ? d(u) : ''}
        placeholder={u ? d(u) : placeholder || 'Buscar por nome, tamanho ou cor...'}
        onFocus={() => {
          m(true);
          j('');
        }}
        onChange={(w) => {
          j(w.target.value);
          m(true);
        }}
        onBlur={() => setTimeout(() => m(false), 150)}
      />
      {g && (
        <div
          style={{
            marginTop: 4,
            maxHeight: 220,
            overflowY: 'auto',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            borderRadius: 6,
          }}
        >
          {value && (
            <div
              onMouseDown={() => {
                onChange('');
                m(false);
                j('');
              }}
              style={{
                padding: '8px 10px',
                cursor: 'pointer',
                borderBottom: '1px solid var(--border)',
                color: 'var(--text-secondary)',
                fontSize: 13,
              }}
            >
              Limpar seleção
            </div>
          )}
          {v.length === 0 ? (
            <div
              style={{
                padding: '8px 10px',
                color: 'var(--text-secondary)',
                fontSize: 13,
              }}
            >
              Nenhum item encontrado
            </div>
          ) : (
            v.slice(0, 100).map((w) => (
              <div
                key={w.id}
                onMouseDown={() => {
                  onChange(String(w.id));
                  m(false);
                  j('');
                }}
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                {d(w)}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default function Trocas({ user }) {
  const [l, f] = useState([]);
  const [h, y] = useState([]);
  const [p, j] = useState([]);
  const [g, m] = useState(false);
  const [a, s] = useState([]);
  const [d, u] = useState({
    venda_id: '',
    produto_id: '',
    motivo: '',
    tipo: 'troca',
    novo_estoque_id: '',
    observacao: '',
  });
  const [v, w] = useState([]);
  const [_, P] = useState('todas');
  const { askInput, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(g, () => q());
  useEffect(() => {
    z();
  }, []);
  useEffect(() => {
    if (!d.venda_id) {
      w([]);
      return;
    }
    let X = false;
    window.api
      .get(`/api/vendas/${d.venda_id}`)
      .then((fe) => {
        if (!X) {
          w(fe.itens || []);
        }
      })
      .catch(() => {
        if (!X) {
          w([]);
        }
      });
    return () => {
      X = true;
    };
  }, [d.venda_id]);
  const J = useMemo(() => {
    if (!d.venda_id || v.length === 0) return p;
    const X = new Set(v.map((fe) => fe.produto_id));
    return p.filter((fe) => X.has(fe.id));
  }, [d.venda_id, v, p]);
  const z = () => {
    window.api.get('/api/trocas').then(f);
    window.api.get('/api/vendas').then(y);
    window.api.get('/api/produtos').then(j);
    window.api.get('/api/estoque').then(s);
  };
  const T = () => {
    u({
      venda_id: '',
      produto_id: '',
      motivo: '',
      tipo: 'troca',
      novo_estoque_id: '',
      observacao: '',
    });
  };
  const q = () => {
    T();
    m(false);
  };
  const S = async (X) => {
    if ((X.preventDefault(), !d.produto_id)) {
      showAlert('Selecione o produto a ser trocado/devolvido.', {
        title: 'Campo obrigatório',
        danger: true,
      });
      return;
    }
    try {
      const fe = d.novo_estoque_id ? a.find((ie) => String(ie.id) === String(d.novo_estoque_id)) : null;
      await withLoading('Registrando troca...', () =>
        window.api.post('/api/trocas', {
          ...d,
          venda_id: d.venda_id ? Number(d.venda_id) : null,
          produto_id: Number(d.produto_id),
          novo_estoque_id: fe ? fe.id : null,
          novo_produto_id: fe ? fe.produto_id : null,
          usuario_id: user.id,
        }),
      );
      T();
      m(false);
      z();
    } catch (fe) {
      const ie = getErrorMessage(fe);
      showAlert(ie, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const E = async (X, fe) => {
    const ie = async (K) => {
      try {
        await withLoading('Atualizando troca...', () => window.api.put(`/api/trocas/${X}`, K));
        z();
      } catch (V) {
        const ce = getErrorMessage(V);
        showAlert(ce, {
          title: 'Erro ao atualizar',
          danger: true,
        });
      }
    };
    if (fe === 'recusada') {
      askInput(
        'Motivo da recusa',
        async (K) => {
          await ie({
            status: 'recusada',
            observacao: K || undefined,
          });
        },
        {
          title: 'Recusar troca',
          placeholder: 'Digite o motivo...',
          confirmLabel: 'Confirmar',
          danger: true,
        },
      );
    } else {
      await ie({
        status: fe,
      });
    }
  };
  const I = (X) => `R$ ${Number(X).toFixed(2)}`;
  const G = () => {
    const X = ['#', 'Data', 'Tipo', 'Produto', 'Motivo', 'Status', 'Obs.'];
    const fe = te.map((K) => [
      K.id,
      K.criado_em ? new Date(K.criado_em).toLocaleString('pt-BR') : '-',
      K.tipo === 'troca' ? 'Troca' : 'Devolução',
      (p.find((V) => V.id === K.produto_id) || {}).nome || '-',
      K.motivo,
      K.status === 'pendente' ? 'Pendente' : K.status === 'concluida' ? 'Concluída' : 'Recusada',
      K.observacao || '-',
    ]);
    const ie = _ === 'todas' ? 'Controle de Trocas' : `Trocas - ${_.charAt(0).toUpperCase() + _.slice(1)}`;
    exportPDF({
      title: ie,
      headers: X,
      data: fe,
      footer: `${te.length} trocas | ${oe} pendente(s)`,
      filename: `trocas-${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };
  const te = _ === 'todas' ? l : l.filter((X) => X.status === _);
  const oe = l.filter((X) => X.status === 'pendente').length;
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
        <h1>
          Controle de Trocas{' '}
          {oe > 0 && (
            <span
              className="badge badge-warning"
              style={{
                marginLeft: 8,
              }}
            >
              {oe} pendente(s)
            </span>
          )}
        </h1>
        <div
          style={{
            display: 'flex',
            gap: 8,
          }}
        >
          <button className="btn-secondary" onClick={G}>
            Exportar PDF
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              T();
              m(true);
            }}
          >
            + Nova Troca/Devolução
          </button>
        </div>
      </div>
      {g && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(X) => X.stopPropagation()}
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
              Registrar Troca ou Devolução
            </h3>
            <form onSubmit={S}>
              <div className="form-row">
                <div className="form-group">
                  <label>Venda Referente</label>
                  <select
                    value={d.venda_id}
                    onChange={(X) =>
                      u({
                        ...d,
                        venda_id: X.target.value,
                        produto_id: '',
                      })
                    }
                    autoFocus
                  >
                    <option value="">Sem venda (avulso)</option>
                    {h.slice(0, 50).map((X) => (
                      <option key={X.id} value={X.id}>
                        #{X.id} - {X.cliente_nome || 'Sem cliente'} - {I(X.total)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Tipo</label>
                  <select
                    value={d.tipo}
                    onChange={(X) =>
                      u({
                        ...d,
                        tipo: X.target.value,
                      })
                    }
                  >
                    <option value="troca">Troca</option>
                    <option value="devolucao">Devolução</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Produto a Ser Trocado/Devolvido *</label>
                  <ProdutoSearch
                    produtos={J}
                    value={d.produto_id}
                    onChange={(X) =>
                      u({
                        ...d,
                        produto_id: X,
                      })
                    }
                    placeholder={
                      d.venda_id ? 'Buscar entre os itens da venda...' : 'Buscar produto por nome...'
                    }
                  />
                  {d.venda_id && (
                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Mostrando apenas produtos da venda #{d.venda_id}
                    </span>
                  )}
                </div>
                {d.tipo === 'troca' && (
                  <div
                    className="form-group"
                    style={{
                      flex: 2,
                    }}
                  >
                    <label>Novo Produto (para troca)</label>
                    <EstoqueSearch
                      estoque={a}
                      produtos={p}
                      value={d.novo_estoque_id}
                      onChange={(X) =>
                        u({
                          ...d,
                          novo_estoque_id: X,
                        })
                      }
                      placeholder="Buscar por nome, tamanho ou cor..."
                    />
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Motivo *</label>
                <input
                  value={d.motivo}
                  onChange={(X) =>
                    u({
                      ...d,
                      motivo: X.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label>Observação</label>
                <textarea
                  value={d.observacao}
                  onChange={(X) =>
                    u({
                      ...d,
                      observacao: X.target.value,
                    })
                  }
                  rows={2}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  justifyContent: 'flex-end',
                  marginTop: 8,
                }}
              >
                <button type="button" className="btn-secondary" onClick={q}>
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  Registrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div
        style={{
          display: 'flex',
          gap: 8,
          marginBottom: 16,
        }}
      >
        {[
          {
            key: 'todas',
            label: 'Todas',
          },
          {
            key: 'pendente',
            label: 'Pendentes',
          },
          {
            key: 'concluida',
            label: 'Concluídas',
          },
          {
            key: 'recusada',
            label: 'Recusadas',
          },
        ].map((X) => (
          <button
            key={X.key}
            onClick={() => P(X.key)}
            style={{
              padding: '6px 16px',
              fontSize: 13,
              background: _ === X.key ? 'var(--accent)' : 'var(--border)',
              color: 'white',
              borderRadius: 4,
              cursor: 'pointer',
              border: 'none',
            }}
          >
            {X.label}
          </button>
        ))}
      </div>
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
                <th>#</th>
                <th>Data</th>
                <th>Tipo</th>
                <th>Produto</th>
                <th>Motivo</th>
                <th>Status</th>
                <th>Obs.</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {te.map((X) => (
                <tr key={X.id}>
                  <td>{X.id}</td>
                  <td>{X.criado_em ? new Date(X.criado_em).toLocaleString('pt-BR') : '-'}</td>
                  <td>
                    {X.tipo === 'troca' ? (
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
                  <td>{(p.find((fe) => fe.id === X.produto_id) || {}).nome || '-'}</td>
                  <td
                    style={{
                      maxWidth: 200,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {X.motivo}
                  </td>
                  <td>
                    {X.status === 'pendente' && <span className="badge badge-warning">Pendente</span>}
                    {X.status === 'concluida' && <span className="badge badge-success">Concluída</span>}
                    {X.status === 'recusada' && <span className="badge badge-danger">Recusada</span>}
                  </td>
                  <td
                    style={{
                      maxWidth: 150,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      fontSize: 12,
                    }}
                  >
                    {X.observacao || '-'}
                  </td>
                  <td
                    style={{
                      display: 'flex',
                      gap: 4,
                    }}
                  >
                    {X.status === 'pendente' && (
                      <>
                        <button
                          className="btn-success"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => E(X.id, 'concluida')}
                        >
                          Aprovar
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => E(X.id, 'recusada')}
                        >
                          Recusar
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {te.length === 0 && (
                <tr>
                  <td
                    colSpan="8"
                    style={{
                      textAlign: 'center',
                      padding: 20,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Nenhuma troca registrada
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {modalEl}
    </div>
  );
}
