import type { NextRequest } from 'next/server';
import { describeError } from '@/lib/apiResponse';
import { getCatalog, getCategory } from '@/lib/shilavApi';
import { isCategory, variantForSize } from '@/lib/shilavCatalog';
import { SIZE_ORDER, type ProductPage, type SizeCode } from '@/lib/types';

const PAGE_SIZE = 24;

/** GET /api/products?category=&q=&size=&page= — only mapped categories are allowed. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const category = params.get('category') ?? '';
  const size = params.get('size') ?? '';
  const query = (params.get('q') ?? '').trim().slice(0, 60).toLowerCase();
  const page = Number(params.get('page') ?? '1');

  if (
    (category && !isCategory(category)) ||
    (size && !SIZE_ORDER.includes(size as SizeCode)) ||
    !Number.isInteger(page) ||
    page < 1
  ) {
    return Response.json({ message: 'בקשה לא תקינה.' }, { status: 400 });
  }

  try {
    const result = isCategory(category) ? await getCategory(category) : await getCatalog();
    const words = query.split(/\s+/).filter(Boolean);
    const matches = result.products.filter((product) => {
      if (!product.available) return false;
      if (size && !variantForSize(product, size as SizeCode)) return false;
      const text = `${product.name} ${product.vendor}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
    const body: ProductPage = {
      products: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
      total: matches.length,
      hasMore: matches.length > page * PAGE_SIZE,
      fetchedAt: result.fetchedAt,
      failedCategories: result.failedCategories,
    };
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const { message, status } = describeError(error);
    return Response.json({ message }, { status });
  }
}
