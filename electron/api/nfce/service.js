// Operações de NFC-e compartilhadas entre routes/nfce.js e routes/vendas.js
// (o cancelamento de venda precisa cancelar a nota na SEFAZ antes).
const { makeClient, FocusHttpError } = require('./focus-client');

// Mapping do `status` que a Focus devolve para o `status` que persistimos em
// notas_fiscais. Tudo que não bate em nada conhecido cai em 'erro' para o
// usuário ver e tomar ação manual.
function mapStatusFocus(s) {
  const v = String(s || '').toLowerCase();
  if (v === 'autorizado') return 'autorizada';
  if (v === 'rejeitado') return 'rejeitada';
  if (v === 'denegado') return 'denegada';
  if (v === 'processando_autorizacao') return 'processando';
  if (v === 'cancelado') return 'cancelada';
  return 'erro';
}

function loadConfigsObject(db) {
  const obj = {};
  for (const c of db.select('configuracoes')) obj[c.chave] = c.valor;
  return obj;
}

// `ambiente` opcional: ao consultar/cancelar uma nota já gravada usamos o
// ambiente DELA (uma nota de homologação não existe em produção e vice-versa).
function buildClient(configs, ambienteNota) {
  const ambiente = String(ambienteNota || configs.nfce_ambiente || '2');
  const token = ambiente === '1' ? configs.nfce_focus_token_prod : configs.nfce_focus_token_homolog;
  return { client: makeClient({ ambiente, token }), ambiente };
}

// Campos de notas_fiscais derivados de uma resposta da Focus.
function camposDaResposta(resposta, client) {
  const update = {};
  if (!resposta) return update;
  if (resposta.chave_nfe) update.chave = resposta.chave_nfe;
  if (resposta.numero != null) update.numero = Number(resposta.numero) || null;
  if (resposta.serie != null) update.serie = Number(resposta.serie) || null;
  if (resposta.protocolo_autorizacao) update.protocolo = resposta.protocolo_autorizacao;
  if (resposta.qrcode_url) update.qrcode_url = resposta.qrcode_url;
  if (resposta.caminho_danfe) update.url_danfce = client.absoluteUrl(resposta.caminho_danfe);
  if (resposta.caminho_xml_nota_fiscal) update.url_xml = client.absoluteUrl(resposta.caminho_xml_nota_fiscal);
  return update;
}

// Re-consulta a Focus e grava o resultado. Devolve a nota atualizada.
// Lança FocusHttpError (inclusive 404 = a Focus nunca recebeu essa ref).
async function sincronizarNota(db, nota, configs) {
  const { client } = buildClient(configs, nota.ambiente);
  const resposta = await client.consultar(nota.ref_externa);
  const novoStatus = mapStatusFocus(resposta && resposta.status);
  const update = {
    status: novoStatus,
    resposta_focus: JSON.stringify(resposta || {}),
    ...camposDaResposta(resposta, client)
  };
  if (novoStatus === 'autorizada' && !nota.data_autorizacao) {
    update.data_autorizacao = new Date().toISOString();
    if (!nota.data_emissao) update.data_emissao = update.data_autorizacao;
  }
  if (novoStatus === 'rejeitada' || novoStatus === 'denegada' || novoStatus === 'erro') {
    update.motivo_rejeicao = (resposta && (resposta.mensagem_sefaz || resposta.mensagem)) || nota.motivo_rejeicao || null;
  }
  db.update('notas_fiscais', nota.id, update);
  return db.findOne('notas_fiscais', { id: nota.id });
}

// A SEFAZ exige justificativa de 15 a 255 caracteres.
function normalizarJustificativa(motivo) {
  let j = String(motivo || '').replace(/\s+/g, ' ').trim();
  if (j.length < 15) j = `Cancelamento de venda: ${j || 'solicitado pelo cliente'}`;
  return j.slice(0, 255);
}

// Cancela uma nota autorizada na SEFAZ (via Focus). Devolve
// { ok: true, nota } ou { ok: false, error } — nunca lança por erro da Focus,
// para o chamador decidir o que fazer com a venda.
async function cancelarNota(db, nota, motivo, ator) {
  const configs = loadConfigsObject(db);
  const justificativa = normalizarJustificativa(motivo);
  let resposta;
  try {
    const { client } = buildClient(configs, nota.ambiente);
    resposta = await client.cancelar(nota.ref_externa, justificativa);
  } catch (err) {
    const msg = err instanceof FocusHttpError
      ? ((err.body && (err.body.mensagem_sefaz || err.body.mensagem || err.body.erro)) || err.message)
      : `Sem comunicação com a Focus NFe (${err.message})`;
    return { ok: false, error: msg };
  }
  const status = mapStatusFocus(resposta && resposta.status);
  if (status !== 'cancelada') {
    return { ok: false, error: (resposta && (resposta.mensagem_sefaz || resposta.mensagem)) || 'A SEFAZ não confirmou o cancelamento' };
  }
  const agora = new Date().toISOString();
  db.update('notas_fiscais', nota.id, {
    status: 'cancelada',
    data_cancelamento: agora,
    motivo_cancelamento: justificativa,
    resposta_focus: JSON.stringify(resposta || {})
  });
  db.insert('log_acoes', {
    usuario_id: ator ? ator.id : null,
    usuario_nome: ator ? ator.nome : 'Sistema',
    acao: 'NFC-e Cancelada',
    detalhes: `Venda #${nota.venda_id} | ref=${nota.ref_externa} | ${justificativa}`,
    criado_em: agora
  });
  return { ok: true, nota: db.findOne('notas_fiscais', { id: nota.id }) };
}

module.exports = {
  mapStatusFocus,
  loadConfigsObject,
  buildClient,
  camposDaResposta,
  sincronizarNota,
  cancelarNota,
  normalizarJustificativa
};
