import { useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Auditoria from './pages/Auditoria';
import Backup from './pages/Backup';
import Categorias from './pages/Categorias';
import Clientes from './pages/Clientes';
import Configuracoes from './pages/Configuracoes';
import ControleCaixa from './pages/ControleCaixa';
import Dashboard from './pages/Dashboard';
import Despesas from './pages/Despesas';
import Estoque from './pages/Estoque';
import FechamentoCaixa from './pages/FechamentoCaixa';
import Login from './pages/Login';
import PDV from './pages/PDV';
import Produtos from './pages/Produtos';
import Promocoes from './pages/Promocoes';
import Relatorios from './pages/Relatorios';
import Trocas from './pages/Trocas';
import Usuarios from './pages/Usuarios';
import Vendas from './pages/Vendas';
import { useEscapeKey } from './utils/useEscapeKey';

function applyTheme(i) {
  const l = document.documentElement.style;
  if (i.cor_accent) {
    l.setProperty('--accent', i.cor_accent);
  }
  if (i.cor_accent_hover) {
    l.setProperty('--accent-hover', i.cor_accent_hover);
  }
  if (i.cor_bg) {
    l.setProperty('--bg-primary', i.cor_bg);
  }
  if (i.cor_bg_secondary) {
    l.setProperty('--bg-secondary', i.cor_bg_secondary);
  }
  if (i.cor_card) {
    l.setProperty('--bg-card', i.cor_card);
  }
  if (i.cor_text) {
    l.setProperty('--text-primary', i.cor_text);
    l.setProperty('--text-secondary', i.cor_text + 'aa');
  }
  if (i.cor_border) {
    l.setProperty('--border', i.cor_border);
  }
  if (i.cor_btn) {
    l.setProperty('--btn-bg', i.cor_btn);
  }
  if (i.cor_btn_border) {
    l.setProperty('--btn-border', i.cor_btn_border);
  }
  if (i.cor_btn_text) {
    l.setProperty('--btn-text', i.cor_btn_text);
  }
  if (i.cor_hover) {
    l.setProperty('--hover-bg', i.cor_hover);
  }
  try {
    const f = [
      'cor_accent',
      'cor_accent_hover',
      'cor_bg',
      'cor_bg_secondary',
      'cor_card',
      'cor_text',
      'cor_border',
      'cor_btn',
      'cor_btn_border',
      'cor_btn_text',
      'cor_hover',
      'tema',
    ];
    const h = {};
    f.forEach((y) => {
      if (i[y] != null) {
        h[y] = i[y];
      }
    });
    if (Object.keys(h).length) {
      localStorage.setItem('pdv_theme', JSON.stringify(h));
    }
  } catch {}
}

function loadStoredTheme() {
  try {
    const i = localStorage.getItem('pdv_theme');
    if (i) {
      applyTheme(JSON.parse(i));
    }
  } catch {}
}

export default function App() {
  const [i, l] = useState(() => {
    const u = localStorage.getItem('pdv_user');
    const v = localStorage.getItem('pdv_token');
    if (!u || !v) return null;
    try {
      return JSON.parse(u);
    } catch {
      return null;
    }
  });
  const [f, h] = useState(null);
  useEffect(() => {
    loadStoredTheme();
    window.api
      .get('/api/configuracoes')
      .then(applyTheme)
      .catch(() => {});
    const u = (v) => {
      if (v.detail) {
        applyTheme(v.detail);
      }
    };
    window.addEventListener('pdv:theme-updated', u);
    return () => window.removeEventListener('pdv:theme-updated', u);
  }, []);
  useEffect(() => {
    if (i) {
      window.api
        .get('/api/configuracoes')
        .then(applyTheme)
        .catch(() => {});
    }
  }, [i]);
  useEffect(() => {
    if (i) {
      const { token, expira_em, ...w } = i;
      localStorage.setItem('pdv_user', JSON.stringify(w));
      if (token) {
        localStorage.setItem('pdv_token', token);
      }
    } else {
      localStorage.removeItem('pdv_user');
      localStorage.removeItem('pdv_token');
    }
  }, [i]);
  useEffect(() => {
    const u = (v) => {
      if (f !== 'pdv') {
        if (v.key === 'F1') {
          v.preventDefault();
          g('pdv');
        }
        if (v.key === 'F6') {
          v.preventDefault();
          g('vendas-hoje');
        }
        if (v.key === 'F7') {
          v.preventDefault();
          g('vendas-semana');
        }
        if (v.key === 'F8') {
          v.preventDefault();
          g('vendas-mes');
        }
        if (v.key === 'F9') {
          v.preventDefault();
          g('vendas-geral');
        }
      }
    };
    window.addEventListener('keydown', u);
    return () => window.removeEventListener('keydown', u);
  }, [f]);
  useEffect(() => {
    const u = () => {
      try {
        const v = localStorage.getItem('pdv_token');
        if (v) {
          fetch('http://localhost:3001/api/logout', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${v}`,
            },
            keepalive: true,
          }).catch(() => {});
        }
      } catch {}
      localStorage.removeItem('pdv_user');
      localStorage.removeItem('pdv_token');
    };
    window.addEventListener('beforeunload', u);
    return () => window.removeEventListener('beforeunload', u);
  }, []);
  const y = useRef([]);
  const [p, j] = useState(false);
  const g = (u) => {
    if (!f) {
      h(u);
    }
  };
  const m = () => {
    var u;
    if (!((u = document.activeElement) == null)) {
      u.blur();
    }
    h(null);
  };
  const a = () => {
    if (y.current.length > 0) {
      j(true);
    } else {
      m();
    }
  };
  useEscapeKey(f === 'pdv', a);
  useEscapeKey(f && f !== 'pdv', m);
  useEscapeKey(p, () => j(false));
  const s = (u) => {
    try {
      if (u != null && u.token) {
        localStorage.setItem('pdv_token', u.token);
      }
      const { token, expira_em, ..._ } = u || {};
      localStorage.setItem('pdv_user', JSON.stringify(_));
    } catch {}
    l(u);
  };
  const d = async () => {
    try {
      await window.api.post('/api/logout', {});
    } catch {}
    l(null);
  };
  return i ? (
    i.senha_temporaria === 1 ? (
      <TrocaSenhaObrigatoria
        user={i}
        onTroca={() => {
          l(null);
        }}
      />
    ) : (
      <Layout user={i} onLogout={d} onOpenPDV={() => g('pdv')}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard onOpenModal={g} />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/clientes" element={<Clientes user={i} />} />
          <Route path="/promocoes" element={<Promocoes />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/usuarios" element={<Usuarios user={i} />} />
          <Route path="/despesas" element={<Despesas user={i} />} />
          <Route path="/fechamento" element={<FechamentoCaixa user={i} />} />
          <Route path="/trocas" element={<Trocas user={i} />} />
          <Route path="/backup" element={<Backup user={i} />} />
          <Route path="/auditoria" element={<Auditoria />} />
          <Route path="/controle-caixa" element={<ControleCaixa />} />
          <Route path="/configuracoes" element={<Configuracoes user={i} />} />
        </Routes>
        {f === 'pdv' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                width: 1170,
                maxWidth: '95vw',
                maxHeight: '95vh',
                overflow: 'auto',
              }}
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
                onClick={a}
              >
                Fechar
              </button>
              <PDV
                user={i}
                onClose={m}
                onCartChange={(u) => {
                  y.current = u;
                }}
              />
            </div>
            {p && (
              <div
                style={{
                  position: 'fixed',
                  inset: 0,
                  background: 'rgba(0,0,0,0.5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 200,
                }}
              >
                <div
                  className="card"
                  style={{
                    maxWidth: 360,
                    width: '90vw',
                    textAlign: 'center',
                    padding: 24,
                  }}
                >
                  <p
                    style={{
                      marginBottom: 20,
                      fontSize: 15,
                    }}
                  >
                    Fechar o PDV? Os itens do carrinho serão perdidos.
                  </p>
                  <div
                    style={{
                      display: 'flex',
                      gap: 10,
                      justifyContent: 'center',
                    }}
                  >
                    <button className="btn-secondary" onClick={() => j(false)}>
                      Cancelar
                    </button>
                    <button
                      className="btn-danger"
                      onClick={() => {
                        j(false);
                        m();
                      }}
                    >
                      Fechar PDV
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
        {f === 'vendas-geral' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
              }}
              onClick={(u) => u.stopPropagation()}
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
                onClick={m}
              >
                Fechar
              </button>
              <Vendas onClose={m} />
            </div>
          </div>
        )}
        {f === 'vendas-hoje' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
              }}
              onClick={(u) => u.stopPropagation()}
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
                onClick={m}
              >
                Fechar
              </button>
              <Vendas periodo="hoje" onClose={m} />
            </div>
          </div>
        )}
        {f === 'vendas-semana' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
              }}
              onClick={(u) => u.stopPropagation()}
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
                onClick={m}
              >
                Fechar
              </button>
              <Vendas periodo="semana" onClose={m} />
            </div>
          </div>
        )}
        {f === 'vendas-mes' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
              }}
              onClick={(u) => u.stopPropagation()}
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
                onClick={m}
              >
                Fechar
              </button>
              <Vendas periodo="mes" onClose={m} />
            </div>
          </div>
        )}
      </Layout>
    )
  ) : (
    <Login onLogin={s} />
  );
}

function TrocaSenhaObrigatoria({ user, onTroca }) {
  const [f, h] = useState('');
  const [y, p] = useState('');
  const [j, g] = useState('');
  const [m, a] = useState('');
  const [s, d] = useState(false);
  const u = async (v) => {
    if ((v.preventDefault(), a(''), y.length < 8)) {
      a('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (y !== j) {
      a('A confirmação não confere.');
      return;
    }
    if (y === f) {
      a('A nova senha precisa ser diferente da atual.');
      return;
    }
    d(true);
    try {
      await window.api.post('/api/usuarios/me/trocar-senha', {
        senha_atual: f,
        nova_senha: y,
      });
      onTroca();
    } catch (w) {
      a(w?.message || 'Erro ao trocar senha.');
    }
    d(false);
  };
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--bg-primary)',
      }}
    >
      <div
        className="card"
        style={{
          width: 420,
          padding: 24,
        }}
      >
        <h2
          style={{
            marginBottom: 8,
          }}
        >
          Trocar senha
        </h2>
        <p
          style={{
            fontSize: 13,
            color: 'var(--text-secondary)',
            marginBottom: 16,
          }}
        >
          Você está usando a senha padrão. Por segurança, escolha uma senha nova com pelo menos 8 caracteres
          antes de continuar.
        </p>
        <form onSubmit={u}>
          <div className="form-group">
            <label>Senha atual</label>
            <input type="password" value={f} onChange={(v) => h(v.target.value)} autoFocus />
          </div>
          <div className="form-group">
            <label>Nova senha</label>
            <input type="password" value={y} onChange={(v) => p(v.target.value)} />
          </div>
          <div className="form-group">
            <label>Confirmar nova senha</label>
            <input type="password" value={j} onChange={(v) => g(v.target.value)} />
          </div>
          {m && (
            <p
              style={{
                color: 'var(--danger)',
                fontSize: 13,
                marginBottom: 12,
              }}
            >
              {m}
            </p>
          )}
          <button
            type="submit"
            className="btn-primary"
            style={{
              width: '100%',
              padding: 12,
              fontSize: 16,
            }}
            disabled={s}
          >
            {s ? 'Salvando...' : 'Trocar senha e continuar'}
          </button>
        </form>
      </div>
    </div>
  );
}
