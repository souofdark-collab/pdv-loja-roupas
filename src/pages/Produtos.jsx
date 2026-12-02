import JsBarcode from 'jsbarcode';
import { useEffect, useRef, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { fuzzyMatch } from '../utils/fuzzySearch';
import { exportPDF } from '../utils/pdfExport';
import { getStoredUser } from '../utils/session';
import { useEscapeKey } from '../utils/useEscapeKey';
const EMPTY_PRODUTO_FORM = {
  nome: '',
  descricao: '',
  preco_custo: '',
  preco_venda: '',
  codigo_barras: '',
  categoria_id: '',
  taxa_import_pct: '',
  taxa_venda_pct: '',
  frete: '',
  preco_av: '',
  ncm: '',
  cest: '',
  cfop: '5102',
  origem_mercadoria: 0,
  csosn: '102',
  unidade_comercial: 'UN',
  pis_cst: '01',
  cofins_cst: '01',
};
const TAMANHOS_PRODUTO = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XXG', '36', '38', '40', '42', '44', '46'];
function tamanhoPadrao(tamanhos) {
  return !tamanhos || tamanhos.length === 0 ? '' : tamanhos.includes('M') ? 'M' : tamanhos[0];
}
function novaVariacao(tamanho) {
  return {
    tamanho,
    cor: '',
    quantidade: '0',
    minimo: '5',
    codigo_barras: '',
  };
}
function calcCustoTotal(produto) {
  const custo = Number(produto.preco_custo) || 0;
  const taxaImport = Number(produto.taxa_import_pct) || 0;
  const frete = Number(produto.frete) || 0;
  return custo + (custo * taxaImport) / 100 + frete;
}
function calcPrecoSugerido(produto) {
  const custoTotal = calcCustoTotal(produto);
  return custoTotal <= 0 ? 0 : custoTotal * 2;
}
export default function Produtos() {
  const isVendedor = getStoredUser()?.cargo === 'vendedor';
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUTO_FORM);
  const [tamanhosDisponiveis, setTamanhosDisponiveis] = useState(TAMANHOS_PRODUTO);
  const [variacoes, setVariacoes] = useState(() => [novaVariacao(tamanhoPadrao(TAMANHOS_PRODUTO))]);
  const [showFiscal, setShowFiscal] = useState(false);
  const [search, setSearch] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [mostrarSemEstoque, setMostrarSemEstoque] = useState(false);
  const [barcodeProduct, setBarcodeProduct] = useState(null);
  const [historicoPrecosModal, setHistoricoPrecosModal] = useState(null);
  const [historicoPrecos, setHistoricoPrecos] = useState([]);
  const [scanMode, setScanMode] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState('');
  const svgRef = useRef(null);
  const scanInputRef = useRef(null);
  useEffect(() => {
    loadData();
  }, []);
  useEffect(() => {
    if (barcodeProduct && svgRef.current)
      try {
        JsBarcode(
          svgRef.current,
          barcodeProduct.codigo_barras || String(barcodeProduct.id).padStart(12, '0'),
          {
            format: 'CODE128',
            width: 2,
            height: 60,
            displayValue: true,
            fontSize: 12,
          },
        );
      } catch (err) {
        console.error('Erro ao gerar código de barras:', err);
      }
  }, [barcodeProduct]);
  useEffect(() => {
    if (scanMode) {
      setScanInput('');
      setScanError('');
      setTimeout(() => {
        return scanInputRef.current?.focus();
      }, 50);
    }
  }, [scanMode]);
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => {
    setShowForm(false);
    setEditingId(null);
  });
  useEscapeKey(scanMode, () => {
    setScanMode(false);
    setScanInput('');
    setScanError('');
  });
  useEscapeKey(!!barcodeProduct, () => setBarcodeProduct(null));
  useEscapeKey(!!historicoPrecosModal, () => {
    setHistoricoPrecosModal(null);
    setHistoricoPrecos([]);
  });
  const handleScanSubmit = (evt) => {
    if ((evt.preventDefault(), !scanInput.trim())) return;
    const codigoBusca = scanInput.trim();
    const produtoEncontrado = produtos.find(
      (produto) => produto.codigo_barras && produto.codigo_barras === codigoBusca,
    );
    if (produtoEncontrado) {
      setScanMode(false);
      setScanInput('');
      setScanError('');
      handleOpenForm(produtoEncontrado);
    } else {
      setScanError(`Produto não encontrado: "${scanInput}"`);
      setScanInput('');
      setTimeout(() => {
        return scanInputRef.current?.focus();
      }, 50);
    }
  };
  const loadData = () => {
    window.api.get('/api/produtos').then(setProdutos);
    window.api.get('/api/categorias').then(setCategorias);
    window.api
      .get('/api/configuracoes')
      .then((config) => {
        if (config && config.tamanhos_estoque)
          try {
            const tamanhosConfig = JSON.parse(config.tamanhos_estoque);
            if (Array.isArray(tamanhosConfig) && tamanhosConfig.length > 0) {
              setTamanhosDisponiveis(tamanhosConfig);
              const tamanhoInicial = tamanhoPadrao(tamanhosConfig);
              setVariacoes((variacoesAtuais) =>
                variacoesAtuais.map((variacao) =>
                  tamanhosConfig.includes(variacao.tamanho)
                    ? variacao
                    : {
                        ...variacao,
                        tamanho: tamanhoInicial,
                      },
                ),
              );
            }
          } catch {}
      })
      .catch(() => {});
  };
  const handleOpenForm = (produto = null) => {
    if (produto) {
      setEditingId(produto.id);
      setForm({
        ...EMPTY_PRODUTO_FORM,
        nome: produto.nome,
        descricao: produto.descricao || '',
        preco_custo: produto.preco_custo || '',
        preco_venda: produto.preco_venda,
        codigo_barras: produto.codigo_barras || '',
        categoria_id: produto.categoria_id || '',
        taxa_import_pct: produto.taxa_import_pct ? String(produto.taxa_import_pct) : '',
        taxa_venda_pct: produto.taxa_venda_pct ? String(produto.taxa_venda_pct) : '',
        frete: produto.frete ? String(produto.frete) : '',
        preco_av: produto.preco_av ? String(produto.preco_av) : '',
        ncm: produto.ncm || '',
        cest: produto.cest || '',
        cfop: produto.cfop || EMPTY_PRODUTO_FORM.cfop,
        origem_mercadoria: produto.origem_mercadoria ?? EMPTY_PRODUTO_FORM.origem_mercadoria,
        csosn: produto.csosn || EMPTY_PRODUTO_FORM.csosn,
        unidade_comercial: produto.unidade_comercial || EMPTY_PRODUTO_FORM.unidade_comercial,
        pis_cst: produto.pis_cst || EMPTY_PRODUTO_FORM.pis_cst,
        cofins_cst: produto.cofins_cst || EMPTY_PRODUTO_FORM.cofins_cst,
      });
    } else {
      setEditingId(null);
      setForm(EMPTY_PRODUTO_FORM);
      setVariacoes([novaVariacao(tamanhoPadrao(tamanhosDisponiveis))]);
    }
    setShowFiscal(false);
    setShowForm(true);
  };
  const atualizarVariacao = (indice, alteracoes) => {
    setVariacoes((variacoesAtuais) =>
      variacoesAtuais.map((variacao, idx) =>
        idx === indice
          ? {
              ...variacao,
              ...alteracoes,
            }
          : variacao,
      ),
    );
  };
  const adicionarVariacao = () => {
    setVariacoes((variacoesAtuais) => {
      const ultimaVariacao = variacoesAtuais[variacoesAtuais.length - 1];
      const indiceTamanho = tamanhosDisponiveis.indexOf(ultimaVariacao.tamanho);
      const proximoTamanho =
        indiceTamanho >= 0 && indiceTamanho < tamanhosDisponiveis.length - 1
          ? tamanhosDisponiveis[indiceTamanho + 1]
          : ultimaVariacao.tamanho;
      return [
        ...variacoesAtuais,
        {
          ...ultimaVariacao,
          tamanho: proximoTamanho,
          codigo_barras: '',
        },
      ];
    });
  };
  const removerVariacao = (indice) => {
    setVariacoes((variacoesAtuais) =>
      variacoesAtuais.length <= 1
        ? variacoesAtuais
        : variacoesAtuais.filter((variacao, idx) => idx !== indice),
    );
  };
  const gerarCodigoVariacao = (indice) => {
    const sufixo = (Date.now() + Math.floor(Math.random() * 99999)).toString().slice(-10);
    atualizarVariacao(indice, {
      codigo_barras: `789${sufixo}`,
    });
  };
  const openHistoricoPrecos = async (produto) => {
    setHistoricoPrecosModal(produto);
    const historico = await window.api.get(`/api/produtos/${produto.id}/historico-precos`);
    setHistoricoPrecos(historico);
  };
  const handleSubmit = async (evt) => {
    evt.preventDefault();
    const usuario = getStoredUser();
    const payload = {
      nome: (form.nome || '').trim(),
      descricao: (form.descricao || '').trim(),
      preco_custo: Number(form.preco_custo),
      preco_venda: Number(form.preco_venda),
      codigo_barras: (form.codigo_barras || '').trim(),
      categoria_id: form.categoria_id || null,
      usuario_id: usuario?.id,
      taxa_import_pct: form.taxa_import_pct === '' ? 0 : Number(form.taxa_import_pct),
      taxa_venda_pct: form.taxa_venda_pct === '' ? 0 : Number(form.taxa_venda_pct),
      frete: form.frete === '' ? 0 : Number(form.frete),
      preco_av: form.preco_av === '' ? 0 : Number(form.preco_av),
      ncm: form.ncm,
      cest: form.cest,
      cfop: form.cfop,
      origem_mercadoria: Number(form.origem_mercadoria),
      csosn: form.csosn,
      unidade_comercial: form.unidade_comercial,
      pis_cst: form.pis_cst,
      cofins_cst: form.cofins_cst,
    };
    if (!editingId) {
      payload.variacoes = variacoes.map((variacao) => {
        const variacaoPayload = {
          tamanho: (variacao.tamanho || '').trim(),
          cor: (variacao.cor || '').trim(),
          codigo_barras: (variacao.codigo_barras || '').trim() || null,
        };
        if (variacao.quantidade !== '' && variacao.quantidade != null) {
          variacaoPayload.quantidade = Number(variacao.quantidade);
        }
        if (variacao.minimo !== '' && variacao.minimo != null) {
          variacaoPayload.minimo = Number(variacao.minimo);
        }
        return variacaoPayload;
      });
    }
    try {
      await withLoading('Salvando produto...', () =>
        editingId
          ? window.api.put(`/api/produtos/${editingId}`, payload)
          : window.api.post('/api/produtos', payload),
      );
      setForm(EMPTY_PRODUTO_FORM);
      setVariacoes([novaVariacao(tamanhoPadrao(tamanhosDisponiveis))]);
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
  const generateBarcodeCode = () => {
    const sufixo = Date.now().toString().slice(-10);
    setForm({
      ...form,
      codigo_barras: `789${sufixo}`,
    });
  };
  const handleDelete = async (produtoId) => {
    askConfirm('Desativar este produto?', async () => {
      const usuario = getStoredUser();
      try {
        await window.api.delete(`/api/produtos/${produtoId}`, {
          usuario_id: usuario?.id,
        });
        loadData();
      } catch (err) {
        showAlert(getErrorMessage(err), {
          title: 'Não foi possível desativar',
          danger: true,
        });
      }
    });
  };
  const generateBarcode = (produto) => {
    let codigo = produto.codigo_barras;
    if (!codigo) {
      codigo = String(produto.id).padStart(12, '0');
      window.api.put(`/api/produtos/${produto.id}`, {
        ...produto,
        codigo_barras: codigo,
      });
    }
    setBarcodeProduct({
      ...produto,
      codigo_barras: codigo,
    });
  };
  const temEstoque = (produto) => Number(produto.estoque_total) > 0;
  const totalSemEstoque = produtos.filter((produto) => !temEstoque(produto)).length;
  const filtered = produtos.filter((produto) => {
    if (!mostrarSemEstoque && !temEstoque(produto)) return false;
    if (filtroCategoria === 'sem') {
      if (produto.categoria_id) return false;
    } else if (filtroCategoria !== '' && Number(produto.categoria_id) !== Number(filtroCategoria))
      return false;
    return search
      ? fuzzyMatch(produto.nome, search) || (produto.codigo_barras && produto.codigo_barras.includes(search))
      : true;
  });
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
        <h1>Produtos</h1>
        {!isVendedor && (
          <button className="btn-primary" onClick={() => handleOpenForm()}>
            + Novo Produto
          </button>
        )}
      </div>
      {showForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 780,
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
              {editingId ? 'Editar Produto' : 'Novo Produto'}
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
                {editingId && (
                  <div className="form-group">
                    <label>Código de Barras</label>
                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                      }}
                    >
                      <input
                        value={form.codigo_barras}
                        onChange={(evt) =>
                          setForm({
                            ...form,
                            codigo_barras: evt.target.value,
                          })
                        }
                        style={{
                          flex: 1,
                        }}
                        placeholder="Opcional"
                      />
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={generateBarcodeCode}
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        Gerar
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label>Descrição</label>
                <textarea
                  value={form.descricao}
                  onChange={(evt) =>
                    setForm({
                      ...form,
                      descricao: evt.target.value,
                    })
                  }
                  rows={2}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Preço Custo</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.preco_custo}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        preco_custo: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Taxa Import (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxa_import_pct}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        taxa_import_pct: evt.target.value,
                      })
                    }
                    placeholder="0"
                    title="Percentual sobre o custo (importação)"
                  />
                </div>
                <div className="form-group">
                  <label>Frete (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.frete}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        frete: evt.target.value,
                      })
                    }
                    placeholder="0,00"
                    title="Valor de frete somado ao custo"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Preço Cartão *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.preco_venda}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        preco_venda: evt.target.value,
                      })
                    }
                    required
                    title="Preço usado em todas as vendas, faturamento e CPV"
                  />
                </div>
                <div className="form-group">
                  <label>Preço AV</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.preco_av}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        preco_av: evt.target.value,
                      })
                    }
                    placeholder="Opcional"
                    title="Preço à vista — exibido APENAS na etiqueta. Não entra em cálculos. Vazio cai em fallback do Preço Cartão."
                  />
                </div>
                <div className="form-group">
                  <label>Taxa Venda (%)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.taxa_venda_pct}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        taxa_venda_pct: evt.target.value,
                      })
                    }
                    placeholder="0"
                    title="Imposto sobre a venda — desconta do lucro"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Preço Sugerido</label>
                  <div
                    style={{
                      display: 'flex',
                      gap: 6,
                    }}
                  >
                    <input
                      type="text"
                      value={calcPrecoSugerido(form) > 0 ? `R$ ${calcPrecoSugerido(form).toFixed(2)}` : '—'}
                      readOnly
                      style={{
                        flex: 1,
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                      }}
                      title="(custo + taxa import + frete) com 50% de margem sobre a venda"
                    />
                    {calcPrecoSugerido(form) > 0 && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          setForm({
                            ...form,
                            preco_venda: calcPrecoSugerido(form).toFixed(2),
                          })
                        }
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                          whiteSpace: 'nowrap',
                        }}
                        title="Copiar para Preço Cartão"
                      >
                        Usar
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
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
              </div>
              {!editingId && (
                <div
                  style={{
                    marginTop: 16,
                    paddingTop: 12,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 8,
                    }}
                  >
                    <strong>Variações de Estoque</strong>
                    <span
                      style={{
                        fontSize: 12,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Cada linha cria 1 SKU com código de barras único
                    </span>
                  </div>
                  <div
                    style={{
                      overflowX: 'auto',
                    }}
                  >
                    <table
                      style={{
                        width: '100%',
                        fontSize: 13,
                      }}
                    >
                      <thead>
                        <tr>
                          <th
                            style={{
                              width: 90,
                            }}
                          >
                            Tamanho
                          </th>
                          <th>Cor</th>
                          <th
                            style={{
                              width: 90,
                            }}
                          >
                            Qtd Estoque
                          </th>
                          <th
                            style={{
                              width: 90,
                            }}
                          >
                            Qtd Mínima
                          </th>
                          <th>Cód. Barras</th>
                          <th
                            style={{
                              width: 60,
                            }}
                          />
                        </tr>
                      </thead>
                      <tbody>
                        {variacoes.map((variacao, idx) => (
                          <tr key={idx}>
                            <td>
                              <select
                                value={variacao.tamanho}
                                onChange={(evt) =>
                                  atualizarVariacao(idx, {
                                    tamanho: evt.target.value,
                                  })
                                }
                              >
                                <option value="">—</option>
                                {tamanhosDisponiveis.map((tamanho) => (
                                  <option key={tamanho} value={tamanho}>
                                    {tamanho}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                value={variacao.cor}
                                onChange={(evt) =>
                                  atualizarVariacao(idx, {
                                    cor: evt.target.value,
                                  })
                                }
                                placeholder="Opcional"
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                value={variacao.quantidade}
                                onChange={(evt) =>
                                  atualizarVariacao(idx, {
                                    quantidade: evt.target.value,
                                  })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                value={variacao.minimo}
                                onChange={(evt) =>
                                  atualizarVariacao(idx, {
                                    minimo: evt.target.value,
                                  })
                                }
                              />
                            </td>
                            <td>
                              <div
                                style={{
                                  display: 'flex',
                                  gap: 4,
                                }}
                              >
                                <input
                                  value={variacao.codigo_barras}
                                  onChange={(evt) =>
                                    atualizarVariacao(idx, {
                                      codigo_barras: evt.target.value,
                                    })
                                  }
                                  placeholder="Auto"
                                  style={{
                                    flex: 1,
                                  }}
                                />
                                <button
                                  type="button"
                                  className="btn-secondary"
                                  onClick={() => gerarCodigoVariacao(idx)}
                                  style={{
                                    padding: '2px 8px',
                                    fontSize: 11,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  Gerar
                                </button>
                              </div>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn-danger"
                                disabled={variacoes.length <= 1}
                                onClick={() => removerVariacao(idx)}
                                style={{
                                  padding: '4px 10px',
                                  fontSize: 12,
                                  opacity: variacoes.length <= 1 ? 0.4 : 1,
                                }}
                              >
                                ×
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={adicionarVariacao}
                    style={{
                      marginTop: 8,
                      padding: '4px 12px',
                      fontSize: 13,
                    }}
                  >
                    + Adicionar variação
                  </button>
                </div>
              )}
              <div
                style={{
                  marginTop: 16,
                  paddingTop: 12,
                  borderTop: '1px solid var(--border)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setShowFiscal((aberto) => !aberto)}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-primary)',
                    fontSize: 14,
                    cursor: 'pointer',
                    padding: 0,
                    fontWeight: 600,
                  }}
                >
                  {showFiscal ? '▾' : '▸'} Dados Fiscais (NFC-e)
                </button>
                {showFiscal && (
                  <div
                    style={{
                      marginTop: 12,
                    }}
                  >
                    <div className="form-row">
                      <div className="form-group">
                        <label>NCM (8 dígitos)</label>
                        <input
                          value={form.ncm}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              ncm: evt.target.value.replace(/\D/g, '').slice(0, 8),
                            })
                          }
                          placeholder="Ex: 61091000"
                          maxLength={8}
                        />
                      </div>
                      <div className="form-group">
                        <label>CEST (7 dígitos)</label>
                        <input
                          value={form.cest}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              cest: evt.target.value.replace(/\D/g, '').slice(0, 7),
                            })
                          }
                          placeholder="Opcional"
                          maxLength={7}
                        />
                      </div>
                      <div className="form-group">
                        <label>CFOP</label>
                        <input
                          value={form.cfop}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              cfop: evt.target.value.replace(/\D/g, '').slice(0, 4),
                            })
                          }
                          maxLength={4}
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Origem da Mercadoria</label>
                        <select
                          value={form.origem_mercadoria}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              origem_mercadoria: Number(evt.target.value),
                            })
                          }
                        >
                          <option value={0}>0 - Nacional</option>
                          <option value={1}>1 - Estrangeira (importação direta)</option>
                          <option value={2}>2 - Estrangeira (mercado interno)</option>
                          <option value={3}>3 - Nacional, mais de 40% conteúdo importado</option>
                          <option value={4}>4 - Nacional (PPB)</option>
                          <option value={5}>5 - Nacional, até 40% conteúdo importado</option>
                          <option value={6}>6 - Estrangeira (importação direta, sem similar nacional)</option>
                          <option value={7}>7 - Estrangeira (mercado interno, sem similar nacional)</option>
                          <option value={8}>8 - Nacional, mais de 70% conteúdo importado</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label>CSOSN (Simples Nacional)</label>
                        <select
                          value={form.csosn}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              csosn: evt.target.value,
                            })
                          }
                        >
                          <option value="101">101 - Tributada com permissão de crédito</option>
                          <option value="102">102 - Tributada sem permissão de crédito</option>
                          <option value="103">103 - Isenção do ICMS na faixa de receita bruta</option>
                          <option value="201">201 - Tributada com crédito + ST</option>
                          <option value="202">202 - Tributada sem crédito + ST</option>
                          <option value="203">203 - Isenção do ICMS + ST</option>
                          <option value="300">300 - Imune</option>
                          <option value="400">400 - Não tributada</option>
                          <option value="500">500 - ICMS cobrado anteriormente por ST</option>
                          <option value="900">900 - Outros</option>
                        </select>
                      </div>
                      <div className="form-group">
                        <label>Unidade Comercial</label>
                        <input
                          value={form.unidade_comercial}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              unidade_comercial: evt.target.value.toUpperCase().slice(0, 6),
                            })
                          }
                          maxLength={6}
                        />
                      </div>
                    </div>
                    <div className="form-row">
                      <div className="form-group">
                        <label>PIS CST</label>
                        <input
                          value={form.pis_cst}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              pis_cst: evt.target.value.replace(/\D/g, '').slice(0, 2),
                            })
                          }
                          maxLength={2}
                        />
                      </div>
                      <div className="form-group">
                        <label>COFINS CST</label>
                        <input
                          value={form.cofins_cst}
                          onChange={(evt) =>
                            setForm({
                              ...form,
                              cofins_cst: evt.target.value.replace(/\D/g, '').slice(0, 2),
                            })
                          }
                          maxLength={2}
                        />
                      </div>
                      <div
                        className="form-group"
                        style={{
                          flex: 1,
                        }}
                      />
                    </div>
                    {!form.ncm && (
                      <div
                        style={{
                          fontSize: 12,
                          color: '#d4a017',
                          marginTop: 4,
                        }}
                      >
                        Atenção: NCM vazio impede a emissão de NFC-e para este produto.
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  justifyContent: 'flex-end',
                  marginTop: 16,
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
                  {editingId ? 'Atualizar Produto' : 'Salvar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {modalEl}
      {scanMode && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 380,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: 56,
                marginBottom: 8,
              }}
            >
              📦
            </div>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              Aguardando Leitura
            </h2>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: 14,
                marginBottom: 24,
              }}
            >
              Aproxime o leitor de código de barras do produto
            </p>
            <form onSubmit={handleScanSubmit}>
              <input
                ref={scanInputRef}
                value={scanInput}
                onChange={(evt) => {
                  setScanInput(evt.target.value);
                  setScanError('');
                }}
                placeholder="Código de barras..."
                autoComplete="off"
                style={{
                  textAlign: 'center',
                  fontSize: 18,
                  letterSpacing: 3,
                  marginBottom: 8,
                }}
              />
              {scanError && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                >
                  {scanError}
                </p>
              )}
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 16,
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  style={{
                    flex: 1,
                  }}
                  onClick={() => {
                    setScanMode(false);
                    setScanInput('');
                    setScanError('');
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{
                    flex: 1,
                  }}
                >
                  Buscar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {barcodeProduct && (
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
                marginBottom: 16,
              }}
            >
              Código de Barras
            </h3>
            <div
              style={{
                background: 'white',
                padding: 16,
                borderRadius: 8,
                textAlign: 'center',
              }}
            >
              <svg ref={svgRef} />
            </div>
            <p
              style={{
                marginTop: 12,
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              Produto: {barcodeProduct.nome} | Código: {barcodeProduct.codigo_barras}
            </p>
            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 12,
              }}
            >
              <button
                className="btn-secondary"
                onClick={() => {
                  window.print();
                }}
                style={{
                  flex: 1,
                }}
              >
                Imprimir
              </button>
              <button
                className="btn-primary"
                onClick={() => setBarcodeProduct(null)}
                style={{
                  flex: 1,
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="card">
        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'center',
            marginBottom: 16,
            flexWrap: 'wrap',
          }}
        >
          <input
            placeholder="Buscar produtos"
            value={search}
            onChange={(evt) => setSearch(evt.target.value)}
            style={{
              fontSize: 16,
              padding: 12,
              flex: '1 1 240px',
              minWidth: 0,
              boxSizing: 'border-box',
            }}
          />
          <select
            value={filtroCategoria}
            onChange={(evt) => setFiltroCategoria(evt.target.value)}
            style={{
              fontSize: 14,
              padding: 12,
              maxWidth: 220,
              flexShrink: 0,
              boxSizing: 'border-box',
            }}
            title="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            <option value="sem">Sem categoria</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nome}
              </option>
            ))}
          </select>
          <label
            title="Produtos sem nenhuma unidade em estoque ficam ocultos da lista"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 13,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              flexShrink: 0,
              whiteSpace: 'nowrap',
            }}
          >
            <input
              type="checkbox"
              checked={mostrarSemEstoque}
              onChange={(evt) => setMostrarSemEstoque(evt.target.checked)}
              style={{ width: 'auto', margin: 0 }}
            />
            Mostrar sem estoque ({totalSemEstoque})
          </label>
          <button
            onClick={() => setScanMode(true)}
            title="Buscar por código de barras"
            style={{
              padding: '8px 12px',
              background: 'var(--border)',
              color: 'var(--text-secondary)',
              fontSize: 20,
              borderRadius: 6,
              cursor: 'pointer',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
            }}
          >
            📦
          </button>
          {!isVendedor && (
            <>
              <button
                className="btn-secondary"
                onClick={() => {
                  const escaparCsv = (valor) => {
                    const texto = String(valor ?? '');
                    return /[",\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
                  };
                  const formatarPrecoAv = (produto) =>
                    Number(produto.preco_av) > 0 ? formatCurrency(produto.preco_av) : '-';
                  let csv = `Nome,Categoria,Custo,Cartão,AV,Código
`;
                  filtered.forEach((produto) => {
                    csv +=
                      [
                        produto.nome,
                        produto.categoria_nome || '-',
                        formatCurrency(produto.preco_custo),
                        formatCurrency(produto.preco_venda),
                        formatarPrecoAv(produto),
                        produto.codigo_barras || '-',
                      ]
                        .map(escaparCsv)
                        .join(',') +
                      `
`;
                  });
                  const blob = new Blob([csv], {
                    type: 'text/csv',
                  });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `produtos-${new Date().toISOString().split('T')[0]}.csv`;
                  link.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Exportar CSV
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  const cabecalhos = ['Nome', 'Categoria', 'Custo', 'Cartão', 'AV', 'Código'];
                  const linhas = filtered.map((produto) => [
                    produto.nome,
                    produto.categoria_nome || '-',
                    formatCurrency(produto.preco_custo),
                    formatCurrency(produto.preco_venda),
                    Number(produto.preco_av) > 0 ? formatCurrency(produto.preco_av) : '-',
                    produto.codigo_barras || '-',
                  ]);
                  const filtroTexto = `Filtro: ${filtroCategoria === '' ? 'Todas as categorias' : filtroCategoria === 'sem' ? 'Sem categoria' : (categorias.find((categoria) => String(categoria.id) === String(filtroCategoria)) || {}).nome || '—'}${search ? ` | Busca: "${search}"` : ''}`;
                  exportPDF({
                    title: 'Relatório de Produtos',
                    headers: cabecalhos,
                    data: linhas,
                    footer: `${filtroTexto} • ${filtered.length} produtos`,
                    filename: `produtos-${new Date().toISOString().split('T')[0]}.pdf`,
                  });
                }}
              >
                Exportar PDF
              </button>
            </>
          )}
        </div>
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
                <th>Categoria</th>
                {!isVendedor && <th>Custo</th>}
                <th title="Preço usado em vendas, faturamento e CPV">Cartão</th>
                <th title="Preço à vista — exibido só na etiqueta">AV</th>
                <th>Código</th>
                {!isVendedor && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((produto) => (
                <tr key={produto.id}>
                  <td>{produto.nome}</td>
                  <td>{produto.categoria_nome || '-'}</td>
                  {!isVendedor && <td>{formatCurrency(produto.preco_custo)}</td>}
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent)',
                    }}
                  >
                    {formatCurrency(produto.preco_venda)}
                  </td>
                  <td
                    style={{
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {Number(produto.preco_av) > 0 ? formatCurrency(produto.preco_av) : '-'}
                  </td>
                  <td>{produto.codigo_barras || '-'}</td>
                  {!isVendedor && (
                    <td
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
                        onClick={() => generateBarcode(produto)}
                      >
                        Código
                      </button>
                      <button
                        className="btn-warning"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => handleOpenForm(produto)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => openHistoricoPrecos(produto)}
                      >
                        Preços
                      </button>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => handleDelete(produto.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  )}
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
              Nenhum produto encontrado
            </p>
          )}
        </div>
      </div>
      {historicoPrecosModal && (
        <div className="modal-overlay">
          <div
            className="modal"
            style={{
              maxWidth: 640,
            }}
            onClick={(evt) => evt.stopPropagation()}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Histórico de Preços — {historicoPrecosModal.nome}
            </h3>
            {historicoPrecos.length === 0 ? (
              <p
                style={{
                  color: 'var(--text-secondary)',
                  textAlign: 'center',
                  padding: 20,
                }}
              >
                Nenhuma alteração de preço registrada
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Custo Anterior</th>
                    <th>Custo Novo</th>
                    <th>Venda Anterior</th>
                    <th>Venda Nova</th>
                  </tr>
                </thead>
                <tbody>
                  {historicoPrecos.map((registro) => (
                    <tr key={registro.id}>
                      <td
                        style={{
                          fontSize: 12,
                        }}
                      >
                        {new Date(registro.criado_em).toLocaleString('pt-BR')}
                      </td>
                      <td>{formatCurrency(registro.preco_custo_anterior)}</td>
                      <td
                        style={{
                          color: 'var(--accent)',
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(registro.preco_custo_novo)}
                      </td>
                      <td>{formatCurrency(registro.preco_venda_anterior)}</td>
                      <td
                        style={{
                          color: 'var(--accent)',
                          fontWeight: 600,
                        }}
                      >
                        {formatCurrency(registro.preco_venda_novo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <button
              className="btn-secondary"
              style={{
                marginTop: 16,
              }}
              onClick={() => {
                setHistoricoPrecosModal(null);
                setHistoricoPrecos([]);
              }}
            >
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
