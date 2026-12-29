import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  type ReactNode,
} from "react";
import { X, Info } from "lucide-react";
import { useApp } from "../app/context";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const { message, t } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={(event)=>{event.preventDefault();close()}} aria-label={title}>
      <div className="modal-head">
        <h2>{title}</h2>
        <button
          className="icon"
          onClick={close}
          aria-label={t("Close", "Tutup")}
        >
          <X size={19} />
        </button>
      </div>
      <div className="modal-body">
        {children}
        {message && (
          <div role="status">
            <Notice>{message}</Notice>
          </div>
        )}
      </div>
    </dialog>
  );
}
export function Field({
  name,
  children,
  wide = false,
}: {
  name: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  return (
    <div className={"field " + (wide ? "wide" : "")}>
      <label htmlFor={id}>{name}</label>
      {Children.map(children, (child) =>
        isValidElement<{ id?: string }>(child) &&
        typeof child.type === "string" &&
        ["input", "select", "textarea", "output"].includes(child.type)
          ? cloneElement(child, { id })
          : child,
      )}
    </div>
  );
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="notice">
      <Info size={16} />
      <span>{children}</span>
    </div>
  );
}
export function Save() {
  const { t } = useApp();
  return (
    <div className="actions wide">
      <button className="primary" type="submit">
        {t("Save changes", "Simpan perubahan")}
      </button>
    </div>
  );
}
export function Badge({ value }: { value: string }) {
  const { label } = useApp();
  return (
    <span className={"badge " + value}>
      <i />
      {label(value)}
    </span>
  );
}
export function Disclaimer() {
  const { t } = useApp();
  return (
    <p className="disclaimer">
      {t(
        "This tool is intended for internal audit planning and management review. Calculated audit windows and exclusions are indicative and subject to confirmation by the certification body. Declared shutdowns and blackout dates do not guarantee auditor unavailability or prevent audit rescheduling.",
        "Alat ini digunakan untuk perencanaan audit internal dan tinjauan manajemen. Jendela audit dan pengecualian bersifat indikatif dan memerlukan konfirmasi lembaga sertifikasi. Shutdown dan blackout yang diajukan tidak menjamin auditor tidak hadir atau mencegah penjadwalan ulang audit.",
      )}
    </p>
  );
}
