import { useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { CatalogIcon } from "../catalog/CatalogIcon";
import type { Category } from "../types/api";
import { adminApi } from "./api";
import type { AdminProduct, AdminSeller, SellerOption } from "./api";
import { AdminDialog, Thumbnail } from "./AdminUi";
import { CATEGORY_OPTIONS, errorMessage } from "./adminState";

function Field({ label, hint, wide, children }: {
  label: string; hint?: string; wide?: boolean; children: ReactNode;
}) {
  return <label className={`admin-field${wide ? " admin-field-wide" : ""}`}>
    <span>{label}</span>{children}{hint && <small>{hint}</small>}
  </label>;
}

function FormActions({ busy, onClose, label }: { busy: boolean; onClose: () => void; label: string }) {
  return <footer className="admin-dialog-actions">
    <button type="button" className="admin-button" onClick={onClose} disabled={busy}>Cancel</button>
    <button className="admin-button admin-button-primary" disabled={busy}>{busy ? "Saving…" : label}</button>
  </footer>;
}

function textValue(form: FormData, name: string) {
  return String(form.get(name) ?? "").trim();
}

function lines(value: string) {
  return value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
}

function previewUrl(value: string) {
  const url = value.trim();
  if (/^https?:\/\//i.test(url) || (url.startsWith("/") && !url.startsWith("//") && !url.includes("\\"))) return url;
  return null;
}

export function ProductForm({ product, sellers, initialSeller, onClose, onSaved }: {
  product?: AdminProduct; sellers: SellerOption[]; initialSeller: string;
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const [cover, setCover] = useState(product?.image || "");
  const [attributes, setAttributes] = useState(() =>
    Object.entries(product?.attributes ?? {}).map(([name, value], id) => ({ id, name, value })),
  );
  const nextAttribute = useRef(attributes.length);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectedSeller = product?.seller_id ?? (sellers.some(seller => seller.seller_id === initialSeller) ? initialSeller : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const width_cm = Number(data.get("width_cm"));
    const depth_cm = Number(data.get("depth_cm"));
    const height_cm = Number(data.get("height_cm"));
    const attributeEntries = attributes.map(({ id }) => [textValue(data, `key-${id}`), textValue(data, `value-${id}`)] as const);
    const attributeNames = new Set(attributeEntries.map(([name]) => name));
    if (!textValue(data, "name")) { setError("Enter a product name."); return; }
    if (Math.min(width_cm, depth_cm, height_cm) <= 0) { setError("Width, depth and height must be greater than zero."); return; }
    if (attributeEntries.some(([name, value]) => !name || !value)) { setError("Enter a name and value for each attribute."); return; }
    if (attributeNames.size !== attributeEntries.length) { setError("Use a different name for each attribute."); return; }
    const body = {
      name: textValue(data, "name"),
      description: textValue(data, "description") || null,
      category: textValue(data, "category") as Category,
      price_pkr: Number(data.get("price_pkr")),
      width_cm, depth_cm, height_cm,
      color: textValue(data, "color") || null,
      seller_id: textValue(data, "seller_id"),
      listing_url: textValue(data, "listing_url") || null,
      image: textValue(data, "image") || null,
      images: lines(textValue(data, "images")),
      glb_url: textValue(data, "glb_url") || null,
      style_tags: lines(textValue(data, "style_tags")),
      attributes: Object.fromEntries(attributeEntries),
    };
    setBusy(true);
    setError("");
    try {
      if (product) await adminApi.updateProduct(product.id, body);
      else await adminApi.createProduct(body);
      onSaved(product ? "Product updated." : "Product added.");
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <AdminDialog title={product ? "Edit product" : "Add product"} onClose={onClose} busy={busy}>
    {sellers.length === 0 ? <div className="admin-dialog-body">
      <p>Add a seller before creating a product.</p>
      <Link className="admin-text-link" to="/admin/sellers?new=1">Add a seller</Link>
    </div> : <form className="admin-dialog-form" onSubmit={submit}>
      <div className="admin-dialog-body">
        <fieldset disabled={busy} className="admin-form-sections">
          <section>
            <h3>Product details</h3>
            <div className="admin-form-grid">
              <Field label="Product name" wide><input name="name" required maxLength={255} defaultValue={product?.name} /></Field>
              <Field label="Description" wide><textarea name="description" maxLength={5000} rows={3} defaultValue={product?.description ?? ""} /></Field>
              <Field label="Category"><select name="category" required defaultValue={product?.category ?? ""}>
                <option value="" disabled>Select a category</option>
                {CATEGORY_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select></Field>
              <Field label="Price (PKR)"><input name="price_pkr" type="number" min={0} max={2147483647} required defaultValue={product?.price_pkr} /></Field>
              <Field label="Seller"><select name="seller_id" required defaultValue={selectedSeller}>
                <option value="" disabled>Select a seller</option>
                {sellers.map(seller => <option key={seller.seller_id} value={seller.seller_id}>{seller.name}</option>)}
              </select></Field>
              <Field label="Listing URL"><input name="listing_url" type="url" maxLength={2048} placeholder="https://…" defaultValue={product?.listing_url ?? ""} /></Field>
            </div>
          </section>
          <section>
            <h3>Dimensions and style</h3>
            <div className="admin-form-grid">
              <div className="admin-dimensions admin-field-wide">
                <Field label="Width (cm)"><input name="width_cm" type="number" step="any" min={0} max={2000} required defaultValue={product?.width_cm} /></Field>
                <Field label="Depth (cm)"><input name="depth_cm" type="number" step="any" min={0} max={2000} required defaultValue={product?.depth_cm} /></Field>
                <Field label="Height (cm)"><input name="height_cm" type="number" step="any" min={0} max={2000} required defaultValue={product?.height_cm} /></Field>
              </div>
              <Field label="Colour"><input name="color" maxLength={128} defaultValue={product?.color ?? ""} /></Field>
              <Field label="Style tags" hint="One tag per line."><textarea name="style_tags" rows={2} defaultValue={product?.style_tags.join("\n")} /></Field>
            </div>
            <div className="admin-attributes">
              {attributes.map((attribute, index) => <div className="admin-attribute" key={attribute.id}>
                <Field label={`Attribute ${index + 1}`}><input name={`key-${attribute.id}`} required maxLength={80} placeholder="e.g. material" defaultValue={attribute.name} /></Field>
                <Field label="Value"><input name={`value-${attribute.id}`} required maxLength={300} placeholder="e.g. oak" defaultValue={attribute.value} /></Field>
                <button type="button" className="admin-icon-button" aria-label={`Remove attribute ${index + 1}`}
                  onClick={() => setAttributes(rows => rows.filter(row => row.id !== attribute.id))}><CatalogIcon name="close" /></button>
              </div>)}
              <button type="button" className="admin-button" disabled={attributes.length >= 32}
                onClick={() => {
                  const id = nextAttribute.current++;
                  setAttributes(rows => [...rows, { id, name: "", value: "" }]);
                }}><CatalogIcon name="plus" />Add attribute</button>
            </div>
          </section>
          <section>
            <h3>Images and 3D model</h3>
            <div className="admin-form-grid">
              <div className="admin-cover-field admin-field-wide">
                <Thumbnail src={previewUrl(cover)} />
                <Field label="Cover image URL" hint="Use an HTTPS URL or a path such as /products/photo.jpg.">
                  <input name="image" maxLength={2048} value={cover} onChange={event => setCover(event.target.value)} />
                </Field>
              </div>
              <Field label="Gallery image URLs" hint="One URL or path per line, in display order." wide>
                <textarea name="images" rows={3} defaultValue={product?.images.join("\n")} />
              </Field>
              <Field label="3D model URL (GLB)" hint="Use an HTTPS URL or a path such as /models/chair.glb." wide>
                <input name="glb_url" maxLength={2048} defaultValue={product?.glb_url ?? ""} />
              </Field>
            </div>
          </section>
        </fieldset>
      </div>
      {error && <p className="admin-form-error admin-dialog-error" role="alert">{error}</p>}
      <FormActions busy={busy} onClose={onClose} label={product ? "Save changes" : "Add product"} />
    </form>}
  </AdminDialog>;
}

export function SellerForm({ seller, onClose, onSaved }: {
  seller?: AdminSeller; onClose: () => void; onSaved: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const existingLocation = seller?.seller_location;
  const address = typeof existingLocation?.address === "string" ? existingLocation.address : "";
  const city = typeof existingLocation?.city === "string" ? existingLocation.city : "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = textValue(data, "name");
    if (!name) { setError("Enter a seller name."); return; }
    const location = { ...existingLocation };
    const nextAddress = textValue(data, "address");
    const nextCity = textValue(data, "city");
    if (nextAddress) location.address = nextAddress;
    else if (address) delete location.address;
    if (nextCity) location.city = nextCity;
    else if (city) delete location.city;
    const body = {
      name,
      contact_phone: textValue(data, "contact_phone") || null,
      contact_email: textValue(data, "contact_email") || null,
      website_url: textValue(data, "website_url") || null,
      seller_location: Object.keys(location).length ? location : null,
    };
    setBusy(true);
    setError("");
    try {
      if (seller) await adminApi.updateSeller(seller.seller_id, body);
      else await adminApi.createSeller(body);
      onSaved(seller ? "Seller updated." : "Seller added.");
    } catch (failure) { setError(errorMessage(failure)); }
    finally { setBusy(false); }
  }

  return <AdminDialog title={seller ? "Edit seller" : "Add seller"} onClose={onClose} busy={busy} compact>
    <form className="admin-dialog-form" onSubmit={submit}>
      <div className="admin-dialog-body">
        <fieldset className="admin-form-grid" disabled={busy}>
          <Field label="Seller name" wide><input name="name" required maxLength={255} defaultValue={seller?.name} /></Field>
          <Field label="Contact phone"><input name="contact_phone" type="tel" maxLength={64} defaultValue={seller?.contact_phone ?? ""} /></Field>
          <Field label="Email"><input name="contact_email" type="email" maxLength={254} defaultValue={seller?.contact_email ?? ""} /></Field>
          <Field label="Website URL" wide><input name="website_url" type="url" maxLength={2048} placeholder="https://…" defaultValue={seller?.website_url ?? ""} /></Field>
          <Field label="Location" wide><textarea name="address" maxLength={500} rows={2} placeholder="Street address or area" defaultValue={address} /></Field>
          <Field label="City" wide><input name="city" maxLength={120} defaultValue={city} /></Field>
        </fieldset>
      </div>
      {error && <p className="admin-form-error admin-dialog-error" role="alert">{error}</p>}
      <FormActions busy={busy} onClose={onClose} label={seller ? "Save changes" : "Add seller"} />
    </form>
  </AdminDialog>;
}
