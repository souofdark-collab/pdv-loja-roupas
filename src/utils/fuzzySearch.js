export function normalize(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
function levenshtein(origem, destino) {
  if (origem === destino) return 0;
  if (!origem.length) return destino.length;
  if (!destino.length) return origem.length;
  const linhaAnterior = new Array(destino.length + 1);
  const linhaAtual = new Array(destino.length + 1);
  for (let col = 0; col <= destino.length; col++) linhaAnterior[col] = col;
  for (let lin = 1; lin <= origem.length; lin++) {
    linhaAtual[0] = lin;
    for (let col = 1; col <= destino.length; col++) {
      const custo = origem[lin - 1] === destino[col - 1] ? 0 : 1;
      linhaAtual[col] = Math.min(
        linhaAnterior[col] + 1,
        linhaAtual[col - 1] + 1,
        linhaAnterior[col - 1] + custo,
      );
    }
    for (let col = 0; col <= destino.length; col++) linhaAnterior[col] = linhaAtual[col];
  }
  return linhaAnterior[destino.length];
}
export function fuzzyMatch(textoOriginal, busca, tolerancia = null) {
  if (!busca) return true;
  const textoNormalizado = normalize(textoOriginal);
  const buscaNormalizada = normalize(busca);
  if (textoNormalizado.includes(buscaNormalizada)) return true;
  const palavras = textoNormalizado.split(/\s+/);
  const toleranciaFinal =
    tolerancia ?? (buscaNormalizada.length <= 4 ? 1 : buscaNormalizada.length <= 7 ? 2 : 3);
  for (const palavra of palavras)
    if (
      levenshtein(palavra, buscaNormalizada) <= toleranciaFinal ||
      (palavra.length >= buscaNormalizada.length &&
        levenshtein(palavra.slice(0, buscaNormalizada.length), buscaNormalizada) <= toleranciaFinal)
    )
      return true;
  return false;
}
