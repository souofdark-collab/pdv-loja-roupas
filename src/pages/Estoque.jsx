import JsBarcode from 'jsbarcode';
import { useEffect, useRef, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';
import { escapeHtml } from '../utils/escapeHtml';
import { fuzzyMatch } from '../utils/fuzzySearch';
import { exportPDF } from '../utils/pdfExport';
import { getStoredUser } from '../utils/session';
import { useEscapeKey } from '../utils/useEscapeKey';

const TAMANHOS_ESTOQUE = ['PP', 'P', 'M', 'G', 'GG', 'XG', 'XXG', '36', '38', '40', '42', '44', '46'];

const DEFAULT_ETIQUETA_CONFIG = {
  largura: 50,
  altura: 30,
  margem: 1.2,
  barcodeAltura: 10,
  modelo: 'completo',
  colunas: 1,
  gapColuna: 0,
};

const parseEtiquetaConfig = (i = {}) => {
  try {
    const l = JSON.parse(i.etiqueta_config || '{}');
    const f = (h, y) => {
      const p = Number(h);
      return Number.isFinite(p) ? p : y;
    };
    return {
      largura: f(l.largura, DEFAULT_ETIQUETA_CONFIG.largura),
      altura: f(l.altura, DEFAULT_ETIQUETA_CONFIG.altura),
      margem: f(l.margem, DEFAULT_ETIQUETA_CONFIG.margem),
      barcodeAltura: f(l.barcodeAltura, DEFAULT_ETIQUETA_CONFIG.barcodeAltura),
      modelo: l.modelo || DEFAULT_ETIQUETA_CONFIG.modelo,
      colunas: Math.max(1, Math.min(6, Math.round(f(l.colunas, DEFAULT_ETIQUETA_CONFIG.colunas)))),
      gapColuna: Math.max(0, f(l.gapColuna, DEFAULT_ETIQUETA_CONFIG.gapColuna)),
    };
  } catch {
    return DEFAULT_ETIQUETA_CONFIG;
  }
};

const fixSvgViewBox = (i, l) => {
  const f = parseFloat(i.getAttribute('width')) || 100;
  const h = parseFloat(i.getAttribute('height')) || l;
  i.setAttribute('viewBox', `0 0 ${f} ${h}`);
};

const barcodeSvg = (i, l) => {
  if (!i) return '';
  const f = Math.max(24, Math.round(Number(l || 10) * 3.4));
  const h = {
    width: 1.25,
    height: f,
    displayValue: false,
    margin: 0,
  };
  try {
    const y = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(y, i, {
      ...h,
      format: /^\d{13}$/.test(i) ? 'EAN13' : 'CODE128',
    });
    fixSvgViewBox(y, f);
    return y.outerHTML;
  } catch {
    try {
      const y = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      JsBarcode(y, i, {
        ...h,
        format: 'CODE128',
      });
      fixSvgViewBox(y, f);
      return y.outerHTML;
    } catch {
      return '';
    }
  }
};

function formatPrecoEtiqueta(i) {
  const l = Number(i) || 0;
  return l <= 0 ? '' : 'R$ ' + l.toFixed(2).replace('.', ',');
}

function EtiquetaPreviewModal({ item, produto, config, onPrint, onClose }) {
  const [p, j] = useState(1);
  const g = item.produto_nome || produto?.nome || '';
  const m = formatPrecoEtiqueta(produto?.preco_av);
  const a = formatPrecoEtiqueta(produto?.preco_venda);
  const s = item.codigo_barras || '';
  const d = config.modelo !== 'sem_preco';
  const u = barcodeSvg(s, config.barcodeAltura);
  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(220px, 1fr) 160px',
          gap: 18,
          alignItems: 'start',
        }}
      >
        <div
          style={{
            width: `${Math.min(config.largura * 3.4, 280)}px`,
            minHeight: `${Math.min(config.altura * 3.4, 180)}px`,
            border: '1px dashed var(--border)',
            borderRadius: 6,
            padding: 10,
            background: '#fff',
            color: '#000',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: '100%',
              fontSize: 14,
              lineHeight: 1.1,
              fontWeight: 700,
              overflow: 'hidden',
            }}
          >
            {g}
          </div>
          <div
            style={{
              width: '100%',
              marginTop: 4,
              fontSize: 12,
              lineHeight: 1,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          >
            {item.tamanho || ''} {item.cor ? `- ${item.cor}` : ''}
          </div>
          <div
            style={{
              width: '100%',
              height: 44,
              marginTop: 6,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
            dangerouslySetInnerHTML={{
              __html: u,
            }}
          />
          <div
            style={{
              width: '100%',
              marginTop: 4,
              fontFamily: 'monospace',
              fontSize: 11,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          >
            {s}
          </div>
          {d && (
            <div
              style={{
                width: '100%',
                marginTop: 5,
                fontSize: 13,
                lineHeight: 1.1,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {m && <span>{m} AV</span>}
              {m && a && (
                <span
                  style={{
                    margin: '0 4px',
                    fontWeight: 400,
                  }}
                >
                  |
                </span>
              )}
              {a && <span>{a} C</span>}
            </div>
          )}
        </div>
        <div>
          <div className="form-group">
            <label>Quantidade</label>
            <input
              type="number"
              min="1"
              max="999"
              value={p}
              onChange={(v) => j(Math.max(1, Number(v.target.value) || 1))}
            />
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'var(--text-secondary)',
              lineHeight: 1.4,
            }}
          >
            {config.largura}mm x {config.altura}mm ·{' '}
            {config.modelo === 'sem_preco' ? 'Sem preço' : 'Completa'}
          </div>
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          gap: 10,
          justifyContent: 'flex-end',
          marginTop: 20,
        }}
      >
        <button className="btn-secondary" onClick={onClose}>
          Cancelar
        </button>
        <button className="btn-primary" onClick={() => onPrint(p)}>
          Imprimir
        </button>
      </div>
    </div>
  );
}

export default function Estoque() {
  const i = getStoredUser()?.cargo === 'vendedor';
  const [l, f] = useState([]);
  const [h, y] = useState([]);
  const [p, j] = useState([]);
  const [g, m] = useState('');
  const [a, s] = useState(TAMANHOS_ESTOQUE);
  const [d, u] = useState(false);
  const [v, w] = useState(null);
  const [_, P] = useState({
    produto_id: '',
    tamanho: 'M',
    cor: '',
    quantidade: '',
    minimo: '5',
  });
  const [k, A] = useState(false);
  const [$, ee] = useState({
    estoque_id: '',
    tipo: 'entrada',
    quantidade: '',
    motivo: '',
  });
  const [J, z] = useState('');
  const [T, q] = useState(false);
  const [S, E] = useState('');
  const [I, G] = useState('');
  const [te, oe] = useState(DEFAULT_ETIQUETA_CONFIG);
  const [X, fe] = useState('');
  const [ie, K] = useState(false);
  const [V, ce] = useState('');
  const [L, ae] = useState('fixa');
  const [de, Se] = useState(1);
  const [N, W] = useState('categoria');
  const [be, ge] = useState({});
  const [ke, Te] = useState('editavel');
  const Z = useRef(null);
  useEffect(() => {
    Oe();
  }, []);
  useEffect(() => {
    if (T) {
      E('');
      G('');
      setTimeout(() => {
        return Z.current?.focus();
      }, 50);
    }
  }, [T]);
  useEffect(() => {
    if (!T) return;
    const De = setInterval(() => {
      var Me;
      if (document.activeElement !== Z.current && !d && !k) {
        if (!((Me = Z.current) == null)) {
          Me.focus();
        }
      }
    }, 500);
    return () => clearInterval(De);
  }, [T, d, k]);
  const se = (re) => {
    re.preventDefault();
    const De = S.trim();
    if (!De) return;
    const Me = l.find((Ge) => Ge.codigo_barras === De);
    if (Me) {
      E('');
      G('');
      Ae(Me);
    } else {
      G(`Código não encontrado: "${De}"`);
      E('');
      setTimeout(() => {
        return Z.current?.focus();
      }, 50);
    }
  };
  const Oe = () => {
    window.api.get('/api/estoque').then(f);
    window.api.get('/api/produtos').then(y);
    window.api
      .get('/api/categorias')
      .then(j)
      .catch(() => {});
    window.api
      .get('/api/configuracoes')
      .then((re) => {
        if (
          (oe(parseEtiquetaConfig(re)), fe((re && re.impressora_etiquetas) || ''), re && re.tamanhos_estoque)
        )
          try {
            const De = JSON.parse(re.tamanhos_estoque);
            if (Array.isArray(De) && De.length > 0) {
              s(De);
            }
          } catch {}
      })
      .catch(() => {});
  };
  const Ae = (re = null) => {
    if (re) {
      w(re.id);
      P({
        produto_id: re.produto_id,
        tamanho: re.tamanho || '',
        cor: re.cor || '',
        quantidade: re.quantidade,
        minimo: re.minimo,
        codigo_barras: re.codigo_barras || '',
      });
    } else {
      w(null);
      P({
        produto_id: '',
        tamanho: 'M',
        cor: '',
        quantidade: '',
        minimo: '5',
        codigo_barras: '',
      });
    }
    u(true);
  };
  const { askConfirm, showAlert, setModal, close, withLoading, modalEl } = useModal();
  useEscapeKey(d, () => {
    u(false);
    w(null);
  });
  useEscapeKey(k, () => we());
  useEscapeKey(ie, () => K(false));
  const je = async (re) => {
    re.preventDefault();
    try {
      await withLoading('Salvando item de estoque...', () =>
        v
          ? window.api.put(`/api/estoque/${v}`, {
              quantidade: Number(_.quantidade),
              minimo: Number(_.minimo),
              tamanho: _.tamanho,
              cor: _.cor,
              codigo_barras: _.codigo_barras,
            })
          : window.api.post('/api/estoque', {
              ..._,
              quantidade: Number(_.quantidade),
              minimo: Number(_.minimo),
            }),
      );
      P({
        produto_id: '',
        tamanho: 'M',
        cor: '',
        quantidade: '',
        minimo: '5',
        codigo_barras: '',
      });
      u(false);
      w(null);
      Oe();
    } catch (De) {
      const Me = getErrorMessage(De);
      showAlert(Me, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const B = async (re) => {
    re.preventDefault();
    const De = getStoredUser();
    try {
      await withLoading('Registrando movimentação...', () =>
        window.api.post('/api/estoque/movimentacao', {
          ...$,
          quantidade: Number($.quantidade),
          usuario_id: De?.id,
        }),
      );
      ee({
        estoque_id: '',
        tipo: 'entrada',
        quantidade: '',
        motivo: '',
      });
      A(false);
      Oe();
    } catch (Me) {
      const Ge = getErrorMessage(Me);
      showAlert(Ge, {
        title: 'Erro na movimentação',
        danger: true,
      });
    }
  };
  const we = () => {
    ee({
      estoque_id: '',
      tipo: 'entrada',
      quantidade: '',
      motivo: '',
    });
    A(false);
  };
  const Fe = async (re) => {
    askConfirm('Excluir este item do estoque?', async () => {
      await window.api.delete(`/api/estoque/${re}`);
      Oe();
    });
  };
  const Ze = (re) => {
    const De = h.find((Me) => Me.id === re.produto_id);
    setModal({
      title: 'Imprimir etiqueta',
      maxWidth: 720,
      hideDefaultActions: true,
      content: (
        <EtiquetaPreviewModal
          item={re}
          produto={De}
          config={te}
          onClose={close}
          onPrint={(Me) => {
            close();
            zt(re, Me);
          }}
        />
      ),
    });
  };
  const dt = (re, De) => {
    const Me = h.find((Gt) => Gt.id === re.produto_id);
    const Ge = re.produto_nome || (Me ? Me.nome : '');
    const et = re.codigo_barras || '';
    const Qe = formatPrecoEtiqueta(Me?.preco_av);
    const me = formatPrecoEtiqueta(Me?.preco_venda);
    const gt = De.modelo !== 'sem_preco';
    const Ct = barcodeSvg(et, De.barcodeAltura);
    const jt = escapeHtml(Ge);
    const Hn = escapeHtml(`${re.tamanho || ''} ${re.cor ? '- ' + re.cor : ''}`.trim());
    const An = escapeHtml(et);
    const Ke = escapeHtml(Qe);
    const rn = escapeHtml(me);
    let an = '';
    if (gt) {
      const Gt = [];
      if (Ke) {
        Gt.push(`<span>${Ke} AV</span>`);
      }
      if (rn) {
        Gt.push(`<span>${rn} C</span>`);
      }
      if (Gt.length > 0) {
        an = `<div class="preco">${Gt.join(' <span class="sep">|</span> ')}</div>`;
      }
    }
    return `
      <div class="etiq">
        <div class="nome">${jt}</div>
        <div class="variacao">${Hn}</div>
        <div class="bc-wrapper">
          ${Ct}
        </div>
        <div class="code">${An}</div>
        ${an}
      </div>
    `;
  };
  const At = async (re, De, Me) => {
    const Ge = escapeHtml(Me);
    const et = Math.max(1, Math.round(Number(De.colunas) || 1));
    const Qe = Math.max(0, Number(De.gapColuna) || 0);
    const me = De.largura * et + Qe * (et - 1);
    const gt = De.altura;
    const Ct = [];
    for (let Ke = 0; Ke < re.length; Ke += et) {
      const rn = re.slice(Ke, Ke + et);
      for (; rn.length < et;) rn.push('<div class="etiq etiq-empty"></div>');
      Ct.push(`<div class="row">${rn.join('')}</div>`);
    }
    const jt = Ct.join('');
    const Hn = `<!DOCTYPE html><html><head><title>${Ge}</title>
      <style>
        @page { size: ${me}mm ${gt}mm; margin: 0; }
        * { box-sizing: border-box; }
        body {
          margin: 0;
          font-family: Arial, sans-serif;
          color: #000;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .sheet { padding: 0; }
        .row {
          width: ${me}mm;
          height: ${gt}mm;
          display: flex;
          flex-direction: row;
          gap: ${Qe}mm;
          page-break-after: always;
          break-after: page;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .row:last-child {
          page-break-after: auto;
          break-after: auto;
        }
        .etiq {
          width: ${De.largura}mm;
          height: ${De.altura}mm;
          border: 1px dashed #ccc;
          padding: ${De.margem}mm ${Math.max(De.margem, 1)}mm ${Math.max(De.margem * 0.8, 0.8)}mm;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-start;
          text-align: center;
          overflow: hidden;
          page-break-inside: avoid;
          break-inside: avoid;
        }
        .etiq-empty {
          border: none;
          visibility: hidden;
        }
        .nome {
          width: 100%;
          min-height: 4.2mm;
          max-height: 7.5mm;
          font-size: 8pt;
          line-height: 1.05;
          font-weight: bold;
          overflow: hidden;
          text-align: center;
        }
        .variacao {
          width: 100%;
          min-height: 3mm;
          margin-top: 0.4mm;
          font-size: 7pt;
          line-height: 1;
          color: #000;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          text-align: center;
        }
        .bc-wrapper {
          width: 100%;
          height: ${De.barcodeAltura}mm;
          margin-top: 0.6mm;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .barcode {
          width: 100%;
          max-width: ${Math.max(De.largura - De.margem * 2, 20)}mm;
          height: ${De.barcodeAltura}mm;
          display: block;
        }
        .bc-wrapper svg {
          width: 100%;
          max-width: ${Math.max(De.largura - De.margem * 2, 20)}mm;
          height: ${De.barcodeAltura}mm;
          display: block;
        }
        .code {
          width: 100%;
          min-height: 2.8mm;
          margin-top: 0.3mm;
          font-size: 6.2pt;
          line-height: 1;
          text-align: center;
          font-family: "Courier New", monospace;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .preco {
          width: 100%;
          min-height: 4mm;
          margin-top: 0.4mm;
          font-size: 9pt;
          line-height: 1;
          font-weight: bold;
          text-align: center;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .preco .sep {
          margin: 0 1mm;
          font-weight: 400;
          opacity: 0.7;
        }
        @media print { .etiq { border: none; } }
      </style>
      </head><body><div class="sheet">${jt}</div>`;
    if (window.electron && typeof window.electron.printEtiquetas == 'function') {
      const Ke = Hn + '</body></html>';
      const rn = {
        width: Math.round(me * 1e3),
        height: Math.round(gt * 1e3),
      };
      try {
        const an = await window.electron.printEtiquetas(Ke, X || '', rn);
        if (an && an.success === false) {
          showAlert(`Falha ao imprimir: ${an.reason || 'erro desconhecido'}`, {
            title: 'Impressão de etiqueta',
            danger: true,
          });
        }
      } catch (an) {
        showAlert(getErrorMessage(an), {
          title: 'Impressão de etiqueta',
          danger: true,
        });
      }
      return;
    }
    const An = window.open('', '_blank');
    if (An) {
      An.document.write(
        Hn +
          `
      <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 250); });<\/script>
      </body></html>`,
      );
      An.document.close();
    }
  };
  const zt = (re, De = 1) => {
    const Me = te || DEFAULT_ETIQUETA_CONFIG;
    const Ge = dt(re, Me);
    const et = Array.from(
      {
        length: De,
      },
      () => Ge,
    );
    const Qe = re.produto_nome || h.find((gt) => gt.id === re.produto_id)?.nome || '';
    At(et, Me, `Etiqueta - ${Qe}`);
  };
  const Dn = (re) => {
    const De = te || DEFAULT_ETIQUETA_CONFIG;
    const Me = [];
    for (const { item, qtd } of re) {
      const Qe = dt(item, De);
      for (let me = 0; me < qtd; me++) Me.push(Qe);
    }
    At(Me, De, 'Etiquetas em lote');
  };
  const yt = l.filter((re) => {
    if (g === 'sem') {
      if (re.categoria_id) return false;
    } else if (g !== '' && Number(re.categoria_id) !== Number(g)) return false;
    return J
      ? fuzzyMatch(re.produto_nome, J) ||
          fuzzyMatch(re.tamanho, J) ||
          fuzzyMatch(re.cor, J) ||
          (re.codigo_barras || '').includes(J)
      : true;
  });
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
        <h1>Controle de Estoque</h1>
        {!i && (
          <div
            style={{
              display: 'flex',
              gap: 8,
            }}
          >
            <button className={T ? 'btn-success' : 'btn-secondary'} onClick={() => q(!T)}>
              {T ? '✓ Modo Scan' : 'Modo Scan'}
            </button>
            <button
              className="btn-warning"
              onClick={() => {
                ee({
                  estoque_id: '',
                  tipo: 'entrada',
                  quantidade: '',
                  motivo: '',
                });
                A(true);
              }}
            >
              Movimentação
            </button>
            <button className="btn-primary" onClick={() => Ae()}>
              + Novo Item
            </button>
          </div>
        )}
      </div>
      {T && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            background: 'var(--accent)',
            color: '#000',
          }}
        >
          <form
            onSubmit={se}
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <span
              style={{
                fontWeight: 700,
              }}
            >
              📷 Scan:
            </span>
            <input
              ref={Z}
              value={S}
              onChange={(re) => E(re.target.value)}
              placeholder="Aponte o leitor para um código de barras..."
              style={{
                flex: 1,
                fontSize: 16,
              }}
              autoFocus
            />
            <button type="submit" className="btn-primary">
              Buscar
            </button>
          </form>
          {I && (
            <p
              style={{
                marginTop: 8,
                color: 'crimson',
                fontWeight: 700,
              }}
            >
              {I}
            </p>
          )}
        </div>
      )}
      {d && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(re) => re.stopPropagation()}
            style={{
              maxWidth: 820,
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
              {v ? 'Editar Item de Estoque' : 'Adicionar Item ao Estoque'}
            </h3>
            <form onSubmit={je}>
              <div className="form-row">
                {!v && (
                  <div
                    className="form-group"
                    style={{
                      flex: 2,
                    }}
                  >
                    <label>Produto *</label>
                    <select
                      value={_.produto_id}
                      onChange={(re) =>
                        P({
                          ..._,
                          produto_id: re.target.value,
                        })
                      }
                      required
                      autoFocus
                    >
                      <option value="">Selecione...</option>
                      {h.map((re) => (
                        <option key={re.id} value={re.id}>
                          {re.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {v && (
                  <div
                    className="form-group"
                    style={{
                      flex: 2,
                    }}
                  >
                    <label>Produto</label>
                    <input
                      value={h.find((re) => re.id === _.produto_id)?.nome || ''}
                      disabled
                      style={{
                        opacity: 0.7,
                      }}
                    />
                  </div>
                )}
                <div className="form-group">
                  <label>Tamanho *</label>
                  <select
                    value={_.tamanho}
                    onChange={(re) =>
                      P({
                        ..._,
                        tamanho: re.target.value,
                      })
                    }
                  >
                    {a.map((re) => (
                      <option key={re} value={re}>
                        {re}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Cor *</label>
                  <input
                    value={_.cor}
                    onChange={(re) =>
                      P({
                        ..._,
                        cor: re.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Quantidade *</label>
                  <input
                    type="number"
                    value={_.quantidade}
                    onChange={(re) =>
                      P({
                        ..._,
                        quantidade: re.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Mínimo</label>
                  <input
                    type="number"
                    value={_.minimo}
                    onChange={(re) =>
                      P({
                        ..._,
                        minimo: re.target.value,
                      })
                    }
                  />
                </div>
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Código de Barras</label>
                  <input
                    value={_.codigo_barras}
                    onChange={(re) =>
                      P({
                        ..._,
                        codigo_barras: re.target.value,
                      })
                    }
                    placeholder="Gerado automaticamente"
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
                    u(false);
                    w(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {v ? 'Atualizar' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {k && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(re) => re.stopPropagation()}
            style={{
              maxWidth: 760,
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
              Movimentação de Estoque
            </h3>
            <form onSubmit={B}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Item de Estoque *</label>
                  <select
                    value={$.estoque_id}
                    onChange={(re) =>
                      ee({
                        ...$,
                        estoque_id: re.target.value,
                      })
                    }
                    required
                    autoFocus
                  >
                    <option value="">Selecione...</option>
                    {l.map((re) => (
                      <option key={re.id} value={re.id}>
                        {re.produto_nome} - {re.tamanho}/{re.cor} (Qtd: {re.quantidade})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Tipo *</label>
                  <select
                    value={$.tipo}
                    onChange={(re) =>
                      ee({
                        ...$,
                        tipo: re.target.value,
                      })
                    }
                  >
                    <option value="entrada">Entrada</option>
                    <option value="saida">Saída</option>
                    <option value="ajuste">Ajuste</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Quantidade *</label>
                  <input
                    type="number"
                    value={$.quantidade}
                    onChange={(re) =>
                      ee({
                        ...$,
                        quantidade: re.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Motivo</label>
                <input
                  value={$.motivo}
                  onChange={(re) =>
                    ee({
                      ...$,
                      motivo: re.target.value,
                    })
                  }
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 10,
                  justifyContent: 'flex-end',
                  marginTop: 8,
                }}
              >
                <button type="button" className="btn-secondary" onClick={we}>
                  Cancelar
                </button>
                <button type="submit" className="btn-warning">
                  Registrar Movimentação
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
        }}
      >
        <h3>Itens em Estoque</h3>
        <div
          style={{
            display: 'flex',
            gap: 8,
          }}
        >
          <input
            placeholder="Buscar por produto, tamanho, cor ou cód. barras..."
            value={J}
            onChange={(re) => z(re.target.value)}
            style={{
              width: 300,
            }}
          />
          <select
            value={g}
            onChange={(re) => m(re.target.value)}
            style={{
              minWidth: 180,
            }}
            title="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            <option value="sem">Sem categoria</option>
            {p.map((re) => (
              <option key={re.id} value={re.id}>
                {re.nome}
              </option>
            ))}
          </select>
          <button
            className="btn-secondary"
            onClick={() => {
              const re = (Qe) => {
                const me = String(Qe ?? '');
                return /[",\n\r]/.test(me) ? `"${me.replace(/"/g, '""')}"` : me;
              };
              let De = `Produto,Categoria,Tamanho,Cor,Quantidade,Mínimo,Status
`;
              yt.forEach((Qe) => {
                const me = Qe.quantidade <= 0 ? 'Sem estoque' : Qe.quantidade <= Qe.minimo ? 'Baixo' : 'OK';
                De +=
                  [
                    Qe.produto_nome,
                    Qe.categoria_nome || '-',
                    Qe.tamanho,
                    Qe.cor,
                    Qe.quantidade,
                    Qe.minimo,
                    me,
                  ]
                    .map(re)
                    .join(',') +
                  `
`;
              });
              const Me = new Blob([De], {
                type: 'text/csv',
              });
              const Ge = URL.createObjectURL(Me);
              const et = document.createElement('a');
              et.href = Ge;
              et.download = `estoque-${new Date().toISOString().split('T')[0]}.csv`;
              et.click();
              URL.revokeObjectURL(Ge);
            }}
          >
            Exportar CSV
          </button>
          <button
            className="btn-secondary"
            onClick={() => {
              const re = ['Produto', 'Categoria', 'Tamanho', 'Cor', 'Qtd', 'Mín', 'Status'];
              const De = yt.map((me) => [
                me.produto_nome,
                me.categoria_nome || '-',
                me.tamanho,
                me.cor,
                me.quantidade,
                me.minimo,
                me.quantidade <= 0 ? 'Sem estoque' : me.quantidade <= me.minimo ? 'Baixo' : 'OK',
              ]);
              const Me = yt.length;
              const Ge = yt.filter((me) => me.quantidade <= me.minimo).length;
              const Qe = `Filtro: ${g === '' ? 'Todas as categorias' : g === 'sem' ? 'Sem categoria' : (p.find((me) => String(me.id) === String(g)) || {}).nome || '—'}${J ? ` | Busca: "${J}"` : ''}`;
              exportPDF({
                title: 'Relatório de Estoque',
                headers: re,
                data: De,
                footer: `${Qe} • ${Me} itens | ${Ge} com estoque baixo`,
                filename: `estoque-${new Date().toISOString().split('T')[0]}.pdf`,
              });
            }}
          >
            Exportar PDF
          </button>
          {!i && (
            <button
              className="btn-primary"
              onClick={() => {
                ce(g);
                ae('fixa');
                Se(1);
                W('categoria');
                ge({});
                Te('editavel');
                K(true);
              }}
            >
              Imprimir lote
            </button>
          )}
        </div>
      </div>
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
                <th>Produto</th>
                <th>Tamanho</th>
                <th>Cor</th>
                <th>Qtd</th>
                <th>Mín</th>
                <th>Cód. Barras</th>
                <th>Status</th>
                {!i && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {yt.map((re) => (
                <tr key={re.id}>
                  <td>{re.produto_nome}</td>
                  <td>{re.tamanho || '-'}</td>
                  <td>{re.cor || '-'}</td>
                  <td
                    style={{
                      fontWeight: 600,
                    }}
                  >
                    {re.quantidade}
                  </td>
                  <td>{re.minimo}</td>
                  <td
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {re.codigo_barras || '-'}
                  </td>
                  <td>
                    {re.quantidade <= 0 && <span className="badge badge-danger">Sem estoque</span>}
                    {re.quantidade > 0 && re.quantidade <= re.minimo && (
                      <span className="badge badge-warning">Baixo</span>
                    )}
                    {re.quantidade > re.minimo && <span className="badge badge-success">OK</span>}
                  </td>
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
                        onClick={() => Ae(re)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        disabled={!re.codigo_barras}
                        title={re.codigo_barras ? 'Imprimir etiqueta' : 'Sem código de barras'}
                        onClick={() => Ze(re)}
                      >
                        Etiqueta
                      </button>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => Fe(re.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {yt.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              {J ? 'Nenhum item encontrado' : 'Nenhum item em estoque'}
            </p>
          )}
        </div>
      </div>
      {ie &&
        (() => {
          const re = l.filter((me) =>
            V === 'sem' ? !me.categoria_id : V === '' ? true : Number(me.categoria_id) === Number(V),
          );
          const De = Math.max(1, Math.min(99, Number(de) || 1));
          const Me = (
            N === 'selecao'
              ? re
                  .filter((me) => be[me.id] !== undefined)
                  .map((me) => ({
                    item: me,
                    qtd:
                      ke === 'estoque'
                        ? Math.max(0, Number(me.quantidade) || 0)
                        : Math.max(1, Math.min(99, Number(be[me.id]) || 1)),
                  }))
              : re.map((me) => ({
                  item: me,
                  qtd: L === 'estoque' ? Math.max(0, Number(me.quantidade) || 0) : De,
                }))
          ).filter((me) => me.qtd > 0);
          const Ge = Me.filter((me) => !me.item.codigo_barras).map((me) => me.item);
          const et = Me.reduce((me, gt) => me + gt.qtd, 0);
          const Qe = Ge.length > 0 || Me.length === 0;
          return (
            <div className="modal-overlay" onClick={() => K(false)}>
              <div
                className="modal"
                onClick={(me) => me.stopPropagation()}
                style={{
                  maxWidth: 620,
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
                  Imprimir etiquetas em lote
                </h3>
                <div className="form-group">
                  <label>Categoria</label>
                  <select value={V} onChange={(me) => ce(me.target.value)}>
                    <option value="">Todas as categorias</option>
                    <option value="sem">Sem categoria</option>
                    {p.map((me) => (
                      <option key={me.id} value={me.id}>
                        {me.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>O que imprimir</label>
                  <div
                    style={{
                      display: 'flex',
                      gap: 18,
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      marginTop: 4,
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        cursor: 'pointer',
                      }}
                    >
                      <input type="radio" checked={N === 'categoria'} onChange={() => W('categoria')} />
                      Categoria inteira
                    </label>
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        cursor: 'pointer',
                      }}
                    >
                      <input type="radio" checked={N === 'selecao'} onChange={() => W('selecao')} />
                      Selecionar produtos
                    </label>
                  </div>
                </div>
                {N === 'categoria' && (
                  <div className="form-group">
                    <label>Quantidade por item</label>
                    <div
                      style={{
                        display: 'flex',
                        gap: 18,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        marginTop: 4,
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                        }}
                      >
                        <input type="radio" checked={L === 'fixa'} onChange={() => ae('fixa')} />
                        Quantidade fixa:
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={de}
                          onChange={(me) => Se(me.target.value)}
                          onFocus={() => ae('fixa')}
                          style={{
                            width: 80,
                          }}
                        />
                      </label>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                        }}
                      >
                        <input type="radio" checked={L === 'estoque'} onChange={() => ae('estoque')} />=
                        Quantidade em estoque
                      </label>
                    </div>
                  </div>
                )}
                {N === 'selecao' && (
                  <div className="form-group">
                    <label>Quantidade dos selecionados</label>
                    <div
                      style={{
                        display: 'flex',
                        gap: 18,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        marginTop: 4,
                      }}
                    >
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                        }}
                      >
                        <input type="radio" checked={ke === 'editavel'} onChange={() => Te('editavel')} />
                        Editável por item
                      </label>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                        }}
                      >
                        <input type="radio" checked={ke === 'estoque'} onChange={() => Te('estoque')} />=
                        Quantidade em estoque
                      </label>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        gap: 10,
                        marginTop: 10,
                      }}
                    >
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => ge(Object.fromEntries(re.map((me) => [me.id, be[me.id] ?? 1])))}
                      >
                        Selecionar todos
                      </button>
                      <button
                        type="button"
                        className="btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => ge({})}
                      >
                        Limpar
                      </button>
                    </div>
                    <div
                      style={{
                        maxHeight: 280,
                        overflowY: 'auto',
                        marginTop: 10,
                        border: '1px solid var(--border)',
                        borderRadius: 6,
                      }}
                    >
                      <table
                        style={{
                          width: '100%',
                        }}
                      >
                        <thead>
                          <tr>
                            <th
                              style={{
                                width: 36,
                              }}
                            />
                            <th>Produto</th>
                            <th>Estoque</th>
                            <th
                              style={{
                                width: 90,
                              }}
                            >
                              Qtd
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {re.map((me) => {
                            const gt = be[me.id] !== undefined;
                            return (
                              <tr key={me.id}>
                                <td
                                  style={{
                                    textAlign: 'center',
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={gt}
                                    onChange={() => {
                                      ge((Ct) => {
                                        const jt = {
                                          ...Ct,
                                        };
                                        if (jt[me.id] !== undefined) {
                                          delete jt[me.id];
                                        } else {
                                          jt[me.id] = 1;
                                        }
                                        return jt;
                                      });
                                    }}
                                  />
                                </td>
                                <td>
                                  {me.produto_nome}{' '}
                                  <span
                                    style={{
                                      color: 'var(--text-secondary)',
                                      fontSize: 12,
                                    }}
                                  >
                                    ({me.tamanho || '-'}/{me.cor || '-'})
                                  </span>
                                  {!me.codigo_barras && (
                                    <span
                                      className="badge badge-danger"
                                      style={{
                                        marginLeft: 6,
                                        fontSize: 10,
                                      }}
                                    >
                                      sem código
                                    </span>
                                  )}
                                </td>
                                <td>{me.quantidade}</td>
                                <td>
                                  {gt && ke === 'editavel' ? (
                                    <input
                                      type="number"
                                      min="1"
                                      max="99"
                                      value={be[me.id]}
                                      onChange={(Ct) =>
                                        ge((jt) => ({
                                          ...jt,
                                          [me.id]: Ct.target.value,
                                        }))
                                      }
                                      style={{
                                        width: 70,
                                      }}
                                    />
                                  ) : gt ? (
                                    <span
                                      style={{
                                        color: 'var(--text-secondary)',
                                      }}
                                    >
                                      {me.quantidade}
                                    </span>
                                  ) : null}
                                </td>
                              </tr>
                            );
                          })}
                          {re.length === 0 && (
                            <tr>
                              <td
                                colSpan={4}
                                style={{
                                  textAlign: 'center',
                                  padding: 16,
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                Nenhum item nesta categoria
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
                <div
                  style={{
                    background: 'var(--bg-card)',
                    padding: 12,
                    borderRadius: 6,
                    marginTop: 8,
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <strong>{Me.length}</strong> item(ns) na seleção
                  </div>
                  <div>
                    <strong>{et}</strong> etiqueta(s) serão impressas
                  </div>
                </div>
                {Ge.length > 0 && (
                  <div
                    style={{
                      background: 'rgba(220,53,69,0.08)',
                      border: '1px solid crimson',
                      padding: 12,
                      borderRadius: 6,
                      marginTop: 12,
                      color: 'crimson',
                    }}
                  >
                    <strong>⚠ {Ge.length} item(ns) sem código de barras:</strong>
                    <ul
                      style={{
                        margin: '6px 0 0 18px',
                        maxHeight: 140,
                        overflowY: 'auto',
                        paddingRight: 8,
                      }}
                    >
                      {Ge.slice(0, 20).map((me) => (
                        <li key={me.id}>
                          {me.produto_nome} ({me.tamanho || '-'}/{me.cor || '-'})
                        </li>
                      ))}
                      {Ge.length > 20 && <li>…e mais {Ge.length - 20}</li>}
                    </ul>
                    <div
                      style={{
                        marginTop: 6,
                        fontSize: 12,
                      }}
                    >
                      Cadastre o código antes de imprimir o lote.
                    </div>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    justifyContent: 'flex-end',
                    marginTop: 16,
                  }}
                >
                  <button type="button" className="btn-secondary" onClick={() => K(false)}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={Qe}
                    onClick={() => {
                      Dn(Me);
                      K(false);
                    }}
                  >
                    Imprimir {et} etiqueta{et !== 1 ? 's' : ''}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      {modalEl}
    </div>
  );
}
