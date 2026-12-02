function crc16(i) {
  let l = 65535;
  for (let f = 0; f < i.length; f++) {
    l ^= i.charCodeAt(f) << 8;
    for (let h = 0; h < 8; h++) {
      l = l & 32768 ? (l << 1) ^ 4129 : l << 1;
      l &= 65535;
    }
  }
  return l.toString(16).toUpperCase().padStart(4, '0');
}

function emv(i, l) {
  const f = String(l ?? '');
  const h = f.length.toString().padStart(2, '0');
  return `${i}${h}${f}`;
}

function removeAcentos(i) {
  return String(i || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function buildPixPayload({ chave, nome, cidade, valor, txid = '***' }) {
  if (!chave) return '';
  const p = removeAcentos(nome || 'PDV').slice(0, 25);
  const j = removeAcentos(cidade || 'BR').slice(0, 15);
  const g = emv('00', '01');
  const m = emv('26', emv('00', 'br.gov.bcb.pix') + emv('01', chave));
  const a = emv('52', '0000');
  const s = emv('53', '986');
  const d = valor ? emv('54', Number(valor).toFixed(2)) : '';
  const u = emv('58', 'BR');
  const v = emv('59', p);
  const w = emv('60', j);
  const _ = emv('62', emv('05', txid));
  const P = g + m + a + s + d + u + v + w + _ + '6304';
  return P + crc16(P);
}
