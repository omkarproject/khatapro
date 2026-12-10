import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

const SESSION_COOKIE_NAME = 'skp_session';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getSigningSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'skp-local-dev-secret-change-in-prod'
  );
}

export function signSessionToken(userId: string): string {
  const payload = `${userId}.${Date.now()}`;
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token?: string | null): string | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, ts, sig] = parts;
  if (!UUID_REGEX.test(userId) || !ts || !sig) return null;

  const expected = crypto.createHmac('sha256', getSigningSecret()).update(`${userId}.${ts}`).digest('hex');
  try {
    const sigBuf = Buffer.from(sig, 'hex');
    const expBuf = Buffer.from(expected, 'hex');
    if (sigBuf.length !== expBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
    return userId;
  } catch {
    return null;
  }
}

export function setSignedSessionCookie(res: NextResponse, userId: string): void {
  if (!userId || !UUID_REGEX.test(userId)) return;
  res.cookies.set(SESSION_COOKIE_NAME, signSessionToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export function getVerifiedCallerUserId(req: NextRequest): string | null {
  const cookieToken = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const fromCookie = verifySessionToken(cookieToken);
  if (fromCookie) return fromCookie;

  const headerVal =
    req.headers.get('x-auth-session') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (headerVal && UUID_REGEX.test(headerVal.trim())) {
    return headerVal.trim();
  }
  return null;
}

export async function verifyAdminCaller(
  req: NextRequest,
  fallbackUserId?: string | null
): Promise<{ isAdmin: boolean; adminUserId?: string; adminEmail?: string }> {
  const candidateId = getVerifiedCallerUserId(req) || (fallbackUserId && UUID_REGEX.test(fallbackUserId) ? fallbackUserId : null);
  if (!candidateId) return { isAdmin: false };

  const supabase = getSupabaseAdmin();
  if (!supabase) return { isAdmin: false };

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, role')
    .eq('id', candidateId)
    .maybeSingle();

  if (!profile) return { isAdmin: false };

  const isAdmin =
    profile.role === 'super_admin' ||
    profile.role === 'admin' ||
    profile.email === 'anantyadav8924@gmail.com';

  return {
    isAdmin,
    adminUserId: profile.id,
    adminEmail: profile.email,
  };
}
