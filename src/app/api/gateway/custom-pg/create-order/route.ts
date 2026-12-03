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
      invoiceId,
      ledgerAmount,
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

    // Persist pending order context in Supabase system_settings.payment_settings.pendingCustomPgOrders
    // so webhookHandler can reconcile even if the gateway strips udf1/remark1
    if (supabase && resolved.merchantUserId) {
      try {
        let finalCustomerId = String(customerId || '').trim();
        let finalInvoiceId = String(invoiceId || '').trim();
        if (typeof udf1 === 'string' && udf1.trim().startsWith('{')) {
          try {
            const parsedUdf = JSON.parse(udf1);
            if (!finalCustomerId && parsedUdf.customerId) finalCustomerId = String(parsedUdf.customerId).trim();
            if (!finalInvoiceId && parsedUdf.invoiceId) finalInvoiceId = String(parsedUdf.invoiceId).trim();
          } catch {}
        }
        if (!finalCustomerId && udf2) finalCustomerId = String(udf2).trim();
        if (!finalInvoiceId && udf3) finalInvoiceId = String(udf3).trim();

        const numLedger = parseFloat(String(ledgerAmount ?? amount ?? '0'));
        const { data: setRow } = await supabase
          .from('system_settings')
          .select('payment_settings')
          .eq('user_id', resolved.merchantUserId)
          .maybeSingle();

        const ps = (setRow?.payment_settings && typeof setRow.payment_settings === 'object') ? setRow.payment_settings : {};
        const existingPending: Record<string, any> =
          ps.pendingCustomPgOrders && typeof ps.pendingCustomPgOrders === 'object' ? { ...ps.pendingCustomPgOrders } : {};

        existingPending[finalClientTxnId] = {
          clientTxnId: finalClientTxnId,
          merchantUserId: resolved.merchantUserId,
          customerId: finalCustomerId,
          invoiceId: finalInvoiceId,
          ledgerAmount: !isNaN(numLedger) && numLedger > 0 ? numLedger : numAmount,
          paidAmount: numAmount,
          createdAt: Date.now(),
        };

        // Keep only the latest 50 pending entries
        const sortedEntries = Object.entries(existingPending)
          .sort((a: any, b: any) => Number(b[1]?.createdAt || 0) - Number(a[1]?.createdAt || 0))
          .slice(0, 50);

        await supabase
          .from('system_settings')
          .update({
            payment_settings: {
              ...ps,
              pendingCustomPgOrders: Object.fromEntries(sortedEntries),
            },
            updated_at: new Date().toISOString(),
          })
          .eq('user_id', resolved.merchantUserId);
      } catch (persistErr) {
        console.warn('Could not persist pendingCustomPgOrders:', persistErr);
      }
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
