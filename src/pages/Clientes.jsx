import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { exportPDF } from '../utils/pdfExport';
import { useEscapeKey } from '../utils/useEscapeKey';

export default function Clientes({ user }) {
  const [l, f] = useState([]);
  const [h, y] = useState(false);
  const [p, j] = useState(null);
  const [g, m] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
    endereco: '',
    data_nascimento: '',
  });
  const [a, s] = useState('');
  const [d, u] = useState(null);
  const [v, w] = useState([]);
  const [_, P] = useState(false);
  const [k, A] = useState(null);
  const [$, ee] = useState([]);
  const [J, z] = useState(null);
  const T = user && user.cargo === 'vendedor';
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  useEscapeKey(h, () => {
    y(false);
    j(null);
  });
  useEscapeKey(_, () => P(false));
  useEscapeKey(!!k, () => A(null));
  useEscapeKey(!!J, () => z(null));
  useEffect(() => {
    G();
  }, []);
  const G = () => {
    window.api.get('/api/clientes').then(f);
  };
  const te = (Z = null) => {
    if (Z) {
      if (T && Z.criado_por_usuario_id !== user.id) {
        showAlert('Você só pode editar clientes criados por você.');
        return;
      }
      j(Z.id);
      m({
        nome: Z.nome,
        cpf: Z.cpf || '',
        telefone: Z.telefone || '',
        email: Z.email || '',
        endereco: Z.endereco || '',
        data_nascimento: Z.data_nascimento || '',
      });
    } else {
      j(null);
      m({
        nome: '',
        cpf: '',
        telefone: '',
        email: '',
        endereco: '',
        data_nascimento: '',
      });
    }
    y(true);
  };
  const oe = (Z) => {
    const se = Z.replace(/\D/g, '').slice(0, 14);
    return se.length <= 11
      ? se.length <= 3
        ? se
        : se.length <= 6
          ? `${se.slice(0, 3)}.${se.slice(3)}`
          : se.length <= 9
            ? `${se.slice(0, 3)}.${se.slice(3, 6)}.${se.slice(6)}`
            : `${se.slice(0, 3)}.${se.slice(3, 6)}.${se.slice(6, 9)}-${se.slice(9)}`
      : `${se.slice(0, 2)}.${se.slice(2, 5)}.${se.slice(5, 8)}/${se.slice(8, 12)}-${se.slice(12)}`;
  };
  const X = (Z) => {
    const se = Z.replace(/\D/g, '').slice(0, 11);
    return se.length <= 2
      ? se.length
        ? `(${se}`
        : ''
      : se.length <= 7
        ? `(${se.slice(0, 2)}) ${se.slice(2)}`
        : `(${se.slice(0, 2)}) ${se.slice(2, 7)}-${se.slice(7)}`;
  };
  const fe = (Z) => {
    m({
      ...g,
      cpf: oe(Z),
    });
  };
  const ie = (Z) => {
    m({
      ...g,
      telefone: X(Z),
    });
  };
  const K = (Z) => {
    const se = (Z || '').replace(/\D/g, '');
    if (se.length !== 11 || /^(\d)\1{10}$/.test(se)) return false;
    const Oe = (Ae) => {
      let $e = 0;
      for (let Q = 0; Q < Ae; Q++) $e += Number(se[Q]) * (Ae + 1 - Q);
      const qe = ($e * 10) % 11;
      return qe === 10 ? 0 : qe;
    };
    return Oe(9) === Number(se[9]) && Oe(10) === Number(se[10]);
  };
  const V = (Z) => {
    const se = (Z || '').replace(/\D/g, '');
    if (se.length !== 14 || /^(\d)\1{13}$/.test(se)) return false;
    const Oe = (Ae) => {
      const $e = Ae === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      let qe = 0;
      for (let R = 0; R < Ae; R++) qe += Number(se[R]) * $e[R];
      const Q = qe % 11;
      return Q < 2 ? 0 : 11 - Q;
    };
    return Oe(12) === Number(se[12]) && Oe(13) === Number(se[13]);
  };
  const ce = (Z) => {
    const se = (Z || '').replace(/\D/g, '');
    return se ? (se.length === 11 ? K(se) : se.length === 14 ? V(se) : false) : true;
  };
  const L = async (Z) => {
    if ((Z.preventDefault(), g.cpf && !ce(g.cpf))) {
      showAlert('CPF/CNPJ inválido. Verifique os dígitos.');
      return;
    }
    await withLoading('Salvando cliente...', () =>
      p
        ? window.api.put(`/api/clientes/${p}`, g)
        : window.api.post('/api/clientes', {
            ...g,
            criado_por_usuario_id: T ? user.id : null,
          }),
    );
    m({
      nome: '',
      cpf: '',
      telefone: '',
      email: '',
      endereco: '',
      data_nascimento: '',
    });
    y(false);
    j(null);
    G();
  };
  const ae = async (Z) => {
    if (T) {
      showAlert('Vendedores não podem excluir clientes.');
      return;
    }
    askConfirm('Excluir este cliente?', async () => {
      await window.api.delete(`/api/clientes/${Z}`);
      G();
    });
  };
  const de = async (Z) => {
    u(Z);
    const Oe = (await window.api.get('/api/vendas'))
      .filter(($e) => $e.cliente_id === Z.id)
      .sort(($e, qe) => new Date(qe.data) - new Date($e.data));
    const Ae = await Promise.all(Oe.map(async ($e) => await window.api.get(`/api/vendas/${$e.id}`)));
    w(Ae);
    P(true);
  };
  const Se = (Z) => `R$ ${Number(Z).toFixed(2)}`;
  const N = v.filter((Z) => Z.status !== 'cancelada').reduce((Z, se) => Z + Number(se.total), 0);
  const W = async (Z) => {
    u(Z);
    const se = await window.api.get(`/api/fiado/cliente/${Z.id}`);
    ee(se.vendas || []);
    A(Z);
  };
  const be = async () => {
    if (!J) return;
    const Z = Number(J.valor);
    if (!Z || Z <= 0) {
      showAlert('Valor inválido');
      return;
    }
    try {
      if (
        (await window.api.post('/api/fiado/pagamento', {
          venda_id: J.venda_id,
          valor: Z,
          forma_pagamento: J.forma_pagamento || 'dinheiro',
          usuario_id: user?.id,
          observacao: J.observacao || '',
        }),
        z(null),
        d)
      ) {
        const Oe = await window.api.get(`/api/fiado/cliente/${d.id}`);
        ee(Oe.vendas || []);
      }
    } catch (Oe) {
      showAlert(Oe.data?.error || 'Erro ao registrar pagamento');
    }
  };
  const ge = $.filter((Z) => Z.status === 'finalizada').reduce(
    (Z, se) => Z + Number(se.saldo_devedor || 0),
    0,
  );
  const ke = () => {
    if (!d || !v.length) return;
    const Z = ['#', 'Data', 'Produtos', 'Pagamento', 'Status', 'Total'];
    const se = [];
    v.forEach((Oe) => {
      const Ae = (Oe.itens || []).map(($e) => `${$e.produto_nome} (${$e.quantidade}x)`).join(', ');
      se.push([
        `#${Oe.id}`,
        new Date(Oe.data).toLocaleString('pt-BR'),
        Ae,
        Oe.forma_pagamento,
        Oe.status,
        Se(Oe.total),
      ]);
    });
    exportPDF({
      title: `Histórico de Compras - ${d.nome}`,
      headers: Z,
      data: se,
      footer: `${v.length} compras | Total gasto: ${Se(N)}`,
      filename: `compras-${d.nome.replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };
  const Te = a
    ? l.filter(
        (Z) =>
          Z.nome.toLowerCase().includes(a.toLowerCase()) ||
          (Z.cpf && Z.cpf.includes(a)) ||
          (Z.telefone && Z.telefone.includes(a)),
      )
    : l;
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
        <h1>Clientes</h1>
        <button className="btn-primary" onClick={() => te()}>
          + Novo Cliente
        </button>
      </div>
      {h && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(Z) => Z.stopPropagation()}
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
              {p ? 'Editar Cliente' : 'Novo Cliente'}
            </h3>
            <form onSubmit={L}>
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
                    value={g.nome}
                    onChange={(Z) =>
                      m({
                        ...g,
                        nome: Z.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>CPF / CNPJ</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={g.cpf}
                    onChange={(Z) => fe(Z.target.value)}
                    placeholder="000.000.000-00 ou 00.000.000/0000-00"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Telefone</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={g.telefone}
                    onChange={(Z) => ie(Z.target.value)}
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={g.email}
                    onChange={(Z) =>
                      m({
                        ...g,
                        email: Z.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Endereço</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={g.endereco}
                    onChange={(Z) =>
                      m({
                        ...g,
                        endereco: Z.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Data de Nascimento</label>
                  <input
                    type="date"
                    value={g.data_nascimento}
                    onChange={(Z) =>
                      m({
                        ...g,
                        data_nascimento: Z.target.value,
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
                    y(false);
                    j(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {p ? 'Atualizar Cliente' : 'Salvar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="card">
        <input
          placeholder="Buscar por nome, CPF ou telefone..."
          value={a}
          onChange={(Z) => s(Z.target.value)}
          style={{
            marginBottom: 16,
          }}
        />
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
                <th>CPF</th>
                <th>Telefone</th>
                <th>Email</th>
                <th>Nascimento</th>
                <th>Endereço</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {Te.map((Z) => (
                <tr key={Z.id}>
                  <td>{Z.nome}</td>
                  <td>{Z.cpf || '-'}</td>
                  <td>{Z.telefone || '-'}</td>
                  <td>{Z.email || '-'}</td>
                  <td>
                    {Z.data_nascimento
                      ? new Date(Z.data_nascimento + 'T00:00:00').toLocaleDateString('pt-BR')
                      : '-'}
                  </td>
                  <td>{Z.endereco || '-'}</td>
                  <td
                    style={{
                      display: 'flex',
                      gap: 4,
                    }}
                  >
                    <button
                      className="btn-secondary"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => de(Z)}
                    >
                      Ver Compras
                    </button>
                    <button
                      className="btn-warning"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => W(Z)}
                    >
                      Fiado
                    </button>
                    {(!T || Z.criado_por_usuario_id === user.id) && (
                      <button
                        className="btn-warning"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => te(Z)}
                      >
                        Editar
                      </button>
                    )}
                    {!T && (
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => ae(Z.id)}
                      >
                        Excluir
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {Te.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhum cliente encontrado
            </p>
          )}
        </div>
      </div>
      {modalEl}
      {k && (
        <div className="modal-overlay">
          <div
            className="modal"
            style={{
              maxWidth: 700,
              width: '90%',
            }}
            onClick={(Z) => Z.stopPropagation()}
          >
            <button
              className="btn-danger"
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                padding: '4px 10px',
              }}
              onClick={() => {
                A(null);
                z(null);
              }}
            >
              Fechar
            </button>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              Fiado — {k.nome}
            </h2>
            <p
              style={{
                fontSize: 14,
                marginBottom: 16,
              }}
            >
              Saldo total em aberto:{' '}
              <strong
                style={{
                  color: ge > 0 ? 'var(--danger, crimson)' : 'var(--accent)',
                }}
              >
                {Se(ge)}
              </strong>
            </p>
            {$.length === 0 ? (
              <p
                style={{
                  textAlign: 'center',
                  padding: 20,
                  color: 'var(--text-secondary)',
                }}
              >
                Nenhuma venda fiado para este cliente
              </p>
            ) : (
              <div
                style={{
                  maxHeight: '50vh',
                  overflow: 'auto',
                }}
              >
                <table
                  style={{
                    fontSize: 13,
                  }}
                >
                  <thead>
                    <tr>
                      <th>Venda</th>
                      <th>Data</th>
                      <th>Total</th>
                      <th>Saldo</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {$.map((Z) => (
                      <tr key={Z.id}>
                        <td>#{Z.id}</td>
                        <td>{new Date(Z.data).toLocaleDateString('pt-BR')}</td>
                        <td>{Se(Z.total)}</td>
                        <td>
                          <strong
                            style={{
                              color: Number(Z.saldo_devedor || 0) > 0 ? 'var(--danger, crimson)' : 'inherit',
                            }}
                          >
                            {Se(Z.saldo_devedor || 0)}
                          </strong>
                        </td>
                        <td>{Number(Z.saldo_devedor || 0) <= 0 ? 'quitado' : 'em aberto'}</td>
                        <td>
                          {Number(Z.saldo_devedor || 0) > 0 && Z.status === 'finalizada' && (
                            <button
                              className="btn-primary"
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                              }}
                              onClick={() =>
                                z({
                                  venda_id: Z.id,
                                  valor: Z.saldo_devedor,
                                  forma_pagamento: 'dinheiro',
                                  observacao: '',
                                })
                              }
                            >
                              Receber
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {J && (
              <div
                className="card"
                style={{
                  marginTop: 16,
                }}
              >
                <h3
                  style={{
                    marginBottom: 12,
                  }}
                >
                  Receber pagamento — Venda #{J.venda_id}
                </h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Valor</label>
                    <input
                      type="number"
                      step="0.01"
                      value={J.valor}
                      onChange={(Z) =>
                        z({
                          ...J,
                          valor: Z.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Forma</label>
                    <select
                      value={J.forma_pagamento}
                      onChange={(Z) =>
                        z({
                          ...J,
                          forma_pagamento: Z.target.value,
                        })
                      }
                    >
                      <option value="dinheiro">Dinheiro</option>
                      <option value="pix">PIX</option>
                      <option value="debito">Débito</option>
                      <option value="credito">Crédito</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>Observação</label>
                  <input
                    type="text"
                    value={J.observacao}
                    onChange={(Z) =>
                      z({
                        ...J,
                        observacao: Z.target.value,
                      })
                    }
                  />
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                  }}
                >
                  <button className="btn-secondary" onClick={() => z(null)}>
                    Cancelar
                  </button>
                  <button className="btn-primary" onClick={be}>
                    Confirmar Pagamento
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {_ && d && (
        <div className="modal-overlay">
          <div
            className="modal"
            style={{
              maxWidth: 900,
              width: '90%',
            }}
            onClick={(Z) => Z.stopPropagation()}
          >
            <button
              className="btn-danger"
              style={{
                position: 'absolute',
                top: 12,
                right: 12,
                padding: '4px 10px',
                zIndex: 1,
              }}
              onClick={() => P(false)}
            >
              Fechar
            </button>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              Histórico de Compras - {d.nome}
            </h2>
            <button
              className="btn-secondary"
              onClick={ke}
              style={{
                position: 'absolute',
                top: 12,
                right: 90,
                padding: '4px 10px',
                zIndex: 1,
                fontSize: 12,
              }}
            >
              Exportar PDF
            </button>
            <p
              style={{
                fontSize: 14,
                color: 'var(--text-secondary)',
                marginBottom: 16,
              }}
            >
              {v.length} vendas | Total gasto:{' '}
              <strong
                style={{
                  color: 'var(--accent)',
                }}
              >
                {Se(N)}
              </strong>
            </p>
            <div
              style={{
                maxHeight: '60vh',
                overflow: 'auto',
              }}
            >
              {v.length === 0 ? (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 20,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhuma compra registrada
                </p>
              ) : (
                v.map((Z) => (
                  <div
                    key={Z.id}
                    className="card"
                    style={{
                      marginBottom: 12,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        marginBottom: 8,
                      }}
                    >
                      <div>
                        <strong>Venda #{Z.id}</strong> - {new Date(Z.data).toLocaleString('pt-BR')}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: 8,
                          alignItems: 'center',
                        }}
                      >
                        <span
                          className={`badge ${Z.status === 'finalizada' ? 'badge-success' : Z.status === 'cancelada' ? 'badge-danger' : 'badge-warning'}`}
                        >
                          {Z.status}
                        </span>
                        <strong
                          style={{
                            color: 'var(--accent)',
                          }}
                        >
                          {Se(Z.total)}
                        </strong>
                      </div>
                    </div>
                    <p
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        marginBottom: 4,
                      }}
                    >
                      Pagamento: {Z.forma_pagamento}
                    </p>
                    <table
                      style={{
                        fontSize: 13,
                      }}
                    >
                      <thead>
                        <tr>
                          <th>Produto</th>
                          <th>Qtd</th>
                          <th>Preço</th>
                          <th>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Z.itens &&
                          Z.itens.map((se) => (
                            <tr key={se.id}>
                              <td>
                                {se.produto_nome} {se.tamanho && `(${se.tamanho}/${se.cor})`}
                              </td>
                              <td>{se.quantidade}</td>
                              <td>{Se(se.preco_unitario)}</td>
                              <td>{Se(se.quantidade * se.preco_unitario)}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
