import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import Auditoria from './Auditoria';
import Backup from './Backup';
const ETIQUETA_DEFAULTS = {
  largura: 50,
  altura: 30,
  margem: 1.2,
  barcodeAltura: 10,
  modelo: 'completo',
  colunas: 1,
  gapColuna: 0,
};
const TEMAS = [
  {
    id: 'dark',
    nome: 'Escuro (Padrão)',
    cores: {
      cor_accent: '#E94560',
      cor_accent_hover: '#FF6B81',
      cor_bg: '#1A1A2E',
      cor_bg_secondary: '#16213E',
      cor_card: '#0F3460',
      cor_text: '#EAEAEA',
      cor_border: '#2A3F66',
      cor_btn: '#E94560',
      cor_btn_border: 'transparent',
      cor_btn_text: '#FFFFFF',
      cor_hover: 'rgba(255,255,255,0.06)',
    },
  },
  {
    id: 'claro',
    nome: 'Claro',
    cores: {
      cor_accent: '#2563EB',
      cor_accent_hover: '#3B82F6',
      cor_bg: '#F3F4F6',
      cor_bg_secondary: '#FFFFFF',
      cor_card: '#FFFFFF',
      cor_text: '#111827',
      cor_border: '#E5E7EB',
      cor_btn: '#2563EB',
      cor_btn_border: 'transparent',
      cor_btn_text: '#FFFFFF',
      cor_hover: 'rgba(0,0,0,0.05)',
    },
  },
  {
    id: 'dracula',
    nome: 'Dracula',
    cores: {
      cor_accent: '#BD93F9',
      cor_accent_hover: '#FF79C6',
      cor_bg: '#282A36',
      cor_bg_secondary: '#21222C',
      cor_card: '#343746',
      cor_text: '#F8F8F2',
      cor_border: '#44475A',
      cor_btn: '#BD93F9',
      cor_btn_border: 'transparent',
      cor_btn_text: '#282A36',
      cor_hover: 'rgba(255,255,255,0.07)',
    },
  },
  {
    id: 'nord',
    nome: 'Nord',
    cores: {
      cor_accent: '#88C0D0',
      cor_accent_hover: '#8FBCBB',
      cor_bg: '#2E3440',
      cor_bg_secondary: '#2B303B',
      cor_card: '#3B4252',
      cor_text: '#ECEFF4',
      cor_border: '#434C5E',
      cor_btn: '#5E81AC',
      cor_btn_border: 'transparent',
      cor_btn_text: '#ECEFF4',
      cor_hover: 'rgba(255,255,255,0.06)',
    },
  },
  {
    id: 'onedark',
    nome: 'One Dark',
    cores: {
      cor_accent: '#61AFEF',
      cor_accent_hover: '#56B6C2',
      cor_bg: '#282C34',
      cor_bg_secondary: '#21252B',
      cor_card: '#2C313A',
      cor_text: '#ABB2BF',
      cor_border: '#3E4451',
      cor_btn: '#61AFEF',
      cor_btn_border: 'transparent',
      cor_btn_text: '#282C34',
      cor_hover: 'rgba(255,255,255,0.06)',
    },
  },
  {
    id: 'oceanic',
    nome: 'Oceanic',
    cores: {
      cor_accent: '#26A69A',
      cor_accent_hover: '#4DB6AC',
      cor_bg: '#263238',
      cor_bg_secondary: '#1E272C',
      cor_card: '#2E3C43',
      cor_text: '#ECEFF1',
      cor_border: '#37474F',
      cor_btn: '#26A69A',
      cor_btn_border: 'transparent',
      cor_btn_text: '#FFFFFF',
      cor_hover: 'rgba(255,255,255,0.06)',
    },
  },
  {
    id: 'github',
    nome: 'GitHub Dark',
    cores: {
      cor_accent: '#58A6FF',
      cor_accent_hover: '#79C0FF',
      cor_bg: '#0D1117',
      cor_bg_secondary: '#161B22',
      cor_card: '#161B22',
      cor_text: '#C9D1D9',
      cor_border: '#30363D',
      cor_btn: '#238636',
      cor_btn_border: 'transparent',
      cor_btn_text: '#FFFFFF',
      cor_hover: 'rgba(255,255,255,0.05)',
    },
  },
  {
    id: 'solarized',
    nome: 'Solarized Light',
    cores: {
      cor_accent: '#268BD2',
      cor_accent_hover: '#2AA198',
      cor_bg: '#EEE8D5',
      cor_bg_secondary: '#FDF6E3',
      cor_card: '#FDF6E3',
      cor_text: '#073642',
      cor_border: '#DDD6C1',
      cor_btn: '#268BD2',
      cor_btn_border: 'transparent',
      cor_btn_text: '#FDF6E3',
      cor_hover: 'rgba(0,0,0,0.04)',
    },
  },
];
const toNumberOr = (valor, padrao) => {
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : padrao;
};
export default function Configuracoes({ user }) {
  const [tab, setTab] = useState('empresa');
  const [abaTaxas, setAbaTaxas] = useState('cartao');
  const [configs, setConfigs] = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [pagamentos, setPagamentos] = useState([]);
  const [showNewPag, setShowNewPag] = useState(false);
  const [newPag, setNewPag] = useState({
    nome: '',
    ativa: 1,
  });
  const [editingPag, setEditingPag] = useState(null);
  const [impressoras, setImpressoras] = useState([]);
  const [loadingImpressoras, setLoadingImpressoras] = useState(false);
  const [produtosSemNcm, setProdutosSemNcm] = useState(null);
  const [temaSelecionado, setTemaSelecionado] = useState('dark');
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  useEffect(() => {
    loadData();
  }, []);
  useEffect(() => {
    const temaConfig = configs && configs.tema;
    setTemaSelecionado(TEMAS.some((tema) => tema.id === temaConfig) ? temaConfig : 'dark');
  }, [configs && configs.tema]);
  useEffect(() => {
    if (!(tab !== 'fiscal' || produtosSemNcm !== null)) {
      window.api.get('/api/produtos').then((produtos) => {
        setProdutosSemNcm(produtos.filter((produto) => !produto.ncm));
      });
    }
  }, [tab, produtosSemNcm]);
  const loadData = () => {
    window.api.get('/api/configuracoes').then((dados) => {
      setConfigs(dados);
      if (dados.empresa_logo) {
        setLogoPreview(dados.empresa_logo);
      }
    });
    window.api.get('/api/formas-pagamento').then(setPagamentos);
  };
  const formatCNPJ = (valorCnpj) => {
    let cnpjFormatado = valorCnpj.replace(/\D/g, '').slice(0, 14);
    if (cnpjFormatado.length > 12) {
      cnpjFormatado = cnpjFormatado.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{1,2})/, '$1.$2.$3/$4-$5');
    } else {
      if (cnpjFormatado.length > 8) {
        cnpjFormatado = cnpjFormatado.replace(/(\d{2})(\d{3})(\d{3})(\d{1,4})/, '$1.$2.$3/$4');
      } else {
        if (cnpjFormatado.length > 5) {
          cnpjFormatado = cnpjFormatado.replace(/(\d{2})(\d{3})(\d{1,3})/, '$1.$2.$3');
        } else {
          if (cnpjFormatado.length > 2) {
            cnpjFormatado = cnpjFormatado.replace(/(\d{2})(\d{1,3})/, '$1.$2');
          }
        }
      }
    }
    return cnpjFormatado;
  };
  const validateCNPJ = (cnpj) => {
    if (((cnpj = cnpj.replace(/\D/g, '')), cnpj.length !== 14 || /^(\d)\1+$/.test(cnpj))) return false;
    let tamanho = cnpj.length - 2;
    let baseCnpj = cnpj.substring(0, tamanho);
    let digitosVerificadores = cnpj.substring(tamanho);
    let soma = 0;
    let peso = tamanho - 7;
    for (let posicao = tamanho; posicao >= 1; posicao--) {
      soma += baseCnpj.charAt(tamanho - posicao) * peso--;
      if (peso < 2) {
        peso = 9;
      }
    }
    let digitoCalculado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
    if (digitoCalculado != digitosVerificadores.charAt(0)) return false;
    tamanho = tamanho + 1;
    baseCnpj = cnpj.substring(0, tamanho);
    soma = 0;
    peso = tamanho - 7;
    for (let posicao = tamanho; posicao >= 1; posicao--) {
      soma += baseCnpj.charAt(tamanho - posicao) * peso--;
      if (peso < 2) {
        peso = 9;
      }
    }
    digitoCalculado = soma % 11 < 2 ? 0 : 11 - (soma % 11);
    return digitoCalculado == digitosVerificadores.charAt(1);
  };
  const handleSaveEmpresa = async () => {
    if (configs.empresa_cnpj && !validateCNPJ(configs.empresa_cnpj)) {
      showAlert('CNPJ inválido! Verifique os dígitos.');
      return;
    }
    askConfirm(
      'Salvar dados da empresa?',
      async () => {
        try {
          await withLoading('Salvando...', () =>
            window.api.put('/api/configuracoes', {
              empresa_nome: configs.empresa_nome,
              empresa_cnpj: configs.empresa_cnpj,
              empresa_contato: configs.empresa_contato,
              empresa_email: configs.empresa_email,
              empresa_endereco: configs.empresa_endereco,
              empresa_logo: configs.empresa_logo || '',
            }),
          );
          showAlert('Dados da empresa salvos!');
        } catch (err) {
          const mensagem = getErrorMessage(err);
          showAlert(mensagem, {
            title: 'Erro ao salvar',
            danger: true,
          });
        }
      },
      {
        confirmLabel: 'Salvar',
        danger: false,
      },
    );
  };
  const handleLogoUpload = (evt) => {
    const arquivo = evt.target.files[0];
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = (evtLeitura) => {
      const dataUrl = evtLeitura.target.result;
      setConfigs({
        ...configs,
        empresa_logo: dataUrl,
      });
      setLogoPreview(dataUrl);
    };
    leitor.readAsDataURL(arquivo);
  };
  const aplicarTema = (temaEscolhido) => {
    setConfigs({
      ...configs,
      ...temaEscolhido.cores,
      tema: temaEscolhido.id,
    });
    applyTheme(temaEscolhido.cores);
    setTemaSelecionado(temaEscolhido.id);
  };
  const handleSaveTema = async () => {
    const temaAtual = TEMAS.find((temaItem) => temaItem.id === temaSelecionado) || TEMAS[0];
    const payloadTema = {
      ...temaAtual.cores,
      tema: temaAtual.id,
    };
    askConfirm(
      `Salvar tema "${temaAtual.nome}"?`,
      async () => {
        try {
          await withLoading('Salvando tema...', () => window.api.put('/api/configuracoes', payloadTema));
          applyTheme(temaAtual.cores);
          window.dispatchEvent(
            new CustomEvent('pdv:theme-updated', {
              detail: payloadTema,
            }),
          );
          showAlert('Tema salvo!');
        } catch (err) {
          const mensagem = getErrorMessage(err);
          showAlert(mensagem, {
            title: 'Erro ao salvar',
            danger: true,
          });
        }
      },
      {
        confirmLabel: 'Salvar',
        danger: false,
      },
    );
  };
  const applyTheme = (cores) => {
    const root = document.documentElement.style;
    if (cores.cor_accent) {
      root.setProperty('--accent', cores.cor_accent);
    }
    if (cores.cor_accent_hover) {
      root.setProperty('--accent-hover', cores.cor_accent_hover);
    }
    if (cores.cor_bg) {
      root.setProperty('--bg-primary', cores.cor_bg);
    }
    if (cores.cor_bg_secondary) {
      root.setProperty('--bg-secondary', cores.cor_bg_secondary);
    }
    if (cores.cor_card) {
      root.setProperty('--bg-card', cores.cor_card);
    }
    if (cores.cor_text) {
      root.setProperty('--text-primary', cores.cor_text);
      root.setProperty('--text-secondary', cores.cor_text + 'aa');
    }
    if (cores.cor_border) {
      root.setProperty('--border', cores.cor_border);
    }
    if (cores.cor_btn) {
      root.setProperty('--btn-bg', cores.cor_btn);
    }
    if (cores.cor_btn_border) {
      root.setProperty('--btn-border', cores.cor_btn_border);
    }
    if (cores.cor_btn_text) {
      root.setProperty('--btn-text', cores.cor_btn_text);
    }
    if (cores.cor_hover) {
      root.setProperty('--hover-bg', cores.cor_hover);
    }
  };
  const handleSavePagamento = async (forma) => {
    try {
      if (forma.id) {
        await window.api.put(`/api/formas-pagamento/${forma.id}`, forma);
        setEditingPag(null);
      } else {
        await window.api.post('/api/formas-pagamento', forma);
        setNewPag({
          nome: '',
          ativa: 1,
        });
        setShowNewPag(false);
      }
      loadData();
    } catch (err) {
      const mensagem = getErrorMessage(err);
      showAlert(mensagem, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const handleDeletePag = async (formaId) => {
    askConfirm('Excluir esta forma de pagamento?', async () => {
      try {
        await window.api.delete(`/api/formas-pagamento/${formaId}`);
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
  const getEtiquetaConfig = () => {
    try {
      const etiquetaSalva = JSON.parse(configs.etiqueta_config || '{}') || {};
      return {
        largura: toNumberOr(etiquetaSalva.largura, ETIQUETA_DEFAULTS.largura),
        altura: toNumberOr(etiquetaSalva.altura, ETIQUETA_DEFAULTS.altura),
        margem: toNumberOr(etiquetaSalva.margem, ETIQUETA_DEFAULTS.margem),
        barcodeAltura: toNumberOr(etiquetaSalva.barcodeAltura, ETIQUETA_DEFAULTS.barcodeAltura),
        modelo: etiquetaSalva.modelo || ETIQUETA_DEFAULTS.modelo,
        colunas: Math.max(
          1,
          Math.min(6, Math.round(toNumberOr(etiquetaSalva.colunas, ETIQUETA_DEFAULTS.colunas))),
        ),
        gapColuna: Math.max(0, toNumberOr(etiquetaSalva.gapColuna, ETIQUETA_DEFAULTS.gapColuna)),
      };
    } catch {
      return ETIQUETA_DEFAULTS;
    }
  };
  const setEtiquetaConfig = (alteracoes) => {
    const novaEtiquetaConfig = {
      ...getEtiquetaConfig(),
      ...alteracoes,
    };
    setConfigs({
      ...configs,
      etiqueta_config: JSON.stringify(novaEtiquetaConfig),
    });
  };
  return configs ? (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Configurações
      </h1>
      <div
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 24,
          borderBottom: '1px solid var(--border)',
          paddingBottom: 0,
        }}
      >
        {[
          {
            id: 'empresa',
            label: 'Dados da Empresa',
          },
          {
            id: 'tema',
            label: 'Tema e Cores',
          },
          {
            id: 'pagamentos',
            label: 'Formas de Pagamento',
          },
          {
            id: 'taxas_cartao',
            label: 'Taxas Cartão',
          },
          {
            id: 'fiscal',
            label: 'Fiscal',
          },
          {
            id: 'operacional',
            label: 'Operacional',
          },
          {
            id: 'impressora',
            label: 'Impressora',
          },
          {
            id: 'auditoria',
            label: 'Auditoria',
          },
          {
            id: 'backup',
            label: 'Backup',
          },
        ].map((aba) => (
          <button
            key={aba.id}
            onClick={() => setTab(aba.id)}
            style={{
              padding: '10px 20px',
              background: tab === aba.id ? 'var(--accent)' : 'transparent',
              color: tab === aba.id ? 'white' : 'var(--text-secondary)',
              border: '1px solid var(--border)',
              borderBottom: tab === aba.id ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: tab === aba.id ? '8px 8px 0 0' : 0,
              cursor: 'pointer',
              fontSize: 14,
              marginBottom: -1,
              position: 'relative',
            }}
          >
            {aba.label}
          </button>
        ))}
      </div>
      {tab === 'empresa' && (
        <div className="card">
          <h3
            style={{
              marginBottom: 16,
            }}
          >
            Dados da Empresa
          </h3>
          <div
            style={{
              display: 'flex',
              gap: 24,
              alignItems: 'flex-start',
              marginBottom: 24,
            }}
          >
            <div>
              <label
                style={{
                  display: 'block',
                  marginBottom: 8,
                }}
              >
                Logo da Empresa
              </label>
              <div
                style={{
                  width: 120,
                  height: 120,
                  border: '2px dashed var(--border)',
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  cursor: 'pointer',
                  background: 'var(--bg-main)',
                }}
                onClick={() => document.getElementById('logo-input').click()}
              >
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="Logo"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '100%',
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontSize: 32,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    +
                  </span>
                )}
              </div>
              <input
                id="logo-input"
                type="file"
                accept="image/*"
                style={{
                  display: 'none',
                }}
                onChange={handleLogoUpload}
              />
              {logoPreview && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setConfigs({
                      ...configs,
                      empresa_logo: '',
                    });
                    setLogoPreview('');
                  }}
                  style={{
                    marginTop: 8,
                    fontSize: 11,
                    padding: '2px 6px',
                  }}
                >
                  Remover logo
                </button>
              )}
            </div>
          </div>
          <div className="form-row">
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Nome da Empresa</label>
              <input
                value={configs.empresa_nome || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_nome: evt.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>CNPJ</label>
              <input
                value={configs.empresa_cnpj || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_cnpj: formatCNPJ(evt.target.value),
                  })
                }
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Contato</label>
              <input
                value={configs.empresa_contato || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_contato: evt.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={configs.empresa_email || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_email: evt.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="form-group">
            <label>Endereço</label>
            <input
              value={configs.empresa_endereco || ''}
              onChange={(evt) =>
                setConfigs({
                  ...configs,
                  empresa_endereco: evt.target.value,
                })
              }
            />
          </div>
          <button className="btn-success" onClick={handleSaveEmpresa}>
            Salvar Dados da Empresa
          </button>
        </div>
      )}
      {tab === 'tema' && (
        <div className="card">
          <h3
            style={{
              marginBottom: 8,
            }}
          >
            Tema
          </h3>
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              marginBottom: 16,
            }}
          >
            Escolha um tema pronto. As cores são aplicadas em todo o sistema. Clique para pré-visualizar e use
            "Salvar Tema" para confirmar.
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))',
              gap: 12,
            }}
          >
            {TEMAS.map((temaCard) => {
              const ativo = temaSelecionado === temaCard.id;
              const coresPreview = [
                temaCard.cores.cor_bg,
                temaCard.cores.cor_bg_secondary,
                temaCard.cores.cor_accent,
                temaCard.cores.cor_btn,
                temaCard.cores.cor_text,
              ];
              return (
                <div
                  key={temaCard.id}
                  onClick={() => aplicarTema(temaCard)}
                  style={{
                    cursor: 'pointer',
                    borderRadius: 10,
                    padding: 14,
                    background: temaCard.cores.cor_card,
                    border: ativo
                      ? `2px solid ${temaCard.cores.cor_accent}`
                      : `1px solid ${temaCard.cores.cor_border}`,
                    boxShadow: ativo ? '0 2px 10px rgba(0,0,0,0.25)' : 'none',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 10,
                    }}
                  >
                    <strong
                      style={{
                        color: temaCard.cores.cor_text,
                        fontSize: 14,
                      }}
                    >
                      {temaCard.nome}
                    </strong>
                    {ativo && (
                      <span
                        style={{
                          fontSize: 10,
                          color: temaCard.cores.cor_btn_text,
                          background: temaCard.cores.cor_accent,
                          padding: '2px 8px',
                          borderRadius: 10,
                        }}
                      >
                        Ativo
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      gap: 6,
                      marginBottom: 10,
                    }}
                  >
                    {coresPreview.map((cor, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: cor,
                          border: '1px solid rgba(128,128,128,0.35)',
                        }}
                      />
                    ))}
                  </div>
                  <span
                    style={{
                      display: 'inline-block',
                      fontSize: 12,
                      padding: '4px 12px',
                      borderRadius: 6,
                      background: temaCard.cores.cor_btn,
                      color: temaCard.cores.cor_btn_text,
                      border:
                        temaCard.cores.cor_btn_border === 'transparent'
                          ? '1px solid transparent'
                          : `1px solid ${temaCard.cores.cor_btn_border}`,
                    }}
                  >
                    Botão
                  </span>
                </div>
              );
            })}
          </div>
          <div
            style={{
              marginTop: 20,
            }}
          >
            <button className="btn-success" onClick={handleSaveTema}>
              Salvar Tema
            </button>
          </div>
        </div>
      )}
      {tab === 'impressora' && (
        <div className="card">
          <h3
            style={{
              marginBottom: 8,
            }}
          >
            Configuração de Impressora
          </h3>
          <p
            style={{
              fontSize: 13,
              color: 'var(--text-secondary)',
              marginBottom: 16,
            }}
          >
            Selecione a impressora para impressão automática dos recibos. Quando configurada, os recibos serão
            enviados diretamente sem abrir a caixa de diálogo do sistema.
          </p>
          <div
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              marginBottom: 20,
            }}
          >
            <button
              className="btn-secondary"
              disabled={loadingImpressoras}
              onClick={async () => {
                setLoadingImpressoras(true);
                try {
                  const listaImpressoras = await window.electron.getPrinters();
                  setImpressoras(listaImpressoras || []);
                } catch {
                  setImpressoras([]);
                }
                setLoadingImpressoras(false);
              }}
            >
              {loadingImpressoras ? 'Buscando...' : 'Buscar Impressoras'}
            </button>
            {impressoras.length > 0 && (
              <span
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                }}
              >
                {impressoras.length} impressora(s) encontrada(s)
              </span>
            )}
          </div>
          {impressoras.length > 0 && (
            <div
              style={{
                marginBottom: 20,
              }}
            >
              <label
                style={{
                  display: 'block',
                  marginBottom: 8,
                  fontWeight: 600,
                }}
              >
                Impressora para Recibos
              </label>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxHeight: 280,
                  overflow: 'auto',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    background: configs.impressora_padrao ? 'var(--bg-primary)' : 'var(--accent)22',
                    borderRadius: 6,
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                  }}
                >
                  <input
                    type="radio"
                    name="impressora"
                    value=""
                    checked={!configs.impressora_padrao}
                    onChange={() =>
                      setConfigs({
                        ...configs,
                        impressora_padrao: '',
                      })
                    }
                  />
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 13,
                      }}
                    >
                      Padrão do sistema
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Abre a caixa de diálogo de impressão
                    </div>
                  </div>
                </label>
                {impressoras.map((impressora) => (
                  <label
                    key={impressora.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      background:
                        configs.impressora_padrao === impressora.name
                          ? 'var(--accent)22'
                          : 'var(--bg-primary)',
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: `1px solid ${configs.impressora_padrao === impressora.name ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <input
                      type="radio"
                      name="impressora"
                      value={impressora.name}
                      checked={configs.impressora_padrao === impressora.name}
                      onChange={() =>
                        setConfigs({
                          ...configs,
                          impressora_padrao: impressora.name,
                        })
                      }
                    />
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13,
                        }}
                      >
                        {impressora.displayName || impressora.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {impressora.isDefault ? 'Padrão do Windows · ' : ''}
                        {impressora.status === 0 ? 'Pronta' : 'Status desconhecido'}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
          {configs.impressora_padrao && (
            <div
              style={{
                padding: '10px 14px',
                background: 'var(--success)22',
                border: '1px solid var(--success)',
                borderRadius: 6,
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              Impressora de recibos: <strong>{configs.impressora_padrao}</strong>
            </div>
          )}
          {impressoras.length > 0 && (
            <div
              style={{
                marginTop: 24,
                marginBottom: 20,
              }}
            >
              <label
                style={{
                  display: 'block',
                  marginBottom: 8,
                  fontWeight: 600,
                }}
              >
                Impressora para Etiquetas
              </label>
              <p
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                Use uma impressora térmica de etiqueta separada. A medida da etiqueta vem da aba Etiqueta
                (logo abaixo) e é enviada em microns para a impressora — bypassa o paper size do driver
                Windows.
              </p>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxHeight: 280,
                  overflow: 'auto',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 12px',
                    background: configs.impressora_etiquetas ? 'var(--bg-primary)' : 'var(--accent)22',
                    borderRadius: 6,
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                  }}
                >
                  <input
                    type="radio"
                    name="impressora_etiquetas"
                    value=""
                    checked={!configs.impressora_etiquetas}
                    onChange={() =>
                      setConfigs({
                        ...configs,
                        impressora_etiquetas: '',
                      })
                    }
                  />
                  <div>
                    <div
                      style={{
                        fontWeight: 600,
                        fontSize: 13,
                      }}
                    >
                      Padrão do sistema
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                      }}
                    >
                      Abre a caixa de diálogo de impressão
                    </div>
                  </div>
                </label>
                {impressoras.map((impressoraEtiqueta) => (
                  <label
                    key={`et-${impressoraEtiqueta.name}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      background:
                        configs.impressora_etiquetas === impressoraEtiqueta.name
                          ? 'var(--accent)22'
                          : 'var(--bg-primary)',
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: `1px solid ${configs.impressora_etiquetas === impressoraEtiqueta.name ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <input
                      type="radio"
                      name="impressora_etiquetas"
                      value={impressoraEtiqueta.name}
                      checked={configs.impressora_etiquetas === impressoraEtiqueta.name}
                      onChange={() =>
                        setConfigs({
                          ...configs,
                          impressora_etiquetas: impressoraEtiqueta.name,
                        })
                      }
                    />
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: 13,
                        }}
                      >
                        {impressoraEtiqueta.displayName || impressoraEtiqueta.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {impressoraEtiqueta.isDefault ? 'Padrão do Windows · ' : ''}
                        {impressoraEtiqueta.status === 0 ? 'Pronta' : 'Status desconhecido'}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
          {configs.impressora_etiquetas && (
            <div
              style={{
                padding: '10px 14px',
                background: 'var(--success)22',
                border: '1px solid var(--success)',
                borderRadius: 6,
                marginBottom: 16,
                fontSize: 13,
              }}
            >
              Impressora de etiquetas: <strong>{configs.impressora_etiquetas}</strong>
            </div>
          )}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            <button
              className="btn-success"
              onClick={async () => {
                try {
                  await window.api.put('/api/configuracoes', {
                    impressora_padrao: configs.impressora_padrao || '',
                    impressora_etiquetas: configs.impressora_etiquetas || '',
                  });
                  showAlert('Impressoras salvas!');
                } catch (err) {
                  const mensagem = getErrorMessage(err);
                  showAlert(mensagem, {
                    title: 'Erro ao salvar',
                    danger: true,
                  });
                }
              }}
            >
              Salvar
            </button>
            {configs.impressora_padrao && (
              <button
                className="btn-secondary"
                onClick={async () => {
                  const htmlTeste = `<html><body style="font-family:monospace;text-align:center;padding:20px"><h2>Teste de Impressão</h2><p>PDV Loja de Roupas</p><p>${new Date().toLocaleString('pt-BR')}</p></body></html>`;
                  const resultado = await window.electron.printReceipt(htmlTeste, configs.impressora_padrao);
                  if (resultado.success) {
                    showAlert('Página de teste enviada para a impressora!');
                  } else {
                    showAlert('Falha ao imprimir: ' + (resultado.reason || 'erro desconhecido'));
                  }
                }}
              >
                Testar Recibo
              </button>
            )}
            {configs.impressora_etiquetas && (
              <button
                className="btn-secondary"
                onClick={async () => {
                  const etiquetaConfig = getEtiquetaConfig();
                  const largura = toNumberOr(etiquetaConfig.largura, ETIQUETA_DEFAULTS.largura);
                  const altura = toNumberOr(etiquetaConfig.altura, ETIQUETA_DEFAULTS.altura);
                  const htmlEtiqueta = `<!DOCTYPE html><html><head><style>
                  @page { size: ${largura}mm ${altura}mm; margin: 0; }
                  * { box-sizing: border-box; }
                  body { margin: 0; font-family: Arial, sans-serif; color: #000; }
                  .etiq { width: ${largura}mm; height: ${altura}mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 1mm; }
                  .titulo { font-size: 9pt; font-weight: bold; }
                  .data { font-size: 7pt; }
                </style></head><body>
                  <div class="etiq">
                    <div class="titulo">TESTE</div>
                    <div class="data">${largura}×${altura}mm</div>
                    <div class="data">${new Date().toLocaleString('pt-BR')}</div>
                  </div>
                </body></html>`;
                  const tamanhoPapel = {
                    width: Math.round(largura * 1e3),
                    height: Math.round(altura * 1e3),
                  };
                  const resultadoEtiqueta = await window.electron.printEtiquetas(
                    htmlEtiqueta,
                    configs.impressora_etiquetas,
                    tamanhoPapel,
                  );
                  if (resultadoEtiqueta.success) {
                    showAlert('Etiqueta de teste enviada!');
                  } else {
                    showAlert('Falha ao imprimir: ' + (resultadoEtiqueta.reason || 'erro desconhecido'));
                  }
                }}
              >
                Testar Etiqueta
              </button>
            )}
          </div>
        </div>
      )}
      {tab === 'pagamentos' && (
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <h3>Formas de Pagamento</h3>
            <button
              className="btn-primary"
              onClick={() => setShowNewPag(!showNewPag)}
              style={{
                fontSize: 12,
                padding: '4px 10px',
              }}
            >
              {showNewPag ? 'Cancelar' : '+ Nova Forma'}
            </button>
          </div>
          {showNewPag && (
            <div
              style={{
                display: 'flex',
                gap: 8,
                alignItems: 'flex-end',
                marginBottom: 16,
                padding: 12,
                background: 'var(--bg-main)',
                borderRadius: 6,
              }}
            >
              <div
                className="form-group"
                style={{
                  flex: 2,
                  marginBottom: 0,
                }}
              >
                <label>Nome</label>
                <input
                  type="text"
                  autoComplete="off"
                  value={newPag.nome}
                  onChange={(evt) =>
                    setNewPag({
                      ...newPag,
                      nome: evt.target.value,
                    })
                  }
                  placeholder="Ex: Boleto"
                />
              </div>
              <div
                className="form-group"
                style={{
                  marginBottom: 0,
                }}
              >
                <label>Status</label>
                <select
                  value={newPag.ativa}
                  onChange={(evt) =>
                    setNewPag({
                      ...newPag,
                      ativa: Number(evt.target.value),
                    })
                  }
                >
                  <option value={1}>Ativa</option>
                  <option value={0}>Inativa</option>
                </select>
              </div>
              <button
                className="btn-success"
                onClick={() => {
                  if (newPag.nome) {
                    handleSavePagamento(newPag);
                  }
                }}
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
              >
                Salvar
              </button>
            </div>
          )}
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {pagamentos.map((formaItem) => (
                <tr key={formaItem.id}>
                  <td>
                    {editingPag === formaItem.id ? (
                      <input
                        type="text"
                        autoComplete="off"
                        value={newPag.nome}
                        onChange={(evt) =>
                          setNewPag({
                            ...newPag,
                            nome: evt.target.value,
                          })
                        }
                        style={{
                          width: '100%',
                        }}
                      />
                    ) : (
                      formaItem.nome
                    )}
                  </td>
                  <td>
                    {formaItem.ativa ? (
                      <span className="badge badge-success">Ativa</span>
                    ) : (
                      <span className="badge badge-danger">Inativa</span>
                    )}
                  </td>
                  <td>
                    {editingPag === formaItem.id ? (
                      <>
                        <button
                          className="btn-success"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                            marginRight: 4,
                          }}
                          onClick={() =>
                            handleSavePagamento({
                              id: formaItem.id,
                              nome: newPag.nome,
                              ativa: newPag.ativa,
                            })
                          }
                        >
                          Salvar
                        </button>
                        <button
                          className="btn-secondary"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                            marginRight: 4,
                          }}
                          onClick={() => {
                            setEditingPag(null);
                            setNewPag({
                              nome: '',
                              ativa: 1,
                            });
                          }}
                        >
                          Cancelar
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="btn-warning"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                            marginRight: 4,
                          }}
                          onClick={() => {
                            setEditingPag(formaItem.id);
                            setNewPag({
                              nome: formaItem.nome,
                              ativa: formaItem.ativa,
                            });
                          }}
                        >
                          Editar
                        </button>
                        <button
                          className="btn-warning"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                            marginRight: 4,
                          }}
                          onClick={() =>
                            handleSavePagamento({
                              id: formaItem.id,
                              nome: formaItem.nome,
                              ativa: formaItem.ativa ? 0 : 1,
                            })
                          }
                        >
                          {formaItem.ativa ? 'Desativar' : 'Ativar'}
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => handleDeletePag(formaItem.id)}
                        >
                          Excluir
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {pagamentos.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma forma de pagamento cadastrada
            </p>
          )}
        </div>
      )}
      {tab === 'taxas_cartao' &&
        configs &&
        (() => {
          const abaInfo = {
            cartao: {
              configKey: 'taxas_cartao',
              cacheKey: '_taxas_cartao_cache',
              titulo: 'Cartão (padrão)',
              descricao: 'Aplica-se a "Cartão Débito" e "Cartão Crédito".',
            },
            link: {
              configKey: 'taxas_link',
              cacheKey: '_taxas_link_cache',
              titulo: 'Crédito/LINK',
              descricao: 'Aplica-se à forma de pagamento "Crédito/LINK".',
            },
            elo: {
              configKey: 'taxas_elo',
              cacheKey: '_taxas_elo_cache',
              titulo: 'Crédito/ELO',
              descricao: 'Aplica-se à forma de pagamento "Crédito/ELO".',
            },
          }[abaTaxas];
          const lerTaxasConfig = (chaveConfig) => {
            try {
              return JSON.parse(configs[chaveConfig] || '{}') || {};
            } catch {
              return {};
            }
          };
          const taxas = configs[abaInfo.cacheKey] || lerTaxasConfig(abaInfo.configKey);
          const atualizarTaxa = (campo, valorCampo) => {
            const novasTaxas = {
              ...taxas,
              [campo]: valorCampo === '' ? '' : Number(valorCampo),
            };
            setConfigs({
              ...configs,
              [abaInfo.cacheKey]: novasTaxas,
            });
          };
          const parcelas = Array.from(
            {
              length: 18,
            },
            (valorIgnorado, idx) => idx + 1,
          );
          const estiloAba = (abaId) => ({
            padding: '8px 18px',
            background: abaTaxas === abaId ? 'var(--accent)' : 'transparent',
            color: abaTaxas === abaId ? 'white' : 'var(--text-secondary)',
            border: '1px solid var(--border)',
            borderRadius: abaTaxas === abaId ? '6px 6px 0 0' : 0,
            cursor: 'pointer',
            fontSize: 13,
            marginBottom: -1,
          });
          return (
            <div>
              <div
                style={{
                  display: 'flex',
                  gap: 4,
                  marginBottom: 16,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <button style={estiloAba('cartao')} onClick={() => setAbaTaxas('cartao')}>
                  Taxas Cartão
                </button>
                <button style={estiloAba('link')} onClick={() => setAbaTaxas('link')}>
                  Taxas LINK
                </button>
                <button style={estiloAba('elo')} onClick={() => setAbaTaxas('elo')}>
                  Taxas ELO
                </button>
              </div>
              <div className="card">
                <h3
                  style={{
                    marginBottom: 8,
                  }}
                >
                  {abaInfo.titulo} — juros da operadora
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    marginBottom: 20,
                  }}
                >
                  {abaInfo.descricao} Percentual descontado pela operadora em cada venda. Usado para calcular
                  o lucro real (valor líquido) — não é mostrado no recibo.
                </p>
                <div
                  style={{
                    maxWidth: 500,
                  }}
                >
                  {abaTaxas === 'cartao' && (
                    <div className="form-group">
                      <label>Débito — Taxa (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={taxas.debito ?? ''}
                        onChange={(evt) => atualizarTaxa('debito', evt.target.value)}
                        placeholder="Ex: 1.5"
                      />
                    </div>
                  )}
                  <h4
                    style={{
                      margin: '20px 0 10px',
                    }}
                  >
                    Crédito por parcela
                  </h4>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 10,
                    }}
                  >
                    {parcelas.map((parcela) => (
                      <div
                        key={parcela}
                        className="form-group"
                        style={{
                          margin: 0,
                        }}
                      >
                        <label
                          style={{
                            fontSize: 12,
                          }}
                        >
                          {parcela}x (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={taxas[`credito_${parcela}`] ?? ''}
                          onChange={(evt) => atualizarTaxa(`credito_${parcela}`, evt.target.value)}
                          placeholder="0"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div
                  style={{
                    marginTop: 24,
                    display: 'flex',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <button
                    className="btn-success"
                    onClick={() => {
                      const taxasNumericas = {};
                      for (const [chave, valorBruto] of Object.entries(taxas)) {
                        const valorNumerico = Number(valorBruto);
                        if (valorBruto !== '' && !isNaN(valorNumerico)) {
                          taxasNumericas[chave] = valorNumerico;
                        }
                      }
                      askConfirm(
                        `Salvar percentuais de ${abaInfo.titulo}?`,
                        async () => {
                          try {
                            await window.api.put('/api/configuracoes', {
                              [abaInfo.configKey]: JSON.stringify(taxasNumericas),
                            });
                            showAlert('Taxas salvas!');
                          } catch (err) {
                            const mensagem = getErrorMessage(err);
                            showAlert(mensagem, {
                              title: 'Erro ao salvar',
                              danger: true,
                            });
                          }
                        },
                        {
                          confirmLabel: 'Salvar',
                          danger: false,
                        },
                      );
                    }}
                  >
                    Salvar
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      askConfirm(
                        'Aplicar as taxas atuais (Cartão + LINK + ELO) em todas as vendas já registradas? Esta ação é única — novas alterações de taxa depois disso só afetarão vendas futuras.',
                        async () => {
                          try {
                            const resumo = await withLoading('Recalculando taxas nas vendas...', () =>
                              window.api.post('/api/configuracoes/recalc-taxas-vendas', {
                                usuario_id: user?.id,
                                usuario_nome: user?.nome,
                              }),
                            );
                            showAlert(`Recálculo concluído.

Vendas alteradas: ${resumo.alteradas}
Vendas inalteradas: ${resumo.inalteradas}
Total verificado: ${resumo.total}`);
                          } catch (err) {
                            showAlert('Falha ao recalcular: ' + (err?.message || 'erro desconhecido'));
                          }
                        },
                        {
                          title: 'Recalcular taxas nas vendas existentes',
                          confirmLabel: 'Aplicar agora',
                        },
                      );
                    }}
                  >
                    Aplicar taxas atuais em vendas existentes
                  </button>
                </div>
                <p
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    marginTop: 10,
                  }}
                >
                  O botão ao lado recalcula retroativamente o valor da taxa e o líquido de todas as vendas já
                  registradas usando os percentuais atuais (todos os 3 tipos). Use-o apenas quando quiser
                  sincronizar o histórico — vendas normais continuam guardando a taxa vigente no momento da
                  venda.
                </p>
              </div>
            </div>
          );
        })()}
      {tab === 'fiscal' && configs && (
        <div className="card">
          <h3
            style={{
              marginBottom: 16,
            }}
          >
            Dados Fiscais da Empresa
          </h3>
          <div className="form-row">
            <div className="form-group">
              <label>Inscrição Estadual</label>
              <input
                value={configs.empresa_ie || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_ie: evt.target.value.replace(/\D/g, ''),
                  })
                }
                placeholder="Apenas números"
              />
            </div>
            <div className="form-group">
              <label>Inscrição Municipal (opcional)</label>
              <input
                value={configs.empresa_im || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_im: evt.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Regime Tributário</label>
              <select
                value={configs.empresa_regime_tributario || '1'}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_regime_tributario: evt.target.value,
                  })
                }
              >
                <option value="1">1 - Simples Nacional</option>
                <option value="2">2 - Simples Nacional (excesso sublimite)</option>
                <option value="3">3 - Regime Normal (Presumido/Real)</option>
              </select>
            </div>
            <div className="form-group">
              <label>CNAE Principal</label>
              <input
                value={configs.empresa_cnae || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_cnae: evt.target.value.replace(/\D/g, '').slice(0, 7),
                  })
                }
                placeholder="7 dígitos"
                maxLength={7}
              />
            </div>
          </div>
          <h4
            style={{
              marginTop: 20,
              marginBottom: 12,
            }}
          >
            Endereço Fiscal
          </h4>
          <div className="form-row">
            <div className="form-group">
              <label>UF</label>
              <select
                value={configs.empresa_uf || 'SE'}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_uf: evt.target.value,
                  })
                }
              >
                {[
                  'AC',
                  'AL',
                  'AM',
                  'AP',
                  'BA',
                  'CE',
                  'DF',
                  'ES',
                  'GO',
                  'MA',
                  'MG',
                  'MS',
                  'MT',
                  'PA',
                  'PB',
                  'PE',
                  'PI',
                  'PR',
                  'RJ',
                  'RN',
                  'RO',
                  'RR',
                  'RS',
                  'SC',
                  'SE',
                  'SP',
                  'TO',
                ].map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>CEP</label>
              <input
                value={configs.empresa_cep || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_cep: evt.target.value.replace(/\D/g, '').slice(0, 8),
                  })
                }
                placeholder="00000000"
                maxLength={8}
              />
            </div>
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Município</label>
              <input
                value={configs.empresa_municipio_nome || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_municipio_nome: evt.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Código IBGE do Município</label>
              <input
                value={configs.empresa_municipio_ibge || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_municipio_ibge: evt.target.value.replace(/\D/g, '').slice(0, 7),
                  })
                }
                placeholder="7 dígitos"
                maxLength={7}
              />
            </div>
          </div>
          <div className="form-row">
            <div
              className="form-group"
              style={{
                flex: 3,
              }}
            >
              <label>Logradouro</label>
              <input
                value={configs.empresa_logradouro || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_logradouro: evt.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Número</label>
              <input
                value={configs.empresa_numero || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_numero: evt.target.value,
                  })
                }
              />
            </div>
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Bairro</label>
              <input
                value={configs.empresa_bairro || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_bairro: evt.target.value,
                  })
                }
              />
            </div>
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Complemento</label>
              <input
                value={configs.empresa_complemento || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    empresa_complemento: evt.target.value,
                  })
                }
              />
            </div>
          </div>
          <h4
            style={{
              marginTop: 24,
              marginBottom: 12,
            }}
          >
            Integração Focus NFe
          </h4>
          <div className="form-row">
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Token de Homologação</label>
              <input
                type="password"
                value={configs.nfce_focus_token_homolog || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    nfce_focus_token_homolog: evt.target.value,
                  })
                }
                placeholder="Token gerado no painel Focus NFe (ambiente teste)"
              />
            </div>
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Token de Produção</label>
              <input
                type="password"
                value={configs.nfce_focus_token_prod || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    nfce_focus_token_prod: evt.target.value,
                  })
                }
                placeholder="Token gerado no painel Focus NFe (ambiente real)"
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>CSC ID (Token Identificador)</label>
              <input
                value={configs.nfce_csc_id || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    nfce_csc_id: evt.target.value.replace(/\D/g, ''),
                  })
                }
                placeholder="Ex: 000001"
              />
            </div>
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>CSC Token (Código de Segurança do Contribuinte)</label>
              <input
                type="password"
                value={configs.nfce_csc_token || ''}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    nfce_csc_token: evt.target.value,
                  })
                }
                placeholder="Hash gerado no portal SEFAZ"
              />
            </div>
            <div className="form-group">
              <label>Série da NFC-e</label>
              <input
                type="number"
                min="1"
                max="999"
                value={configs.nfce_serie || '1'}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    nfce_serie: evt.target.value,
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
              <label>Ambiente</label>
              <div
                style={{
                  display: 'flex',
                  gap: 16,
                  marginTop: 6,
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="nfce_ambiente"
                    value="2"
                    checked={String(configs.nfce_ambiente || '2') === '2'}
                    onChange={() =>
                      setConfigs({
                        ...configs,
                        nfce_ambiente: '2',
                      })
                    }
                  />
                  Homologação (testes)
                </label>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="nfce_ambiente"
                    value="1"
                    checked={String(configs.nfce_ambiente || '2') === '1'}
                    onChange={() =>
                      setConfigs({
                        ...configs,
                        nfce_ambiente: '1',
                      })
                    }
                  />
                  Produção
                </label>
              </div>
            </div>
            <div
              className="form-group"
              style={{
                flex: 2,
              }}
            >
              <label>Auto-emitir NFC-e ao finalizar venda</label>
              <div
                style={{
                  marginTop: 6,
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={String(configs.nfce_auto_emitir || '0') === '1'}
                    onChange={(evt) =>
                      setConfigs({
                        ...configs,
                        nfce_auto_emitir: evt.target.checked ? '1' : '0',
                      })
                    }
                  />
                  Emitir automaticamente após cada venda no PDV
                </label>
              </div>
            </div>
          </div>
          <h4
            style={{
              marginTop: 24,
              marginBottom: 12,
            }}
          >
            Status
          </h4>
          <div
            style={{
              background: 'var(--bg-main)',
              padding: 12,
              borderRadius: 6,
              fontSize: 13,
            }}
          >
            {produtosSemNcm === null && (
              <span
                style={{
                  color: 'var(--text-secondary)',
                }}
              >
                Carregando...
              </span>
            )}
            {produtosSemNcm !== null && produtosSemNcm.length === 0 && (
              <span
                style={{
                  color: 'var(--success, #2da44e)',
                }}
              >
                Todos os produtos têm NCM preenchido.
              </span>
            )}
            {produtosSemNcm !== null && produtosSemNcm.length > 0 && (
              <div>
                <div
                  style={{
                    color: '#d4a017',
                    marginBottom: 8,
                  }}
                >
                  {produtosSemNcm.length} produto(s) sem NCM — não emitirão NFC-e até serem corrigidos:
                </div>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: 20,
                    maxHeight: 120,
                    overflowY: 'auto',
                  }}
                >
                  {produtosSemNcm.slice(0, 20).map((produtoSemNcm) => (
                    <li
                      key={produtoSemNcm.id}
                      style={{
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {produtoSemNcm.nome}
                    </li>
                  ))}
                  {produtosSemNcm.length > 20 && (
                    <li
                      style={{
                        color: 'var(--text-secondary)',
                        fontStyle: 'italic',
                      }}
                    >
                      e mais {produtosSemNcm.length - 20}...
                    </li>
                  )}
                </ul>
              </div>
            )}
          </div>
          <button
            className="btn-success"
            style={{
              marginTop: 16,
            }}
            onClick={() => {
              const payloadFiscal = {
                empresa_ie: configs.empresa_ie || '',
                empresa_im: configs.empresa_im || '',
                empresa_regime_tributario: configs.empresa_regime_tributario || '1',
                empresa_cnae: configs.empresa_cnae || '',
                empresa_uf: configs.empresa_uf || 'SE',
                empresa_cep: configs.empresa_cep || '',
                empresa_municipio_nome: configs.empresa_municipio_nome || '',
                empresa_municipio_ibge: configs.empresa_municipio_ibge || '',
                empresa_logradouro: configs.empresa_logradouro || '',
                empresa_numero: configs.empresa_numero || '',
                empresa_bairro: configs.empresa_bairro || '',
                empresa_complemento: configs.empresa_complemento || '',
                nfce_focus_token_homolog: configs.nfce_focus_token_homolog || '',
                nfce_focus_token_prod: configs.nfce_focus_token_prod || '',
                nfce_csc_id: configs.nfce_csc_id || '',
                nfce_csc_token: configs.nfce_csc_token || '',
                nfce_serie: configs.nfce_serie || '1',
                nfce_ambiente: configs.nfce_ambiente || '2',
                nfce_auto_emitir: configs.nfce_auto_emitir || '0',
              };
              askConfirm(
                'Salvar configurações fiscais (NFC-e)?',
                async () => {
                  try {
                    await window.api.put('/api/configuracoes', payloadFiscal);
                    showAlert('Configurações fiscais salvas!');
                  } catch (err) {
                    const mensagem = getErrorMessage(err);
                    showAlert(mensagem, {
                      title: 'Erro ao salvar',
                      danger: true,
                    });
                  }
                },
                {
                  confirmLabel: 'Salvar',
                  danger: false,
                },
              );
            }}
          >
            Salvar Configurações Fiscais
          </button>
        </div>
      )}
      {tab === 'operacional' && configs && (
        <div className="card">
          <h3
            style={{
              marginBottom: 16,
            }}
          >
            Configurações Operacionais
          </h3>
          {(() => {
            const etiquetaAtual = getEtiquetaConfig();
            return (
              <div
                style={{
                  marginBottom: 24,
                  paddingBottom: 20,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <h4
                  style={{
                    marginBottom: 12,
                  }}
                >
                  Etiquetas
                </h4>
                <div className="form-row">
                  <div className="form-group">
                    <label>Largura da etiqueta (mm)</label>
                    <input
                      type="number"
                      min="25"
                      max="120"
                      step="1"
                      value={etiquetaAtual.largura}
                      onChange={(evt) =>
                        setEtiquetaConfig({
                          largura: toNumberOr(evt.target.value, ETIQUETA_DEFAULTS.largura),
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Altura da etiqueta (mm)</label>
                    <input
                      type="number"
                      min="15"
                      max="80"
                      step="1"
                      value={etiquetaAtual.altura}
                      onChange={(evt) =>
                        setEtiquetaConfig({
                          altura: toNumberOr(evt.target.value, ETIQUETA_DEFAULTS.altura),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Margem interna (mm)</label>
                    <input
                      type="number"
                      min="0"
                      max="8"
                      step="0.1"
                      value={etiquetaAtual.margem}
                      onChange={(evt) =>
                        setEtiquetaConfig({
                          margem: toNumberOr(evt.target.value, ETIQUETA_DEFAULTS.margem),
                        })
                      }
                    />
                  </div>
                  <div className="form-group">
                    <label>Altura do código de barras (mm)</label>
                    <input
                      type="number"
                      min="6"
                      max="30"
                      step="1"
                      value={etiquetaAtual.barcodeAltura}
                      onChange={(evt) =>
                        setEtiquetaConfig({
                          barcodeAltura: toNumberOr(evt.target.value, ETIQUETA_DEFAULTS.barcodeAltura),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Modelo da etiqueta</label>
                  <select
                    value={etiquetaAtual.modelo}
                    onChange={(evt) =>
                      setEtiquetaConfig({
                        modelo: evt.target.value,
                      })
                    }
                  >
                    <option value="completo">Completo: produto, variação, código e preço</option>
                    <option value="so_cartao">
                      Só preço cartão: produto, variação, código e preço cartão
                    </option>
                    <option value="sem_preco">Sem preço: produto, variação e código</option>
                  </select>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Colunas por linha</label>
                    <input
                      type="number"
                      min="1"
                      max="6"
                      step="1"
                      value={etiquetaAtual.colunas ?? 1}
                      onChange={(evt) =>
                        setEtiquetaConfig({
                          colunas: Math.max(
                            1,
                            Math.min(6, Math.round(toNumberOr(evt.target.value, ETIQUETA_DEFAULTS.colunas))),
                          ),
                        })
                      }
                    />
                    <p
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      Quantas etiquetas existem lado a lado no papel.
                    </p>
                  </div>
                  <div className="form-group">
                    <label>Gap entre colunas (mm)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.1"
                      value={etiquetaAtual.gapColuna ?? 0}
                      onChange={(evt) =>
                        setEtiquetaConfig({
                          gapColuna: Math.max(0, toNumberOr(evt.target.value, ETIQUETA_DEFAULTS.gapColuna)),
                        })
                      }
                      disabled={(etiquetaAtual.colunas ?? 1) <= 1}
                    />
                    <p
                      style={{
                        fontSize: 11,
                        color: 'var(--text-secondary)',
                        marginTop: 4,
                      }}
                    >
                      Espaço horizontal entre as etiquetas da mesma linha.
                    </p>
                  </div>
                </div>
                <p
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    marginTop: 4,
                  }}
                >
                  Usado na prévia e na impressão de etiquetas do Estoque.
                </p>
              </div>
            );
          })()}
          <div className="form-group">
            <label>Tamanhos disponíveis (separados por vírgula)</label>
            <input
              value={
                configs.tamanhos_estoque_text !== undefined
                  ? configs.tamanhos_estoque_text
                  : (() => {
                      try {
                        return JSON.parse(configs.tamanhos_estoque || '[]').join(', ');
                      } catch {
                        return 'PP, P, M, G, GG, XG, XXG, 36, 38, 40, 42, 44, 46';
                      }
                    })()
              }
              onChange={(evt) =>
                setConfigs({
                  ...configs,
                  tamanhos_estoque_text: evt.target.value,
                })
              }
              placeholder="PP, P, M, G, GG, 36, 38, 40..."
            />
            <p
              style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
                marginTop: 4,
              }}
            >
              Usado no cadastro de Estoque. Use vírgula para separar.
            </p>
          </div>
          <div className="form-group">
            <label>Desconto máximo sem senha (%)</label>
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={configs.desconto_max_sem_senha ?? 10}
              onChange={(evt) =>
                setConfigs({
                  ...configs,
                  desconto_max_sem_senha: evt.target.value,
                })
              }
            />
            <p
              style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
                marginTop: 4,
              }}
            >
              Acima deste percentual no PDV, exige senha de administrador. 0 desabilita.
            </p>
          </div>
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={String(configs.cupom_auto_imprimir || '0') === '1'}
                onChange={(evt) =>
                  setConfigs({
                    ...configs,
                    cupom_auto_imprimir: evt.target.checked ? '1' : '0',
                  })
                }
                style={{ width: 'auto', margin: 0 }}
              />
              Imprimir o cupom automaticamente ao finalizar a venda
            </label>
            <p
              style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
                marginTop: 4,
              }}
            >
              Só funciona com uma impressora padrão definida na aba Impressora.
            </p>
          </div>
          <div className="form-group">
            <label>Chave PIX (QR no cupom)</label>
            <input
              value={configs.pix_chave || ''}
              onChange={(evt) =>
                setConfigs({
                  ...configs,
                  pix_chave: evt.target.value,
                })
              }
              placeholder="email@empresa.com, CPF, telefone ou chave aleatória"
            />
          </div>
          <div className="form-group">
            <label>Nome do recebedor PIX</label>
            <input
              value={configs.pix_nome || ''}
              onChange={(evt) =>
                setConfigs({
                  ...configs,
                  pix_nome: evt.target.value,
                })
              }
              placeholder="Ex: Loja XYZ"
              maxLength={25}
            />
          </div>
          <div className="form-group">
            <label>Cidade do recebedor PIX</label>
            <input
              value={configs.pix_cidade || ''}
              onChange={(evt) =>
                setConfigs({
                  ...configs,
                  pix_cidade: evt.target.value,
                })
              }
              placeholder="Ex: São Paulo"
              maxLength={15}
            />
          </div>
          <button
            className="btn-success"
            onClick={() => {
              const payloadOperacional = {};
              if (configs.tamanhos_estoque_text !== undefined) {
                const tamanhosLista = configs.tamanhos_estoque_text
                  .split(',')
                  .map((tamanhoItem) => tamanhoItem.trim())
                  .filter(Boolean);
                payloadOperacional.tamanhos_estoque = JSON.stringify(tamanhosLista);
              }
              payloadOperacional.desconto_max_sem_senha = Number(configs.desconto_max_sem_senha) || 0;
              payloadOperacional.cupom_auto_imprimir = String(configs.cupom_auto_imprimir || '0') === '1' ? '1' : '0';
              payloadOperacional.pix_chave = configs.pix_chave || '';
              payloadOperacional.pix_nome = configs.pix_nome || '';
              payloadOperacional.pix_cidade = configs.pix_cidade || '';
              payloadOperacional.etiqueta_config =
                configs.etiqueta_config || JSON.stringify(ETIQUETA_DEFAULTS);
              askConfirm(
                'Salvar configurações operacionais?',
                async () => {
                  try {
                    await window.api.put('/api/configuracoes', payloadOperacional);
                    showAlert('Configurações salvas!');
                  } catch (err) {
                    const mensagem = getErrorMessage(err);
                    showAlert(mensagem, {
                      title: 'Erro ao salvar',
                      danger: true,
                    });
                  }
                },
                {
                  confirmLabel: 'Salvar',
                  danger: false,
                },
              );
            }}
          >
            Salvar
          </button>
        </div>
      )}
      {tab === 'auditoria' && <Auditoria />}
      {tab === 'backup' && <Backup user={user} />}
      {modalEl}
    </div>
  ) : (
    <div>Carregando...</div>
  );
}
