const express = require('express');
const bcrypt = require('bcryptjs');
const { validate, UsuarioCreateSchema, UsuarioUpdateSchema } = require('../validation');
const { makeAuthMiddleware } = require('../auth-middleware');

module.exports = (db) => {
  const router = express.Router();
  const { requireManager, revokeAllForUser } = makeAuthMiddleware(db);

  // Gerente NÃO pode tocar em usuário admin (criar, editar, desativar). Defesa
  // de privilege escalation: se gerente fosse capaz, ele resetaria a senha do
  // admin e teria acesso pleno.
  function blockGerenteOnAdminTarget(req, res, next) {
    if (req.user.cargo === 'admin') return next();
    // Se o body tenta criar/editar com cargo=admin, barra.
    if (req.body && req.body.cargo === 'admin') {
      return res.status(403).json({ error: 'Apenas administradores podem definir o cargo de admin' });
    }
    // Se o target da operação é um admin, barra.
    if (req.params && req.params.id) {
      const target = db.findOne('usuarios', { id: Number(req.params.id) });
      if (target && target.cargo === 'admin') {
        return res.status(403).json({ error: 'Apenas administradores podem alterar usuários admin' });
      }
    }
    next();
  }

  router.get('/usuarios', (req, res) => {
    const users = db.select('usuarios').map(u => {
      const { senha_hash, ...safe } = u;
      return safe;
    });
    res.json(users);
  });

  // Troca de senha pelo próprio usuário. Exige senha atual válida (defesa
  // contra hijack de sessão: se o atacante tem o token mas não a senha, não
  // consegue trocar). Usado tanto no fluxo "senha_temporaria=1" do primeiro
  // login do admin quanto em qualquer troca voluntária. Limpa todas as
  // sessões anteriores ao trocar.
  router.post('/usuarios/me/trocar-senha', (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Sessão obrigatória' });
    const { senha_atual, nova_senha } = req.body || {};
    if (typeof senha_atual !== 'string' || typeof nova_senha !== 'string') {
      return res.status(400).json({ error: 'senha_atual e nova_senha obrigatórios' });
    }
    if (nova_senha.length < 8) {
      return res.status(400).json({ error: 'Nova senha deve ter pelo menos 8 caracteres' });
    }
    const user = db.findOne('usuarios', { id: req.user.id });
    if (!user || !user.senha_hash || !bcrypt.compareSync(senha_atual, user.senha_hash)) {
      return res.status(401).json({ error: 'Senha atual incorreta' });
    }
    const novoHash = bcrypt.hashSync(nova_senha, 10);
    db.update('usuarios', user.id, { senha_hash: novoHash, senha_temporaria: 0 });
    // Invalida outras sessões. A sessão atual também cai — frontend trata
    // como redirect pra login com a nova senha.
    try { revokeAllForUser(user.id); } catch {}
    db.insert('log_acoes', {
      usuario_id: user.id,
      usuario_nome: user.nome,
      acao: 'Troca de Senha',
      detalhes: `Usuário trocou a própria senha`,
      criado_em: new Date().toISOString()
    });
    res.json({ success: true });
  });

  // POST/PUT/DELETE: admin OU gerente. Caixa/vendedor → 403.
  // Gerente NÃO pode tocar em admin nem criar admin (blockGerenteOnAdminTarget).
  router.post('/usuarios', requireManager, blockGerenteOnAdminTarget, validate(UsuarioCreateSchema), (req, res) => {
    const { nome, login, senha, cargo, comissao } = req.body;
    const hash = bcrypt.hashSync(senha, 10);
    const result = db.insert('usuarios', { nome, login, senha_hash: hash, cargo: cargo || 'caixa', comissao: comissao || 0, ativo: 1, criado_em: new Date().toISOString() });
    res.json({ id: result.lastInsertRowid, nome, login, cargo: cargo || 'caixa', comissao: comissao || 0 });
  });

  router.put('/usuarios/:id', requireManager, blockGerenteOnAdminTarget, validate(UsuarioUpdateSchema), (req, res) => {
    const { nome, login, cargo, ativo, senha, comissao } = req.body;
    const updates = {};
    for (const k of ['nome', 'login', 'cargo']) {
      if (req.body[k] !== undefined) updates[k] = req.body[k];
    }
    if (comissao !== undefined) updates.comissao = comissao;
    if (ativo !== undefined) updates.ativo = typeof ativo === 'boolean' ? (ativo ? 1 : 0) : ativo;
    if (senha) updates.senha_hash = bcrypt.hashSync(senha, 10);
    db.update('usuarios', req.params.id, updates);
    // Se a senha mudou, invalida todas as sessões existentes do usuário —
    // logout forçado em outras abas/máquinas. Mudança de cargo/ativo idem.
    if (senha || cargo !== undefined || ativo !== undefined) {
      try { revokeAllForUser(Number(req.params.id)); } catch {}
    }
    const { senha: _, ...safe } = req.body;
    res.json({ id: Number(req.params.id), ...updates, ...safe });
  });

  router.delete('/usuarios/:id', requireManager, blockGerenteOnAdminTarget, (req, res) => {
    db.update('usuarios', req.params.id, { ativo: 0 });
    try { revokeAllForUser(Number(req.params.id)); } catch {}
    res.json({ success: true });
  });

  return router;
};
