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
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [backupData, setBackupData] = useState(null);
  const [fileSelected, setFileSelected] = useState(null);
  const [tablesInfo, setTablesInfo] = useState([]);
  const [wipeModal, setWipeModal] = useState(false);
  const [wipeLogin, setWipeLogin] = useState('');
  const [wipeSenha, setWipeSenha] = useState('');
  const [wipeErro, setWipeErro] = useState('');
  const [pastaBackup, setPastaBackup] = useState('');
  const { askConfirm, withLoading, modalEl } = useModal();
  useEscapeKey(wipeModal, () => {
    setWipeModal(false);
    setWipeErro('');
    setWipeLogin('');
    setWipeSenha('');
  });
  useEffect(() => {
    loadTablesInfo();
    window.api
      .get('/api/configuracoes')
      .then((config) => {
        if (config && config.backup_pasta_drive) {
          setPastaBackup(config.backup_pasta_drive);
        }
      })
      .catch(() => {});
  }, []);
  const loadTablesInfo = () => {
    window.api
      .get('/api/backup/export')
      .then((res) => {
        setTablesInfo(
          BACKUP_TABELAS.map((tabela) => ({
            name: tabela,
            count: (res.data[tabela] || []).length,
          })),
        );
      })
      .catch(() => {});
  };
  const escolherPasta = async () => {
    var electronApi;
    if (!((electronApi = window.electron) != null && electronApi.pickFolder)) {
      setStatus('Seleção de pasta indisponível (rode pelo app desktop).');
      return;
    }
    try {
      const resultado = await window.electron.pickFolder();
      if (resultado.canceled || !resultado.path) return;
      setPastaBackup(resultado.path);
      await window.api.put('/api/configuracoes', {
        backup_pasta_drive: resultado.path,
      });
      setStatus('Pasta de backup definida: ' + resultado.path);
    } catch (err) {
      setStatus('Erro ao definir pasta: ' + (err?.message || ''));
    }
  };
  const salvarNaPasta = async () => {
    var electronApi;
    if (!pastaBackup) {
      setStatus('Escolha uma pasta de backup primeiro.');
      return;
    }
    if (!((electronApi = window.electron) != null && electronApi.saveBackupToFolder)) {
      setStatus('Gravação em pasta indisponível (rode pelo app desktop).');
      return;
    }
    setLoading(true);
    setStatus('Gerando backup para o Google Drive...');
    try {
      const resultado = await withLoading('Salvando backup na pasta do Drive...', async () => {
        const dados = await window.api.get('/api/backup/export');
        const agora = new Date();
        const doisDigitos = (numero) => String(numero).padStart(2, '0');
        const nomeArquivo = `pdv-backup-${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}_${doisDigitos(agora.getHours())}-${doisDigitos(agora.getMinutes())}.json`;
        return window.electron.saveBackupToFolder(pastaBackup, nomeArquivo, JSON.stringify(dados, null, 2));
      });
      if (resultado.success) {
        setStatus('Backup salvo na pasta do Drive: ' + resultado.path);
      } else {
        setStatus('Erro ao salvar na pasta: ' + (resultado.error || 'desconhecido'));
      }
    } catch (err) {
      setStatus('Erro ao gerar backup: ' + (err?.message || ''));
    }
    setLoading(false);
  };
  const handleExport = async () => {
    setLoading(true);
    setStatus('Exportando dados...');
    try {
      const dados = await withLoading('Exportando backup...', () => window.api.get('/api/backup/export'));
      const blob = new Blob([JSON.stringify(dados, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pdv-backup-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      setStatus('Backup exportado com sucesso!');
    } catch (err) {
      setStatus('Erro ao exportar backup: ' + err.message);
    }
    setLoading(false);
  };
  const handleImport = async (evt) => {
    if ((evt.preventDefault(), !fileSelected)) {
      setStatus('Selecione um arquivo de backup');
      return;
    }
    askConfirm(
      'ATENÇÃO: Isso irá substituir TODOS os dados atuais pelos dados do backup. Deseja continuar?',
      async () => {
        setLoading(true);
        setStatus('Importando backup...');
        try {
          const texto = await fileSelected.text();
          const backup = JSON.parse(texto);
          if (!backup.data) {
            setStatus('Arquivo de backup inválido');
            setLoading(false);
            return;
          }
          await withLoading('Restaurando backup...', () =>
            window.api.post('/api/backup/restore', {
              data: backup.data,
              integrity: backup.integrity,
            }),
          );
          setStatus('Backup restaurado com sucesso! Recarregando...');
          setTimeout(() => window.location.reload(), 2e3);
        } catch (err) {
          setStatus('Erro ao importar: ' + err.message);
        }
        setLoading(false);
      },
    );
  };
  const handleWipe = async () => {
    if ((setWipeErro(''), !wipeLogin.trim() || !wipeSenha)) {
      setWipeErro('Preencha login e senha.');
      return;
    }
    try {
      setLoading(true);
      const res = await withLoading('Limpando banco de dados...', () =>
        window.api.post('/api/backup/wipe', {
          login: wipeLogin.trim(),
          senha: wipeSenha,
        }),
      );
      if (res && res.success) {
        setWipeModal(false);
        setWipeLogin('');
        setWipeSenha('');
        setStatus('Banco de dados limpo com sucesso! Recarregando...');
        setTimeout(() => window.location.reload(), 2e3);
      }
    } catch (err) {
      setWipeErro(err?.message || 'Erro ao limpar banco de dados.');
    }
    setLoading(false);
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
      {wipeModal && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
                value={wipeLogin}
                onChange={(evt) => {
                  setWipeLogin(evt.target.value);
                  setWipeErro('');
                }}
                autoFocus
                placeholder="ex: admin"
              />
            </div>
            <div className="form-group">
              <label>Senha</label>
              <input
                type="password"
                value={wipeSenha}
                onChange={(evt) => {
                  setWipeSenha(evt.target.value);
                  setWipeErro('');
                }}
                onKeyDown={(evt) => evt.key === 'Enter' && handleWipe()}
                placeholder="Senha"
              />
              {wipeErro && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 12,
                    marginTop: 4,
                  }}
                >
                  {wipeErro}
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
                  setWipeModal(false);
                  setWipeErro('');
                  setWipeLogin('');
                  setWipeSenha('');
                }}
              >
                Cancelar
              </button>
              <button
                className="btn-danger"
                style={{
                  flex: 1,
                }}
                onClick={handleWipe}
                disabled={loading}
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
            onClick={handleExport}
            disabled={loading}
            style={{
              width: '100%',
            }}
          >
            {loading ? 'Exportando...' : 'Exportar Backup'}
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
          <form onSubmit={handleImport}>
            <input
              type="file"
              accept=".json"
              onChange={(evt) => setFileSelected(evt.target.files[0])}
              style={{
                marginBottom: 12,
                fontSize: 13,
              }}
            />
            <button
              type="submit"
              className="btn-warning"
              disabled={loading || !fileSelected}
              style={{
                width: '100%',
              }}
            >
              {loading ? 'Restaurando...' : 'Restaurar Backup'}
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
          <button className="btn-secondary" onClick={escolherPasta} disabled={loading}>
            Escolher pasta
          </button>
          <span
            style={{
              fontSize: 13,
              color: pastaBackup ? 'var(--text-primary)' : 'var(--text-secondary)',
              wordBreak: 'break-all',
            }}
          >
            {pastaBackup || 'Nenhuma pasta definida'}
          </span>
        </div>
        <button
          className="btn-primary"
          onClick={salvarNaPasta}
          disabled={loading || !pastaBackup}
          style={{
            width: '100%',
          }}
        >
          {loading ? 'Salvando...' : 'Salvar backup na pasta'}
        </button>
      </div>
      {status && (
        <div
          className="card"
          style={{
            marginBottom: 16,
          }}
        >
          <p
            style={{
              color: status.includes('sucesso')
                ? 'var(--success)'
                : status.includes('Erro')
                  ? 'var(--danger)'
                  : 'var(--accent)',
            }}
          >
            {status}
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
          onClick={() => setWipeModal(true)}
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
            {tablesInfo.map((tabela) => (
              <tr key={tabela.name}>
                <td>{tabela.name.replace('_', ' ').replace(/\b\w/g, (letra) => letra.toUpperCase())}</td>
                <td>{tabela.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
