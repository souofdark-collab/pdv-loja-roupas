function crc16(str) {
  let crc = 65535;
  for (let idx = 0; idx < str.length; idx++) {
    crc ^= str.charCodeAt(idx) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 32768 ? (crc << 1) ^ 4129 : crc << 1;
      crc &= 65535;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
function emv(campoId, valor) {
  const texto = String(valor ?? '');
  const tamanho = texto.length.toString().padStart(2, '0');
  return `${campoId}${tamanho}${texto}`;
}
function removeAcentos(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
export function buildPixPayload({ chave, nome, cidade, valor, txid = '***' }) {
  if (!chave) return '';
  const nomeLimpo = removeAcentos(nome || 'PDV').slice(0, 25);
  const cidadeLimpa = removeAcentos(cidade || 'BR').slice(0, 15);
  const payloadFormat = emv('00', '01');
  const merchantAccount = emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', chave));
  const merchantCategory = emv('52', '0000');
  const transactionCurrency = emv('53', '986');
  const transactionAmount = valor ? emv('54', Number(valor).toFixed(2)) : '';
  const countryCode = emv('58', 'BR');
  const merchantName = emv('59', nomeLimpo);
  const merchantCity = emv('60', cidadeLimpa);
  const additionalData = emv('62', emv('05', txid));
  const corpo =
    payloadFormat +
    merchantAccount +
    merchantCategory +
    transactionCurrency +
    transactionAmount +
    countryCode +
    merchantName +
    merchantCity +
    additionalData +
    '6304';
  return corpo + crc16(corpo);
}
