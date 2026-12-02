import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
const MENU_ITEMS = [
  {
    path: '/dashboard',
    icon: '📊',
    label: 'Dashboard',
    roles: ['admin', 'gerente', 'caixa', 'vendedor'],
  },
  {
    path: '/produtos',
    icon: '👕',
    label: 'Produtos',
    roles: ['admin', 'gerente', 'caixa', 'vendedor'],
  },
  {
    path: '/categorias',
    icon: '🏷️',
    label: 'Categorias',
    roles: ['admin', 'gerente', 'caixa', 'vendedor'],
  },
  {
    path: '/estoque',
    icon: '📦',
    label: 'Estoque',
    roles: ['admin', 'gerente', 'caixa', 'vendedor'],
    alertKey: 'estoque',
  },
  {
    path: '/clientes',
    icon: '👥',
    label: 'Clientes',
    roles: ['admin', 'gerente', 'caixa', 'vendedor'],
  },
  {
    path: '/trocas',
    icon: '🔄',
    label: 'Trocas',
    roles: ['admin', 'gerente', 'caixa', 'vendedor'],
  },
  {
    path: '/promocoes',
    icon: '💰',
    label: 'Promoções',
    roles: ['admin', 'gerente', 'caixa'],
  },
  {
    key: 'financeiro',
    icon: '💼',
    label: 'Financeiro',
    children: [
      {
        path: '/despesas',
        icon: '💸',
        label: 'Despesas',
        roles: ['admin', 'gerente', 'caixa'],
      },
      {
        path: '/caixa',
        icon: '🏧',
        label: 'Caixa',
        roles: ['admin', 'gerente', 'caixa'],
      },
      {
        path: '/fechamento',
        icon: '🧾',
        label: 'Fechamento',
        roles: ['admin', 'gerente', 'caixa'],
      },
      {
        path: '/controle-caixa',
        icon: '🏦',
        label: 'Controle de Caixa',
        roles: ['admin', 'gerente', 'caixa'],
      },
      {
        path: '/relatorios',
        icon: '📈',
        label: 'Relatórios',
        roles: ['admin', 'gerente'],
      },
    ],
  },
  {
    path: '/usuarios',
    icon: '👤',
    label: 'Usuários',
    roles: ['admin', 'gerente'],
  },
  {
    path: '/configuracoes',
    icon: '⚙️',
    label: 'Configurações',
    roles: ['admin'],
  },
];
const MENU_GROUPS_KEY = 'pdv_menu_groups';
export default function Layout({ children, user, onLogout, onOpenPDV }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const navigate = useNavigate();
  const [estoqueBaixoQtd, setEstoqueBaixoQtd] = useState(0);
  const [gruposAbertos, setGruposAbertos] = useState(() => {
    try {
      const gruposSalvos = localStorage.getItem(MENU_GROUPS_KEY);
      return new Set(gruposSalvos ? JSON.parse(gruposSalvos) : ['financeiro']);
    } catch {
      return new Set(['financeiro']);
    }
  });
  useEffect(() => {
    const carregarAlertas = () => {
      window.api
        .get('/api/relatorios/estoque-minimo')
        .then((itens) => setEstoqueBaixoQtd(itens.filter((item) => item.quantidade <= 0).length))
        .catch(() => {});
    };
    carregarAlertas();
    const intervalo = setInterval(carregarAlertas, 6e4);
    return () => clearInterval(intervalo);
  }, []);
  useEffect(() => {
    for (const grupo of MENU_ITEMS)
      if (grupo.children && grupo.children.some((filho) => filho.path === location.pathname)) {
        setGruposAbertos((anteriores) => {
          if (anteriores.has(grupo.key)) return anteriores;
          const novos = new Set(anteriores);
          novos.add(grupo.key);
          try {
            localStorage.setItem(MENU_GROUPS_KEY, JSON.stringify([...novos]));
          } catch {}
          return novos;
        });
      }
  }, [location.pathname]);
  const alternarGrupo = (chave) => {
    setGruposAbertos((anteriores) => {
      const novos = new Set(anteriores);
      if (novos.has(chave)) {
        novos.delete(chave);
      } else {
        novos.add(chave);
      }
      try {
        localStorage.setItem(MENU_GROUPS_KEY, JSON.stringify([...novos]));
      } catch {}
      return novos;
    });
  };
  const getAlert = (item) => (item.alertKey === 'estoque' && estoqueBaixoQtd > 0 ? estoqueBaixoQtd : 0);
  const podeVer = (item) => !item.roles || item.roles.includes(user.cargo);
  const renderItem = (item, recuo = 0) => {
    const ativo = location.pathname === item.path;
    const alertas = getAlert(item);
    return (
      <Link
        key={item.path}
        to={item.path}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 16px',
          paddingLeft: 16 + recuo,
          color: ativo ? 'var(--accent)' : 'var(--text-primary)',
          textDecoration: 'none',
          background: ativo ? 'rgba(233,69,96,0.1)' : 'transparent',
          borderLeft: ativo ? '3px solid var(--accent)' : '3px solid transparent',
          fontSize: 14,
          transition: 'all 0.2s',
          position: 'relative',
        }}
      >
        <span
          style={{
            fontSize: 18,
            flexShrink: 0,
          }}
        >
          {item.icon}
        </span>
        {sidebarOpen && (
          <span
            style={{
              flex: 1,
            }}
          >
            {item.label}
          </span>
        )}
        {alertas > 0 && (
          <span
            style={{
              background: 'var(--danger)',
              color: 'white',
              borderRadius: 10,
              fontSize: 11,
              fontWeight: 700,
              padding: '1px 6px',
              minWidth: 18,
              textAlign: 'center',
              flexShrink: 0,
            }}
          >
            {alertas}
          </span>
        )}
      </Link>
    );
  };
  const renderAcao = (item) => {
    const acao = {
      pdv: onOpenPDV,
    }[item.actionKey];
    return acao ? (
      <button
        key={`action-${item.actionKey}`}
        type="button"
        onClick={acao}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 16px',
          width: '100%',
          background: 'transparent',
          border: 'none',
          borderLeft: '3px solid transparent',
          color: 'var(--text-primary)',
          fontSize: 14,
          cursor: 'pointer',
          textAlign: 'left',
          fontFamily: 'inherit',
        }}
      >
        <span
          style={{
            fontSize: 18,
            flexShrink: 0,
          }}
        >
          {item.icon}
        </span>
        {sidebarOpen && (
          <span
            style={{
              flex: 1,
            }}
          >
            {item.label}
          </span>
        )}
      </button>
    ) : null;
  };
  const renderGrupo = (grupo) => {
    const filhosVisiveis = grupo.children.filter(podeVer);
    if (filhosVisiveis.length === 0) return null;
    const aberto = gruposAbertos.has(grupo.key);
    const grupoAtivo = filhosVisiveis.some((filho) => filho.path === location.pathname);
    return (
      <div key={grupo.key}>
        <button
          type="button"
          onClick={() => alternarGrupo(grupo.key)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 16px',
            width: '100%',
            background: grupoAtivo ? 'rgba(233,69,96,0.05)' : 'transparent',
            border: 'none',
            borderLeft: '3px solid transparent',
            color: grupoAtivo ? 'var(--accent)' : 'var(--text-primary)',
            fontSize: 14,
            cursor: 'pointer',
            textAlign: 'left',
            fontFamily: 'inherit',
          }}
        >
          <span
            style={{
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            {grupo.icon}
          </span>
          {sidebarOpen && (
            <>
              <span
                style={{
                  flex: 1,
                  fontWeight: 600,
                }}
              >
                {grupo.label}
              </span>
              <span
                style={{
                  fontSize: 12,
                  opacity: 0.6,
                }}
              >
                {aberto ? '▾' : '▸'}
              </span>
            </>
          )}
        </button>
        {aberto && sidebarOpen && <div>{filhosVisiveis.map((filho) => renderItem(filho, 16))}</div>}
      </div>
    );
  };
  return (
    <div
      style={{
        display: 'flex',
        height: '100vh',
        overflow: 'hidden',
      }}
    >
      <aside
        style={{
          width: sidebarOpen ? 220 : 60,
          height: '100vh',
          background: 'var(--bg-secondary)',
          borderRight: '1px solid var(--border)',
          transition: 'width 0.3s',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            padding: 16,
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {sidebarOpen && (
            <span
              style={{
                fontWeight: 700,
                fontSize: 18,
              }}
            >
              PDV
            </span>
          )}
          <button
            className="btn-secondary"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{
              minWidth: 32,
              padding: '4px 8px',
            }}
          >
            {sidebarOpen ? '◀' : '▶'}
          </button>
        </div>
        <nav
          style={{
            flex: 1,
            padding: '8px 0',
            overflowY: 'auto',
          }}
        >
          {MENU_ITEMS.map((item) =>
            item.children
              ? renderGrupo(item)
              : podeVer(item)
                ? item.actionKey
                  ? renderAcao(item)
                  : renderItem(item)
                : null,
          )}
        </nav>
        <div
          style={{
            padding: 12,
            borderTop: '1px solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          {sidebarOpen && (
            <span
              style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
              }}
            >
              {user.nome} ({user.cargo})
            </span>
          )}
          <button
            className="btn-danger"
            onClick={() => {
              onLogout();
              navigate('/');
            }}
            style={{
              fontSize: 13,
            }}
          >
            {sidebarOpen ? 'Sair' : '🚪'}
          </button>
        </div>
      </aside>
      <main
        style={{
          flex: 1,
          padding: 24,
          overflow: 'auto',
        }}
      >
        {children}
      </main>
    </div>
  );
}
