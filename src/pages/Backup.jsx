import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { useEscapeKey } from '../utils/useEscapeKey';

const BACKUP_TABELAS = [
  'usuarios',
  'clientes',
  'categorias',
  'produtos',
  'estoque',
  'estoque_movimentacoes',
  'vendas',
  'venda_itens',
  'promocoes',
  'promocoes_regras',
  'despesas_categorias',
  'despesas',
  'configuracoes',
  'formas_pagamento',
  'trocas',
  'historico_precos',
  'log_acoes',
  'abertura_caixa',
];

export default function Backup({ user }) {
  const [l, f] = useState(false);
  const [h, y] = useState('');
  const [p, j] = useState(null);
  const [g, m] = useState(null);
  const [a, s] = useState([]);
  const [d, u] = useState(false);
  const [v, w] = useState('');
  const [_, P] = useState('');
  const [k, A] = useState('');
  const [$, ee] = useState('');
  const { askConfirm, withLoading, modalEl } = useModal();
  useEscapeKey(d, () => {
    u(false);
    A('');
    w('');
    P('');
  });
  useEffect(() => {
    q();
    window.api
      .get('/api/configuracoes')
      .then((oe) => {
        if (oe && oe.backup_pasta_drive) {
          ee(oe.backup_pasta_drive);
        }
      })
      .catch(() => {});
  }, []);
  const q = () => {
    window.api
      .get('/api/backup/export')
      .then((oe) => {
        s(
          BACKUP_TABELAS.map((X) => ({
            name: X,
            count: (oe.data[X] || []).length,
          })),
        );
      })
      .catch(() => {});
  };
  const S = async () => {
    var oe;
    if (!((oe = window.electron) != null && oe.pickFolder)) {
      y('Seleção de pasta indisponível (rode pelo app desktop).');
      return;
    }
    try {
      const X = await window.electron.pickFolder();
      if (X.canceled || !X.path) return;
      ee(X.path);
      await window.api.put('/api/configuracoes', {
        backup_pasta_drive: X.path,
      });
      y('Pasta de backup definida: ' + X.path);
    } catch (X) {
      y('Erro ao definir pasta: ' + (X?.message || ''));
    }
  };
  const E = async () => {
    var oe;
    if (!$) {
      y('Escolha uma pasta de backup primeiro.');
      return;
    }
    if (!((oe = window.electron) != null && oe.saveBackupToFolder)) {
      y('Gravação em pasta indisponível (rode pelo app desktop).');
      return;
    }
    f(true);
    y('Gerando backup para o Google Drive...');
    try {
      const X = await withLoading('Salvando backup na pasta do Drive...', async () => {
        const fe = await window.api.get('/api/backup/export');
        const ie = new Date();
        const K = (ce) => String(ce).padStart(2, '0');
        const V = `pdv-backup-${ie.getFullYear()}-${K(ie.getMonth() + 1)}-${K(ie.getDate())}_${K(ie.getHours())}-${K(ie.getMinutes())}.json`;
        return window.electron.saveBackupToFolder($, V, JSON.stringify(fe, null, 2));
      });
      if (X.success) {
        y('Backup salvo na pasta do Drive: ' + X.path);
      } else {
        y('Erro ao salvar na pasta: ' + (X.error || 'desconhecido'));
      }
    } catch (X) {
      y('Erro ao gerar backup: ' + (X?.message || ''));
    }
    f(false);
  };
  const I = async () => {
    f(true);
    y('Exportando dados...');
    try {
      const oe = await withLoading('Exportando backup...', () => window.api.get('/api/backup/export'));
      const X = new Blob([JSON.stringify(oe, null, 2)], {
        type: 'application/json',
      });
      const fe = URL.createObjectURL(X);
      const ie = document.createElement('a');
      ie.href = fe;
      ie.download = `pdv-backup-${new Date().toISOString().split('T')[0]}.json`;
      ie.click();
      URL.revokeObjectURL(fe);
      y('Backup exportado com sucesso!');
    } catch (oe) {
      y('Erro ao exportar backup: ' + oe.message);
    }
    f(false);
  };
  const G = async (oe) => {
    if ((oe.preventDefault(), !g)) {
      y('Selecione um arquivo de backup');
      return;
    }
    askConfirm(
      'ATENÇÃO: Isso irá substituir TODOS os dados atuais pelos dados do backup. Deseja continuar?',
      async () => {
        f(true);
        y('Importando backup...');
        try {
          const X = await g.text();
          const fe = JSON.parse(X);
          if (!fe.data) {
            y('Arquivo de backup inválido');
            f(false);
            return;
          }
          await withLoading('Restaurando backup...', () =>
            window.api.post('/api/backup/restore', {
              data: fe.data,
              integrity: fe.integrity,
            }),
          );
          y('Backup restaurado com sucesso! Recarregando...');
          setTimeout(() => window.location.reload(), 2e3);
        } catch (X) {
          y('Erro ao importar: ' + X.message);
        }
        f(false);
      },
    );
  };
  const te = async () => {
    if ((A(''), !v.trim() || !_)) {
      A('Preencha login e senha.');
      return;
    }
    try {
      f(true);
      const oe = await withLoading('Limpando banco de dados...', () =>
        window.api.post('/api/backup/wipe', {
          login: v.trim(),
          senha: _,
        }),
      );
      if (oe && oe.success) {
        u(false);
        w('');
        P('');
        y('Banco de dados limpo com sucesso! Recarregando...');
        setTimeout(() => window.location.reload(), 2e3);
      }
    } catch (oe) {
      A(oe?.message || 'Erro ao limpar banco de dados.');
    }
    f(false);
  };
  return (
    <div>
      <h1
        style={{
          marginBottom: 24,
        }}
      >
        Backup e Restauração
      </h1>
      {d && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(oe) => oe.stopPropagation()}
            style={{
              maxWidth: 420,
            }}
          >
            <h3
              style={{
                marginBottom: 12,
                color: 'var(--danger)',
              }}
            >
              Limpar Banco de Dados
            </h3>
            <p
              style={{
                fontSize: 14,
                color: 'var(--text-secondary)',
                marginBottom: 16,
              }}
            >
              Esta ação é <strong>irreversível</strong> e apagará todos os dados (vendas, produtos, clientes,
              etc.).
              <br />
              Apenas o administrador principal do sistema pode realizar esta ação.
            </p>
            <div className="form-group">
              <label>Login do Administrador Principal</label>
              <input
                value={v}
                onChange={(oe) => {
                  w(oe.target.value);
                  A('');
                }}
                autoFocus
                placeholder="ex: admin"
              />
            </div>
            <div className="form-group">
              <label>Senha</label>
              <input
                type="password"
                value={_}
                onChange={(oe) => {
                  P(oe.target.value);
                  A('');
                }}
                onKeyDown={(oe) => oe.key === 'Enter' && te()}
                placeholder="Senha"
              />
              {k && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {k}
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
                  u(false);
                  A('');
                  w('');
                  P('');
                }}
              >
                Cancelar
              </button>
              <button
                className="btn-danger"
                style={{
                  flex: 1,
                }}
                onClick={te}
                disabled={l}
              >
                Confirmar Limpeza
              </button>
            </div>
          </div>
        </div>
      )}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 16,
          marginBottom: 24,
        }}
      >
        <div className="card">
          <h3
            style={{
              marginBottom: 12,
            }}
          >
            Exportar Backup
          </h3>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
              marginBottom: 16,
            }}
          >
            Exporte todos os dados do sistema em um arquivo JSON para backup.
          </p>
          <button
            className="btn-primary"
            onClick={I}
            disabled={l}
            style={{
              width: '100%',
            }}
          >
            {l ? 'Exportando...' : 'Exportar Backup'}
          </button>
        </div>
        <div className="card">
          <h3
            style={{
              marginBottom: 12,
            }}
          >
            Restaurar Backup
          </h3>
          <p
            style={{
              fontSize: 14,
              color: 'var(--text-secondary)',
              marginBottom: 16,
            }}
          >
            Restaure os dados a partir de um arquivo de backup JSON exportado anteriormente.
          </p>
          <form onSubmit={G}>
            <input
              type="file"
              accept=".json"
              onChange={(oe) => m(oe.target.files[0])}
              style={{
                marginBottom: 12,
                fontSize: 13,
              }}
            />
            <button
              type="submit"
              className="btn-warning"
              disabled={l || !g}
              style={{
                width: '100%',
              }}
            >
              {l ? 'Restaurando...' : 'Restaurar Backup'}
            </button>
          </form>
        </div>
      </div>
      <div
        className="card"
        style={{
          marginBottom: 24,
        }}
      >
        <h3
          style={{
            marginBottom: 12,
          }}
        >
          Backup para Google Drive
        </h3>
        <p
          style={{
            fontSize: 14,
            color: 'var(--text-secondary)',
            marginBottom: 16,
          }}
        >
          Escolha uma pasta sincronizada pelo Google Drive Desktop (ex:{' '}
          <code>{'G:\\Meu Drive\\Backups PDV'}</code>). O backup é gravado nela e o Drive envia para a nuvem
          automaticamente.
        </p>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            marginBottom: 12,
            flexWrap: 'wrap',
          }}
        >
          <button className="btn-secondary" onClick={S} disabled={l}>
            Escolher pasta
          </button>
          <span
            style={{
              fontSize: 13,
              color: $ ? 'var(--text-primary)' : 'var(--text-secondary)',
              wordBreak: 'break-all',
            }}
          >
            {$ || 'Nenhuma pasta definida'}
          </span>
        </div>
        <button
          className="btn-primary"
          onClick={E}
          disabled={l || !$}
          style={{
            width: '100%',
          }}
        >
          {l ? 'Salvando...' : 'Salvar backup na pasta'}
        </button>
      </div>
      {h && (
        <div
          className="card"
          style={{
            marginBottom: 16,
          }}
        >
          <p
            style={{
              color: h.includes('sucesso')
                ? 'var(--success)'
                : h.includes('Erro')
                  ? 'var(--danger)'
                  : 'var(--accent)',
            }}
          >
            {h}
          </p>
        </div>
      )}
      <div
        className="card"
        style={{
          marginBottom: 24,
          border: '1px solid var(--danger)',
        }}
      >
        <h3
          style={{
            marginBottom: 8,
            color: 'var(--danger)',
          }}
        >
          Zona de Perigo
        </h3>
        <p
          style={{
            fontSize: 14,
            color: 'var(--text-secondary)',
            marginBottom: 16,
          }}
        >
          Limpa todos os dados do sistema. Esta ação não pode ser desfeita. Apenas o administrador principal
          pode executar.
        </p>
        <button
          className="btn-danger"
          onClick={() => u(true)}
          style={{
            width: '100%',
          }}
        >
          Limpar Banco de Dados
        </button>
      </div>
      {modalEl}
      <div className="card">
        <h3
          style={{
            marginBottom: 12,
          }}
        >
          Dados do Sistema
        </h3>
        <table>
          <thead>
            <tr>
              <th>Tabela</th>
              <th>Registros</th>
            </tr>
          </thead>
          <tbody>
            {a.map((oe) => (
              <tr key={oe.name}>
                <td>{oe.name.replace('_', ' ').replace(/\b\w/g, (X) => X.toUpperCase())}</td>
                <td>{oe.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
