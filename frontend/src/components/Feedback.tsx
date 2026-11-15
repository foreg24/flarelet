// App-wide confirmation dialog and toasts (instead of the browser's confirm/alert).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

interface ConfirmOpts { title: string; body?: string; action?: string; danger?: boolean }
interface Ctx { confirm: (o: ConfirmOpts) => Promise<boolean>; toast: (msg: string) => void }

const FeedbackCtx = createContext<Ctx | null>(null);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<(ConfirmOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const okRef = useRef<HTMLButtonElement>(null);

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setDialog({ ...o, resolve })), []);
  const toast = useCallback((msg: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, msg }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  const close = (v: boolean) => { dialog?.resolve(v); setDialog(null); };

  useEffect(() => {
    if (!dialog) return;
    okRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <FeedbackCtx.Provider value={{ confirm, toast }}>
      {children}
      {dialog && (
        <>
          <div className="scrim" onClick={() => close(false)} />
          <div className="modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
            <h3 id="confirm-title" style={{ fontSize: 17 }}>{dialog.title}</h3>
            {dialog.body && <p className="muted" style={{ marginTop: 8, lineHeight: 1.55 }}>{dialog.body}</p>}
            <div className="row" style={{ justifyContent: "flex-end", marginTop: 20 }}>
              <button className="btn ghost" onClick={() => close(false)}>Cancel</button>
              <button ref={okRef} className={`btn ${dialog.danger ? "danger" : "primary"}`} style={dialog.danger ? { borderColor: "var(--danger)" } : undefined}
                onClick={() => close(true)}>{dialog.action ?? "Confirm"}</button>
            </div>
          </div>
        </>
      )}
      <div aria-live="polite" style={{ position: "fixed", zIndex: 70, left: "50%", bottom: 24, transform: "translateX(-50%)", display: "flex", flexDirection: "column", gap: 8 }}>
        {toasts.map((t) => <div key={t.id} className="toast" style={{ position: "static", transform: "none" }}>{t.msg}</div>)}
      </div>
    </FeedbackCtx.Provider>
  );
}

function useFeedback(): Ctx {
  const v = useContext(FeedbackCtx);
  if (!v) throw new Error("FeedbackProvider missing");
  return v;
}

export const useConfirm = () => useFeedback().confirm;
export const useToaster = () => useFeedback().toast;
