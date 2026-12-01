import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { CatalogIcon } from "../catalog/CatalogIcon";
import { errorMessage } from "./adminState";

export function PageHeading({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="admin-page-heading"><h1>{title}</h1><div className="admin-heading-actions">{children}</div></header>;
}

export function AddLink({ to, children }: { to: string; children: ReactNode }) {
  return <Link className="admin-button admin-button-primary" to={to}><CatalogIcon name="plus" />{children}</Link>;
}

export function LoadState({ error, retry, label = "Loading…" }: { error?: string; retry: () => void; label?: string }) {
  return error
    ? <div className="admin-load-state"><p role="alert">{error}</p><button className="admin-button" onClick={retry}>Try again</button></div>
    : <p className="admin-load-state" role="status">{label}</p>;
}

export function SearchBox({ label, value, onChange }: {
  label: string; value: string; onChange: (value: string) => void;
}) {
  return <label className="admin-search"><CatalogIcon name="search" />
    <input type="search" aria-label={label} placeholder={label} value={value}
      maxLength={120} onChange={event => onChange(event.target.value)} />
  </label>;
}

export function SortSelect({ value, options, onChange }: {
  value: string; options: Record<string, string>; onChange: (value: string) => void;
}) {
  return <label className="admin-filter admin-sort"><span>Sort by</span>
    <select value={value} onChange={event => onChange(event.target.value)}>
      {Object.entries(options).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </label>;
}

export function Pagination({ total, offset, limit, onPage }: {
  total: number; offset: number; limit: number; onPage: (page: number) => void;
}) {
  const page = Math.floor(offset / limit) + 1;
  const pages = Math.max(1, Math.ceil(total / limit));
  return <nav className="admin-pagination" aria-label="Pagination">
    <span>{total ? `${Math.min(offset + 1, total)}–${Math.min(offset + limit, total)} of ${total}` : "0 results"}</span>
    <div>
      <button className="admin-button" disabled={page === 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span aria-current="page">{Math.min(page, pages)} / {pages}</span>
      <button className="admin-button" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  </nav>;
}

export function Thumbnail({ src }: { src: string | null }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <span className="admin-thumbnail">
    {src && src !== failed ? <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} /> : <CatalogIcon name="room" />}
  </span>;
}

export function AdminDialog({ title, onClose, busy = false, compact = false, children }: {
  title: string; onClose: () => void; busy?: boolean; compact?: boolean; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby={id} className={`admin-dialog${compact ? " admin-dialog-compact" : ""}`}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <header className="admin-dialog-header">
      <h2 id={id}>{title}</h2>
      <button type="button" className="admin-icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><CatalogIcon name="close" /></button>
    </header>
    {children}
  </dialog>;
}

export function ConfirmDelete({ name, kind, onClose, onDelete, onDeleted }: {
  name: string; kind: "product" | "seller"; onClose: () => void;
  onDelete: () => Promise<void>; onDeleted: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirm() {
    setBusy(true);
    setError("");
    try { await onDelete(); onDeleted(); }
    catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }
  return <AdminDialog title={`Delete ${kind}?`} compact onClose={onClose} busy={busy}>
    <div className="admin-dialog-body">
      <p><strong>{name}</strong> will be permanently removed. {kind === "product" && "Copies in saved layouts will stay as custom items."}</p>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
    </div>
    <footer className="admin-dialog-actions">
      <button className="admin-button" onClick={onClose} disabled={busy}>Cancel</button>
      <button className="admin-button admin-button-danger" onClick={() => void confirm()} disabled={busy}>{busy ? "Deleting…" : `Delete ${kind}`}</button>
    </footer>
  </AdminDialog>;
}
