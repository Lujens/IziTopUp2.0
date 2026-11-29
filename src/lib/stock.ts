import type { Package, Product } from "@/lib/api";

/** The API sends stock_count as a number or numeric string; null when it isn't sent at all. */
function stockOf(value: unknown): number | null {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** True only when the API says there are no codes left (unknown stock counts as available). */
export function isOutOfStock(pkg: Package): boolean {
  const n = stockOf(pkg.stock_count);
  return n !== null && n <= 0;
}

/** A game is out of stock when none of its packages has a code left. */
export function isProductOutOfStock(product: Product): boolean {
  const packages = product.packages ?? [];
  if (packages.length > 0) return packages.every(isOutOfStock);
  const n = stockOf(product.stock_count);
  return n !== null && n <= 0;
}

/** Same list with games that still have stock first (keeps the API's order otherwise). */
export function inStockFirst(products: Product[]): Product[] {
  return [...products].sort(
    (a, b) => Number(isProductOutOfStock(a)) - Number(isProductOutOfStock(b)),
  );
}
