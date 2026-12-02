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

const toNumberOr = (i, l) => {
  const f = Number(i);
  return Number.isFinite(f) ? f : l;
};

export default function Configuracoes({ user }) {
  const [l, f] = useState('empresa');
  const [h, y] = useState('cartao');
  const [p, j] = useState(null);
  const [g, m] = useState('');
  const [a, s] = useState([]);
  const [d, u] = useState(false);
  const [v, w] = useState({
    nome: '',
    ativa: 1,
  });
  const [_, P] = useState(null);
  const [k, A] = useState([]);
  const [$, ee] = useState(false);
  const [J, z] = useState(null);
  const [T, q] = useState('dark');
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  useEffect(() => {
    te();
  }, []);
  useEffect(() => {
    const N = p && p.tema;
    q(TEMAS.some((W) => W.id === N) ? N : 'dark');
  }, [p && p.tema]);
  useEffect(() => {
    if (!(l !== 'fiscal' || J !== null)) {
      window.api.get('/api/produtos').then((N) => {
        z(N.filter((W) => !W.ncm));
      });
    }
  }, [l, J]);
  const te = () => {
    window.api.get('/api/configuracoes').then((N) => {
      j(N);
      if (N.empresa_logo) {
        m(N.empresa_logo);
      }
    });
    window.api.get('/api/formas-pagamento').then(s);
  };
  const oe = (N) => {
    let W = N.replace(/\D/g, '').slice(0, 14);
    if (W.length > 12) {
      W = W.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{1,2})/, '$1.$2.$3/$4-$5');
    } else {
      if (W.length > 8) {
        W = W.replace(/(\d{2})(\d{3})(\d{3})(\d{1,4})/, '$1.$2.$3/$4');
      } else {
        if (W.length > 5) {
          W = W.replace(/(\d{2})(\d{3})(\d{1,3})/, '$1.$2.$3');
        } else {
          if (W.length > 2) {
            W = W.replace(/(\d{2})(\d{1,3})/, '$1.$2');
          }
        }
      }
    }
    return W;
  };
  const X = (N) => {
    if (((N = N.replace(/\D/g, '')), N.length !== 14 || /^(\d)\1+$/.test(N))) return false;
    let W = N.length - 2;
    let be = N.substring(0, W);
    let ge = N.substring(W);
    let ke = 0;
    let Te = W - 7;
    for (let se = W; se >= 1; se--) {
      ke += be.charAt(W - se) * Te--;
      if (Te < 2) {
        Te = 9;
      }
    }
    let Z = ke % 11 < 2 ? 0 : 11 - (ke % 11);
    if (Z != ge.charAt(0)) return false;
    W = W + 1;
    be = N.substring(0, W);
    ke = 0;
    Te = W - 7;
    for (let se = W; se >= 1; se--) {
      ke += be.charAt(W - se) * Te--;
      if (Te < 2) {
        Te = 9;
      }
    }
    Z = ke % 11 < 2 ? 0 : 11 - (ke % 11);
    return Z == ge.charAt(1);
  };
  const fe = async () => {
    if (p.empresa_cnpj && !X(p.empresa_cnpj)) {
      showAlert('CNPJ inválido! Verifique os dígitos.');
      return;
    }
    askConfirm(
      'Salvar dados da empresa?',
      async () => {
        try {
          await withLoading('Salvando...', () =>
            window.api.put('/api/configuracoes', {
              empresa_nome: p.empresa_nome,
              empresa_cnpj: p.empresa_cnpj,
              empresa_contato: p.empresa_contato,
              empresa_email: p.empresa_email,
              empresa_endereco: p.empresa_endereco,
              empresa_logo: p.empresa_logo || '',
            }),
          );
          showAlert('Dados da empresa salvos!');
        } catch (N) {
          const W = getErrorMessage(N);
          showAlert(W, {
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
  const ie = (N) => {
    const W = N.target.files[0];
    if (!W) return;
    const be = new FileReader();
    be.onload = (ge) => {
      const ke = ge.target.result;
      j({
        ...p,
        empresa_logo: ke,
      });
      m(ke);
    };
    be.readAsDataURL(W);
  };
  const K = (N) => {
    j({
      ...p,
      ...N.cores,
      tema: N.id,
    });
    ce(N.cores);
    q(N.id);
  };
  const V = async () => {
    const N = TEMAS.find((be) => be.id === T) || TEMAS[0];
    const W = {
      ...N.cores,
      tema: N.id,
    };
    askConfirm(
      `Salvar tema "${N.nome}"?`,
      async () => {
        try {
          await withLoading('Salvando tema...', () => window.api.put('/api/configuracoes', W));
          ce(N.cores);
          window.dispatchEvent(
            new CustomEvent('pdv:theme-updated', {
              detail: W,
            }),
          );
          showAlert('Tema salvo!');
        } catch (be) {
          const ge = getErrorMessage(be);
          showAlert(ge, {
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
  const ce = (N) => {
    const W = document.documentElement.style;
    if (N.cor_accent) {
      W.setProperty('--accent', N.cor_accent);
    }
    if (N.cor_accent_hover) {
      W.setProperty('--accent-hover', N.cor_accent_hover);
    }
    if (N.cor_bg) {
      W.setProperty('--bg-primary', N.cor_bg);
    }
    if (N.cor_bg_secondary) {
      W.setProperty('--bg-secondary', N.cor_bg_secondary);
    }
    if (N.cor_card) {
      W.setProperty('--bg-card', N.cor_card);
    }
    if (N.cor_text) {
      W.setProperty('--text-primary', N.cor_text);
      W.setProperty('--text-secondary', N.cor_text + 'aa');
    }
    if (N.cor_border) {
      W.setProperty('--border', N.cor_border);
    }
    if (N.cor_btn) {
      W.setProperty('--btn-bg', N.cor_btn);
    }
    if (N.cor_btn_border) {
      W.setProperty('--btn-border', N.cor_btn_border);
    }
    if (N.cor_btn_text) {
      W.setProperty('--btn-text', N.cor_btn_text);
    }
    if (N.cor_hover) {
      W.setProperty('--hover-bg', N.cor_hover);
    }
  };
  const L = async (N) => {
    try {
      if (N.id) {
        await window.api.put(`/api/formas-pagamento/${N.id}`, N);
        P(null);
      } else {
        await window.api.post('/api/formas-pagamento', N);
        w({
          nome: '',
          ativa: 1,
        });
        u(false);
      }
      te();
    } catch (W) {
      const be = getErrorMessage(W);
      showAlert(be, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const ae = async (N) => {
    askConfirm('Excluir esta forma de pagamento?', async () => {
      try {
        await window.api.delete(`/api/formas-pagamento/${N}`);
        te();
      } catch (W) {
        const be = getErrorMessage(W);
        showAlert(be, {
          title: 'Erro ao excluir',
          danger: true,
        });
      }
    });
  };
  const de = () => {
    try {
      const N = JSON.parse(p.etiqueta_config || '{}') || {};
      return {
        largura: toNumberOr(N.largura, ETIQUETA_DEFAULTS.largura),
        altura: toNumberOr(N.altura, ETIQUETA_DEFAULTS.altura),
        margem: toNumberOr(N.margem, ETIQUETA_DEFAULTS.margem),
        barcodeAltura: toNumberOr(N.barcodeAltura, ETIQUETA_DEFAULTS.barcodeAltura),
        modelo: N.modelo || ETIQUETA_DEFAULTS.modelo,
        colunas: Math.max(1, Math.min(6, Math.round(toNumberOr(N.colunas, ETIQUETA_DEFAULTS.colunas)))),
        gapColuna: Math.max(0, toNumberOr(N.gapColuna, ETIQUETA_DEFAULTS.gapColuna)),
      };
    } catch {
      return ETIQUETA_DEFAULTS;
    }
  };
  const Se = (N) => {
    const W = {
      ...de(),
      ...N,
    };
    j({
      ...p,
      etiqueta_config: JSON.stringify(W),
    });
  };
  return p ? (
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
        ].map((N) => (
          <button
            key={N.id}
            onClick={() => f(N.id)}
            style={{
              padding: '10px 20px',
              background: l === N.id ? 'var(--accent)' : 'transparent',
              color: l === N.id ? 'white' : 'var(--text-secondary)',
              border: '1px solid var(--border)',
              borderBottom: l === N.id ? '1px solid var(--accent)' : '1px solid var(--border)',
              borderRadius: l === N.id ? '8px 8px 0 0' : 0,
              cursor: 'pointer',
              fontSize: 14,
              marginBottom: -1,
              position: 'relative',
            }}
          >
            {N.label}
          </button>
        ))}
      </div>
      {l === 'empresa' && (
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
                {g ? (
                  <img
                    src={g}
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
                onChange={ie}
              />
              {g && (
                <button
                  className="btn-secondary"
                  onClick={() => {
                    j({
                      ...p,
                      empresa_logo: '',
                    });
                    m('');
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
                value={p.empresa_nome || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_nome: N.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>CNPJ</label>
              <input
                value={p.empresa_cnpj || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_cnpj: oe(N.target.value),
                  })
                }
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Contato</label>
              <input
                value={p.empresa_contato || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_contato: N.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                value={p.empresa_email || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_email: N.target.value,
                  })
                }
              />
            </div>
          </div>
          <div className="form-group">
            <label>Endereço</label>
            <input
              value={p.empresa_endereco || ''}
              onChange={(N) =>
                j({
                  ...p,
                  empresa_endereco: N.target.value,
                })
              }
            />
          </div>
          <button className="btn-success" onClick={fe}>
            Salvar Dados da Empresa
          </button>
        </div>
      )}
      {l === 'tema' && (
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
            {TEMAS.map((N) => {
              const W = T === N.id;
              const be = [
                N.cores.cor_bg,
                N.cores.cor_bg_secondary,
                N.cores.cor_accent,
                N.cores.cor_btn,
                N.cores.cor_text,
              ];
              return (
                <div
                  key={N.id}
                  onClick={() => K(N)}
                  style={{
                    cursor: 'pointer',
                    borderRadius: 10,
                    padding: 14,
                    background: N.cores.cor_card,
                    border: W ? `2px solid ${N.cores.cor_accent}` : `1px solid ${N.cores.cor_border}`,
                    boxShadow: W ? '0 2px 10px rgba(0,0,0,0.25)' : 'none',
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
                        color: N.cores.cor_text,
                        fontSize: 14,
                      }}
                    >
                      {N.nome}
                    </strong>
                    {W && (
                      <span
                        style={{
                          fontSize: 10,
                          color: N.cores.cor_btn_text,
                          background: N.cores.cor_accent,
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
                    {be.map((ge, ke) => (
                      <span
                        key={ke}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          background: ge,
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
                      background: N.cores.cor_btn,
                      color: N.cores.cor_btn_text,
                      border:
                        N.cores.cor_btn_border === 'transparent'
                          ? '1px solid transparent'
                          : `1px solid ${N.cores.cor_btn_border}`,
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
            <button className="btn-success" onClick={V}>
              Salvar Tema
            </button>
          </div>
        </div>
      )}
      {l === 'impressora' && (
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
              disabled={$}
              onClick={async () => {
                ee(true);
                try {
                  const N = await window.electron.getPrinters();
                  A(N || []);
                } catch {
                  A([]);
                }
                ee(false);
              }}
            >
              {$ ? 'Buscando...' : 'Buscar Impressoras'}
            </button>
            {k.length > 0 && (
              <span
                style={{
                  fontSize: 12,
                  color: 'var(--text-secondary)',
                }}
              >
                {k.length} impressora(s) encontrada(s)
              </span>
            )}
          </div>
          {k.length > 0 && (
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
                    background: p.impressora_padrao ? 'var(--bg-primary)' : 'var(--accent)22',
                    borderRadius: 6,
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                  }}
                >
                  <input
                    type="radio"
                    name="impressora"
                    value=""
                    checked={!p.impressora_padrao}
                    onChange={() =>
                      j({
                        ...p,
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
                {k.map((N) => (
                  <label
                    key={N.name}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      background: p.impressora_padrao === N.name ? 'var(--accent)22' : 'var(--bg-primary)',
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: `1px solid ${p.impressora_padrao === N.name ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <input
                      type="radio"
                      name="impressora"
                      value={N.name}
                      checked={p.impressora_padrao === N.name}
                      onChange={() =>
                        j({
                          ...p,
                          impressora_padrao: N.name,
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
                        {N.displayName || N.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {N.isDefault ? 'Padrão do Windows · ' : ''}
                        {N.status === 0 ? 'Pronta' : 'Status desconhecido'}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
          {p.impressora_padrao && (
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
              Impressora de recibos: <strong>{p.impressora_padrao}</strong>
            </div>
          )}
          {k.length > 0 && (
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
                    background: p.impressora_etiquetas ? 'var(--bg-primary)' : 'var(--accent)22',
                    borderRadius: 6,
                    cursor: 'pointer',
                    border: '1px solid var(--border)',
                  }}
                >
                  <input
                    type="radio"
                    name="impressora_etiquetas"
                    value=""
                    checked={!p.impressora_etiquetas}
                    onChange={() =>
                      j({
                        ...p,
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
                {k.map((N) => (
                  <label
                    key={`et-${N.name}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      background: p.impressora_etiquetas === N.name ? 'var(--accent)22' : 'var(--bg-primary)',
                      borderRadius: 6,
                      cursor: 'pointer',
                      border: `1px solid ${p.impressora_etiquetas === N.name ? 'var(--accent)' : 'var(--border)'}`,
                    }}
                  >
                    <input
                      type="radio"
                      name="impressora_etiquetas"
                      value={N.name}
                      checked={p.impressora_etiquetas === N.name}
                      onChange={() =>
                        j({
                          ...p,
                          impressora_etiquetas: N.name,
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
                        {N.displayName || N.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {N.isDefault ? 'Padrão do Windows · ' : ''}
                        {N.status === 0 ? 'Pronta' : 'Status desconhecido'}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}
          {p.impressora_etiquetas && (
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
              Impressora de etiquetas: <strong>{p.impressora_etiquetas}</strong>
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
                    impressora_padrao: p.impressora_padrao || '',
                    impressora_etiquetas: p.impressora_etiquetas || '',
                  });
                  showAlert('Impressoras salvas!');
                } catch (N) {
                  const W = getErrorMessage(N);
                  showAlert(W, {
                    title: 'Erro ao salvar',
                    danger: true,
                  });
                }
              }}
            >
              Salvar
            </button>
            {p.impressora_padrao && (
              <button
                className="btn-secondary"
                onClick={async () => {
                  const N = `<html><body style="font-family:monospace;text-align:center;padding:20px"><h2>Teste de Impressão</h2><p>PDV Loja de Roupas</p><p>${new Date().toLocaleString('pt-BR')}</p></body></html>`;
                  const W = await window.electron.printReceipt(N, p.impressora_padrao);
                  if (W.success) {
                    showAlert('Página de teste enviada para a impressora!');
                  } else {
                    showAlert('Falha ao imprimir: ' + (W.reason || 'erro desconhecido'));
                  }
                }}
              >
                Testar Recibo
              </button>
            )}
            {p.impressora_etiquetas && (
              <button
                className="btn-secondary"
                onClick={async () => {
                  const N = de();
                  const W = toNumberOr(N.largura, ETIQUETA_DEFAULTS.largura);
                  const be = toNumberOr(N.altura, ETIQUETA_DEFAULTS.altura);
                  const ge = `<!DOCTYPE html><html><head><style>
                  @page { size: ${W}mm ${be}mm; margin: 0; }
                  * { box-sizing: border-box; }
                  body { margin: 0; font-family: Arial, sans-serif; color: #000; }
                  .etiq { width: ${W}mm; height: ${be}mm; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 1mm; }
                  .titulo { font-size: 9pt; font-weight: bold; }
                  .data { font-size: 7pt; }
                </style></head><body>
                  <div class="etiq">
                    <div class="titulo">TESTE</div>
                    <div class="data">${W}×${be}mm</div>
                    <div class="data">${new Date().toLocaleString('pt-BR')}</div>
                  </div>
                </body></html>`;
                  const ke = {
                    width: Math.round(W * 1e3),
                    height: Math.round(be * 1e3),
                  };
                  const Te = await window.electron.printEtiquetas(ge, p.impressora_etiquetas, ke);
                  if (Te.success) {
                    showAlert('Etiqueta de teste enviada!');
                  } else {
                    showAlert('Falha ao imprimir: ' + (Te.reason || 'erro desconhecido'));
                  }
                }}
              >
                Testar Etiqueta
              </button>
            )}
          </div>
        </div>
      )}
      {l === 'pagamentos' && (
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
              onClick={() => u(!d)}
              style={{
                fontSize: 12,
                padding: '4px 10px',
              }}
            >
              {d ? 'Cancelar' : '+ Nova Forma'}
            </button>
          </div>
          {d && (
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
                  value={v.nome}
                  onChange={(N) =>
                    w({
                      ...v,
                      nome: N.target.value,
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
                  value={v.ativa}
                  onChange={(N) =>
                    w({
                      ...v,
                      ativa: Number(N.target.value),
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
                  if (v.nome) {
                    L(v);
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
              {a.map((N) => (
                <tr key={N.id}>
                  <td>
                    {_ === N.id ? (
                      <input
                        type="text"
                        autoComplete="off"
                        value={v.nome}
                        onChange={(W) =>
                          w({
                            ...v,
                            nome: W.target.value,
                          })
                        }
                        style={{
                          width: '100%',
                        }}
                      />
                    ) : (
                      N.nome
                    )}
                  </td>
                  <td>
                    {N.ativa ? (
                      <span className="badge badge-success">Ativa</span>
                    ) : (
                      <span className="badge badge-danger">Inativa</span>
                    )}
                  </td>
                  <td>
                    {_ === N.id ? (
                      <>
                        <button
                          className="btn-success"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                            marginRight: 4,
                          }}
                          onClick={() =>
                            L({
                              id: N.id,
                              nome: v.nome,
                              ativa: v.ativa,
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
                            P(null);
                            w({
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
                            P(N.id);
                            w({
                              nome: N.nome,
                              ativa: N.ativa,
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
                            L({
                              id: N.id,
                              nome: N.nome,
                              ativa: N.ativa ? 0 : 1,
                            })
                          }
                        >
                          {N.ativa ? 'Desativar' : 'Ativar'}
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => ae(N.id)}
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
          {a.length === 0 && (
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
      {l === 'taxas_cartao' &&
        p &&
        (() => {
          const W = {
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
          }[h];
          const be = (se) => {
            try {
              return JSON.parse(p[se] || '{}') || {};
            } catch {
              return {};
            }
          };
          const ge = p[W.cacheKey] || be(W.configKey);
          const ke = (se, Oe) => {
            const Ae = {
              ...ge,
              [se]: Oe === '' ? '' : Number(Oe),
            };
            j({
              ...p,
              [W.cacheKey]: Ae,
            });
          };
          const Te = Array.from(
            {
              length: 18,
            },
            (se, Oe) => Oe + 1,
          );
          const Z = (se) => ({
            padding: '8px 18px',
            background: h === se ? 'var(--accent)' : 'transparent',
            color: h === se ? 'white' : 'var(--text-secondary)',
            border: '1px solid var(--border)',
            borderRadius: h === se ? '6px 6px 0 0' : 0,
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
                <button style={Z('cartao')} onClick={() => y('cartao')}>
                  Taxas Cartão
                </button>
                <button style={Z('link')} onClick={() => y('link')}>
                  Taxas LINK
                </button>
                <button style={Z('elo')} onClick={() => y('elo')}>
                  Taxas ELO
                </button>
              </div>
              <div className="card">
                <h3
                  style={{
                    marginBottom: 8,
                  }}
                >
                  {W.titulo} — juros da operadora
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    marginBottom: 20,
                  }}
                >
                  {W.descricao} Percentual descontado pela operadora em cada venda. Usado para calcular o
                  lucro real (valor líquido) — não é mostrado no recibo.
                </p>
                <div
                  style={{
                    maxWidth: 500,
                  }}
                >
                  {h === 'cartao' && (
                    <div className="form-group">
                      <label>Débito — Taxa (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        value={ge.debito ?? ''}
                        onChange={(se) => ke('debito', se.target.value)}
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
                    {Te.map((se) => (
                      <div
                        key={se}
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
                          {se}x (%)
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={ge[`credito_${se}`] ?? ''}
                          onChange={(Oe) => ke(`credito_${se}`, Oe.target.value)}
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
                      const se = {};
                      for (const [Oe, Ae] of Object.entries(ge)) {
                        const $e = Number(Ae);
                        if (Ae !== '' && !isNaN($e)) {
                          se[Oe] = $e;
                        }
                      }
                      askConfirm(
                        `Salvar percentuais de ${W.titulo}?`,
                        async () => {
                          try {
                            await window.api.put('/api/configuracoes', {
                              [W.configKey]: JSON.stringify(se),
                            });
                            showAlert('Taxas salvas!');
                          } catch (Oe) {
                            const Ae = getErrorMessage(Oe);
                            showAlert(Ae, {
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
                            const se = await withLoading('Recalculando taxas nas vendas...', () =>
                              window.api.post('/api/configuracoes/recalc-taxas-vendas', {
                                usuario_id: user?.id,
                                usuario_nome: user?.nome,
                              }),
                            );
                            showAlert(`Recálculo concluído.

Vendas alteradas: ${se.alteradas}
Vendas inalteradas: ${se.inalteradas}
Total verificado: ${se.total}`);
                          } catch (se) {
                            showAlert('Falha ao recalcular: ' + (se?.message || 'erro desconhecido'));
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
      {l === 'fiscal' && p && (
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
                value={p.empresa_ie || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_ie: N.target.value.replace(/\D/g, ''),
                  })
                }
                placeholder="Apenas números"
              />
            </div>
            <div className="form-group">
              <label>Inscrição Municipal (opcional)</label>
              <input
                value={p.empresa_im || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_im: N.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Regime Tributário</label>
              <select
                value={p.empresa_regime_tributario || '1'}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_regime_tributario: N.target.value,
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
                value={p.empresa_cnae || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_cnae: N.target.value.replace(/\D/g, '').slice(0, 7),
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
                value={p.empresa_uf || 'SE'}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_uf: N.target.value,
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
                ].map((N) => (
                  <option key={N} value={N}>
                    {N}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>CEP</label>
              <input
                value={p.empresa_cep || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_cep: N.target.value.replace(/\D/g, '').slice(0, 8),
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
                value={p.empresa_municipio_nome || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_municipio_nome: N.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Código IBGE do Município</label>
              <input
                value={p.empresa_municipio_ibge || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_municipio_ibge: N.target.value.replace(/\D/g, '').slice(0, 7),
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
                value={p.empresa_logradouro || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_logradouro: N.target.value,
                  })
                }
              />
            </div>
            <div className="form-group">
              <label>Número</label>
              <input
                value={p.empresa_numero || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_numero: N.target.value,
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
                value={p.empresa_bairro || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_bairro: N.target.value,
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
                value={p.empresa_complemento || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    empresa_complemento: N.target.value,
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
                value={p.nfce_focus_token_homolog || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    nfce_focus_token_homolog: N.target.value,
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
                value={p.nfce_focus_token_prod || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    nfce_focus_token_prod: N.target.value,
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
                value={p.nfce_csc_id || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    nfce_csc_id: N.target.value.replace(/\D/g, ''),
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
                value={p.nfce_csc_token || ''}
                onChange={(N) =>
                  j({
                    ...p,
                    nfce_csc_token: N.target.value,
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
                value={p.nfce_serie || '1'}
                onChange={(N) =>
                  j({
                    ...p,
                    nfce_serie: N.target.value,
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
                    checked={String(p.nfce_ambiente || '2') === '2'}
                    onChange={() =>
                      j({
                        ...p,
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
                    checked={String(p.nfce_ambiente || '2') === '1'}
                    onChange={() =>
                      j({
                        ...p,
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
                    checked={String(p.nfce_auto_emitir || '0') === '1'}
                    onChange={(N) =>
                      j({
                        ...p,
                        nfce_auto_emitir: N.target.checked ? '1' : '0',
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
            {J === null && (
              <span
                style={{
                  color: 'var(--text-secondary)',
                }}
              >
                Carregando...
              </span>
            )}
            {J !== null && J.length === 0 && (
              <span
                style={{
                  color: 'var(--success, #2da44e)',
                }}
              >
                Todos os produtos têm NCM preenchido.
              </span>
            )}
            {J !== null && J.length > 0 && (
              <div>
                <div
                  style={{
                    color: '#d4a017',
                    marginBottom: 8,
                  }}
                >
                  {J.length} produto(s) sem NCM — não emitirão NFC-e até serem corrigidos:
                </div>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: 20,
                    maxHeight: 120,
                    overflowY: 'auto',
                  }}
                >
                  {J.slice(0, 20).map((N) => (
                    <li
                      key={N.id}
                      style={{
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {N.nome}
                    </li>
                  ))}
                  {J.length > 20 && (
                    <li
                      style={{
                        color: 'var(--text-secondary)',
                        fontStyle: 'italic',
                      }}
                    >
                      e mais {J.length - 20}...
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
              const N = {
                empresa_ie: p.empresa_ie || '',
                empresa_im: p.empresa_im || '',
                empresa_regime_tributario: p.empresa_regime_tributario || '1',
                empresa_cnae: p.empresa_cnae || '',
                empresa_uf: p.empresa_uf || 'SE',
                empresa_cep: p.empresa_cep || '',
                empresa_municipio_nome: p.empresa_municipio_nome || '',
                empresa_municipio_ibge: p.empresa_municipio_ibge || '',
                empresa_logradouro: p.empresa_logradouro || '',
                empresa_numero: p.empresa_numero || '',
                empresa_bairro: p.empresa_bairro || '',
                empresa_complemento: p.empresa_complemento || '',
                nfce_focus_token_homolog: p.nfce_focus_token_homolog || '',
                nfce_focus_token_prod: p.nfce_focus_token_prod || '',
                nfce_csc_id: p.nfce_csc_id || '',
                nfce_csc_token: p.nfce_csc_token || '',
                nfce_serie: p.nfce_serie || '1',
                nfce_ambiente: p.nfce_ambiente || '2',
                nfce_auto_emitir: p.nfce_auto_emitir || '0',
              };
              askConfirm(
                'Salvar configurações fiscais (NFC-e)?',
                async () => {
                  try {
                    await window.api.put('/api/configuracoes', N);
                    showAlert('Configurações fiscais salvas!');
                  } catch (W) {
                    const be = getErrorMessage(W);
                    showAlert(be, {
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
      {l === 'operacional' && p && (
        <div className="card">
          <h3
            style={{
              marginBottom: 16,
            }}
          >
            Configurações Operacionais
          </h3>
          {(() => {
            const N = de();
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
                      value={N.largura}
                      onChange={(W) =>
                        Se({
                          largura: toNumberOr(W.target.value, ETIQUETA_DEFAULTS.largura),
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
                      value={N.altura}
                      onChange={(W) =>
                        Se({
                          altura: toNumberOr(W.target.value, ETIQUETA_DEFAULTS.altura),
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
                      value={N.margem}
                      onChange={(W) =>
                        Se({
                          margem: toNumberOr(W.target.value, ETIQUETA_DEFAULTS.margem),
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
                      value={N.barcodeAltura}
                      onChange={(W) =>
                        Se({
                          barcodeAltura: toNumberOr(W.target.value, ETIQUETA_DEFAULTS.barcodeAltura),
                        })
                      }
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>Modelo da etiqueta</label>
                  <select
                    value={N.modelo}
                    onChange={(W) =>
                      Se({
                        modelo: W.target.value,
                      })
                    }
                  >
                    <option value="completo">Completo: produto, variação, código e preço</option>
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
                      value={N.colunas ?? 1}
                      onChange={(W) =>
                        Se({
                          colunas: Math.max(
                            1,
                            Math.min(6, Math.round(toNumberOr(W.target.value, ETIQUETA_DEFAULTS.colunas))),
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
                      value={N.gapColuna ?? 0}
                      onChange={(W) =>
                        Se({
                          gapColuna: Math.max(0, toNumberOr(W.target.value, ETIQUETA_DEFAULTS.gapColuna)),
                        })
                      }
                      disabled={(N.colunas ?? 1) <= 1}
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
                p.tamanhos_estoque_text !== undefined
                  ? p.tamanhos_estoque_text
                  : (() => {
                      try {
                        return JSON.parse(p.tamanhos_estoque || '[]').join(', ');
                      } catch {
                        return 'PP, P, M, G, GG, XG, XXG, 36, 38, 40, 42, 44, 46';
                      }
                    })()
              }
              onChange={(N) =>
                j({
                  ...p,
                  tamanhos_estoque_text: N.target.value,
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
              value={p.desconto_max_sem_senha ?? 10}
              onChange={(N) =>
                j({
                  ...p,
                  desconto_max_sem_senha: N.target.value,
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
            <label>Chave PIX (QR no cupom)</label>
            <input
              value={p.pix_chave || ''}
              onChange={(N) =>
                j({
                  ...p,
                  pix_chave: N.target.value,
                })
              }
              placeholder="email@empresa.com, CPF, telefone ou chave aleatória"
            />
          </div>
          <div className="form-group">
            <label>Nome do recebedor PIX</label>
            <input
              value={p.pix_nome || ''}
              onChange={(N) =>
                j({
                  ...p,
                  pix_nome: N.target.value,
                })
              }
              placeholder="Ex: Loja XYZ"
              maxLength={25}
            />
          </div>
          <div className="form-group">
            <label>Cidade do recebedor PIX</label>
            <input
              value={p.pix_cidade || ''}
              onChange={(N) =>
                j({
                  ...p,
                  pix_cidade: N.target.value,
                })
              }
              placeholder="Ex: São Paulo"
              maxLength={15}
            />
          </div>
          <button
            className="btn-success"
            onClick={() => {
              const N = {};
              if (p.tamanhos_estoque_text !== undefined) {
                const W = p.tamanhos_estoque_text
                  .split(',')
                  .map((be) => be.trim())
                  .filter(Boolean);
                N.tamanhos_estoque = JSON.stringify(W);
              }
              N.desconto_max_sem_senha = Number(p.desconto_max_sem_senha) || 0;
              N.pix_chave = p.pix_chave || '';
              N.pix_nome = p.pix_nome || '';
              N.pix_cidade = p.pix_cidade || '';
              N.etiqueta_config = p.etiqueta_config || JSON.stringify(ETIQUETA_DEFAULTS);
              askConfirm(
                'Salvar configurações operacionais?',
                async () => {
                  try {
                    await window.api.put('/api/configuracoes', N);
                    showAlert('Configurações salvas!');
                  } catch (W) {
                    const be = getErrorMessage(W);
                    showAlert(be, {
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
      {l === 'auditoria' && <Auditoria />}
      {l === 'backup' && <Backup user={user} />}
      {modalEl}
    </div>
  ) : (
    <div>Carregando...</div>
  );
}
