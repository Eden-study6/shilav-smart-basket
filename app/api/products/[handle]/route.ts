import type { NextRequest } from 'next/server';
import { describeError } from '@/lib/apiResponse';
import { getLiveProduct } from '@/lib/shilavApi';
import { isCategory } from '@/lib/shilavCatalog';

/** GET /api/products/{handle}?category= — always a fresh read, for the pre-purchase check. */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ handle: string }> },
) {
  const { handle: rawHandle } = await context.params;
  let handle = rawHandle;
  try {
    handle = decodeURIComponent(rawHandle);
  } catch {
    // Already decoded; validated below either way.
  }
  const category = request.nextUrl.searchParams.get('category') ?? '';
  // One path segment only: no slashes, dots or query characters.
  if (!isCategory(category) || handle.length > 255 || /[/\\?#.\s]/.test(handle)) {
    return Response.json({ message: 'בקשה לא תקינה.' }, { status: 400 });
  }

  try {
    const product = await getLiveProduct(handle, category);
    return Response.json({ product }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const { message, status } = describeError(error);
    return Response.json({ message }, { status });
  }
}
