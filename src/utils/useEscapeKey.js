import { useEffect, useRef } from 'react';

// Pilha de handlers de Esc ativos, na ordem em que foram ativados. Só o do TOPO
// (o modal aberto por último) responde à tecla — antes todos disparavam juntos
// e um Esc fechava o modal interno e a tela de trás (ex.: a busca de produtos e
// o PDV inteiro).
const pilha = [];

function aoTeclar(evt) {
  if (evt.key !== 'Escape' || pilha.length === 0) return;
  evt.preventDefault();
  pilha[pilha.length - 1].current();
}

export function useEscapeKey(ativo, aoPressionarEsc) {
  // Ref: o callback costuma ser recriado a cada render; a posição na pilha só
  // muda quando `ativo` muda.
  const callbackRef = useRef(aoPressionarEsc);
  callbackRef.current = aoPressionarEsc;
  useEffect(() => {
    if (!ativo) return;
    if (pilha.length === 0) window.addEventListener('keydown', aoTeclar);
    pilha.push(callbackRef);
    return () => {
      const idx = pilha.lastIndexOf(callbackRef);
      if (idx >= 0) pilha.splice(idx, 1);
      if (pilha.length === 0) window.removeEventListener('keydown', aoTeclar);
    };
  }, [ativo]);
}
