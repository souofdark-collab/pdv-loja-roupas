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
const parseEtiquetaConfig = (configuracoes = {}) => {
  try {
    const configSalva = JSON.parse(configuracoes.etiqueta_config || '{}');
    const numeroOuPadrao = (valor, padrao) => {
      const numero = Number(valor);
      return Number.isFinite(numero) ? numero : padrao;
    };
    return {
      largura: numeroOuPadrao(configSalva.largura, DEFAULT_ETIQUETA_CONFIG.largura),
      altura: numeroOuPadrao(configSalva.altura, DEFAULT_ETIQUETA_CONFIG.altura),
      margem: numeroOuPadrao(configSalva.margem, DEFAULT_ETIQUETA_CONFIG.margem),
      barcodeAltura: numeroOuPadrao(configSalva.barcodeAltura, DEFAULT_ETIQUETA_CONFIG.barcodeAltura),
      modelo: configSalva.modelo || DEFAULT_ETIQUETA_CONFIG.modelo,
      colunas: Math.max(
        1,
        Math.min(6, Math.round(numeroOuPadrao(configSalva.colunas, DEFAULT_ETIQUETA_CONFIG.colunas))),
      ),
      gapColuna: Math.max(0, numeroOuPadrao(configSalva.gapColuna, DEFAULT_ETIQUETA_CONFIG.gapColuna)),
    };
  } catch {
    return DEFAULT_ETIQUETA_CONFIG;
  }
};
const fixSvgViewBox = (svg, alturaPadrao) => {
  const largura = parseFloat(svg.getAttribute('width')) || 100;
  const altura = parseFloat(svg.getAttribute('height')) || alturaPadrao;
  svg.setAttribute('viewBox', `0 0 ${largura} ${altura}`);
};
const barcodeSvg = (codigo, alturaBarcode) => {
  if (!codigo) return '';
  const alturaPx = Math.max(24, Math.round(Number(alturaBarcode || 10) * 3.4));
  const opcoesBarcode = {
    width: 1.25,
    height: alturaPx,
    displayValue: false,
    margin: 0,
  };
  try {
    const svgElemento = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    JsBarcode(svgElemento, codigo, {
      ...opcoesBarcode,
      format: /^\d{13}$/.test(codigo) ? 'EAN13' : 'CODE128',
    });
    fixSvgViewBox(svgElemento, alturaPx);
    return svgElemento.outerHTML;
  } catch {
    try {
      const svgAlternativo = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      JsBarcode(svgAlternativo, codigo, {
        ...opcoesBarcode,
        format: 'CODE128',
      });
      fixSvgViewBox(svgAlternativo, alturaPx);
      return svgAlternativo.outerHTML;
    } catch {
      return '';
    }
  }
};
function formatPrecoEtiqueta(preco) {
  const valorNumerico = Number(preco) || 0;
  return valorNumerico <= 0 ? '' : 'R$ ' + valorNumerico.toFixed(2).replace('.', ',');
}
const MODELO_ETIQUETA_LABELS = {
  completo: 'Completa',
  sem_preco: 'Sem preço',
  so_cartao: 'Só preço cartão',
};
function precosEtiqueta(produto, modelo) {
  if (modelo === 'sem_preco') return [];
  const precoVenda = formatPrecoEtiqueta(produto?.preco_venda);
  if (modelo === 'so_cartao') return precoVenda ? [precoVenda] : [];
  const precoAv = formatPrecoEtiqueta(produto?.preco_av);
  const precos = [];
  if (precoAv) {
    precos.push(`${precoAv} AV`);
  }
  if (precoVenda) {
    precos.push(`${precoVenda} C`);
  }
  return precos;
}
function EtiquetaPreviewModal({ item, produto, config, onPrint, onClose }) {
  const [quantidade, setQuantidade] = useState(1);
  const nomeProduto = item.produto_nome || produto?.nome || '';
  const precos = precosEtiqueta(produto, config.modelo);
  const codigoBarras = item.codigo_barras || '';
  const barcodeHtml = barcodeSvg(codigoBarras, config.barcodeAltura);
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
            {nomeProduto}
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
              __html: barcodeHtml,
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
            {codigoBarras}
          </div>
          {precos.length > 0 && (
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
              {precos.map((preco, idx) => (
                <span key={preco}>
                  {idx > 0 && (
                    <span
                      style={{
                        margin: '0 4px',
                        fontWeight: 400,
                      }}
                    >
                      |
                    </span>
                  )}
                  {preco}
                </span>
              ))}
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
              value={quantidade}
              onChange={(evt) => setQuantidade(Math.max(1, Number(evt.target.value) || 1))}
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
            {MODELO_ETIQUETA_LABELS[config.modelo] || MODELO_ETIQUETA_LABELS.completo}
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
        <button className="btn-primary" onClick={() => onPrint(quantidade)}>
          Imprimir
        </button>
      </div>
    </div>
  );
}
export default function Estoque() {
  const isVendedor = getStoredUser()?.cargo === 'vendedor';
  const [estoque, setEstoque] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [filtroCategoria, setFiltroCategoria] = useState('');
  const [tamanhos, setTamanhos] = useState(TAMANHOS_ESTOQUE);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    produto_id: '',
    tamanho: 'M',
    cor: '',
    quantidade: '',
    minimo: '5',
  });
  const [showMovForm, setShowMovForm] = useState(false);
  const [movForm, setMovForm] = useState({
    estoque_id: '',
    tipo: 'entrada',
    quantidade: '',
    motivo: '',
  });
  const [search, setSearch] = useState('');
  const [scanMode, setScanMode] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanError, setScanError] = useState('');
  const [etiquetaConfig, setEtiquetaConfig] = useState(DEFAULT_ETIQUETA_CONFIG);
  const [impressoraEtiquetas, setImpressoraEtiquetas] = useState('');
  const [modalLoteAberto, setModalLoteAberto] = useState(false);
  const [categoriaLote, setCategoriaLote] = useState('');
  const [modoQtdCategoria, setModoQtdCategoria] = useState('fixa');
  const [qtdFixa, setQtdFixa] = useState(1);
  const [modoLote, setModoLote] = useState('categoria');
  const [selecaoLote, setSelecaoLote] = useState({});
  const [modoQtdSelecao, setModoQtdSelecao] = useState('editavel');
  const scanRef = useRef(null);
  useEffect(() => {
    loadData();
  }, []);
  useEffect(() => {
    if (scanMode) {
      setScanInput('');
      setScanError('');
      setTimeout(() => {
        return scanRef.current?.focus();
      }, 50);
    }
  }, [scanMode]);
  useEffect(() => {
    if (!scanMode) return;
    const intervalo = setInterval(() => {
      var inputAtual;
      // Não rouba o foco de quem está digitando em outro campo nem de um modal aberto.
      const ativo = document.activeElement;
      const digitando = ativo && ['INPUT', 'SELECT', 'TEXTAREA'].includes(ativo.tagName);
      if (ativo !== scanRef.current && !digitando && !showForm && !showMovForm && !modalLoteAberto) {
        if (!((inputAtual = scanRef.current) == null)) {
          inputAtual.focus();
        }
      }
    }, 500);
    return () => clearInterval(intervalo);
  }, [scanMode, showForm, showMovForm]);
  const handleScanSubmit = (evt) => {
    evt.preventDefault();
    const codigo = scanInput.trim();
    if (!codigo) return;
    const itemEncontrado = estoque.find((itemEstoque) => itemEstoque.codigo_barras === codigo);
    if (itemEncontrado) {
      setScanInput('');
      setScanError('');
      handleOpenForm(itemEncontrado);
    } else {
      setScanError(`Código não encontrado: "${codigo}"`);
      setScanInput('');
      setTimeout(() => {
        return scanRef.current?.focus();
      }, 50);
    }
  };
  const loadData = () => {
    window.api.get('/api/estoque').then(setEstoque);
    window.api.get('/api/produtos').then(setProdutos);
    window.api
      .get('/api/categorias')
      .then(setCategorias)
      .catch(() => {});
    window.api
      .get('/api/configuracoes')
      .then((configuracoes) => {
        if (
          (setEtiquetaConfig(parseEtiquetaConfig(configuracoes)),
          setImpressoraEtiquetas((configuracoes && configuracoes.impressora_etiquetas) || ''),
          configuracoes && configuracoes.tamanhos_estoque)
        )
          try {
            const tamanhosSalvos = JSON.parse(configuracoes.tamanhos_estoque);
            if (Array.isArray(tamanhosSalvos) && tamanhosSalvos.length > 0) {
              setTamanhos(tamanhosSalvos);
            }
          } catch {}
      })
      .catch(() => {});
  };
  const handleOpenForm = (item = null) => {
    if (item) {
      setEditingId(item.id);
      setForm({
        produto_id: item.produto_id,
        tamanho: item.tamanho || '',
        cor: item.cor || '',
        quantidade: item.quantidade,
        minimo: item.minimo,
        codigo_barras: item.codigo_barras || '',
      });
    } else {
      setEditingId(null);
      setForm({
        produto_id: '',
        tamanho: 'M',
        cor: '',
        quantidade: '',
        minimo: '5',
        codigo_barras: '',
      });
    }
    setShowForm(true);
  };
  const { askConfirm, showAlert, setModal, close, withLoading, modalEl } = useModal();
  useEscapeKey(showForm, () => {
    setShowForm(false);
    setEditingId(null);
  });
  useEscapeKey(showMovForm, () => fecharMovimentacao());
  useEscapeKey(modalLoteAberto, () => setModalLoteAberto(false));
  const handleSubmit = async (evt) => {
    evt.preventDefault();
    try {
      await withLoading('Salvando item de estoque...', () =>
        editingId
          ? window.api.put(`/api/estoque/${editingId}`, {
              quantidade: Number(form.quantidade),
              minimo: Number(form.minimo),
              tamanho: form.tamanho,
              cor: form.cor,
              codigo_barras: form.codigo_barras,
            })
          : window.api.post('/api/estoque', {
              ...form,
              quantidade: Number(form.quantidade),
              minimo: Number(form.minimo),
            }),
      );
      setForm({
        produto_id: '',
        tamanho: 'M',
        cor: '',
        quantidade: '',
        minimo: '5',
        codigo_barras: '',
      });
      setShowForm(false);
      setEditingId(null);
      loadData();
    } catch (err) {
      const mensagem = getErrorMessage(err);
      showAlert(mensagem, {
        title: 'Erro ao salvar',
        danger: true,
      });
    }
  };
  const handleMov = async (evt) => {
    evt.preventDefault();
    const usuario = getStoredUser();
    try {
      await withLoading('Registrando movimentação...', () =>
        window.api.post('/api/estoque/movimentacao', {
          ...movForm,
          quantidade: Number(movForm.quantidade),
          usuario_id: usuario?.id,
        }),
      );
      setMovForm({
        estoque_id: '',
        tipo: 'entrada',
        quantidade: '',
        motivo: '',
      });
      setShowMovForm(false);
      loadData();
    } catch (err) {
      const mensagem = getErrorMessage(err);
      showAlert(mensagem, {
        title: 'Erro na movimentação',
        danger: true,
      });
    }
  };
  const fecharMovimentacao = () => {
    setMovForm({
      estoque_id: '',
      tipo: 'entrada',
      quantidade: '',
      motivo: '',
    });
    setShowMovForm(false);
  };
  const handleDelete = async (id) => {
    askConfirm('Excluir este item do estoque?', async () => {
      try {
        await window.api.delete(`/api/estoque/${id}`);
        loadData();
      } catch (err) {
        showAlert(getErrorMessage(err), {
          title: 'Não foi possível excluir',
          danger: true,
        });
      }
    });
  };
  const abrirEtiqueta = (item) => {
    const produto = produtos.find((prod) => prod.id === item.produto_id);
    setModal({
      title: 'Imprimir etiqueta',
      maxWidth: 720,
      hideDefaultActions: true,
      content: (
        <EtiquetaPreviewModal
          item={item}
          produto={produto}
          config={etiquetaConfig}
          onClose={close}
          onPrint={(qtdEtiquetas) => {
            close();
            printEtiqueta(item, qtdEtiquetas);
          }}
        />
      ),
    });
  };
  const gerarEtiquetaHtml = (item, configEtiqueta) => {
    const produto = produtos.find((prod) => prod.id === item.produto_id);
    const nomeProduto = item.produto_nome || (produto ? produto.nome : '');
    const codigoBarras = item.codigo_barras || '';
    const precos = precosEtiqueta(produto, configEtiqueta.modelo);
    const barcodeHtml = barcodeSvg(codigoBarras, configEtiqueta.barcodeAltura);
    const nomeHtml = escapeHtml(nomeProduto);
    const variacaoHtml = escapeHtml(`${item.tamanho || ''} ${item.cor ? '- ' + item.cor : ''}`.trim());
    const codigoHtml = escapeHtml(codigoBarras);
    const precoHtml =
      precos.length > 0
        ? `<div class="preco">${precos.map((preco) => `<span>${escapeHtml(preco)}</span>`).join(' <span class="sep">|</span> ')}</div>`
        : '';
    return `
      <div class="etiq">
        <div class="nome">${nomeHtml}</div>
        <div class="variacao">${variacaoHtml}</div>
        <div class="bc-wrapper">
          ${barcodeHtml}
        </div>
        <div class="code">${codigoHtml}</div>
        ${precoHtml}
      </div>
    `;
  };
  const imprimirEtiquetas = async (etiquetasHtml, configEtiqueta, titulo) => {
    const tituloHtml = escapeHtml(titulo);
    const colunas = Math.max(1, Math.round(Number(configEtiqueta.colunas) || 1));
    const gapColuna = Math.max(0, Number(configEtiqueta.gapColuna) || 0);
    const larguraTotal = configEtiqueta.largura * colunas + gapColuna * (colunas - 1);
    const altura = configEtiqueta.altura;
    const linhas = [];
    for (let idx = 0; idx < etiquetasHtml.length; idx += colunas) {
      const linha = etiquetasHtml.slice(idx, idx + colunas);
      for (; linha.length < colunas;) linha.push('<div class="etiq etiq-empty"></div>');
      linhas.push(`<div class="row">${linha.join('')}</div>`);
    }
    const linhasHtml = linhas.join('');
    const documentoHtml = `<!DOCTYPE html><html><head><title>${tituloHtml}</title>
      <style>
        @page { size: ${larguraTotal}mm ${altura}mm; margin: 0; }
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
          width: ${larguraTotal}mm;
          height: ${altura}mm;
          display: flex;
          flex-direction: row;
          gap: ${gapColuna}mm;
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
          width: ${configEtiqueta.largura}mm;
          height: ${configEtiqueta.altura}mm;
          border: 1px dashed #ccc;
          padding: ${configEtiqueta.margem}mm ${Math.max(configEtiqueta.margem, 1)}mm ${Math.max(configEtiqueta.margem * 0.8, 0.8)}mm;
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
          height: ${configEtiqueta.barcodeAltura}mm;
          margin-top: 0.6mm;
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        .barcode {
          width: 100%;
          max-width: ${Math.max(configEtiqueta.largura - configEtiqueta.margem * 2, 20)}mm;
          height: ${configEtiqueta.barcodeAltura}mm;
          display: block;
        }
        .bc-wrapper svg {
          width: 100%;
          max-width: ${Math.max(configEtiqueta.largura - configEtiqueta.margem * 2, 20)}mm;
          height: ${configEtiqueta.barcodeAltura}mm;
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
      </head><body><div class="sheet">${linhasHtml}</div>`;
    if (window.electron && typeof window.electron.printEtiquetas == 'function') {
      const htmlCompleto = documentoHtml + '</body></html>';
      const tamanhoPagina = {
        width: Math.round(larguraTotal * 1e3),
        height: Math.round(altura * 1e3),
      };
      try {
        const resultado = await window.electron.printEtiquetas(
          htmlCompleto,
          impressoraEtiquetas || '',
          tamanhoPagina,
        );
        if (resultado && resultado.success === false) {
          showAlert(`Falha ao imprimir: ${resultado.reason || 'erro desconhecido'}`, {
            title: 'Impressão de etiqueta',
            danger: true,
          });
        }
      } catch (err) {
        showAlert(getErrorMessage(err), {
          title: 'Impressão de etiqueta',
          danger: true,
        });
      }
      return;
    }
    const janela = window.open('', '_blank');
    if (janela) {
      janela.document.write(
        documentoHtml +
          `
      <script>window.addEventListener('load', function(){ setTimeout(function(){ window.print(); }, 250); });<\/script>
      </body></html>`,
      );
      janela.document.close();
    }
  };
  const printEtiqueta = (item, quantidade = 1) => {
    const config = etiquetaConfig || DEFAULT_ETIQUETA_CONFIG;
    const etiquetaHtml = gerarEtiquetaHtml(item, config);
    const etiquetas = Array.from(
      {
        length: quantidade,
      },
      () => etiquetaHtml,
    );
    const nomeProduto = item.produto_nome || produtos.find((prod) => prod.id === item.produto_id)?.nome || '';
    imprimirEtiquetas(etiquetas, config, `Etiqueta - ${nomeProduto}`);
  };
  const imprimirLote = (itensLote) => {
    const config = etiquetaConfig || DEFAULT_ETIQUETA_CONFIG;
    const etiquetas = [];
    for (const { item, qtd } of itensLote) {
      const html = gerarEtiquetaHtml(item, config);
      for (let idx = 0; idx < qtd; idx++) etiquetas.push(html);
    }
    imprimirEtiquetas(etiquetas, config, 'Etiquetas em lote');
  };
  const filteredEstoque = estoque.filter((item) => {
    if (filtroCategoria === 'sem') {
      if (item.categoria_id) return false;
    } else if (filtroCategoria !== '' && Number(item.categoria_id) !== Number(filtroCategoria)) return false;
    return search
      ? fuzzyMatch(item.produto_nome, search) ||
          fuzzyMatch(item.tamanho, search) ||
          fuzzyMatch(item.cor, search) ||
          (item.codigo_barras || '').includes(search)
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
        {!isVendedor && (
          <div
            style={{
              display: 'flex',
              gap: 8,
            }}
          >
            <button
              className={scanMode ? 'btn-success' : 'btn-secondary'}
              onClick={() => setScanMode(!scanMode)}
            >
              {scanMode ? '✓ Modo Scan' : 'Modo Scan'}
            </button>
            <button
              className="btn-warning"
              onClick={() => {
                setMovForm({
                  estoque_id: '',
                  tipo: 'entrada',
                  quantidade: '',
                  motivo: '',
                });
                setShowMovForm(true);
              }}
            >
              Movimentação
            </button>
            <button className="btn-primary" onClick={() => handleOpenForm()}>
              + Novo Item
            </button>
          </div>
        )}
      </div>
      {scanMode && (
        <div
          className="card"
          style={{
            marginBottom: 16,
            background: 'var(--accent)',
            color: '#000',
          }}
        >
          <form
            onSubmit={handleScanSubmit}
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
              ref={scanRef}
              value={scanInput}
              onChange={(evt) => setScanInput(evt.target.value)}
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
          {scanError && (
            <p
              style={{
                marginTop: 8,
                color: 'crimson',
                fontWeight: 700,
              }}
            >
              {scanError}
            </p>
          )}
        </div>
      )}
      {showForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
              {editingId ? 'Editar Item de Estoque' : 'Adicionar Item ao Estoque'}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                {!editingId && (
                  <div
                    className="form-group"
                    style={{
                      flex: 2,
                    }}
                  >
                    <label>Produto *</label>
                    <select
                      value={form.produto_id}
                      onChange={(evt) =>
                        setForm({
                          ...form,
                          produto_id: evt.target.value,
                        })
                      }
                      required
                      autoFocus
                    >
                      <option value="">Selecione...</option>
                      {produtos.map((produto) => (
                        <option key={produto.id} value={produto.id}>
                          {produto.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {editingId && (
                  <div
                    className="form-group"
                    style={{
                      flex: 2,
                    }}
                  >
                    <label>Produto</label>
                    <input
                      value={produtos.find((produto) => produto.id === form.produto_id)?.nome || ''}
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
                    value={form.tamanho}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        tamanho: evt.target.value,
                      })
                    }
                  >
                    {tamanhos.map((tamanho) => (
                      <option key={tamanho} value={tamanho}>
                        {tamanho}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Cor *</label>
                  <input
                    value={form.cor}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        cor: evt.target.value,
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
                    value={form.quantidade}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        quantidade: evt.target.value,
                      })
                    }
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Mínimo</label>
                  <input
                    type="number"
                    value={form.minimo}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        minimo: evt.target.value,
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
                    value={form.codigo_barras}
                    onChange={(evt) =>
                      setForm({
                        ...form,
                        codigo_barras: evt.target.value,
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
                    setShowForm(false);
                    setEditingId(null);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  {editingId ? 'Atualizar' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showMovForm && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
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
            <form onSubmit={handleMov}>
              <div className="form-row">
                <div
                  className="form-group"
                  style={{
                    flex: 2,
                  }}
                >
                  <label>Item de Estoque *</label>
                  <select
                    value={movForm.estoque_id}
                    onChange={(evt) =>
                      setMovForm({
                        ...movForm,
                        estoque_id: evt.target.value,
                      })
                    }
                    required
                    autoFocus
                  >
                    <option value="">Selecione...</option>
                    {estoque.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.produto_nome} - {item.tamanho}/{item.cor} (Qtd: {item.quantidade})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Tipo *</label>
                  <select
                    value={movForm.tipo}
                    onChange={(evt) =>
                      setMovForm({
                        ...movForm,
                        tipo: evt.target.value,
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
                    value={movForm.quantidade}
                    onChange={(evt) =>
                      setMovForm({
                        ...movForm,
                        quantidade: evt.target.value,
                      })
                    }
                    required
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Motivo</label>
                <input
                  value={movForm.motivo}
                  onChange={(evt) =>
                    setMovForm({
                      ...movForm,
                      motivo: evt.target.value,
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
                <button type="button" className="btn-secondary" onClick={fecharMovimentacao}>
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
            value={search}
            onChange={(evt) => setSearch(evt.target.value)}
            style={{
              width: 300,
            }}
          />
          <select
            value={filtroCategoria}
            onChange={(evt) => setFiltroCategoria(evt.target.value)}
            style={{
              minWidth: 180,
            }}
            title="Filtrar por categoria"
          >
            <option value="">Todas as categorias</option>
            <option value="sem">Sem categoria</option>
            {categorias.map((categoria) => (
              <option key={categoria.id} value={categoria.id}>
                {categoria.nome}
              </option>
            ))}
          </select>
          <button
            className="btn-secondary"
            onClick={() => {
              const escaparCsv = (valor) => {
                const texto = String(valor ?? '');
                return /[",\n\r]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
              };
              let csv = `Produto,Categoria,Tamanho,Cor,Quantidade,Mínimo,Status
`;
              filteredEstoque.forEach((item) => {
                const situacao =
                  item.quantidade <= 0 ? 'Sem estoque' : item.quantidade <= item.minimo ? 'Baixo' : 'OK';
                csv +=
                  [
                    item.produto_nome,
                    item.categoria_nome || '-',
                    item.tamanho,
                    item.cor,
                    item.quantidade,
                    item.minimo,
                    situacao,
                  ]
                    .map(escaparCsv)
                    .join(',') +
                  `
`;
              });
              const blob = new Blob([csv], {
                type: 'text/csv',
              });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = `estoque-${new Date().toISOString().split('T')[0]}.csv`;
              link.click();
              URL.revokeObjectURL(url);
            }}
          >
            Exportar CSV
          </button>
          <button
            className="btn-secondary"
            onClick={() => {
              const cabecalhos = ['Produto', 'Categoria', 'Tamanho', 'Cor', 'Qtd', 'Mín', 'Status'];
              const dados = filteredEstoque.map((item) => [
                item.produto_nome,
                item.categoria_nome || '-',
                item.tamanho,
                item.cor,
                item.quantidade,
                item.minimo,
                item.quantidade <= 0 ? 'Sem estoque' : item.quantidade <= item.minimo ? 'Baixo' : 'OK',
              ]);
              const totalItens = filteredEstoque.length;
              const totalBaixo = filteredEstoque.filter((item) => item.quantidade <= item.minimo).length;
              const filtroTexto = `Filtro: ${filtroCategoria === '' ? 'Todas as categorias' : filtroCategoria === 'sem' ? 'Sem categoria' : (categorias.find((categoria) => String(categoria.id) === String(filtroCategoria)) || {}).nome || '—'}${search ? ` | Busca: "${search}"` : ''}`;
              exportPDF({
                title: 'Relatório de Estoque',
                headers: cabecalhos,
                data: dados,
                footer: `${filtroTexto} • ${totalItens} itens | ${totalBaixo} com estoque baixo`,
                filename: `estoque-${new Date().toISOString().split('T')[0]}.pdf`,
              });
            }}
          >
            Exportar PDF
          </button>
          {!isVendedor && (
            <button
              className="btn-primary"
              onClick={() => {
                setCategoriaLote(filtroCategoria);
                setModoQtdCategoria('fixa');
                setQtdFixa(1);
                setModoLote('categoria');
                setSelecaoLote({});
                setModoQtdSelecao('editavel');
                setModalLoteAberto(true);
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
                {!isVendedor && <th>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {filteredEstoque.map((item) => (
                <tr key={item.id}>
                  <td>{item.produto_nome}</td>
                  <td>{item.tamanho || '-'}</td>
                  <td>{item.cor || '-'}</td>
                  <td
                    style={{
                      fontWeight: 600,
                    }}
                  >
                    {item.quantidade}
                  </td>
                  <td>{item.minimo}</td>
                  <td
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {item.codigo_barras || '-'}
                  </td>
                  <td>
                    {item.quantidade <= 0 && <span className="badge badge-danger">Sem estoque</span>}
                    {item.quantidade > 0 && item.quantidade <= item.minimo && (
                      <span className="badge badge-warning">Baixo</span>
                    )}
                    {item.quantidade > item.minimo && <span className="badge badge-success">OK</span>}
                  </td>
                  {!isVendedor && (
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
                        onClick={() => handleOpenForm(item)}
                      >
                        Editar
                      </button>
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        disabled={!item.codigo_barras}
                        title={item.codigo_barras ? 'Imprimir etiqueta' : 'Sem código de barras'}
                        onClick={() => abrirEtiqueta(item)}
                      >
                        Etiqueta
                      </button>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '4px 10px',
                          fontSize: 12,
                        }}
                        onClick={() => handleDelete(item.id)}
                      >
                        Excluir
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          {filteredEstoque.length === 0 && (
            <p
              style={{
                textAlign: 'center',
                padding: 20,
                color: 'var(--text-secondary)',
              }}
            >
              {search ? 'Nenhum item encontrado' : 'Nenhum item em estoque'}
            </p>
          )}
        </div>
      </div>
      {modalLoteAberto &&
        (() => {
          const itensCategoria = estoque.filter((item) =>
            categoriaLote === 'sem'
              ? !item.categoria_id
              : categoriaLote === ''
                ? true
                : Number(item.categoria_id) === Number(categoriaLote),
          );
          const qtdFixaNumero = Math.max(1, Math.min(99, Number(qtdFixa) || 1));
          const itensImpressao = (
            modoLote === 'selecao'
              ? itensCategoria
                  .filter((item) => selecaoLote[item.id] !== undefined)
                  .map((item) => ({
                    item,
                    qtd:
                      modoQtdSelecao === 'estoque'
                        ? Math.max(0, Number(item.quantidade) || 0)
                        : Math.max(1, Math.min(99, Number(selecaoLote[item.id]) || 1)),
                  }))
              : itensCategoria.map((item) => ({
                  item,
                  qtd:
                    modoQtdCategoria === 'estoque'
                      ? Math.max(0, Number(item.quantidade) || 0)
                      : qtdFixaNumero,
                }))
          ).filter((entrada) => entrada.qtd > 0);
          const itensSemCodigo = itensImpressao
            .filter((entrada) => !entrada.item.codigo_barras)
            .map((entrada) => entrada.item);
          const totalEtiquetas = itensImpressao.reduce((total, entrada) => total + entrada.qtd, 0);
          const impressaoBloqueada = itensSemCodigo.length > 0 || itensImpressao.length === 0;
          return (
            <div className="modal-overlay" onClick={() => setModalLoteAberto(false)}>
              <div
                className="modal"
                onClick={(evt) => evt.stopPropagation()}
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
                  <select value={categoriaLote} onChange={(evt) => setCategoriaLote(evt.target.value)}>
                    <option value="">Todas as categorias</option>
                    <option value="sem">Sem categoria</option>
                    {categorias.map((categoria) => (
                      <option key={categoria.id} value={categoria.id}>
                        {categoria.nome}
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
                      <input
                        type="radio"
                        checked={modoLote === 'categoria'}
                        onChange={() => setModoLote('categoria')}
                      />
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
                      <input
                        type="radio"
                        checked={modoLote === 'selecao'}
                        onChange={() => setModoLote('selecao')}
                      />
                      Selecionar produtos
                    </label>
                  </div>
                </div>
                {modoLote === 'categoria' && (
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
                        <input
                          type="radio"
                          checked={modoQtdCategoria === 'fixa'}
                          onChange={() => setModoQtdCategoria('fixa')}
                        />
                        Quantidade fixa:
                        <input
                          type="number"
                          min="1"
                          max="99"
                          value={qtdFixa}
                          onChange={(evt) => setQtdFixa(evt.target.value)}
                          onFocus={() => setModoQtdCategoria('fixa')}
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
                        <input
                          type="radio"
                          checked={modoQtdCategoria === 'estoque'}
                          onChange={() => setModoQtdCategoria('estoque')}
                        />
                        = Quantidade em estoque
                      </label>
                    </div>
                  </div>
                )}
                {modoLote === 'selecao' && (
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
                        <input
                          type="radio"
                          checked={modoQtdSelecao === 'editavel'}
                          onChange={() => setModoQtdSelecao('editavel')}
                        />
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
                        <input
                          type="radio"
                          checked={modoQtdSelecao === 'estoque'}
                          onChange={() => setModoQtdSelecao('estoque')}
                        />
                        = Quantidade em estoque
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
                        onClick={() =>
                          setSelecaoLote(
                            Object.fromEntries(
                              itensCategoria.map((item) => [item.id, selecaoLote[item.id] ?? 1]),
                            ),
                          )
                        }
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
                        onClick={() => setSelecaoLote({})}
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
                          {itensCategoria.map((item) => {
                            const selecionado = selecaoLote[item.id] !== undefined;
                            return (
                              <tr key={item.id}>
                                <td
                                  style={{
                                    textAlign: 'center',
                                  }}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selecionado}
                                    onChange={() => {
                                      setSelecaoLote((selecaoAnterior) => {
                                        const novaSelecao = {
                                          ...selecaoAnterior,
                                        };
                                        if (novaSelecao[item.id] !== undefined) {
                                          delete novaSelecao[item.id];
                                        } else {
                                          novaSelecao[item.id] = 1;
                                        }
                                        return novaSelecao;
                                      });
                                    }}
                                  />
                                </td>
                                <td>
                                  {item.produto_nome}{' '}
                                  <span
                                    style={{
                                      color: 'var(--text-secondary)',
                                      fontSize: 12,
                                    }}
                                  >
                                    ({item.tamanho || '-'}/{item.cor || '-'})
                                  </span>
                                  {!item.codigo_barras && (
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
                                <td>{item.quantidade}</td>
                                <td>
                                  {selecionado && modoQtdSelecao === 'editavel' ? (
                                    <input
                                      type="number"
                                      min="1"
                                      max="99"
                                      value={selecaoLote[item.id]}
                                      onChange={(evt) =>
                                        setSelecaoLote((anterior) => ({
                                          ...anterior,
                                          [item.id]: evt.target.value,
                                        }))
                                      }
                                      style={{
                                        width: 70,
                                      }}
                                    />
                                  ) : selecionado ? (
                                    <span
                                      style={{
                                        color: 'var(--text-secondary)',
                                      }}
                                    >
                                      {item.quantidade}
                                    </span>
                                  ) : null}
                                </td>
                              </tr>
                            );
                          })}
                          {itensCategoria.length === 0 && (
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
                    <strong>{itensImpressao.length}</strong> item(ns) na seleção
                  </div>
                  <div>
                    <strong>{totalEtiquetas}</strong> etiqueta(s) serão impressas
                  </div>
                </div>
                {itensSemCodigo.length > 0 && (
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
                    <strong>⚠ {itensSemCodigo.length} item(ns) sem código de barras:</strong>
                    <ul
                      style={{
                        margin: '6px 0 0 18px',
                        maxHeight: 140,
                        overflowY: 'auto',
                        paddingRight: 8,
                      }}
                    >
                      {itensSemCodigo.slice(0, 20).map((item) => (
                        <li key={item.id}>
                          {item.produto_nome} ({item.tamanho || '-'}/{item.cor || '-'})
                        </li>
                      ))}
                      {itensSemCodigo.length > 20 && <li>…e mais {itensSemCodigo.length - 20}</li>}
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
                  <button type="button" className="btn-secondary" onClick={() => setModalLoteAberto(false)}>
                    Cancelar
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={impressaoBloqueada}
                    onClick={() => {
                      imprimirLote(itensImpressao);
                      setModalLoteAberto(false);
                    }}
                  >
                    Imprimir {totalEtiquetas} etiqueta{totalEtiquetas !== 1 ? 's' : ''}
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
