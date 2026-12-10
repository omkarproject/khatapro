import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { getGlobalBrandingFromDb, invalidateBrandingCache, saveGlobalBrandingToDb } from '@/lib/globalBranding';
import { syncGoogleDriveBrandFolderName } from '@/lib/googleDrive';
import { invalidateSmtpCache, getActiveSmtpConfig } from '@/lib/emailService';

const SYSTEM_CONFIG_TTL_MS = 30_000;
let systemConfigCache: { payload: any; expiresAt: number } | null = null;
let inflightSystemConfigFetch: Promise<any> | null = null;

const DEFAULT_CONFIG = {
  maintenanceMode: {
    enabled: false,
    durationMinutes: 15,
    reason: 'Transformer me aag lag gai ⚡💥🔥 many people repair kar rahe hain 👨‍🔧🛠️',
  },
  betaTestingEnabled: false,
};

// GET: Returns the global system config (cached 30s + deduplicated for high-concurrency traffic)
export async function GET() {
  try {
    if (systemConfigCache && systemConfigCache.expiresAt > Date.now()) {
      return NextResponse.json(systemConfigCache.payload, {
        headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' },
      });
    }

    if (!inflightSystemConfigFetch) {
      inflightSystemConfigFetch = (async () => {
        const branding = await getGlobalBrandingFromDb();

        if (isSupabaseConfigured()) {
          const supabase = getSupabaseAdmin();
          if (supabase) {
            const { data, error } = await supabase
              .from('global_config')
              .select('maintenance_mode, beta_testing_enabled')
              .eq('id', 'global_config')
              .single();

            if (data && !error) {
              const maintObj = data.maintenance_mode || {};
              const isDriveGloballyActive = maintObj.googleDriveEnabled !== undefined
                ? Boolean(maintObj.googleDriveEnabled)
                : (maintObj.googleDriveSettings?.enabled !== undefined ? Boolean(maintObj.googleDriveSettings.enabled) : true);

              const payload = {
                success: true,
                maintenanceMode: {
                  enabled: Boolean(maintObj.enabled),
                  durationMinutes: maintObj.durationMinutes || 15,
                  reason: maintObj.reason || DEFAULT_CONFIG.maintenanceMode.reason,
                  endTime: maintObj.endTime,
                },
                betaTestingEnabled: Boolean(data.beta_testing_enabled),
                websiteBranding: branding,
                broadcasts: Array.isArray(maintObj.broadcasts) ? maintObj.broadcasts : [],
                supportTickets: Array.isArray(maintObj.supportTickets) ? maintObj.supportTickets : [],
                smtpSettings: maintObj.smtpSettings || null,
                googleDriveEnabled: isDriveGloballyActive,
                googleDriveSettings: maintObj.googleDriveSettings ? {
                  ...maintObj.googleDriveSettings,
                  enabled: isDriveGloballyActive,
                } : { enabled: isDriveGloballyActive },
                allowNewRegistrations: maintObj.allowNewRegistrations !== undefined ? Boolean(maintObj.allowNewRegistrations) : true,
              };
              systemConfigCache = { payload, expiresAt: Date.now() + SYSTEM_CONFIG_TTL_MS };
              return payload;
            }
          }
        }

        const fallbackPayload = {
          success: true,
          ...DEFAULT_CONFIG,
          websiteBranding: branding,
          broadcasts: [],
          supportTickets: [],
        };
        systemConfigCache = { payload: fallbackPayload, expiresAt: Date.now() + 10_000 };
        return fallbackPayload;
      })();
    }

    const payload = await inflightSystemConfigFetch;
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=60' },
    });
  } catch (error: any) {
    console.error('System config GET error:', error);
    const branding = await getGlobalBrandingFromDb().catch(() => null);
    return NextResponse.json({
      success: true,
      ...DEFAULT_CONFIG,
      websiteBranding: branding,
      broadcasts: [],
      supportTickets: [],
    });
  } finally {
    inflightSystemConfigFetch = null;
  }
}

// POST: Save or update global system config in Supabase
export async function POST(req: NextRequest) {
  systemConfigCache = null;
  invalidateBrandingCache();
  try {
    const body = await req.json();
    const { maintenanceMode, betaTestingEnabled, websiteBranding, broadcasts, supportTickets, googleDriveEnabled, googleDriveSettings, smtpSettings, allowNewRegistrations } = body;

    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        success: false,
        message: 'Supabase Cloud Database is not configured',
      }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({
        success: false,
        message: 'Could not connect to Supabase Cloud Database',
      }, { status: 500 });
    }

    // Read current global config to preserve existing properties
    const { data: existingData } = await supabase
      .from('global_config')
      .select('*')
      .eq('id', 'global_config')
      .single();

    const currentMaint = (existingData && typeof existingData.maintenance_mode === 'object' && existingData.maintenance_mode !== null)
      ? existingData.maintenance_mode
      : {};

    const updatedMaint = {
      ...currentMaint,
      ...(maintenanceMode !== undefined ? maintenanceMode : {}),
    };

    let driveFolderSyncResult: any = null;
    if (websiteBranding !== undefined) {
      const savedBrand = await saveGlobalBrandingToDb(websiteBranding).catch((err) => {
        console.error('saveGlobalBrandingToDb error:', err);
        return websiteBranding;
      });
      updatedMaint.websiteBranding = savedBrand;

      // Automatically rename / sync Google Drive root backup folder across connected Google Drive accounts
      if (savedBrand.websiteName && savedBrand.websiteName.trim()) {
        try {
          driveFolderSyncResult = await syncGoogleDriveBrandFolderName(savedBrand.websiteName.trim());
        } catch (syncErr) {
          console.warn('Google Drive brand folder rename sync warning:', syncErr);
        }
      }
    }

    if (broadcasts !== undefined) {
      updatedMaint.broadcasts = broadcasts;
    }

    if (supportTickets !== undefined) {
      updatedMaint.supportTickets = supportTickets;
    }

    if (smtpSettings !== undefined) {
      updatedMaint.smtpSettings = smtpSettings;
      invalidateSmtpCache();
    }

    if (allowNewRegistrations !== undefined) {
      updatedMaint.allowNewRegistrations = Boolean(allowNewRegistrations);
    }

    if (googleDriveEnabled !== undefined) {
      updatedMaint.googleDriveEnabled = Boolean(googleDriveEnabled);
    }
    if (googleDriveSettings !== undefined) {
      updatedMaint.googleDriveSettings = googleDriveSettings;
      if (googleDriveSettings.enabled !== undefined) {
        updatedMaint.googleDriveEnabled = Boolean(googleDriveSettings.enabled);
      }
    }

    const updatePayload: any = {
      id: 'global_config',
      maintenance_mode: updatedMaint,
      updated_at: new Date().toISOString(),
    };

    if (betaTestingEnabled !== undefined) {
      updatePayload.beta_testing_enabled = Boolean(betaTestingEnabled);
    }

    const { data, error } = await supabase
      .from('global_config')
      .upsert(updatePayload, { onConflict: 'id' })
      .select()
      .single();

    if (error) {
      return NextResponse.json({
        success: false,
        message: error.message || 'Failed to update system config in Supabase',
      }, { status: 500 });
    }

    const savedMaint = data?.maintenance_mode || {};
    const isDriveGloballyActive = savedMaint.googleDriveEnabled !== undefined 
      ? Boolean(savedMaint.googleDriveEnabled) 
      : (savedMaint.googleDriveSettings?.enabled !== undefined ? Boolean(savedMaint.googleDriveSettings.enabled) : true);

    return NextResponse.json({
      success: true,
      maintenanceMode: {
        enabled: Boolean(savedMaint.enabled),
        durationMinutes: savedMaint.durationMinutes || 15,
        reason: savedMaint.reason || DEFAULT_CONFIG.maintenanceMode.reason,
        endTime: savedMaint.endTime,
      },
      betaTestingEnabled: Boolean(data?.beta_testing_enabled),
      websiteBranding: savedMaint.websiteBranding || null,
      driveFolderSync: driveFolderSyncResult,
      broadcasts: savedMaint.broadcasts || [],
      supportTickets: savedMaint.supportTickets || [],
      smtpSettings: savedMaint.smtpSettings || null,
      googleDriveEnabled: isDriveGloballyActive,
      googleDriveSettings: savedMaint.googleDriveSettings ? {
        ...savedMaint.googleDriveSettings,
        enabled: isDriveGloballyActive,
      } : { enabled: isDriveGloballyActive },
      allowNewRegistrations: savedMaint.allowNewRegistrations !== undefined ? Boolean(savedMaint.allowNewRegistrations) : true,
    });
  } catch (error: any) {
    console.error('System config POST error:', error);
    return NextResponse.json({
      success: false,
      message: error.message || 'Failed to update system config',
    }, { status: 500 });
  }
}
