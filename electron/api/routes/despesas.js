const express = require('express');
const { localDateString } = require('../date-utils');
const {
  validate,
  DespesaCategoriaCreateSchema,
  DespesaCategoriaUpdateSchema,
  DespesaCreateSchema,
  DespesaUpdateSchema
} = require('../validation');

// ───── Recorrência: helpers de data ─────
//
// Usamos manipulação manual em vez de Date.setMonth() porque setMonth(31→fev)
// estoura para março (setando dia 3) — comportamento doido do Date. Aqui
// fazemos clamp: 31/jan + 1 mês = 28/fev (ou 29 em ano bissexto).

function isLeap(year) {
  return (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
}

function daysInMonth(year, month1to12) {
  return [31, isLeap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month1to12 - 1];
}

function pad2(n) { return String(n).padStart(2, '0'); }

function parseIsoDate(s) {
  // Aceita 'YYYY-MM-DD' ou 'YYYY-MM-DDTHH:...'. Retorna {y,m,d} ou null.
  if (!s || typeof s !== 'string') return null;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
}

function formatIsoDate({ y, m, d }) {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

// Soma intervalo da recorrência. mensal=+1mês com clamp; quinzenal=+15d via Date
// (mais simples que aritmética manual de calendário); anual=+1ano com clamp.
function addRecorrencia(dataIso, recorrencia) {
  const parsed = parseIsoDate(dataIso);
  if (!parsed) return null;
  let { y, m, d } = parsed;
  if (recorrencia === 'mensal') {
    m += 1;
    if (m > 12) { m = 1; y += 1; }
    d = Math.min(d, daysInMonth(y, m));
  } else if (recorrencia === 'anual') {
    y += 1;
    d = Math.min(d, daysInMonth(y, m));
  } else if (recorrencia === 'quinzenal') {
    // Date pode lidar com dia 30+15 → mês seguinte sem comportamento esquisito
    // porque não estamos pulando mês completo.
    const dt = new Date(Date.UTC(y, m - 1, d));
    dt.setUTCDate(dt.getUTCDate() + 15);
    y = dt.getUTCFullYear(); m = dt.getUTCMonth() + 1; d = dt.getUTCDate();
  } else {
    return null;
  }
  return formatIsoDate({ y, m, d });
}

// Compara YYYY-MM-DD lexicalmente (correto pra esse formato ordenado).
function isoLte(a, b) { return String(a) <= String(b); }

// Materializa ocorrências faltantes a partir de cada despesa-matriz.
// Idempotente: checa por (origem_id, data) antes de inserir.
// Toda a operação (read + write) roda dentro de uma transação — em
// single-user/single-instance Electron isso é redundante, mas previne race
// se um dia rodar 2 instâncias do app contra o mesmo banco SQLite (ex:
// usuário esqueceu uma instância em outra estação).
function materializarRecorrentes(db) {
  const hoje = localDateString();
  // Ciclo da despesa: vencimento dirige a recorrência ("aluguel todo dia 5").
  // Fallback para `data` quando vencimento não foi informado.
  const cicloDe = (d) => d.vencimento || d.data;

  const apply = db.transaction(() => {
    const matrizes = db.select('despesas').filter(d =>
      d.recorrencia && d.recorrencia !== 'nenhuma' &&
      (d.origem_id === null || d.origem_id === undefined) &&
      cicloDe(d)
    );
    if (matrizes.length === 0) return 0;

    const todas = db.select('despesas');
    let criadas = 0;
    for (const matriz of matrizes) {
      // Procura o último ciclo conhecido (matriz ou filha mais recente). Avança
      // a partir daí — evita recriar e respeita filhas com data ajustada manualmente.
      const filhas = todas.filter(d => d.origem_id === matriz.id);
      const ultimoCiclo = filhas.reduce(
        (acc, f) => {
          const fc = cicloDe(f);
          return fc && fc > acc ? fc : acc;
        },
        cicloDe(matriz)
      );

      let proximoCiclo = addRecorrencia(ultimoCiclo, matriz.recorrencia);

      while (proximoCiclo && isoLte(proximoCiclo, hoje)) {
        // Idempotência: checa por origem_id + ciclo (vencimento ou data).
        const jaExiste = todas.some(d =>
          d.origem_id === matriz.id && (d.vencimento === proximoCiclo || (!d.vencimento && d.data === proximoCiclo))
        );
        if (!jaExiste) {
          // Filha: vencimento = data = proximoCiclo. Mantém competência alinhada
          // ao vencimento (filtro por mês usa `data`, então ambos coincidem).
          // Se a matriz não tem vencimento, filha também não tem (só `data`).
          const vencimentoFilha = matriz.vencimento ? proximoCiclo : null;
          const inserted = db.insert('despesas', {
            descricao: matriz.descricao,
            valor: matriz.valor,
            categoria_id: matriz.categoria_id || null,
            // Filha herda a recorrência da matriz (mostra "Mensal" na lista,
            // não "Única"). A proteção contra netos é via `origem_id`: o
            // filtro de matrizes acima exige `origem_id IS NULL`, então
            // filhas — mesmo com recorrencia='mensal' — nunca geram filhas.
            recorrencia: matriz.recorrencia,
            vencimento: vencimentoFilha,
            data: proximoCiclo,
            origem_id: matriz.id,
            criado_em: new Date().toISOString()
          });
          // Empurra na lista local para idempotência dentro do mesmo loop
          todas.push({
            id: inserted.lastInsertRowid, origem_id: matriz.id,
            data: proximoCiclo, vencimento: vencimentoFilha
          });
          criadas += 1;
        }
        proximoCiclo = addRecorrencia(proximoCiclo, matriz.recorrencia);
      }
    }
    return criadas;
  });

  return apply();
}

const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  // Mesmos cargos que enxergam o menu Financeiro › Despesas.
  const { requireOperador } = makeAuthMiddleware(db);

  // ===== CATEGORIAS =====

  router.get('/despesas-categorias', (req, res) => {
    res.json(db.select('despesas_categorias').sort((a, b) => a.nome.localeCompare(b.nome)));
  });

  router.post('/despesas-categorias', requireOperador, validate(DespesaCategoriaCreateSchema), (req, res) => {
    const { nome, descricao } = req.body;
    const result = db.insert('despesas_categorias', { nome, descricao: descricao || '' });
    res.json({ id: result.lastInsertRowid, ...req.body });
  });

  router.put('/despesas-categorias/:id', requireOperador, validate(DespesaCategoriaUpdateSchema), (req, res) => {
    const updates = {};
    if (req.body.nome !== undefined) updates.nome = req.body.nome;
    if (req.body.descricao !== undefined) updates.descricao = req.body.descricao || '';
    db.update('despesas_categorias', req.params.id, updates);
    res.json({ id: Number(req.params.id), ...updates });
  });

  router.delete('/despesas-categorias/:id', requireOperador, (req, res) => {
    db.delete('despesas_categorias', req.params.id);
    res.json({ success: true });
  });

  // ===== DESPESAS =====

  router.get('/despesas', (req, res) => {
    // Materializa ocorrências faltantes (recorrências mensais/quinzenais/anuais).
    // Idempotente — chamadas repetidas no mesmo dia não duplicam.
    materializarRecorrentes(db);

    const despesas = db.select('despesas');
    const categorias = db.select('despesas_categorias');
    const result = despesas.map(d => ({
      ...d,
      categoria_nome: (categorias.find(c => c.id === Number(d.categoria_id)) || {}).nome || null
    }));
    res.json(result.sort((a, b) => (b.data || '').localeCompare(a.data || '')));
  });

  router.post('/despesas', requireOperador, validate(DespesaCreateSchema), (req, res) => {
    const { descricao, valor, categoria_id, recorrencia, vencimento, origem_id } = req.body;
    // `data` representa o mês de competência. Quando há vencimento, a despesa
    // pertence ao mês do vencimento (ex: "aluguel vencimento 05/04" entra em
    // abril, mesmo que cadastrado em maio). Sem vencimento, cai em hoje.
    const data = vencimento || localDateString();
    const result = db.insert('despesas', {
      descricao,
      valor: valor || 0,
      categoria_id: categoria_id ? Number(categoria_id) : null,
      recorrencia: recorrencia || 'nenhuma',
      vencimento: vencimento || null,
      data,
      origem_id: origem_id || null,
      criado_em: new Date().toISOString()
    });
    res.json({ id: result.lastInsertRowid, ...req.body, data });
  });

  router.put('/despesas/:id', requireOperador, validate(DespesaUpdateSchema), (req, res) => {
    const updates = {};
    for (const k of ['descricao', 'valor', 'recorrencia', 'vencimento']) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }
    if (req.body.categoria_id !== undefined) {
      updates.categoria_id = req.body.categoria_id ? Number(req.body.categoria_id) : null;
    }
    // Quando o vencimento muda, alinha `data` (competência) automaticamente —
    // o frontend não expõe `data` no form, então o usuário não pode dessincronizar.
    // Mantém consistência com a regra do POST e garante que o materializador
    // calcule o ciclo corretamente após edição.
    if (req.body.vencimento !== undefined) {
      updates.data = req.body.vencimento || localDateString();
    }
    db.update('despesas', req.params.id, updates);
    res.json({ id: Number(req.params.id), ...updates });
  });

  router.delete('/despesas/:id', requireOperador, (req, res) => {
    db.delete('despesas', req.params.id);
    res.json({ success: true });
  });

  return router;
};
