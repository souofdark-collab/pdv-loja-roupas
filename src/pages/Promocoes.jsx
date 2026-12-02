import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { useEscapeKey } from '../utils/useEscapeKey';
export default function Promocoes() {
  const [promocoes, setPromocoes] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    nome: '',
    tipo: 'percentual',
    valor: '',
    inicio: '',
    fim: '',
    aplicavel_a: 'tudo',
    ativa: 1,
  });
  const [regras, setRegras] = useState([]);
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => {
    setForm({
      nome: '',
      tipo: 'percentual',
      valor: '',
      inicio: '',
      fim: '',
      aplicavel_a: 'tudo',
      ativa: 1,
    });
    setRegras([]);
    setShowForm(false);
    setEditingId(null);
  });
  useEffect(() => {
    loadData();
  }, []);
  const loadData = () => {
    window.api.get('/api/promocoes').then(setPromocoes);
    window.api.get('/api/categorias').then(setCategorias);
    window.api.get('/api/produtos').then(setProdutos);
  };
  const handleOpenForm = (promocao = null) => {
    if (promocao) {
      setEditingId(promocao.id);
      setForm({
        nome: promocao.nome,
        tipo: promocao.tipo,
        valor: promocao.valor,
        inicio: promocao.inicio || '',
        fim: promocao.fim || '',
        aplicavel_a: promocao.aplicavel_a,
        ativa: promocao.ativa,
      });
      window.api
        .get(`/api/promocoes/${promocao.id}/regras`)
        .then((regrasPromocao) => {
          setRegras(regrasPromocao || []);
          setShowForm(true);
        })
        .catch(() => {
          setRegras([]);
          setShowForm(true);
        });
      return;
    } else {
      setEditingId(null);
      setForm({
        nome: '',
        tipo: 'percentual',
        valor: '',
        inicio: '',
        fim: '',
        aplicavel_a: 'tudo',
        ativa: 1,
      });
      setRegras([]);
    }
    setShowForm(true);
  };
  const handleSubmit = async (evt) => {
    evt.preventDefault();
    const payload = {
      ...form,
      valor: Number(form.valor),
      ativa: Number(form.ativa),
      regras,
    };
    try {
      await withLoading('Salvando promoção...', () =>
        editingId
          ? window.api.put(`/api/promocoes/${editingId}`, payload)
          : window.api.post('/api/promocoes', payload),
      );
      setForm({
        nome: '',
        tipo: 'percentual',
        valor: '',
        inicio: '',
        fim: '',
        aplicavel_a: 'tudo',
        ativa: 1,
      });
      setRegras([]);
      setShowForm(false);
      setEditingId(null);
      loadData();
    } catch (err) {
      const mensagem = getErrorMessage(err);
      showAlert(mensagem, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const addRegra = () => {
    if (form.aplicavel_a === 'categoria') {
      setRegras([
        ...regras,
        {
          categoria_id: '',
          produto_id: null,
        },
      ]);
    } else {
      if (form.aplicavel_a === 'produto') {
        setRegras([
          ...regras,
          {
            categoria_id: null,
            produto_id: '',
          },
        ]);
      }
    }
  };
  const updateRegra = (indice, campo, valor) => {
    setRegras(
      regras.map((regra, idx) =>
        idx === indice
          ? {
              ...regra,
              [campo]: valor,
            }
          : regra,
      ),
    );
  };
  const handleDelete = async (id) => {
    askConfirm('Excluir esta promoção?', async () => {
      try {
        await window.api.delete(`/api/promocoes/${id}`);
        loadData();
      } catch (err) {
        const mensagem = getErrorMessage(err);
        showAlert(mensagem, {
          title: 'Erro ao excluir',
          danger: true,
        });
      }
    });
  };
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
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
        <button className="btn-primary" onClick={() => handleOpenForm()}>
          + Nova Promoção
        </button>
      </div>
      {showForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
              {editingId ? 'Editar Promoção' : 'Nova Promoção'}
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
                    type="text"
                    autoComplete="off"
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
                  <label>Tipo *</label>
                  <select
                    value={form.tipo}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        tipo: evt.target.value,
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
                    value={form.valor}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        valor: evt.target.value,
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
                    value={form.inicio}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        inicio: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Fim</label>
                  <input
                    type="date"
                    value={form.fim}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        fim: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Aplicável a</label>
                  <select
                    value={form.aplicavel_a}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        aplicavel_a: evt.target.value,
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
              {form.aplicavel_a !== 'tudo' && (
                <div className="form-group">
                  <label>Regras</label>
                  {regras.map((regra, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      {form.aplicavel_a === 'categoria' && (
                        <select
                          value={regra.categoria_id}
                          onChange={(evt) => updateRegra(idx, 'categoria_id', evt.target.value)}
                        >
                          <option value="">Selecione categoria...</option>
                          {categorias.map((categoria) => (
                            <option key={categoria.id} value={categoria.id}>
                              {categoria.nome}
                            </option>
                          ))}
                        </select>
                      )}
                      {form.aplicavel_a === 'produto' && (
                        <select
                          value={regra.produto_id}
                          onChange={(evt) => updateRegra(idx, 'produto_id', evt.target.value)}
                        >
                          <option value="">Selecione produto...</option>
                          {produtos.map((produto) => (
                            <option key={produto.id} value={produto.id}>
                              {produto.nome}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={addRegra}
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
                  value={form.ativa}
                  onChange={(evt) =>
                    setForm({
                      ...form,
                      ativa: Number(evt.target.value),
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
                    setShowForm(false);
                    setEditingId(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {editingId ? 'Atualizar Promoção' : 'Salvar Promoção'}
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
              {promocoes.map((promocao) => (
                <tr key={promocao.id}>
                  <td>{promocao.nome}</td>
                  <td>{promocao.tipo === 'percentual' ? '%' : 'R$'}</td>
                  <td>
                    {promocao.tipo === 'percentual' ? `${promocao.valor}%` : formatCurrency(promocao.valor)}
                  </td>
                  <td>{promocao.inicio ? new Date(promocao.inicio).toLocaleDateString('pt-BR') : '-'}</td>
                  <td>{promocao.fim ? new Date(promocao.fim).toLocaleDateString('pt-BR') : '-'}</td>
                  <td>{promocao.aplicavel_a}</td>
                  <td>
                    {promocao.ativa ? (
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
                      onClick={() => handleOpenForm(promocao)}
                    >
                      Editar
                    </button>
                    <button
                      className="btn-danger"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => handleDelete(promocao.id)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {promocoes.length === 0 && (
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
