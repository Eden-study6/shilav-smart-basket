import { connection } from 'next/server';
import { CatalogError } from '@/components/CatalogError';
import { SmartBasketApp } from '@/components/SmartBasketApp';
import { describeError } from '@/lib/apiResponse';
import { getCustomers } from '@/lib/demoProfiles';
import type { Promotion } from '@/lib/promotions';
import { getCatalog, getPromotions, type CatalogResult } from '@/lib/shilavApi';
import type { Product } from '@/lib/types';

/** The first load reads every mapped collection, so allow it some time. */
export const maxDuration = 60;

/** Trim what the browser gets to products the engine could actually suggest. */
const isCandidate = (product: Product): boolean =>
  product.available &&
  product.images.length > 0 &&
  (product.category !== 'toys_development' || product.ageRange !== null);

export default async function Home() {
  await connection(); // products and dates are resolved per request

  let catalog: CatalogResult;
  let promotions: Promotion[];
  try {
    [catalog, promotions] = await Promise.all([getCatalog(), getPromotions()]);
  } catch (error) {
    return <CatalogError message={describeError(error).message} />;
  }

  const now = new Date();
  return (
    <SmartBasketApp
      catalog={catalog.products.filter(isCandidate)}
      promotions={promotions}
      customers={getCustomers(now)}
      nowIso={now.toISOString()}
      fetchedAt={catalog.fetchedAt}
      failedCategories={catalog.failedCategories}
    />
  );
}
