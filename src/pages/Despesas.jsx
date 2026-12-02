import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { exportPDF } from '../utils/pdfExport';
import { useEscapeKey } from '../utils/useEscapeKey';
export default function Despesas({ user }) {
  const [despesas, setDespesas] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [showCatForm, setShowCatForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    descricao: '',
    valor: '',
    categoria_id: '',
    recorrencia: 'nenhuma',
    vencimento: '',
  });
  const [catForm, setCatForm] = useState({
    nome: '',
    descricao: '',
  });
  const [editingCatId, setEditingCatId] = useState(null);
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => {
    setShowForm(false);
    setEditingId(null);
  });
  useEscapeKey(showCatForm, () => fecharModalCategorias());
  const [filterMes, setFilterMes] = useState(() => {
    const hoje = new Date();
    return `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  });
  useEffect(() => {
    loadData();
  }, []);
  const loadData = () => {
    window.api.get('/api/despesas').then(setDespesas);
    window.api.get('/api/despesas-categorias').then(setCategorias);
  };
  const handleOpenForm = (despesa = null) => {
    if (despesa) {
      setEditingId(despesa.id);
      setForm({
        descricao: despesa.descricao,
        valor: despesa.valor,
        categoria_id: despesa.categoria_id || '',
        recorrencia: despesa.recorrencia || 'nenhuma',
        vencimento: despesa.vencimento || '',
      });
    } else {
      setEditingId(null);
      setForm({
        descricao: '',
        valor: '',
        categoria_id: '',
        recorrencia: 'nenhuma',
        vencimento: '',
      });
    }
    setShowForm(true);
  };
  const handleSubmit = async (evt) => {
    evt.preventDefault();
    const payload = {
      descricao: (form.descricao || '').trim(),
      valor: Number(form.valor),
      categoria_id: form.categoria_id || null,
      recorrencia: form.recorrencia || 'nenhuma',
      vencimento: form.vencimento || null,
    };
    try {
      await withLoading('Salvando despesa...', () =>
        editingId
          ? window.api.put(`/api/despesas/${editingId}`, payload)
          : window.api.post('/api/despesas', payload),
      );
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
  const handleDelete = async (id) => {
    askConfirm('Excluir esta despesa?', async () => {
      await window.api.delete(`/api/despesas/${id}`);
      loadData();
    });
  };
  const handleCatSubmit = async (evt) => {
    evt.preventDefault();
    await withLoading('Salvando categoria...', () =>
      editingCatId
        ? window.api.put(`/api/despesas-categorias/${editingCatId}`, catForm)
        : window.api.post('/api/despesas-categorias', catForm),
    );
    setCatForm({
      nome: '',
      descricao: '',
    });
    setEditingCatId(null);
    setShowCatForm(false);
    loadData();
  };
  const fecharModalCategorias = () => {
    setCatForm({
      nome: '',
      descricao: '',
    });
    setEditingCatId(null);
    setShowCatForm(false);
  };
  const handleCatDelete = async (id) => {
    askConfirm('Excluir esta categoria?', async () => {
      await window.api.delete(`/api/despesas-categorias/${id}`);
      loadData();
    });
  };
  const filtered = despesas.filter((despesa) => despesa.data && despesa.data.startsWith(filterMes));
  const totalDespesas = filtered.reduce((soma, despesa) => soma + Number(despesa.valor), 0);
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  const exportToPDF = () => {
    const cabecalhos = ['Descrição', 'Categoria', 'Valor', 'Recorrência', 'Vencimento', 'Data'];
    const linhas = filtered.map((despesa) => [
      despesa.descricao,
      despesa.categoria_nome || '-',
      formatCurrency(despesa.valor),
      recorrenciaLabel(despesa.recorrencia),
      despesa.vencimento ? new Date(despesa.vencimento + 'T00:00:00').toLocaleDateString('pt-BR') : '-',
      new Date(despesa.data + 'T00:00:00').toLocaleDateString('pt-BR'),
    ]);
    const titulo = `Despesas - ${new Date(filterMes + '-01T00:00:00').toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    })}`;
    exportPDF({
      title: titulo,
      headers: cabecalhos,
      data: linhas,
      footer: `Total: ${formatCurrency(totalDespesas)} | ${filtered.length} despesas`,
      filename: `despesas-${filterMes}.pdf`,
    });
  };
  const recorrenciaLabel = (recorrencia) =>
    recorrencia === 'mensal'
      ? 'Mensal'
      : recorrencia === 'quinzenal'
        ? 'Quinzenal'
        : recorrencia === 'anual'
          ? 'Anual'
          : recorrencia === 'nenhuma' || !recorrencia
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
          <button className="btn-secondary" onClick={() => setShowCatForm(true)}>
            Categorias
          </button>
          <button className="btn-primary" onClick={() => handleOpenForm()}>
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
              value={filterMes}
              onChange={(evt) => setFilterMes(evt.target.value)}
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
              {formatCurrency(totalDespesas)}
            </p>
          </div>
          <button className="btn-secondary" onClick={exportToPDF}>
            Exportar PDF
          </button>
        </div>
      </div>
      {showCatForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
              onSubmit={handleCatSubmit}
              style={{
                marginBottom: 16,
              }}
            >
              <div className="form-row">
                <div className="form-group">
                  <label>Nome *</label>
                  <input
                    value={catForm.nome}
                    onChange={(evt) =>
                      setCatForm({
                        ...catForm,
                        nome: evt.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Descrição</label>
                  <input
                    value={catForm.descricao}
                    onChange={(evt) =>
                      setCatForm({
                        ...catForm,
                        descricao: evt.target.value,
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
                    {editingCatId ? 'Atualizar' : 'Salvar'}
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
                  {categorias.map((categoria) => (
                    <tr key={categoria.id}>
                      <td>{categoria.nome}</td>
                      <td>{categoria.descricao || '-'}</td>
                      <td>{despesas.filter((despesa) => despesa.categoria_id === categoria.id).length}</td>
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
                            setEditingCatId(categoria.id);
                            setCatForm({
                              nome: categoria.nome,
                              descricao: categoria.descricao || '',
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
                          onClick={() => handleCatDelete(categoria.id)}
                        >
                          Excluir
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {categorias.length === 0 && (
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
              <button type="button" className="btn-secondary" onClick={fecharModalCategorias}>
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      {showForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
              {editingId ? 'Editar Despesa' : 'Nova Despesa'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Descrição *</label>
                  <input
                    value={form.descricao}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        descricao: evt.target.value,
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
                  <label>Categoria</label>
                  <select
                    value={form.categoria_id}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        categoria_id: evt.target.value,
                      })
                    }
                  >
                    <option value="">Sem categoria</option>
                    {categorias.map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Recorrência</label>
                  <select
                    value={form.recorrencia}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        recorrencia: evt.target.value,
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
                    value={form.vencimento}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        vencimento: evt.target.value,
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
                  {editingId ? 'Atualizar Despesa' : 'Salvar Despesa'}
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
              {filtered.map((despesa) => (
                <tr key={despesa.id}>
                  <td>{despesa.descricao}</td>
                  <td>{despesa.categoria_nome || '-'}</td>
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--danger)',
                    }}
                  >
                    {formatCurrency(despesa.valor)}
                  </td>
                  <td>{recorrenciaLabel(despesa.recorrencia)}</td>
                  <td>
                    {despesa.vencimento
                      ? new Date(despesa.vencimento + 'T00:00:00').toLocaleDateString('pt-BR')
                      : '-'}
                  </td>
                  <td>{new Date(despesa.data + 'T00:00:00').toLocaleDateString('pt-BR')}</td>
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
                      onClick={() => handleOpenForm(despesa)}
                    >
                      Editar
                    </button>
                    <button
                      className="btn-danger"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => handleDelete(despesa.id)}
                    >
                      Excluir
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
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
