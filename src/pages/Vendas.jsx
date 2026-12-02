import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { buildDanfceHTML } from '../utils/danfce';
import { getErrorMessage, parseApiError } from '../utils/errors';
import { buildReceiptHTML } from '../utils/receipt';
import { getStoredUser } from '../utils/session';
import { useEscapeKey } from '../utils/useEscapeKey';
import { EstoqueSelect } from './PDV';
function periodoToRange(tipoPeriodo) {
  const agora = new Date();
  const formatarData = (data) =>
    `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
  if (tipoPeriodo === 'hoje') {
    const dataHoje = formatarData(agora);
    return {
      inicio: dataHoje,
      fim: dataHoje,
    };
  }
  if (tipoPeriodo === 'semana') {
    const inicioSemana = new Date(agora);
    inicioSemana.setDate(agora.getDate() - agora.getDay());
    return {
      inicio: formatarData(inicioSemana),
      fim: formatarData(agora),
    };
  }
  return tipoPeriodo === 'mes'
    ? {
        inicio: `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-01`,
        fim: formatarData(agora),
      }
    : {
        inicio: '',
        fim: '',
      };
}
export default function Vendas({ periodo }) {
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  const [vendas, setVendas] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState('finalizadas');
  const [selectedVenda, setSelectedVenda] = useState(null);
  const [editingVenda, setEditingVenda] = useState(null);
  const [editForm, setEditForm] = useState({
    forma_pagamento: '',
    status: '',
  });
  const [trocaForm, setTrocaForm] = useState(null);
  const [trocaVendaItens, setTrocaVendaItens] = useState([]);
  const [novoEstoqueId, setNovoEstoqueId] = useState('');
  const [produtosAll, setProdutosAll] = useState([]);
  const [estoqueAll, setEstoqueAll] = useState([]);
  const [formasPagamento, setFormasPagamento] = useState([]);
  const [cancelModal, setCancelModal] = useState(null);
  const [senhaAdmin, setSenhaAdmin] = useState('');
  const [loginAdmin, setLoginAdmin] = useState('');
  const [senhaErro, setSenhaErro] = useState('');
  const [motivoCancelamento, setMotivoCancelamento] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState(() => ({
    ...periodoToRange(periodo),
    forma_pagamento: '',
    cliente: '',
  }));
  useEscapeKey(!!cancelModal, () => {
    setCancelModal(null);
    setSenhaAdmin('');
    setLoginAdmin('');
    setSenhaErro('');
    setMotivoCancelamento('');
  });
  useEscapeKey(!!selectedVenda, () => setSelectedVenda(null));
  useEscapeKey(!!editingVenda, () => setEditingVenda(null));
  useEscapeKey(!!trocaForm, () => {
    setTrocaForm(null);
    setTrocaVendaItens([]);
    setNovoEstoqueId('');
  });
  useEffect(() => {
    loadData();
  }, []);
  const loadData = () => {
    window.api.get('/api/vendas').then(setVendas);
    window.api
      .get('/api/produtos')
      .then(setProdutosAll)
      .catch(() => {});
    window.api
      .get('/api/estoque')
      .then(setEstoqueAll)
      .catch(() => {});
    window.api
      .get('/api/formas-pagamento')
      .then((formas) => setFormasPagamento(formas.filter((forma) => forma.ativa)))
      .catch(() => {});
  };
  const openTroca = async (venda) => {
    setNovoEstoqueId('');
    try {
      const vendaCompleta = await window.api.get(`/api/vendas/${venda.id}`);
      setTrocaVendaItens(vendaCompleta.itens || []);
    } catch {
      setTrocaVendaItens([]);
    }
    setTrocaForm(venda);
  };
  const abrirDetalhes = async (venda) => {
    setSelectedVenda(venda);
    try {
      const vendaCompleta = await window.api.get(`/api/vendas/${venda.id}`);
      setSelectedVenda((vendaAtual) =>
        vendaAtual && vendaAtual.id === vendaCompleta.id ? vendaCompleta : vendaAtual,
      );
    } catch {}
  };
  const openEdit = (venda) => {
    setEditingVenda(venda.id);
    setEditForm({
      forma_pagamento: venda.forma_pagamento,
      status: venda.status,
    });
  };
  const handleEditSubmit = async (evt) => {
    if ((evt.preventDefault(), editForm.status === 'cancelada')) {
      const vendaOriginal = vendas.find((item) => item.id === editingVenda);
      if (vendaOriginal && vendaOriginal.status !== 'cancelada') {
        setMotivoCancelamento('');
        setCancelModal({
          vendaId: editingVenda,
          formData: editForm,
        });
        setEditingVenda(null);
        return;
      }
    }
    const usuario = getStoredUser();
    try {
      await window.api.put(`/api/vendas/${editingVenda}`, {
        ...editForm,
        usuario_id: usuario?.id,
      });
      setEditingVenda(null);
      loadData();
    } catch (err) {
      showAlert(getErrorMessage(err, 'Não foi possível alterar a venda.'));
    }
  };
  const handleConfirmarCancelamento = async () => {
    if ((setSenhaErro(''), !loginAdmin.trim())) {
      setSenhaErro('Informe o login do administrador.');
      return;
    }
    if (!motivoCancelamento.trim()) {
      setSenhaErro('Informe o motivo do cancelamento.');
      return;
    }
    const payload = {
      ...cancelModal.formData,
      motivo_cancelamento: motivoCancelamento.trim(),
      admin_credentials: {
        login: loginAdmin.trim(),
        senha: senhaAdmin,
      },
    };
    const vendaId = cancelModal.vendaId;
    const concluir = () => {
      setCancelModal(null);
      setSenhaAdmin('');
      setLoginAdmin('');
      setMotivoCancelamento('');
      loadData();
    };
    try {
      // Se a venda tem NFC-e autorizada, o servidor cancela a nota na SEFAZ junto.
      await withLoading('Cancelando venda...', () => window.api.put(`/api/vendas/${vendaId}`, payload));
      concluir();
    } catch (err) {
      if (err?.data?.code === 'NFCE_NAO_CANCELADA') {
        // A SEFAZ só cancela NFC-e até 30 minutos após a autorização.
        askConfirm(
          `${getErrorMessage(err)}\n\nA nota fiscal continuará válida. Cancelar a venda mesmo assim? (Avise o contador: a nota precisará de tratamento fiscal.)`,
          async () => {
            try {
              await withLoading('Cancelando venda...', () =>
                window.api.put(`/api/vendas/${vendaId}`, { ...payload, cancelar_sem_nota: true }),
              );
              concluir();
            } catch (err2) {
              setSenhaErro(getErrorMessage(err2, 'Falha ao cancelar venda.'));
            }
          },
          { title: 'NFC-e não cancelada', danger: true, confirmLabel: 'Cancelar só a venda', maxWidth: 460 },
        );
        return;
      }
      setSenhaErro(getErrorMessage(err, 'Falha ao cancelar venda.'));
    }
  };
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  const handleReprint = async (venda) => {
    var electronApi;
    let config = {};
    try {
      config = await window.api.get('/api/configuracoes');
    } catch {}
    let vendaCompleta = venda;
    try {
      vendaCompleta = await window.api.get(`/api/vendas/${venda.id}`);
    } catch {}
    const html = buildReceiptHTML({
      sale: vendaCompleta,
      config,
      reprint: true,
    });
    const impressora = config.impressora_padrao;
    if (impressora && (electronApi = window.electron) != null && electronApi.printReceipt) {
      await window.electron.printReceipt(html, impressora);
      return;
    }
    const janela = window.open('', '_blank');
    if (janela) {
      janela.document.write(html);
      janela.document.close();
      janela.focus();
      setTimeout(() => {
        janela.print();
        janela.close();
      }, 250);
    }
  };
  const imprimirDanfce = async (venda, nota) => {
    var electronApi;
    let config = {};
    try {
      config = await window.api.get('/api/configuracoes');
    } catch {}
    let vendaCompleta = venda;
    try {
      vendaCompleta = await window.api.get(`/api/vendas/${venda.id}`);
    } catch {}
    let cliente = null;
    if (vendaCompleta.cliente_id)
      try {
        cliente = await window.api.get(`/api/clientes/${vendaCompleta.cliente_id}`);
      } catch {}
    const html = buildDanfceHTML({
      sale: vendaCompleta,
      items: vendaCompleta.itens || [],
      cliente,
      nota,
      config,
    });
    const impressora = config.impressora_padrao;
    if (impressora && (electronApi = window.electron) != null && electronApi.printReceipt) {
      const resultado = await window.electron.printReceipt(html, impressora);
      if (resultado != null && resultado.success) return;
    }
    const janela = window.open('', '_blank');
    if (janela) {
      janela.document.write(html);
      janela.document.close();
      janela.focus();
      setTimeout(() => {
        janela.print();
      }, 500);
    }
  };
  const emitirNfce = async (venda) => {
    try {
      const res = await withLoading(
        `Emitindo NFC-e na SEFAZ...
Aguarde, isso pode levar alguns segundos.`,
        () =>
          window.api.post('/api/nfce/emitir', {
            venda_id: venda.id,
          }),
      );
      if (res.status === 'autorizada') {
        const numeroTexto = res.numero ? `Nº ${res.numero}` : '';
        const serieTexto = res.serie ? ` · Série ${res.serie}` : '';
        const chaveFormatada = res.chave
          ? res.chave
              .replace(/\D/g, '')
              .replace(/(.{4})/g, '$1 ')
              .trim()
          : '';
        const chaveTexto = chaveFormatada
          ? `
Chave: ${chaveFormatada}`
          : '';
        showAlert(
          `NFC-e autorizada pela SEFAZ. ${numeroTexto}${serieTexto}${chaveTexto}

Imprimindo cupom...`,
          {
            title: '✓ NFC-e emitida',
            maxWidth: 520,
          },
        );
        await withLoading('Preparando impressão...', () => imprimirDanfce(venda, res));
      } else if (res.status === 'rejeitada' || res.status === 'denegada') {
        showAlert(`NFC-e ${res.status}: ${res.motivo_rejeicao || 'sem detalhes da SEFAZ'}`);
      } else {
        if (res.status === 'processando') {
          showAlert('NFC-e está em processamento. Tente reimprimir em alguns segundos.');
        } else {
          showAlert(`Erro na emissão: ${res.motivo_rejeicao || res.status || 'desconhecido'}`);
        }
      }
    } catch (err) {
      const mensagem = (err?.message || 'Falha ao emitir nota').replace(/^\[\d{3}\]\s*/, '');
      const camposFaltando =
        err != null && err.data && Array.isArray(err.data.campos_faltando)
          ? `

Campos faltando: ${err.data.campos_faltando.join(', ')}`
          : '';
      showAlert(mensagem + camposFaltando);
    }
  };
  const obterStatusErro = (erro) => parseApiError(erro).status;
  const reimprimirNota = async (venda) => {
    let nota = null;
    try {
      nota = await window.api.get(`/api/nfce/venda/${venda.id}`);
    } catch (err) {
      if (obterStatusErro(err) === 404) {
        askConfirm('Esta venda ainda não tem NFC-e emitida. Deseja emitir agora?', () => emitirNfce(venda), {
          title: 'Emitir NFC-e?',
          confirmLabel: 'Emitir e imprimir',
          danger: false,
        });
        return;
      }
      showAlert('Erro ao buscar nota: ' + getErrorMessage(err));
      return;
    }
    if (nota.status === 'autorizada') {
      await withLoading('Preparando impressão...', () => imprimirDanfce(venda, nota));
      return;
    }
    if (nota.status === 'erro' || nota.status === 'rejeitada' || nota.status === 'denegada') {
      const motivo = nota.motivo_rejeicao || 'Tentativa anterior falhou';
      askConfirm(
        `Última tentativa de emissão falhou: ${motivo}

Tentar emitir novamente agora?`,
        () => emitirNfce(venda),
        {
          title: 'Re-emitir NFC-e',
          confirmLabel: 'Tentar novamente',
          danger: false,
        },
      );
      return;
    }
    if (nota.status === 'processando') {
      showAlert(
        'NFC-e ainda em processamento na SEFAZ. Aguarde alguns segundos e tente reimprimir novamente.',
      );
      return;
    }
    showAlert(`NFC-e em status inesperado: "${nota.status}".`);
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
        ].map((aba) => (
          <button
            key={aba.id}
            onClick={() => setAbaAtiva(aba.id)}
            style={{
              padding: '8px 18px',
              background: abaAtiva === aba.id ? 'var(--accent)' : 'transparent',
              color: abaAtiva === aba.id ? 'white' : 'var(--text-secondary)',
              border: '1px solid var(--border)',
              borderBottom: abaAtiva === aba.id ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: abaAtiva === aba.id ? '8px 8px 0 0' : 0,
              cursor: 'pointer',
              fontSize: 13,
              marginBottom: -1,
            }}
          >
            {aba.label} (
            {
              vendas.filter((venda) =>
                aba.id === 'canceladas' ? venda.status === 'cancelada' : venda.status !== 'cancelada',
              ).length
            }
            )
          </button>
        ))}
      </div>
      {cancelModal && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
              Cancelar Venda #{cancelModal.vendaId}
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
                value={motivoCancelamento}
                onChange={(evt) => {
                  setMotivoCancelamento(evt.target.value);
                  setSenhaErro('');
                }}
                rows={2}
                placeholder="Descreva o motivo do cancelamento"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Login (admin ou gerente)</label>
              <input
                value={loginAdmin}
                onChange={(evt) => {
                  setLoginAdmin(evt.target.value);
                  setSenhaErro('');
                }}
                placeholder="ex: admin"
              />
            </div>
            <div className="form-group">
              <label>Senha</label>
              <input
                type="password"
                value={senhaAdmin}
                onChange={(evt) => {
                  setSenhaAdmin(evt.target.value);
                  setSenhaErro('');
                }}
                onKeyDown={(evt) => evt.key === 'Enter' && handleConfirmarCancelamento()}
                placeholder="Senha do admin ou gerente"
              />
              {senhaErro && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {senhaErro}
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
                  setCancelModal(null);
                  setSenhaAdmin('');
                  setLoginAdmin('');
                  setSenhaErro('');
                  setMotivoCancelamento('');
                }}
              >
                Voltar
              </button>
              <button
                className="btn-danger"
                style={{
                  flex: 1,
                }}
                onClick={handleConfirmarCancelamento}
              >
                Confirmar Cancelamento
              </button>
            </div>
          </div>
        </div>
      )}
      {editingVenda &&
        (() => {
          const vendaEditando = vendas.find((venda) => venda.id === editingVenda);
          const nomesFormas = formasPagamento.map((forma) => forma.nome);
          const opcoesPagamento =
            editForm.forma_pagamento && !nomesFormas.includes(editForm.forma_pagamento)
              ? [editForm.forma_pagamento, ...nomesFormas]
              : nomesFormas;
          const vendaFinalizada = vendaEditando && vendaEditando.status === 'finalizada';
          return (
            <div className="modal-overlay">
              <div className="modal" onClick={(evt) => evt.stopPropagation()}>
                <h3
                  style={{
                    marginBottom: 8,
                  }}
                >
                  Editar Venda #{editingVenda}
                </h3>
                {vendaEditando && (
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                      marginBottom: 16,
                    }}
                  >
                    {new Date(vendaEditando.data).toLocaleString('pt-BR')} ·{' '}
                    {vendaEditando.cliente_nome || 'Sem cliente'} · {formatCurrency(vendaEditando.total)}
                    {vendaEditando.parcelas ? ` · ${vendaEditando.parcelas}x` : ''}
                  </p>
                )}
                <form onSubmit={handleEditSubmit}>
                  <div className="form-group">
                    <label>Forma de Pagamento</label>
                    <select
                      value={editForm.forma_pagamento}
                      onChange={(evt) =>
                        setEditForm({
                          ...editForm,
                          forma_pagamento: evt.target.value,
                        })
                      }
                    >
                      {opcoesPagamento.map((opcao) => (
                        <option key={opcao} value={opcao}>
                          {opcao}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Status</label>
                    <select
                      value={editForm.status}
                      onChange={(evt) =>
                        setEditForm({
                          ...editForm,
                          status: evt.target.value,
                        })
                      }
                    >
                      <option value="finalizada">Finalizada</option>
                      <option value="cancelada">Cancelada</option>
                    </select>
                  </div>
                  {editForm.status === 'cancelada' && (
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
                  {vendaFinalizada && (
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
                          setEditingVenda(null);
                          openTroca(vendaEditando);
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
                      onClick={() => setEditingVenda(null)}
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
            onClick={() => setShowFilters(!showFilters)}
          >
            {showFilters ? '▼ Filtros' : '▶ Filtros'}
          </button>
          <span
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
            }}
          >
            Mostrando:{' '}
            {(() => {
              const filtrosAtivos = filters;
              const vendasDaAba = vendas.filter((venda) =>
                abaAtiva === 'canceladas' ? venda.status === 'cancelada' : venda.status !== 'cancelada',
              );
              return `${vendasDaAba.filter((venda) => !((filtrosAtivos.forma_pagamento && venda.forma_pagamento !== filtrosAtivos.forma_pagamento) || (filtrosAtivos.cliente && !(venda.cliente_nome || '').toLowerCase().includes(filtrosAtivos.cliente.toLowerCase())) || (filtrosAtivos.inicio && venda.data < filtrosAtivos.inicio) || (filtrosAtivos.fim && venda.data > filtrosAtivos.fim + 'T23:59:59'))).length} / ${vendasDaAba.length}`;
            })()}
          </span>
          {(filters.inicio || filters.fim || filters.forma_pagamento || filters.cliente) && (
            <button
              className="btn-secondary"
              style={{
                padding: '4px 10px',
                fontSize: 12,
              }}
              onClick={() =>
                setFilters({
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
        {showFilters && (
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
              value={filters.inicio}
              onChange={(evt) =>
                setFilters({
                  ...filters,
                  inicio: evt.target.value,
                })
              }
              placeholder="Início"
            />
            <input
              type="date"
              value={filters.fim}
              onChange={(evt) =>
                setFilters({
                  ...filters,
                  fim: evt.target.value,
                })
              }
              placeholder="Fim"
            />
            <select
              value={filters.forma_pagamento}
              onChange={(evt) =>
                setFilters({
                  ...filters,
                  forma_pagamento: evt.target.value,
                })
              }
            >
              <option value="">Todos os pagamentos</option>
              {[...new Set(vendas.map((venda) => venda.forma_pagamento).filter(Boolean))]
                .sort()
                .map((forma) => (
                  <option key={forma} value={forma}>
                    {forma}
                  </option>
                ))}
            </select>
            <input
              value={filters.cliente}
              onChange={(evt) =>
                setFilters({
                  ...filters,
                  cliente: evt.target.value,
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
              {vendas
                .filter((venda) => {
                  if (abaAtiva === 'canceladas' ? venda.status !== 'cancelada' : venda.status === 'cancelada')
                    return false;
                  const filtrosAtivos = filters;
                  return !(
                    (filtrosAtivos.forma_pagamento &&
                      venda.forma_pagamento !== filtrosAtivos.forma_pagamento) ||
                    (filtrosAtivos.cliente &&
                      !(venda.cliente_nome || '')
                        .toLowerCase()
                        .includes(filtrosAtivos.cliente.toLowerCase())) ||
                    (filtrosAtivos.inicio && venda.data < filtrosAtivos.inicio) ||
                    (filtrosAtivos.fim && venda.data > filtrosAtivos.fim + 'T23:59:59')
                  );
                })
                .map((venda) => (
                  <tr key={venda.id}>
                    <td>{venda.id}</td>
                    <td>{new Date(venda.data).toLocaleString('pt-BR')}</td>
                    <td>{venda.cliente_nome || '-'}</td>
                    <td>{venda.vendedor_nome || venda.usuario_nome || '-'}</td>
                    <td>{venda.forma_pagamento}</td>
                    <td>{venda.parcelas ? `${venda.parcelas}x` : '-'}</td>
                    <td>
                      {venda.status === 'finalizada' && (
                        <span className="badge badge-success">Finalizada</span>
                      )}
                      {venda.status === 'cancelada' && <span className="badge badge-danger">Cancelada</span>}
                      {venda.status === 'devolvida' && <span className="badge badge-warning">Devolvida</span>}
                    </td>
                    <td
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                        maxWidth: 180,
                      }}
                      title={venda.motivo_cancelamento || ''}
                    >
                      {venda.motivo_cancelamento
                        ? venda.motivo_cancelamento.length > 30
                          ? venda.motivo_cancelamento.slice(0, 30) + '...'
                          : venda.motivo_cancelamento
                        : '-'}
                    </td>
                    <td
                      style={{
                        fontWeight: 600,
                        color: 'var(--accent)',
                      }}
                    >
                      {formatCurrency(venda.total)}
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
                          onClick={() => abrirDetalhes(venda)}
                        >
                          Ver
                        </button>
                        <button
                          className="btn-warning"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => openEdit(venda)}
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
        {vendas.length === 0 && (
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
      {selectedVenda && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              position: 'relative',
            }}
          >
            <button
              onClick={() => setSelectedVenda(null)}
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
              Detalhes da Venda #{selectedVenda.id}
            </h3>
            <p>
              <strong>Data:</strong> {new Date(selectedVenda.data).toLocaleString('pt-BR')}
            </p>
            <p>
              <strong>Cliente:</strong> {selectedVenda.cliente_nome || '-'}
            </p>
            <p>
              <strong>Vendedor:</strong> {selectedVenda.vendedor_nome || selectedVenda.usuario_nome || '-'}
            </p>
            {selectedVenda.vendedor_nome &&
              selectedVenda.usuario_nome &&
              selectedVenda.vendedor_nome !== selectedVenda.usuario_nome && (
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                  }}
                >
                  <strong>Operador (caixa):</strong> {selectedVenda.usuario_nome}
                </p>
              )}
            <p>
              <strong>Pagamento:</strong> {selectedVenda.forma_pagamento}
              {selectedVenda.parcelas ? ` (${selectedVenda.parcelas}x)` : ''}
            </p>
            <p>
              <strong>Status:</strong> {selectedVenda.status}
            </p>
            {selectedVenda.motivo_cancelamento && (
              <p
                style={{
                  color: 'var(--danger)',
                }}
              >
                <strong>Motivo:</strong> {selectedVenda.motivo_cancelamento}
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
                {selectedVenda.itens &&
                  selectedVenda.itens.map((item) => (
                    <tr key={item.id}>
                      <td>{item.produto_nome}</td>
                      <td>{item.quantidade}</td>
                      <td>{formatCurrency(item.preco_unitario)}</td>
                      <td>{formatCurrency(item.quantidade * item.preco_unitario)}</td>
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
              Total: {formatCurrency(selectedVenda.total)}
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
                onClick={() => handleReprint(selectedVenda)}
              >
                Reimprimir Cupom
              </button>
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                  minWidth: 120,
                }}
                onClick={() => reimprimirNota(selectedVenda)}
              >
                Reimprimir Nota
              </button>
            </div>
          </div>
        </div>
      )}
      {trocaForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 560,
            }}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Registrar Troca/Devolução - Venda #{trocaForm.id}
            </h3>
            <form
              onSubmit={async (evt) => {
                evt.preventDefault();
                const dadosForm = new FormData(evt.target);
                const usuario = getStoredUser();
                const idxItem = Number(dadosForm.get('item_idx'));
                const itemVenda = trocaVendaItens[idxItem];
                if (!itemVenda) {
                  showAlert('Selecione um item da venda');
                  return;
                }
                const quantidade = Math.min(Number(dadosForm.get('quantidade') || 1), itemVenda.quantidade);
                if (dadosForm.get('tipo') === 'troca' && !novoEstoqueId) {
                  showAlert('Escolha o item que o cliente vai levar na troca.');
                  return;
                }
                try {
                  await withLoading('Registrando troca/devolução...', () =>
                    window.api.post('/api/trocas', {
                      venda_id: trocaForm.id,
                      produto_id: itemVenda.produto_id,
                      estoque_id: itemVenda.estoque_id,
                      quantidade,
                      motivo: dadosForm.get('motivo'),
                      tipo: dadosForm.get('tipo'),
                      novo_produto_id:
                        (novoEstoqueId &&
                          (estoqueAll.find((itemEstoque) => itemEstoque.id === Number(novoEstoqueId)) || {})
                            .produto_id) ||
                        null,
                      novo_estoque_id: novoEstoqueId ? Number(novoEstoqueId) : null,
                      observacao: dadosForm.get('observacao'),
                      usuario_id: usuario.id,
                    }),
                  );
                } catch (err) {
                  showAlert(getErrorMessage(err, 'Não foi possível registrar a troca/devolução.'));
                  return;
                }
                setTrocaForm(null);
                setTrocaVendaItens([]);
                setNovoEstoqueId('');
                loadData();
              }}
            >
              <div className="form-group">
                <label>Tipo</label>
                <select
                  name="tipo"
                  defaultValue="troca"
                  onChange={(evt) => {
                    const wrapper = document.getElementById('novo-item-wrapper');
                    if (wrapper) {
                      wrapper.style.display = evt.target.value === 'troca' ? 'block' : 'none';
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
                  {trocaVendaItens.map((item, idx) => (
                    <option key={idx} value={idx}>
                      {item.produto_nome}{' '}
                      {item.tamanho || item.cor ? `(${item.tamanho || '-'}/${item.cor || '-'})` : ''} — qtd:{' '}
                      {item.quantidade}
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
                <EstoqueSelect
                  estoque={estoqueAll}
                  produtos={produtosAll}
                  value={novoEstoqueId}
                  onChange={setNovoEstoqueId}
                />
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
                    setTrocaForm(null);
                    setTrocaVendaItens([]);
                    setNovoEstoqueId('');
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
