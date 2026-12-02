import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitirNfce } from '../api/nfce';
import { useModal } from '../components/Modal';
import { buildDanfceHTML } from '../utils/danfce';
import { parseApiError } from '../utils/errors';
import { fuzzyMatch, normalize } from '../utils/fuzzySearch';
import { buildPixPayload } from '../utils/pix';
import { buildReceiptHTML } from '../utils/receipt';
import { useEscapeKey } from '../utils/useEscapeKey';
const round2 = (valor) => Math.round((Number(valor) || 0) * 100) / 100;
// Quantos produtos a busca do PDV desenha de uma vez (o resto aparece refinando a busca).
const LIMITE_LISTA_PRODUTOS = 60;
export default function PDV({ user, onClose, onCartChange }) {
  const [produtos, setProdutos] = useState([]);
  const [estoque, setEstoque] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [promocoes, setPromocoes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [cart, setCart] = useState([]);
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedVendedor, setSelectedVendedor] = useState(null);
  const [saleVendedor, setSaleVendedor] = useState(null);
  const [saleCaixa, setSaleCaixa] = useState(null);
  const [showVendedorSelect, setShowVendedorSelect] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [cashFieldVisible, setCashFieldVisible] = useState(false);
  const cashInputRef = useRef(null);
  useEffect(() => {
    if (cashFieldVisible && cashInputRef.current) {
      cashInputRef.current.focus();
    }
  }, [cashFieldVisible]);
  const [cashGiven, setCashGiven] = useState('');
  const [showCheckout, setShowCheckout] = useState(false);
  const [showClientSelect, setShowClientSelect] = useState(false);
  const [showNewClient, setShowNewClient] = useState(false);
  const [newClientForm, setNewClientForm] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
    endereco: '',
  });
  const [completedSale, setCompletedSale] = useState(null);
  const [salePaymentInfo, setSalePaymentInfo] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [nfceEstado, setNfceEstado] = useState({
    status: 'idle',
    nota: null,
    error: null,
  });
  const [mostrarModalNfce, setMostrarModalNfce] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [descontoGlobal, setDescontoGlobal] = useState('');
  const [descontoGlobalTipo, setDescontoGlobalTipo] = useState('percentual');
  const [descontoGlobal2, setDescontoGlobal2] = useState('');
  const [descontoGlobalTipo2, setDescontoGlobalTipo2] = useState('fixo');
  const [barcodeMode, setBarcodeMode] = useState(false);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [barcodeError, setBarcodeError] = useState('');
  const barcodeInputRef = useRef(null);
  const [clienteSearch, setClienteSearch] = useState('');
  const [vendedorSearch, setVendedorSearch] = useState('');
  const [parcelas, setParcelas] = useState(1);
  const [frete, setFrete] = useState('');
  const [formasPagamento, setFormasPagamento] = useState([]);
  const [config, setConfig] = useState({});
  useRef(null);
  const receiptRef = useRef(null);
  const autorizandoRef = useRef(false);
  // Pagamento misto (duas formas), vencimento do fiado, seletor de variação,
  // leitura contínua e fiado em aberto por cliente.
  const [pagMisto, setPagMisto] = useState(false);
  const [valorParte1, setValorParte1] = useState('');
  const [segundaForma, setSegundaForma] = useState('');
  const [vencimentoFiado, setVencimentoFiado] = useState('');
  const [variacaoProduto, setVariacaoProduto] = useState(null);
  const [barcodeUltimo, setBarcodeUltimo] = useState('');
  const [fiadoAbertos, setFiadoAbertos] = useState([]);
  const [toast, setToast] = useState(null);
  const [descontoAuth, setDescontoAuth] = useState(null);
  const [heldSales, setHeldSales] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pdv_held_sales') || '[]');
    } catch {
      return [];
    }
  });
  const [showHoldList, setShowHoldList] = useState(false);
  const [holdLabelPrompt, setHoldLabelPrompt] = useState(null);
  const persistHeldSales = (lista) => {
    setHeldSales(lista);
    try {
      localStorage.setItem('pdv_held_sales', JSON.stringify(lista));
    } catch {}
  };
  const holdSale = (etiqueta) => {
    if (cart.length === 0) return;
    const vendaEmEspera = {
      id: Date.now(),
      label: etiqueta || `Venda ${new Date().toLocaleTimeString('pt-BR')}`,
      cart,
      cliente: selectedClient,
      vendedor: selectedVendedor,
      descontoGlobal,
      descontoGlobalTipo,
      descontoGlobal2,
      descontoGlobalTipo2,
      savedAt: new Date().toISOString(),
    };
    persistHeldSales([vendaEmEspera, ...heldSales]);
    setCart([]);
    setSelectedClient(null);
    setSelectedVendedor(null);
    setDescontoGlobal('');
    setDescontoGlobal2('');
    setHoldLabelPrompt(null);
  };
  const resumeHold = (vendaRetomada) => {
    if (cart.length > 0) {
      showAlert('Finalize ou limpe o carrinho atual antes de retomar uma venda em espera.');
      return;
    }
    // O carrinho foi guardado com os preços da hora; preço, promoção e saldo
    // podem ter mudado desde então.
    const avisos = [];
    const carrinhoAtualizado = [];
    for (const item of vendaRetomada.cart || []) {
      const produto = produtos.find((p) => p.id === item.produto_id);
      const itemEstoque = estoque.find((e) => e.id === item.estoque_id);
      const nome = `${item.produto_nome}${item.tamanho || item.cor ? ` (${item.tamanho || '-'}/${item.cor || '-'})` : ''}`;
      if (!produto || !itemEstoque || itemEstoque.quantidade <= 0) {
        avisos.push(`${nome}: sem estoque — removido`);
        continue;
      }
      const { preco, promo } = precoComPromocao(produto);
      const quantidade = Math.min(item.quantidade, itemEstoque.quantidade);
      if (quantidade < item.quantidade) avisos.push(`${nome}: quantidade reduzida para ${quantidade}`);
      if (Math.abs(preco - Number(item.preco_unitario)) > 0.004) {
        avisos.push(
          `${nome}: preço atualizado de ${formatCurrency(item.preco_unitario)} para ${formatCurrency(preco)}`,
        );
      }
      carrinhoAtualizado.push({
        ...item,
        quantidade,
        categoria_id: produto.categoria_id,
        preco_unitario: preco,
        preco_original: produto.preco_venda,
        preco_av: Number(produto.preco_av) || 0,
        preco_custo: Number(produto.preco_custo) || 0,
        promo_aplicada: promo,
      });
    }
    setCart(carrinhoAtualizado);
    if (avisos.length > 0) {
      showAlert(`A venda em espera foi atualizada:\n${avisos.join('\n')}`);
    }
    setSelectedClient(vendaRetomada.cliente || null);
    setSelectedVendedor(vendaRetomada.vendedor || null);
    setDescontoGlobal(vendaRetomada.descontoGlobal || '');
    setDescontoGlobalTipo(vendaRetomada.descontoGlobalTipo || 'percentual');
    setDescontoGlobal2(vendaRetomada.descontoGlobal2 || '');
    setDescontoGlobalTipo2(vendaRetomada.descontoGlobalTipo2 || 'fixo');
    persistHeldSales(heldSales.filter((espera) => espera.id !== vendaRetomada.id));
    setShowHoldList(false);
  };
  const removeHold = (esperaId) => {
    persistHeldSales(heldSales.filter((espera) => espera.id !== esperaId));
  };
  const { showAlert, askConfirm, askInput, withLoading, modalEl } = useModal();
  const confirmCancel = () =>
    askConfirm(
      'Cancelar venda? Os itens do carrinho serão perdidos.',
      () => {
        setCart([]);
        setDescontoGlobal('');
        setDescontoGlobal2('');
        setDescontoGlobalTipo('percentual');
        setDescontoGlobalTipo2('fixo');
      },
      {
        confirmLabel: 'Cancelar Venda',
      },
    );
  useEffect(() => {
    loadData();
  }, []);
  const closeBarcodeMode = () => {
    var elementoAtivo;
    if (!((elementoAtivo = document.activeElement) == null)) {
      elementoAtivo.blur();
    }
    setBarcodeMode(false);
    setBarcodeInput('');
    setBarcodeError('');
    setBarcodeUltimo('');
  };
  const closeCheckout = () => {
    var elementoAtivo;
    if (!((elementoAtivo = document.activeElement) == null)) {
      elementoAtivo.blur();
    }
    setShowCheckout(false);
  };
  useEffect(() => {
    if (barcodeMode) {
      setBarcodeInput('');
      setBarcodeError('');
      setTimeout(() => {
        return barcodeInputRef.current?.focus();
      }, 50);
    }
  }, [barcodeMode]);
  const loadData = () => {
    const avisarFalha = (err) =>
      showAlert(
        `Não foi possível carregar produtos e estoque (${parseApiError(err).cleanMsg || 'sem resposta do servidor'}). Feche e abra o PDV de novo.`,
      );
    window.api.get('/api/produtos').then(setProdutos).catch(avisarFalha);
    window.api
      .get('/api/estoque')
      .then(setEstoque)
      .catch(() => {});
    window.api
      .get('/api/clientes')
      .then(setClientes)
      .catch(() => {});
    window.api
      .get('/api/usuarios')
      .then((lista) =>
        setVendedores(
          lista.filter(
            (usuario) => usuario.ativo && ['vendedor', 'caixa', 'gerente'].includes(usuario.cargo),
          ),
        ),
      )
      .catch(() => {});
    window.api
      .get('/api/promocoes/ativas')
      .then(setPromocoes)
      .catch(() => {});
    window.api
      .get('/api/fiado/clientes')
      .then(setFiadoAbertos)
      .catch(() => {});
    window.api
      .get('/api/formas-pagamento')
      .then((lista) => setFormasPagamento(lista.filter((forma) => forma.ativa)))
      .catch(() => {});
    window.api
      .get('/api/configuracoes')
      .then(setConfig)
      .catch(() => {});
  };
  useEffect(() => {
    const handleKeyDown = (evt) => {
      if (
        (evt.key === 'F2' &&
          cart.length > 0 &&
          !showReceipt &&
          !descontoAuth &&
          (evt.preventDefault(), setShowCheckout(true)),
        evt.key === 'F4' && cart.length > 0 && (evt.preventDefault(), confirmCancel()),
        evt.key === 'Enter' && searchTerm && /^\d{8,}$/.test(searchTerm))
      ) {
        evt.preventDefault();
        const produtoEncontrado = findByBarcode(searchTerm);
        if (produtoEncontrado) {
          const estoqueEncontrado = findEstoqueByBarcode(searchTerm);
          addToCart(produtoEncontrado, estoqueEncontrado);
        } else showAlert('Produto com código de barras não encontrado');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, searchTerm, produtos, showCheckout, showReceipt, completedSale, descontoAuth]);
  const findByBarcode = (codigo) => {
    const codigoLimpo = codigo.trim();
    const estoqueItem = estoque.find((item) => item.codigo_barras && item.codigo_barras === codigoLimpo);
    return estoqueItem
      ? produtos.find((produto) => produto.id === estoqueItem.produto_id) || null
      : produtos.find((produto) => produto.codigo_barras && produto.codigo_barras === codigoLimpo) || null;
  };
  const findEstoqueByBarcode = (codigo) => {
    const codigoLimpo = codigo.trim();
    const estoqueItem = estoque.find(
      (item) => item.codigo_barras && item.codigo_barras === codigoLimpo && item.quantidade > 0,
    );
    if (estoqueItem) return estoqueItem;
    const produtoEncontrado = produtos.find(
      (produto) => produto.codigo_barras && produto.codigo_barras === codigoLimpo,
    );
    return (
      (produtoEncontrado &&
        estoque.find((item) => item.produto_id === produtoEncontrado.id && item.quantidade > 0)) ||
      null
    );
  };
  const handleBarcodeSubmit = (evt) => {
    if ((evt.preventDefault(), !barcodeInput.trim())) return;
    const produtoEncontrado = findByBarcode(barcodeInput);
    if (produtoEncontrado) {
      const estoqueEncontrado = findEstoqueByBarcode(barcodeInput);
      // Leitura contínua: a janela fica aberta para a próxima peça (Esc encerra).
      if (addToCart(produtoEncontrado, estoqueEncontrado)) {
        setBarcodeUltimo(
          `${produtoEncontrado.nome}${estoqueEncontrado && (estoqueEncontrado.tamanho || estoqueEncontrado.cor) ? ` (${estoqueEncontrado.tamanho || '-'}/${estoqueEncontrado.cor || '-'})` : ''}`,
        );
        setBarcodeError('');
      } else {
        setBarcodeUltimo('');
      }
      setBarcodeInput('');
      setTimeout(() => {
        return barcodeInputRef.current?.focus();
      }, 50);
    } else {
      setBarcodeUltimo('');
      setBarcodeError(`Produto não encontrado: "${barcodeInput}"`);
      setBarcodeInput('');
      setTimeout(() => {
        return barcodeInputRef.current?.focus();
      }, 50);
    }
  };
  const [categoryFilter, setCategoryFilter] = useState(null);
  const [showProductModal, setShowProductModal] = useState(false);
  const [manualSearch, setManualSearch] = useState(false);
  const productModalInputRef = useRef(null);
  const closeProductModal = () => {
    var elementoAtivo;
    if (!((elementoAtivo = document.activeElement) == null)) {
      elementoAtivo.blur();
    }
    setShowProductModal(false);
  };
  useEscapeKey(mostrarModalNfce, () => setMostrarModalNfce(false));
  useEscapeKey(showProductModal, closeProductModal);
  useEscapeKey(showClientSelect, () => setShowClientSelect(false));
  useEscapeKey(showNewClient, () => setShowNewClient(false));
  useEscapeKey(showVendedorSelect, () => setShowVendedorSelect(false));
  useEscapeKey(barcodeMode, closeBarcodeMode);
  useEscapeKey(showCheckout, closeCheckout);
  useEscapeKey(!!variacaoProduto, () => setVariacaoProduto(null));
  useEscapeKey(showReceipt && !!completedSale, () => fecharRecibo());
  useEscapeKey(!!holdLabelPrompt, () => setHoldLabelPrompt(null));
  useEscapeKey(showHoldList, () => setShowHoldList(false));
  useEscapeKey(!!descontoAuth, () => setDescontoAuth(null));
  useEffect(() => {
    if (showProductModal) {
      setSearchTerm('');
      setSearchResults([]);
      setCategoryFilter(null);
      setTimeout(() => {
        return productModalInputRef.current?.focus();
      }, 50);
    }
  }, [showProductModal]);
  const searchProduct = useCallback(
    (termo) => {
      if (!termo) {
        setSearchResults([]);
        return;
      }
      const produtoIdsPorCodigo = estoque
        .filter((item) => item.codigo_barras && item.codigo_barras.includes(termo))
        .map((item) => item.produto_id);
      const resultados = produtos.filter((produto) => {
        const correspondeNome = fuzzyMatch(produto.nome, termo);
        const correspondeCodigo = produto.codigo_barras && produto.codigo_barras === termo;
        const correspondeEstoque = produtoIdsPorCodigo.includes(produto.id);
        return (
          (correspondeNome || correspondeCodigo || correspondeEstoque) &&
          (!categoryFilter || produto.categoria_id === categoryFilter)
        );
      });
      setSearchResults(resultados);
    },
    [produtos, estoque, categoryFilter],
  );
  useEffect(() => {
    if (manualSearch) {
      searchProduct(searchTerm);
    }
  }, [searchTerm, searchProduct, manualSearch]);
  // Produtos sem nenhuma unidade em estoque não aparecem na busca do PDV (não podem ser vendidos).
  const idsComEstoque = useMemo(
    () => new Set(estoque.filter((item) => item.quantidade > 0).map((item) => item.produto_id)),
    [estoque],
  );
  const categoriasFiltro = useMemo(() => {
    const mapaCategorias = new Map();
    produtos.forEach((produto) => {
      if (!idsComEstoque.has(produto.id)) return;
      if (produto.categoria_id && produto.categoria_nome && !mapaCategorias.has(produto.categoria_id)) {
        mapaCategorias.set(produto.categoria_id, produto.categoria_nome);
      }
    });
    return Array.from(mapaCategorias.entries())
      .map(([categoriaId, categoriaNome]) => ({
        id: categoriaId,
        nome: categoriaNome,
      }))
      .sort((catA, catB) => catA.nome.localeCompare(catB.nome));
  }, [produtos, idsComEstoque]);
  // Estoque disponível indexado por produto: a lista não varre o estoque
  // inteiro para cada linha a cada tecla.
  const estoquePorProduto = useMemo(() => {
    const mapa = new Map();
    for (const item of estoque) {
      if (item.quantidade <= 0) continue;
      if (!mapa.has(item.produto_id)) mapa.set(item.produto_id, []);
      mapa.get(item.produto_id).push(item);
    }
    return mapa;
  }, [estoque]);
  const produtosModal = (
    searchTerm
      ? searchResults
      : categoryFilter
        ? produtos.filter((produto) => produto.categoria_id === categoryFilter)
        : produtos
  ).filter((produto) => idsComEstoque.has(produto.id));
  const handleSearchChange = (evt) => {
    setSearchTerm(evt.target.value);
    // O efeito abaixo (manualSearch) já refaz a busca — chamar aqui duplicava o trabalho a cada tecla.
    setManualSearch(true);
    setSearchActive(true);
  };
  const precoComPromocao = (produto) => {
    const promocaoProduto = promocoes.find(
      (promo) =>
        promo.aplicavel_a === 'produto' &&
        promo.regras &&
        promo.regras.some((regra) => Number(regra.produto_id) === produto.id),
    );
    let preco = Number(produto.preco_venda) || 0;
    if (promocaoProduto) {
      preco =
        promocaoProduto.tipo === 'percentual'
          ? preco * (1 - promocaoProduto.valor / 100)
          : Math.max(0, preco - promocaoProduto.valor);
    }
    // Centavos inteiros: é o que o servidor grava e o que vai para a NFC-e.
    return { preco: round2(preco), promo: promocaoProduto ? promocaoProduto.nome : null };
  };
  const addToCart = (produto, estoqueItemOverride = null) => {
    // Produto com mais de um tamanho/cor disponível: quem vende escolhe qual
    // (antes baixava sempre a primeira variação com saldo).
    if (!estoqueItemOverride) {
      const variacoes = estoquePorProduto.get(produto.id) || [];
      if (variacoes.length > 1) {
        setVariacaoProduto(produto);
        return false;
      }
    }
    const itemEstoque =
      estoqueItemOverride || estoque.find((item) => item.produto_id === produto.id && item.quantidade > 0);
    if (!itemEstoque) {
      showAlert('Produto sem estoque disponível');
      return false;
    }
    try {
      const recentesJson = localStorage.getItem('pdv_recent_products');
      const recentes = (recentesJson ? JSON.parse(recentesJson) : []).filter(
        (recenteId) => recenteId !== produto.id,
      );
      recentes.unshift(produto.id);
      localStorage.setItem('pdv_recent_products', JSON.stringify(recentes.slice(0, 10)));
    } catch {}
    const { preco: precoFinal, promo: promoAplicada } = precoComPromocao(produto);
    const itemCarrinho = cart.find((item) => item.estoque_id === itemEstoque.id);
    if (itemCarrinho) {
      if (itemCarrinho.quantidade >= itemEstoque.quantidade) {
        showAlert('Estoque insuficiente');
        return false;
      }
      setCart(
        cart.map((item) =>
          item.estoque_id === itemEstoque.id
            ? {
                ...item,
                quantidade: item.quantidade + 1,
              }
            : item,
        ),
      );
    } else
      setCart([
        ...cart,
        {
          estoque_id: itemEstoque.id,
          produto_id: produto.id,
          produto_nome: produto.nome,
          categoria_id: produto.categoria_id,
          preco_unitario: precoFinal,
          preco_original: produto.preco_venda,
          preco_av: Number(produto.preco_av) || 0,
          preco_custo: Number(produto.preco_custo) || 0,
          promo_aplicada: promoAplicada,
          quantidade: 1,
          desconto_item: 0,
          tamanho: itemEstoque.tamanho,
          cor: itemEstoque.cor,
        },
      ]);
    return true;
    setSearchTerm('');
    setSearchResults([]);
  };
  useEffect(() => {
    if (onCartChange) {
      onCartChange(cart);
    }
  }, [cart]);
  // Desconto em um item do carrinho: "10%" ou valor em R$ por unidade. Entra no
  // desconto total da venda e conta para o limite que exige senha.
  const definirDescontoItem = (item) => {
    askInput(
      `Desconto em "${item.produto_nome}" — digite um percentual (ex.: 10%) ou o valor em R$ por unidade. Vazio remove.`,
      (texto) => {
        const bruto = String(texto || '').trim().replace(',', '.');
        let desconto = 0;
        if (bruto.endsWith('%')) desconto = item.preco_unitario * (Number(bruto.slice(0, -1)) / 100);
        else if (bruto) desconto = Number(bruto);
        if (!Number.isFinite(desconto) || desconto < 0) {
          showAlert('Desconto inválido');
          return;
        }
        desconto = Math.min(round2(desconto), item.preco_unitario);
        setCart((atual) =>
          atual.map((linha) => (linha.estoque_id === item.estoque_id ? { ...linha, desconto_item: desconto } : linha)),
        );
      },
      {
        title: 'Desconto no item',
        placeholder: 'Ex.: 10% ou 5,00',
        defaultValue: item.desconto_item ? String(item.desconto_item) : '',
        confirmLabel: 'Aplicar',
        danger: false,
      },
    );
  };
  const removeFromCart = (estoqueId) => {
    setCart(cart.filter((item) => item.estoque_id !== estoqueId));
  };
  const updateCartQty = (estoqueId, novaQuantidade) => {
    const itemEstoqueAtual = estoque.find((item) => item.id === estoqueId);
    if (!itemEstoqueAtual) {
      showAlert('Item não encontrado no estoque atual. Recarregue o PDV.');
      removeFromCart(estoqueId);
      return;
    }
    if (novaQuantidade > itemEstoqueAtual.quantidade) {
      showAlert('Estoque insuficiente');
      return;
    }
    if (novaQuantidade <= 0) {
      removeFromCart(estoqueId);
      return;
    }
    setCart(
      cart.map((item) =>
        item.estoque_id === estoqueId
          ? {
              ...item,
              quantidade: novaQuantidade,
            }
          : item,
      ),
    );
  };
  const parseValorRecebido = (valor) => {
    if (valor == null) return NaN;
    const valorNormalizado = String(valor).trim().replace(/\s/g, '').replace(',', '.');
    return valorNormalizado === '' ? NaN : Number(valorNormalizado);
  };
  const subtotal = cart.reduce((acc, item) => acc + item.preco_unitario * item.quantidade, 0);
  const descontosItens = cart.reduce((acc, item) => acc + (item.desconto_item || 0) * item.quantidade, 0);
  const descontoPromocao = useMemo(() => {
    let maiorDesconto = 0;
    // Mesma conta de electron/api/promocoes-util.js (o servidor confere).
    for (const promocao of promocoes) {
      if (promocao.aplicavel_a === 'produto') continue;
      let base = subtotal;
      if (promocao.aplicavel_a === 'categoria') {
        // Promoção por categoria vale só para os itens daquelas categorias.
        const categorias = new Set(
          (promocao.regras || []).map((regra) => Number(regra.categoria_id)).filter(Boolean),
        );
        base = cart
          .filter((item) => categorias.has(Number(item.categoria_id)))
          .reduce((acc, item) => acc + item.preco_unitario * item.quantidade, 0);
      }
      const valorDesconto =
        promocao.tipo === 'percentual'
          ? base * (promocao.valor / 100)
          : Math.min(Number(promocao.valor) || 0, base);
      if (valorDesconto > maiorDesconto) {
        maiorDesconto = valorDesconto;
      }
    }
    return round2(maiorDesconto);
  }, [promocoes, subtotal, cart]);
  const descontoAvista = useMemo(
    () =>
      descontoGlobalTipo !== 'avista'
        ? 0
        : cart.reduce((acc, item) => {
            const precoAvista = Number(item.preco_av) || 0;
            return precoAvista > 0 && precoAvista < item.preco_unitario
              ? acc + (item.preco_unitario - precoAvista) * item.quantidade
              : acc;
          }, 0),
    [cart, descontoGlobalTipo],
  );
  const descontoInterna = useMemo(
    () =>
      descontoGlobalTipo !== 'interna'
        ? 0
        : cart.reduce((acc, item) => {
            const precoCusto = Number(item.preco_custo) || 0;
            return precoCusto > 0 && precoCusto < item.preco_unitario
              ? acc + (item.preco_unitario - precoCusto) * item.quantidade
              : acc;
          }, 0),
    [cart, descontoGlobalTipo],
  );
  const usaPrecoEspecial = descontoGlobalTipo === 'avista' || descontoGlobalTipo === 'interna';
  const vendaInterna = descontoGlobalTipo === 'interna';
  const descontoGlobal1Valor =
    descontoGlobalTipo === 'avista'
      ? descontoAvista
      : descontoGlobalTipo === 'interna'
        ? descontoInterna
        : descontoGlobal
          ? descontoGlobalTipo === 'percentual'
            ? subtotal * (Number(descontoGlobal) / 100)
            : Number(descontoGlobal)
          : 0;
  const descontoGlobal2Valor =
    !vendaInterna && descontoGlobal2
      ? descontoGlobalTipo2 === 'percentual'
        ? subtotal * (Number(descontoGlobal2) / 100)
        : Number(descontoGlobal2)
      : 0;
  // Nunca maior que o subtotal: a tela mostrava R$ 0,00 mas mandava o desconto
  // bruto, e a venda era gravada com total negativo.
  const descontos = Math.min(
    round2(descontosItens + descontoPromocao + descontoGlobal1Valor + descontoGlobal2Valor),
    round2(subtotal),
  );
  // Parte do desconto que é decisão de quem está vendendo (conta para o limite
  // que exige senha). Promoções e preço à vista são preços da loja, não contam.
  const descontoManual =
    descontosItens +
    (usaPrecoEspecial ? 0 : descontoGlobal1Valor) +
    descontoGlobal2Valor +
    (vendaInterna ? descontoInterna : 0);
  const freteValor = Math.max(0, Number(frete) || 0);
  const total = round2(Math.max(0, subtotal - descontos + freteValor));
  const ehFiado = /fiado|credi[aá]rio/i.test(paymentMethod);
  const mistoAtivo = pagMisto && !ehFiado && !!paymentMethod;
  const parte1 = mistoAtivo ? round2(parseValorRecebido(valorParte1)) : total;
  const parte2 = mistoAtivo ? round2(total - (Number.isFinite(parte1) ? parte1 : 0)) : 0;
  const formaCredito = /cr[eé]dito/i.test(paymentMethod)
    ? paymentMethod
    : mistoAtivo && /cr[eé]dito/i.test(segundaForma)
      ? segundaForma
      : '';
  const valorNoCredito = formaCredito === paymentMethod ? parte1 : parte2;
  // Quanto da venda entra em dinheiro (para "valor recebido" e troco).
  const temDinheiro = cashFieldVisible || (mistoAtivo && /dinheiro/i.test(segundaForma));
  const valorEmDinheiro = !mistoAtivo ? total : cashFieldVisible ? parte1 : parte2;
  const fiadoDoCliente = selectedClient ? fiadoAbertos.find((f) => f.cliente_id === selectedClient.id) : null;
  const valorRecebidoNumero = parseValorRecebido(cashGiven);
  const troco =
    temDinheiro && Number.isFinite(valorRecebidoNumero) ? Math.max(0, valorRecebidoNumero - valorEmDinheiro) : 0;
  const formatCurrency = (valor) => `R$ ${Number(valor).toFixed(2)}`;
  // `vendaParam`: logo após finalizar, o estado completedSale ainda não chegou
  // a esta closure — sem o parâmetro a DANFCE da emissão automática não imprimia.
  const imprimirDanfce = async (nota, vendaParam = null) => {
    const vendaDanfce = vendaParam || completedSale;
    if (!(!vendaDanfce || !nota)) {
      await withLoading('Preparando impressão da DANFCE...', async () => {
        var electronApi;
        const html = buildDanfceHTML({
          sale: vendaDanfce,
          items: vendaDanfce.itens || [],
          cliente: selectedClient,
          nota,
          config,
        });
        const impressora = config.impressora_padrao;
        if (impressora && (electronApi = window.electron) != null && electronApi.printReceipt) {
          const resultado = await window.electron.printReceipt(html, impressora);
          if (resultado != null && resultado.success) return;
        }
        const janela = window.open('', '_blank');
        if (janela) {
          janela.document.write(html);
          janela.document.close();
          janela.focus();
          setTimeout(() => {
            janela.print();
          }, 500);
        }
      });
    }
  };
  const emitirNfceVenda = async (vendaId, vendaParam = null) => {
    setNfceEstado({
      status: 'emitting',
      nota: null,
      error: null,
    });
    try {
      const nota = await withLoading(
        `Emitindo NFC-e na SEFAZ...
Aguarde, isso pode levar alguns segundos.`,
        () =>
          emitirNfce({
            venda_id: vendaId,
            usuario_id: user?.id,
          }),
      );
      if (nota.status === 'autorizada') {
        setNfceEstado({
          status: 'authorized',
          nota,
          error: null,
        });
        if (!nota.alreadyAuthorized) {
          imprimirDanfce(nota, vendaParam);
        }
      } else {
        if (nota.status === 'processando') {
          setNfceEstado({
            status: 'processing',
            nota,
            error:
              'Aguardando autorização da SEFAZ. Tente emitir de novo em alguns segundos (o sistema confere antes de reenviar).',
          });
        } else {
          setNfceEstado({
            status: 'rejected',
            nota,
            error: nota.motivo_rejeicao || 'NFC-e não autorizada',
          });
        }
      }
    } catch (err) {
      const mensagem = err?.message || 'Erro ao emitir NFC-e';
      setNfceEstado({
        status: 'error',
        nota: null,
        error: mensagem,
      });
    }
  };
  const fecharRecibo = () => {
    setShowReceipt(false);
    setCompletedSale(null);
    setSaleVendedor(null);
    setSaleCaixa(null);
    setSelectedVendedor(null);
    // O cliente também sai: a próxima venda não pode herdar o anterior (em
    // fiado a dívida iria para a pessoa errada).
    setSelectedClient(null);
    setNfceEstado({
      status: 'idle',
      nota: null,
      error: null,
    });
    setMostrarModalNfce(false);
  };
  // `autorizado` só vale quando é exatamente true: o botão "Confirmar
  // Pagamento" passava o evento do clique aqui e a senha do gerente nunca era pedida.
  const finalizeSale = async (autorizado = false, credenciais = null) => {
    autorizado = autorizado === true;
    if (cart.length === 0) return;
    if (!paymentMethod) {
      showAlert('Selecione a forma de pagamento');
      return;
    }
    if (!selectedClient) {
      showAlert('Selecione um cliente antes de finalizar a venda');
      return;
    }
    if (!selectedVendedor) {
      showAlert('Selecione um vendedor antes de finalizar a venda');
      return;
    }
    if (mistoAtivo) {
      if (!segundaForma) {
        showAlert('Escolha a segunda forma de pagamento');
        return;
      }
      if (!Number.isFinite(parte1) || parte1 <= 0 || parte1 >= total) {
        showAlert(`Informe quanto será pago em ${paymentMethod} (maior que zero e menor que o total)`);
        return;
      }
    }
    if (temDinheiro) {
      if (!Number.isFinite(valorRecebidoNumero)) {
        showAlert('Informe um valor recebido válido');
        return;
      }
      if (valorRecebidoNumero < valorEmDinheiro - 0.001) {
        showAlert('Valor insuficiente');
        return;
      }
    }
    const ehAdmin = user && (user.cargo === 'admin' || user.cargo === 'gerente');
    if (!autorizado && !ehAdmin && subtotal > 0) {
      const limiteDesconto = Number(config.desconto_max_sem_senha) || 0;
      const percentualDesconto = (descontoManual / subtotal) * 100;
      const excedeLimite = limiteDesconto > 0 && percentualDesconto > limiteDesconto;
      const ehInterna = descontoGlobalTipo === 'interna';
      if (ehInterna || excedeLimite) {
        setDescontoAuth({
          login: '',
          senha: '',
          erro: '',
          pct: percentualDesconto,
          limite: limiteDesconto,
          interna: ehInterna,
        });
        return;
      }
    }
    try {
      const venda = await withLoading('Registrando venda...', () =>
        window.api.post('/api/vendas', {
          cliente_id: selectedClient ? selectedClient.id : null,
          usuario_id: user.id,
          vendedor_id: selectedVendedor ? selectedVendedor.id : null,
          itens: cart.map((item) => ({
            estoque_id: item.estoque_id,
            produto_id: item.produto_id,
            quantidade: item.quantidade,
            preco_unitario: item.preco_unitario,
            desconto_item: item.desconto_item || 0,
          })),
          forma_pagamento: mistoAtivo ? `${paymentMethod} + ${segundaForma}` : paymentMethod,
          ...(mistoAtivo
            ? {
                pagamentos: [
                  {
                    forma_pagamento: paymentMethod,
                    valor: parte1,
                    parcelas: formaCredito === paymentMethod ? parcelas : null,
                  },
                  {
                    forma_pagamento: segundaForma,
                    valor: parte2,
                    parcelas: formaCredito === segundaForma ? parcelas : null,
                  },
                ],
              }
            : {}),
          ...(ehFiado && vencimentoFiado ? { vencimento: vencimentoFiado } : {}),
          desconto: descontos,
          frete: freteValor,
          parcelas: formaCredito ? parcelas : null,
          ...(credenciais ? { admin_credentials: credenciais } : {}),
        }),
      );
      setCompletedSale({
        ...venda,
        vendedor_nome: selectedVendedor?.nome || venda.vendedor_nome || '',
      });
      setSaleVendedor(selectedVendedor);
      setSaleCaixa(user);
      const pagouEmDinheiro = temDinheiro;
      const infoPagamento = {
        paymentMethod: mistoAtivo
          ? `${paymentMethod} ${formatCurrency(parte1)} + ${segundaForma} ${formatCurrency(parte2)}`
          : paymentMethod,
        cashGiven: pagouEmDinheiro ? valorRecebidoNumero : null,
        troco: pagouEmDinheiro ? Math.max(0, valorRecebidoNumero - valorEmDinheiro) : null,
      };
      setSalePaymentInfo(infoPagamento);
      setPagMisto(false);
      setValorParte1('');
      setSegundaForma('');
      setVencimentoFiado('');
      // Cupom automático (Configurações › Operacional), só com impressora definida.
      if (String(config.cupom_auto_imprimir || '0') === '1' && config.impressora_padrao) {
        handlePrint(
          { ...venda, vendedor_nome: selectedVendedor?.nome || venda.vendedor_nome || '' },
          infoPagamento,
        );
      }
      window.api
        .get('/api/fiado/clientes')
        .then(setFiadoAbertos)
        .catch(() => {});
      setCart([]);
      setCashGiven('');
      setPaymentMethod('');
      setCashFieldVisible(false);
      setParcelas(1);
      setFrete('');
      setDescontoGlobal('');
      setDescontoGlobal2('');
      setDescontoGlobalTipo('percentual');
      setDescontoGlobalTipo2('fixo');
      setShowCheckout(false);
      setShowReceipt(true);
      window.dispatchEvent(
        new CustomEvent('pdv:venda-finalizada', {
          detail: {
            vendaId: venda.id,
          },
        }),
      );
      setNfceEstado({
        status: 'idle',
        nota: null,
        error: null,
      });
      if (String(config.nfce_auto_emitir || '0') === '1') {
        emitirNfceVenda(venda.id, venda);
      } else {
        setMostrarModalNfce(true);
      }
      window.api.get('/api/estoque').then((estoqueAtual) => {
        setEstoque(estoqueAtual);
        const idsVendidos = new Set(cart.map((item) => item.estoque_id));
        const estoqueBaixo = estoqueAtual.filter(
          (item) => idsVendidos.has(item.id) && item.quantidade <= item.minimo,
        );
        if (estoqueBaixo.length > 0) {
          const linhas = estoqueBaixo.map(
            (item) => `${item.produto_nome} (${item.tamanho}/${item.cor}): ${item.quantidade}`,
          ).join(`
`);
          setToast({
            msg: `Estoque baixo após venda:
${linhas}`,
            type: 'warning',
          });
          setTimeout(() => setToast(null), 6e3);
        }
      });
      window.api.get('/api/produtos').then(setProdutos);
    } catch (err) {
      // O servidor também confere o limite de desconto; se ele pedir
      // autorização (ou recusar a senha), abre/mantém o pedido de senha.
      if (err?.data?.code === 'DESCONTO_REQUER_AUTORIZACAO') {
        setDescontoAuth({
          login: credenciais ? credenciais.login : '',
          senha: '',
          erro: credenciais ? parseApiError(err).cleanMsg || 'Credenciais inválidas' : '',
          pct: subtotal > 0 ? (descontoManual / subtotal) * 100 : 0,
          limite: Number(err.data.limite_pct) || Number(config.desconto_max_sem_senha) || 0,
          interna: descontoGlobalTipo === 'interna',
        });
        return;
      }
      showAlert(parseApiError(err).cleanMsg || 'Erro ao finalizar venda');
    }
  };
  const handleCreateClient = async (evt) => {
    evt.preventDefault();
    try {
      const novoCliente = await window.api.post('/api/clientes', newClientForm);
      const listaClientes = await window.api.get('/api/clientes');
      setClientes(listaClientes);
      const clienteCriado = listaClientes.find((cliente) => cliente.id === novoCliente.id);
      if (clienteCriado) {
        setSelectedClient(clienteCriado);
      }
      setNewClientForm({
        nome: '',
        cpf: '',
        telefone: '',
        email: '',
        endereco: '',
      });
      setShowNewClient(false);
      setShowClientSelect(false);
    } catch (err) {
      showAlert(err?.message || 'Erro ao cadastrar cliente');
    }
  };
  const gerarReciboHTML = (venda, infoPagamento) =>
    buildReceiptHTML({
      sale: venda,
      config,
      cliente: selectedClient,
      vendedor: saleVendedor || selectedVendedor,
      caixa: saleCaixa || user,
      payInfo: infoPagamento,
    });
  // Os parâmetros servem para a impressão automática logo após a venda (o
  // estado completedSale ainda não chegou). O botão passa o evento do clique,
  // por isso só vale quando é mesmo uma venda.
  const handlePrint = async (vendaParam, pagamentoParam) => {
    const vendaCupom = vendaParam && vendaParam.id && vendaParam.itens ? vendaParam : completedSale;
    const pagamentoCupom = vendaCupom === completedSale ? salePaymentInfo : pagamentoParam;
    if (vendaCupom) {
      await withLoading('Preparando impressão...', async () => {
        var electronApi;
        const html = gerarReciboHTML(vendaCupom, pagamentoCupom);
        const impressora = config.impressora_padrao;
        if (impressora && (electronApi = window.electron) != null && electronApi.printReceipt) {
          const resultado = await window.electron.printReceipt(html, impressora);
          if (!resultado.success) {
            showAlert('Falha ao imprimir: ' + (resultado.reason || 'erro'));
          }
        } else {
          const janela = window.open('', '_blank');
          if (!janela) return;
          janela.document.write(html);
          janela.document.close();
          janela.focus();
          setTimeout(() => {
            janela.print();
            janela.close();
          }, 250);
        }
      });
    }
  };
  return showReceipt && completedSale ? (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
      }}
    >
      <div
        className="card"
        ref={receiptRef}
        style={{
          maxWidth: 400,
          width: '100%',
        }}
      >
        <h2
          style={{
            textAlign: 'center',
            marginBottom: 16,
          }}
        >
          ✅ Venda Finalizada
        </h2>
        <div
          style={{
            fontSize: 13,
            lineHeight: 1.8,
          }}
        >
          <p
            style={{
              textAlign: 'center',
              fontWeight: 700,
              fontSize: 15,
            }}
          >
            {config.empresa_nome || 'TS Concept PDV'}
          </p>
          {config.empresa_endereco && (
            <p
              style={{
                textAlign: 'center',
                fontSize: 12,
              }}
            >
              {config.empresa_endereco}
            </p>
          )}
          {config.empresa_cnpj && (
            <p
              style={{
                textAlign: 'center',
                fontSize: 12,
              }}
            >
              CNPJ: {config.empresa_cnpj}
            </p>
          )}
          {config.empresa_contato && (
            <p
              style={{
                textAlign: 'center',
                fontSize: 12,
              }}
            >
              Tel: {config.empresa_contato}
            </p>
          )}
          <p>--------------------------------</p>
          <p>
            <strong>Venda #{completedSale.id}</strong>
          </p>
          <p>Data: {new Date(completedSale.data).toLocaleString('pt-BR')}</p>
          <p>--------------------------------</p>
          {selectedClient && (
            <p>
              Cliente: {selectedClient.nome}
              {selectedClient.cpf ? ` | CPF: ${selectedClient.cpf}` : ''}
            </p>
          )}
          {(saleVendedor || saleCaixa) && (
            <p>
              <strong>Vendedor:</strong> {saleVendedor ? saleVendedor.nome : saleCaixa.nome}
            </p>
          )}
          <p>--------------------------------</p>
          {completedSale.itens.map((item, idx) => (
            <p key={idx}>
              {item.produto_nome}
              {item.tamanho || item.cor ? ` (${item.tamanho || '-'}/${item.cor || '-'})` : ''}
              <br />
              {item.quantidade} x {formatCurrency(item.preco_unitario)} ={' '}
              {formatCurrency(item.quantidade * item.preco_unitario)}
            </p>
          ))}
          <p>--------------------------------</p>
          <p>Subtotal: {formatCurrency(completedSale.subtotal)}</p>
          {completedSale.desconto > 0 && <p>Desconto: -{formatCurrency(completedSale.desconto)}</p>}
          {Number(completedSale.frete) > 0 && <p>Frete: +{formatCurrency(completedSale.frete)}</p>}
          <p
            style={{
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            TOTAL: {formatCurrency(completedSale.total)}
          </p>
          <p>
            Pagamento: {salePaymentInfo ? salePaymentInfo.paymentMethod : ''}
            {salePaymentInfo &&
            /crédito|credito/i.test(salePaymentInfo.paymentMethod || '') &&
            Number(completedSale.parcelas) > 1
              ? ` (${completedSale.parcelas}x)`
              : ''}
          </p>
          {salePaymentInfo && salePaymentInfo.cashGiven !== null && (
            <p>Recebido: {formatCurrency(salePaymentInfo.cashGiven)}</p>
          )}
          {salePaymentInfo && salePaymentInfo.troco !== null && (
            <p>Troco: {formatCurrency(salePaymentInfo.troco)}</p>
          )}
          {salePaymentInfo && /pix/i.test(salePaymentInfo.paymentMethod || '') && config.pix_chave && (
            <>
              <p>--------------------------------</p>
              <p
                style={{
                  textAlign: 'center',
                  fontWeight: 700,
                }}
              >
                PIX — Copia e Cola
              </p>
              <p
                style={{
                  fontSize: 10,
                  wordBreak: 'break-all',
                  textAlign: 'center',
                }}
              >
                {buildPixPayload({
                  chave: config.pix_chave,
                  nome: config.pix_nome || config.empresa_nome || 'PDV',
                  cidade: config.pix_cidade || 'BRASIL',
                  valor: completedSale.total,
                  txid: `VENDA${completedSale.id}`,
                })}
              </p>
            </>
          )}
          <p>--------------------------------</p>
          <p
            style={{
              textAlign: 'center',
            }}
          >
            Obrigado pela preferência!
          </p>
        </div>
        <div
          style={{
            marginTop: 12,
            padding: 10,
            borderRadius: 6,
            background:
              nfceEstado.status === 'authorized'
                ? 'rgba(45, 164, 78, 0.15)'
                : nfceEstado.status === 'rejected' || nfceEstado.status === 'error'
                  ? 'rgba(229, 115, 115, 0.15)'
                  : 'var(--bg-main)',
            fontSize: 13,
            lineHeight: 1.5,
            border: '1px solid var(--border)',
          }}
        >
          {nfceEstado.status === 'idle' && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span
                style={{
                  color: 'var(--text-secondary)',
                }}
              >
                Esta venda ainda não tem NFC-e.
              </span>
              <button
                className="btn-primary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                onClick={() => emitirNfceVenda(completedSale.id)}
              >
                Emitir NFC-e
              </button>
            </div>
          )}
          {nfceEstado.status === 'emitting' && <span>Emitindo NFC-e... aguarde a autorização SEFAZ.</span>}
          {nfceEstado.status === 'authorized' && nfceEstado.nota && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span>
                <strong>
                  NFC-e #{nfceEstado.nota.numero}/{nfceEstado.nota.serie} autorizada
                </strong>
              </span>
              {nfceEstado.nota.url_danfce && (
                <button
                  className="btn-secondary"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                  }}
                  onClick={() => {
                    var electronApi;
                    return (
                      (electronApi = window.electron) == null ? undefined : electronApi.openDanfce
                    )?.call(electronApi, nfceEstado.nota.url_danfce);
                  }}
                >
                  Ver DANFCE
                </button>
              )}
            </div>
          )}
          {nfceEstado.status === 'processing' && (
            <span>NFC-e em processamento na SEFAZ. Veja em Vendas para sincronizar.</span>
          )}
          {(nfceEstado.status === 'rejected' || nfceEstado.status === 'error') && (
            <div>
              <div>
                <strong>Falha na emissão:</strong> {nfceEstado.error}
              </div>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  marginTop: 6,
                }}
                onClick={() => emitirNfceVenda(completedSale.id)}
              >
                Tentar novamente
              </button>
            </div>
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
            onClick={handlePrint}
            style={{
              flex: 1,
            }}
          >
            Imprimir
          </button>
          <button
            className="btn-primary"
            onClick={fecharRecibo}
            style={{
              flex: 1,
            }}
          >
            Nova Venda
          </button>
        </div>
      </div>
      {mostrarModalNfce && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 380,
            }}
          >
            <h3
              style={{
                marginBottom: 12,
              }}
            >
              Emitir NFC-e?
            </h3>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: 14,
                marginBottom: 16,
              }}
            >
              Deseja emitir nota fiscal eletrônica de consumidor para esta venda?
            </p>
            <div
              style={{
                display: 'flex',
                gap: 8,
              }}
            >
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                }}
                onClick={() => setMostrarModalNfce(false)}
              >
                Não, pular
              </button>
              <button
                className="btn-primary"
                style={{
                  flex: 1,
                }}
                onClick={() => {
                  setMostrarModalNfce(false);
                  emitirNfceVenda(completedSale.id);
                }}
              >
                Sim, emitir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  ) : (
    <div>
      <h1
        style={{
          marginBottom: 16,
        }}
      >
        Iniciar Venda
      </h1>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '3fr 7fr',
          gap: 16,
        }}
      >
        <div>
          <div
            style={{
              marginBottom: 16,
              display: 'flex',
              gap: 8,
            }}
          >
            <button
              className="btn-primary"
              style={{
                flex: 1,
                padding: 14,
                fontSize: 16,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
              onClick={() => setShowProductModal(true)}
            >
              <span
                style={{
                  fontSize: 20,
                }}
              >
                🔍
              </span>{' '}
              Buscar Produto
            </button>
            <button
              onClick={() => setBarcodeMode(true)}
              title="Buscar por código de barras"
              style={{
                padding: '8px 16px',
                background: 'var(--bg-card)',
                color: 'var(--text-secondary)',
                fontSize: 22,
                borderRadius: 6,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                border: '1px solid var(--border)',
              }}
            >
              📦
            </button>
          </div>
          <div
            className="card"
            style={{
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                }}
              >
                Cliente: {selectedClient ? selectedClient.nome : 'Não selecionado'}
                {fiadoDoCliente && (
                  <span
                    title="Saldo de fiado em aberto deste cliente"
                    style={{
                      marginLeft: 8,
                      padding: '2px 8px',
                      borderRadius: 10,
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'white',
                      background: fiadoDoCliente.qtd_vencidas > 0 ? 'var(--danger)' : 'var(--warning)',
                    }}
                  >
                    Fiado em aberto: {formatCurrency(fiadoDoCliente.total_aberto)}
                    {fiadoDoCliente.qtd_vencidas > 0 ? ` · ${formatCurrency(fiadoDoCliente.total_vencido)} vencido` : ''}
                  </span>
                )}
              </span>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                }}
              >
                {selectedClient && (
                  <button
                    className="btn-secondary"
                    onClick={() => setSelectedClient(null)}
                    style={{
                      padding: '4px 8px',
                      fontSize: 12,
                    }}
                  >
                    Limpar
                  </button>
                )}
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setClienteSearch('');
                    setShowNewClient(false);
                    setShowClientSelect(true);
                  }}
                  style={{
                    padding: '4px 8px',
                    fontSize: 12,
                  }}
                >
                  Selecionar
                </button>
                <button
                  className="btn-success"
                  onClick={() => {
                    setShowClientSelect(false);
                    setShowNewClient(true);
                  }}
                  style={{
                    padding: '4px 8px',
                    fontSize: 12,
                  }}
                >
                  + Novo
                </button>
              </div>
            </div>
          </div>
          <div
            className="card"
            style={{
              marginBottom: 16,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <span
                style={{
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                }}
              >
                Vendedor: {selectedVendedor ? selectedVendedor.nome : 'Não selecionado'}
              </span>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                }}
              >
                {selectedVendedor && (
                  <button
                    className="btn-secondary"
                    onClick={() => setSelectedVendedor(null)}
                    style={{
                      padding: '4px 8px',
                      fontSize: 12,
                    }}
                  >
                    Limpar
                  </button>
                )}
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setVendedorSearch('');
                    setShowVendedorSelect(true);
                  }}
                  style={{
                    padding: '4px 8px',
                    fontSize: 12,
                  }}
                >
                  Selecionar
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <h3
              style={{
                margin: 0,
              }}
            >
              Carrinho ({cart.length} itens)
            </h3>
            <div
              style={{
                display: 'flex',
                gap: 6,
              }}
            >
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                disabled={cart.length === 0}
                title={cart.length === 0 ? 'Carrinho vazio' : 'Segurar venda'}
                onClick={() =>
                  setHoldLabelPrompt({
                    label: '',
                  })
                }
              >
                Segurar
              </button>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  position: 'relative',
                }}
                onClick={() => setShowHoldList(true)}
              >
                Em Espera
                {heldSales.length > 0 && (
                  <span
                    style={{
                      marginLeft: 4,
                      background: 'var(--accent)',
                      borderRadius: 10,
                      padding: '1px 6px',
                      fontSize: 10,
                    }}
                  >
                    {heldSales.length}
                  </span>
                )}
              </button>
            </div>
          </div>
          {cart.length === 0 ? (
            <p
              style={{
                color: 'var(--text-secondary)',
                textAlign: 'center',
                padding: 20,
              }}
            >
              Carrinho vazio
            </p>
          ) : (
            <>
              <div
                style={{
                  maxHeight: 300,
                  overflow: 'auto',
                  marginBottom: 12,
                }}
              >
                {cart.map((item) => (
                  <div
                    key={item.estoque_id}
                    style={{
                      padding: '8px 0',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <strong
                          style={{
                            fontSize: 13,
                          }}
                        >
                          {item.produto_nome}
                        </strong>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {item.tamanho} / {item.cor}
                        </div>
                        {item.promo_aplicada && (
                          <div
                            style={{
                              fontSize: 10,
                              color: 'var(--success)',
                              fontWeight: 600,
                            }}
                          >
                            Promo: {item.promo_aplicada}
                            {item.preco_original && item.preco_original !== item.preco_unitario && (
                              <span
                                style={{
                                  marginLeft: 4,
                                  textDecoration: 'line-through',
                                  color: 'var(--text-secondary)',
                                  fontWeight: 400,
                                }}
                              >
                                {formatCurrency(item.preco_original)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <button
                        className="btn-danger"
                        style={{
                          padding: '2px 6px',
                          fontSize: 11,
                        }}
                        onClick={() => removeFromCart(item.estoque_id)}
                      >
                        ×
                      </button>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        marginTop: 4,
                      }}
                    >
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '2px 8px',
                        }}
                        onClick={() => updateCartQty(item.estoque_id, item.quantidade - 1)}
                      >
                        -
                      </button>
                      <span
                        style={{
                          minWidth: 30,
                          textAlign: 'center',
                          fontSize: 14,
                        }}
                      >
                        {item.quantidade}
                      </span>
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '2px 8px',
                        }}
                        onClick={() => updateCartQty(item.estoque_id, item.quantidade + 1)}
                      >
                        +
                      </button>
                      <button
                        className="btn-secondary"
                        title="Desconto neste item"
                        style={{
                          padding: '2px 8px',
                          fontSize: 11,
                        }}
                        onClick={() => definirDescontoItem(item)}
                      >
                        {item.desconto_item > 0 ? `-${formatCurrency(item.desconto_item)}/un` : '% desc.'}
                      </button>
                      <span
                        style={{
                          marginLeft: 'auto',
                          fontWeight: 600,
                          fontSize: 14,
                        }}
                      >
                        {formatCurrency((item.preco_unitario - (item.desconto_item || 0)) * item.quantidade)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div
                style={{
                  borderTop: '2px solid var(--border)',
                  paddingTop: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 4,
                  }}
                >
                  <span>Subtotal:</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                {descontoPromocao > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                      color: 'var(--success)',
                    }}
                  >
                    <span>Promoção:</span>
                    <span>-{formatCurrency(descontoPromocao)}</span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    gap: 6,
                    marginBottom: 6,
                    alignItems: 'center',
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      minWidth: 64,
                    }}
                  >
                    Desconto 1:
                  </span>
                  <select
                    value={descontoGlobalTipo}
                    onChange={(evt) => {
                      const novoTipo = evt.target.value;
                      if ((setDescontoGlobalTipo(novoTipo), novoTipo === 'avista' || novoTipo === 'interna'))
                        setDescontoGlobal('');
                      else if (descontoGlobal) {
                        const valorAtual = Number(descontoGlobal);
                        if (novoTipo === 'percentual' && valorAtual > 100) {
                          setDescontoGlobal('100');
                        } else {
                          if (novoTipo === 'fixo' && valorAtual > subtotal) {
                            setDescontoGlobal(String(subtotal));
                          }
                        }
                      }
                    }}
                    style={{
                      fontSize: 12,
                      padding: '2px 4px',
                      minWidth: 60,
                    }}
                  >
                    <option value="percentual">%</option>
                    <option value="fixo">R$</option>
                    <option value="avista">À Vista</option>
                    <option value="interna">Compra Interna</option>
                  </select>
                  {usaPrecoEspecial ? (
                    <input
                      type="text"
                      disabled
                      value={
                        (descontoGlobalTipo === 'interna' ? descontoInterna : descontoAvista) > 0
                          ? formatCurrency(
                              descontoGlobalTipo === 'interna' ? descontoInterna : descontoAvista,
                            )
                          : 'Auto'
                      }
                      title={
                        descontoGlobalTipo === 'interna'
                          ? 'Compra interna: desconto até o preço de custo de cada produto'
                          : 'Desconto calculado pelo preço à vista de cada produto'
                      }
                      style={{
                        fontSize: 13,
                        padding: '4px 6px',
                        width: 110,
                        opacity: 0.7,
                      }}
                    />
                  ) : (
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={descontoGlobal}
                      onChange={(evt) => {
                        const valor = evt.target.value;
                        if (valor === '' || Number(valor) < 0) {
                          setDescontoGlobal('');
                          return;
                        }
                        if (descontoGlobalTipo === 'percentual' && Number(valor) > 100) {
                          setDescontoGlobal('100');
                          return;
                        }
                        if (descontoGlobalTipo === 'fixo' && Number(valor) > subtotal) {
                          setDescontoGlobal(String(subtotal));
                          return;
                        }
                        setDescontoGlobal(valor);
                      }}
                      placeholder="0"
                      style={{
                        fontSize: 13,
                        padding: '4px 6px',
                        width: 80,
                      }}
                    />
                  )}
                </div>
                <div
                  style={{
                    display: 'flex',
                    gap: 6,
                    marginBottom: 8,
                    alignItems: 'center',
                    opacity: vendaInterna ? 0.5 : 1,
                  }}
                >
                  <span
                    style={{
                      fontSize: 12,
                      color: 'var(--text-secondary)',
                      minWidth: 64,
                    }}
                  >
                    Desconto 2:
                  </span>
                  <select
                    value={descontoGlobalTipo2}
                    disabled={vendaInterna}
                    onChange={(evt) => {
                      const novoTipo = evt.target.value;
                      if ((setDescontoGlobalTipo2(novoTipo), descontoGlobal2)) {
                        const valorAtual = Number(descontoGlobal2);
                        if (novoTipo === 'percentual' && valorAtual > 100) {
                          setDescontoGlobal2('100');
                        } else {
                          if (novoTipo === 'fixo' && valorAtual > subtotal) {
                            setDescontoGlobal2(String(subtotal));
                          }
                        }
                      }
                    }}
                    style={{
                      fontSize: 12,
                      padding: '2px 4px',
                      minWidth: 60,
                    }}
                  >
                    <option value="percentual">%</option>
                    <option value="fixo">R$</option>
                  </select>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={descontoGlobal2}
                    disabled={vendaInterna}
                    onChange={(evt) => {
                      const valor = evt.target.value;
                      if (valor === '' || Number(valor) < 0) {
                        setDescontoGlobal2('');
                        return;
                      }
                      if (descontoGlobalTipo2 === 'percentual' && Number(valor) > 100) {
                        setDescontoGlobal2('100');
                        return;
                      }
                      if (descontoGlobalTipo2 === 'fixo' && Number(valor) > subtotal) {
                        setDescontoGlobal2(String(subtotal));
                        return;
                      }
                      setDescontoGlobal2(valor);
                    }}
                    placeholder={vendaInterna ? '—' : '0'}
                    style={{
                      fontSize: 13,
                      padding: '4px 6px',
                      width: 80,
                    }}
                  />
                </div>
                {descontos > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                      color: 'var(--success)',
                    }}
                  >
                    <span>Total Descontos:</span>
                    <span>-{formatCurrency(descontos)}</span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 22,
                    fontWeight: 700,
                    color: 'var(--accent)',
                  }}
                >
                  <span>TOTAL:</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
            </>
          )}
          <div
            style={{
              marginTop: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <button
              className="btn-success"
              style={{
                padding: 14,
                fontSize: 16,
              }}
              disabled={cart.length === 0}
              onClick={() => {
                if (!selectedClient || !selectedVendedor) {
                  showAlert('Selecione o cliente e o vendedor antes de finalizar');
                  return;
                }
                setShowCheckout(true);
              }}
            >
              Finalizar Venda (F2)
            </button>
            {cart.length > 0 && (
              <button className="btn-danger" onClick={confirmCancel}>
                Cancelar (F4)
              </button>
            )}
          </div>
        </div>
      </div>
      {showProductModal && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 620,
              width: '95vw',
              maxHeight: '85vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h3
                style={{
                  margin: 0,
                }}
              >
                Buscar Produto
              </h3>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 13,
                }}
                onClick={closeProductModal}
              >
                Fechar
              </button>
            </div>
            <input
              ref={productModalInputRef}
              placeholder="Nome ou código de barras..."
              value={searchTerm}
              onChange={handleSearchChange}
              style={{
                fontSize: 16,
                padding: 12,
                marginBottom: 10,
              }}
            />
            {categoriasFiltro.length > 0 && (
              <div
                style={{
                  display: 'flex',
                  gap: 6,
                  flexWrap: 'wrap',
                  marginBottom: 10,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter(null);
                    setManualSearch(true);
                  }}
                  style={{
                    padding: '4px 12px',
                    fontSize: 12,
                    borderRadius: 14,
                    cursor: 'pointer',
                    background: categoryFilter ? 'var(--bg-card)' : 'var(--accent)',
                    color: categoryFilter ? 'var(--text-primary)' : 'var(--btn-text)',
                    border: '1px solid var(--border)',
                  }}
                >
                  Todos
                </button>
                {categoriasFiltro.map((categoria) => (
                  <button
                    key={categoria.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(categoria.id === categoryFilter ? null : categoria.id);
                      setManualSearch(true);
                    }}
                    style={{
                      padding: '4px 12px',
                      fontSize: 12,
                      borderRadius: 14,
                      cursor: 'pointer',
                      background: categoryFilter === categoria.id ? 'var(--accent)' : 'var(--bg-card)',
                      color: categoryFilter === categoria.id ? 'var(--btn-text)' : 'var(--text-primary)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {categoria.nome}
                  </button>
                ))}
              </div>
            )}
            {!searchTerm &&
              !categoryFilter &&
              (() => {
                try {
                  const recentes = JSON.parse(localStorage.getItem('pdv_recent_products') || '[]')
                    .map((recenteId) => produtos.find((produto) => produto.id === recenteId))
                    .filter((produto) => produto && idsComEstoque.has(produto.id))
                    .slice(0, 8);
                  return recentes.length === 0 ? null : (
                    <div
                      style={{
                        marginBottom: 10,
                      }}
                    >
                      <div
                        style={{
                          fontSize: 11,
                          color: 'var(--text-secondary)',
                          marginBottom: 4,
                        }}
                      >
                        Usados recentemente
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: 6,
                          flexWrap: 'wrap',
                        }}
                      >
                        {recentes.map((produto) => {
                          const temEstoque = estoque.some(
                            (item) => item.produto_id === produto.id && item.quantidade > 0,
                          );
                          return (
                            <button
                              key={produto.id}
                              type="button"
                              disabled={!temEstoque}
                              onClick={() => {
                                addToCart(produto);
                                closeProductModal();
                              }}
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                                borderRadius: 12,
                                cursor: temEstoque ? 'pointer' : 'not-allowed',
                                opacity: temEstoque ? 1 : 0.4,
                                background: 'var(--bg-card)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              {produto.nome}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                } catch {
                  return null;
                }
              })()}
            <div
              style={{
                overflowY: 'auto',
                flex: 1,
                borderRadius: 6,
                border: '1px solid var(--border)',
              }}
            >
              {produtosModal.slice(0, LIMITE_LISTA_PRODUTOS).map((produto) => {
                const estoquesDisponiveis = estoquePorProduto.get(produto.id) || [];
                const temEstoque = estoquesDisponiveis.length > 0;
                return (
                  <div
                    key={produto.id}
                    onClick={() => {
                      if (temEstoque) {
                        addToCart(produto);
                        closeProductModal();
                      }
                    }}
                    style={{
                      padding: '12px 14px',
                      cursor: temEstoque ? 'pointer' : 'not-allowed',
                      opacity: temEstoque ? 1 : 0.45,
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'transparent',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={(evt) => {
                      if (temEstoque) {
                        evt.currentTarget.style.background = 'var(--accent)22';
                      }
                    }}
                    onMouseLeave={(evt) => {
                      evt.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <div>
                      <strong
                        style={{
                          fontSize: 14,
                        }}
                      >
                        {produto.nome}
                      </strong>
                      {produto.categoria_nome && (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {produto.categoria_nome}
                        </span>
                      )}
                      {temEstoque && (
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                          }}
                        >
                          {estoquesDisponiveis
                            .map((item) => `${item.tamanho}/${item.cor} (${item.quantidade})`)
                            .join(' · ')}
                        </div>
                      )}
                    </div>
                    <div
                      style={{
                        textAlign: 'right',
                        flexShrink: 0,
                        marginLeft: 12,
                      }}
                    >
                      <div
                        style={{
                          fontWeight: 700,
                          color: 'var(--accent)',
                          fontSize: 15,
                        }}
                      >
                        {formatCurrency(produto.preco_venda)}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: temEstoque ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {temEstoque ? 'Em estoque' : 'Sem estoque'}
                      </div>
                    </div>
                  </div>
                );
              })}
              {produtosModal.length > LIMITE_LISTA_PRODUTOS && (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 12,
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Mostrando {LIMITE_LISTA_PRODUTOS} de {produtosModal.length} produtos — digite ou escolha uma
                  categoria para refinar.
                </p>
              )}
              {produtosModal.length === 0 && (
                <p
                  style={{
                    textAlign: 'center',
                    padding: 24,
                    color: 'var(--text-secondary)',
                  }}
                >
                  Nenhum produto encontrado
                </p>
              )}
            </div>
          </div>
        </div>
      )}
      {variacaoProduto && (
        <div className="modal-overlay" style={{ zIndex: 350 }}>
          <div className="modal" onClick={(evt) => evt.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 style={{ marginBottom: 4 }}>{variacaoProduto.nome}</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              Escolha o tamanho / cor
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
              {(estoquePorProduto.get(variacaoProduto.id) || []).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="btn-secondary"
                  style={{ padding: 12, textAlign: 'center' }}
                  onClick={() => {
                    const produto = variacaoProduto;
                    setVariacaoProduto(null);
                    addToCart(produto, item);
                  }}
                >
                  <div style={{ fontSize: 16, fontWeight: 700 }}>{item.tamanho || '-'}</div>
                  <div style={{ fontSize: 12 }}>{item.cor || '-'}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{item.quantidade} em estoque</div>
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <button type="button" className="btn-secondary" onClick={() => setVariacaoProduto(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
      {showClientSelect && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 480,
              width: '95vw',
              maxHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h3
                style={{
                  margin: 0,
                }}
              >
                Selecionar Cliente
              </h3>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 13,
                }}
                onClick={() => setShowClientSelect(false)}
              >
                Fechar
              </button>
            </div>
            <input
              placeholder="Buscar cliente por nome ou CPF..."
              value={clienteSearch}
              onChange={(evt) => setClienteSearch(evt.target.value)}
              autoFocus
              style={{
                marginBottom: 8,
              }}
            />
            <div
              style={{
                overflowY: 'auto',
                flex: 1,
                border: '1px solid var(--border)',
                borderRadius: 6,
              }}
            >
              {(() => {
                const termo = normalize(clienteSearch);
                const clientesFiltrados = clientes.filter(
                  (cliente) =>
                    !clienteSearch ||
                    normalize(cliente.nome).includes(termo) ||
                    (cliente.cpf && cliente.cpf.includes(clienteSearch)),
                );
                return clientesFiltrados.length === 0 ? (
                  <p
                    style={{
                      padding: 12,
                      color: 'var(--text-secondary)',
                      fontSize: 13,
                    }}
                  >
                    Nenhum cliente encontrado
                  </p>
                ) : (
                  clientesFiltrados.map((cliente) => (
                    <div
                      key={cliente.id}
                      onClick={() => {
                        setSelectedClient(cliente);
                        setShowClientSelect(false);
                        setClienteSearch('');
                      }}
                      style={{
                        padding: '10px 12px',
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {cliente.nome}{' '}
                      {cliente.cpf && (
                        <span
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          - {cliente.cpf}
                        </span>
                      )}
                    </div>
                  ))
                );
              })()}
            </div>
            <div
              style={{
                marginTop: 12,
                textAlign: 'right',
              }}
            >
              <button
                className="btn-success"
                style={{
                  padding: '6px 14px',
                  fontSize: 13,
                }}
                onClick={() => {
                  setShowClientSelect(false);
                  setShowNewClient(true);
                }}
              >
                + Novo Cliente
              </button>
            </div>
          </div>
        </div>
      )}
      {showNewClient && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 560,
              width: '95vw',
              maxHeight: '88vh',
              overflowY: 'auto',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h3
                style={{
                  margin: 0,
                }}
              >
                Novo Cliente
              </h3>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 13,
                }}
                onClick={() => setShowNewClient(false)}
              >
                Fechar
              </button>
            </div>
            <form onSubmit={handleCreateClient}>
              <div className="form-group">
                <label>Nome *</label>
                <input
                  value={newClientForm.nome}
                  onChange={(evt) =>
                    setNewClientForm({
                      ...newClientForm,
                      nome: evt.target.value,
                    })
                  }
                  autoFocus
                  required
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>CPF</label>
                  <input
                    value={newClientForm.cpf}
                    onChange={(evt) =>
                      setNewClientForm({
                        ...newClientForm,
                        cpf: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Telefone</label>
                  <input
                    value={newClientForm.telefone}
                    onChange={(evt) =>
                      setNewClientForm({
                        ...newClientForm,
                        telefone: evt.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={newClientForm.email}
                    onChange={(evt) =>
                      setNewClientForm({
                        ...newClientForm,
                        email: evt.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Endereço</label>
                  <input
                    value={newClientForm.endereco}
                    onChange={(evt) =>
                      setNewClientForm({
                        ...newClientForm,
                        endereco: evt.target.value,
                      })
                    }
                  />
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 8,
                  justifyContent: 'flex-end',
                }}
              >
                <button type="button" className="btn-secondary" onClick={() => setShowNewClient(false)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-success">
                  Salvar e Selecionar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showVendedorSelect && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 480,
              width: '95vw',
              maxHeight: '80vh',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h3
                style={{
                  margin: 0,
                }}
              >
                Selecionar Vendedor
              </h3>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 13,
                }}
                onClick={() => setShowVendedorSelect(false)}
              >
                Fechar
              </button>
            </div>
            {vendedores.length === 0 ? (
              <p
                style={{
                  padding: 12,
                  color: 'var(--warning)',
                  fontSize: 13,
                }}
              >
                Nenhum operador disponível (vendedor, caixa ou gerente). Cadastre em Usuários.
              </p>
            ) : (
              <>
                <input
                  placeholder="Buscar vendedor..."
                  value={vendedorSearch}
                  onChange={(evt) => setVendedorSearch(evt.target.value)}
                  autoFocus
                  style={{
                    marginBottom: 8,
                  }}
                />
                <div
                  style={{
                    overflowY: 'auto',
                    flex: 1,
                    border: '1px solid var(--border)',
                    borderRadius: 6,
                  }}
                >
                  {(() => {
                    const termo = normalize(vendedorSearch);
                    return vendedores
                      .filter(
                        (vendedor) =>
                          !vendedorSearch ||
                          normalize(vendedor.nome).includes(termo) ||
                          normalize(vendedor.login).includes(termo),
                      )
                      .map((vendedor) => {
                        const cargoLabel =
                          vendedor.cargo === 'gerente'
                            ? 'Gerente'
                            : vendedor.cargo === 'caixa'
                              ? 'Caixa'
                              : 'Vendedor';
                        return (
                          <div
                            key={vendedor.id}
                            onClick={() => {
                              setSelectedVendedor(vendedor);
                              setShowVendedorSelect(false);
                              setVendedorSearch('');
                            }}
                            style={{
                              padding: '10px 12px',
                              cursor: 'pointer',
                              borderBottom: '1px solid var(--border)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span>
                              {vendedor.nome}{' '}
                              <span
                                style={{
                                  fontSize: 12,
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                - {vendedor.login}
                              </span>
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                color: 'var(--text-secondary)',
                                background: 'var(--bg-secondary)',
                                padding: '2px 8px',
                                borderRadius: 10,
                              }}
                            >
                              {cargoLabel}
                            </span>
                          </div>
                        );
                      });
                  })()}
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {barcodeMode && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(evt) => evt.stopPropagation()}
            style={{
              maxWidth: 380,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                fontSize: 56,
                marginBottom: 8,
              }}
            >
              📦
            </div>
            <h2
              style={{
                marginBottom: 8,
              }}
            >
              Aguardando Leitura
            </h2>
            <p
              style={{
                color: 'var(--text-secondary)',
                fontSize: 14,
                marginBottom: 24,
              }}
            >
              Aproxime o leitor de código de barras do produto. A janela continua aberta para as próximas
              peças — Esc para terminar.
            </p>
            <form onSubmit={handleBarcodeSubmit}>
              <input
                ref={barcodeInputRef}
                value={barcodeInput}
                onChange={(evt) => {
                  setBarcodeInput(evt.target.value);
                  setBarcodeError('');
                }}
                placeholder="Código de barras..."
                autoComplete="off"
                style={{
                  textAlign: 'center',
                  fontSize: 18,
                  letterSpacing: 3,
                  marginBottom: 8,
                }}
              />
              {barcodeError && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                >
                  {barcodeError}
                </p>
              )}
              {barcodeUltimo && (
                <p
                  style={{
                    color: 'var(--success)',
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                >
                  ✓ Adicionado: {barcodeUltimo} · {cart.reduce((acc, item) => acc + item.quantidade, 0)} peça(s)
                  no carrinho
                </p>
              )}
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 16,
                }}
              >
                <button
                  type="button"
                  className="btn-secondary"
                  style={{
                    flex: 1,
                  }}
                  onClick={closeBarcodeMode}
                >
                  Concluir
                </button>
                <button
                  type="submit"
                  className="btn-primary"
                  style={{
                    flex: 1,
                  }}
                >
                  Buscar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showCheckout && (
        <div className="modal-overlay">
          <div className="modal" onClick={(evt) => evt.stopPropagation()}>
            <h2
              style={{
                marginBottom: 20,
              }}
            >
              Finalizar Venda
            </h2>
            <div
              style={{
                textAlign: 'center',
                marginBottom: 24,
              }}
            >
              <span
                style={{
                  fontSize: 14,
                  color: 'var(--text-secondary)',
                }}
              >
                Total a pagar
              </span>
              <p
                style={{
                  fontSize: 36,
                  fontWeight: 700,
                  color: 'var(--accent)',
                }}
              >
                {formatCurrency(total)}
              </p>
              {freteValor > 0 && (
                <p
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    marginTop: 4,
                  }}
                >
                  Mercadoria: {formatCurrency(Math.max(0, subtotal - descontos))} + Frete:{' '}
                  {formatCurrency(freteValor)}
                </p>
              )}
            </div>
            <div className="form-group">
              <label>Forma de Pagamento</label>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                  marginTop: 8,
                  flexWrap: 'wrap',
                }}
              >
                {formasPagamento.map((forma) => {
                  const ehDinheiro = forma.nome.toLowerCase().includes('dinheiro');
                  const icones = {
                    Dinheiro: '💵',
                    'Cartão Débito': '💳',
                    'Cartão Crédito': '💳',
                    PIX: '📱',
                  };
                  const rotulos = {
                    Dinheiro: 'Dinheiro',
                    'Cartão Débito': 'Débito',
                    'Cartão Crédito': 'Crédito',
                    PIX: 'PIX',
                  };
                  const icone = Object.keys(icones).find((chave) => forma.nome.includes(chave))
                    ? icones[Object.keys(icones).find((chave) => forma.nome.includes(chave))]
                    : '💰';
                  const selecionada = paymentMethod === forma.nome;
                  return (
                    <button
                      key={forma.id}
                      type="button"
                      onMouseDown={(evt) => {
                        evt.preventDefault();
                      }}
                      onClick={(evt) => {
                        evt.preventDefault();
                        evt.stopPropagation();
                        setPaymentMethod(forma.nome);
                        if (!forma.nome.toLowerCase().includes('crédito')) {
                          setParcelas(1);
                        }
                        setCashFieldVisible(!!ehDinheiro);
                      }}
                      style={{
                        flex: '1 1 auto',
                        minWidth: 100,
                        padding: 12,
                        background: selecionada ? 'var(--accent)' : 'var(--bg-card)',
                        color: selecionada ? 'var(--btn-text)' : 'var(--text-primary)',
                        fontSize: 13,
                        border: selecionada ? '2px solid var(--accent-hover)' : '2px solid transparent',
                        borderRadius: 6,
                        cursor: 'pointer',
                      }}
                    >
                      {icone}{' '}
                      {rotulos[Object.keys(rotulos).find((chave) => forma.nome.includes(chave))] ||
                        forma.nome}
                    </button>
                  );
                })}
              </div>
            </div>
            <div
              className="form-group"
              style={{
                marginTop: 12,
              }}
            >
              <label>
                Frete (R$){' '}
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--text-secondary)',
                    fontWeight: 'normal',
                  }}
                >
                  — opcional, soma no total
                </span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={frete}
                onChange={(evt) => setFrete(evt.target.value)}
                placeholder="0,00"
                style={{
                  fontSize: 16,
                  padding: 10,
                }}
              />
            </div>
            {ehFiado && (
              <div className="form-group">
                <label>Vencimento do fiado</label>
                <input
                  type="date"
                  value={vencimentoFiado}
                  onChange={(evt) => setVencimentoFiado(evt.target.value)}
                />
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>
                  Em branco: 30 dias.
                  {fiadoDoCliente
                    ? ` Este cliente já tem ${formatCurrency(fiadoDoCliente.total_aberto)} em aberto.`
                    : ''}
                </p>
              </div>
            )}
            {paymentMethod && !ehFiado && (
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={pagMisto}
                    onChange={(evt) => setPagMisto(evt.target.checked)}
                    style={{ width: 'auto', margin: 0 }}
                  />
                  Dividir em duas formas de pagamento
                </label>
                {pagMisto && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <div style={{ flex: '1 1 140px' }}>
                      <label style={{ fontSize: 12 }}>Valor em {paymentMethod}</label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={valorParte1}
                        onChange={(evt) => setValorParte1(evt.target.value)}
                        placeholder="0,00"
                      />
                    </div>
                    <div style={{ flex: '1 1 160px' }}>
                      <label style={{ fontSize: 12 }}>Restante em</label>
                      <select value={segundaForma} onChange={(evt) => setSegundaForma(evt.target.value)}>
                        <option value="">Selecione...</option>
                        {formasPagamento
                          .filter((forma) => forma.nome !== paymentMethod && !/fiado|credi[aá]rio/i.test(forma.nome))
                          .map((forma) => (
                            <option key={forma.id} value={forma.nome}>
                              {forma.nome}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div style={{ flex: '1 1 100%', fontSize: 13, color: 'var(--text-secondary)' }}>
                      {Number.isFinite(parte1) && parte1 > 0 && parte1 < total
                        ? `${paymentMethod}: ${formatCurrency(parte1)} + ${segundaForma || 'segunda forma'}: ${formatCurrency(parte2)}`
                        : `Informe um valor entre R$ 0,01 e ${formatCurrency(total)}`}
                    </div>
                  </div>
                )}
              </div>
            )}
            {formaCredito && (
              <div
                className="form-group"
                style={{
                  marginTop: 12,
                }}
              >
                <label>Número de Parcelas</label>
                <div
                  style={{
                    display: 'flex',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginTop: 8,
                  }}
                >
                  {Array.from(
                    {
                      length: 12,
                    },
                    (vazio, idx) => idx + 1,
                  ).map((parcela) => (
                    <button
                      key={parcela}
                      type="button"
                      onClick={() => setParcelas(parcela)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        fontSize: 13,
                        background: parcelas === parcela ? 'var(--accent)' : 'var(--bg-card)',
                        color: parcelas === parcela ? 'var(--btn-text)' : 'var(--text-primary)',
                        border:
                          parcelas === parcela ? '2px solid var(--accent-hover)' : '2px solid transparent',
                      }}
                    >
                      {parcela}x{' '}
                      {parcela > 1
                        ? `= ${((Number.isFinite(valorNoCredito) ? valorNoCredito : total) / parcela).toLocaleString('pt-BR', {
                            style: 'currency',
                            currency: 'BRL',
                          })}`
                        : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div
              className="form-group"
              style={{
                display: temDinheiro ? 'block' : 'none',
              }}
            >
              <label>
                Valor Recebido{mistoAtivo ? ` em dinheiro (parte: ${formatCurrency(valorEmDinheiro)})` : ''}
              </label>
              <input
                ref={cashInputRef}
                type="text"
                autoComplete="off"
                value={cashGiven}
                onChange={(evt) => setCashGiven(evt.target.value)}
                placeholder="0.00"
                style={{
                  fontSize: 20,
                  padding: 12,
                }}
              />
              {temDinheiro &&
                cashGiven &&
                Number.isFinite(valorRecebidoNumero) &&
                valorRecebidoNumero >= valorEmDinheiro && (
                  <p
                    style={{
                      marginTop: 8,
                      fontSize: 18,
                      color: 'var(--success)',
                    }}
                  >
                    Troco: {formatCurrency(troco)}
                  </p>
                )}
            </div>
            <div
              style={{
                display: 'flex',
                gap: 8,
                marginTop: 20,
              }}
            >
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                  padding: 12,
                }}
                onClick={closeCheckout}
              >
                Voltar
              </button>
              <button
                className="btn-success"
                style={{
                  flex: 2,
                  padding: 12,
                  fontSize: 18,
                }}
                onClick={() => finalizeSale()}
              >
                Confirmar Pagamento
              </button>
            </div>
          </div>
        </div>
      )}
      {holdLabelPrompt && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 400,
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: 360,
              width: '90vw',
              padding: 24,
            }}
          >
            <h3
              style={{
                marginBottom: 12,
              }}
            >
              Segurar Venda
            </h3>
            <div className="form-group">
              <label>Identificação (opcional)</label>
              <input
                value={holdLabelPrompt.label}
                autoFocus
                onChange={(evt) =>
                  setHoldLabelPrompt({
                    label: evt.target.value,
                  })
                }
                onKeyDown={(evt) => evt.key === 'Enter' && holdSale(holdLabelPrompt.label)}
                placeholder="Ex: João, mesa 2..."
              />
            </div>
            <div
              style={{
                display: 'flex',
                gap: 8,
              }}
            >
              <button
                className="btn-secondary"
                style={{
                  flex: 1,
                }}
                onClick={() => setHoldLabelPrompt(null)}
              >
                Cancelar
              </button>
              <button
                className="btn-success"
                style={{
                  flex: 1,
                }}
                onClick={() => holdSale(holdLabelPrompt.label)}
              >
                Segurar
              </button>
            </div>
          </div>
        </div>
      )}
      {showHoldList && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 400,
          }}
        >
          <div
            className="card"
            style={{
              maxWidth: 500,
              width: '90vw',
              maxHeight: '80vh',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <h3
                style={{
                  margin: 0,
                }}
              >
                Vendas em Espera ({heldSales.length})
              </h3>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                onClick={() => setShowHoldList(false)}
              >
                Fechar
              </button>
            </div>
            {heldSales.length === 0 ? (
              <p
                style={{
                  color: 'var(--text-secondary)',
                  textAlign: 'center',
                  padding: 20,
                }}
              >
                Nenhuma venda em espera
              </p>
            ) : (
              <div
                style={{
                  overflowY: 'auto',
                  flex: 1,
                }}
              >
                {heldSales.map((vendaEspera) => {
                  const totalEspera = (vendaEspera.cart || []).reduce(
                    (acc, item) => acc + item.preco_unitario * item.quantidade,
                    0,
                  );
                  return (
                    <div
                      key={vendaEspera.id}
                      style={{
                        padding: 10,
                        borderBottom: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong>{vendaEspera.label}</strong>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {new Date(vendaEspera.savedAt).toLocaleString('pt-BR')} |{' '}
                          {(vendaEspera.cart || []).length} itens | {formatCurrency(totalEspera)}
                          {vendaEspera.cliente ? ` | ${vendaEspera.cliente.nome}` : ''}
                        </div>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          gap: 6,
                        }}
                      >
                        <button
                          className="btn-success"
                          style={{
                            padding: '4px 10px',
                            fontSize: 12,
                          }}
                          onClick={() => resumeHold(vendaEspera)}
                        >
                          Retomar
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 8px',
                            fontSize: 12,
                          }}
                          onClick={() => removeHold(vendaEspera.id)}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {descontoAuth &&
        (() => {
          const confirmarAdmin = async () => {
            // Enter duplo não pode registrar a venda duas vezes.
            if (autorizandoRef.current) return;
            autorizandoRef.current = true;
            try {
              const res = await window.api.post('/api/auth/verify-admin', {
                login: descontoAuth.login,
                senha: descontoAuth.senha,
              });
              if (res && res.ok) {
                const credenciais = { login: descontoAuth.login, senha: descontoAuth.senha };
                setDescontoAuth(null);
                // O servidor revalida a senha ao gravar a venda.
                finalizeSale(true, credenciais);
              } else {
                setDescontoAuth({
                  ...descontoAuth,
                  erro: 'Usuário não é admin nem gerente',
                });
              }
            } catch (err) {
              const { status, cleanMsg } = parseApiError(err);
              const mensagem =
                status === 401 || /senha|usu[aá]rio/i.test(cleanMsg)
                  ? 'Credenciais inválidas'
                  : cleanMsg || 'Erro ao autenticar';
              setDescontoAuth({
                ...descontoAuth,
                erro: mensagem,
              });
            } finally {
              autorizandoRef.current = false;
            }
          };
          return (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0,0,0,0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 400,
              }}
            >
              <div
                className="card"
                style={{
                  maxWidth: 420,
                  width: '90vw',
                  padding: 24,
                }}
              >
                <h3
                  style={{
                    marginBottom: 12,
                    color: 'var(--warning)',
                  }}
                >
                  Autorização de Desconto
                </h3>
                <p
                  style={{
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    marginBottom: 12,
                  }}
                >
                  {descontoAuth.interna
                    ? `Compra interna (venda a preço de custo, ${descontoAuth.pct.toFixed(1)}% de desconto) exige autorização.`
                    : `Desconto de ${descontoAuth.pct.toFixed(1)}% ultrapassa o limite de ${descontoAuth.limite}%.`}{' '}
                  Informe credenciais de um administrador ou gerente.
                </p>
                <div className="form-group">
                  <label>Login (admin ou gerente)</label>
                  <input
                    value={descontoAuth.login}
                    onChange={(evt) =>
                      setDescontoAuth({
                        ...descontoAuth,
                        login: evt.target.value,
                        erro: '',
                      })
                    }
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Senha</label>
                  <input
                    type="password"
                    value={descontoAuth.senha}
                    onChange={(evt) =>
                      setDescontoAuth({
                        ...descontoAuth,
                        senha: evt.target.value,
                        erro: '',
                      })
                    }
                    onKeyDown={(evt) => {
                      if (evt.key === 'Enter') {
                        confirmarAdmin();
                      }
                    }}
                  />
                  {descontoAuth.erro && (
                    <p
                      style={{
                        color: 'var(--danger)',
                        fontSize: 12,
                        marginTop: 4,
                      }}
                    >
                      {descontoAuth.erro}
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
                    onClick={() => setDescontoAuth(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    className="btn-success"
                    style={{
                      flex: 1,
                    }}
                    onClick={confirmarAdmin}
                  >
                    Autorizar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      {toast && (
        <div
          onClick={() => setToast(null)}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 400,
            background: toast.type === 'warning' ? 'var(--warning)' : 'var(--accent)',
            color: 'white',
            padding: '12px 18px',
            borderRadius: 8,
            maxWidth: 420,
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
            whiteSpace: 'pre-line',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          {toast.msg}
        </div>
      )}
      {modalEl}
    </div>
  );
}
export function EstoqueSelect({ estoque, produtos, value, onChange }) {
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(false);
  const estoqueDisponivel = estoque.filter((item) => item.quantidade > 0);
  const descricaoItem = (item) => {
    const produto = produtos.find((produtoItem) => produtoItem.id === item.produto_id);
    return `${produto ? produto.nome : `#${item.produto_id}`} (${item.tamanho || '-'}/${item.cor || '-'}) — disp: ${item.quantidade}`;
  };
  const selecionado = estoqueDisponivel.find((item) => String(item.id) === String(value));
  const filtrados = busca
    ? estoqueDisponivel.filter((item) => {
        const produto = produtos.find((produtoItem) => produtoItem.id === item.produto_id);
        return fuzzyMatch(`${produto ? produto.nome : ''} ${item.tamanho || ''} ${item.cor || ''}`, busca);
      })
    : estoqueDisponivel;
  return (
    <div>
      <input
        value={aberto ? busca : selecionado ? descricaoItem(selecionado) : ''}
        placeholder="— escolher depois ao aprovar —"
        onFocus={() => {
          setAberto(true);
          setBusca('');
        }}
        onChange={(evt) => {
          setBusca(evt.target.value);
          setAberto(true);
        }}
        onBlur={() => setTimeout(() => setAberto(false), 150)}
      />
      {aberto && (
        <div
          style={{
            marginTop: 4,
            maxHeight: 220,
            overflowY: 'auto',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            borderRadius: 6,
          }}
        >
          <div
            onMouseDown={() => {
              onChange('');
              setAberto(false);
              setBusca('');
            }}
            style={{
              padding: '8px 10px',
              cursor: 'pointer',
              borderBottom: '1px solid var(--border)',
              color: 'var(--text-secondary)',
              fontSize: 13,
            }}
          >
            — escolher depois ao aprovar —
          </div>
          {filtrados.length === 0 ? (
            <div
              style={{
                padding: '8px 10px',
                color: 'var(--text-secondary)',
                fontSize: 13,
              }}
            >
              Nenhum item encontrado
            </div>
          ) : (
            filtrados.slice(0, 100).map((item) => (
              <div
                key={item.id}
                onMouseDown={() => {
                  onChange(String(item.id));
                  setAberto(false);
                  setBusca('');
                }}
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                {descricaoItem(item)}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
