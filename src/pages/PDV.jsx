import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitirNfce } from '../api/nfce';
import { useModal } from '../components/Modal';
import { buildDanfceHTML } from '../utils/danfce';
import { parseApiError } from '../utils/errors';
import { fuzzyMatch, normalize } from '../utils/fuzzySearch';
import { buildPixPayload } from '../utils/pix';
import { buildReceiptHTML } from '../utils/receipt';
import { useEscapeKey } from '../utils/useEscapeKey';

export default function PDV({ user, onClose, onCartChange }) {
  const [h, y] = useState([]);
  const [p, j] = useState([]);
  const [g, m] = useState([]);
  const [a, s] = useState([]);
  const [d, u] = useState([]);
  const [v, w] = useState('');
  const [_, P] = useState([]);
  const [k, A] = useState([]);
  const [$, ee] = useState(null);
  const [J, z] = useState(null);
  const [T, q] = useState(null);
  const [S, E] = useState(null);
  const [I, G] = useState(false);
  const [te, oe] = useState('');
  const [X, fe] = useState(false);
  const ie = useRef(null);
  useEffect(() => {
    if (X && ie.current) {
      ie.current.focus();
    }
  }, [X]);
  const [K, V] = useState('');
  const [ce, L] = useState(false);
  const [ae, de] = useState(false);
  const [Se, N] = useState(false);
  const [W, be] = useState({
    nome: '',
    cpf: '',
    telefone: '',
    email: '',
    endereco: '',
  });
  const [ge, ke] = useState(null);
  const [Te, Z] = useState(null);
  const [se, Oe] = useState(false);
  const [Ae, $e] = useState({
    status: 'idle',
    nota: null,
    error: null,
  });
  const [qe, Q] = useState(false);
  const [R, ye] = useState(false);
  const [_e, je] = useState('');
  const [B, we] = useState('percentual');
  const [Fe, Ze] = useState('');
  const [dt, At] = useState('fixo');
  const [zt, Dn] = useState(false);
  const [yt, nn] = useState('');
  const [Mr, re] = useState('');
  const De = useRef(null);
  const [Me, Ge] = useState('');
  const [et, Qe] = useState('');
  const [me, gt] = useState(1);
  const [Ct, jt] = useState('');
  const [Hn, An] = useState([]);
  const [Ke, rn] = useState({});
  useRef(null);
  const an = useRef(null);
  const [Gt, ia] = useState(null);
  const [ut, mn] = useState(null);
  const [Qt, Ls] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pdv_held_sales') || '[]');
    } catch {
      return [];
    }
  });
  const [sr, Gn] = useState(false);
  const [zn, Qn] = useState(null);
  const qa = (O) => {
    Ls(O);
    try {
      localStorage.setItem('pdv_held_sales', JSON.stringify(O));
    } catch {}
  };
  const Lo = (O) => {
    if (k.length === 0) return;
    const U = {
      id: Date.now(),
      label: O || `Venda ${new Date().toLocaleTimeString('pt-BR')}`,
      cart: k,
      cliente: $,
      vendedor: J,
      descontoGlobal: _e,
      descontoGlobalTipo: B,
      descontoGlobal2: Fe,
      descontoGlobalTipo2: dt,
      savedAt: new Date().toISOString(),
    };
    qa([U, ...Qt]);
    A([]);
    ee(null);
    z(null);
    je('');
    Ze('');
    Qn(null);
  };
  const Fs = (O) => {
    if (k.length > 0) {
      showAlert('Finalize ou limpe o carrinho atual antes de retomar uma venda em espera.');
      return;
    }
    A(O.cart || []);
    ee(O.cliente || null);
    z(O.vendedor || null);
    je(O.descontoGlobal || '');
    we(O.descontoGlobalTipo || 'percentual');
    Ze(O.descontoGlobal2 || '');
    At(O.descontoGlobalTipo2 || 'fixo');
    qa(Qt.filter((U) => U.id !== O.id));
    Gn(false);
  };
  const Xn = (O) => {
    qa(Qt.filter((U) => U.id !== O));
  };
  const { showAlert, askConfirm, withLoading, modalEl } = useModal();
  const Va = () =>
    askConfirm(
      'Cancelar venda? Os itens do carrinho serão perdidos.',
      () => {
        A([]);
        je('');
        Ze('');
        we('percentual');
        At('fixo');
      },
      {
        confirmLabel: 'Cancelar Venda',
      },
    );
  useEffect(() => {
    Is();
  }, []);
  const la = () => {
    var O;
    if (!((O = document.activeElement) == null)) {
      O.blur();
    }
    Dn(false);
    nn('');
    re('');
  };
  const ca = () => {
    var O;
    if (!((O = document.activeElement) == null)) {
      O.blur();
    }
    L(false);
  };
  useEffect(() => {
    if (zt) {
      nn('');
      re('');
      setTimeout(() => {
        return De.current?.focus();
      }, 50);
    }
  }, [zt]);
  const Is = () => {
    window.api
      .get('/api/produtos')
      .then(y)
      .catch(() => {});
    window.api
      .get('/api/estoque')
      .then(j)
      .catch(() => {});
    window.api
      .get('/api/clientes')
      .then(m)
      .catch(() => {});
    window.api
      .get('/api/usuarios')
      .then((O) => s(O.filter((U) => U.ativo && ['vendedor', 'caixa', 'gerente'].includes(U.cargo))))
      .catch(() => {});
    window.api
      .get('/api/promocoes/ativas')
      .then(u)
      .catch(() => {});
    window.api
      .get('/api/formas-pagamento')
      .then((O) => An(O.filter((U) => U.ativa)))
      .catch(() => {});
    window.api
      .get('/api/configuracoes')
      .then(rn)
      .catch(() => {});
  };
  useEffect(() => {
    const O = (U) => {
      if (
        (U.key === 'F2' && k.length > 0 && (U.preventDefault(), L(true)),
        U.key === 'F4' && k.length > 0 && (U.preventDefault(), Va()),
        U.key === 'Enter' && v && /^\d{8,}$/.test(v))
      ) {
        U.preventDefault();
        const le = $o(v);
        if (le) {
          const ve = at(v);
          fa(le, ve);
        } else showAlert('Produto com código de barras não encontrado');
      }
      if (U.key === 'Escape') {
        if (se && ge) {
          U.preventDefault();
          Oe(false);
          ke(null);
          q(null);
          E(null);
          z(null);
        } else {
          if (ce) {
            U.preventDefault();
            ca();
          }
        }
      }
    };
    window.addEventListener('keydown', O);
    return () => window.removeEventListener('keydown', O);
  }, [k, v, h, ce, se, ge]);
  const $o = (O) => {
    const U = O.trim();
    const le = p.find((ve) => ve.codigo_barras && ve.codigo_barras === U);
    return le
      ? h.find((ve) => ve.id === le.produto_id) || null
      : h.find((ve) => ve.codigo_barras && ve.codigo_barras === U) || null;
  };
  const at = (O) => {
    const U = O.trim();
    const le = p.find((We) => We.codigo_barras && We.codigo_barras === U && We.quantidade > 0);
    if (le) return le;
    const ve = h.find((We) => We.codigo_barras && We.codigo_barras === U);
    return (ve && p.find((We) => We.produto_id === ve.id && We.quantidade > 0)) || null;
  };
  const $s = (O) => {
    if ((O.preventDefault(), !yt.trim())) return;
    const U = $o(yt);
    if (U) {
      const le = at(yt);
      fa(U, le);
      la();
    } else {
      re(`Produto não encontrado: "${yt}"`);
      nn('');
      setTimeout(() => {
        return De.current?.focus();
      }, 50);
    }
  };
  const [$t, da] = useState(null);
  const [Yn, qo] = useState(false);
  const [Ua, lr] = useState(false);
  const on = useRef(null);
  const ua = () => {
    var O;
    if (!((O = document.activeElement) == null)) {
      O.blur();
    }
    qo(false);
  };
  useEscapeKey(qe, () => Q(false));
  useEscapeKey(Yn, ua);
  useEscapeKey(ae, () => de(false));
  useEscapeKey(Se, () => N(false));
  useEscapeKey(I, () => G(false));
  useEscapeKey(zt, la);
  useEscapeKey(ce, ca);
  useEscapeKey(!!zn, () => Qn(null));
  useEscapeKey(sr, () => Gn(false));
  useEscapeKey(!!ut, () => mn(null));
  useEffect(() => {
    if (Yn) {
      w('');
      P([]);
      da(null);
      setTimeout(() => {
        return on.current?.focus();
      }, 50);
    }
  }, [Yn]);
  const qt = useCallback(
    (O) => {
      if (!O) {
        P([]);
        return;
      }
      const U = p.filter((ve) => ve.codigo_barras && ve.codigo_barras.includes(O)).map((ve) => ve.produto_id);
      const le = h.filter((ve) => {
        const We = fuzzyMatch(ve.nome, O);
        const Je = ve.codigo_barras && ve.codigo_barras === O;
        const wt = U.includes(ve.id);
        return (We || Je || wt) && (!$t || ve.categoria_id === $t);
      });
      P(le);
    },
    [h, p, $t],
  );
  useEffect(() => {
    if (Ua) {
      qt(v);
    }
  }, [v, qt, Ua]);
  const Vo = useMemo(() => {
    const O = new Map();
    h.forEach((U) => {
      if (U.categoria_id && U.categoria_nome && !O.has(U.categoria_id)) {
        O.set(U.categoria_id, U.categoria_nome);
      }
    });
    return Array.from(O.entries())
      .map(([U, le]) => ({
        id: U,
        nome: le,
      }))
      .sort((U, le) => U.nome.localeCompare(le.nome));
  }, [h]);
  const qs = (O) => {
    w(O.target.value);
    lr(true);
    ye(true);
    qt(O.target.value);
  };
  const fa = (O, U = null) => {
    const le = U || p.find((ht) => ht.produto_id === O.id && ht.quantidade > 0);
    if (!le) {
      showAlert('Produto sem estoque disponível');
      return;
    }
    try {
      const ht = localStorage.getItem('pdv_recent_products');
      const In = (ht ? JSON.parse(ht) : []).filter((Ws) => Ws !== O.id);
      In.unshift(O.id);
      localStorage.setItem('pdv_recent_products', JSON.stringify(In.slice(0, 10)));
    } catch {}
    const ve = d.find(
      (ht) =>
        ht.aplicavel_a === 'produto' && ht.regras && ht.regras.some((Vt) => Number(Vt.produto_id) === O.id),
    );
    let We = O.preco_venda;
    let Je = null;
    if (ve) {
      if (ve.tipo === 'percentual') {
        We = We * (1 - ve.valor / 100);
      } else {
        We = Math.max(0, We - ve.valor);
      }
      Je = ve.nome;
    }
    const wt = k.find((ht) => ht.estoque_id === le.id);
    if (wt) {
      if (wt.quantidade >= le.quantidade) {
        showAlert('Estoque insuficiente');
        return;
      }
      A(
        k.map((ht) =>
          ht.estoque_id === le.id
            ? {
                ...ht,
                quantidade: ht.quantidade + 1,
              }
            : ht,
        ),
      );
    } else
      A([
        ...k,
        {
          estoque_id: le.id,
          produto_id: O.id,
          produto_nome: O.nome,
          preco_unitario: We,
          preco_original: O.preco_venda,
          preco_av: Number(O.preco_av) || 0,
          preco_custo: Number(O.preco_custo) || 0,
          promo_aplicada: Je,
          quantidade: 1,
          desconto_item: 0,
          tamanho: le.tamanho,
          cor: le.cor,
        },
      ]);
    w('');
    P([]);
  };
  useEffect(() => {
    if (onCartChange) {
      onCartChange(k);
    }
  }, [k]);
  const cr = (O) => {
    A(k.filter((U) => U.estoque_id !== O));
  };
  const Lr = (O, U) => {
    const le = p.find((ve) => ve.id === O);
    if (!le) {
      showAlert('Item não encontrado no estoque atual. Recarregue o PDV.');
      cr(O);
      return;
    }
    if (U > le.quantidade) {
      showAlert('Estoque insuficiente');
      return;
    }
    if (U <= 0) {
      cr(O);
      return;
    }
    A(
      k.map((ve) =>
        ve.estoque_id === O
          ? {
              ...ve,
              quantidade: U,
            }
          : ve,
      ),
    );
  };
  const Fr = (O) => {
    if (O == null) return NaN;
    const U = String(O).trim().replace(/\s/g, '').replace(',', '.');
    return U === '' ? NaN : Number(U);
  };
  const ft = k.reduce((O, U) => O + U.preco_unitario * U.quantidade, 0);
  const Vs = k.reduce((O, U) => O + (U.desconto_item || 0) * U.quantidade, 0);
  const Wa = useMemo(() => {
    let O = 0;
    for (const U of d) {
      if (U.aplicavel_a === 'produto') continue;
      const le = U.tipo === 'percentual' ? ft * (U.valor / 100) : Number(U.valor) || 0;
      if (le > O) {
        O = le;
      }
    }
    return O;
  }, [d, ft]);
  const Ir = useMemo(
    () =>
      B !== 'avista'
        ? 0
        : k.reduce((O, U) => {
            const le = Number(U.preco_av) || 0;
            return le > 0 && le < U.preco_unitario ? O + (U.preco_unitario - le) * U.quantidade : O;
          }, 0),
    [k, B],
  );
  const ha = useMemo(
    () =>
      B !== 'interna'
        ? 0
        : k.reduce((O, U) => {
            const le = Number(U.preco_custo) || 0;
            return le > 0 && le < U.preco_unitario ? O + (U.preco_unitario - le) * U.quantidade : O;
          }, 0),
    [k, B],
  );
  const Ha = B === 'avista' || B === 'interna';
  const Sn = B === 'interna';
  const Us =
    B === 'avista'
      ? Ir
      : B === 'interna'
        ? ha
        : _e
          ? B === 'percentual'
            ? ft * (Number(_e) / 100)
            : Number(_e)
          : 0;
  const Ga = !Sn && Fe ? (dt === 'percentual' ? ft * (Number(Fe) / 100) : Number(Fe)) : 0;
  const Ue = Vs + Wa + Us + Ga;
  const $r = Math.max(0, Number(Ct) || 0);
  const Bn = Math.max(0, ft - Ue + $r);
  const gn = Fr(K);
  const Uo = X && Number.isFinite(gn) ? Math.max(0, gn - Bn) : 0;
  const ot = (O) => `R$ ${Number(O).toFixed(2)}`;
  const Wo = async (O) => {
    if (!(!ge || !O)) {
      await withLoading('Preparando impressão da DANFCE...', async () => {
        var We;
        const U = buildDanfceHTML({
          sale: ge,
          items: ge.itens || [],
          cliente: $,
          nota: O,
          config: Ke,
        });
        const le = Ke.impressora_padrao;
        if (le && (We = window.electron) != null && We.printReceipt) {
          const Je = await window.electron.printReceipt(U, le);
          if (Je != null && Je.success) return;
        }
        const ve = window.open('', '_blank');
        if (ve) {
          ve.document.write(U);
          ve.document.close();
          ve.focus();
          setTimeout(() => {
            ve.print();
          }, 500);
        }
      });
    }
  };
  const dr = async (O) => {
    $e({
      status: 'emitting',
      nota: null,
      error: null,
    });
    try {
      const U = await withLoading(
        `Emitindo NFC-e na SEFAZ...
Aguarde, isso pode levar alguns segundos.`,
        () =>
          emitirNfce({
            venda_id: O,
            usuario_id: user?.id,
          }),
      );
      if (U.status === 'autorizada') {
        $e({
          status: 'authorized',
          nota: U,
          error: null,
        });
        if (!U.alreadyAuthorized) {
          Wo(U);
        }
      } else {
        if (U.status === 'processando') {
          $e({
            status: 'processing',
            nota: U,
            error: 'Aguardando autorização SEFAZ. Use "Sincronizar" em Vendas.',
          });
        } else {
          $e({
            status: 'rejected',
            nota: U,
            error: U.motivo_rejeicao || 'NFC-e não autorizada',
          });
        }
      }
    } catch (U) {
      const le = U?.message || 'Erro ao emitir NFC-e';
      $e({
        status: 'error',
        nota: null,
        error: le,
      });
    }
  };
  const qr = async (O = false) => {
    if (k.length === 0) return;
    if (!$) {
      showAlert('Selecione um cliente antes de finalizar a venda');
      return;
    }
    if (!J) {
      showAlert('Selecione um vendedor antes de finalizar a venda');
      return;
    }
    if (X) {
      if (!Number.isFinite(gn)) {
        showAlert('Informe um valor recebido válido');
        return;
      }
      if (gn < Bn) {
        showAlert('Valor insuficiente');
        return;
      }
    }
    const U = user && (user.cargo === 'admin' || user.cargo === 'gerente');
    if (!O && !U && ft > 0) {
      const le = Number(Ke.desconto_max_sem_senha) || 0;
      const ve = (Ue / ft) * 100;
      const We = le > 0 && ve > le;
      const Je = B === 'interna';
      if (Je || We) {
        mn({
          login: '',
          senha: '',
          erro: '',
          pct: ve,
          limite: le,
          interna: Je,
        });
        return;
      }
    }
    try {
      const le = await withLoading('Registrando venda...', () =>
        window.api.post('/api/vendas', {
          cliente_id: $ ? $.id : null,
          usuario_id: user.id,
          vendedor_id: J ? J.id : null,
          itens: k.map((Je) => ({
            estoque_id: Je.estoque_id,
            produto_id: Je.produto_id,
            quantidade: Je.quantidade,
            preco_unitario: Je.preco_unitario,
            desconto_item: Je.desconto_item || 0,
          })),
          forma_pagamento: te,
          desconto: Ue,
          frete: $r,
          parcelas: te.toLowerCase().includes('crédito') ? me : null,
        }),
      );
      ke({
        ...le,
        vendedor_nome: J?.nome || le.vendedor_nome || '',
      });
      q(J);
      E(user);
      const ve = X;
      Z({
        paymentMethod: te,
        cashGiven: ve ? gn : null,
        troco: ve ? Math.max(0, gn - Bn) : null,
      });
      A([]);
      V('');
      oe('');
      fe(false);
      gt(1);
      jt('');
      je('');
      Ze('');
      we('percentual');
      At('fixo');
      L(false);
      Oe(true);
      window.dispatchEvent(
        new CustomEvent('pdv:venda-finalizada', {
          detail: {
            vendaId: le.id,
          },
        }),
      );
      $e({
        status: 'idle',
        nota: null,
        error: null,
      });
      if (String(Ke.nfce_auto_emitir || '0') === '1') {
        dr(le.id);
      } else {
        Q(true);
      }
      window.api.get('/api/estoque').then((Je) => {
        j(Je);
        const wt = new Set(k.map((Vt) => Vt.estoque_id));
        const ht = Je.filter((Vt) => wt.has(Vt.id) && Vt.quantidade <= Vt.minimo);
        if (ht.length > 0) {
          const Vt = ht.map((In) => `${In.produto_nome} (${In.tamanho}/${In.cor}): ${In.quantidade}`).join(`
`);
          ia({
            msg: `Estoque baixo após venda:
${Vt}`,
            type: 'warning',
          });
          setTimeout(() => ia(null), 6e3);
        }
      });
      window.api.get('/api/produtos').then(y);
    } catch (le) {
      showAlert(le?.message || 'Erro ao finalizar venda');
    }
  };
  const Mn = async (O) => {
    O.preventDefault();
    try {
      const U = await window.api.post('/api/clientes', W);
      const le = await window.api.get('/api/clientes');
      m(le);
      const ve = le.find((We) => We.id === U.id);
      if (ve) {
        ee(ve);
      }
      be({
        nome: '',
        cpf: '',
        telefone: '',
        email: '',
        endereco: '',
      });
      N(false);
      de(false);
    } catch (U) {
      showAlert(U?.message || 'Erro ao cadastrar cliente');
    }
  };
  const Ln = (O, U) =>
    buildReceiptHTML({
      sale: O,
      config: Ke,
      cliente: $,
      vendedor: T || J,
      caixa: S || user,
      payInfo: U,
    });
  const Fn = async () => {
    if (ge) {
      await withLoading('Preparando impressão...', async () => {
        var le;
        const O = Ln(ge, Te);
        const U = Ke.impressora_padrao;
        if (U && (le = window.electron) != null && le.printReceipt) {
          const ve = await window.electron.printReceipt(O, U);
          if (!ve.success) {
            showAlert('Falha ao imprimir: ' + (ve.reason || 'erro'));
          }
        } else {
          const ve = window.open('', '_blank');
          if (!ve) return;
          ve.document.write(O);
          ve.document.close();
          ve.focus();
          setTimeout(() => {
            ve.print();
            ve.close();
          }, 250);
        }
      });
    }
  };
  return se && ge ? (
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
        ref={an}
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
            {Ke.empresa_nome || 'TS Concept PDV'}
          </p>
          {Ke.empresa_endereco && (
            <p
              style={{
                textAlign: 'center',
                fontSize: 12,
              }}
            >
              {Ke.empresa_endereco}
            </p>
          )}
          {Ke.empresa_cnpj && (
            <p
              style={{
                textAlign: 'center',
                fontSize: 12,
              }}
            >
              CNPJ: {Ke.empresa_cnpj}
            </p>
          )}
          {Ke.empresa_contato && (
            <p
              style={{
                textAlign: 'center',
                fontSize: 12,
              }}
            >
              Tel: {Ke.empresa_contato}
            </p>
          )}
          <p>--------------------------------</p>
          <p>
            <strong>Venda #{ge.id}</strong>
          </p>
          <p>Data: {new Date(ge.data).toLocaleString('pt-BR')}</p>
          <p>--------------------------------</p>
          {$ && (
            <p>
              Cliente: {$.nome}
              {$.cpf ? ` | CPF: ${$.cpf}` : ''}
            </p>
          )}
          {(T || S) && (
            <p>
              <strong>Vendedor:</strong> {T ? T.nome : S.nome}
            </p>
          )}
          <p>--------------------------------</p>
          {ge.itens.map((O, U) => (
            <p key={U}>
              {O.produto_nome}
              {O.tamanho || O.cor ? ` (${O.tamanho || '-'}/${O.cor || '-'})` : ''}
              <br />
              {O.quantidade} x {ot(O.preco_unitario)} = {ot(O.quantidade * O.preco_unitario)}
            </p>
          ))}
          <p>--------------------------------</p>
          <p>Subtotal: {ot(ge.subtotal)}</p>
          {ge.desconto > 0 && <p>Desconto: -{ot(ge.desconto)}</p>}
          {Number(ge.frete) > 0 && <p>Frete: +{ot(ge.frete)}</p>}
          <p
            style={{
              fontSize: 18,
              fontWeight: 700,
            }}
          >
            TOTAL: {ot(ge.total)}
          </p>
          <p>
            Pagamento: {Te ? Te.paymentMethod : ''}
            {Te && /crédito|credito/i.test(Te.paymentMethod || '') && Number(ge.parcelas) > 1
              ? ` (${ge.parcelas}x)`
              : ''}
          </p>
          {Te && Te.cashGiven !== null && <p>Recebido: {ot(Te.cashGiven)}</p>}
          {Te && Te.troco !== null && <p>Troco: {ot(Te.troco)}</p>}
          {Te && /pix/i.test(Te.paymentMethod || '') && Ke.pix_chave && (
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
                  chave: Ke.pix_chave,
                  nome: Ke.pix_nome || Ke.empresa_nome || 'PDV',
                  cidade: Ke.pix_cidade || 'BRASIL',
                  valor: ge.total,
                  txid: `VENDA${ge.id}`,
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
              Ae.status === 'authorized'
                ? 'rgba(45, 164, 78, 0.15)'
                : Ae.status === 'rejected' || Ae.status === 'error'
                  ? 'rgba(229, 115, 115, 0.15)'
                  : 'var(--bg-main)',
            fontSize: 13,
            lineHeight: 1.5,
            border: '1px solid var(--border)',
          }}
        >
          {Ae.status === 'idle' && (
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
                onClick={() => dr(ge.id)}
              >
                Emitir NFC-e
              </button>
            </div>
          )}
          {Ae.status === 'emitting' && <span>Emitindo NFC-e... aguarde a autorização SEFAZ.</span>}
          {Ae.status === 'authorized' && Ae.nota && (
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
                  NFC-e #{Ae.nota.numero}/{Ae.nota.serie} autorizada
                </strong>
              </span>
              {Ae.nota.url_danfce && (
                <button
                  className="btn-secondary"
                  style={{
                    padding: '4px 10px',
                    fontSize: 12,
                  }}
                  onClick={() => {
                    var O;
                    return ((O = window.electron) == null ? undefined : O.openDanfce)?.call(
                      O,
                      Ae.nota.url_danfce,
                    );
                  }}
                >
                  Ver DANFCE
                </button>
              )}
            </div>
          )}
          {Ae.status === 'processing' && (
            <span>NFC-e em processamento na SEFAZ. Veja em Vendas para sincronizar.</span>
          )}
          {(Ae.status === 'rejected' || Ae.status === 'error') && (
            <div>
              <div>
                <strong>Falha na emissão:</strong> {Ae.error}
              </div>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                  marginTop: 6,
                }}
                onClick={() => dr(ge.id)}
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
            onClick={Fn}
            style={{
              flex: 1,
            }}
          >
            Imprimir
          </button>
          <button
            className="btn-primary"
            onClick={() => {
              Oe(false);
              ke(null);
              q(null);
              E(null);
              z(null);
              $e({
                status: 'idle',
                nota: null,
                error: null,
              });
              Q(false);
            }}
            style={{
              flex: 1,
            }}
          >
            Nova Venda
          </button>
        </div>
      </div>
      {qe && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(O) => O.stopPropagation()}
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
                onClick={() => Q(false)}
              >
                Não, pular
              </button>
              <button
                className="btn-primary"
                style={{
                  flex: 1,
                }}
                onClick={() => {
                  Q(false);
                  dr(ge.id);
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
              onClick={() => qo(true)}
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
              onClick={() => Dn(true)}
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
                Cliente: {$ ? $.nome : 'Não selecionado'}
              </span>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                }}
              >
                {$ && (
                  <button
                    className="btn-secondary"
                    onClick={() => ee(null)}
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
                    Ge('');
                    N(false);
                    de(true);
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
                    de(false);
                    N(true);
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
                Vendedor: {J ? J.nome : 'Não selecionado'}
              </span>
              <div
                style={{
                  display: 'flex',
                  gap: 8,
                }}
              >
                {J && (
                  <button
                    className="btn-secondary"
                    onClick={() => z(null)}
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
                    Qe('');
                    G(true);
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
              Carrinho ({k.length} itens)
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
                disabled={k.length === 0}
                title={k.length === 0 ? 'Carrinho vazio' : 'Segurar venda'}
                onClick={() =>
                  Qn({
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
                onClick={() => Gn(true)}
              >
                Em Espera
                {Qt.length > 0 && (
                  <span
                    style={{
                      marginLeft: 4,
                      background: 'var(--accent)',
                      borderRadius: 10,
                      padding: '1px 6px',
                      fontSize: 10,
                    }}
                  >
                    {Qt.length}
                  </span>
                )}
              </button>
            </div>
          </div>
          {k.length === 0 ? (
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
                {k.map((O) => (
                  <div
                    key={O.estoque_id}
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
                          {O.produto_nome}
                        </strong>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {O.tamanho} / {O.cor}
                        </div>
                        {O.promo_aplicada && (
                          <div
                            style={{
                              fontSize: 10,
                              color: 'var(--success)',
                              fontWeight: 600,
                            }}
                          >
                            Promo: {O.promo_aplicada}
                            {O.preco_original && O.preco_original !== O.preco_unitario && (
                              <span
                                style={{
                                  marginLeft: 4,
                                  textDecoration: 'line-through',
                                  color: 'var(--text-secondary)',
                                  fontWeight: 400,
                                }}
                              >
                                {ot(O.preco_original)}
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
                        onClick={() => cr(O.estoque_id)}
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
                        onClick={() => Lr(O.estoque_id, O.quantidade - 1)}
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
                        {O.quantidade}
                      </span>
                      <button
                        className="btn-secondary"
                        style={{
                          padding: '2px 8px',
                        }}
                        onClick={() => Lr(O.estoque_id, O.quantidade + 1)}
                      >
                        +
                      </button>
                      <span
                        style={{
                          marginLeft: 'auto',
                          fontWeight: 600,
                          fontSize: 14,
                        }}
                      >
                        {ot(O.preco_unitario * O.quantidade)}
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
                  <span>{ot(ft)}</span>
                </div>
                {Wa > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                      color: 'var(--success)',
                    }}
                  >
                    <span>Promoção:</span>
                    <span>-{ot(Wa)}</span>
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
                    value={B}
                    onChange={(O) => {
                      const U = O.target.value;
                      if ((we(U), U === 'avista' || U === 'interna')) je('');
                      else if (_e) {
                        const le = Number(_e);
                        if (U === 'percentual' && le > 100) {
                          je('100');
                        } else {
                          if (U === 'fixo' && le > ft) {
                            je(String(ft));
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
                  {Ha ? (
                    <input
                      type="text"
                      disabled
                      value={(B === 'interna' ? ha : Ir) > 0 ? ot(B === 'interna' ? ha : Ir) : 'Auto'}
                      title={
                        B === 'interna'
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
                      value={_e}
                      onChange={(O) => {
                        const U = O.target.value;
                        if (U === '' || Number(U) < 0) {
                          je('');
                          return;
                        }
                        if (B === 'percentual' && Number(U) > 100) {
                          je('100');
                          return;
                        }
                        if (B === 'fixo' && Number(U) > ft) {
                          je(String(ft));
                          return;
                        }
                        je(U);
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
                    opacity: Sn ? 0.5 : 1,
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
                    value={dt}
                    disabled={Sn}
                    onChange={(O) => {
                      const U = O.target.value;
                      if ((At(U), Fe)) {
                        const le = Number(Fe);
                        if (U === 'percentual' && le > 100) {
                          Ze('100');
                        } else {
                          if (U === 'fixo' && le > ft) {
                            Ze(String(ft));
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
                    value={Fe}
                    disabled={Sn}
                    onChange={(O) => {
                      const U = O.target.value;
                      if (U === '' || Number(U) < 0) {
                        Ze('');
                        return;
                      }
                      if (dt === 'percentual' && Number(U) > 100) {
                        Ze('100');
                        return;
                      }
                      if (dt === 'fixo' && Number(U) > ft) {
                        Ze(String(ft));
                        return;
                      }
                      Ze(U);
                    }}
                    placeholder={Sn ? '—' : '0'}
                    style={{
                      fontSize: 13,
                      padding: '4px 6px',
                      width: 80,
                    }}
                  />
                </div>
                {Ue > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      marginBottom: 4,
                      color: 'var(--success)',
                    }}
                  >
                    <span>Total Descontos:</span>
                    <span>-{ot(Ue)}</span>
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
                  <span>{ot(Bn)}</span>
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
              disabled={k.length === 0}
              onClick={() => {
                if (!$ || !J) {
                  showAlert('Selecione o cliente e o vendedor antes de finalizar');
                  return;
                }
                L(true);
              }}
            >
              Finalizar Venda (F2)
            </button>
            {k.length > 0 && (
              <button className="btn-danger" onClick={Va}>
                Cancelar (F4)
              </button>
            )}
          </div>
        </div>
      </div>
      {Yn && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(O) => O.stopPropagation()}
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
                onClick={ua}
              >
                Fechar
              </button>
            </div>
            <input
              ref={on}
              placeholder="Nome ou código de barras..."
              value={v}
              onChange={qs}
              style={{
                fontSize: 16,
                padding: 12,
                marginBottom: 10,
              }}
            />
            {Vo.length > 0 && (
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
                    da(null);
                    lr(true);
                  }}
                  style={{
                    padding: '4px 12px',
                    fontSize: 12,
                    borderRadius: 14,
                    cursor: 'pointer',
                    background: $t ? 'var(--bg-card)' : 'var(--accent)',
                    color: $t ? 'var(--text-primary)' : 'var(--btn-text)',
                    border: '1px solid var(--border)',
                  }}
                >
                  Todos
                </button>
                {Vo.map((O) => (
                  <button
                    key={O.id}
                    type="button"
                    onClick={() => {
                      da(O.id === $t ? null : O.id);
                      lr(true);
                    }}
                    style={{
                      padding: '4px 12px',
                      fontSize: 12,
                      borderRadius: 14,
                      cursor: 'pointer',
                      background: $t === O.id ? 'var(--accent)' : 'var(--bg-card)',
                      color: $t === O.id ? 'var(--btn-text)' : 'var(--text-primary)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {O.nome}
                  </button>
                ))}
              </div>
            )}
            {!v &&
              !$t &&
              (() => {
                try {
                  const U = JSON.parse(localStorage.getItem('pdv_recent_products') || '[]')
                    .map((le) => h.find((ve) => ve.id === le))
                    .filter(Boolean)
                    .slice(0, 8);
                  return U.length === 0 ? null : (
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
                        {U.map((le) => {
                          const ve = p.some((We) => We.produto_id === le.id && We.quantidade > 0);
                          return (
                            <button
                              key={le.id}
                              type="button"
                              disabled={!ve}
                              onClick={() => {
                                fa(le);
                                ua();
                              }}
                              style={{
                                padding: '4px 10px',
                                fontSize: 12,
                                borderRadius: 12,
                                cursor: ve ? 'pointer' : 'not-allowed',
                                opacity: ve ? 1 : 0.4,
                                background: 'var(--bg-card)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--border)',
                              }}
                            >
                              {le.nome}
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
              {(v ? _ : $t ? h.filter((O) => O.categoria_id === $t) : h).map((O) => {
                const U = p.filter((ve) => ve.produto_id === O.id && ve.quantidade > 0);
                const le = U.length > 0;
                return (
                  <div
                    key={O.id}
                    onClick={() => {
                      if (le) {
                        fa(O);
                        ua();
                      }
                    }}
                    style={{
                      padding: '12px 14px',
                      cursor: le ? 'pointer' : 'not-allowed',
                      opacity: le ? 1 : 0.45,
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: 'transparent',
                      transition: 'background 0.15s',
                    }}
                    onMouseEnter={(ve) => {
                      if (le) {
                        ve.currentTarget.style.background = 'var(--accent)22';
                      }
                    }}
                    onMouseLeave={(ve) => {
                      ve.currentTarget.style.background = 'transparent';
                    }}
                  >
                    <div>
                      <strong
                        style={{
                          fontSize: 14,
                        }}
                      >
                        {O.nome}
                      </strong>
                      {O.categoria_nome && (
                        <span
                          style={{
                            marginLeft: 8,
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {O.categoria_nome}
                        </span>
                      )}
                      {le && (
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                            marginTop: 2,
                          }}
                        >
                          {U.map((ve) => `${ve.tamanho}/${ve.cor} (${ve.quantidade})`).join(' · ')}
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
                        {ot(O.preco_venda)}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: le ? 'var(--success)' : 'var(--danger)',
                        }}
                      >
                        {le ? 'Em estoque' : 'Sem estoque'}
                      </div>
                    </div>
                  </div>
                );
              })}
              {(v ? _ : h).length === 0 && (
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
      {ae && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(O) => O.stopPropagation()}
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
                onClick={() => de(false)}
              >
                Fechar
              </button>
            </div>
            <input
              placeholder="Buscar cliente por nome ou CPF..."
              value={Me}
              onChange={(O) => Ge(O.target.value)}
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
                const O = normalize(Me);
                const U = g.filter(
                  (le) => !Me || normalize(le.nome).includes(O) || (le.cpf && le.cpf.includes(Me)),
                );
                return U.length === 0 ? (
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
                  U.map((le) => (
                    <div
                      key={le.id}
                      onClick={() => {
                        ee(le);
                        de(false);
                        Ge('');
                      }}
                      style={{
                        padding: '10px 12px',
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border)',
                      }}
                    >
                      {le.nome}{' '}
                      {le.cpf && (
                        <span
                          style={{
                            fontSize: 12,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          - {le.cpf}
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
                  de(false);
                  N(true);
                }}
              >
                + Novo Cliente
              </button>
            </div>
          </div>
        </div>
      )}
      {Se && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(O) => O.stopPropagation()}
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
                onClick={() => N(false)}
              >
                Fechar
              </button>
            </div>
            <form onSubmit={Mn}>
              <div className="form-group">
                <label>Nome *</label>
                <input
                  value={W.nome}
                  onChange={(O) =>
                    be({
                      ...W,
                      nome: O.target.value,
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
                    value={W.cpf}
                    onChange={(O) =>
                      be({
                        ...W,
                        cpf: O.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Telefone</label>
                  <input
                    value={W.telefone}
                    onChange={(O) =>
                      be({
                        ...W,
                        telefone: O.target.value,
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
                    value={W.email}
                    onChange={(O) =>
                      be({
                        ...W,
                        email: O.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Endereço</label>
                  <input
                    value={W.endereco}
                    onChange={(O) =>
                      be({
                        ...W,
                        endereco: O.target.value,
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
                <button type="button" className="btn-secondary" onClick={() => N(false)}>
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
      {I && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(O) => O.stopPropagation()}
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
                onClick={() => G(false)}
              >
                Fechar
              </button>
            </div>
            {a.length === 0 ? (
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
                  value={et}
                  onChange={(O) => Qe(O.target.value)}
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
                    const O = normalize(et);
                    return a
                      .filter((U) => !et || normalize(U.nome).includes(O) || normalize(U.login).includes(O))
                      .map((U) => {
                        const le =
                          U.cargo === 'gerente' ? 'Gerente' : U.cargo === 'caixa' ? 'Caixa' : 'Vendedor';
                        return (
                          <div
                            key={U.id}
                            onClick={() => {
                              z(U);
                              G(false);
                              Qe('');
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
                              {U.nome}{' '}
                              <span
                                style={{
                                  fontSize: 12,
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                - {U.login}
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
                              {le}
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
      {zt && (
        <div className="modal-overlay">
          <div
            className="modal"
            onClick={(O) => O.stopPropagation()}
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
              Aproxime o leitor de código de barras do produto
            </p>
            <form onSubmit={$s}>
              <input
                ref={De}
                value={yt}
                onChange={(O) => {
                  nn(O.target.value);
                  re('');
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
              {Mr && (
                <p
                  style={{
                    color: 'var(--danger)',
                    fontSize: 13,
                    marginBottom: 8,
                  }}
                >
                  {Mr}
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
                  onClick={la}
                >
                  Cancelar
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
      {ce && (
        <div className="modal-overlay">
          <div className="modal" onClick={(O) => O.stopPropagation()}>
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
                {ot(Bn)}
              </p>
              {$r > 0 && (
                <p
                  style={{
                    fontSize: 12,
                    color: 'var(--text-secondary)',
                    marginTop: 4,
                  }}
                >
                  Mercadoria: {ot(Math.max(0, ft - Ue))} + Frete: {ot($r)}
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
                {Hn.map((O) => {
                  const U = O.nome.toLowerCase().includes('dinheiro');
                  const le = {
                    Dinheiro: '💵',
                    'Cartão Débito': '💳',
                    'Cartão Crédito': '💳',
                    PIX: '📱',
                  };
                  const ve = {
                    Dinheiro: 'Dinheiro',
                    'Cartão Débito': 'Débito',
                    'Cartão Crédito': 'Crédito',
                    PIX: 'PIX',
                  };
                  const We = Object.keys(le).find((wt) => O.nome.includes(wt))
                    ? le[Object.keys(le).find((wt) => O.nome.includes(wt))]
                    : '💰';
                  const Je = te === O.nome;
                  return (
                    <button
                      key={O.id}
                      type="button"
                      onMouseDown={(wt) => {
                        wt.preventDefault();
                      }}
                      onClick={(wt) => {
                        wt.preventDefault();
                        wt.stopPropagation();
                        oe(O.nome);
                        if (!O.nome.toLowerCase().includes('crédito')) {
                          gt(1);
                        }
                        fe(!!U);
                      }}
                      style={{
                        flex: '1 1 auto',
                        minWidth: 100,
                        padding: 12,
                        background: Je ? 'var(--accent)' : 'var(--bg-card)',
                        color: Je ? 'var(--btn-text)' : 'var(--text-primary)',
                        fontSize: 13,
                        border: Je ? '2px solid var(--accent-hover)' : '2px solid transparent',
                        borderRadius: 6,
                        cursor: 'pointer',
                      }}
                    >
                      {We} {ve[Object.keys(ve).find((wt) => O.nome.includes(wt))] || O.nome}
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
                value={Ct}
                onChange={(O) => jt(O.target.value)}
                placeholder="0,00"
                style={{
                  fontSize: 16,
                  padding: 10,
                }}
              />
            </div>
            {te.toLowerCase().includes('crédito') && (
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
                    (O, U) => U + 1,
                  ).map((O) => (
                    <button
                      key={O}
                      type="button"
                      onClick={() => gt(O)}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 6,
                        cursor: 'pointer',
                        fontSize: 13,
                        background: me === O ? 'var(--accent)' : 'var(--bg-card)',
                        color: me === O ? 'var(--btn-text)' : 'var(--text-primary)',
                        border: me === O ? '2px solid var(--accent-hover)' : '2px solid transparent',
                      }}
                    >
                      {O}x{' '}
                      {O > 1
                        ? `= ${(Bn / O).toLocaleString('pt-BR', {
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
                display: X ? 'block' : 'none',
              }}
            >
              <label>Valor Recebido</label>
              <input
                ref={ie}
                type="text"
                autoComplete="off"
                value={K}
                onChange={(O) => V(O.target.value)}
                placeholder="0.00"
                style={{
                  fontSize: 20,
                  padding: 12,
                }}
              />
              {X && K && Number.isFinite(gn) && gn >= Bn && (
                <p
                  style={{
                    marginTop: 8,
                    fontSize: 18,
                    color: 'var(--success)',
                  }}
                >
                  Troco: {ot(Uo)}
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
                onClick={ca}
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
                onClick={qr}
              >
                Confirmar Pagamento
              </button>
            </div>
          </div>
        </div>
      )}
      {zn && (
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
                value={zn.label}
                autoFocus
                onChange={(O) =>
                  Qn({
                    label: O.target.value,
                  })
                }
                onKeyDown={(O) => O.key === 'Enter' && Lo(zn.label)}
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
                onClick={() => Qn(null)}
              >
                Cancelar
              </button>
              <button
                className="btn-success"
                style={{
                  flex: 1,
                }}
                onClick={() => Lo(zn.label)}
              >
                Segurar
              </button>
            </div>
          </div>
        </div>
      )}
      {sr && (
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
                Vendas em Espera ({Qt.length})
              </h3>
              <button
                className="btn-secondary"
                style={{
                  padding: '4px 10px',
                  fontSize: 12,
                }}
                onClick={() => Gn(false)}
              >
                Fechar
              </button>
            </div>
            {Qt.length === 0 ? (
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
                {Qt.map((O) => {
                  const U = (O.cart || []).reduce((le, ve) => le + ve.preco_unitario * ve.quantidade, 0);
                  return (
                    <div
                      key={O.id}
                      style={{
                        padding: 10,
                        borderBottom: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <strong>{O.label}</strong>
                        <div
                          style={{
                            fontSize: 11,
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {new Date(O.savedAt).toLocaleString('pt-BR')} | {(O.cart || []).length} itens |{' '}
                          {ot(U)}
                          {O.cliente ? ` | ${O.cliente.nome}` : ''}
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
                          onClick={() => Fs(O)}
                        >
                          Retomar
                        </button>
                        <button
                          className="btn-danger"
                          style={{
                            padding: '4px 8px',
                            fontSize: 12,
                          }}
                          onClick={() => Xn(O.id)}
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
      {ut &&
        (() => {
          const O = async () => {
            try {
              const U = await window.api.post('/api/auth/verify-admin', {
                login: ut.login,
                senha: ut.senha,
              });
              if (U && U.ok) {
                mn(null);
                qr(true);
              } else {
                mn({
                  ...ut,
                  erro: 'Usuário não é admin nem gerente',
                });
              }
            } catch (U) {
              const { status, cleanMsg } = parseApiError(U);
              const We =
                status === 401 || /senha|usu[aá]rio/i.test(cleanMsg)
                  ? 'Credenciais inválidas'
                  : cleanMsg || 'Erro ao autenticar';
              mn({
                ...ut,
                erro: We,
              });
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
                  {ut.interna
                    ? `Compra interna (venda a preço de custo, ${ut.pct.toFixed(1)}% de desconto) exige autorização.`
                    : `Desconto de ${ut.pct.toFixed(1)}% ultrapassa o limite de ${ut.limite}%.`}{' '}
                  Informe credenciais de um administrador ou gerente.
                </p>
                <div className="form-group">
                  <label>Login (admin ou gerente)</label>
                  <input
                    value={ut.login}
                    onChange={(U) =>
                      mn({
                        ...ut,
                        login: U.target.value,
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
                    value={ut.senha}
                    onChange={(U) =>
                      mn({
                        ...ut,
                        senha: U.target.value,
                        erro: '',
                      })
                    }
                    onKeyDown={(U) => {
                      if (U.key === 'Enter') {
                        O();
                      }
                    }}
                  />
                  {ut.erro && (
                    <p
                      style={{
                        color: 'var(--danger)',
                        fontSize: 12,
                        marginTop: 4,
                      }}
                    >
                      {ut.erro}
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
                    onClick={() => mn(null)}
                  >
                    Cancelar
                  </button>
                  <button
                    className="btn-success"
                    style={{
                      flex: 1,
                    }}
                    onClick={O}
                  >
                    Autorizar
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      {Gt && (
        <div
          onClick={() => ia(null)}
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 400,
            background: Gt.type === 'warning' ? 'var(--warning)' : 'var(--accent)',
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
          {Gt.msg}
        </div>
      )}
      {modalEl}
    </div>
  );
}

export function EstoqueSelect({ estoque, produtos, value, onChange }) {
  const [y, p] = useState('');
  const [j, g] = useState(false);
  const m = estoque.filter((u) => u.quantidade > 0);
  const a = (u) => {
    const v = produtos.find((w) => w.id === u.produto_id);
    return `${v ? v.nome : `#${u.produto_id}`} (${u.tamanho || '-'}/${u.cor || '-'}) — disp: ${u.quantidade}`;
  };
  const s = m.find((u) => String(u.id) === String(value));
  const d = y
    ? m.filter((u) => {
        const v = produtos.find((w) => w.id === u.produto_id);
        return fuzzyMatch(`${v ? v.nome : ''} ${u.tamanho || ''} ${u.cor || ''}`, y);
      })
    : m;
  return (
    <div>
      <input
        value={j ? y : s ? a(s) : ''}
        placeholder="— escolher depois ao aprovar —"
        onFocus={() => {
          g(true);
          p('');
        }}
        onChange={(u) => {
          p(u.target.value);
          g(true);
        }}
        onBlur={() => setTimeout(() => g(false), 150)}
      />
      {j && (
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
              g(false);
              p('');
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
          {d.length === 0 ? (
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
            d.slice(0, 100).map((u) => (
              <div
                key={u.id}
                onMouseDown={() => {
                  onChange(String(u.id));
                  g(false);
                  p('');
                }}
                style={{
                  padding: '8px 10px',
                  cursor: 'pointer',
                  borderBottom: '1px solid var(--border)',
                  fontSize: 14,
                }}
              >
                {a(u)}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
