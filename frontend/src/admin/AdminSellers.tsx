import { useState } from "react";
import { Link } from "react-router-dom";
import { CatalogIcon } from "../catalog/CatalogIcon";
import { SellerForm } from "./AdminForms";
import { AdminDialog, ConfirmDelete, LoadState, PageHeading, Pagination, SearchBox, SortSelect } from "./AdminUi";
import { PAGE_SIZE, useAdminData, useAdminList } from "./adminState";
import { adminApi } from "./api";
import type { AdminSeller } from "./api";

const SORTS = { name: "Name A–Z", name_desc: "Name Z–A", products: "Most products" };

function locationLabel(seller: AdminSeller) {
  return Object.values(seller.seller_location ?? {})
    .filter((value): value is string => typeof value === "string" && Boolean(value.trim())).join(", ");
}

export function AdminSellers({ onNotice }: { onNotice: (message: string) => void }) {
  const view = useAdminList("name");
  const edit = view.params.get("edit");
  const adding = view.params.get("new") === "1";
  const collection = useAdminData(adminApi.sellers, view.query(), 180);
  const [deleting, setDeleting] = useState<AdminSeller | null>(null);

  function closeForm() { view.update({ edit: "", new: "" }, true); }
  function saved(message: string) {
    view.update({ edit: "", new: "", ...(adding ? { page: "", q: "" } : {}) }, true);
    onNotice(message);
    collection.retry();
  }
  function deleted() {
    const finalPage = Math.max(1, Math.ceil(((collection.data?.total ?? 1) - 1) / PAGE_SIZE));
    if (view.page > finalPage) view.update({ page: String(finalPage) }, true);
    setDeleting(null);
    onNotice("Seller deleted.");
    collection.retry();
  }

  return <>
    <PageHeading title="Sellers">
      <button className="admin-button admin-button-primary" onClick={() => view.update({ new: "1", edit: "" })}><CatalogIcon name="plus" />Add seller</button>
    </PageHeading>
    <section className="admin-panel" aria-label="Seller directory">
      <div className="admin-filters">
        <SearchBox label="Search sellers" value={view.q} onChange={q => view.update({ q, page: "" }, true)} />
        <SortSelect value={view.sort} options={SORTS} onChange={sort => view.update({ sort, page: "" })} />
      </div>
      {!collection.data ? <LoadState {...collection} label="Loading sellers…" /> : <>
        {collection.data.items.length ? <table className="admin-table" role="table" aria-label="Sellers">
          <thead role="rowgroup"><tr role="row">{["Seller", "Contact", "Location", "Products", "Actions"].map(label => <th key={label} scope="col" role="columnheader">{label}</th>)}</tr></thead>
          <tbody role="rowgroup">
            {collection.data.items.map(seller => <tr key={seller.seller_id} role="row">
              <td className="admin-primary-cell" role="cell"><button className="admin-record-name" onClick={() => view.update({ edit: seller.seller_id })}>{seller.name}</button></td>
              <td data-label="Contact" role="cell">
                {seller.contact_phone && <div>{seller.contact_phone}</div>}
                {seller.contact_email && <div>{seller.contact_email}</div>}
                {!seller.contact_phone && !seller.contact_email && <span className="admin-muted">—</span>}
              </td>
              <td data-label="Location" role="cell">{locationLabel(seller) || <span className="admin-muted">—</span>}</td>
              <td data-label="Products" role="cell"><Link className="admin-text-link" to={`/admin/products?seller=${seller.seller_id}`}>
                {seller.product_count} {seller.product_count === 1 ? "product" : "products"}
              </Link></td>
              <td className="admin-row-actions" role="cell">
                <button className="admin-text-link" aria-label={`Edit ${seller.name}`} onClick={() => view.update({ edit: seller.seller_id })}>Edit</button>
                {seller.product_count > 0
                  ? <span className="admin-muted" title="Reassign or delete associated products first">In use</span>
                  : <button className="admin-text-link admin-text-danger" aria-label={`Delete ${seller.name}`} onClick={() => setDeleting(seller)}>Delete</button>}
              </td>
            </tr>)}
          </tbody>
        </table> : <div className="admin-empty">
          <p>{view.q ? "No sellers match your search." : "No sellers to display."}</p>
          {(view.q || view.page > 1) && <button className="admin-text-link" onClick={() => view.update({ q: "", page: "" })}>Clear search</button>}
        </div>}
        <Pagination {...collection.data} onPage={page => view.update({ page: String(page) })} />
      </>}
    </section>
    {edit ? <EditSeller key={edit} id={edit} onClose={closeForm} onSaved={saved} />
      : adding && <SellerForm onClose={closeForm} onSaved={saved} />}
    {deleting && <ConfirmDelete name={deleting.name} kind="seller" onClose={() => setDeleting(null)}
      onDelete={() => adminApi.deleteSeller(deleting.seller_id)} onDeleted={deleted} />}
  </>;
}

function EditSeller({ id, onClose, onSaved }: { id: string; onClose: () => void; onSaved: (message: string) => void }) {
  const seller = useAdminData(adminApi.seller, id);
  return seller.data
    ? <SellerForm seller={seller.data} onClose={onClose} onSaved={onSaved} />
    : <AdminDialog title="Edit seller" onClose={onClose} compact><LoadState {...seller} label="Loading seller…" /></AdminDialog>;
}
