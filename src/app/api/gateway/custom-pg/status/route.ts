import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { customPg, upigateway } from '@/gateway';

async function handleStatusCheck(params: {
  gatewayUrl?: string;
  key?: string;
  secretKey?: string;
  statusPath?: string;
  authFieldName?: string;
  merchantUserId?: string;
  userId?: string;
  customerId?: string;
  clientTxnId?: string;
  txnDate?: string;
}) {
  const clientTxnId = String(params.clientTxnId || '').trim();
  if (!clientTxnId) {
    return NextResponse.json(
      { success: false, message: 'clientTxnId is required.' },
      { status: 400 }
    );
  }

  const supabase = isSupabaseConfigured() ? getSupabaseAdmin() : null;
  const resolved = await customPg.resolveMerchantCustomPgConfig(supabase, {
    gatewayUrl: params.gatewayUrl,
    key: params.key,
    secretKey: params.secretKey,
    statusPath: params.statusPath,
    authFieldName: params.authFieldName,
    merchantUserId: params.merchantUserId || params.userId,
    customerId: params.customerId,
  });

  if (!resolved.gatewayUrl || !resolved.apiKey) {
    return NextResponse.json(
      { success: false, message: 'Custom PG URL or API Key is not configured.' },
      { status: 400 }
    );
  }

  const txnDate = String(params.txnDate || '').trim() || upigateway.formatTxnDateIST();
  const result = await customPg.checkOrderStatus({
    gatewayUrl: resolved.gatewayUrl,
    apiKey: resolved.apiKey,
    secretKey: resolved.secretKey,
    statusPath: resolved.statusPath,
    authFieldName: resolved.authFieldName,
    client_txn_id: clientTxnId,
    txn_date: txnDate,
  });

  if (!result.success) {
    return NextResponse.json(
      {
        success: false,
        status: 'failure',
        orderStatus: 'failure',
        message: result.message || 'Could not verify order status from Custom PG.',
        raw: result.raw,
      },
      { status: 400 }
    );
  }

  return NextResponse.json({
    success: true,
    status: result.status,
    orderStatus: result.status,
    upi_txn_id: result.upi_txn_id || '',
    customer_vpa: result.customer_vpa || '',
    amount: result.amount || '',
    client_txn_id: result.client_txn_id || clientTxnId,
    data: result.raw?.data || result.raw?.result || result.raw,
    raw: result.raw,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    return await handleStatusCheck({
      gatewayUrl: body.gatewayUrl,
      key: body.key || body.apiKey,
      secretKey: body.secretKey,
      statusPath: body.statusPath,
      authFieldName: body.authFieldName,
      merchantUserId: body.merchantUserId,
      userId: body.userId,
      customerId: body.customerId,
      clientTxnId: body.clientTxnId || body.client_txn_id || body.order_id,
      txnDate: body.txnDate || body.txn_date,
    });
  } catch (error: any) {
    console.error('custom-pg status POST error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Status check failed.' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    return await handleStatusCheck({
      gatewayUrl: sp.get('gatewayUrl') || undefined,
      key: sp.get('key') || sp.get('apiKey') || undefined,
      secretKey: sp.get('secretKey') || undefined,
      statusPath: sp.get('statusPath') || undefined,
      authFieldName: sp.get('authFieldName') || undefined,
      merchantUserId: sp.get('merchantUserId') || undefined,
      userId: sp.get('userId') || undefined,
      customerId: sp.get('customerId') || undefined,
      clientTxnId: sp.get('clientTxnId') || sp.get('client_txn_id') || sp.get('order_id') || undefined,
      txnDate: sp.get('txnDate') || sp.get('txn_date') || undefined,
    });
  } catch (error: any) {
    console.error('custom-pg status GET error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Status check failed.' },
      { status: 500 }
    );
  }
}
