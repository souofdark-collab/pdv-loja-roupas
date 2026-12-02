const express = require('express');
const { validate, CategoriaCreateSchema, CategoriaUpdateSchema } = require('../validation');
const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  const { requireOperador } = makeAuthMiddleware(db);

  router.get('/categorias', (req, res) => {
    res.json(db.select('categorias').sort((a, b) => a.nome.localeCompare(b.nome)));
  });

  router.post('/categorias', requireOperador, validate(CategoriaCreateSchema), (req, res) => {
    const { nome, descricao } = req.body;
    const result = db.insert('categorias', { nome, descricao: descricao || '' });
    res.json({ id: result.lastInsertRowid, nome, descricao: descricao || '' });
  });

  router.put('/categorias/:id', requireOperador, validate(CategoriaUpdateSchema), (req, res) => {
    const updates = {};
    if (req.body.nome !== undefined) updates.nome = req.body.nome;
    if (req.body.descricao !== undefined) updates.descricao = req.body.descricao || '';
    db.update('categorias', req.params.id, updates);
    res.json({ id: Number(req.params.id), ...updates });
  });

  router.delete('/categorias/:id', requireOperador, (req, res) => {
    db.delete('categorias', req.params.id);
    res.json({ success: true });
  });

  return router;
};
