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
  const y = useLocation();
  const [p, j] = useState(true);
  const g = useNavigate();
  const [m, a] = useState(0);
  const [s, d] = useState(() => {
    try {
      const A = localStorage.getItem(MENU_GROUPS_KEY);
      return new Set(A ? JSON.parse(A) : ['financeiro']);
    } catch {
      return new Set(['financeiro']);
    }
  });
  useEffect(() => {
    const A = () => {
      window.api
        .get('/api/relatorios/estoque-minimo')
        .then((ee) => a(ee.filter((J) => J.quantidade <= 0).length))
        .catch(() => {});
    };
    A();
    const $ = setInterval(A, 6e4);
    return () => clearInterval($);
  }, []);
  useEffect(() => {
    for (const A of MENU_ITEMS)
      if (A.children && A.children.some(($) => $.path === y.pathname)) {
        d(($) => {
          if ($.has(A.key)) return $;
          const ee = new Set($);
          ee.add(A.key);
          try {
            localStorage.setItem(MENU_GROUPS_KEY, JSON.stringify([...ee]));
          } catch {}
          return ee;
        });
      }
  }, [y.pathname]);
  const u = (A) => {
    d(($) => {
      const ee = new Set($);
      if (ee.has(A)) {
        ee.delete(A);
      } else {
        ee.add(A);
      }
      try {
        localStorage.setItem(MENU_GROUPS_KEY, JSON.stringify([...ee]));
      } catch {}
      return ee;
    });
  };
  const v = (A) => (A.alertKey === 'estoque' && m > 0 ? m : 0);
  const w = (A) => !A.roles || A.roles.includes(user.cargo);
  const _ = (A, $ = 0) => {
    const ee = y.pathname === A.path;
    const J = v(A);
    return (
      <Link
        key={A.path}
        to={A.path}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '10px 16px',
          paddingLeft: 16 + $,
          color: ee ? 'var(--accent)' : 'var(--text-primary)',
          textDecoration: 'none',
          background: ee ? 'rgba(233,69,96,0.1)' : 'transparent',
          borderLeft: ee ? '3px solid var(--accent)' : '3px solid transparent',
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
          {A.icon}
        </span>
        {p && (
          <span
            style={{
              flex: 1,
            }}
          >
            {A.label}
          </span>
        )}
        {J > 0 && (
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
            {J}
          </span>
        )}
      </Link>
    );
  };
  const P = (A) => {
    const ee = {
      pdv: onOpenPDV,
    }[A.actionKey];
    return ee ? (
      <button
        key={`action-${A.actionKey}`}
        type="button"
        onClick={ee}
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
          {A.icon}
        </span>
        {p && (
          <span
            style={{
              flex: 1,
            }}
          >
            {A.label}
          </span>
        )}
      </button>
    ) : null;
  };
  const k = (A) => {
    const $ = A.children.filter(w);
    if ($.length === 0) return null;
    const ee = s.has(A.key);
    const J = $.some((z) => z.path === y.pathname);
    return (
      <div key={A.key}>
        <button
          type="button"
          onClick={() => u(A.key)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '10px 16px',
            width: '100%',
            background: J ? 'rgba(233,69,96,0.05)' : 'transparent',
            border: 'none',
            borderLeft: '3px solid transparent',
            color: J ? 'var(--accent)' : 'var(--text-primary)',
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
            {A.icon}
          </span>
          {p && (
            <>
              <span
                style={{
                  flex: 1,
                  fontWeight: 600,
                }}
              >
                {A.label}
              </span>
              <span
                style={{
                  fontSize: 12,
                  opacity: 0.6,
                }}
              >
                {ee ? '▾' : '▸'}
              </span>
            </>
          )}
        </button>
        {ee && p && <div>{$.map((z) => _(z, 16))}</div>}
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
          width: p ? 220 : 60,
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
          {p && (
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
            onClick={() => j(!p)}
            style={{
              minWidth: 32,
              padding: '4px 8px',
            }}
          >
            {p ? '◀' : '▶'}
          </button>
        </div>
        <nav
          style={{
            flex: 1,
            padding: '8px 0',
            overflowY: 'auto',
          }}
        >
          {MENU_ITEMS.map((A) => (A.children ? k(A) : w(A) ? (A.actionKey ? P(A) : _(A)) : null))}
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
          {p && (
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
              g('/');
            }}
            style={{
              fontSize: 13,
            }}
          >
            {p ? 'Sair' : '🚪'}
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
