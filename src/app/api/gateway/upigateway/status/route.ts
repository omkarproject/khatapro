import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { upigateway } from '@/gateway';

async function handleStatusCheck(params: {
  key?: string;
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
  const { apiKey } = await upigateway.resolveMerchantUpigatewayKey(supabase, {
    key: params.key,
    merchantUserId: params.merchantUserId || params.userId,
    customerId: params.customerId,
  });

  if (!apiKey) {
    return NextResponse.json(
      { success: false, message: 'upigateway.com API Key is not configured.' },
      { status: 400 }
    );
  }

  const txnDate = String(params.txnDate || '').trim() || upigateway.formatTxnDateIST();
  const result = await upigateway.checkOrderStatus({
    key: apiKey,
    client_txn_id: clientTxnId,
    txn_date: txnDate,
  });

  if (!result.status || !result.data) {
    return NextResponse.json(
      {
        success: false,
        status: 'failure',
        orderStatus: 'failure',
        message: result.msg || 'Could not fetch order status from upigateway.com.',
        raw: result,
      },
      { status: 400 }
    );
  }

  const normalizedStatus = String(result.data.status || 'created').toLowerCase();

  return NextResponse.json({
    success: true,
    status: normalizedStatus,
    orderStatus: normalizedStatus,
    upi_txn_id: result.data.upi_txn_id || '',
    customer_vpa: result.data.customer_vpa || '',
    amount: result.data.amount || '',
    client_txn_id: result.data.client_txn_id || clientTxnId,
    data: result.data,
    raw: result,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    return await handleStatusCheck({
      key: body.key,
      merchantUserId: body.merchantUserId,
      userId: body.userId,
      customerId: body.customerId,
      clientTxnId: body.clientTxnId || body.client_txn_id,
      txnDate: body.txnDate || body.txn_date,
    });
  } catch (error: any) {
    console.error('upigateway status POST error:', error);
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
      key: sp.get('key') || undefined,
      merchantUserId: sp.get('merchantUserId') || undefined,
      userId: sp.get('userId') || undefined,
      customerId: sp.get('customerId') || undefined,
      clientTxnId: sp.get('clientTxnId') || sp.get('client_txn_id') || undefined,
      txnDate: sp.get('txnDate') || sp.get('txn_date') || undefined,
    });
  } catch (error: any) {
    console.error('upigateway status GET error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Status check failed.' },
      { status: 500 }
    );
  }
}
