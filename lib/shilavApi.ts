/**
 * Live access to Shilav's public storefront product JSON. Server only.
 *
 * There is deliberately no fallback catalog: when the store cannot be reached
 * this module throws, and the UI says so.
 */
import 'server-only';
import { unstable_cache } from 'next/cache';
import {
  CATEGORIES,
  CATEGORY_SOURCES,
  SHILAV_ORIGIN,
  belongsToCategory,
  dedupeProducts,
  normalizeProduct,
} from './shilavCatalog';
import { parsePromotions, type Promotion } from './promotions';
import type { Product, ProductCategory } from './types';

const PAGE_SIZE = 250;
/** Collections are read up to this many pages; the largest has about 1,200 items. */
const MAX_PAGES = 6;
const CACHE_MS = 10 * 60 * 1000;
/** A connection that hangs is tried again quickly; the last try gets the full time. */
const ATTEMPT_TIMEOUTS_MS = [5_000, 12_000];
const MAX_CONCURRENT = 3;
const MAX_RETRY_WAIT_MS = 5_000;

export type ShilavErrorCode =
  'blocked' | 'rate_limited' | 'not_found' | 'unavailable' | 'invalid';

export class ShilavApiError extends Error {
  constructor(
    readonly code: ShilavErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ShilavApiError';
  }
}

/* A small gate so one page view never floods the store with requests. */
let active = 0;
const waiting: Array<() => void> = [];

async function withSlot<T>(task: () => Promise<T>): Promise<T> {
  if (active >= MAX_CONCURRENT) {
    await new Promise<void>((resolve) => waiting.push(resolve)); // slot is handed over
  } else {
    active += 1;
  }
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else active -= 1;
  }
}

/** `Retry-After` in milliseconds; accepts seconds or an HTTP date. */
function retryDelay(header: string | null): number {
  if (!header) return 1_000;
  const seconds = Number(header);
  const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(delay) ? Math.max(0, delay) : 1_000;
}

async function requestJson(path: string): Promise<unknown> {
  const response = await request(path, 'application/json');
  try {
    return await response.json();
  } catch {
    throw new ShilavApiError('invalid', 'Store did not return JSON');
  }
}

async function request(
  path: string,
  accept: string,
  canRetry = true,
  attempt = 0,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(`${SHILAV_ORIGIN}${path}`, {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUTS_MS[attempt]),
      headers: {
        Accept: accept,
        // Identify ourselves honestly rather than posing as a browser.
        'User-Agent': 'shilav-smart-basket/1.0 (+https://shilav-smart-basket.vercel.app)',
      },
    });
  } catch (error) {
    // Only for a connection that failed. An answer, a refusal included, is never retried here.
    if (attempt + 1 < ATTEMPT_TIMEOUTS_MS.length) {
      return request(path, accept, canRetry, attempt + 1);
    }
    throw new ShilavApiError('unavailable', `Request failed: ${String(error)}`);
  }

  if (response.status === 429) {
    const delay = retryDelay(response.headers.get('retry-after'));
    if (canRetry && delay <= MAX_RETRY_WAIT_MS) {
      await new Promise((resolve) => setTimeout(resolve, delay));
      return request(path, accept, false, attempt);
    }
    throw new ShilavApiError('rate_limited', 'Store rate limit reached');
  }
  if (response.status === 401 || response.status === 403) {
    throw new ShilavApiError('blocked', `Store refused the request (${response.status})`);
  }
  if (response.status === 404) throw new ShilavApiError('not_found', 'Not found');
  if (!response.ok)
    throw new ShilavApiError('unavailable', `Store answered ${response.status}`);
  return response;
}

interface CollectionPage {
  products: Product[];
  /** Raw row count, which tells whether another page exists. */
  received: number;
  fetchedAt: string;
}

async function fetchCollectionPage(
  category: ProductCategory,
  handle: string,
  page: number,
): Promise<CollectionPage> {
  const body = await withSlot(() =>
    requestJson(
      `/collections/${encodeURIComponent(handle)}/products.json?limit=${PAGE_SIZE}&page=${page}`,
    ),
  );
  const rows = (body as { products?: unknown } | null)?.products;
  if (!Array.isArray(rows)) throw new ShilavApiError('invalid', 'Unexpected collection format');

  const products = rows
    .map((row) => normalizeProduct(row, category))
    .filter((product): product is Product => product !== null)
    .filter((product) => belongsToCategory(product, category));
  if (rows.length > 0 && rows.every((row) => normalizeProduct(row, category) === null)) {
    throw new ShilavApiError('invalid', 'No row matched the expected product format');
  }
  return { products, received: rows.length, fetchedAt: new Date().toISOString() };
}

/*
 * The cache key carries a ten-minute window, so an entry can never be served
 * past it. A plain `revalidate` would hand out the stale copy while refreshing.
 * Errors are thrown, and therefore never cached.
 */
const cachedPage = unstable_cache(
  (category: ProductCategory, handle: string, page: number, window: number) => {
    void window; // part of the key only
    return fetchCollectionPage(category, handle, page);
  },
  ['shilav-collection-v6'],
  { revalidate: CACHE_MS / 1000 },
);

export interface CatalogResult {
  products: Product[];
  /** Oldest read among the pages used. */
  fetchedAt: string;
  /** Categories that could not be read this time. */
  failedCategories: ProductCategory[];
}

const inFlight = new Map<string, Promise<CatalogResult>>();

/** All products of one category, live or at most ten minutes old. */
export function getCategory(category: ProductCategory): Promise<CatalogResult> {
  const window = Math.floor(Date.now() / CACHE_MS);
  const key = `${category}:${window}`;
  const running = inFlight.get(key);
  if (running) return running;

  const task = (async (): Promise<CatalogResult> => {
    const pages: CollectionPage[] = [];
    for (const handle of CATEGORY_SOURCES[category].collections) {
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const result = await cachedPage(category, handle, page, window);
        pages.push(result);
        if (result.received < PAGE_SIZE) break;
      }
    }
    return {
      products: dedupeProducts(pages.flatMap((page) => page.products)),
      fetchedAt: pages.map((page) => page.fetchedAt).sort()[0],
      failedCategories: [],
    };
  })().finally(() => inFlight.delete(key));

  inFlight.set(key, task);
  return task;
}

/**
 * Every mapped category. A single failing collection is reported rather than
 * hidden; a refusal or a full outage throws.
 */
export async function getCatalog(): Promise<CatalogResult> {
  const results = await Promise.allSettled(CATEGORIES.map((category) => getCategory(category)));
  const errors = results.flatMap((result) =>
    result.status === 'rejected' ? [result.reason as unknown] : [],
  );
  const loaded = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value] : [],
  );
  const refusal = errors.find(
    (error) => error instanceof ShilavApiError && error.code === 'blocked',
  );
  if (refusal) throw refusal;
  if (loaded.length === 0) {
    throw errors[0] ?? new ShilavApiError('unavailable', 'No data');
  }
  return {
    products: dedupeProducts(loaded.flatMap((result) => result.products)),
    fetchedAt: loaded.map((result) => result.fetchedAt).sort()[0],
    failedCategories: CATEGORIES.filter((_, index) => results[index].status === 'rejected'),
  };
}

/** One product, always read fresh — used right before the parent goes to buy. */
export async function getLiveProduct(
  handle: string,
  category: ProductCategory,
): Promise<Product> {
  const body = await withSlot(() => requestJson(`/products/${encodeURIComponent(handle)}.js`));
  const product = normalizeProduct(body, category);
  if (!product) throw new ShilavApiError('invalid', 'Unexpected product format');
  return product;
}

/** A light page that carries the store's full menu. */
const MENU_PAGE = '/policies/shipping-policy';
const MAX_PROMOTIONS = 4;

async function fetchPromotions(): Promise<Promotion[]> {
  const html = await withSlot(async () => (await request(MENU_PAGE, 'text/html')).text());
  return Promise.all(
    parsePromotions(html)
      .slice(0, MAX_PROMOTIONS)
      .map(async ({ title, handle }) => {
        const path = `/collections/${encodeURIComponent(handle)}`;
        const productIds: string[] = [];
        for (let page = 1; page <= MAX_PAGES; page += 1) {
          const body = await withSlot(() =>
            requestJson(`${path}/products.json?limit=${PAGE_SIZE}&page=${page}`),
          );
          const rows = (body as { products?: Array<{ id?: unknown }> } | null)?.products;
          if (!Array.isArray(rows)) throw new ShilavApiError('invalid', 'Unexpected promotion');
          productIds.push(...rows.map((row) => String(row.id)));
          if (rows.length < PAGE_SIZE) break;
        }
        return { title, handle, url: `${SHILAV_ORIGIN}${path}`, productIds };
      }),
  );
}

const cachedPromotions = unstable_cache(
  (window: number) => {
    void window; // part of the key only
    return fetchPromotions();
  },
  ['shilav-promotions-v1'],
  { revalidate: CACHE_MS / 1000 },
);

/** Promotions are an extra: when they cannot be read, the basket goes on without them. */
export async function getPromotions(): Promise<Promotion[]> {
  try {
    return await cachedPromotions(Math.floor(Date.now() / CACHE_MS));
  } catch (error) {
    console.error('Promotions could not be read', error);
    return [];
  }
}
