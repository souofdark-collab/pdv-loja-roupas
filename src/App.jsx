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
import Caixa from './pages/Caixa';
import Login from './pages/Login';
import PDV from './pages/PDV';
import Produtos from './pages/Produtos';
import Promocoes from './pages/Promocoes';
import Relatorios from './pages/Relatorios';
import Trocas from './pages/Trocas';
import Usuarios from './pages/Usuarios';
import Vendas from './pages/Vendas';
import { useEscapeKey } from './utils/useEscapeKey';
function applyTheme(tema) {
  const root = document.documentElement.style;
  if (tema.cor_accent) {
    root.setProperty('--accent', tema.cor_accent);
  }
  if (tema.cor_accent_hover) {
    root.setProperty('--accent-hover', tema.cor_accent_hover);
  }
  if (tema.cor_bg) {
    root.setProperty('--bg-primary', tema.cor_bg);
  }
  if (tema.cor_bg_secondary) {
    root.setProperty('--bg-secondary', tema.cor_bg_secondary);
  }
  if (tema.cor_card) {
    root.setProperty('--bg-card', tema.cor_card);
  }
  if (tema.cor_text) {
    root.setProperty('--text-primary', tema.cor_text);
    root.setProperty('--text-secondary', tema.cor_text + 'aa');
  }
  if (tema.cor_border) {
    root.setProperty('--border', tema.cor_border);
  }
  if (tema.cor_btn) {
    root.setProperty('--btn-bg', tema.cor_btn);
  }
  if (tema.cor_btn_border) {
    root.setProperty('--btn-border', tema.cor_btn_border);
  }
  if (tema.cor_btn_text) {
    root.setProperty('--btn-text', tema.cor_btn_text);
  }
  if (tema.cor_hover) {
    root.setProperty('--hover-bg', tema.cor_hover);
  }
  try {
    const chavesTema = [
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
    const temaSalvo = {};
    chavesTema.forEach((chave) => {
      if (tema[chave] != null) {
        temaSalvo[chave] = tema[chave];
      }
    });
    if (Object.keys(temaSalvo).length) {
      localStorage.setItem('pdv_theme', JSON.stringify(temaSalvo));
    }
  } catch {}
}
function loadStoredTheme() {
  try {
    const temaArmazenado = localStorage.getItem('pdv_theme');
    if (temaArmazenado) {
      applyTheme(JSON.parse(temaArmazenado));
    }
  } catch {}
}
export default function App() {
  const [user, setUser] = useState(() => {
    const usuarioSalvo = localStorage.getItem('pdv_user');
    const tokenSalvo = localStorage.getItem('pdv_token');
    if (!usuarioSalvo || !tokenSalvo) return null;
    try {
      return JSON.parse(usuarioSalvo);
    } catch {
      return null;
    }
  });
  const [showModal, setShowModal] = useState(null);
  useEffect(() => {
    loadStoredTheme();
    window.api
      .get('/api/configuracoes')
      .then(applyTheme)
      .catch(() => {});
    const handleTemaAtualizado = (evt) => {
      if (evt.detail) {
        applyTheme(evt.detail);
      }
    };
    window.addEventListener('pdv:theme-updated', handleTemaAtualizado);
    return () => window.removeEventListener('pdv:theme-updated', handleTemaAtualizado);
  }, []);
  useEffect(() => {
    if (user) {
      window.api
        .get('/api/configuracoes')
        .then(applyTheme)
        .catch(() => {});
    }
  }, [user]);
  useEffect(() => {
    if (user) {
      const { token, expira_em, ...usuarioSemToken } = user;
      localStorage.setItem('pdv_user', JSON.stringify(usuarioSemToken));
      if (token) {
        localStorage.setItem('pdv_token', token);
      }
    } else {
      localStorage.removeItem('pdv_user');
      localStorage.removeItem('pdv_token');
    }
  }, [user]);
  useEffect(() => {
    const handleKeyDown = (evt) => {
      if (showModal !== 'pdv') {
        if (evt.key === 'F1') {
          evt.preventDefault();
          openModal('pdv');
        }
        if (evt.key === 'F6') {
          evt.preventDefault();
          openModal('vendas-hoje');
        }
        if (evt.key === 'F7') {
          evt.preventDefault();
          openModal('vendas-semana');
        }
        if (evt.key === 'F8') {
          evt.preventDefault();
          openModal('vendas-mes');
        }
        if (evt.key === 'F9') {
          evt.preventDefault();
          openModal('vendas-geral');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);
  useEffect(() => {
    const handleBeforeUnload = () => {
      try {
        const tokenSalvo = localStorage.getItem('pdv_token');
        if (tokenSalvo) {
          fetch('http://localhost:3001/api/logout', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${tokenSalvo}`,
            },
            keepalive: true,
          }).catch(() => {});
        }
      } catch {}
      localStorage.removeItem('pdv_user');
      localStorage.removeItem('pdv_token');
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);
  const pdvCartRef = useRef([]);
  const [showPDVCloseConfirm, setShowPDVCloseConfirm] = useState(false);
  const openModal = (nomeModal) => {
    if (!showModal) {
      setShowModal(nomeModal);
    }
  };
  const closeModal = () => {
    var elementoAtivo;
    if (!((elementoAtivo = document.activeElement) == null)) {
      elementoAtivo.blur();
    }
    setShowModal(null);
  };
  const handleClosePDV = () => {
    if (pdvCartRef.current.length > 0) {
      setShowPDVCloseConfirm(true);
    } else {
      closeModal();
    }
  };
  useEscapeKey(showModal === 'pdv', handleClosePDV);
  useEscapeKey(showModal && showModal !== 'pdv', closeModal);
  useEscapeKey(showPDVCloseConfirm, () => setShowPDVCloseConfirm(false));
  const handleLogin = (userData) => {
    try {
      if (userData != null && userData.token) {
        localStorage.setItem('pdv_token', userData.token);
      }
      const { token, expira_em, ...usuarioSemToken } = userData || {};
      localStorage.setItem('pdv_user', JSON.stringify(usuarioSemToken));
    } catch {}
    setUser(userData);
  };
  const handleLogout = async () => {
    try {
      await window.api.post('/api/logout', {});
    } catch {}
    setUser(null);
  };
  return user ? (
    user.senha_temporaria === 1 ? (
      <TrocaSenhaObrigatoria
        user={user}
        onTroca={() => {
          setUser(null);
        }}
      />
    ) : (
      <Layout user={user} onLogout={handleLogout} onOpenPDV={() => openModal('pdv')}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard onOpenModal={openModal} />} />
          <Route path="/produtos" element={<Produtos />} />
          <Route path="/categorias" element={<Categorias />} />
          <Route path="/estoque" element={<Estoque />} />
          <Route path="/clientes" element={<Clientes user={user} />} />
          <Route path="/promocoes" element={<Promocoes />} />
          <Route path="/relatorios" element={<Relatorios />} />
          <Route path="/usuarios" element={<Usuarios user={user} />} />
          <Route path="/despesas" element={<Despesas user={user} />} />
          <Route path="/fechamento" element={<FechamentoCaixa user={user} />} />
          <Route path="/caixa" element={<Caixa />} />
          <Route path="/trocas" element={<Trocas user={user} />} />
          <Route path="/backup" element={<Backup user={user} />} />
          <Route path="/auditoria" element={<Auditoria />} />
          <Route path="/controle-caixa" element={<ControleCaixa />} />
          <Route path="/configuracoes" element={<Configuracoes user={user} />} />
        </Routes>
        {showModal === 'pdv' && (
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
                onClick={handleClosePDV}
              >
                Fechar
              </button>
              <PDV
                user={user}
                onClose={closeModal}
                onCartChange={(itensCarrinho) => {
                  pdvCartRef.current = itensCarrinho;
                }}
              />
            </div>
            {showPDVCloseConfirm && (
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
                    <button className="btn-secondary" onClick={() => setShowPDVCloseConfirm(false)}>
                      Cancelar
                    </button>
                    <button
                      className="btn-danger"
                      onClick={() => {
                        setShowPDVCloseConfirm(false);
                        closeModal();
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
        {showModal === 'vendas-geral' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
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
                onClick={closeModal}
              >
                Fechar
              </button>
              <Vendas onClose={closeModal} />
            </div>
          </div>
        )}
        {showModal === 'vendas-hoje' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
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
                onClick={closeModal}
              >
                Fechar
              </button>
              <Vendas periodo="hoje" onClose={closeModal} />
            </div>
          </div>
        )}
        {showModal === 'vendas-semana' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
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
                onClick={closeModal}
              >
                Fechar
              </button>
              <Vendas periodo="semana" onClose={closeModal} />
            </div>
          </div>
        )}
        {showModal === 'vendas-mes' && (
          <div className="modal-overlay">
            <div
              className="modal"
              style={{
                maxWidth: 1200,
                width: '95vw',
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
                onClick={closeModal}
              >
                Fechar
              </button>
              <Vendas periodo="mes" onClose={closeModal} />
            </div>
          </div>
        )}
      </Layout>
    )
  ) : (
    <Login onLogin={handleLogin} />
  );
}
function TrocaSenhaObrigatoria({ user, onTroca }) {
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const handleSubmit = async (evt) => {
    if ((evt.preventDefault(), setErro(''), novaSenha.length < 8)) {
      setErro('A nova senha deve ter pelo menos 8 caracteres.');
      return;
    }
    if (novaSenha !== confirmacao) {
      setErro('A confirmação não confere.');
      return;
    }
    if (novaSenha === senhaAtual) {
      setErro('A nova senha precisa ser diferente da atual.');
      return;
    }
    setSalvando(true);
    try {
      await window.api.post('/api/usuarios/me/trocar-senha', {
        senha_atual: senhaAtual,
        nova_senha: novaSenha,
      });
      onTroca();
    } catch (err) {
      setErro(err?.message || 'Erro ao trocar senha.');
    }
    setSalvando(false);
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
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Senha atual</label>
            <input
              type="password"
              value={senhaAtual}
              onChange={(evt) => setSenhaAtual(evt.target.value)}
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Nova senha</label>
            <input type="password" value={novaSenha} onChange={(evt) => setNovaSenha(evt.target.value)} />
          </div>
          <div className="form-group">
            <label>Confirmar nova senha</label>
            <input type="password" value={confirmacao} onChange={(evt) => setConfirmacao(evt.target.value)} />
          </div>
          {erro && (
            <p
              style={{
                color: 'var(--danger)',
                fontSize: 13,
                marginBottom: 12,
              }}
            >
              {erro}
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
            disabled={salvando}
          >
            {salvando ? 'Salvando...' : 'Trocar senha e continuar'}
          </button>
        </form>
      </div>
    </div>
  );
}
