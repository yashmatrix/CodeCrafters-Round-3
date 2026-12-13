import { useEffect, useRef } from 'react';
import { Trash, X } from 'lucide-react';

interface Props {
  title: string;
  detail?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({ title, detail, confirmLabel, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className="message-dialog confirm-dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-detail"
      onCancel={(event) => { event.preventDefault(); onCancel(); }}
      onClick={(event) => { if (event.target === ref.current) onCancel(); }}
    >
      <div className="dialog-heading">
        <h3 id="confirm-title">{title}</h3>
        <button className="icon-button" type="button" aria-label="Close" onClick={onCancel}><X size={14} strokeWidth={1.5} /></button>
      </div>
      <p id="confirm-detail" className="confirm-detail muted">This can’t be undone.</p>
      {detail && <blockquote className="confirm-quote">{detail}</blockquote>}
      <div className="dialog-actions confirm-actions">
        <button className="mini-action" type="button" autoFocus onClick={onCancel}>Keep question</button>
        <button className="primary-button confirm-delete" type="button" onClick={onConfirm}><Trash size={15} strokeWidth={1.75} /> {confirmLabel}</button>
      </div>
    </dialog>
  );
}
