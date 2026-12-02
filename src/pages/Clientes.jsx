import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { exportPDF } from '../utils/pdfExport';
import { useEscapeKey } from '../utils/useEscapeKey';
export default function Clientes({ user }) {
  const [clientes, setClientes] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
    endereco: '',
    data_nascimento: '',
    limite_credito: '',
  });
  const [search, setSearch] = useState('');
  const [selectedCliente, setSelectedCliente] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [showHistorico, setShowHistorico] = useState(false);
  const [fiadoModal, setFiadoModal] = useState(null);
  const [fiadoResumo, setFiadoResumo] = useState([]);
  const [pagamentoForm, setPagamentoForm] = useState(null);
  const isVendedor = user && user.cargo === 'vendedor';
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => {
    setShowForm(false);
    setEditingId(null);
  });
  useEscapeKey(showHistorico, () => setShowHistorico(false));
  useEscapeKey(!!fiadoModal, () => setFiadoModal(null));
  useEscapeKey(!!pagamentoForm, () => setPagamentoForm(null));
  useEffect(() => {
    loadData();
  }, []);
  const loadData = () => {
    window.api.get('/api/clientes').then(setClientes);
  };
  const handleOpenForm = (cliente = null) => {
    if (cliente) {
      if (isVendedor && cliente.criado_por_usuario_id !== user.id) {
        showAlert('Você só pode editar clientes criados por você.');
        return;
      }
      setEditingId(cliente.id);
      setForm({
        nome: cliente.nome,
        cpf: cliente.cpf || '',
        telefone: cliente.telefone || '',
        email: cliente.email || '',
        endereco: cliente.endereco || '',
        data_nascimento: cliente.data_nascimento || '',
        limite_credito: Number(cliente.limite_credito) > 0 ? String(cliente.limite_credito) : '',
      });
    } else {
      setEditingId(null);
      setForm({
        nome: '',
        cpf: '',
        telefone: '',
        email: '',
        endereco: '',
        data_nascimento: '',
        limite_credito: '',
      });
    }
    setShowForm(true);
  };
  const formatCPF = (valor) => {
    const digitos = valor.replace(/\D/g, '').slice(0, 14);
    return digitos.length <= 11
      ? digitos.length <= 3
        ? digitos
        : digitos.length <= 6
          ? `${digitos.slice(0, 3)}.${digitos.slice(3)}`
          : digitos.length <= 9
            ? `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6)}`
            : `${digitos.slice(0, 3)}.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-${digitos.slice(9)}`
      : `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12)}`;
  };
  const formatPhone = (valor) => {
    const digitos = valor.replace(/\D/g, '').slice(0, 11);
    return digitos.length <= 2
      ? digitos.length
        ? `(${digitos}`
        : ''
      : digitos.length <= 7
        ? `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`
        : `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
  };
  const handleCPFChange = (valor) => {
    setForm({
      ...form,
      cpf: formatCPF(valor),
    });
  };
  const handlePhoneChange = (valor) => {
    setForm({
      ...form,
      telefone: formatPhone(valor),
    });
  };
  const validateCPF = (valor) => {
    const digitos = (valor || '').replace(/\D/g, '');
    if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return false;
    const calcularDigito = (tamanho) => {
      let soma = 0;
      for (let idx = 0; idx < tamanho; idx++) soma += Number(digitos[idx]) * (tamanho + 1 - idx);
      const resto = (soma * 10) % 11;
      return resto === 10 ? 0 : resto;
    };
    return calcularDigito(9) === Number(digitos[9]) && calcularDigito(10) === Number(digitos[10]);
  };
  const validateCNPJ = (valor) => {
    const digitos = (valor || '').replace(/\D/g, '');
    if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) return false;
    const calcularDigito = (tamanho) => {
      const pesos =
        tamanho === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      let soma = 0;
      for (let idx = 0; idx < tamanho; idx++) soma += Number(digitos[idx]) * pesos[idx];
      const resto = soma % 11;
      return resto < 2 ? 0 : 11 - resto;
    };
    return calcularDigito(12) === Number(digitos[12]) && calcularDigito(13) === Number(digitos[13]);
  };
  const validateDoc = (valor) => {
    const digitos = (valor || '').replace(/\D/g, '');
    return digitos
      ? digitos.length === 11
        ? validateCPF(digitos)
        : digitos.length === 14
          ? validateCNPJ(digitos)
          : false
      : true;
  };
  const handleSubmit = async (evt) => {
    if ((evt.preventDefault(), form.cpf && !validateDoc(form.cpf))) {
      showAlert('CPF/CNPJ inválido. Verifique os dígitos.');
      return;
    }
    const dadosCliente = { ...form, limite_credito: Number(form.limite_credito) || 0 };
    try {
      await withLoading('Salvando cliente...', () =>
        editingId
          ? window.api.put(`/api/clientes/${editingId}`, dadosCliente)
          : window.api.post('/api/clientes', {
              ...dadosCliente,
              criado_por_usuario_id: isVendedor ? user.id : null,
            }),
      );
    } catch (err) {
      showAlert(getErrorMessage(err, 'Não foi possível salvar o cliente.'));
      return;
    }
    setForm({
      nome: '',
      cpf: '',
      telefone: '',
      email: '',
      endereco: '',
      data_nascimento: '',
      limite_credito: '',
    });
    setShowForm(false);
    setEditingId(null);
    loadData();
  };
  const handleDelete = async (clienteId) => {
    if (isVendedor) {
      showAlert('Vendedores não podem excluir clientes.');
      return;
    }
    askConfirm('Excluir este cliente?', async () => {
      try {
        await window.api.delete(`/api/clientes/${clienteId}`);
        loadData();
      } catch (err) {
        showAlert(getErrorMessage(err, 'Não foi possível excluir o cliente.'));
      }
    });
  };
  const handleVerHistorico = async (cliente) => {
    setSelectedCliente(cliente);
    const vendasCliente = (await window.api.get('/api/vendas'))
      .filter((venda) => venda.cliente_id === cliente.id)
      .sort((vendaA, vendaB) => new Date(vendaB.data) - new Date(vendaA.data));
    const vendasDetalhadas = await Promise.all(
      vendasCliente.map(async (venda) => await window.api.get(`/api/vendas/${venda.id}`)),
    );
    setHistorico(vendasDetalhadas);
    setShowHistorico(true);
  };
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  const totalGasto = historico
    .filter((venda) => venda.status !== 'cancelada')
    .reduce((acc, venda) => acc + Number(venda.total), 0);
  const openFiado = async (cliente) => {
    setSelectedCliente(cliente);
    const res = await window.api.get(`/api/fiado/cliente/${cliente.id}`);
    setFiadoResumo(res.vendas || []);
    setFiadoModal(cliente);
  };
  const pagarFiado = async () => {
    if (!pagamentoForm) return;
    const valorPago = Number(pagamentoForm.valor);
    if (!valorPago || valorPago <= 0) {
      showAlert('Valor inválido');
      return;
    }
    try {
      // withLoading cobre a tela: duplo clique não registra o pagamento duas vezes.
      await withLoading('Registrando pagamento...', () =>
        window.api.post('/api/fiado/pagamento', {
          venda_id: pagamentoForm.venda_id,
          valor: valorPago,
          forma_pagamento: pagamentoForm.forma_pagamento || 'dinheiro',
          usuario_id: user?.id,
          observacao: pagamentoForm.observacao || '',
        }),
      );
      setPagamentoForm(null);
      if (selectedCliente) {
        const res = await window.api.get(`/api/fiado/cliente/${selectedCliente.id}`);
        setFiadoResumo(res.vendas || []);
      }
    } catch (err) {
      showAlert(getErrorMessage(err, 'Erro ao registrar pagamento'));
    }
  };
  const saldoTotalFiado = fiadoResumo
    .filter((venda) => venda.status === 'finalizada')
    .reduce((acc, venda) => acc + Number(venda.saldo_devedor || 0), 0);
  const exportHistoricoPDF = () => {
    if (!selectedCliente || !historico.length) return;
    const cabecalhos = ['#', 'Data', 'Produtos', 'Pagamento', 'Status', 'Total'];
    const linhas = [];
    historico.forEach((venda) => {
      const produtosTexto = (venda.itens || [])
        .map((item) => `${item.produto_nome} (${item.quantidade}x)`)
        .join(', ');
      linhas.push([
        `#${venda.id}`,
        new Date(venda.data).toLocaleString('pt-BR'),
        produtosTexto,
        venda.forma_pagamento,
        venda.status,
        formatCurrency(venda.total),
      ]);
    });
    exportPDF({
      title: `Histórico de Compras - ${selectedCliente.nome}`,
      headers: cabecalhos,
      data: linhas,
      footer: `${historico.length} compras | Total gasto: ${formatCurrency(totalGasto)}`,
      filename: `compras-${selectedCliente.nome.replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };
  const filtered = search
    ? clientes.filter(
        (cliente) =>
          cliente.nome.toLowerCase().includes(search.toLowerCase()) ||
          (cliente.cpf && cliente.cpf.includes(search)) ||
          (cliente.telefone && cliente.telefone.includes(search)),
      )
    : clientes;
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
        <button className="btn-primary" onClick={() => handleOpenForm()}>
          + Novo Cliente
        </button>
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
              {editingId ? 'Editar Cliente' : 'Novo Cliente'}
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
                  <label>CPF / CNPJ</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={form.cpf}
                    onChange={(evt) => handleCPFChange(evt.target.value)}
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
                    value={form.telefone}
                    onChange={(evt) => handlePhoneChange(evt.target.value)}
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="text"
                    autoComplete="off"
                    value={form.email}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        email: evt.target.value,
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
                    value={form.endereco}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        endereco: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Data de Nascimento</label>
                  <input
                    type="date"
                    value={form.data_nascimento}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        data_nascimento: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Limite de fiado (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.limite_credito}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        limite_credito: evt.target.value,
                      })
                    }
                    placeholder="Sem limite"
                    title="Total máximo em aberto no fiado. Vazio ou 0 = sem limite."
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
                  {editingId ? 'Atualizar Cliente' : 'Salvar Cliente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="card">
        <input
          placeholder="Buscar por nome, CPF ou telefone..."
          value={search}
          onChange={(evt) => setSearch(evt.target.value)}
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
              {filtered.map((cliente) => (
                <tr key={cliente.id}>
                  <td>{cliente.nome}</td>
                  <td>{cliente.cpf || '-'}</td>
                  <td>{cliente.telefone || '-'}</td>
                  <td>{cliente.email || '-'}</td>
                  <td>
                    {cliente.data_nascimento
                      ? new Date(cliente.data_nascimento + 'T00:00:00').toLocaleDateString('pt-BR')
                      : '-'}
                  </td>
                  <td>{cliente.endereco || '-'}</td>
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
                      onClick={() => handleVerHistorico(cliente)}
                    >
                      Ver Compras
                    </button>
                    <button
                      className="btn-warning"
                      style={{
                        padding: '4px 10px',
                        fontSize: 12,
                      }}
                      onClick={() => openFiado(cliente)}
                    >
                      Fiado
                    </button>
                    {(!isVendedor || cliente.criado_por_usuario_id === user.id) && (
                      <button
                        className="btn-warning"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => handleOpenForm(cliente)}
                      >
                        Editar
                      </button>
                    )}
                    {!isVendedor && (
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => handleDelete(cliente.id)}
                      >
                        Excluir
                      </button>
                    )}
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
              Nenhum cliente encontrado
            </p>
          )}
        </div>
      </div>
      {modalEl}
      {fiadoModal && (
        <div className="modal-overlay">
          <div
            className="modal"
            style={{
              maxWidth: 700,
              width: '90%',
            }}
            onClick={(evt) => evt.stopPropagation()}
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
                setFiadoModal(null);
                setPagamentoForm(null);
              }}
            >
              Fechar
            </button>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              Fiado — {fiadoModal.nome}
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
                  color: saldoTotalFiado > 0 ? 'var(--danger, crimson)' : 'var(--accent)',
                }}
              >
                {formatCurrency(saldoTotalFiado)}
              </strong>
            </p>
            {fiadoResumo.length === 0 ? (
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
                      <th>Vencimento</th>
                      <th>Total</th>
                      <th>Saldo</th>
                      <th>Status</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {fiadoResumo.map((venda) => (
                      <tr key={venda.id}>
                        <td>#{venda.id}</td>
                        <td>{new Date(venda.data).toLocaleDateString('pt-BR')}</td>
                        <td
                          style={{
                            color:
                              venda.vencimento &&
                              Number(venda.saldo_devedor || 0) > 0 &&
                              venda.vencimento < new Date().toLocaleDateString('sv-SE')
                                ? 'var(--danger)'
                                : undefined,
                            fontWeight: 600,
                          }}
                        >
                          {venda.vencimento
                            ? new Date(venda.vencimento + 'T00:00:00').toLocaleDateString('pt-BR')
                            : '-'}
                        </td>
                        <td>{formatCurrency(venda.total)}</td>
                        <td>
                          <strong
                            style={{
                              color:
                                Number(venda.saldo_devedor || 0) > 0 ? 'var(--danger, crimson)' : 'inherit',
                            }}
                          >
                            {formatCurrency(venda.saldo_devedor || 0)}
                          </strong>
                        </td>
                        <td>{Number(venda.saldo_devedor || 0) <= 0 ? 'quitado' : 'em aberto'}</td>
                        <td>
                          {Number(venda.saldo_devedor || 0) > 0 && venda.status === 'finalizada' && (
                            <button
                              className="btn-primary"
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                              }}
                              onClick={() =>
                                setPagamentoForm({
                                  venda_id: venda.id,
                                  valor: venda.saldo_devedor,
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
            {pagamentoForm && (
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
                  Receber pagamento — Venda #{pagamentoForm.venda_id}
                </h3>
                <div className="form-row">
                  <div className="form-group">
                    <label>Valor</label>
                    <input
                      type="number"
                      step="0.01"
                      value={pagamentoForm.valor}
                      onChange={(evt) =>
                        setPagamentoForm({
                          ...pagamentoForm,
                          valor: evt.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Forma</label>
                    <select
                      value={pagamentoForm.forma_pagamento}
                      onChange={(evt) =>
                        setPagamentoForm({
                          ...pagamentoForm,
                          forma_pagamento: evt.target.value,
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
                    value={pagamentoForm.observacao}
                    onChange={(evt) =>
                      setPagamentoForm({
                        ...pagamentoForm,
                        observacao: evt.target.value,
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
                  <button className="btn-secondary" onClick={() => setPagamentoForm(null)}>
                    Cancelar
                  </button>
                  <button className="btn-primary" onClick={pagarFiado}>
                    Confirmar Pagamento
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {showHistorico && selectedCliente && (
        <div className="modal-overlay">
          <div
            className="modal"
            style={{
              maxWidth: 900,
              width: '90%',
            }}
            onClick={(evt) => evt.stopPropagation()}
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
              onClick={() => setShowHistorico(false)}
            >
              Fechar
            </button>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              Histórico de Compras - {selectedCliente.nome}
            </h2>
            <button
              className="btn-secondary"
              onClick={exportHistoricoPDF}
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
              {historico.length} vendas | Total gasto:{' '}
              <strong
                style={{
                  color: 'var(--accent)',
                }}
              >
                {formatCurrency(totalGasto)}
              </strong>
            </p>
            <div
              style={{
                maxHeight: '60vh',
                overflow: 'auto',
              }}
            >
              {historico.length === 0 ? (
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
                historico.map((venda) => (
                  <div
                    key={venda.id}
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
                        <strong>Venda #{venda.id}</strong> - {new Date(venda.data).toLocaleString('pt-BR')}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: 8,
                          alignItems: 'center',
                        }}
                      >
                        <span
                          className={`badge ${venda.status === 'finalizada' ? 'badge-success' : venda.status === 'cancelada' ? 'badge-danger' : 'badge-warning'}`}
                        >
                          {venda.status}
                        </span>
                        <strong
                          style={{
                            color: 'var(--accent)',
                          }}
                        >
                          {formatCurrency(venda.total)}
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
                      Pagamento: {venda.forma_pagamento}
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
                        {venda.itens &&
                          venda.itens.map((item) => (
                            <tr key={item.id}>
                              <td>
                                {item.produto_nome} {item.tamanho && `(${item.tamanho}/${item.cor})`}
                              </td>
                              <td>{item.quantidade}</td>
                              <td>{formatCurrency(item.preco_unitario)}</td>
                              <td>{formatCurrency(item.quantidade * item.preco_unitario)}</td>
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
