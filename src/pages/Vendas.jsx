import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { buildDanfceHTML } from '../utils/danfce';
import { getErrorMessage, parseApiError } from '../utils/errors';
import { buildReceiptHTML } from '../utils/receipt';
import { getStoredUser } from '../utils/session';
import { useEscapeKey } from '../utils/useEscapeKey';
import { EstoqueSelect } from './PDV';

function periodoToRange(i) {
  const l = new Date();
  const f = (h) =>
    `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  if (i === 'hoje') {
    const h = f(l);
    return {
      inicio: h,
      fim: h,
    };
  }
  if (i === 'semana') {
    const h = new Date(l);
    h.setDate(l.getDate() - l.getDay());
    return {
      inicio: f(h),
      fim: f(l),
    };
  }
  return i === 'mes'
    ? {
        inicio: `${l.getFullYear()}-${String(l.getMonth() + 1).padStart(2, '0')}-01`,
        fim: f(l),
      }
    : {
        inicio: '',
        fim: '',
      };
}

export default function Vendas({ periodo }) {
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  const [p, j] = useState([]);
  const [g, m] = useState('finalizadas');
  const [a, s] = useState(null);
  const [d, u] = useState(null);
  const [v, w] = useState({
    forma_pagamento: '',
    status: '',
  });
  const [_, P] = useState(null);
  const [k, A] = useState([]);
  const [$, ee] = useState('');
  const [J, z] = useState([]);
  const [T, q] = useState([]);
  const [S, E] = useState([]);
  const [I, G] = useState(null);
  const [te, oe] = useState('');
  const [X, fe] = useState('');
  const [ie, K] = useState('');
  const [V, ce] = useState('');
  const [L, ae] = useState(false);
  const [de, Se] = useState(() => ({
    ...periodoToRange(periodo),
    forma_pagamento: '',
    cliente: '',
  }));
  useEscapeKey(!!I, () => {
    G(null);
    oe('');
    fe('');
    K('');
    ce('');
  });
  useEscapeKey(!!a, () => s(null));
  useEscapeKey(!!d, () => u(null));
  useEscapeKey(!!_, () => {
    P(null);
    A([]);
    ee('');
  });
  useEffect(() => {
    N();
  }, []);
  const N = () => {
    window.api.get('/api/vendas').then(j);
    window.api
      .get('/api/produtos')
      .then(z)
      .catch(() => {});
    window.api
      .get('/api/estoque')
      .then(q)
      .catch(() => {});
    window.api
      .get('/api/formas-pagamento')
      .then((Q) => E(Q.filter((R) => R.ativa)))
      .catch(() => {});
  };
  const W = async (Q) => {
    ee('');
    try {
      const R = await window.api.get(`/api/vendas/${Q.id}`);
      A(R.itens || []);
    } catch {
      A([]);
    }
    P(Q);
  };
  const be = async (Q) => {
    s(Q);
    try {
      const R = await window.api.get(`/api/vendas/${Q.id}`);
      s((ye) => (ye && ye.id === R.id ? R : ye));
    } catch {}
  };
  const ge = (Q) => {
    u(Q.id);
    w({
      forma_pagamento: Q.forma_pagamento,
      status: Q.status,
    });
  };
  const ke = async (Q) => {
    if ((Q.preventDefault(), v.status === 'cancelada')) {
      const ye = p.find((_e) => _e.id === d);
      if (ye && ye.status !== 'cancelada') {
        ce('');
        G({
          vendaId: d,
          formData: v,
        });
        u(null);
        return;
      }
    }
    const R = getStoredUser();
    await window.api.put(`/api/vendas/${d}`, {
      ...v,
      usuario_id: R?.id,
    });
    u(null);
    N();
  };
  const Te = async () => {
    if ((K(''), !X.trim())) {
      K('Informe o login do administrador.');
      return;
    }
    if (!V.trim()) {
      K('Informe o motivo do cancelamento.');
      return;
    }
    try {
      await window.api.put(`/api/vendas/${I.vendaId}`, {
        ...I.formData,
        motivo_cancelamento: V.trim(),
        admin_credentials: {
          login: X.trim(),
          senha: te,
        },
      });
      G(null);
      oe('');
      fe('');
      ce('');
      N();
    } catch (Q) {
      K(getErrorMessage(Q, 'Falha ao cancelar venda.'));
    }
  };
  const Z = (Q) => `R$ ${Number(Q).toFixed(2)}`;
  const se = async (Q) => {
    var we;
    let R = {};
    try {
      R = await window.api.get('/api/configuracoes');
    } catch {}
    let ye = Q;
    try {
      ye = await window.api.get(`/api/vendas/${Q.id}`);
    } catch {}
    const _e = buildReceiptHTML({
      sale: ye,
      config: R,
      reprint: true,
    });
    const je = R.impressora_padrao;
    if (je && (we = window.electron) != null && we.printReceipt) {
      await window.electron.printReceipt(_e, je);
      return;
    }
    const B = window.open('', '_blank');
    if (B) {
      B.document.write(_e);
      B.document.close();
      B.focus();
      setTimeout(() => {
        B.print();
        B.close();
      }, 250);
    }
  };
  const Oe = async (Q, R) => {
    var Ze;
    let ye = {};
    try {
      ye = await window.api.get('/api/configuracoes');
    } catch {}
    let _e = Q;
    try {
      _e = await window.api.get(`/api/vendas/${Q.id}`);
    } catch {}
    let je = null;
    if (_e.cliente_id)
      try {
        je = await window.api.get(`/api/clientes/${_e.cliente_id}`);
      } catch {}
    const B = buildDanfceHTML({
      sale: _e,
      items: _e.itens || [],
      cliente: je,
      nota: R,
      config: ye,
    });
    const we = ye.impressora_padrao;
    if (we && (Ze = window.electron) != null && Ze.printReceipt) {
      const dt = await window.electron.printReceipt(B, we);
      if (dt != null && dt.success) return;
    }
    const Fe = window.open('', '_blank');
    if (Fe) {
      Fe.document.write(B);
      Fe.document.close();
      Fe.focus();
      setTimeout(() => {
        Fe.print();
      }, 500);
    }
  };
  const Ae = async (Q) => {
    try {
      const R = await withLoading(
        `Emitindo NFC-e na SEFAZ...
Aguarde, isso pode levar alguns segundos.`,
        () =>
          window.api.post('/api/nfce/emitir', {
            venda_id: Q.id,
          }),
      );
      if (R.status === 'autorizada') {
        const ye = R.numero ? `Nº ${R.numero}` : '';
        const _e = R.serie ? ` · Série ${R.serie}` : '';
        const je = R.chave
          ? R.chave
              .replace(/\D/g, '')
              .replace(/(.{4})/g, '$1 ')
              .trim()
          : '';
        const B = je
          ? `
Chave: ${je}`
          : '';
        showAlert(
          `NFC-e autorizada pela SEFAZ. ${ye}${_e}${B}

Imprimindo cupom...`,
          {
            title: '✓ NFC-e emitida',
            maxWidth: 520,
          },
        );
        await withLoading('Preparando impressão...', () => Oe(Q, R));
      } else if (R.status === 'rejeitada' || R.status === 'denegada') {
        showAlert(`NFC-e ${R.status}: ${R.motivo_rejeicao || 'sem detalhes da SEFAZ'}`);
      } else {
        if (R.status === 'processando') {
          showAlert('NFC-e está em processamento. Tente reimprimir em alguns segundos.');
        } else {
          showAlert(`Erro na emissão: ${R.motivo_rejeicao || R.status || 'desconhecido'}`);
        }
      }
    } catch (R) {
      const ye = (R?.message || 'Falha ao emitir nota').replace(/^\[\d{3}\]\s*/, '');
      const _e =
        R != null && R.data && Array.isArray(R.data.campos_faltando)
          ? `

Campos faltando: ${R.data.campos_faltando.join(', ')}`
          : '';
      showAlert(ye + _e);
    }
  };
  const $e = (Q) => parseApiError(Q).status;
  const qe = async (Q) => {
    let R = null;
    try {
      R = await window.api.get(`/api/nfce/venda/${Q.id}`);
    } catch (ye) {
      if ($e(ye) === 404) {
        askConfirm('Esta venda ainda não tem NFC-e emitida. Deseja emitir agora?', () => Ae(Q), {
          title: 'Emitir NFC-e?',
          confirmLabel: 'Emitir e imprimir',
          danger: false,
        });
        return;
      }
      showAlert('Erro ao buscar nota: ' + getErrorMessage(ye));
      return;
    }
    if (R.status === 'autorizada') {
      await withLoading('Preparando impressão...', () => Oe(Q, R));
      return;
    }
    if (R.status === 'erro' || R.status === 'rejeitada' || R.status === 'denegada') {
      const ye = R.motivo_rejeicao || 'Tentativa anterior falhou';
      askConfirm(
        `Última tentativa de emissão falhou: ${ye}

Tentar emitir novamente agora?`,
        () => Ae(Q),
        {
          title: 'Re-emitir NFC-e',
          confirmLabel: 'Tentar novamente',
          danger: false,
        },
      );
      return;
    }
    if (R.status === 'processando') {
      showAlert(
        'NFC-e ainda em processamento na SEFAZ. Aguarde alguns segundos e tente reimprimir novamente.',
      );
      return;
    }
    showAlert(`NFC-e em status inesperado: "${R.status}".`);
  };
  return (
    <div>
      <h1
        style={{
          marginBottom: 16,
        }}
      >
        {periodo === 'hoje'
          ? 'Vendas Hoje'
          : periodo === 'semana'
            ? 'Vendas na Semana'
            : periodo === 'mes'
              ? 'Vendas no Mês'
              : 'Histórico de Vendas'}
      </h1>
      <div
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 16,
          borderBottom: '1px solid var(--border)',
        }}
      >
        {[
          {
            id: 'finalizadas',
            label: 'Vendas',
          },
          {
            id: 'canceladas',
            label: 'Canceladas',
          },
        ].map((Q) => (
          <button
            key={Q.id}
            onClick={() => m(Q.id)}
            style={{
              padding: '8px 18px',
              background: g === Q.id ? 'var(--accent)' : 'transparent',
              color: g === Q.id ? 'white' : 'var(--text-secondary)',
              border: '1px solid var(--border)',
              borderBottom: g === Q.id ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: g === Q.id ? '8px 8px 0 0' : 0,
              cursor: 'pointer',
              fontSize: 13,
              marginBottom: -1,
            }}
          >
            {Q.label} (
            {
              p.filter((R) => (Q.id === 'canceladas' ? R.status === 'cancelada' : R.status !== 'cancelada'))
                .length
            }
            )
          </button>
        ))}
      </div>
      {I && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(Q) => Q.stopPropagation()}
            style={{
              maxWidth: 400,
            }}
          >
            <h3
              style={{
                marginBottom: 12,
                color: 'var(--danger)',
              }}
            >
              Cancelar Venda #{I.vendaId}
            </h3>
            <p
              style={{
                fontSize: 14,
                color: 'var(--text-secondary)',
                marginBottom: 16,
              }}
            >
              Esta ação é irreversível. Informe as credenciais de um administrador ou gerente para confirmar.
            </p>
            <div className="form-group">
              <label>Motivo do Cancelamento *</label>
              <textarea
                value={V}
                onChange={(Q) => {
                  ce(Q.target.value);
                  K('');
                }}
                rows={2}
                placeholder="Descreva o motivo do cancelamento"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Login (admin ou gerente)</label>
              <input
                value={X}
                onChange={(Q) => {
                  fe(Q.target.value);
                  K('');
                }}
                placeholder="ex: admin"
              />
            </div>
            <div className="form-group">
              <label>Senha</label>
              <input
                type="password"
                value={te}
                onChange={(Q) => {
                  oe(Q.target.value);
                  K('');
                }}
                onKeyDown={(Q) => Q.key === 'Enter' && Te()}
                placeholder="Senha do admin ou gerente"
              />
              {ie && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {ie}
                </p>
              )}
            </div>
            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 16,
              }}
            >
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                }}
                onClick={() => {
                  G(null);
                  oe('');
                  fe('');
                  K('');
                  ce('');
                }}
              >
                Voltar
              </button>
              <button
                className="btn-danger"
                style={{
                  flex: 1,
                }}
                onClick={Te}
              >
                Confirmar Cancelamento
              </button>
            </div>
          </div>
        </div>
      )}
      {d &&
        (() => {
          const Q = p.find((je) => je.id === d);
          const R = S.map((je) => je.nome);
          const ye = v.forma_pagamento && !R.includes(v.forma_pagamento) ? [v.forma_pagamento, ...R] : R;
          const _e = Q && Q.status === 'finalizada';
          return (
            <div className="modal-overlay">
              <div className="modal" onClick={(je) => je.stopPropagation()}>
                <h3
                  style={{
                    marginBottom: 8,
                  }}
                >
                  Editar Venda #{d}
                </h3>
                {Q && (
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                      marginBottom: 16,
                    }}
                  >
                    {new Date(Q.data).toLocaleString('pt-BR')} · {Q.cliente_nome || 'Sem cliente'} ·{' '}
                    {Z(Q.total)}
                    {Q.parcelas ? ` · ${Q.parcelas}x` : ''}
                  </p>
                )}
                <form onSubmit={ke}>
                  <div className="form-group">
                    <label>Forma de Pagamento</label>
                    <select
                      value={v.forma_pagamento}
                      onChange={(je) =>
                        w({
                          ...v,
                          forma_pagamento: je.target.value,
                        })
                      }
                    >
                      {ye.map((je) => (
                        <option key={je} value={je}>
                          {je}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    <select
                      value={v.status}
                      onChange={(je) =>
                        w({
                          ...v,
                          status: je.target.value,
                        })
                      }
                    >
                      <option value="finalizada">Finalizada</option>
                      <option value="cancelada">Cancelada</option>
                      <option value="devolvida">Devolvida</option>
                    </select>
                  </div>
                  {v.status === 'cancelada' && (
                    <p
                      style={{
                        fontSize: 12,
                        color: 'var(--warning)',
                        marginBottom: 8,
                      }}
                    >
                      ⚠️ Cancelar exige senha do administrador.
                    </p>
                  )}
                  {_e && (
                    <div
                      style={{
                        borderTop: '1px solid var(--border)',
                        marginTop: 12,
                        paddingTop: 12,
                      }}
                    >
                      <button
                        type="button"
                        className="btn-danger"
                        style={{
                          width: '100%',
                        }}
                        onClick={() => {
                          u(null);
                          W(Q);
                        }}
                      >
                        Registrar Troca / Devolução
                      </button>
                    </div>
                  )}
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      marginTop: 16,
                    }}
                  >
                    <button
                      className="btn-secondary"
                      type="button"
                      onClick={() => u(null)}
                      style={{
                        flex: 1,
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      className="btn-success"
                      type="submit"
                      style={{
                        flex: 1,
                      }}
                    >
                      Salvar
                    </button>
                  </div>
                </form>
              </div>
            </div>
          );
        })()}
      <div
        className="card"
        style={{
          marginBottom: 12,
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <button
            className="btn-secondary"
            style={{
              padding: '6px 12px',
              fontSize: 13,
            }}
            onClick={() => ae(!L)}
          >
            {L ? '▼ Filtros' : '▶ Filtros'}
          </button>
          <span
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Mostrando:{' '}
            {(() => {
              const Q = de;
              const R = p.filter((_e) =>
                g === 'canceladas' ? _e.status === 'cancelada' : _e.status !== 'cancelada',
              );
              return `${R.filter((_e) => !((Q.forma_pagamento && _e.forma_pagamento !== Q.forma_pagamento) || (Q.cliente && !(_e.cliente_nome || '').toLowerCase().includes(Q.cliente.toLowerCase())) || (Q.inicio && _e.data < Q.inicio) || (Q.fim && _e.data > Q.fim + 'T23:59:59'))).length} / ${R.length}`;
            })()}
          </span>
          {(de.inicio || de.fim || de.forma_pagamento || de.cliente) && (
            <button
              className="btn-secondary"
              style={{
                padding: '4px 10px',
                fontSize: 12,
              }}
              onClick={() =>
                Se({
                  inicio: '',
                  fim: '',
                  forma_pagamento: '',
                  cliente: '',
                })
              }
            >
              Limpar
            </button>
          )}
        </div>
        {L && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: 8,
              marginTop: 10,
            }}
          >
            <input
              type="date"
              value={de.inicio}
              onChange={(Q) =>
                Se({
                  ...de,
                  inicio: Q.target.value,
                })
              }
              placeholder="Início"
            />
            <input
              type="date"
              value={de.fim}
              onChange={(Q) =>
                Se({
                  ...de,
                  fim: Q.target.value,
                })
              }
              placeholder="Fim"
            />
            <select
              value={de.forma_pagamento}
              onChange={(Q) =>
                Se({
                  ...de,
                  forma_pagamento: Q.target.value,
                })
              }
            >
              <option value="">Todos os pagamentos</option>
              {[...new Set(p.map((Q) => Q.forma_pagamento).filter(Boolean))].sort().map((Q) => (
                <option key={Q} value={Q}>
                  {Q}
                </option>
              ))}
            </select>
            <input
              value={de.cliente}
              onChange={(Q) =>
                Se({
                  ...de,
                  cliente: Q.target.value,
                })
              }
              placeholder="Cliente (nome)"
            />
          </div>
        )}
      </div>
      <div className="card">
        <div
          style={{
            maxHeight: 480,
            overflowY: 'auto',
            overflowX: 'auto',
          }}
        >
          <table
            style={{
              minWidth: 900,
            }}
          >
            <thead>
              <tr>
                <th>#</th>
                <th>Data</th>
                <th>Cliente</th>
                <th>Vendedor</th>
                <th>Pagamento</th>
                <th>Parcelas</th>
                <th>Status</th>
                <th>Motivo</th>
                <th>Total</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {p
                .filter((Q) => {
                  if (g === 'canceladas' ? Q.status !== 'cancelada' : Q.status === 'cancelada') return false;
                  const R = de;
                  return !(
                    (R.forma_pagamento && Q.forma_pagamento !== R.forma_pagamento) ||
                    (R.cliente && !(Q.cliente_nome || '').toLowerCase().includes(R.cliente.toLowerCase())) ||
                    (R.inicio && Q.data < R.inicio) ||
                    (R.fim && Q.data > R.fim + 'T23:59:59')
                  );
                })
                .map((Q) => (
                  <tr key={Q.id}>
                    <td>{Q.id}</td>
                    <td>{new Date(Q.data).toLocaleString('pt-BR')}</td>
                    <td>{Q.cliente_nome || '-'}</td>
                    <td>{Q.vendedor_nome || Q.usuario_nome || '-'}</td>
                    <td>{Q.forma_pagamento}</td>
                    <td>{Q.parcelas ? `${Q.parcelas}x` : '-'}</td>
                    <td>
                      {Q.status === 'finalizada' && <span className="badge badge-success">Finalizada</span>}
                      {Q.status === 'cancelada' && <span className="badge badge-danger">Cancelada</span>}
                      {Q.status === 'devolvida' && <span className="badge badge-warning">Devolvida</span>}
                    </td>
                    <td
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        maxWidth: 180,
                      }}
                      title={Q.motivo_cancelamento || ''}
                    >
                      {Q.motivo_cancelamento
                        ? Q.motivo_cancelamento.length > 30
                          ? Q.motivo_cancelamento.slice(0, 30) + '...'
                          : Q.motivo_cancelamento
                        : '-'}
                    </td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: 'var(--accent)',
                      }}
                    >
                      {Z(Q.total)}
                    </td>
                    <td>
                      <div
                        style={{
                          display: 'flex',
                          gap: 4,
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          className="btn-secondary"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => be(Q)}
                        >
                          Ver
                        </button>
                        <button
                          className="btn-warning"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => ge(Q)}
                        >
                          Editar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {p.length === 0 && (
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
      {a && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(Q) => Q.stopPropagation()}
            style={{
              position: 'relative',
            }}
          >
            <button
              onClick={() => s(null)}
              aria-label="Fechar"
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                background: 'transparent',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: 22,
                lineHeight: 1,
                cursor: 'pointer',
                padding: '4px 10px',
              }}
            >
              ×
            </button>
            <h3
              style={{
                marginBottom: 16,
                paddingRight: 32,
              }}
            >
              Detalhes da Venda #{a.id}
            </h3>
            <p>
              <strong>Data:</strong> {new Date(a.data).toLocaleString('pt-BR')}
            </p>
            <p>
              <strong>Cliente:</strong> {a.cliente_nome || '-'}
            </p>
            <p>
              <strong>Vendedor:</strong> {a.vendedor_nome || a.usuario_nome || '-'}
            </p>
            {a.vendedor_nome && a.usuario_nome && a.vendedor_nome !== a.usuario_nome && (
              <p
                style={{
                  fontSize: 13,
                  color: 'var(--text-secondary)',
                }}
              >
                <strong>Operador (caixa):</strong> {a.usuario_nome}
              </p>
            )}
            <p>
              <strong>Pagamento:</strong> {a.forma_pagamento}
              {a.parcelas ? ` (${a.parcelas}x)` : ''}
            </p>
            <p>
              <strong>Status:</strong> {a.status}
            </p>
            {a.motivo_cancelamento && (
              <p
                style={{
                  color: 'var(--danger)',
                }}
              >
                <strong>Motivo:</strong> {a.motivo_cancelamento}
              </p>
            )}
            <hr
              style={{
                borderColor: 'var(--border)',
                margin: '12px 0',
              }}
            />
            <table>
              <thead>
                <tr>
                  <th>Produto</th>
                  <th>Qtd</th>
                  <th>Preço</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {a.itens &&
                  a.itens.map((Q) => (
                    <tr key={Q.id}>
                      <td>{Q.produto_nome}</td>
                      <td>{Q.quantidade}</td>
                      <td>{Z(Q.preco_unitario)}</td>
                      <td>{Z(Q.quantidade * Q.preco_unitario)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <hr
              style={{
                borderColor: 'var(--border)',
                margin: '12px 0',
              }}
            />
            <p
              style={{
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              Total: {Z(a.total)}
            </p>
            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 12,
                flexWrap: 'wrap',
              }}
            >
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                  minWidth: 120,
                }}
                onClick={() => se(a)}
              >
                Reimprimir Cupom
              </button>
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                  minWidth: 120,
                }}
                onClick={() => qe(a)}
              >
                Reimprimir Nota
              </button>
            </div>
          </div>
        </div>
      )}
      {_ && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(Q) => Q.stopPropagation()}
            style={{
              maxWidth: 560,
            }}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Registrar Troca/Devolução - Venda #{_.id}
            </h3>
            <form
              onSubmit={async (Q) => {
                Q.preventDefault();
                const R = new FormData(Q.target);
                const ye = getStoredUser();
                const _e = Number(R.get('item_idx'));
                const je = k[_e];
                if (!je) {
                  showAlert('Selecione um item da venda');
                  return;
                }
                const B = Math.min(Number(R.get('quantidade') || 1), je.quantidade);
                await withLoading('Registrando troca/devolução...', () =>
                  window.api.post('/api/trocas', {
                    venda_id: _.id,
                    produto_id: je.produto_id,
                    estoque_id: je.estoque_id,
                    quantidade: B,
                    motivo: R.get('motivo'),
                    tipo: R.get('tipo'),
                    novo_produto_id: ($ && (T.find((we) => we.id === Number($)) || {}).produto_id) || null,
                    novo_estoque_id: $ ? Number($) : null,
                    observacao: R.get('observacao'),
                    usuario_id: ye.id,
                  }),
                );
                P(null);
                A([]);
                ee('');
                N();
              }}
            >
              <div className="form-group">
                <label>Tipo</label>
                <select
                  name="tipo"
                  defaultValue="troca"
                  onChange={(Q) => {
                    const R = document.getElementById('novo-item-wrapper');
                    if (R) {
                      R.style.display = Q.target.value === 'troca' ? 'block' : 'none';
                    }
                  }}
                >
                  <option value="troca">Troca</option>
                  <option value="devolucao">Devolução</option>
                </select>
              </div>
              <div className="form-group">
                <label>Item a devolver/trocar *</label>
                <select name="item_idx" required defaultValue="">
                  <option value="" disabled>
                    Selecione o item da venda...
                  </option>
                  {k.map((Q, R) => (
                    <option key={R} value={R}>
                      {Q.produto_nome} {Q.tamanho || Q.cor ? `(${Q.tamanho || '-'}/${Q.cor || '-'})` : ''} —
                      qtd: {Q.quantidade}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Quantidade</label>
                <input name="quantidade" type="number" min="1" defaultValue="1" />
              </div>
              <div
                id="novo-item-wrapper"
                className="form-group"
                style={{
                  display: 'block',
                }}
              >
                <label>Item novo (para troca)</label>
                <EstoqueSelect estoque={T} produtos={J} value={$} onChange={ee} />
              </div>
              <div className="form-group">
                <label>Motivo *</label>
                <input name="motivo" required />
              </div>
              <div className="form-group">
                <label>Observação</label>
                <textarea name="observacao" rows={2} />
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 12,
                }}
              >
                <button
                  className="btn-secondary"
                  type="button"
                  onClick={() => {
                    P(null);
                    A([]);
                    ee('');
                  }}
                  style={{
                    flex: 1,
                  }}
                >
                  Cancelar
                </button>
                <button
                  className="btn-success"
                  type="submit"
                  style={{
                    flex: 1,
                  }}
                >
                  Registrar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {modalEl}
    </div>
  );
}
