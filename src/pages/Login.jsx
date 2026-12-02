import { useState } from 'react';
import { parseApiError } from '../utils/errors';

export default function Login({ onLogin }) {
  const [l, f] = useState('');
  const [h, y] = useState('');
  const [p, j] = useState('');
  const [g, m] = useState(false);
  const a = async (s) => {
    s.preventDefault();
    m(true);
    j('');
    try {
      const d = await window.api.post('/api/login', {
        login: l,
        senha: h,
      });
      if (d.error) {
        j(d.error);
      } else {
        onLogin(d);
      }
    } catch (d) {
      const { status, cleanMsg } = parseApiError(d);
      if (status === 401 || /senha|usu[aá]rio/i.test(cleanMsg)) {
        j('Usuário ou senha incorretos');
      } else {
        j(
          status === 429
            ? cleanMsg || 'Muitas tentativas. Aguarde alguns minutos.'
            : cleanMsg && cleanMsg !== 'Failed to fetch'
              ? cleanMsg
              : 'Erro ao conectar com o servidor. Verifique se o aplicativo está rodando corretamente.',
        );
      }
    }
    m(false);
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
          width: 380,
        }}
      >
        <h2
          style={{
            textAlign: 'center',
            marginBottom: 8,
            fontSize: 24,
          }}
        >
          PDV Loja de Roupas
        </h2>
        <p
          style={{
            textAlign: 'center',
            color: 'var(--text-secondary)',
            marginBottom: 24,
            fontSize: 14,
          }}
        >
          Faça login para continuar
        </p>
        <form onSubmit={a}>
          <div className="form-group">
            <label>Usuário</label>
            <input
              type="text"
              value={l}
              onChange={(s) => f(s.target.value)}
              placeholder="Digite seu usuário"
              autoFocus
            />
          </div>
          <div className="form-group">
            <label>Senha</label>
            <input
              type="password"
              value={h}
              onChange={(s) => y(s.target.value)}
              placeholder="Digite sua senha"
              onKeyDown={(s) => s.key === 'Enter' && a(s)}
            />
          </div>
          {p && (
            <p
              style={{
                color: 'var(--danger)',
                fontSize: 13,
                marginBottom: 12,
              }}
            >
              {p}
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
            disabled={g}
          >
            {g ? 'Entrando...' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
