import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { getBaseUrl } from '@/lib/domain';
import { customPg } from '@/gateway';

function sanitizeMobile(raw?: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return '9999999999';
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      gatewayUrl,
      key,
      apiKey: bodyApiKey,
      secretKey,
      createOrderPath,
      statusPath,
      authFieldName,
      merchantUserId,
      userId,
      customerId,
      amount,
      customerName,
      customerEmail,
      customerMobile,
      customerPhone,
      pInfo,
      redirectUrl,
      clientTxnId,
      udf1,
      udf2,
      udf3,
    } = body;

    const numAmount = parseFloat(String(amount ?? '0'));
    if (isNaN(numAmount) || numAmount <= 0) {
      return NextResponse.json(
        { success: false, message: 'Valid positive amount is required.' },
        { status: 400 }
      );
    }

    const supabase = isSupabaseConfigured() ? getSupabaseAdmin() : null;
    const resolved = await customPg.resolveMerchantCustomPgConfig(supabase, {
      gatewayUrl,
      key: key || bodyApiKey,
      secretKey,
      createOrderPath,
      statusPath,
      authFieldName,
      merchantUserId: merchantUserId || userId,
      customerId,
    });

    if (!resolved.gatewayUrl) {
      return NextResponse.json(
        {
          success: false,
          message: 'Custom PG Website / API URL is not configured. Please enter it in Settings → UPI Payment Gateway.',
        },
        { status: 400 }
      );
    }

    if (!resolved.apiKey) {
      return NextResponse.json(
        {
          success: false,
          message: 'Custom PG API Key / Token is not configured. Please enter it in Settings → UPI Payment Gateway.',
        },
        { status: 400 }
      );
    }

    const origin = req.nextUrl?.origin || getBaseUrl();
    const finalClientTxnId =
      String(clientTxnId || '').trim() ||
      `SKP_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

    const finalRedirectUrl =
      String(redirectUrl || '').trim() ||
      `${origin}/pay`;

    const finalCustomerName = String(customerName || '').trim() || 'Customer';
    const rawEmail = String(customerEmail || '').trim();
    const finalCustomerEmail =
      rawEmail && rawEmail.includes('@') ? rawEmail : 'customer@smartkhata.in';
    const finalCustomerMobile = sanitizeMobile(customerMobile || customerPhone);
    const finalPInfo = String(pInfo || '').trim() || 'SmartKhata Payment';

    const result = await customPg.createOrder({
      gatewayUrl: resolved.gatewayUrl,
      apiKey: resolved.apiKey,
      secretKey: resolved.secretKey,
      createOrderPath: resolved.createOrderPath,
      statusPath: resolved.statusPath,
      authFieldName: resolved.authFieldName,
      client_txn_id: finalClientTxnId,
      amount: String(Number.isInteger(numAmount) ? numAmount : numAmount.toFixed(2)),
      p_info: finalPInfo,
      customer_name: finalCustomerName,
      customer_email: finalCustomerEmail,
      customer_mobile: finalCustomerMobile,
      redirect_url: finalRedirectUrl,
      udf1: udf1 !== undefined ? String(udf1) : '',
      udf2: udf2 !== undefined ? String(udf2) : '',
      udf3: udf3 !== undefined ? String(udf3) : '',
    });

    if (!result.success || !result.paymentUrl) {
      return NextResponse.json(
        {
          success: false,
          message: result.message || 'Custom PG rejected order creation.',
          raw: result.raw,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      clientTxnId: finalClientTxnId,
      orderId: result.orderId || finalClientTxnId,
      paymentUrl: result.paymentUrl,
      raw: result.raw,
    });
  } catch (error: any) {
    console.error('custom-pg create-order error:', error);
    return NextResponse.json(
      { success: false, message: error?.message || 'Failed to create Custom PG order.' },
      { status: 500 }
    );
  }
}
