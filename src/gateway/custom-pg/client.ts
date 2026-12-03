import { formatTxnDateIST } from '../upigateway/client';
import type {
  CustomPgCreateOrderInput,
  CustomPgCreateOrderResult,
  CustomPgStatusInput,
  CustomPgStatusResult,
  CustomPgTxnStatus,
} from './types';

export function normalizeBaseUrl(rawUrl: string): string {
  let clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) {
    clean = `https://${clean}`;
  }
  return clean.replace(/\/+$/, '');
}

function normalizePath(path?: string): string {
  const clean = String(path || '').trim();
  if (!clean) return '';
  return clean.startsWith('/') ? clean : `/${clean}`;
}

export function normalizeCustomPgStatus(rawStatus: unknown): CustomPgTxnStatus {
  const s = String(rawStatus || '').trim().toLowerCase();
  if (
    s === 'success' ||
    s === 'completed' ||
    s === 'paid' ||
    s === 'txnsuccess' ||
    s === 'txn_success' ||
    s === 'captured' ||
    s === 'true' ||
    s === '1'
  ) {
    return 'success';
  }
  if (
    s === 'failure' ||
    s === 'failed' ||
    s === 'fail' ||
    s === 'cancelled' ||
    s === 'canceled' ||
    s === 'expired' ||
    s === 'rejected' ||
    s === 'false' ||
    s === '0'
  ) {
    return 'failure';
  }
  if (s === 'scanning' || s === 'pending' || s === 'processing') {
    return 'scanning';
  }
  return 'created';
}

function extractPaymentUrl(json: any): string {
  if (!json || typeof json !== 'object') return '';
  return String(
    json.data?.payment_url ||
      json.result?.payment_url ||
      json.payment_url ||
      json.data?.paymentUrl ||
      json.result?.paymentUrl ||
      json.paymentUrl ||
      json.data?.url ||
      json.result?.url ||
      ''
  ).trim();
}

function isTruthyStatus(json: any): boolean {
  if (!json || typeof json !== 'object') return false;
  return (
    json.status === true ||
    json.success === true ||
    String(json.status || '').toLowerCase() === 'true' ||
    String(json.status || '').toLowerCase() === 'success'
  );
}

async function postJson(url: string, body: Record<string, any>): Promise<{ ok: boolean; status: number; json: any; text: string }> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  try {
    return { ok: res.ok, status: res.status, json: JSON.parse(text), text };
  } catch {
    return { ok: res.ok, status: res.status, json: null, text };
  }
}

async function postForm(url: string, body: Record<string, any>): Promise<{ ok: boolean; status: number; json: any; text: string }> {
  const form = new URLSearchParams();
  Object.entries(body).forEach(([k, v]) => {
    if (v !== undefined && v !== null) form.set(k, String(v));
  });
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const text = await res.text();
  try {
    return { ok: res.ok, status: res.status, json: JSON.parse(text), text };
  } catch {
    return { ok: res.ok, status: res.status, json: null, text };
  }
}

export async function createOrder(params: CustomPgCreateOrderInput): Promise<CustomPgCreateOrderResult> {
  const baseOrFull = normalizeBaseUrl(params.gatewayUrl);
  if (!baseOrFull) {
    return { success: false, message: 'Custom PG Gateway URL is required.' };
  }

  const authField = String(params.authFieldName || '').trim();
  const ekqrPayload: Record<string, any> = {
    ...(authField ? { [authField]: params.apiKey } : {}),
    key: params.apiKey,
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
  };

  const panelPayload: Record<string, any> = {
    ...(authField ? { [authField]: params.apiKey } : {}),
    user_token: params.apiKey,
    api_key: params.apiKey,
    key: params.apiKey,
    order_id: params.client_txn_id,
    client_txn_id: params.client_txn_id,
    amount: params.amount,
    p_info: params.p_info,
    customer_mobile: params.customer_mobile,
    customer_name: params.customer_name,
    customer_email: params.customer_email,
    redirect_url: params.redirect_url,
    remark1: params.udf1 ?? '',
    remark2: params.udf2 ?? '',
  };

  const knownEndPaths = ['/api/create_order', '/api/create-order', '/api/pay', '/api/v1/create-order'];
  const hasExplicitEndpoint = knownEndPaths.some((p) => baseOrFull.toLowerCase().endsWith(p));
  const customPath = normalizePath(params.createOrderPath);

  const attempts: Array<{ url: string; mode: 'json' | 'form'; payload: Record<string, any> }> = [];

  if (customPath) {
    const targetUrl = `${baseOrFull}${customPath}`;
    attempts.push({ url: targetUrl, mode: 'json', payload: { ...panelPayload, ...ekqrPayload } });
    attempts.push({ url: targetUrl, mode: 'form', payload: panelPayload });
  } else if (hasExplicitEndpoint) {
    attempts.push({ url: baseOrFull, mode: 'json', payload: { ...panelPayload, ...ekqrPayload } });
    attempts.push({ url: baseOrFull, mode: 'form', payload: panelPayload });
  } else {
    attempts.push({ url: `${baseOrFull}/api/create_order`, mode: 'json', payload: ekqrPayload });
    attempts.push({ url: `${baseOrFull}/api/create-order`, mode: 'form', payload: panelPayload });
    attempts.push({ url: `${baseOrFull}/api/create-order`, mode: 'json', payload: panelPayload });
    attempts.push({ url: `${baseOrFull}/api/pay`, mode: 'form', payload: panelPayload });
    attempts.push({ url: `${baseOrFull}/api/v1/create-order`, mode: 'json', payload: panelPayload });
  }

  let lastMessage = 'Custom PG rejected order creation.';
  let lastRaw: any = null;

  for (const attempt of attempts) {
    try {
      const res =
        attempt.mode === 'json'
          ? await postJson(attempt.url, attempt.payload)
          : await postForm(attempt.url, attempt.payload);

      lastRaw = res.json || res.text;
      const paymentUrl = extractPaymentUrl(res.json);
      if (paymentUrl && (isTruthyStatus(res.json) || res.ok)) {
        return {
          success: true,
          orderId: String(res.json?.data?.order_id || res.json?.result?.orderId || params.client_txn_id),
          paymentUrl,
          raw: res.json,
        };
      }

      if (res.json?.msg || res.json?.message) {
        lastMessage = String(res.json.msg || res.json.message);
        // If gateway explicitly responded with an auth/validation error (not 404/405), don't mask it
        if (res.status !== 404 && res.status !== 405 && res.status !== 415) {
          // Continue only if it's a 404/405/415 or non-JSON; for explicit API key error, break after trying form/json on same endpoint
          if (lastMessage.toLowerCase().includes('key') || lastMessage.toLowerCase().includes('token')) {
            break;
          }
        }
      }
    } catch (err: any) {
      lastMessage = err?.message || lastMessage;
    }
  }

  return {
    success: false,
    message: lastMessage,
    raw: lastRaw,
  };
}

export async function checkOrderStatus(params: CustomPgStatusInput): Promise<CustomPgStatusResult> {
  const baseOrFull = normalizeBaseUrl(params.gatewayUrl);
  if (!baseOrFull) {
    return { success: false, status: 'failure', message: 'Custom PG Gateway URL is required.' };
  }

  const txnDate = String(params.txn_date || '').trim() || formatTxnDateIST();
  const authField = String(params.authFieldName || '').trim();

  const ekqrStatusPayload: Record<string, any> = {
    ...(authField ? { [authField]: params.apiKey } : {}),
    key: params.apiKey,
    client_txn_id: params.client_txn_id,
    txn_date: txnDate,
  };

  const panelStatusPayload: Record<string, any> = {
    ...(authField ? { [authField]: params.apiKey } : {}),
    user_token: params.apiKey,
    api_key: params.apiKey,
    key: params.apiKey,
    order_id: params.client_txn_id,
    client_txn_id: params.client_txn_id,
    txn_date: txnDate,
  };

  const baseRoot = baseOrFull.replace(/\/api\/(create_order|create-order|pay|v1\/create-order)$/i, '');
  const customStatusPath = normalizePath(params.statusPath);

  const attempts: Array<{ url: string; mode: 'json' | 'form'; payload: Record<string, any> }> = [];
  if (customStatusPath) {
    const targetUrl = `${baseRoot}${customStatusPath}`;
    attempts.push({ url: targetUrl, mode: 'json', payload: { ...panelStatusPayload, ...ekqrStatusPayload } });
    attempts.push({ url: targetUrl, mode: 'form', payload: panelStatusPayload });
  } else {
    attempts.push({ url: `${baseRoot}/api/check_order_status`, mode: 'json', payload: ekqrStatusPayload });
    attempts.push({ url: `${baseRoot}/api/check-order-status`, mode: 'form', payload: panelStatusPayload });
    attempts.push({ url: `${baseRoot}/api/check-order-status`, mode: 'json', payload: panelStatusPayload });
    attempts.push({ url: `${baseRoot}/api/v1/check-order-status`, mode: 'json', payload: panelStatusPayload });
  }

  let lastMessage = 'Could not verify order status from Custom PG.';
  let lastRaw: any = null;

  for (const attempt of attempts) {
    try {
      const res =
        attempt.mode === 'json'
          ? await postJson(attempt.url, attempt.payload)
          : await postForm(attempt.url, attempt.payload);

      lastRaw = res.json || res.text;
      const dataObj = res.json?.data || res.json?.result || (isTruthyStatus(res.json) ? res.json : null);
      if (dataObj && typeof dataObj === 'object' && (dataObj.status || dataObj.txn_status || isTruthyStatus(res.json))) {
        const normalized = normalizeCustomPgStatus(dataObj.status || dataObj.txn_status || res.json?.status);
        return {
          success: true,
          status: normalized,
          upi_txn_id: String(dataObj.upi_txn_id || dataObj.utr || dataObj.bank_ref || dataObj.txn_id || ''),
          customer_vpa: String(dataObj.customer_vpa || dataObj.vpa || ''),
          amount: String(dataObj.amount || ''),
          client_txn_id: String(dataObj.client_txn_id || dataObj.order_id || params.client_txn_id),
          raw: res.json,
        };
      }
      if (res.json?.msg || res.json?.message) {
        lastMessage = String(res.json.msg || res.json.message);
      }
    } catch (err: any) {
      lastMessage = err?.message || lastMessage;
    }
  }

  return {
    success: false,
    status: 'failure',
    message: lastMessage,
    raw: lastRaw,
  };
}

export async function resolveMerchantCustomPgConfig(
  supabase: any,
  opts: {
    gatewayUrl?: string;
    key?: string;
    secretKey?: string;
    createOrderPath?: string;
    statusPath?: string;
    authFieldName?: string;
    merchantUserId?: string;
    customerId?: string;
  }
) {
  let gatewayUrl = String(opts.gatewayUrl || '').trim();
  let apiKey = String(opts.key || '').trim();
  let secretKey = String(opts.secretKey || '').trim();
  let createOrderPath = String(opts.createOrderPath || '').trim();
  let statusPath = String(opts.statusPath || '').trim();
  let authFieldName = String(opts.authFieldName || '').trim();
  let merchantUserId = String(opts.merchantUserId || '').trim();

  if (supabase && (!gatewayUrl || !apiKey || !merchantUserId)) {
    try {
      if (!merchantUserId && opts.customerId) {
        const { data: custRow } = await supabase
          .from('customers')
          .select('user_id')
          .eq('id', opts.customerId)
          .maybeSingle();
        if (custRow?.user_id) merchantUserId = String(custRow.user_id).trim();
      }

      const applyPs = (ps: any) => {
        if (!ps) return;
        if (!gatewayUrl && ps.upiGatewayUrl) gatewayUrl = String(ps.upiGatewayUrl).trim();
        if (!apiKey && ps.upiGatewayKey) apiKey = String(ps.upiGatewayKey).trim();
        if (!secretKey && ps.upiGatewaySecret) secretKey = String(ps.upiGatewaySecret).trim();
        if (!createOrderPath && ps.upiGatewayCreatePath) createOrderPath = String(ps.upiGatewayCreatePath).trim();
        if (!statusPath && ps.upiGatewayStatusPath) statusPath = String(ps.upiGatewayStatusPath).trim();
        if (!authFieldName && ps.upiGatewayAuthField) authFieldName = String(ps.upiGatewayAuthField).trim();
      };

      if (merchantUserId) {
        const { data: setRow } = await supabase
          .from('system_settings')
          .select('payment_settings')
          .eq('user_id', merchantUserId)
          .maybeSingle();
        applyPs(setRow?.payment_settings);
      }

      if (!gatewayUrl || !apiKey) {
        const { data: allRows } = await supabase
          .from('system_settings')
          .select('user_id, payment_settings')
          .not('payment_settings', 'is', null)
          .order('updated_at', { ascending: false })
          .limit(20);
        const matched = (allRows || []).find(
          (r: any) => Boolean(r.payment_settings?.upiGatewayUrl && r.payment_settings?.upiGatewayKey)
        );
        if (matched?.payment_settings) {
          applyPs(matched.payment_settings);
          if (!merchantUserId && matched.user_id) merchantUserId = String(matched.user_id).trim();
        }
      }
    } catch {}
  }

  return {
    gatewayUrl,
    apiKey,
    secretKey,
    createOrderPath,
    statusPath,
    authFieldName,
    merchantUserId,
  };
}
