import { useCallback, useEffect, useRef, useState } from 'react';

function Modal({ modal, onClose }) {
  const f = useRef(null);
  if (
    (useEffect(() => {
      if (modal && !modal.hasInput && f.current) {
        f.current.focus();
      }
    }, [modal]),
    !modal)
  )
    return null;
  const h = () => {
    if (modal.onCancel) {
      modal.onCancel();
    }
    onClose();
  };
  const y = async () => {
    const j = modal.hasInput ? (modal.inputValue ?? '') : undefined;
    if (!(modal.requireInput && !String(j).trim())) {
      onClose();
      if (modal.onConfirm) {
        await modal.onConfirm(j);
      }
    }
  };
  const p = (j) => {
    if (j.key === 'Enter' && (modal.onConfirm || !modal.hasInput)) {
      j.preventDefault();
      if (modal.onConfirm) {
        y();
      } else {
        onClose();
      }
    }
    if (j.key === 'Escape') {
      h();
    }
  };
  return (
    <div
      ref={f}
      tabIndex={-1}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 200,
        outline: 'none',
      }}
      onKeyDown={p}
    >
      <div
        className="card"
        style={{
          maxWidth: modal.maxWidth || 360,
          width: '90vw',
          textAlign: modal.hasInput || modal.content ? 'left' : 'center',
          padding: 24,
        }}
      >
        {modal.title && (
          <h3
            style={{
              marginBottom: 12,
            }}
          >
            {modal.title}
          </h3>
        )}
        {modal.msg && (
          <p
            style={{
              marginBottom: modal.hasInput || modal.content ? 12 : 20,
              fontSize: 15,
              fontWeight: modal.hasInput ? 600 : 400,
              wordBreak: 'break-word',
              whiteSpace: 'pre-wrap',
            }}
          >
            {modal.msg}
          </p>
        )}
        {modal.content}
        {modal.hasInput && (
          <input
            autoFocus
            type={modal.inputType || 'text'}
            value={modal.inputValue ?? ''}
            onChange={(j) => modal.setInputValue(j.target.value)}
            onKeyDown={p}
            placeholder={modal.placeholder || ''}
            style={{
              width: '100%',
              marginBottom: 16,
            }}
          />
        )}
        {modal.hideDefaultActions ? null : modal.onConfirm ? (
          <div
            style={{
              display: 'flex',
              gap: 10,
              justifyContent: 'center',
            }}
          >
            <button className="btn-secondary" onClick={h}>
              {modal.cancelLabel || 'Cancelar'}
            </button>
            <button className={modal.danger ? 'btn-danger' : 'btn-primary'} onClick={y}>
              {modal.confirmLabel || 'Confirmar'}
            </button>
          </div>
        ) : (
          <button className="btn-primary" onClick={onClose}>
            OK
          </button>
        )}
      </div>
    </div>
  );
}

function LoadingOverlay({ message }) {
  return message == null ? null : (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.55)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        zIndex: 500,
      }}
    >
      <div className="spinner" />
      {message && (
        <p
          style={{
            color: '#fff',
            fontSize: 15,
            fontWeight: 600,
            textAlign: 'center',
            maxWidth: '80vw',
            whiteSpace: 'pre-wrap',
          }}
        >
          {message}
        </p>
      )}
    </div>
  );
}

export function useModal() {
  const [i, l] = useState(null);
  const [f, h] = useState(null);
  const y = useCallback(() => l(null), []);
  const p = useCallback((v = 'Carregando...') => {
    var w;
    var _;
    if (typeof document !== 'undefined') {
      if (!((_ = (w = document.activeElement) == null ? undefined : w.blur) == null)) {
        _.call(w);
      }
    }
    h(v);
  }, []);
  const j = useCallback(() => h(null), []);
  const g = useCallback(async (v, w) => {
    var _;
    var P;
    if (typeof document !== 'undefined') {
      if (!((P = (_ = document.activeElement) == null ? undefined : _.blur) == null)) {
        P.call(_);
      }
    }
    h(v || 'Carregando...');
    try {
      return await w();
    } finally {
      h(null);
    }
  }, []);
  const m = useCallback((v) => {
    l(
      (w) =>
        w && {
          ...w,
          inputValue: v,
        },
    );
  }, []);
  const a = useCallback((v, w = {}) => {
    var _;
    var P;
    if (typeof document !== 'undefined') {
      if (!((P = (_ = document.activeElement) == null ? undefined : _.blur) == null)) {
        P.call(_);
      }
    }
    l({
      msg: v,
      ...w,
    });
  }, []);
  const s = useCallback((v, w, _ = {}) => {
    var P;
    var k;
    if (typeof document !== 'undefined') {
      if (!((k = (P = document.activeElement) == null ? undefined : P.blur) == null)) {
        k.call(P);
      }
    }
    l({
      msg: v,
      onConfirm: w,
      danger: _.danger ?? true,
      ..._,
    });
  }, []);
  const d = useCallback(
    (v, w, _ = {}) => {
      var P;
      var k;
      if (typeof document !== 'undefined') {
        if (!((k = (P = document.activeElement) == null ? undefined : P.blur) == null)) {
          k.call(P);
        }
      }
      l({
        msg: v,
        onConfirm: w,
        hasInput: true,
        inputValue: _.defaultValue ?? '',
        setInputValue: m,
        requireInput: _.required ?? false,
        placeholder: _.placeholder,
        inputType: _.type,
        confirmLabel: _.confirmLabel,
        danger: _.danger ?? false,
        ..._,
      });
    },
    [m],
  );
  const u = (
    <>
      <Modal modal={i} onClose={y} />
      <LoadingOverlay message={f} />
    </>
  );
  return {
    modal: i,
    setModal: l,
    showAlert: a,
    askConfirm: s,
    askInput: d,
    close: y,
    showLoading: p,
    hideLoading: j,
    withLoading: g,
    modalEl: u,
  };
}
