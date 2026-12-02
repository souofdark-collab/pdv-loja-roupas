import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { getStoredUser } from '../utils/session';
import { useEscapeKey } from '../utils/useEscapeKey';

export default function Categorias() {
  const i = getStoredUser()?.cargo === 'vendedor';
  const [l, f] = useState([]);
  const [h, y] = useState(false);
  const [p, j] = useState(null);
  const [g, m] = useState({
    nome: '',
    descricao: '',
  });
  const { askConfirm, showAlert, withLoading, modalEl } = useModal();
  useEscapeKey(h, () => {
    y(false);
    j(null);
  });
  useEffect(() => {
    v();
  }, []);
  const v = () => {
    window.api.get('/api/categorias').then(f);
  };
  const w = (A = null) => {
    if (A) {
      j(A.id);
      m({
        nome: A.nome,
        descricao: A.descricao || '',
      });
    } else {
      j(null);
      m({
        nome: '',
        descricao: '',
      });
    }
    y(true);
  };
  const _ = async (A) => {
    A.preventDefault();
    try {
      await withLoading('Salvando categoria...', () =>
        p ? window.api.put(`/api/categorias/${p}`, g) : window.api.post('/api/categorias', g),
      );
      m({
        nome: '',
        descricao: '',
      });
      y(false);
      j(null);
      v();
    } catch ($) {
      const ee = getErrorMessage($);
      showAlert(ee, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const P = async (A) => {
    askConfirm('Excluir esta categoria?', async () => {
      try {
        await window.api.delete(`/api/categorias/${A}`);
        v();
      } catch ($) {
        const ee = getErrorMessage($);
        showAlert(ee, {
          title: 'Erro ao excluir',
          danger: true,
        });
      }
    });
  };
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
        <h1>Categorias</h1>
        {!i && (
          <button className="btn-primary" onClick={() => w()}>
            + Nova Categoria
          </button>
        )}
      </div>
      {h && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(A) => A.stopPropagation()}
            style={{
              maxWidth: 560,
              width: '92vw',
              maxHeight: '88vh',
              overflowY: 'auto',
            }}
          >
            <h3
              style={{
                marginBottom: 16,
              }}
            >
              {p ? 'Editar Categoria' : 'Nova Categoria'}
            </h3>
            <form onSubmit={_}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Nome *</label>
                  <input
                    value={g.nome}
                    onChange={(A) =>
                      m({
                        ...g,
                        nome: A.target.value,
                      })
                    }
                    required
                    autoFocus
                  />
                </div>
                <div
                  className="form-group"
                  style={{
                    flex: 3,
                  }}
                >
                  <label>Descrição</label>
                  <input
                    value={g.descricao}
                    onChange={(A) =>
                      m({
                        ...g,
                        descricao: A.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  justifyContent: 'flex-end',
                  marginTop: 8,
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    y(false);
                    j(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {p ? 'Atualizar' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="card">
        <div
          style={{
            maxHeight: 480,
            overflowY: 'auto',
          }}
        >
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Descrição</th>
                {!i && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {l.map((A) => (
                <tr key={A.id}>
                  <td>{A.nome}</td>
                  <td>{A.descricao || '-'}</td>
                  {!i && (
                    <td
                      style={{
                        display: 'flex',
                        gap: 4,
                      }}
                    >
                      <button
                        className="btn-warning"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => w(A)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => P(A.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {l.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              Nenhuma categoria
            </p>
          )}
        </div>
      </div>
      {modalEl}
    </div>
  );
}
