import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { upigateway } from '@/gateway';

function parseUdfContext(udf1?: string, udf2?: string, udf3?: string): {
  merchantUserId: string;
  customerId: string;
  invoiceId: string;
} {
  let merchantUserId = '';
  let customerId = '';
  let invoiceId = '';

  const u1 = String(udf1 || '').trim();
  if (u1.startsWith('{')) {
    try {
      const parsed = JSON.parse(u1);
      if (parsed.merchantUserId || parsed.userId) merchantUserId = String(parsed.merchantUserId || parsed.userId);
      if (parsed.customerId) customerId = String(parsed.customerId);
      if (parsed.invoiceId) invoiceId = String(parsed.invoiceId);
    } catch {}
  } else if (u1.includes('|')) {
    const [m, c, inv] = u1.split('|');
    merchantUserId = (m || '').trim();
    customerId = (c || '').trim();
    invoiceId = (inv || '').trim();
  } else if (u1) {
    merchantUserId = u1;
  }

  if (!customerId && udf2 && udf2 !== 'extradata') {
    customerId = String(udf2).trim();
  }
  if (!invoiceId && udf3 && udf3 !== 'extradata') {
    invoiceId = String(udf3).trim();
  }

  return { merchantUserId, customerId, invoiceId };
}

export async function handleUpigatewayWebhookGet() {
  return NextResponse.json({
    ok: true,
    endpoint: '/api/webhook/upi-payment',
    provider: 'upigateway.com',
  });
}

export async function handleUpigatewayWebhookPost(req: NextRequest) {
  try {
    const payload = await upigateway.parseWebhookPayload(req);
    const id = payload.id || '';
    const clientTxnId = payload.client_txn_id || '';
    const status = (payload.status || '').toLowerCase();

    if (!id || !clientTxnId || !status) {
      return NextResponse.json(
        { ok: false, message: 'Missing required upigateway callback fields (id, client_txn_id, status).' },
        { status: 400 }
      );
    }

    if (status !== 'success') {
      return NextResponse.json({
        ok: true,
        received: true,
        status,
        client_txn_id: clientTxnId,
        message: status === 'failure' ? 'Transaction Failed' : `Transaction status: ${status}`,
      });
    }

    const { merchantUserId: udfMerchantId, customerId, invoiceId } = parseUdfContext(
      payload.udf1,
      payload.udf2,
      payload.udf3
    );

    const numAmount = parseFloat(payload.amount || '0');
    const supabase = isSupabaseConfigured() ? getSupabaseAdmin() : null;

    if (supabase && numAmount > 0 && (udfMerchantId || customerId)) {
      let merchantUserId = udfMerchantId;
      let resolvedCustomerName = payload.customer_name || 'Customer';

      if (customerId) {
        const { data: custRow } = await supabase
          .from('customers')
          .select('id, user_id, name, outstanding_balance')
          .eq('id', customerId)
          .maybeSingle();

        if (custRow) {
          if (!merchantUserId && custRow.user_id) merchantUserId = custRow.user_id;
          if (custRow.name) resolvedCustomerName = custRow.name;
        }
      }

      if (merchantUserId) {
        // Optional server-to-server verification when merchant API key is stored
        const { apiKey } = await upigateway.resolveMerchantUpigatewayKey(supabase, {
          merchantUserId,
          customerId,
        });
        if (apiKey) {
          try {
            const verifyRes = await upigateway.checkOrderStatus({
              key: apiKey,
              client_txn_id: clientTxnId,
              txn_date: upigateway.formatTxnDateIST(),
            });
            if (verifyRes.status && verifyRes.data && String(verifyRes.data.status).toLowerCase() !== 'success') {
              return NextResponse.json({
                ok: false,
                received: true,
                status: verifyRes.data.status,
                message: 'Webhook status did not verify as success on upigateway.com.',
              }, { status: 400 });
            }
          } catch {}
        }

        const refNo = payload.upi_txn_id || clientTxnId;
        const txnId = `txn_upigw_${clientTxnId}`;
        const nowIso = new Date().toISOString();

        // Idempotency check
        const { data: existingTxns } = await supabase
          .from('transactions')
          .select('id')
          .eq('user_id', merchantUserId)
          .or(`id.eq.${txnId},reference_no.eq.${refNo}`)
          .limit(1);

        if (!existingTxns || existingTxns.length === 0) {
          const noteText = `Paid via upigateway.com${payload.customer_vpa ? ` (${payload.customer_vpa})` : ''} | UTR: ${refNo}`;
          await supabase.from('transactions').upsert({
            id: txnId,
            user_id: merchantUserId,
            customer_id: customerId || '',
            customer_name: resolvedCustomerName,
            type: 'collection',
            amount: numAmount,
            date: nowIso.split('T')[0],
            payment_mode: 'upi',
            category: 'UPI Payment (upigateway.com)',
            reference_no: refNo,
            note: noteText,
            status: 'completed',
            created_by: 'upigateway.com Webhook',
            created_at: nowIso,
            updated_at: nowIso,
          }, { onConflict: 'id' });

          if (customerId) {
            const { data: custRow } = await supabase
              .from('customers')
              .select('outstanding_balance')
              .eq('id', customerId)
              .eq('user_id', merchantUserId)
              .maybeSingle();

            if (custRow) {
              const newBal = Math.max(0, Number(custRow.outstanding_balance || 0) - numAmount);
              await supabase
                .from('customers')
                .update({
                  outstanding_balance: newBal,
                  last_transaction_date: nowIso.split('T')[0],
                  updated_at: nowIso,
                })
                .eq('id', customerId)
                .eq('user_id', merchantUserId);
            }
          }

          if (invoiceId) {
            const { data: invRow } = await supabase
              .from('invoices')
              .select('id, total, paid_amount, status')
              .eq('user_id', merchantUserId)
              .or(`id.eq.${invoiceId},invoice_number.eq.${invoiceId}`)
              .maybeSingle();

            if (invRow) {
              const newPaid = Number(invRow.paid_amount || 0) + numAmount;
              const isFullyPaid = newPaid >= Number(invRow.total || 0);
              await supabase
                .from('invoices')
                .update({
                  paid_amount: newPaid,
                  status: isFullyPaid ? 'paid' : 'partial',
                  payment_date: nowIso.split('T')[0],
                  payment_method: 'upi',
                  updated_at: nowIso,
                })
                .eq('id', invRow.id)
                .eq('user_id', merchantUserId);
            }
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      received: true,
      id,
      client_txn_id: clientTxnId,
      upi_txn_id: payload.upi_txn_id || '',
      status: 'success',
      message: 'Transaction Successful',
    });
  } catch (error: any) {
    console.error('upigateway webhook error:', error);
    return NextResponse.json(
      { ok: false, message: error?.message || 'Webhook processing error' },
      { status: 500 }
    );
  }
}
