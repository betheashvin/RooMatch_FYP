import { request } from "../lib/api";
import type { Category, Seller } from "../types/api";

export interface ProductSummary {
  id: string;
  name: string;
  category: Category;
  price_pkr: number;
  image: string | null;
  glb_url: string | null;
  seller_name: string;
  seller_id: string;
  created_at: string | null;
  updated_at: string | null;
}

export interface ProductWrite {
  name: string;
  category: Category;
  price_pkr: number;
  description: string | null;
  color: string | null;
  width_cm: number;
  depth_cm: number;
  height_cm: number;
  style_tags: string[];
  attributes: Record<string, string>;
  image: string | null;
  images: string[];
  glb_url: string | null;
  listing_url: string | null;
  seller_id: string;
}

export type AdminProduct = ProductSummary & ProductWrite;
export type SellerWrite = Omit<Seller, "seller_id">;
export type AdminSeller = Seller & { product_count: number };
export type SellerOption = Pick<Seller, "seller_id" | "name">;

export interface Page<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
}

interface Overview {
  total_products: number;
  total_sellers: number;
  products_by_category: { category: Category; count: number }[];
  recent_products: ProductSummary[];
}

const productPath = (id: string) => `/admin/products/${encodeURIComponent(id)}`;
const sellerPath = (id: string) => `/admin/sellers/${encodeURIComponent(id)}`;

export const adminApi = {
  overview: () => request<Overview>("/admin/overview"),
  products: (query: string) => request<Page<ProductSummary>>(`/admin/products?${query}`),
  product: (id: string) => request<AdminProduct>(productPath(id)),
  createProduct: (body: ProductWrite) => request<AdminProduct>("/admin/products", "POST", body),
  updateProduct: (id: string, body: ProductWrite) => request<AdminProduct>(productPath(id), "PUT", body),
  deleteProduct: (id: string) => request<void>(productPath(id), "DELETE"),
  sellers: (query: string) => request<Page<AdminSeller>>(`/admin/sellers?${query}`),
  seller: (id: string) => request<AdminSeller>(sellerPath(id)),
  sellerOptions: () => request<SellerOption[]>("/admin/sellers/options"),
  createSeller: (body: SellerWrite) => request<AdminSeller>("/admin/sellers", "POST", body),
  updateSeller: (id: string, body: SellerWrite) => request<AdminSeller>(sellerPath(id), "PUT", body),
  deleteSeller: (id: string) => request<void>(sellerPath(id), "DELETE"),
};
