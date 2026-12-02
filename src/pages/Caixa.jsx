import { useEffect, useState } from 'react';
import { useModal } from '../components/Modal';
import { getErrorMessage } from '../utils/errors';

const formatCurrency = (valor) => `R$ ${(Number(valor) || 0).toFixed(2)}`;
const parseValor = (texto) => {
  const limpo = String(texto ?? '').trim().replace(/\s/g, '').replace(',', '.');
  return limpo === '' ? NaN : Number(limpo);
};
const formatDataHora = (iso) => (iso ? new Date(iso).toLocaleString('pt-BR') : '-');

// Abertura e fechamento de caixa com conferência do dinheiro, sangria
// (retirada) e suprimento (reforço). O "dinheiro esperado" é calculado pelo
// servidor: valor inicial + vendas em dinheiro + fiado recebido em dinheiro +
// suprimentos − sangrias.
export default function Caixa() {
  const [caixa, setCaixa] = useState(undefined); // undefined = carregando, null = fechado
  const [historico, setHistorico] = useState([]);
  const [valorInicial, setValorInicial] = useState('');
  const [obsAbertura, setObsAbertura] = useState('');
  const [valorContado, setValorContado] = useState('');
  const [obsFechamento, setObsFechamento] = useState('');
  const [erro, setErro] = useState(null);
  const { showAlert, askConfirm, askInput, withLoading, modalEl } = useModal();

  const loadData = () => {
    window.api
      .get('/api/caixa/atual')
      .then((dados) => {
        setErro(null);
        setCaixa(dados);
      })
      .catch((err) => setErro(getErrorMessage(err, 'Falha ao carregar o caixa')));
    window.api
      .get('/api/caixa/historico')
      .then(setHistorico)
      .catch(() => {});
  };
  useEffect(() => {
    loadData();
  }, []);

  const abrirCaixa = async (evt) => {
    evt.preventDefault();
    const valor = valorInicial === '' ? 0 : parseValor(valorInicial);
    if (!Number.isFinite(valor) || valor < 0) {
      showAlert('Informe um valor inicial válido');
      return;
    }
    try {
      await withLoading('Abrindo caixa...', () =>
        window.api.post('/api/caixa/abertura', { valor_inicial: valor, observacao: obsAbertura }),
      );
      setValorInicial('');
      setObsAbertura('');
      loadData();
    } catch (err) {
      showAlert(getErrorMessage(err, 'Não foi possível abrir o caixa'));
    }
  };

  const registrarMovimento = (tipo) => {
    const rotulo = tipo === 'sangria' ? 'Sangria (retirada de dinheiro)' : 'Suprimento (reforço de dinheiro)';
    askInput(
      `${rotulo} — informe o valor em R$:`,
      (textoValor) => {
        const valor = parseValor(textoValor);
        if (!Number.isFinite(valor) || valor <= 0) {
          showAlert('Valor inválido');
          return;
        }
        askInput(
          `Motivo da ${tipo === 'sangria' ? 'sangria' : 'entrada'} de ${formatCurrency(valor)}:`,
          async (motivo) => {
            try {
              await withLoading('Registrando...', () =>
                window.api.post('/api/caixa/movimento', { tipo, valor, motivo: motivo || '' }),
              );
              loadData();
            } catch (err) {
              showAlert(getErrorMessage(err, 'Não foi possível registrar'));
            }
          },
          {
            title: rotulo,
            placeholder: tipo === 'sangria' ? 'Ex.: depósito no banco' : 'Ex.: troco',
            confirmLabel: 'Registrar',
            danger: false,
          },
        );
      },
      { title: rotulo, placeholder: '0,00', requireInput: true, confirmLabel: 'Continuar', danger: false },
    );
  };

  const fecharCaixa = (evt) => {
    evt.preventDefault();
    const contado = parseValor(valorContado);
    if (!Number.isFinite(contado) || contado < 0) {
      showAlert('Informe o valor em dinheiro contado na gaveta');
      return;
    }
    const esperado = caixa.resumo.dinheiro_esperado;
    const diferenca = Math.round((contado - esperado) * 100) / 100;
    const textoDiferenca =
      diferenca === 0
        ? 'O valor confere.'
        : diferenca > 0
          ? `Sobra de ${formatCurrency(diferenca)}.`
          : `Falta de ${formatCurrency(-diferenca)}.`;
    askConfirm(
      `Fechar o caixa?\n\nEsperado: ${formatCurrency(esperado)}\nContado: ${formatCurrency(contado)}\n${textoDiferenca}`,
      async () => {
        try {
          await withLoading('Fechando caixa...', () =>
            window.api.put(`/api/caixa/fechamento/${caixa.id}`, {
              valor_final: contado,
              observacao: obsFechamento,
            }),
          );
          setValorContado('');
          setObsFechamento('');
          loadData();
        } catch (err) {
          showAlert(getErrorMessage(err, 'Não foi possível fechar o caixa'));
        }
      },
      { title: 'Fechamento de caixa', confirmLabel: 'Fechar caixa', danger: diferenca !== 0, maxWidth: 420 },
    );
  };

  const cartao = (titulo, valor, cor) => (
    <div className="card" style={{ padding: 16 }}>
      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>{titulo}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: cor || 'var(--text-primary)' }}>{valor}</div>
    </div>
  );

  const resumo = caixa && caixa.resumo;
  return (
    <div>
      <h1 style={{ marginBottom: 24 }}>Caixa</h1>
      {erro && <p style={{ color: 'var(--danger)', marginBottom: 16 }}>{erro}</p>}
      {caixa === undefined && !erro && <p>Carregando...</p>}

      {caixa === null && (
        <div className="card" style={{ padding: 24, maxWidth: 460, marginBottom: 24 }}>
          <h3 style={{ marginBottom: 4 }}>Caixa fechado</h3>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
            Informe o dinheiro que está na gaveta (fundo de troco) para abrir o caixa.
          </p>
          <form onSubmit={abrirCaixa}>
            <div className="form-group">
              <label>Valor inicial em dinheiro (R$)</label>
              <input
                type="text"
                inputMode="decimal"
                value={valorInicial}
                onChange={(evt) => setValorInicial(evt.target.value)}
                placeholder="0,00"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label>Observação (opcional)</label>
              <input value={obsAbertura} onChange={(evt) => setObsAbertura(evt.target.value)} />
            </div>
            <button type="submit" className="btn-success">
              Abrir caixa
            </button>
          </form>
        </div>
      )}

      {caixa && resumo && (
        <>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 16 }}>
            Aberto em {formatDataHora(caixa.aberto_em)} por {caixa.usuario_nome || '-'}
            {caixa.observacao ? ` · ${caixa.observacao}` : ''}
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 12,
              marginBottom: 20,
            }}
          >
            {cartao('Valor inicial', formatCurrency(resumo.valor_inicial))}
            {cartao('Vendas em dinheiro', formatCurrency(resumo.dinheiro_vendas), 'var(--success)')}
            {resumo.dinheiro_fiado > 0 && cartao('Fiado recebido (dinheiro)', formatCurrency(resumo.dinheiro_fiado))}
            {cartao('Suprimentos', formatCurrency(resumo.suprimentos))}
            {cartao('Sangrias', `- ${formatCurrency(resumo.sangrias)}`, 'var(--danger)')}
            {cartao('Dinheiro esperado na gaveta', formatCurrency(resumo.dinheiro_esperado), 'var(--accent)')}
          </div>

          <div style={{ display: 'flex', gap: 10, marginBottom: 24, flexWrap: 'wrap' }}>
            <button className="btn-secondary" onClick={() => registrarMovimento('sangria')}>
              − Sangria
            </button>
            <button className="btn-secondary" onClick={() => registrarMovimento('suprimento')}>
              + Suprimento
            </button>
            <button className="btn-secondary" onClick={loadData}>
              Atualizar
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
            <div className="card" style={{ padding: 16 }}>
              <h3 style={{ marginBottom: 12 }}>
                Vendas desde a abertura ({resumo.qtd_vendas}) — {formatCurrency(resumo.total_vendas)}
              </h3>
              <table>
                <thead>
                  <tr>
                    <th>Forma de pagamento</th>
                    <th>Qtd</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {resumo.por_forma.map((forma) => (
                    <tr key={forma.forma_pagamento}>
                      <td>{forma.forma_pagamento}</td>
                      <td>{forma.qtd}</td>
                      <td>{formatCurrency(forma.valor)}</td>
                    </tr>
                  ))}
                  {resumo.por_forma.length === 0 && (
                    <tr>
                      <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                        Nenhuma venda ainda
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="card" style={{ padding: 16 }}>
              <h3 style={{ marginBottom: 12 }}>Sangrias e suprimentos</h3>
              <div style={{ maxHeight: 260, overflowY: 'auto' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Hora</th>
                      <th>Tipo</th>
                      <th>Valor</th>
                      <th>Motivo</th>
                      <th>Usuário</th>
                    </tr>
                  </thead>
                  <tbody>
                    {resumo.movimentos.map((mov) => (
                      <tr key={mov.id}>
                        <td>{new Date(mov.criado_em).toLocaleTimeString('pt-BR')}</td>
                        <td>{mov.tipo === 'sangria' ? 'Sangria' : 'Suprimento'}</td>
                        <td style={{ color: mov.tipo === 'sangria' ? 'var(--danger)' : 'var(--success)' }}>
                          {mov.tipo === 'sangria' ? '- ' : '+ '}
                          {formatCurrency(mov.valor)}
                        </td>
                        <td>{mov.motivo || '-'}</td>
                        <td>{mov.usuario_nome || '-'}</td>
                      </tr>
                    ))}
                    {resumo.movimentos.length === 0 && (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                          Nenhum movimento
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="card" style={{ padding: 24, maxWidth: 460, marginTop: 24 }}>
            <h3 style={{ marginBottom: 4 }}>Fechar caixa</h3>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
              Conte o dinheiro da gaveta e informe o valor. O sistema compara com o esperado (
              {formatCurrency(resumo.dinheiro_esperado)}) e registra a diferença.
            </p>
            <form onSubmit={fecharCaixa}>
              <div className="form-group">
                <label>Dinheiro contado (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={valorContado}
                  onChange={(evt) => setValorContado(evt.target.value)}
                  placeholder="0,00"
                />
              </div>
              <div className="form-group">
                <label>Observação (opcional)</label>
                <input value={obsFechamento} onChange={(evt) => setObsFechamento(evt.target.value)} />
              </div>
              <button type="submit" className="btn-danger">
                Fechar caixa
              </button>
            </form>
          </div>
        </>
      )}

      <div className="card" style={{ padding: 16, marginTop: 24 }}>
        <h3 style={{ marginBottom: 12 }}>Histórico</h3>
        <div style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>Abertura</th>
                <th>Fechamento</th>
                <th>Usuário</th>
                <th>Inicial</th>
                <th>Esperado</th>
                <th>Contado</th>
                <th>Diferença</th>
                <th>Observação</th>
              </tr>
            </thead>
            <tbody>
              {historico.map((item) => (
                <tr key={item.id}>
                  <td>{formatDataHora(item.aberto_em)}</td>
                  <td>{item.fechado_em ? formatDataHora(item.fechado_em) : 'Aberto'}</td>
                  <td>{item.usuario_nome || '-'}</td>
                  <td>{formatCurrency(item.valor_inicial)}</td>
                  <td>{item.valor_esperado != null ? formatCurrency(item.valor_esperado) : '-'}</td>
                  <td>{item.valor_final != null ? formatCurrency(item.valor_final) : '-'}</td>
                  <td
                    style={{
                      color:
                        item.diferenca == null || item.diferenca === 0
                          ? undefined
                          : item.diferenca > 0
                            ? 'var(--success)'
                            : 'var(--danger)',
                      fontWeight: item.diferenca ? 600 : 400,
                    }}
                  >
                    {item.diferenca != null ? formatCurrency(item.diferenca) : '-'}
                  </td>
                  <td>{item.observacao || '-'}</td>
                </tr>
              ))}
              {historico.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', color: 'var(--text-secondary)' }}>
                    Nenhum caixa registrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      {modalEl}
    </div>
  );
}
