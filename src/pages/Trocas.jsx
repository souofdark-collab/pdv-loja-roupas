import { useEffect, useMemo, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { fuzzyMatch } from '../utils/fuzzySearch';
import { exportPDF } from '../utils/pdfExport';
import { useEscapeKey } from '../utils/useEscapeKey';
function ProdutoSearch({ produtos, value, onChange, placeholder, autoFocus }) {
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(false);
  const selecionado = produtos.find((produto) => String(produto.id) === String(value));
  const filtrados = busca ? produtos.filter((produto) => fuzzyMatch(produto.nome, busca)) : produtos;
  return (
    <div>
      <input
        value={aberto ? busca : selecionado ? selecionado.nome : ''}
        placeholder={selecionado ? selecionado.nome : placeholder || 'Buscar produto...'}
        autoFocus={autoFocus}
        onFocus={() => {
          setAberto(true);
          setBusca('');
        }}
        onChange={(evt) => {
          setBusca(evt.target.value);
          setAberto(true);
        }}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
      />
      {aberto && (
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
                setAberto(false);
                setBusca('');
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
          {filtrados.length === 0 ? (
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
            filtrados.slice(0, 100).map((produto) => (
              <div
                key={produto.id}
                onMouseDown={() => {
                  onChange(String(produto.id));
                  setAberto(false);
                  setBusca('');
                }}
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                {produto.nome}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
function EstoqueSearch({ estoque, produtos, value, onChange, placeholder }) {
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(false);
  const disponiveis = estoque.filter((item) => item.quantidade > 0);
  const nomeProduto = (item) => {
    const produtoEncontrado = produtos.find((produto) => produto.id === item.produto_id);
    return produtoEncontrado ? produtoEncontrado.nome : item.produto_nome || `#${item.produto_id}`;
  };
  const descricaoItem = (item) =>
    `${nomeProduto(item)} (${item.tamanho || '-'}/${item.cor || '-'}) — disp: ${item.quantidade}`;
  const selecionado = disponiveis.find((item) => String(item.id) === String(value));
  const filtrados = busca
    ? disponiveis.filter((item) =>
        fuzzyMatch(`${nomeProduto(item)} ${item.tamanho || ''} ${item.cor || ''}`, busca),
      )
    : disponiveis;
  return (
    <div>
      <input
        value={aberto ? busca : selecionado ? descricaoItem(selecionado) : ''}
        placeholder={
          selecionado ? descricaoItem(selecionado) : placeholder || 'Buscar por nome, tamanho ou cor...'
        }
        onFocus={() => {
          setAberto(true);
          setBusca('');
        }}
        onChange={(evt) => {
          setBusca(evt.target.value);
          setAberto(true);
        }}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
      />
      {aberto && (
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
                setAberto(false);
                setBusca('');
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
          {filtrados.length === 0 ? (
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
            filtrados.slice(0, 100).map((item) => (
              <div
                key={item.id}
                onMouseDown={() => {
                  onChange(String(item.id));
                  setAberto(false);
                  setBusca('');
                }}
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                {descricaoItem(item)}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
export default function Trocas({ user }) {
  const [trocas, setTrocas] = useState([]);
  const [vendas, setVendas] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [estoque, setEstoque] = useState([]);
  const [form, setForm] = useState({
    venda_id: '',
    produto_id: '',
    motivo: '',
    tipo: 'troca',
    novo_estoque_id: '',
    observacao: '',
  });
  const [itensVenda, setItensVenda] = useState([]);
  const [filter, setFilter] = useState('todas');
  const { askInput, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => fecharModal());
  useEffect(() => {
    loadData();
  }, []);
  useEffect(() => {
    if (!form.venda_id) {
      setItensVenda([]);
      return;
    }
    let cancelado = false;
    window.api
      .get(`/api/vendas/${form.venda_id}`)
      .then((venda) => {
        if (!cancelado) {
          setItensVenda(venda.itens || []);
        }
      })
      .catch(() => {
        if (!cancelado) {
          setItensVenda([]);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [form.venda_id]);
  const produtosDisponiveis = useMemo(() => {
    if (!form.venda_id || itensVenda.length === 0) return produtos;
    const idsProdutos = new Set(itensVenda.map((item) => item.produto_id));
    return produtos.filter((produto) => idsProdutos.has(produto.id));
  }, [form.venda_id, itensVenda, produtos]);
  const loadData = () => {
    window.api.get('/api/trocas').then(setTrocas);
    window.api.get('/api/vendas').then(setVendas);
    window.api.get('/api/produtos').then(setProdutos);
    window.api.get('/api/estoque').then(setEstoque);
  };
  const limparForm = () => {
    setForm({
      venda_id: '',
      produto_id: '',
      motivo: '',
      tipo: 'troca',
      novo_estoque_id: '',
      observacao: '',
    });
  };
  const fecharModal = () => {
    limparForm();
    setShowForm(false);
  };
  const handleSubmit = async (evt) => {
    if ((evt.preventDefault(), !form.produto_id)) {
      showAlert('Selecione o produto a ser trocado/devolvido.', {
        title: 'Campo obrigatório',
        danger: true,
      });
      return;
    }
    if ((form.tipo || 'troca') === 'troca' && !form.novo_estoque_id) {
      showAlert('Escolha o item que o cliente vai levar na troca.', {
        title: 'Campo obrigatório',
        danger: true,
      });
      return;
    }
    try {
      const novoEstoque = form.novo_estoque_id
        ? estoque.find((item) => String(item.id) === String(form.novo_estoque_id))
        : null;
      await withLoading('Registrando troca...', () =>
        window.api.post('/api/trocas', {
          ...form,
          venda_id: form.venda_id ? Number(form.venda_id) : null,
          produto_id: Number(form.produto_id),
          novo_estoque_id: novoEstoque ? novoEstoque.id : null,
          novo_produto_id: novoEstoque ? novoEstoque.produto_id : null,
          usuario_id: user.id,
        }),
      );
      limparForm();
      setShowForm(false);
      loadData();
    } catch (err) {
      const mensagem = getErrorMessage(err);
      showAlert(mensagem, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const handleStatus = async (trocaId, novoStatus) => {
    const enviarAtualizacao = async (dados) => {
      try {
        await withLoading('Atualizando troca...', () => window.api.put(`/api/trocas/${trocaId}`, dados));
        loadData();
      } catch (err) {
        const mensagem = getErrorMessage(err);
        showAlert(mensagem, {
          title: 'Erro ao atualizar',
          danger: true,
        });
      }
    };
    if (novoStatus === 'recusada') {
      askInput(
        'Motivo da recusa',
        async (motivo) => {
          await enviarAtualizacao({
            status: 'recusada',
            observacao: motivo || undefined,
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
      await enviarAtualizacao({
        status: novoStatus,
      });
    }
  };
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  const exportToPDF = () => {
    const cabecalhos = ['#', 'Data', 'Tipo', 'Produto', 'Motivo', 'Status', 'Obs.'];
    const linhas = filtered.map((troca) => [
      troca.id,
      troca.criado_em ? new Date(troca.criado_em).toLocaleString('pt-BR') : '-',
      troca.tipo === 'troca' ? 'Troca' : 'Devolução',
      (produtos.find((produto) => produto.id === troca.produto_id) || {}).nome || '-',
      troca.motivo,
      troca.status === 'pendente' ? 'Pendente' : troca.status === 'concluida' ? 'Concluída' : 'Recusada',
      troca.observacao || '-',
    ]);
    const titulo =
      filter === 'todas'
        ? 'Controle de Trocas'
        : `Trocas - ${filter.charAt(0).toUpperCase() + filter.slice(1)}`;
    exportPDF({
      title: titulo,
      headers: cabecalhos,
      data: linhas,
      footer: `${filtered.length} trocas | ${pendentes} pendente(s)`,
      filename: `trocas-${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };
  const filtered = filter === 'todas' ? trocas : trocas.filter((troca) => troca.status === filter);
  const pendentes = trocas.filter((troca) => troca.status === 'pendente').length;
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
          {pendentes > 0 && (
            <span
              className="badge badge-warning"
              style={{
                marginLeft: 8,
              }}
            >
              {pendentes} pendente(s)
            </span>
          )}
        </h1>
        <div
          style={{
            display: 'flex',
            gap: 8,
          }}
        >
          <button className="btn-secondary" onClick={exportToPDF}>
            Exportar PDF
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              limparForm();
              setShowForm(true);
            }}
          >
            + Nova Troca/Devolução
          </button>
        </div>
      </div>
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
              Registrar Troca ou Devolução
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Venda Referente</label>
                  <select
                    value={form.venda_id}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        venda_id: evt.target.value,
                        produto_id: '',
                      })
                    }
                    autoFocus
                  >
                    <option value="">Sem venda (avulso)</option>
                    {vendas.slice(0, 50).map((venda) => (
                      <option key={venda.id} value={venda.id}>
                        #{venda.id} - {venda.cliente_nome || 'Sem cliente'} - {formatCurrency(venda.total)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        tipo: evt.target.value,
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
                    produtos={produtosDisponiveis}
                    value={form.produto_id}
                    onChange={(valor) =>
                      setForm({
                        ...form,
                        produto_id: valor,
                      })
                    }
                    placeholder={
                      form.venda_id ? 'Buscar entre os itens da venda...' : 'Buscar produto por nome...'
                    }
                  />
                  {form.venda_id && (
                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Mostrando apenas produtos da venda #{form.venda_id}
                    </span>
                  )}
                </div>
                {form.tipo === 'troca' && (
                  <div
                    className="form-group"
                    style={{
                      flex: 2,
                    }}
                  >
                    <label>Novo Produto (para troca)</label>
                    <EstoqueSearch
                      estoque={estoque}
                      produtos={produtos}
                      value={form.novo_estoque_id}
                      onChange={(valor) =>
                        setForm({
                          ...form,
                          novo_estoque_id: valor,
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
                  value={form.motivo}
                  onChange={(evt) =>
                    setForm({
                      ...form,
                      motivo: evt.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label>Observação</label>
                <textarea
                  value={form.observacao}
                  onChange={(evt) =>
                    setForm({
                      ...form,
                      observacao: evt.target.value,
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
                <button type="button" className="btn-secondary" onClick={fecharModal}>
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
        ].map((filtro) => (
          <button
            key={filtro.key}
            onClick={() => setFilter(filtro.key)}
            style={{
              padding: '6px 16px',
              fontSize: 13,
              background: filter === filtro.key ? 'var(--accent)' : 'var(--border)',
              color: 'white',
              borderRadius: 4,
              cursor: 'pointer',
              border: 'none',
            }}
          >
            {filtro.label}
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
              {filtered.map((troca) => (
                <tr key={troca.id}>
                  <td>{troca.id}</td>
                  <td>{troca.criado_em ? new Date(troca.criado_em).toLocaleString('pt-BR') : '-'}</td>
                  <td>
                    {troca.tipo === 'troca' ? (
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
                  <td>{(produtos.find((produto) => produto.id === troca.produto_id) || {}).nome || '-'}</td>
                  <td
                    style={{
                      maxWidth: 200,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {troca.motivo}
                  </td>
                  <td>
                    {troca.status === 'pendente' && <span className="badge badge-warning">Pendente</span>}
                    {troca.status === 'concluida' && <span className="badge badge-success">Concluída</span>}
                    {troca.status === 'recusada' && <span className="badge badge-danger">Recusada</span>}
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
                    {troca.observacao || '-'}
                  </td>
                  <td
                    style={{
                      display: 'flex',
                      gap: 4,
                    }}
                  >
                    {troca.status === 'pendente' && (
                      <>
                        <button
                          className="btn-success"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => handleStatus(troca.id, 'concluida')}
                        >
                          Aprovar
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => handleStatus(troca.id, 'recusada')}
                        >
                          Recusar
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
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
