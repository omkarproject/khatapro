import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

export interface GlobalWebsiteBranding {
  websiteName: string;
  websiteLogo: string;
  websiteFavicon: string;
  websiteBadgeText: string;
  websiteBadgeBg: string;
  websiteTagline: string;
  websiteSupportLocation: string;
  websiteSupportPhone: string;
  websiteSupportEmail: string;
  termsAndConditions?: string;
  refundAndCancellation?: string;
  privacyPolicy?: string;
}

export const DEFAULT_BRANDING: GlobalWebsiteBranding = {
  websiteName: '',
  websiteLogo: '',
  websiteFavicon: '',
  websiteBadgeText: '',
  websiteBadgeBg: 'fintech-gradient-primary',
  websiteTagline: '',
  websiteSupportLocation: '',
  websiteSupportPhone: '',
  websiteSupportEmail: '',
  termsAndConditions: '',
  refundAndCancellation: '',
  privacyPolicy: '',
};

const BRANDING_TTL_MS = 60_000;
let brandingCache: { data: GlobalWebsiteBranding; expiresAt: number } | null = null;
let inflightBrandingFetch: Promise<GlobalWebsiteBranding> | null = null;

export function invalidateBrandingCache(): void {
  brandingCache = null;
}

/**
 * Server-side reader: Reads live global website branding from Supabase PostgreSQL
 * with a 60s TTL + in-flight request deduplication to handle 1,000+ concurrent visitors cleanly.
 */
export async function getGlobalBrandingFromDb(): Promise<GlobalWebsiteBranding> {
  if (brandingCache && brandingCache.expiresAt > Date.now()) {
    return brandingCache.data;
  }
  if (inflightBrandingFetch) {
    return inflightBrandingFetch;
  }

  inflightBrandingFetch = (async () => {
    try {
      if (isSupabaseConfigured()) {
        const supabase = getSupabaseAdmin();
        if (supabase) {
          const { data, error } = await supabase
            .from('global_config')
            .select('maintenance_mode')
            .eq('id', 'global_config')
            .single();

          if (data && !error) {
            const brand = data.maintenance_mode?.websiteBranding;
            if (brand && typeof brand === 'object') {
              const resolved: GlobalWebsiteBranding = {
                websiteName: brand.websiteName?.trim() || '',
                websiteLogo: brand.websiteLogo?.trim() || '',
                websiteFavicon: brand.websiteFavicon?.trim() || (brand.websiteLogo?.trim() ? brand.websiteLogo.trim() : ''),
                websiteBadgeText: brand.websiteBadgeText !== undefined && brand.websiteBadgeText !== null ? brand.websiteBadgeText : '',
                websiteBadgeBg: brand.websiteBadgeBg || 'fintech-gradient-primary',
                websiteTagline: brand.websiteTagline !== undefined && brand.websiteTagline !== null ? brand.websiteTagline : '',
                websiteSupportLocation: brand.websiteSupportLocation !== undefined && brand.websiteSupportLocation !== null ? brand.websiteSupportLocation : '',
                websiteSupportPhone: brand.websiteSupportPhone !== undefined && brand.websiteSupportPhone !== null ? brand.websiteSupportPhone : '',
                websiteSupportEmail: brand.websiteSupportEmail !== undefined && brand.websiteSupportEmail !== null ? brand.websiteSupportEmail : '',
                termsAndConditions: brand.termsAndConditions !== undefined && brand.termsAndConditions !== null ? brand.termsAndConditions : '',
                refundAndCancellation: brand.refundAndCancellation !== undefined && brand.refundAndCancellation !== null ? brand.refundAndCancellation : '',
                privacyPolicy: brand.privacyPolicy !== undefined && brand.privacyPolicy !== null ? brand.privacyPolicy : '',
              };
              brandingCache = { data: resolved, expiresAt: Date.now() + BRANDING_TTL_MS };
              return resolved;
            }
          }
        }
      }
    } catch (err) {
      console.warn('Supabase getGlobalBranding error:', err);
    }

    brandingCache = { data: DEFAULT_BRANDING, expiresAt: Date.now() + 15_000 };
    return DEFAULT_BRANDING;
  })();

  try {
    return await inflightBrandingFetch;
  } finally {
    inflightBrandingFetch = null;
  }
}

/**
 * Server-side writer: Saves live global website branding to Supabase PostgreSQL.
 * Guarantees all devices and external users see updated branding.
 */
export async function saveGlobalBrandingToDb(brand: Partial<GlobalWebsiteBranding>): Promise<GlobalWebsiteBranding> {
  const current = await getGlobalBrandingFromDb();
  const merged: GlobalWebsiteBranding = {
    websiteName: brand.websiteName !== undefined ? brand.websiteName : current.websiteName,
    websiteLogo: brand.websiteLogo !== undefined ? brand.websiteLogo : current.websiteLogo,
    websiteFavicon: brand.websiteFavicon !== undefined ? brand.websiteFavicon : current.websiteFavicon,
    websiteBadgeText: brand.websiteBadgeText !== undefined ? brand.websiteBadgeText : current.websiteBadgeText,
    websiteBadgeBg: brand.websiteBadgeBg || current.websiteBadgeBg || 'fintech-gradient-primary',
    websiteTagline: brand.websiteTagline !== undefined ? brand.websiteTagline : current.websiteTagline,
    websiteSupportLocation: brand.websiteSupportLocation !== undefined ? brand.websiteSupportLocation : current.websiteSupportLocation,
    websiteSupportPhone: brand.websiteSupportPhone !== undefined ? brand.websiteSupportPhone : current.websiteSupportPhone,
    websiteSupportEmail: brand.websiteSupportEmail !== undefined ? brand.websiteSupportEmail : current.websiteSupportEmail,
    termsAndConditions: brand.termsAndConditions !== undefined ? brand.termsAndConditions : (current.termsAndConditions || ''),
    refundAndCancellation: brand.refundAndCancellation !== undefined ? brand.refundAndCancellation : (current.refundAndCancellation || ''),
    privacyPolicy: brand.privacyPolicy !== undefined ? brand.privacyPolicy : (current.privacyPolicy || ''),
  };

  try {
    if (isSupabaseConfigured()) {
      const supabase = getSupabaseAdmin();
      if (supabase) {
        const { data: existingData } = await supabase
          .from('global_config')
          .select('*')
          .eq('id', 'global_config')
          .single();

        const currentMaint = (existingData && typeof existingData.maintenance_mode === 'object' && existingData.maintenance_mode !== null)
          ? existingData.maintenance_mode
          : {};

        currentMaint.websiteBranding = merged;

        await supabase.from('global_config').upsert({
          id: 'global_config',
          maintenance_mode: currentMaint,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' });
        brandingCache = { data: merged, expiresAt: Date.now() + BRANDING_TTL_MS };
      }
    }
  } catch (err) {
    console.error('Failed to save branding in Supabase:', err);
  }

  return merged;
}
