const express = require('express');
const {
  validate,
  PromocaoCreateSchema,
  PromocaoUpdateSchema
} = require('../validation');

module.exports = (db) => {
  const router = express.Router();

  router.get('/promocoes', (req, res) => {
    const promocoes = db.select('promocoes').sort((a, b) => new Date(b.inicio || 0) - new Date(a.inicio || 0));
    res.json(promocoes);
  });

  router.get('/promocoes/ativas', (req, res) => {
    const now = new Date().toISOString();
    const promocoes = db.select('promocoes').filter(p =>
      p.ativa === 1 && (!p.inicio || p.inicio <= now) && (!p.fim || p.fim >= now)
    ).sort((a, b) => a.nome.localeCompare(b.nome));
    const result = promocoes.map(p => ({
      ...p,
      regras: db.select('promocoes_regras').filter(r => r.promocao_id === p.id)
    }));
    res.json(result);
  });

  router.post('/promocoes', validate(PromocaoCreateSchema), (req, res) => {
    const { nome, tipo, valor, inicio, fim, aplicavel_a, ativa, regras } = req.body;

    const run = db.transaction(() => {
      const result = db.insert('promocoes', {
        nome, tipo, valor,
        inicio: inicio || null,
        fim: fim || null,
        aplicavel_a: aplicavel_a || 'tudo',
        ativa: ativa !== undefined ? (ativa === true ? 1 : ativa === false ? 0 : Number(ativa)) : 1
      });
      const promocaoId = result.lastInsertRowid;
      for (const regra of (regras || [])) {
        if (regra.produto_id || regra.categoria_id) {
          db.insert('promocoes_regras', {
            promocao_id: promocaoId,
            categoria_id: regra.categoria_id ? Number(regra.categoria_id) : null,
            produto_id: regra.produto_id ? Number(regra.produto_id) : null
          });
        }
      }
      return promocaoId;
    });
    const promocaoId = run();

    res.json({ id: promocaoId, ...req.body });
  });

  router.put('/promocoes/:id', validate(PromocaoUpdateSchema), (req, res) => {
    const { nome, tipo, valor, inicio, fim, aplicavel_a, ativa, regras } = req.body;
    const id = Number(req.params.id);

    const run = db.transaction(() => {
      const updates = {};
      if (nome !== undefined) updates.nome = nome;
      if (tipo !== undefined) updates.tipo = tipo;
      if (valor !== undefined) updates.valor = valor;
      if (inicio !== undefined) updates.inicio = inicio || null;
      if (fim !== undefined) updates.fim = fim || null;
      if (aplicavel_a !== undefined) updates.aplicavel_a = aplicavel_a;
      if (ativa !== undefined) {
        updates.ativa = ativa === true ? 1 : ativa === false ? 0 : Number(ativa);
      }
      if (Object.keys(updates).length > 0) db.update('promocoes', id, updates);

      if (Array.isArray(regras)) {
        const existing = db.select('promocoes_regras').filter(r => r.promocao_id === id);
        for (const r of existing) db.delete('promocoes_regras', r.id);
        for (const regra of regras) {
          if (regra.produto_id || regra.categoria_id) {
            db.insert('promocoes_regras', {
              promocao_id: id,
              categoria_id: regra.categoria_id ? Number(regra.categoria_id) : null,
              produto_id: regra.produto_id ? Number(regra.produto_id) : null
            });
          }
        }
      }
    });
    run();

    res.json({ id, ...req.body });
  });

  router.delete('/promocoes/:id', (req, res) => {
    const id = Number(req.params.id);
    const run = db.transaction(() => {
      const regras = db.select('promocoes_regras').filter(r => r.promocao_id === id);
      for (const r of regras) db.delete('promocoes_regras', r.id);
      db.delete('promocoes', id);
    });
    run();
    res.json({ success: true });
  });

  router.get('/promocoes/:id/regras', (req, res) => {
    const regras = db.select('promocoes_regras').filter(r => r.promocao_id === Number(req.params.id));
    res.json(regras);
  });

  return router;
};
