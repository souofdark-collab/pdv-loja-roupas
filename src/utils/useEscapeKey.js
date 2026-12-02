import { useEffect } from 'react';

export function useEscapeKey(i, l) {
  useEffect(() => {
    if (!i) return;
    const f = (h) => {
      if (h.key === 'Escape') {
        h.preventDefault();
        l();
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [i, l]);
}
