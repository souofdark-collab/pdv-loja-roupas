import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { useEscapeKey } from '../utils/useEscapeKey';
export default function Usuarios({ user }) {
  const [usuarios, setUsuarios] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    nome: '',
    login: '',
    senha: '',
    cargo: 'caixa',
    comissao: 0,
  });
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => {
    setShowForm(false);
    setEditingId(null);
  });
  useEffect(() => {
    loadData();
  }, []);
  const loadData = () => {
    window.api.get('/api/usuarios').then(setUsuarios);
  };
  const handleOpenForm = (usuarioEdicao = null) => {
    if (usuarioEdicao) {
      setEditingId(usuarioEdicao.id);
      setForm({
        nome: usuarioEdicao.nome,
        login: usuarioEdicao.login,
        senha: '',
        cargo: usuarioEdicao.cargo,
        comissao: usuarioEdicao.comissao || 0,
      });
    } else {
      setEditingId(null);
      setForm({
        nome: '',
        login: '',
        senha: '',
        cargo: 'caixa',
        comissao: 0,
      });
    }
    setShowForm(true);
  };
  const handleSubmit = async (evt) => {
    evt.preventDefault();
    const isEditing = !!editingId;
    askConfirm(
      isEditing ? 'Atualizar este usuário?' : 'Criar este usuário?',
      async () => {
        try {
          await withLoading('Salvando usuário...', () => {
            if (isEditing) {
              const dadosAtualizacao = {
                nome: form.nome,
                login: form.login,
                cargo: form.cargo,
                comissao: Number(form.comissao) || 0,
              };
              if (form.senha) {
                dadosAtualizacao.senha = form.senha;
              }
              return window.api.put(`/api/usuarios/${editingId}`, dadosAtualizacao);
            }
            return window.api.post('/api/usuarios', form);
          });
          setForm({
            nome: '',
            login: '',
            senha: '',
            cargo: 'caixa',
            comissao: 0,
          });
          setShowForm(false);
          setEditingId(null);
          loadData();
        } catch (err) {
          const mensagemErro = getErrorMessage(err);
          showAlert(mensagemErro, {
            title: 'Erro ao salvar',
            danger: true,
          });
        }
      },
      {
        confirmLabel: isEditing ? 'Atualizar' : 'Criar',
        danger: false,
      },
    );
  };
  const handleDelete = async (usuarioId) => {
    askConfirm('Desativar este usuário?', async () => {
      try {
        await window.api.delete(`/api/usuarios/${usuarioId}`);
        loadData();
      } catch (err) {
        const mensagemErro = getErrorMessage(err);
        showAlert(mensagemErro, {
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
          <button className="btn-primary" onClick={() => handleOpenForm()}>
            + Novo Usuário
          </button>
        )}
      </div>
      {showForm && (user.cargo === 'admin' || user.cargo === 'gerente') && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
              {editingId ? 'Editar Usuário' : 'Novo Usuário'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Nome *</label>
                  <input
                    value={form.nome}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        nome: evt.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Login *</label>
                  <input
                    value={form.login}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        login: evt.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>{editingId ? 'Nova Senha (deixe vazio para manter)' : 'Senha *'}</label>
                  <input
                    type="password"
                    value={form.senha}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        senha: evt.target.value,
                      })
                    }
                    required={!editingId}
                  />
                </div>
                <div className="form-group">
                  <label>Cargo</label>
                  <select
                    value={form.cargo}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        cargo: evt.target.value,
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
                    value={form.comissao}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        comissao: evt.target.value,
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
                    setShowForm(false);
                    setEditingId(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {editingId ? 'Atualizar Usuário' : 'Salvar Usuário'}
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
              {usuarios.map((usuarioItem) => {
                const cargoLabel =
                  usuarioItem.cargo === 'admin'
                    ? 'Administrador'
                    : usuarioItem.cargo === 'gerente'
                      ? 'Gerente'
                      : usuarioItem.cargo === 'vendedor'
                        ? 'Vendedor'
                        : 'Caixa';
                const podeEditar =
                  user.cargo === 'admin' || (user.cargo === 'gerente' && usuarioItem.cargo !== 'admin');
                return (
                  <tr key={usuarioItem.id}>
                    <td>{usuarioItem.nome}</td>
                    <td>{usuarioItem.login}</td>
                    <td>{cargoLabel}</td>
                    <td>{usuarioItem.comissao > 0 ? `${usuarioItem.comissao}%` : '-'}</td>
                    <td>
                      {usuarioItem.ativo ? (
                        <span className="badge badge-success">Ativo</span>
                      ) : (
                        <span className="badge badge-danger">Inativo</span>
                      )}
                    </td>
                    <td>{new Date(usuarioItem.criado_em).toLocaleDateString('pt-BR')}</td>
                    <td
                      style={{
                        display: 'flex',
                        gap: 4,
                      }}
                    >
                      {podeEditar && (
                        <>
                          <button
                            className="btn-warning"
                            style={{
                              padding: '4px 10px',
                              fontSize: 12,
                            }}
                            onClick={() => handleOpenForm(usuarioItem)}
                          >
                            Editar
                          </button>
                          {usuarioItem.id !== user.id && (
                            <button
                              className="btn-danger"
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                              }}
                              onClick={() => handleDelete(usuarioItem.id)}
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
