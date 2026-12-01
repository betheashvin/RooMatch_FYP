import { useState } from "react";
import { CatalogIcon } from "../catalog/CatalogIcon";
import { formatPrice } from "../catalog/catalog";
import { ProductForm } from "./AdminForms";
import { AdminDialog, ConfirmDelete, LoadState, PageHeading, Pagination, SearchBox, SortSelect, Thumbnail } from "./AdminUi";
import { CATEGORIES, CATEGORY_OPTIONS, PAGE_SIZE, useAdminData, useAdminList } from "./adminState";
import { adminApi } from "./api";
import type { ProductSummary, SellerOption } from "./api";

const SORTS = { recent: "Last updated", name: "Name A–Z", price_asc: "Price low to high", price_desc: "Price high to low" };

export function AdminProducts({ onNotice }: { onNotice: (message: string) => void }) {
  const view = useAdminList("recent");
  const category = view.params.get("category") || "";
  const seller = view.params.get("seller") || "";
  const edit = view.params.get("edit");
  const adding = view.params.get("new") === "1";
  const collection = useAdminData(adminApi.products, view.query({ category, seller_id: seller }), 180);
  const sellers = useAdminData(adminApi.sellerOptions);
  const [deleting, setDeleting] = useState<ProductSummary | null>(null);

  function closeForm() { view.update({ edit: "", new: "" }, true); }
  function saved(message: string) {
    view.update({ edit: "", new: "", ...(adding ? { page: "", q: "", category: "", seller: "", sort: "" } : {}) }, true);
    onNotice(message);
    collection.retry();
  }
  function deleted() {
    const finalPage = Math.max(1, Math.ceil(((collection.data?.total ?? 1) - 1) / PAGE_SIZE));
    if (view.page > finalPage) view.update({ page: String(finalPage) }, true);
    setDeleting(null);
    onNotice("Product deleted.");
    collection.retry();
  }

  return <>
    <PageHeading title="Products">
      <button className="admin-button admin-button-primary" onClick={() => view.update({ new: "1", edit: "" })}><CatalogIcon name="plus" />Add product</button>
    </PageHeading>
    <section className="admin-panel" aria-label="Product catalog">
      <div className="admin-filters">
        <SearchBox label="Search products" value={view.q} onChange={q => view.update({ q, page: "" }, true)} />
        <label className="admin-filter"><span>Category</span>
          <select value={category} onChange={event => view.update({ category: event.target.value, page: "" })}>
            <option value="">All categories</option>
            {CATEGORY_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="admin-filter"><span>Seller</span>
          <select value={seller} disabled={!sellers.data && !seller} onChange={event => view.update({ seller: event.target.value, page: "" })}>
            <option value="">All sellers</option>
            {seller && !sellers.data?.some(option => option.seller_id === seller) && <option value={seller}>Selected seller</option>}
            {sellers.data?.map(option => <option key={option.seller_id} value={option.seller_id}>{option.name}</option>)}
          </select>
        </label>
        <SortSelect value={view.sort} options={SORTS} onChange={sort => view.update({ sort, page: "" })} />
      </div>
      {sellers.error && <div className="admin-inline-error" role="alert">{sellers.error} <button className="admin-text-link" onClick={sellers.retry}>Reload sellers</button></div>}
      {!collection.data ? <LoadState {...collection} label="Loading products…" /> : <>
        {collection.data.items.length ? <table className="admin-table" role="table" aria-label="Products">
          <thead role="rowgroup"><tr role="row">{["Product", "Category", "Seller", "Price", "3D model", "Actions"].map(label => <th key={label} scope="col" role="columnheader">{label}</th>)}</tr></thead>
          <tbody role="rowgroup">
            {collection.data.items.map(product => <tr key={product.id} role="row">
              <td className="admin-primary-cell" role="cell"><div className="admin-record"><Thumbnail src={product.image} />
                <button className="admin-record-name" onClick={() => view.update({ edit: product.id })}>{product.name}</button></div></td>
              <td data-label="Category" role="cell">{CATEGORIES[product.category]}</td>
              <td data-label="Seller" role="cell">{product.seller_name}</td>
              <td data-label="Price" role="cell" className="admin-price">{formatPrice(product.price_pkr)}</td>
              <td data-label="3D model" role="cell">{product.glb_url ? <span className="admin-tag">Available</span> : <span className="admin-muted">—</span>}</td>
              <td className="admin-row-actions" role="cell">
                <button className="admin-text-link" aria-label={`Edit ${product.name}`} onClick={() => view.update({ edit: product.id })}>Edit</button>
                <button className="admin-text-link admin-text-danger" aria-label={`Delete ${product.name}`} onClick={() => setDeleting(product)}>Delete</button>
              </td>
            </tr>)}
          </tbody>
        </table> : <div className="admin-empty">
          <p>{view.q || category || seller ? "No products match these filters." : "No products to display."}</p>
          {(view.q || category || seller || view.page > 1) && <button className="admin-text-link" onClick={() => view.update({ q: "", category: "", seller: "", page: "" })}>Clear filters</button>}
        </div>}
        <Pagination {...collection.data} onPage={page => view.update({ page: String(page) })} />
      </>}
    </section>
    {(edit || adding) && (!sellers.data
      ? <AdminDialog title={edit ? "Edit product" : "Add product"} onClose={closeForm}>
        <LoadState {...sellers} label="Loading sellers…" />
      </AdminDialog>
      : edit ? <EditProduct key={edit} id={edit} sellers={sellers.data} onClose={closeForm} onSaved={saved} />
        : <ProductForm sellers={sellers.data} initialSeller={seller} onClose={closeForm} onSaved={saved} />)}
    {deleting && <ConfirmDelete name={deleting.name} kind="product" onClose={() => setDeleting(null)}
      onDelete={() => adminApi.deleteProduct(deleting.id)} onDeleted={deleted} />}
  </>;
}

function EditProduct({ id, sellers, onClose, onSaved }: {
  id: string; sellers: SellerOption[]; onClose: () => void; onSaved: (message: string) => void;
}) {
  const product = useAdminData(adminApi.product, id);
  return product.data
    ? <ProductForm product={product.data} sellers={sellers} initialSeller="" onClose={onClose} onSaved={onSaved} />
    : <AdminDialog title="Edit product" onClose={onClose}><LoadState {...product} label="Loading product…" /></AdminDialog>;
}

