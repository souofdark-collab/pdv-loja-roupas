import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { exportPDF } from '../utils/pdfExport';

export default function Auditoria() {
  const [i, l] = useState([]);
  const [f, h] = useState('');
  const [y, p] = useState(null);
  const { showAlert, modalEl } = useModal();
  useEffect(() => {
    a();
  }, []);
  const m = async () => {
    try {
      const v = await window.api.get('/api/auditoria/verificar');
      p(v);
      showAlert(
        v.ok
          ? `✓ Integridade OK: ${v.total} registros auditados sem violação.`
          : `⚠ Violação detectada! ${v.broken.length} de ${v.total} registros estão corrompidos.`,
      );
    } catch {
      showAlert('Erro ao verificar integridade');
    }
  };
  const a = () => {
    window.api.get('/api/auditoria?limit=500').then(l);
  };
  const s = i.filter((v) => {
    return (
      !f ||
      v.acao?.toLowerCase().includes(f.toLowerCase()) ||
      v.usuario_nome?.toLowerCase().includes(f.toLowerCase()) ||
      v.detalhes?.toLowerCase().includes(f.toLowerCase())
    );
  });
  const d = () => {
    exportPDF({
      title: 'Log de Auditoria',
      filename: `auditoria-${new Date().toISOString().split('T')[0]}.pdf`,
      headers: ['Data/Hora', 'Usuário', 'Ação', 'Detalhes'],
      data: s.map((v) => [new Date(v.criado_em).toLocaleString('pt-BR'), v.usuario_nome, v.acao, v.detalhes]),
      footer: `Total: ${s.length} registros`,
    });
  };
  const u = (v) =>
    v != null && v.includes('Cancelamento')
      ? 'var(--danger)'
      : v != null && v.includes('Abertura')
        ? 'var(--success)'
        : v != null && v.includes('Fechamento')
          ? 'var(--warning)'
          : v != null && v.includes('Preço')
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
            value={f}
            onChange={(v) => h(v.target.value)}
            style={{
              width: 220,
            }}
          />
          <button className="btn-secondary" onClick={d}>
            Exportar PDF
          </button>
          <button className="btn-secondary" onClick={m}>
            Verificar Integridade
          </button>
          <button className="btn-secondary" onClick={a}>
            Atualizar
          </button>
        </div>
      </div>
      {y && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            background: y.ok ? 'rgba(0,200,100,0.1)' : 'rgba(200,0,0,0.1)',
          }}
        >
          <strong>{y.ok ? '✓ Log íntegro' : '⚠ Log corrompido'}</strong>
          <span
            style={{
              marginLeft: 12,
              fontSize: 13,
            }}
          >
            {y.total} registros • {y.broken.length} violações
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
              {s.map((v) => (
                <tr key={v.id}>
                  <td
                    style={{
                      whiteSpace: 'nowrap',
                      fontSize: 12,
                    }}
                  >
                    {new Date(v.criado_em).toLocaleString('pt-BR')}
                  </td>
                  <td>{v.usuario_nome}</td>
                  <td>
                    <span
                      style={{
                        fontWeight: 600,
                        color: u(v.acao),
                      }}
                    >
                      {v.acao}
                    </span>
                  </td>
                  <td
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {v.detalhes}
                  </td>
                </tr>
              ))}
              {s.length === 0 && (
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
          {s.length} registros
        </p>
      </div>
      {modalEl}
    </div>
  );
}
