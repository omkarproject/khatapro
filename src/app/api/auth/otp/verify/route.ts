import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, createSupabaseEphemeralClient, isSupabaseConfigured } from '@/lib/supabase';
import { verifyOtp as verifyLocalOtp, getOtp, validatePasswordStrength } from '@/lib/otpStore';
import { sendWelcomeEmailDirect } from '@/lib/emailService';
import { verifyTotpToken } from '@/lib/totp';
import { resolveUserEmail } from '@/lib/authHelpers';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, code, purpose: rawPurpose, newPassword, name: bodyName, businessName: bodyBusinessName, phone: bodyPhone, password: bodyPassword } = body;

    if (!email || !code) {
      return NextResponse.json({ success: false, message: 'Email and verification code are required' }, { status: 400 });
    }

    const purpose = (rawPurpose === 'signin' ? 'login' : rawPurpose) as 'signup' | 'login' | 'forgot_password';

    if (!purpose || !['signup', 'login', 'forgot_password'].includes(purpose)) {
      return NextResponse.json({ success: false, message: 'Valid purpose is required' }, { status: 400 });
    }

    const cleanCode = code.trim();

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ success: false, message: 'Supabase Cloud Database is not configured' }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase' }, { status: 500 });
    }

    const cleanEmail = await resolveUserEmail(supabase, email);

    // 1. Verify code: Check local store first, then check Supabase verifyOtp
    let isCodeValid = false;
    let storedRecord: any = null;
    let sbVerifiedUser: any = null;

    // Check if user has Authenticator 2FA configured for login
    if (purpose === 'login') {
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', cleanEmail)
        .maybeSingle();

      if (profileRow?.id) {
        const { data: userSet } = await supabase
          .from('system_settings')
          .select('payment_settings')
          .eq('user_id', profileRow.id)
          .maybeSingle();

        const twoFa = userSet?.payment_settings?.twoFactorAuth;
        if (twoFa && twoFa.enabled && twoFa.mode === 'authenticator' && twoFa.secret) {
          const isTotpValid = verifyTotpToken(twoFa.secret, cleanCode, 1);
          if (isTotpValid) {
            isCodeValid = true;
          } else {
            return NextResponse.json({
              success: false,
              message: 'Invalid 6-digit Authenticator code. Please check your authenticator app and try again.',
            }, { status: 400 });
          }
        }
      }
    }

    if (!isCodeValid) {
      // 1. Check local in-memory OTP store
      const localCheck = verifyLocalOtp(cleanEmail, purpose as any, cleanCode);
      if (localCheck.valid) {
        isCodeValid = true;
        storedRecord = localCheck.record;
      } else {
        // 2. Dual-check database persistence in Supabase global_config (for multi-container serverless on Vercel)
        try {
          const { data: gc } = await supabase.from('global_config').select('maintenance_mode').eq('id', 'global_config').maybeSingle();
          const currentMaint = (gc && typeof gc.maintenance_mode === 'object' && gc.maintenance_mode !== null) ? { ...gc.maintenance_mode } : {};
          const pendingOtps = { ...(currentMaint.pending_otps || {}) };
          const otpKey = `${cleanEmail}:${purpose}`;
          const dbRecord = pendingOtps[otpKey];
          if (dbRecord && String(dbRecord.code).trim() === cleanCode) {
            if (Date.now() <= dbRecord.expiresAt) {
              isCodeValid = true;
              storedRecord = dbRecord;
              // Clean up consumed OTP
              delete pendingOtps[otpKey];
              currentMaint.pending_otps = pendingOtps;
              await supabase.from('global_config').upsert({ id: 'global_config', maintenance_mode: currentMaint, updated_at: new Date().toISOString() }, { onConflict: 'id' });
            } else {
              return NextResponse.json({
                success: false,
                message: 'Verification code has expired. Please click Resend OTP to get a new code.',
              }, { status: 400 });
            }
          }
        } catch (dbErr) {
          console.warn('[OTP Verify] DB OTP check note:', dbErr);
        }

        // 3. Try verifying with Supabase verifyOtp fallback (supports 6 to 8 digit email tokens)
        if (!isCodeValid) {
          try {
            const otpType = purpose === 'forgot_password' ? 'recovery' : 'email';
            const authClient = createSupabaseEphemeralClient() || supabase;
            const { data: sbVerifyData, error: sbVerifyErr } = await authClient.auth.verifyOtp({
              email: cleanEmail,
              token: cleanCode,
              type: otpType as any,
            });

            if (!sbVerifyErr && sbVerifyData?.user) {
              isCodeValid = true;
              sbVerifiedUser = sbVerifyData.user;
              storedRecord = getOtp(cleanEmail, purpose as any);
            }
          } catch (err) {
            console.warn('Supabase verifyOtp check error:', err);
          }
        }
      }

      if (!isCodeValid) {
        return NextResponse.json({
          success: false,
          message: 'Invalid or expired verification code. Please check your email and try again.',
        }, { status: 400 });
      }
    }

    // ==========================================
    // ACTION BASED ON PURPOSE
    // ==========================================

    // CASE A: SIGNUP
    if (purpose === 'signup') {
      const meta = storedRecord?.metadata || {};
      const name = (bodyName || meta.name || 'Business Owner').trim();
      const businessName = (bodyBusinessName || meta.businessName || `${name}'s Business`).trim();
      const phone = (bodyPhone || meta.phone || '').trim();
      const password = (bodyPassword || meta.password || '').trim();
      if (!password) {
        return NextResponse.json({
          success: false,
          message: 'Password is required to complete account registration.',
        }, { status: 400 });
      }

      // STRICT ROLE RULE: Only system owner (anantyadav8924@gmail.com) gets super_admin.
      // Every other new account is ALWAYS created as 'user' (Merchant).
      const userRole = cleanEmail === 'anantyadav8924@gmail.com' ? 'super_admin' : 'user';

      let createdUserId: string | null = sbVerifiedUser?.id || null;

      // 1. Create or confirm user in Supabase Auth
      try {
        const { data: newUser, error: createErr } = await supabase.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: true,
          user_metadata: {
            name,
            business_name: businessName,
            phone,
            role: userRole,
          },
        });

        if (!createErr && newUser?.user) {
          createdUserId = newUser.user.id;
        }
      } catch (createErr) {
        console.warn('admin.createUser note:', createErr);
      }

      // 2. If user already exists in auth.users (e.g. created by signInWithOtp), locate by email
      if (!createdUserId) {
        try {
          const { data: listRes } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
          const found = listRes?.users?.find(u => u.email?.toLowerCase() === cleanEmail);
          if (found?.id) {
            createdUserId = found.id;
          }
        } catch (listErr) {
          console.warn('Error listing users during signup verify:', listErr);
        }
      }

      // 3. Fallback: check if user already created in public.profiles
      if (!createdUserId) {
        const { data: existingUser } = await supabase.from('profiles').select('id').eq('email', cleanEmail).maybeSingle();
        if (existingUser?.id) {
          createdUserId = existingUser.id;
        }
      }

      if (!createdUserId) {
        return NextResponse.json({ success: false, message: 'Failed to create user in database.' }, { status: 500 });
      }

      // CRITICAL: Always update the user in Supabase Auth with the chosen password and confirm email!
      // This guarantees the merchant can log in immediately with their email & password!
      try {
        const { error: updErr } = await supabase.auth.admin.updateUserById(createdUserId, {
          password,
          email_confirm: true,
          user_metadata: {
            name,
            business_name: businessName,
            phone,
            role: userRole,
          },
        });
        if (updErr) {
          console.error('CRITICAL: Failed to update password on auth.users for signup:', updErr);
        } else {
          console.log(`[SmartKhata Auth] Successfully set password and confirmed user ${cleanEmail} (${createdUserId})`);
        }
      } catch (authUpdErr) {
        console.error('Error updating user in auth.users on signup:', authUpdErr);
      }

      // Upsert profiles with merchant role
      await supabase.from('profiles').upsert({
        id: createdUserId,
        name,
        email: cleanEmail,
        phone,
        business_name: businessName,
        role: userRole,
        updated_at: new Date().toISOString(),
      });

      // Upsert system_settings
      await supabase.from('system_settings').upsert({
        user_id: createdUserId,
        backend_provider: 'supabase',
        business_name: businessName,
        business_phone: phone,
        business_email: cleanEmail,
        updated_at: new Date().toISOString(),
      });

      // Dispatch Welcome Email to newly verified merchant (awaited so serverless runtime does not terminate before SMTP completes)
      try {
        await sendWelcomeEmailDirect({
          to: cleanEmail,
          recipientName: name,
        });
      } catch (err) {
        console.warn('[WelcomeEmail] Verify hook note:', err);
      }

      const safeUser = {
        id: createdUserId,
        name,
        email: cleanEmail,
        phone,
        businessName,
        role: userRole,
        avatarUrl: '',
        createdAt: new Date().toISOString(),
      };

      const res = NextResponse.json({
        success: true,
        message: 'Email verified and merchant account registered successfully!',
        user: safeUser,
        token: `token_${createdUserId}_${Date.now()}`,
        provider: 'supabase',
      });

      res.cookies.set('skp_auth_session', String(createdUserId), {
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
        sameSite: 'lax',
      });

      return res;
    }

    // CASE B: LOGIN
    if (purpose === 'login') {
      // Fetch user profile from Supabase profiles table
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('email', cleanEmail)
        .single();

      if (!profile) {
        return NextResponse.json({ success: false, message: 'User profile not found.' }, { status: 404 });
      }

      // Determine role: non-admin emails cannot be admin/super_admin
      let userRole = profile.role || 'user';
      if ((userRole === 'admin' || userRole === 'super_admin') && cleanEmail !== 'anantyadav8924@gmail.com') {
        userRole = 'user';
        // Auto-heal profile role in database
        try {
          await supabase.from('profiles').update({ role: 'user', updated_at: new Date().toISOString() }).eq('id', profile.id);
          await supabase.auth.admin.updateUserById(profile.id, { user_metadata: { role: 'user' } });
        } catch {}
      }

      // Query user system_settings for business_logo and theme preference
      let avatarUrl = profile.avatar_url || '';
      let isDark = false;
      try {
        const { data: setRow } = await supabase
          .from('system_settings')
          .select('business_logo, payment_settings, dark_mode')
          .eq('user_id', profile.id)
          .single();
        if (setRow) {
          avatarUrl = setRow.business_logo || setRow.payment_settings?.businessLogo || '';
          isDark = (setRow.dark_mode !== undefined && setRow.dark_mode !== null)
            ? Boolean(setRow.dark_mode)
            : Boolean(setRow.payment_settings?.darkMode);
        }
      } catch {}

      const safeUser = {
        id: profile.id,
        name: profile.name || '',
        email: profile.email || cleanEmail,
        phone: profile.phone || '',
        role: userRole,
        businessName: profile.business_name || '',
        avatarUrl: avatarUrl,
        createdAt: profile.created_at,
      };

      const res = NextResponse.json({
        success: true,
        message: safeUser.name ? `Welcome back, ${safeUser.name}!` : 'Welcome back!',
        user: safeUser,
        settings: {
          darkMode: isDark,
        },
        token: `token_${safeUser.id}_${Date.now()}`,
        provider: 'supabase',
      });

      res.cookies.set('skp_auth_session', String(safeUser.id), {
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
        sameSite: 'lax',
      });

      res.cookies.set('skp_theme', isDark ? 'dark' : 'light', {
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
        sameSite: 'lax',
      });

      return res;
    }

    // CASE C: FORGOT PASSWORD
    if (purpose === 'forgot_password') {
      const passCheck = validatePasswordStrength(newPassword);
      if (!passCheck.valid) {
        return NextResponse.json({
          success: false,
          message: passCheck.message,
        }, { status: 400 });
      }

      // Lookup user in Supabase
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', cleanEmail)
        .single();

      if (!profile?.id) {
        return NextResponse.json({ success: false, message: 'User account not found.' }, { status: 404 });
      }

      // Update password via Supabase Admin API
      const { error: updErr } = await supabase.auth.admin.updateUserById(profile.id, {
        password: newPassword.trim(),
      });

      if (updErr) {
        return NextResponse.json({
          success: false,
          message: updErr.message || 'Failed to update new password in Supabase.',
        }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        message: 'Password has been reset successfully! You can now log in with your new password.',
      });
    }

    return NextResponse.json({ success: false, message: 'Unhandled purpose' }, { status: 400 });
  } catch (error: any) {
    console.error('Verify OTP error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Verification failed' }, { status: 500 });
  }
}
