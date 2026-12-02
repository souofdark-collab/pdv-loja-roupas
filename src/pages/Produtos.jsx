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

function tamanhoPadrao(i) {
  return !i || i.length === 0 ? '' : i.includes('M') ? 'M' : i[0];
}

function novaVariacao(i) {
  return {
    tamanho: i,
    cor: '',
    quantidade: '0',
    minimo: '5',
    codigo_barras: '',
  };
}

function calcCustoTotal(i) {
  const l = Number(i.preco_custo) || 0;
  const f = Number(i.taxa_import_pct) || 0;
  const h = Number(i.frete) || 0;
  return l + (l * f) / 100 + h;
}

function calcPrecoSugerido(i) {
  const l = calcCustoTotal(i);
  return l <= 0 ? 0 : l * 2;
}

export default function Produtos() {
  const i = getStoredUser()?.cargo === 'vendedor';
  const [l, f] = useState([]);
  const [h, y] = useState([]);
  const [p, j] = useState(false);
  const [g, m] = useState(null);
  const [a, s] = useState(EMPTY_PRODUTO_FORM);
  const [d, u] = useState(TAMANHOS_PRODUTO);
  const [v, w] = useState(() => [novaVariacao(tamanhoPadrao(TAMANHOS_PRODUTO))]);
  const [_, P] = useState(false);
  const [k, A] = useState('');
  const [$, ee] = useState('');
  const [J, z] = useState(null);
  const [T, q] = useState(null);
  const [S, E] = useState([]);
  const [I, G] = useState(false);
  const [te, oe] = useState('');
  const [X, fe] = useState('');
  const ie = useRef(null);
  const K = useRef(null);
  useEffect(() => {
    Se();
  }, []);
  useEffect(() => {
    if (J && ie.current)
      try {
        JsBarcode(ie.current, J.codigo_barras || String(J.id).padStart(12, '0'), {
          format: 'CODE128',
          width: 2,
          height: 60,
          displayValue: true,
          fontSize: 12,
        });
      } catch (R) {
        console.error('Erro ao gerar código de barras:', R);
      }
  }, [J]);
  useEffect(() => {
    if (I) {
      oe('');
      fe('');
      setTimeout(() => {
        return K.current?.focus();
      }, 50);
    }
  }, [I]);
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(p, () => {
    j(false);
    m(null);
  });
  useEscapeKey(I, () => {
    G(false);
    oe('');
    fe('');
  });
  useEscapeKey(!!J, () => z(null));
  useEscapeKey(!!T, () => {
    q(null);
    E([]);
  });
  const de = (R) => {
    if ((R.preventDefault(), !te.trim())) return;
    const ye = te.trim();
    const _e = l.find((je) => je.codigo_barras && je.codigo_barras === ye);
    if (_e) {
      G(false);
      oe('');
      fe('');
      N(_e);
    } else {
      fe(`Produto não encontrado: "${te}"`);
      oe('');
      setTimeout(() => {
        return K.current?.focus();
      }, 50);
    }
  };
  const Se = () => {
    window.api.get('/api/produtos').then(f);
    window.api.get('/api/categorias').then(y);
    window.api
      .get('/api/configuracoes')
      .then((R) => {
        if (R && R.tamanhos_estoque)
          try {
            const ye = JSON.parse(R.tamanhos_estoque);
            if (Array.isArray(ye) && ye.length > 0) {
              u(ye);
              const _e = tamanhoPadrao(ye);
              w((je) =>
                je.map((B) =>
                  ye.includes(B.tamanho)
                    ? B
                    : {
                        ...B,
                        tamanho: _e,
                      },
                ),
              );
            }
          } catch {}
      })
      .catch(() => {});
  };
  const N = (R = null) => {
    if (R) {
      m(R.id);
      s({
        ...EMPTY_PRODUTO_FORM,
        nome: R.nome,
        descricao: R.descricao || '',
        preco_custo: R.preco_custo || '',
        preco_venda: R.preco_venda,
        codigo_barras: R.codigo_barras || '',
        categoria_id: R.categoria_id || '',
        taxa_import_pct: R.taxa_import_pct ? String(R.taxa_import_pct) : '',
        taxa_venda_pct: R.taxa_venda_pct ? String(R.taxa_venda_pct) : '',
        frete: R.frete ? String(R.frete) : '',
        preco_av: R.preco_av ? String(R.preco_av) : '',
        ncm: R.ncm || '',
        cest: R.cest || '',
        cfop: R.cfop || EMPTY_PRODUTO_FORM.cfop,
        origem_mercadoria: R.origem_mercadoria ?? EMPTY_PRODUTO_FORM.origem_mercadoria,
        csosn: R.csosn || EMPTY_PRODUTO_FORM.csosn,
        unidade_comercial: R.unidade_comercial || EMPTY_PRODUTO_FORM.unidade_comercial,
        pis_cst: R.pis_cst || EMPTY_PRODUTO_FORM.pis_cst,
        cofins_cst: R.cofins_cst || EMPTY_PRODUTO_FORM.cofins_cst,
      });
    } else {
      m(null);
      s(EMPTY_PRODUTO_FORM);
      w([novaVariacao(tamanhoPadrao(d))]);
    }
    P(false);
    j(true);
  };
  const W = (R, ye) => {
    w((_e) =>
      _e.map((je, B) =>
        B === R
          ? {
              ...je,
              ...ye,
            }
          : je,
      ),
    );
  };
  const be = () => {
    w((R) => {
      const ye = R[R.length - 1];
      const _e = d.indexOf(ye.tamanho);
      const je = _e >= 0 && _e < d.length - 1 ? d[_e + 1] : ye.tamanho;
      return [
        ...R,
        {
          ...ye,
          tamanho: je,
          codigo_barras: '',
        },
      ];
    });
  };
  const ge = (R) => {
    w((ye) => (ye.length <= 1 ? ye : ye.filter((_e, je) => je !== R)));
  };
  const ke = (R) => {
    const ye = (Date.now() + Math.floor(Math.random() * 99999)).toString().slice(-10);
    W(R, {
      codigo_barras: `789${ye}`,
    });
  };
  const Te = async (R) => {
    q(R);
    const ye = await window.api.get(`/api/produtos/${R.id}/historico-precos`);
    E(ye);
  };
  const Z = async (R) => {
    R.preventDefault();
    const ye = getStoredUser();
    const _e = {
      nome: (a.nome || '').trim(),
      descricao: (a.descricao || '').trim(),
      preco_custo: Number(a.preco_custo),
      preco_venda: Number(a.preco_venda),
      codigo_barras: (a.codigo_barras || '').trim(),
      categoria_id: a.categoria_id || null,
      usuario_id: ye?.id,
      taxa_import_pct: a.taxa_import_pct === '' ? 0 : Number(a.taxa_import_pct),
      taxa_venda_pct: a.taxa_venda_pct === '' ? 0 : Number(a.taxa_venda_pct),
      frete: a.frete === '' ? 0 : Number(a.frete),
      preco_av: a.preco_av === '' ? 0 : Number(a.preco_av),
      ncm: a.ncm,
      cest: a.cest,
      cfop: a.cfop,
      origem_mercadoria: Number(a.origem_mercadoria),
      csosn: a.csosn,
      unidade_comercial: a.unidade_comercial,
      pis_cst: a.pis_cst,
      cofins_cst: a.cofins_cst,
    };
    if (!g) {
      _e.variacoes = v.map((je) => {
        const B = {
          tamanho: (je.tamanho || '').trim(),
          cor: (je.cor || '').trim(),
          codigo_barras: (je.codigo_barras || '').trim() || null,
        };
        if (je.quantidade !== '' && je.quantidade != null) {
          B.quantidade = Number(je.quantidade);
        }
        if (je.minimo !== '' && je.minimo != null) {
          B.minimo = Number(je.minimo);
        }
        return B;
      });
    }
    try {
      await withLoading('Salvando produto...', () =>
        g ? window.api.put(`/api/produtos/${g}`, _e) : window.api.post('/api/produtos', _e),
      );
      s(EMPTY_PRODUTO_FORM);
      w([novaVariacao(tamanhoPadrao(d))]);
      j(false);
      m(null);
      Se();
    } catch (je) {
      const B = getErrorMessage(je);
      showAlert(B, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const se = () => {
    const R = Date.now().toString().slice(-10);
    s({
      ...a,
      codigo_barras: `789${R}`,
    });
  };
  const Oe = async (R) => {
    askConfirm('Desativar este produto?', async () => {
      const ye = getStoredUser();
      await window.api.delete(`/api/produtos/${R}`, {
        usuario_id: ye?.id,
      });
      Se();
    });
  };
  const Ae = (R) => {
    let ye = R.codigo_barras;
    if (!ye) {
      ye = String(R.id).padStart(12, '0');
      window.api.put(`/api/produtos/${R.id}`, {
        ...R,
        codigo_barras: ye,
      });
    }
    z({
      ...R,
      codigo_barras: ye,
    });
  };
  const $e = l.filter((R) => {
    if ($ === 'sem') {
      if (R.categoria_id) return false;
    } else if ($ !== '' && Number(R.categoria_id) !== Number($)) return false;
    return k ? fuzzyMatch(R.nome, k) || (R.codigo_barras && R.codigo_barras.includes(k)) : true;
  });
  const qe = (R) => `R$ ${Number(R).toFixed(2)}`;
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
        {!i && (
          <button className="btn-primary" onClick={() => N()}>
            + Novo Produto
          </button>
        )}
      </div>
      {p && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(R) => R.stopPropagation()}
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
              {g ? 'Editar Produto' : 'Novo Produto'}
            </h3>
            <form onSubmit={Z}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Nome *</label>
                  <input
                    value={a.nome}
                    onChange={(R) =>
                      s({
                        ...a,
                        nome: R.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                {g && (
                  <div className="form-group">
                    <label>Código de Barras</label>
                    <div
                      style={{
                        display: 'flex',
                        gap: 8,
                      }}
                    >
                      <input
                        value={a.codigo_barras}
                        onChange={(R) =>
                          s({
                            ...a,
                            codigo_barras: R.target.value,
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
                        onClick={se}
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
                  value={a.descricao}
                  onChange={(R) =>
                    s({
                      ...a,
                      descricao: R.target.value,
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
                    value={a.preco_custo}
                    onChange={(R) =>
                      s({
                        ...a,
                        preco_custo: R.target.value,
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
                    value={a.taxa_import_pct}
                    onChange={(R) =>
                      s({
                        ...a,
                        taxa_import_pct: R.target.value,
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
                    value={a.frete}
                    onChange={(R) =>
                      s({
                        ...a,
                        frete: R.target.value,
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
                    value={a.preco_venda}
                    onChange={(R) =>
                      s({
                        ...a,
                        preco_venda: R.target.value,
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
                    value={a.preco_av}
                    onChange={(R) =>
                      s({
                        ...a,
                        preco_av: R.target.value,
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
                    value={a.taxa_venda_pct}
                    onChange={(R) =>
                      s({
                        ...a,
                        taxa_venda_pct: R.target.value,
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
                      value={calcPrecoSugerido(a) > 0 ? `R$ ${calcPrecoSugerido(a).toFixed(2)}` : '—'}
                      readOnly
                      style={{
                        flex: 1,
                        background: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                      }}
                      title="(custo + taxa import + frete) com 50% de margem sobre a venda"
                    />
                    {calcPrecoSugerido(a) > 0 && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() =>
                          s({
                            ...a,
                            preco_venda: calcPrecoSugerido(a).toFixed(2),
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
                    value={a.categoria_id}
                    onChange={(R) =>
                      s({
                        ...a,
                        categoria_id: R.target.value,
                      })
                    }
                  >
                    <option value="">Sem categoria</option>
                    {h.map((R) => (
                      <option key={R.id} value={R.id}>
                        {R.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {!g && (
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
                        {v.map((R, ye) => (
                          <tr key={ye}>
                            <td>
                              <select
                                value={R.tamanho}
                                onChange={(_e) =>
                                  W(ye, {
                                    tamanho: _e.target.value,
                                  })
                                }
                              >
                                <option value="">—</option>
                                {d.map((_e) => (
                                  <option key={_e} value={_e}>
                                    {_e}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <input
                                value={R.cor}
                                onChange={(_e) =>
                                  W(ye, {
                                    cor: _e.target.value,
                                  })
                                }
                                placeholder="Opcional"
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                value={R.quantidade}
                                onChange={(_e) =>
                                  W(ye, {
                                    quantidade: _e.target.value,
                                  })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="number"
                                min="0"
                                value={R.minimo}
                                onChange={(_e) =>
                                  W(ye, {
                                    minimo: _e.target.value,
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
                                  value={R.codigo_barras}
                                  onChange={(_e) =>
                                    W(ye, {
                                      codigo_barras: _e.target.value,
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
                                  onClick={() => ke(ye)}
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
                                disabled={v.length <= 1}
                                onClick={() => ge(ye)}
                                style={{
                                  padding: '4px 10px',
                                  fontSize: 12,
                                  opacity: v.length <= 1 ? 0.4 : 1,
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
                    onClick={be}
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
                  onClick={() => P((R) => !R)}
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
                  {_ ? '▾' : '▸'} Dados Fiscais (NFC-e)
                </button>
                {_ && (
                  <div
                    style={{
                      marginTop: 12,
                    }}
                  >
                    <div className="form-row">
                      <div className="form-group">
                        <label>NCM (8 dígitos)</label>
                        <input
                          value={a.ncm}
                          onChange={(R) =>
                            s({
                              ...a,
                              ncm: R.target.value.replace(/\D/g, '').slice(0, 8),
                            })
                          }
                          placeholder="Ex: 61091000"
                          maxLength={8}
                        />
                      </div>
                      <div className="form-group">
                        <label>CEST (7 dígitos)</label>
                        <input
                          value={a.cest}
                          onChange={(R) =>
                            s({
                              ...a,
                              cest: R.target.value.replace(/\D/g, '').slice(0, 7),
                            })
                          }
                          placeholder="Opcional"
                          maxLength={7}
                        />
                      </div>
                      <div className="form-group">
                        <label>CFOP</label>
                        <input
                          value={a.cfop}
                          onChange={(R) =>
                            s({
                              ...a,
                              cfop: R.target.value.replace(/\D/g, '').slice(0, 4),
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
                          value={a.origem_mercadoria}
                          onChange={(R) =>
                            s({
                              ...a,
                              origem_mercadoria: Number(R.target.value),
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
                          value={a.csosn}
                          onChange={(R) =>
                            s({
                              ...a,
                              csosn: R.target.value,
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
                          value={a.unidade_comercial}
                          onChange={(R) =>
                            s({
                              ...a,
                              unidade_comercial: R.target.value.toUpperCase().slice(0, 6),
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
                          value={a.pis_cst}
                          onChange={(R) =>
                            s({
                              ...a,
                              pis_cst: R.target.value.replace(/\D/g, '').slice(0, 2),
                            })
                          }
                          maxLength={2}
                        />
                      </div>
                      <div className="form-group">
                        <label>COFINS CST</label>
                        <input
                          value={a.cofins_cst}
                          onChange={(R) =>
                            s({
                              ...a,
                              cofins_cst: R.target.value.replace(/\D/g, '').slice(0, 2),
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
                    {!a.ncm && (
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
                    j(false);
                    m(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {g ? 'Atualizar Produto' : 'Salvar Produto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {modalEl}
      {I && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(R) => R.stopPropagation()}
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
            <form onSubmit={de}>
              <input
                ref={K}
                value={te}
                onChange={(R) => {
                  oe(R.target.value);
                  fe('');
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
              {X && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                >
                  {X}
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
                    G(false);
                    oe('');
                    fe('');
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
      {J && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(R) => R.stopPropagation()}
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
              <svg ref={ie} />
            </div>
            <p
              style={{
                marginTop: 12,
                fontSize: 13,
                color: 'var(--text-secondary)',
              }}
            >
              Produto: {J.nome} | Código: {J.codigo_barras}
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
                onClick={() => z(null)}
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
            value={k}
            onChange={(R) => A(R.target.value)}
            style={{
              fontSize: 16,
              padding: 12,
              flex: '1 1 240px',
              minWidth: 0,
              boxSizing: 'border-box',
            }}
          />
          <select
            value={$}
            onChange={(R) => ee(R.target.value)}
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
            {h.map((R) => (
              <option key={R.id} value={R.id}>
                {R.nome}
              </option>
            ))}
          </select>
          <button
            onClick={() => G(true)}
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
          {!i && (
            <>
              <button
                className="btn-secondary"
                onClick={() => {
                  const R = (Fe) => {
                    const Ze = String(Fe ?? '');
                    return /[",\n\r]/.test(Ze) ? `"${Ze.replace(/"/g, '""')}"` : Ze;
                  };
                  const ye = (Fe) => (Number(Fe.preco_av) > 0 ? qe(Fe.preco_av) : '-');
                  let _e = `Nome,Categoria,Custo,Cartão,AV,Código
`;
                  $e.forEach((Fe) => {
                    _e +=
                      [
                        Fe.nome,
                        Fe.categoria_nome || '-',
                        qe(Fe.preco_custo),
                        qe(Fe.preco_venda),
                        ye(Fe),
                        Fe.codigo_barras || '-',
                      ]
                        .map(R)
                        .join(',') +
                      `
`;
                  });
                  const je = new Blob([_e], {
                    type: 'text/csv',
                  });
                  const B = URL.createObjectURL(je);
                  const we = document.createElement('a');
                  we.href = B;
                  we.download = `produtos-${new Date().toISOString().split('T')[0]}.csv`;
                  we.click();
                  URL.revokeObjectURL(B);
                }}
              >
                Exportar CSV
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  const R = ['Nome', 'Categoria', 'Custo', 'Cartão', 'AV', 'Código'];
                  const ye = $e.map((B) => [
                    B.nome,
                    B.categoria_nome || '-',
                    qe(B.preco_custo),
                    qe(B.preco_venda),
                    Number(B.preco_av) > 0 ? qe(B.preco_av) : '-',
                    B.codigo_barras || '-',
                  ]);
                  const je = `Filtro: ${$ === '' ? 'Todas as categorias' : $ === 'sem' ? 'Sem categoria' : (h.find((B) => String(B.id) === String($)) || {}).nome || '—'}${k ? ` | Busca: "${k}"` : ''}`;
                  exportPDF({
                    title: 'Relatório de Produtos',
                    headers: R,
                    data: ye,
                    footer: `${je} • ${$e.length} produtos`,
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
                {!i && <th>Custo</th>}
                <th title="Preço usado em vendas, faturamento e CPV">Cartão</th>
                <th title="Preço à vista — exibido só na etiqueta">AV</th>
                <th>Código</th>
                {!i && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {$e.map((R) => (
                <tr key={R.id}>
                  <td>{R.nome}</td>
                  <td>{R.categoria_nome || '-'}</td>
                  {!i && <td>{qe(R.preco_custo)}</td>}
                  <td
                    style={{
                      fontWeight: 600,
                      color: 'var(--accent)',
                    }}
                  >
                    {qe(R.preco_venda)}
                  </td>
                  <td
                    style={{
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {Number(R.preco_av) > 0 ? qe(R.preco_av) : '-'}
                  </td>
                  <td>{R.codigo_barras || '-'}</td>
                  {!i && (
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
                        onClick={() => Ae(R)}
                      >
                        Código
                      </button>
                      <button
                        className="btn-warning"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => N(R)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => Te(R)}
                      >
                        Preços
                      </button>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => Oe(R.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {$e.length === 0 && (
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
      {T && (
        <div className="modal-overlay">
          <div
            className="modal"
            style={{
              maxWidth: 640,
            }}
            onClick={(R) => R.stopPropagation()}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              Histórico de Preços — {T.nome}
            </h3>
            {S.length === 0 ? (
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
                  {S.map((R) => (
                    <tr key={R.id}>
                      <td
                        style={{
                          fontSize: 12,
                        }}
                      >
                        {new Date(R.criado_em).toLocaleString('pt-BR')}
                      </td>
                      <td>{qe(R.preco_custo_anterior)}</td>
                      <td
                        style={{
                          color: 'var(--accent)',
                          fontWeight: 600,
                        }}
                      >
                        {qe(R.preco_custo_novo)}
                      </td>
                      <td>{qe(R.preco_venda_anterior)}</td>
                      <td
                        style={{
                          color: 'var(--accent)',
                          fontWeight: 600,
                        }}
                      >
                        {qe(R.preco_venda_novo)}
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
                q(null);
                E([]);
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
