import { useCallback, useEffect, useRef, useState } from 'react';
import { useEscapeKey } from '../utils/useEscapeKey';
function Modal({ modal, onClose }) {
  const overlayRef = useRef(null);
  // Esc fecha só este diálogo (topo da pilha), não a tela que está atrás.
  useEscapeKey(!!modal, () => {
    if (modal && modal.onCancel) {
      modal.onCancel();
    }
    onClose();
  });
  if (
    (useEffect(() => {
      if (modal && !modal.hasInput && overlayRef.current) {
        overlayRef.current.focus();
      }
    }, [modal]),
    !modal)
  )
    return null;
  const close = () => {
    if (modal.onCancel) {
      modal.onCancel();
    }
    onClose();
  };
  const handleConfirm = async () => {
    const valorInformado = modal.hasInput ? (modal.inputValue ?? '') : undefined;
    if (!(modal.requireInput && !String(valorInformado).trim())) {
      onClose();
      if (modal.onConfirm) {
        await modal.onConfirm(valorInformado);
      }
    }
  };
  const onKey = (evt) => {
    if (evt.key === 'Enter' && (modal.onConfirm || !modal.hasInput)) {
      evt.preventDefault();
      if (modal.onConfirm) {
        handleConfirm();
      } else {
        onClose();
      }
    }
  };
  return (
    <div
      ref={overlayRef}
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
      onKeyDown={onKey}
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
            onChange={(evt) => modal.setInputValue(evt.target.value)}
            onKeyDown={onKey}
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
            <button className="btn-secondary" onClick={close}>
              {modal.cancelLabel || 'Cancelar'}
            </button>
            <button className={modal.danger ? 'btn-danger' : 'btn-primary'} onClick={handleConfirm}>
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
  const [modal, setModalState] = useState(null);
  const [loadingMessage, setLoadingMessage] = useState(null);
  const close = useCallback(() => setModalState(null), []);
  const showLoading = useCallback((msg = 'Carregando...') => {
    var elementoAtivo;
    var funcaoBlur;
    if (typeof document !== 'undefined') {
      if (
        !(
          (funcaoBlur = (elementoAtivo = document.activeElement) == null ? undefined : elementoAtivo.blur) ==
          null
        )
      ) {
        funcaoBlur.call(elementoAtivo);
      }
    }
    setLoadingMessage(msg);
  }, []);
  const hideLoading = useCallback(() => setLoadingMessage(null), []);
  const withLoading = useCallback(async (msg, tarefa) => {
    var elementoAtivo;
    var funcaoBlur;
    if (typeof document !== 'undefined') {
      if (
        !(
          (funcaoBlur = (elementoAtivo = document.activeElement) == null ? undefined : elementoAtivo.blur) ==
          null
        )
      ) {
        funcaoBlur.call(elementoAtivo);
      }
    }
    setLoadingMessage(msg || 'Carregando...');
    try {
      return await tarefa();
    } finally {
      setLoadingMessage(null);
    }
  }, []);
  const setInputValue = useCallback((valor) => {
    setModalState(
      (modalAtual) =>
        modalAtual && {
          ...modalAtual,
          inputValue: valor,
        },
    );
  }, []);
  const showAlert = useCallback((msg, opts = {}) => {
    var elementoAtivo;
    var funcaoBlur;
    if (typeof document !== 'undefined') {
      if (
        !(
          (funcaoBlur = (elementoAtivo = document.activeElement) == null ? undefined : elementoAtivo.blur) ==
          null
        )
      ) {
        funcaoBlur.call(elementoAtivo);
      }
    }
    setModalState({
      msg,
      ...opts,
    });
  }, []);
  const askConfirm = useCallback((msg, onConfirm, opts = {}) => {
    var elementoAtivo;
    var funcaoBlur;
    if (typeof document !== 'undefined') {
      if (
        !(
          (funcaoBlur = (elementoAtivo = document.activeElement) == null ? undefined : elementoAtivo.blur) ==
          null
        )
      ) {
        funcaoBlur.call(elementoAtivo);
      }
    }
    setModalState({
      msg,
      onConfirm,
      danger: opts.danger ?? true,
      ...opts,
    });
  }, []);
  const askInput = useCallback(
    (msg, onConfirm, opts = {}) => {
      var elementoAtivo;
      var funcaoBlur;
      if (typeof document !== 'undefined') {
        if (
          !(
            (funcaoBlur =
              (elementoAtivo = document.activeElement) == null ? undefined : elementoAtivo.blur) == null
          )
        ) {
          funcaoBlur.call(elementoAtivo);
        }
      }
      setModalState({
        msg,
        onConfirm,
        hasInput: true,
        inputValue: opts.defaultValue ?? '',
        setInputValue,
        requireInput: opts.required ?? false,
        placeholder: opts.placeholder,
        inputType: opts.type,
        confirmLabel: opts.confirmLabel,
        danger: opts.danger ?? false,
        ...opts,
      });
    },
    [setInputValue],
  );
  const modalEl = (
    <>
      <Modal modal={modal} onClose={close} />
      <LoadingOverlay message={loadingMessage} />
    </>
  );
  return {
    modal,
    setModal: setModalState,
    showAlert,
    askConfirm,
    askInput,
    close,
    showLoading,
    hideLoading,
    withLoading,
    modalEl,
  };
}
