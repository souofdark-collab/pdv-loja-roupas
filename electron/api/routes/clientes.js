const express = require('express');
const { validate, ClienteCreateSchema, ClienteUpdateSchema } = require('../validation');

const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  const { requireOperador } = makeAuthMiddleware(db);

  router.get('/clientes', (req, res) => {
    res.json(db.select('clientes').sort((a, b) => a.nome.localeCompare(b.nome)));
  });

  router.get('/clientes/buscar', (req, res) => {
    const { q } = req.query;
    const clientes = db.select('clientes').filter(c =>
      c.nome.toLowerCase().includes(q.toLowerCase()) ||
      (c.cpf && c.cpf.includes(q)) ||
      (c.telefone && c.telefone.includes(q))
    );
    res.json(clientes);
  });

  router.get('/clientes/:id', (req, res) => {
    const cliente = db.findOne('clientes', { id: Number(req.params.id) });
    if (!cliente) return res.status(404).json({ error: 'Cliente não encontrado' });
    res.json(cliente);
  });

  router.post('/clientes', validate(ClienteCreateSchema), (req, res) => {
    const { nome, cpf, telefone, email, endereco, data_nascimento, criado_por_usuario_id } = req.body;
    const result = db.insert('clientes', { nome, cpf: cpf || '', telefone: telefone || '', email: email || '', endereco: endereco || '', data_nascimento: data_nascimento || null, limite_credito: Number(req.body.limite_credito) || 0, criado_por_usuario_id: criado_por_usuario_id || null, criado_em: new Date().toISOString() });
    res.json({ id: result.lastInsertRowid, ...req.body });
  });

  router.put('/clientes/:id', validate(ClienteUpdateSchema), (req, res) => {
    const updates = {};
    for (const k of ['nome', 'cpf', 'telefone', 'email', 'endereco']) {
      if (req.body[k] !== undefined) updates[k] = req.body[k] || '';
    }
    if (req.body.data_nascimento !== undefined) {
      updates.data_nascimento = req.body.data_nascimento || null;
    }
    if (req.body.limite_credito !== undefined) updates.limite_credito = Number(req.body.limite_credito) || 0;
    db.update('clientes', req.params.id, updates);
    res.json({ id: Number(req.params.id), ...updates });
  });

  router.delete('/clientes/:id', requireOperador, (req, res) => {
    const id = Number(req.params.id);
    // Excluir o cliente solta o vínculo das vendas (ON DELETE SET NULL): uma
    // dívida de fiado ficaria sem devedor.
    const emAberto = db.select('vendas', { cliente_id: id }).some(v => v.status === 'finalizada' && Number(v.saldo_devedor) > 0);
    if (emAberto) {
      return res.status(400).json({ error: 'Cliente com fiado em aberto não pode ser excluído' });
    }
    db.delete('clientes', id);
    res.json({ success: true });
  });

  return router;
};
