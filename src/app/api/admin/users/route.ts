import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

async function verifyAdminCaller(req: NextRequest, supabase: any): Promise<boolean> {
  const header = req.headers.get('x-auth-session') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const cookie = req.cookies.get('skp_auth_session')?.value;
  const callerId = header || cookie;
  if (!callerId) return false;

  const { data: profile } = await supabase.from('profiles').select('email, role').eq('id', callerId).maybeSingle();
  if (!profile) return false;

  return (
    profile.email === 'anantyadav8924@gmail.com' ||
    profile.role === 'super_admin' ||
    profile.role === 'admin'
  );
}

// GET /api/admin/users - List all users for CRM
export async function GET(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ success: false, message: 'Supabase is not configured' }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase' }, { status: 500 });
    }

    const isAdmin = await verifyAdminCaller(req, supabase);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const { data: users, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, message: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      users: users || [],
    });
  } catch (error: any) {
    console.error('Fetch users error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Failed to fetch users' }, { status: 500 });
  }
}

// POST /api/admin/users - Admin creates a new user directly
export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase' }, { status: 500 });
    }

    const isAdmin = await verifyAdminCaller(req, supabase);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const body = await req.json();
    const cleanName = String(body?.name || '').trim();
    const cleanBusinessName = String(body?.businessName || `${cleanName}'s Business`).trim();
    const cleanEmail = String(body?.email || '').toLowerCase().trim();
    const cleanPhone = String(body?.phone || '').trim();
    const cleanPassword = String(body?.password || '').trim();
    const role = body?.role === 'admin' ? 'admin' : 'user';

    if (!cleanName || !cleanEmail || !cleanPassword) {
      return NextResponse.json({ success: false, message: 'Name, email, and password are required.' }, { status: 400 });
    }
    if (cleanPassword.length < 6) {
      return NextResponse.json({ success: false, message: 'Password must be at least 6 characters.' }, { status: 400 });
    }

    const normPhone = cleanPhone.replace(/\D/g, '').slice(-10);
    const { data: existingProfiles } = await supabase.from('profiles').select('id, email, phone');
    if (existingProfiles && existingProfiles.length > 0) {
      if (existingProfiles.some((p: any) => (p.email || '').toLowerCase().trim() === cleanEmail)) {
        return NextResponse.json({ success: false, message: 'Already registered email.' }, { status: 409 });
      }
      if (normPhone && normPhone.length >= 10 && existingProfiles.some((p: any) => String(p.phone || '').replace(/\D/g, '').slice(-10) === normPhone)) {
        return NextResponse.json({ success: false, message: 'Already registered mobile number.' }, { status: 409 });
      }
    }

    let newUserId: string | null = null;
    const { data: createdAuth, error: authErr } = await supabase.auth.admin.createUser({
      email: cleanEmail,
      password: cleanPassword,
      email_confirm: true,
      user_metadata: {
        name: cleanName,
        business_name: cleanBusinessName,
        phone: cleanPhone,
        role,
      },
    });

    if (createdAuth?.user) {
      newUserId = createdAuth.user.id;
    } else if (authErr) {
      // Recover if user already exists in auth.users without a profiles row (e.g. partial earlier creation)
      try {
        const { data: listRes } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const existingAuth = listRes?.users?.find((u: any) => u.email?.toLowerCase() === cleanEmail);
        if (existingAuth?.id) {
          await supabase.auth.admin.updateUserById(existingAuth.id, {
            password: cleanPassword,
            email_confirm: true,
            user_metadata: {
              name: cleanName,
              business_name: cleanBusinessName,
              phone: cleanPhone,
              role,
            },
          });
          newUserId = existingAuth.id;
        }
      } catch {}
    }

    if (!newUserId) {
      return NextResponse.json({ success: false, message: authErr?.message || 'Failed to create user in Auth.' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();

    const { error: profErr } = await supabase.from('profiles').upsert({
      id: newUserId,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      business_name: cleanBusinessName,
      role,
      updated_at: nowIso,
    }, { onConflict: 'id' });

    if (profErr) {
      return NextResponse.json({ success: false, message: profErr.message || 'Failed to save user profile.' }, { status: 500 });
    }

    const { error: settingsErr } = await supabase.from('system_settings').upsert({
      user_id: newUserId,
      backend_provider: 'supabase',
      business_name: cleanBusinessName,
      business_phone: cleanPhone,
      business_email: cleanEmail,
      updated_at: nowIso,
    }, { onConflict: 'user_id' });
    if (settingsErr) {
      console.warn('Create user system_settings note:', settingsErr.message);
    }

    return NextResponse.json({
      success: true,
      userId: newUserId,
      message: `User ${cleanName} created successfully.`,
    });
  } catch (error: any) {
    console.error('Create user error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Failed to create user' }, { status: 500 });
  }
}

// PATCH /api/admin/users - Update user role, block/unblock, password change, or profile edit
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, action, role, isBlocked, blockedReason, newPassword, profileData } = body;

    if (!userId) {
      return NextResponse.json({ success: false, message: 'User ID is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase' }, { status: 500 });
    }

    const isAdmin = await verifyAdminCaller(req, supabase);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // 1. Password change by Admin
    if (action === 'change_password') {
      if (!newPassword || newPassword.length < 6) {
        return NextResponse.json({ success: false, message: 'Password must be at least 6 characters long' }, { status: 400 });
      }

      const { error: pwdErr } = await supabase.auth.admin.updateUserById(userId, {
        password: newPassword,
      });

      if (pwdErr) {
        return NextResponse.json({ success: false, message: pwdErr.message }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        message: 'Password successfully changed for merchant.',
      });
    }

    // 2. Block / Unblock merchant
    if (action === 'toggle_block') {
      const { error: blockErr } = await supabase
        .from('profiles')
        .update({
          is_blocked: Boolean(isBlocked),
          blocked_reason: blockedReason || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (blockErr) {
        // Fallback if is_blocked column doesn't exist yet, store inside metadata
        try {
          await supabase.auth.admin.updateUserById(userId, {
            user_metadata: { is_blocked: Boolean(isBlocked), blocked_reason: blockedReason || null },
          });
        } catch (e) {}
      } else {
        try {
          await supabase.auth.admin.updateUserById(userId, {
            user_metadata: { is_blocked: Boolean(isBlocked) },
          });
        } catch (e) {}
      }

      if (Boolean(isBlocked)) {
        await broadcastRealtimeLogout(supabase, userId, 'account_blocked');
      }

      return NextResponse.json({
        success: true,
        message: isBlocked ? 'Merchant account has been blocked.' : 'Merchant account has been unblocked.',
      });
    }

    // 3. Edit Profile (Name, Business Name, Phone, Email, Address)
    if (action === 'update_profile') {
      if (!profileData) {
        return NextResponse.json({ success: false, message: 'Profile data is required' }, { status: 400 });
      }

      const { error: profErr } = await supabase
        .from('profiles')
        .update({
          name: profileData.name,
          business_name: profileData.businessName,
          phone: profileData.phone,
          business_address: profileData.businessAddress,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (profErr) {
        return NextResponse.json({ success: false, message: profErr.message }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        message: 'Merchant profile details updated successfully.',
      });
    }

    // 4. Default: Update role
    const newRole = role || 'user';
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ role: newRole, updated_at: new Date().toISOString() })
      .eq('id', userId);

    if (profileError) {
      return NextResponse.json({ success: false, message: profileError.message }, { status: 500 });
    }

    try {
      await supabase.auth.admin.updateUserById(userId, {
        user_metadata: { role: newRole },
      });
    } catch (e) {
      console.warn('Auth metadata update note:', e);
    }

    return NextResponse.json({
      success: true,
      message: `User role updated to ${newRole === 'user' ? 'Merchant' : 'Admin'}.`,
    });
  } catch (error: any) {
    console.error('Update user error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Failed to update user' }, { status: 500 });
  }
}

async function broadcastRealtimeLogout(
  supabase: any,
  userId: string,
  reason: 'account_deleted' | 'account_blocked' = 'account_deleted'
): Promise<void> {
  const chan = supabase.channel(`khatapro_realtime_${userId}`);
  try {
    await chan.httpSend('khatapro_session_event', {
      userId,
      originDeviceId: reason === 'account_blocked' ? 'admin_block_user' : 'admin_delete_user',
      action: 'logout_all',
      reason,
      timestamp: Date.now(),
    });
  } catch (err) {
    console.warn('Realtime logout httpSend warning:', err);
  } finally {
    try {
      await supabase.removeChannel(chan);
    } catch {}
  }
}

// DELETE /api/admin/users - Remove user, all database data, and force instant realtime sign-out
export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, message: 'User ID is required' }, { status: 400 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase' }, { status: 500 });
    }

    const isAdmin = await verifyAdminCaller(req, supabase);
    if (!isAdmin) {
      return NextResponse.json({ success: false, message: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const callerId =
      req.cookies.get('skp_auth_session')?.value ||
      req.headers.get('x-auth-session') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (callerId && callerId === userId) {
      return NextResponse.json({ success: false, message: 'You cannot delete your own active admin account.' }, { status: 400 });
    }

    // Read target user's phone & email before deleting so we can un-verify them in other merchants' Khata/CRM
    const { data: targetProfile } = await supabase
      .from('profiles')
      .select('phone, email')
      .eq('id', userId)
      .maybeSingle();

    // 1. Send instant realtime sign-out broadcast to all active devices/tabs of this user BEFORE wiping
    await broadcastRealtimeLogout(supabase, userId);

    // 2. Delete all user-scoped records across every database table
    const userIdTables = [
      'transactions',
      'customers',
      'invoices',
      'products',
      'expenses',
      'savings_goals',
      'payment_reminders',
      'documents',
      'notes',
      'tasks',
      'passwords',
      'authenticators',
      'customer_drive_files',
      'customer_drive_folders',
      'google_drive_backups',
      'google_drive_tokens',
      'user_devices',
      'system_settings',
    ];

    for (const table of userIdTables) {
      try {
        await supabase.from(table).delete().eq('user_id', userId);
      } catch (e) {
        console.warn(`Cleanup skip for table ${table}:`, e);
      }
    }

    // 3. Preserve other merchants' ledgers & transactions, ONLY remove Verified Merchant badge
    try {
      const targetPhone = String(targetProfile?.phone || '').replace(/\D/g, '').slice(-10);
      const targetEmail = String(targetProfile?.email || '').toLowerCase().trim();

      const { data: merchantCusts } = await supabase
        .from('customers')
        .select('id, user_id, phone, email, notes, category')
        .neq('user_id', userId);

      for (const mc of merchantCusts || []) {
        const mcPhone = String(mc.phone || '').replace(/\D/g, '').slice(-10);
        const mcEmail = String(mc.email || '').toLowerCase().trim();
        const isMatch =
          mc.id === `peer_cust_${userId}` ||
          (targetPhone && mcPhone && targetPhone === mcPhone) ||
          (targetEmail && mcEmail && targetEmail === mcEmail);

        if (isMatch && mc.category === 'Merchant') {
          const cleanNotes = String(mc.notes || '')
            .replace(/Verified Peer Merchant \(P2P Connected\)/gi, '')
            .replace(/Verified Merchant/gi, '')
            .trim();
          await supabase
            .from('customers')
            .update({ category: 'Regular', notes: cleanNotes, updated_at: new Date().toISOString() })
            .eq('id', mc.id)
            .eq('user_id', mc.user_id);
        }
      }
    } catch {}

    // 4. Clean up Supabase Storage files uploaded by this user (including subfolders)
    try {
      const safeUid = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_');
      const prefixes = Array.from(new Set([userId, safeUid]));
      for (const prefix of prefixes) {
        const { data: entries } = await supabase.storage.from('khatapro-media').list(prefix, { limit: 1000 });
        if (entries && entries.length > 0) {
          const toRemove: string[] = [];
          for (const entry of entries) {
            if (entry.id) {
              toRemove.push(`${prefix}/${entry.name}`);
            } else {
              const { data: subFiles } = await supabase.storage.from('khatapro-media').list(`${prefix}/${entry.name}`, { limit: 1000 });
              (subFiles || []).forEach((sf: any) => {
                if (sf.name) toRemove.push(`${prefix}/${entry.name}/${sf.name}`);
              });
            }
          }
          if (toRemove.length > 0) {
            await supabase.storage.from('khatapro-media').remove(toRemove);
          }
        }
      }
    } catch {}

    // 5. Delete profile tables
    for (const profTable of ['profiles', 'user_profiles', 'users']) {
      try {
        await supabase.from(profTable).delete().eq('id', userId);
      } catch {}
    }

    // 6. Delete from Supabase Auth
    try {
      await supabase.auth.admin.deleteUser(userId);
    } catch (e) {
      console.warn('Auth user deletion note:', e);
    }

    return NextResponse.json({
      success: true,
      message: 'User, all database data, and active sessions removed completely.',
    });
  } catch (error: any) {
    console.error('Delete user error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Failed to delete user' }, { status: 500 });
  }
}
