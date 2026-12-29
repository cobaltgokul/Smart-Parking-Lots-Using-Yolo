import { useEffect, useRef, type ReactNode } from "react";
import { barcode, showPlate } from "@/lib/parking";

export function Notice({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="notice">
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

export function Loading() {
  return <p className="loading" role="status">Loading…</p>;
}

export function Plate({ value }: { value: string }) {
  return <span className="plate"><i>IND</i>{showPlate(value)}</span>;
}

export function Barcode({ code }: { code: string }) {
  const { bars, width } = barcode(code);
  return (
    <svg className="barcode" viewBox={`0 0 ${width} 34`} preserveAspectRatio="none" role="img" aria-label={`Barcode ${code}`}>
      {bars.map((b) => <rect key={b.x} x={b.x} width={b.w} height="34" />)}
    </svg>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dialog" aria-label={title} onClose={onClose}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
