import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { useEscapeKey } from '../utils/useEscapeKey';

export default function Usuarios({ user }) {
  const [l, f] = useState([]);
  const [h, y] = useState(false);
  const [p, j] = useState(null);
  const [g, m] = useState({
    nome: '',
    login: '',
    senha: '',
    cargo: 'caixa',
    comissao: 0,
  });
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(h, () => {
    y(false);
    j(null);
  });
  useEffect(() => {
    v();
  }, []);
  const v = () => {
    window.api.get('/api/usuarios').then(f);
  };
  const w = (k = null) => {
    if (k) {
      j(k.id);
      m({
        nome: k.nome,
        login: k.login,
        senha: '',
        cargo: k.cargo,
        comissao: k.comissao || 0,
      });
    } else {
      j(null);
      m({
        nome: '',
        login: '',
        senha: '',
        cargo: 'caixa',
        comissao: 0,
      });
    }
    y(true);
  };
  const _ = async (k) => {
    k.preventDefault();
    const A = !!p;
    askConfirm(
      A ? 'Atualizar este usuário?' : 'Criar este usuário?',
      async () => {
        try {
          await withLoading('Salvando usuário...', () => {
            if (A) {
              const $ = {
                nome: g.nome,
                login: g.login,
                cargo: g.cargo,
                comissao: Number(g.comissao) || 0,
              };
              if (g.senha) {
                $.senha = g.senha;
              }
              return window.api.put(`/api/usuarios/${p}`, $);
            }
            return window.api.post('/api/usuarios', g);
          });
          m({
            nome: '',
            login: '',
            senha: '',
            cargo: 'caixa',
            comissao: 0,
          });
          y(false);
          j(null);
          v();
        } catch ($) {
          const ee = getErrorMessage($);
          showAlert(ee, {
            title: 'Erro ao salvar',
            danger: true,
          });
        }
      },
      {
        confirmLabel: A ? 'Atualizar' : 'Criar',
        danger: false,
      },
    );
  };
  const P = async (k) => {
    askConfirm('Desativar este usuário?', async () => {
      try {
        await window.api.delete(`/api/usuarios/${k}`);
        v();
      } catch (A) {
        const $ = getErrorMessage(A);
        showAlert($, {
          title: 'Erro ao desativar',
          danger: true,
        });
      }
    });
  };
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
        <h1>Gestão de Usuários</h1>
        {(user.cargo === 'admin' || user.cargo === 'gerente') && (
          <button className="btn-primary" onClick={() => w()}>
            + Novo Usuário
          </button>
        )}
      </div>
      {h && (user.cargo === 'admin' || user.cargo === 'gerente') && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(k) => k.stopPropagation()}
            style={{
              maxWidth: 720,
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
              {p ? 'Editar Usuário' : 'Novo Usuário'}
            </h3>
            <form onSubmit={_}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Nome *</label>
                  <input
                    value={g.nome}
                    onChange={(k) =>
                      m({
                        ...g,
                        nome: k.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Login *</label>
                  <input
                    value={g.login}
                    onChange={(k) =>
                      m({
                        ...g,
                        login: k.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>{p ? 'Nova Senha (deixe vazio para manter)' : 'Senha *'}</label>
                  <input
                    type="password"
                    value={g.senha}
                    onChange={(k) =>
                      m({
                        ...g,
                        senha: k.target.value,
                      })
                    }
                    required={!p}
                  />
                </div>
                <div className="form-group">
                  <label>Cargo</label>
                  <select
                    value={g.cargo}
                    onChange={(k) =>
                      m({
                        ...g,
                        cargo: k.target.value,
                      })
                    }
                  >
                    <option value="caixa">Caixa</option>
                    <option value="vendedor">Vendedor</option>
                    <option value="gerente">Gerente</option>
                    {user.cargo === 'admin' && <option value="admin">Administrador</option>}
                  </select>
                </div>
                <div className="form-group">
                  <label>Comissão (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={g.comissao}
                    onChange={(k) =>
                      m({
                        ...g,
                        comissao: k.target.value,
                      })
                    }
                    placeholder="0"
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
                  {p ? 'Atualizar Usuário' : 'Salvar Usuário'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {user.cargo !== 'admin' && user.cargo !== 'gerente' && (
        <p
          style={{
            color: 'var(--warning)',
            marginBottom: 16,
          }}
        >
          ⚠️ Apenas administradores e gerentes podem gerenciar usuários
        </p>
      )}
      {user.cargo === 'gerente' && (
        <p
          style={{
            color: 'var(--text-secondary)',
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          ℹ️ Como gerente, você não pode criar nem alterar usuários administradores.
        </p>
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
                <th>Login</th>
                <th>Cargo</th>
                <th>Comissão</th>
                <th>Status</th>
                <th>Criado em</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {l.map((k) => {
                const A =
                  k.cargo === 'admin'
                    ? 'Administrador'
                    : k.cargo === 'gerente'
                      ? 'Gerente'
                      : k.cargo === 'vendedor'
                        ? 'Vendedor'
                        : 'Caixa';
                const $ = user.cargo === 'admin' || (user.cargo === 'gerente' && k.cargo !== 'admin');
                return (
                  <tr key={k.id}>
                    <td>{k.nome}</td>
                    <td>{k.login}</td>
                    <td>{A}</td>
                    <td>{k.comissao > 0 ? `${k.comissao}%` : '-'}</td>
                    <td>
                      {k.ativo ? (
                        <span className="badge badge-success">Ativo</span>
                      ) : (
                        <span className="badge badge-danger">Inativo</span>
                      )}
                    </td>
                    <td>{new Date(k.criado_em).toLocaleDateString('pt-BR')}</td>
                    <td
                      style={{
                        display: 'flex',
                        gap: 4,
                      }}
                    >
                      {$ && (
                        <>
                          <button
                            className="btn-warning"
                            style={{
                              padding: '4px 10px',
                              fontSize: 12,
                            }}
                            onClick={() => w(k)}
                          >
                            Editar
                          </button>
                          {k.id !== user.id && (
                            <button
                              className="btn-danger"
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                              }}
                              onClick={() => P(k.id)}
                            >
                              Desativar
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {modalEl}
    </div>
  );
}
