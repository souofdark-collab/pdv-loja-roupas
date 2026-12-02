export function parseApiError(erro) {
  const mensagem = String(erro?.message || '');
  const correspondencia = mensagem.match(/^\[(\d{3})\]\s*(.*)$/);
  return correspondencia
    ? {
        status: Number(correspondencia[1]),
        cleanMsg: correspondencia[2] || mensagem,
      }
    : {
        status:
          typeof erro?.status == 'number' ? erro.status : typeof erro?.code == 'number' ? erro.code : null,
        cleanMsg: mensagem || 'Erro desconhecido',
      };
}
export function getErrorMessage(erro, mensagemPadrao = 'Erro desconhecido') {
  const mensagem = String(erro?.message || '');
  const correspondencia = mensagem.match(/^\[(\d{3})\]\s*(.*)$/);
  return correspondencia ? correspondencia[2] || mensagem : mensagem || mensagemPadrao;
}
