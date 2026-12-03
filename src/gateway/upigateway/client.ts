import type { NextRequest } from 'next/server';
import type {
  CheckOrderStatusApiResponse,
  CheckOrderStatusInput,
  CreateOrderApiResponse,
  CreateOrderInput,
  UpigatewayWebhookPayload,
} from './types';

const UPIGATEWAY_CREATE_ORDER_URL = 'https://api.ekqr.in/api/create_order';
const UPIGATEWAY_CHECK_STATUS_URL = 'https://api.ekqr.in/api/check_order_status';

/**
 * Formats a Date into DD-MM-YYYY in IST (Asia/Kolkata) matching upigateway.com PHP `date("d-m-Y")`.
 */
export function formatTxnDateIST(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);

  const day = parts.find((p) => p.type === 'day')?.value || '01';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  return `${day}-${month}-${year}`;
}

export async function createOrder(params: CreateOrderInput): Promise<CreateOrderApiResponse> {
  const res = await fetch(UPIGATEWAY_CREATE_ORDER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: params.key,
      client_txn_id: params.client_txn_id,
      amount: params.amount,
      p_info: params.p_info,
      customer_name: params.customer_name,
      customer_email: params.customer_email,
      customer_mobile: params.customer_mobile,
      redirect_url: params.redirect_url,
      udf1: params.udf1 ?? '',
      udf2: params.udf2 ?? '',
      udf3: params.udf3 ?? '',
    }),
  });

  const text = await res.text();
  try {
    return JSON.parse(text) as CreateOrderApiResponse;
  } catch {
    return {
      status: false,
      msg: `Invalid response from upigateway.com (${res.status}): ${text.slice(0, 200)}`,
    };
  }
}

export async function checkOrderStatus(params: CheckOrderStatusInput): Promise<CheckOrderStatusApiResponse> {
  const res = await fetch(UPIGATEWAY_CHECK_STATUS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: params.key,
      client_txn_id: params.client_txn_id,
      txn_date: params.txn_date || formatTxnDateIST(),
    }),
  });

  const text = await res.text();
  try {
    return JSON.parse(text) as CheckOrderStatusApiResponse;
  } catch {
    return {
      status: false,
      msg: `Invalid status response from upigateway.com (${res.status}): ${text.slice(0, 200)}`,
    };
  }
}

/**
 * Parses incoming webhook payloads from upigateway.com (`callback.php` POST fields).
 * Supports application/x-www-form-urlencoded, multipart/form-data, and application/json.
 */
export async function parseWebhookPayload(req: NextRequest | Request): Promise<Partial<UpigatewayWebhookPayload>> {
  const contentType = (req.headers.get('content-type') || '').toLowerCase();

  try {
    if (contentType.includes('application/json')) {
      const json = await req.json();
      return normalizeWebhookRecord(json);
    }

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      const record: Record<string, string> = {};
      form.forEach((value, key) => {
        if (typeof value === 'string') record[key] = value;
      });
      return normalizeWebhookRecord(record);
    }

    const rawText = await req.text();
    if (!rawText.trim()) return {};

    if (rawText.trim().startsWith('{')) {
      return normalizeWebhookRecord(JSON.parse(rawText));
    }

    const params = new URLSearchParams(rawText);
    const record: Record<string, string> = {};
    params.forEach((value, key) => {
      record[key] = value;
    });
    return normalizeWebhookRecord(record);
  } catch {
    return {};
  }
}

function normalizeWebhookRecord(raw: any): Partial<UpigatewayWebhookPayload> {
  if (!raw || typeof raw !== 'object') return {};
  const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v).trim());
  const rawStatus = str(raw.status) || str(raw.txn_status);
  const clientTxnId = str(raw.client_txn_id) || str(raw.order_id);
  const upiTxnId = str(raw.upi_txn_id) || str(raw.utr) || str(raw.bank_ref) || str(raw.txn_id);
  const statusLower = rawStatus?.toLowerCase();
  const normalizedStatus =
    statusLower === 'success' ||
    statusLower === 'completed' ||
    statusLower === 'paid' ||
    statusLower === 'txnsuccess' ||
    statusLower === 'txn_success' ||
    statusLower === 'captured' ||
    statusLower === 'true' ||
    statusLower === '1'
      ? 'success'
      : statusLower === 'failed' ||
          statusLower === 'failure' ||
          statusLower === 'fail' ||
          statusLower === 'cancelled' ||
          statusLower === 'canceled' ||
          statusLower === 'expired' ||
          statusLower === 'rejected' ||
          statusLower === 'false' ||
          statusLower === '0'
        ? 'failure'
        : statusLower;

  return {
    id: str(raw.id) || clientTxnId,
    client_txn_id: clientTxnId,
    customer_vpa: str(raw.customer_vpa) || str(raw.vpa),
    amount: str(raw.amount),
    customer_name: str(raw.customer_name),
    customer_email: str(raw.customer_email),
    customer_mobile: str(raw.customer_mobile),
    p_info: str(raw.p_info),
    upi_txn_id: upiTxnId,
    status: normalizedStatus,
    remark: str(raw.remark),
    udf1: str(raw.udf1) || str(raw.remark1),
    udf2: str(raw.udf2) || str(raw.remark2),
    udf3: str(raw.udf3),
    redirect_url: str(raw.redirect_url),
    txnAt: str(raw.txnAt),
    createdAt: str(raw.createdAt),
  };
}

/**
 * Resolves a merchant's upigateway.com API key from direct input, Supabase system_settings, or env fallback.
 */
export async function resolveMerchantUpigatewayKey(
  supabase: any,
  opts: { key?: string; merchantUserId?: string; customerId?: string }
): Promise<{ apiKey: string; merchantUserId: string }> {
  let apiKey = (opts.key || '').trim();
  let merchantUserId = (opts.merchantUserId || '').trim();

  if (supabase && (!apiKey || !merchantUserId)) {
    try {
      if (!merchantUserId && opts.customerId) {
        const { data: custRow } = await supabase
          .from('customers')
          .select('user_id')
          .eq('id', opts.customerId)
          .maybeSingle();
        if (custRow?.user_id) {
          merchantUserId = String(custRow.user_id).trim();
        }
      }

      if (!apiKey && merchantUserId) {
        const { data: setRow } = await supabase
          .from('system_settings')
          .select('payment_settings')
          .eq('user_id', merchantUserId)
          .maybeSingle();
        const k = setRow?.payment_settings?.upiGatewayKey;
        if (k) apiKey = String(k).trim();
      }

      if (!apiKey) {
        const { data: allRows } = await supabase
          .from('system_settings')
          .select('user_id, payment_settings')
          .not('payment_settings', 'is', null)
          .order('updated_at', { ascending: false })
          .limit(20);
        const matched = (allRows || []).find((r: any) => Boolean(r.payment_settings?.upiGatewayKey));
        if (matched?.payment_settings?.upiGatewayKey) {
          apiKey = String(matched.payment_settings.upiGatewayKey).trim();
          if (!merchantUserId && matched.user_id) {
            merchantUserId = String(matched.user_id).trim();
          }
        }
      }
    } catch {}
  }

  if (!apiKey && process.env.UPIGATEWAY_API_KEY) {
    apiKey = process.env.UPIGATEWAY_API_KEY.trim();
  }

  return { apiKey, merchantUserId };
}
