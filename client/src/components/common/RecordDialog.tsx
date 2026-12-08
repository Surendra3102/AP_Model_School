import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import "./RecordDialog.css";

export default function RecordDialog({ title, description, drawer = false, busy = false, onDismiss, children }: {
  title: string;
  description: string;
  drawer?: boolean;
  busy?: boolean;
  onDismiss: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={dialogRef} className={drawer ? "record-dialog record-drawer" : "record-dialog"}
      aria-labelledby={id + "-title"} aria-describedby={id + "-description"}
      onCancel={event => {
        event.preventDefault();
        if (!busy) onDismiss();
      }}>
      <header className="record-dialog-header">
        <div>
          <h3 id={id + "-title"}>{title}</h3>
          <p id={id + "-description"}>{description}</p>
        </div>
        <button type="button" className="record-dialog-close" aria-label="Close dialog"
          disabled={busy} onClick={onDismiss}><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="record-dialog-body">{children}</div>
    </dialog>
  );
}
