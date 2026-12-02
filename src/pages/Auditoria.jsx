import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { exportPDF } from '../utils/pdfExport';
export default function Auditoria() {
  const [logs, setLogs] = useState([]);
  const [filtro, setFiltro] = useState('');
  const [verificacao, setVerificacao] = useState(null);
  const { showAlert, modalEl } = useModal();
  useEffect(() => {
    loadData();
  }, []);
  const verificarIntegridade = async () => {
    try {
      const res = await window.api.get('/api/auditoria/verificar');
      setVerificacao(res);
      showAlert(
        res.ok
          ? `✓ Integridade OK: ${res.total} registros auditados sem violação.`
          : `⚠ Violação detectada! ${res.broken.length} de ${res.total} registros estão corrompidos.`,
      );
    } catch {
      showAlert('Erro ao verificar integridade');
    }
  };
  const loadData = () => {
    window.api.get('/api/auditoria?limit=500').then(setLogs);
  };
  const filtered = logs.filter((log) => {
    return (
      !filtro ||
      log.acao?.toLowerCase().includes(filtro.toLowerCase()) ||
      log.usuario_nome?.toLowerCase().includes(filtro.toLowerCase()) ||
      log.detalhes?.toLowerCase().includes(filtro.toLowerCase())
    );
  });
  const exportToPDF = () => {
    exportPDF({
      title: 'Log de Auditoria',
      filename: `auditoria-${new Date().toISOString().split('T')[0]}.pdf`,
      headers: ['Data/Hora', 'Usuário', 'Ação', 'Detalhes'],
      data: filtered.map((log) => [
        new Date(log.criado_em).toLocaleString('pt-BR'),
        log.usuario_nome,
        log.acao,
        log.detalhes,
      ]),
      footer: `Total: ${filtered.length} registros`,
    });
  };
  const acaoColor = (acao) =>
    acao != null && acao.includes('Cancelamento')
      ? 'var(--danger)'
      : acao != null && acao.includes('Abertura')
        ? 'var(--success)'
        : acao != null && acao.includes('Fechamento')
          ? 'var(--warning)'
          : acao != null && acao.includes('Preço')
            ? 'var(--accent)'
            : 'var(--text-primary)';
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
        <h1>Log de Auditoria</h1>
        <div
          style={{
            display: 'flex',
            gap: 8,
          }}
        >
          <input
            placeholder="Filtrar..."
            value={filtro}
            onChange={(evt) => setFiltro(evt.target.value)}
            style={{
              width: 220,
            }}
          />
          <button className="btn-secondary" onClick={exportToPDF}>
            Exportar PDF
          </button>
          <button className="btn-secondary" onClick={verificarIntegridade}>
            Verificar Integridade
          </button>
          <button className="btn-secondary" onClick={loadData}>
            Atualizar
          </button>
        </div>
      </div>
      {verificacao && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            background: verificacao.ok ? 'rgba(0,200,100,0.1)' : 'rgba(200,0,0,0.1)',
          }}
        >
          <strong>{verificacao.ok ? '✓ Log íntegro' : '⚠ Log corrompido'}</strong>
          <span
            style={{
              marginLeft: 12,
              fontSize: 13,
            }}
          >
            {verificacao.total} registros • {verificacao.broken.length} violações
          </span>
        </div>
      )}
      <div className="card">
        <div
          style={{
            maxHeight: '70vh',
            overflow: 'auto',
          }}
        >
          <table>
            <thead>
              <tr>
                <th>Data/Hora</th>
                <th>Usuário</th>
                <th>Ação</th>
                <th>Detalhes</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((log) => (
                <tr key={log.id}>
                  <td
                    style={{
                      whiteSpace: 'nowrap',
                      fontSize: 12,
                    }}
                  >
                    {new Date(log.criado_em).toLocaleString('pt-BR')}
                  </td>
                  <td>{log.usuario_nome}</td>
                  <td>
                    <span
                      style={{
                        fontWeight: 600,
                        color: acaoColor(log.acao),
                      }}
                    >
                      {log.acao}
                    </span>
                  </td>
                  <td
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {log.detalhes}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      textAlign: 'center',
                      padding: 20,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    Nenhum registro encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p
          style={{
            fontSize: 12,
            color: 'var(--text-secondary)',
            marginTop: 8,
          }}
        >
          {filtered.length} registros
        </p>
      </div>
      {modalEl}
    </div>
  );
}
