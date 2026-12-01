import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Route, Routes } from "react-router-dom";
import { useAuth } from "../auth/authState";
import { CatalogIcon } from "../catalog/CatalogIcon";
import { AdminProducts } from "./AdminProducts";
import { AdminSellers } from "./AdminSellers";
import { AddLink, LoadState, PageHeading, Thumbnail } from "./AdminUi";
import { CATEGORIES, errorMessage, useAdminData } from "./adminState";
import { adminApi } from "./api";
import "./AdminDashboard.css";

const DATE = new Intl.DateTimeFormat("en-PK", { dateStyle: "medium" });
const SECTIONS = [
  { to: "/admin", title: "Overview", icon: "plan" },
  { to: "/admin/products", title: "Products", icon: "room" },
  { to: "/admin/sellers", title: "Sellers", icon: "pin" },
] as const;

export default function AdminDashboard() {
  const { user, logout } = useAuth();
  const [notice, setNotice] = useState("");
  const [signOutError, setSignOutError] = useState("");
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    const previous = document.title;
    document.title = "RooMatch Admin";
    return () => { document.title = previous; };
  }, []);
  
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    try { await logout(); }
    catch (failure) { setSignOutError(errorMessage(failure)); }
    finally { setSigningOut(false); }
  }

  if (!user?.is_admin) return <main className="admin-access">
    <section className="admin-panel">
      <h1>Administrator access required</h1>
      <p>This account cannot manage the RooMatch catalog.</p>
      {signOutError && <p role="alert">{signOutError}</p>}
      <div className="admin-heading-actions">
        <button className="admin-button admin-button-primary" disabled={signingOut} onClick={() => void signOut()}>
          {signingOut ? "Signing out…" : "Sign in with another account"}
        </button>
        <Link className="admin-button" to="/catalog">Back to catalog</Link>
      </div>
    </section>
  </main>;

  return <div className="admin">
    <aside className="admin-sidebar">
      <Link className="admin-brand" to="/admin">
        <span className="admin-brand-icon"><img src="/logo.png" alt="" /></span>
        <span>RooMatch<small>Administration</small></span>
      </Link>
      <nav className="admin-nav" aria-label="Admin navigation">
        {SECTIONS.map(({ to, title, icon }) => <NavLink key={to} to={to} end={to === "/admin"}>
          <CatalogIcon name={icon} />{title}
        </NavLink>)}
      </nav>
      <div className="admin-account">
        <span title={user.email}>{user.email}</span>
        <button type="button" disabled={signingOut} onClick={() => void signOut()}>{signingOut ? "Signing out…" : "Sign out"}</button>
        {signOutError && <small role="alert">{signOutError}</small>}
      </div>
    </aside>
    <main className="admin-main">
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="products" element={<AdminProducts onNotice={setNotice} />} />
        <Route path="sellers" element={<AdminSellers onNotice={setNotice} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </main>
    {notice && <div className="admin-toast">
      <p role="status">{notice}</p>
      <button type="button" className="admin-icon-button" aria-label="Dismiss notification" onClick={() => setNotice("")}><CatalogIcon name="close" /></button>
    </div>}
  </div>;
}

function AdminOverview() {
  const overview = useAdminData(adminApi.overview);
  const { data } = overview;
  return <>
    <PageHeading title="Overview">
      <Link className="admin-button" to="/catalog">View catalog <CatalogIcon name="arrow" /></Link>
      <AddLink to="/admin/products?new=1">Add product</AddLink>
    </PageHeading>
    {!data ? <div className="admin-panel"><LoadState {...overview} label="Loading catalog overview…" /></div> : <>
      <div className="admin-metrics">
        <Metric label="Total products" to="/admin/products" value={data.total_products} icon="room" />
        <Metric label="Total sellers" to="/admin/sellers" value={data.total_sellers} icon="pin" />
        <Metric label="Active categories" to="#categories" value={data.products_by_category.length} icon="plan" />
      </div>
      <div className="admin-overview-grid">
        <section className="admin-panel" id="categories">
          <header className="admin-panel-heading"><h2>Products by category</h2></header>
          {data.products_by_category.length ? <ul className="admin-categories">
            {data.products_by_category.map(({ category, count }) => <li key={category}>
              <Link to={`/admin/products?category=${category}`}><span>{CATEGORIES[category]}</span><strong>{count}</strong></Link>
              <div className="admin-category-track" aria-hidden="true"><span style={{ width: `${count / data.products_by_category[0].count * 100}%` }} /></div>
            </li>)}
          </ul> : <p className="admin-empty">Categories appear as products are added.</p>}
        </section>
        <section className="admin-panel">
          <header className="admin-panel-heading"><h2>Recent product activity</h2><Link to="/admin/products" className="admin-text-link">All products</Link></header>
          {data.recent_products.length ? <ul className="admin-activity">
            {data.recent_products.map(product => {
              const timestamp = product.updated_at ?? product.created_at;
              const status = product.updated_at && product.updated_at !== product.created_at ? "Updated" : "Added";
              return <li key={product.id}>
                <Link className="admin-record" to={`/admin/products?edit=${encodeURIComponent(product.id)}`}>
                  <Thumbnail src={product.image} />
                  <span className="admin-activity-name"><strong>{product.name}</strong><small>{product.seller_name}</small></span>
                  <span className="admin-activity-date"><span className="admin-tag">{status}</span>
                    {timestamp && <time dateTime={timestamp}>{DATE.format(new Date(timestamp))}</time>}
                  </span>
                </Link>
              </li>;
            })}
          </ul> : <p className="admin-empty">New and updated products will appear here.</p>}
        </section>
      </div>
    </>}
  </>;
}

function Metric({ label, to, value, icon }: {
  label: string; to: string; value: number; icon: "room" | "pin" | "plan";
}) {
  return <Link className="admin-panel admin-metric" to={to}>
    <span><span className="admin-metric-label">{label}</span><strong>{value.toLocaleString("en-PK")}</strong></span>
    <span className="admin-metric-icon"><CatalogIcon name={icon} /></span>
  </Link>;
}
