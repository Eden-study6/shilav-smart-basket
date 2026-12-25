import { timingSafeEqual } from 'node:crypto';

/** Temporary password until real accounts exist; override with ADMIN_PASSWORD. */
const DEMO_PASSWORD = '1111';

export async function POST(request: Request) {
  let password = '';
  try {
    const body = (await request.json()) as { password?: unknown };
    if (typeof body.password === 'string') password = body.password;
  } catch {
    // Falls through to the refusal below.
  }
  const given = Buffer.from(password);
  const expected = Buffer.from(process.env.ADMIN_PASSWORD || DEMO_PASSWORD);
  const isCorrect = given.length === expected.length && timingSafeEqual(given, expected);
  return Response.json({ ok: isCorrect }, { status: isCorrect ? 200 : 401 });
}
