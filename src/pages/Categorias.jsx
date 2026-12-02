import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { getStoredUser } from '../utils/session';
import { useEscapeKey } from '../utils/useEscapeKey';
export default function Categorias() {
  const isVendedor = getStoredUser()?.cargo === 'vendedor';
  const [categorias, setCategorias] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    nome: '',
    descricao: '',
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
    window.api.get('/api/categorias').then(setCategorias);
  };
  const handleOpenForm = (categoriaEdicao = null) => {
    if (categoriaEdicao) {
      setEditingId(categoriaEdicao.id);
      setForm({
        nome: categoriaEdicao.nome,
        descricao: categoriaEdicao.descricao || '',
      });
    } else {
      setEditingId(null);
      setForm({
        nome: '',
        descricao: '',
      });
    }
    setShowForm(true);
  };
  const handleSubmit = async (evt) => {
    evt.preventDefault();
    try {
      await withLoading('Salvando categoria...', () =>
        editingId
          ? window.api.put(`/api/categorias/${editingId}`, form)
          : window.api.post('/api/categorias', form),
      );
      setForm({
        nome: '',
        descricao: '',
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
  };
  const handleDelete = async (categoriaId) => {
    askConfirm('Excluir esta categoria?', async () => {
      try {
        await window.api.delete(`/api/categorias/${categoriaId}`);
        loadData();
      } catch (err) {
        const mensagemErro = getErrorMessage(err);
        showAlert(mensagemErro, {
          title: 'Erro ao excluir',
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
        <h1>Categorias</h1>
        {!isVendedor && (
          <button className="btn-primary" onClick={() => handleOpenForm()}>
            + Nova Categoria
          </button>
        )}
      </div>
      {showForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 560,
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
              {editingId ? 'Editar Categoria' : 'Nova Categoria'}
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
                <div
                  className="form-group"
                  style={{
                    flex: 3,
                  }}
                >
                  <label>Descrição</label>
                  <input
                    value={form.descricao}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        descricao: evt.target.value,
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
                    setShowForm(false);
                    setEditingId(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {editingId ? 'Atualizar' : 'Salvar'}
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
                <th>Descrição</th>
                {!isVendedor && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {categorias.map((categoria) => (
                <tr key={categoria.id}>
                  <td>{categoria.nome}</td>
                  <td>{categoria.descricao || '-'}</td>
                  {!isVendedor && (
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
                        onClick={() => handleOpenForm(categoria)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => handleDelete(categoria.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {categorias.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma categoria
            </p>
          )}
        </div>
      </div>
      {modalEl}
    </div>
  );
}
