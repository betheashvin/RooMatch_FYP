import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Category } from "../types/api";

export const CATEGORIES: Record<Category, string> = {
  sofa: "Sofas",
  loveseat: "Loveseats",
  armchair: "Armchairs",
  coffee_table: "Coffee tables",
  side_table: "Side tables",
  tv_console: "TV consoles",
  bookshelf: "Bookshelves",
  rug: "Rugs",
  lighting: "Lighting",
  ottoman: "Ottomans",
  curtain: "Curtains",
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORIES);
export const PAGE_SIZE = 12;

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export function useAdminData<T>(load: (input: string) => Promise<T>, input = "", delay = 0) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ input: string; revision: number; data?: T; error?: string }>();
  const current = result?.input === input && result.revision === revision ? result : undefined;
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      load(input)
        .then(data => { if (active) setResult({ input, revision, data }); })
        .catch(error => { if (active) setResult({ input, revision, error: errorMessage(error) }); });
    }, delay);
    return () => { active = false; window.clearTimeout(timer); };
  }, [load, input, delay, revision]);
  return { data: current?.data, error: current?.error, retry: () => setRevision(value => value + 1) };
}

export function useAdminList(defaultSort: string) {
  const [params, setParams] = useSearchParams();
  const [q, setQuery] = useState("");
  const page = Math.min(100000, Math.max(1, Math.floor(Number(params.get("page")) || 1)));
  const sort = params.get("sort") || defaultSort;
  function update(values: Record<string, string>, replace = false) {
    const { q: search, ...filters } = values;
    if (search !== undefined) setQuery(search);
    if (Object.entries(filters).every(([key, value]) => (params.get(key) || "") === value)) return;
    setParams(previous => {
      const next = new URLSearchParams(previous);
      for (const [key, value] of Object.entries(filters)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace, preventScrollReset: true });
  }
  function query(filters: Record<string, string> = {}) {
    const search = new URLSearchParams({ sort, offset: String((page - 1) * PAGE_SIZE), limit: String(PAGE_SIZE) });
    for (const [key, value] of Object.entries({ ...filters, q: q.trim() })) {
      if (value) search.set(key, value);
    }
    return search.toString();
  }
  return { params, page, q, sort, update, query };
}
