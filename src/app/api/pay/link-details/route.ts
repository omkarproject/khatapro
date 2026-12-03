import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    let customerId = (searchParams.get('cid') || '').trim();
    let invoiceId = (searchParams.get('iid') || searchParams.get('invoiceId') || '').trim();
    let merchantUserId = (searchParams.get('uid') || searchParams.get('merchantUserId') || '').trim();
    const tempPayId = (searchParams.get('pid') || '').trim();

    if (!customerId && !invoiceId && !merchantUserId) {
      return NextResponse.json({ error: 'Customer ID, Invoice ID, or Merchant ID required' }, { status: 400 });
    }

    // 1. Check 1-Week Expiration Rule
    // If tempPayId is an epoch seconds timestamp (10 digits) or milliseconds (13 digits)
    if (tempPayId) {
      const pidNum = parseInt(tempPayId, 10);
      if (!isNaN(pidNum) && pidNum > 0) {
        const linkTimeMs = pidNum > 1000000000 && pidNum < 9999999999 ? pidNum * 1000 : pidNum;
        const oneWeekMs = 7 * 24 * 60 * 60 * 1000;
        if (Date.now() - linkTimeMs > oneWeekMs) {
          // Exceeded 1 week: signal frontend to redirect to official login / sign-up page
          return NextResponse.json({
            isExpiredAfter1Week: true,
            redirectUrl: '/login',
            message: 'Payment link expired after 1 week. Redirecting to official login.',
          });
        }
      }
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({
        valid: true,
        customerId,
        invoiceId,
        isLocalOnly: true,
      });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({
        valid: true,
        customerId,
        invoiceId,
        isLocalOnly: true,
      });
    }

    // 2A. If invoiceId is provided (or customerId looks like an invoice ID), look up the invoice in Supabase
    let invoiceRow: any = null;
    if (invoiceId) {
      const { data: invById } = await supabase
        .from('invoices')
        .select('*')
        .or(`id.eq.${invoiceId},invoice_number.eq.${invoiceId}`)
        .limit(1)
        .maybeSingle();
      invoiceRow = invById || null;

      // Fallback: if invoice row hasn't synced yet or was created before schema alignment,
      // reconstruct it from the linked Khata transaction (`txn_inv_<id>`) or reminder (`rem_inv_<id>`).
      if (!invoiceRow) {
        const { data: linkedTxn } = await supabase
          .from('transactions')
          .select('*')
          .eq('id', `txn_inv_${invoiceId}`)
          .limit(1)
          .maybeSingle();

        if (linkedTxn) {
          invoiceRow = {
            id: invoiceId,
            user_id: linkedTxn.user_id,
            invoice_number: linkedTxn.bill_number || invoiceId,
            type: 'sales',
            customer_id: linkedTxn.customer_id || '',
            customer_name: linkedTxn.customer_name || 'Customer',
            customer_phone: '',
            issue_date: linkedTxn.date || linkedTxn.created_at || new Date().toISOString(),
            due_date: linkedTxn.date || linkedTxn.created_at || new Date().toISOString(),
            items: [],
            subtotal: Number(linkedTxn.amount) || 0,
            total: Number(linkedTxn.amount) || 0,
            paid_amount: 0,
            status: 'unpaid',
            notes: linkedTxn.description || '',
            created_at: linkedTxn.created_at || new Date().toISOString(),
          };
        } else {
          const { data: linkedRem } = await supabase
            .from('payment_reminders')
            .select('*')
            .eq('id', `rem_inv_${invoiceId}`)
            .limit(1)
            .maybeSingle();

          if (linkedRem) {
            invoiceRow = {
              id: invoiceId,
              user_id: linkedRem.user_id,
              invoice_number: invoiceId,
              type: 'sales',
              customer_id: linkedRem.customer_id || '',
              customer_name: linkedRem.customer_name || 'Customer',
              customer_phone: linkedRem.customer_phone || '',
              issue_date: linkedRem.created_at || new Date().toISOString(),
              due_date: linkedRem.due_date || new Date().toISOString(),
              items: [],
              subtotal: Number(linkedRem.amount) || 0,
              total: Number(linkedRem.amount) || 0,
              paid_amount: 0,
              status: linkedRem.status === 'paid' ? 'paid' : 'unpaid',
              notes: linkedRem.note || '',
              created_at: linkedRem.created_at || new Date().toISOString(),
            };
          }
        }
      }
    } else if (customerId && customerId.startsWith('inv_')) {
      const { data: invByCid } = await supabase
        .from('invoices')
        .select('*')
        .eq('id', customerId)
        .limit(1)
        .maybeSingle();
      if (invByCid) {
        invoiceRow = invByCid;
        invoiceId = invByCid.id;
        customerId = invByCid.customer_id || '';
      }
    }

    if (invoiceRow) {
      if (!merchantUserId && invoiceRow.user_id) {
        merchantUserId = String(invoiceRow.user_id).trim();
      }
      if (!customerId && invoiceRow.customer_id) {
        customerId = String(invoiceRow.customer_id).trim();
      }
    }

    // 2B. Fetch Customer Details (optional if invoice has inline customer fields)
    let customer: any = null;
    if (customerId) {
      const { data: custData } = await supabase
        .from('customers')
        .select('*')
        .eq('id', customerId)
        .maybeSingle();
      customer = custData || null;
    }

    if (!invoiceRow && !customer && !merchantUserId) {
      return NextResponse.json({
        valid: false,
        error: invoiceId ? 'Invoice record not found' : 'Customer record not found',
      }, { status: 404 });
    }

    if (!merchantUserId && customer?.user_id) {
      merchantUserId = String(customer.user_id).trim();
    }

    // 3. Fetch Merchant System Settings & Profile
    const { data: settingsRow } = await supabase
      .from('system_settings')
      .select('*')
      .eq('user_id', merchantUserId)
      .maybeSingle();

    const { data: profileRow } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', merchantUserId)
      .maybeSingle();

    const paymentSettings = settingsRow?.payment_settings || {};
    const enabledGateways = paymentSettings.enabledGateways || {};
    let activeGateway = paymentSettings.collectionMode || 'cashfree';
    if (
      activeGateway === 'upi_gateway' ||
      (enabledGateways.upi_gateway === true && !enabledGateways[activeGateway])
    ) {
      activeGateway = 'upi_gateway';
    } else if (enabledGateways.upi_gateway === true && !paymentSettings.collectionMode) {
      activeGateway = 'upi_gateway';
    }
    const businessName =
      settingsRow?.business_name ||
      profileRow?.business_name ||
      profileRow?.name ||
      'SmartKhata Merchant';
    const officialPhone = settingsRow?.business_phone || profileRow?.phone || '';
    const upiId = paymentSettings.upiId || '';

    // 4. Check if this link was already paid
    if (tempPayId && customerId) {
      const pidNum = parseInt(tempPayId, 10);
      if (!isNaN(pidNum) && pidNum > 0) {
        const tokenTimeMs = pidNum > 1000000000 && pidNum < 9999999999 ? pidNum * 1000 : pidNum;
        const tokenIso = new Date(tokenTimeMs).toISOString();

        const { data: txns } = await supabase
          .from('transactions')
          .select('*')
          .eq('customer_id', customerId)
          .eq('type', 'got')
          .gte('created_at', tokenIso)
          .order('created_at', { ascending: false })
          .limit(5);

        if (txns && txns.length > 0) {
          const match = txns.find((t: any) => {
            const rawAtt = JSON.stringify(t.attachments || '');
            if (rawAtt.includes(tempPayId)) return true;
            if (rawAtt.includes('online_payment') || rawAtt.includes('__sk_meta')) return true;
            return false;
          });
          if (match) {
          let receiptImgUrl = '';
          if (Array.isArray(match.attachments)) {
            for (const att of match.attachments) {
              try {
                const parsed = JSON.parse(att);
                if (parsed.url && !parsed.__sk_meta) {
                  receiptImgUrl = parsed.url;
                  break;
                }
              } catch {}
            }
          }

          let receiptNo = '';
          if (Array.isArray(match.attachments)) {
            for (const att of match.attachments) {
              try {
                const parsed = JSON.parse(att);
                if (parsed.__sk_meta && parsed.receiptNo) {
                  receiptNo = parsed.receiptNo;
                  break;
                }
              } catch {}
            }
          }
          if (!receiptNo) {
            const yr = new Date(match.created_at || match.date).getFullYear() || new Date().getFullYear();
            const refPart = (match.bill_number || match.id).slice(-6);
            receiptNo = `SKP-REC-${yr}-${refPart}`;
          }

          // If payment was completed more than 5 minutes ago, link is permanently expired/destroyed
          const txnTime = new Date(match.created_at || match.date).getTime();
          const elapsedMs = Date.now() - txnTime;
          if (elapsedMs > 5 * 60 * 1000) {
            return NextResponse.json({
              isExpiredAfter1Week: true,
              redirectUrl: '/',
            });
          }

          return NextResponse.json({
            isPaid: true,
            receipt: {
              receiptNo: receiptNo,
              amount: Number(match.amount),
              payeeName: match.created_by || businessName,
              payeeUpi: upiId,
              customerName: customer?.name || invoiceRow?.customer_name || 'Customer',
              customerPhone: customer?.phone || invoiceRow?.customer_phone || '',
              customerEmail: customer?.email || '',
              dateTime: new Date(match.created_at || match.date).toLocaleString('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short',
              }),
              paymentMode: match.payment_mode ? match.payment_mode.toUpperCase() : 'ONLINE GATEWAY',
              referenceNo: match.bill_number || match.id,
              receiptDataUrl: receiptImgUrl || undefined,
              isRealSettlement: true,
            },
          });
        }
      }
    }
  }

    const mappedInvoice = invoiceRow
      ? {
          id: invoiceRow.id,
          invoiceNumber: invoiceRow.invoice_number || invoiceRow.id,
          type: invoiceRow.type || 'sales',
          customerId: invoiceRow.customer_id || customerId || '',
          customerName: invoiceRow.customer_name || customer?.name || 'Customer',
          customerPhone: invoiceRow.customer_phone || customer?.phone || '',
          customerEmail: customer?.email || '',
          customerAddress: invoiceRow.customer_address || customer?.address || '',
          customerGst: invoiceRow.customer_gst || '',
          date: invoiceRow.invoice_date || invoiceRow.created_at || '',
          issueDate: invoiceRow.invoice_date || invoiceRow.created_at || '',
          dueDate: invoiceRow.due_date || invoiceRow.invoice_date || '',
          items: Array.isArray(invoiceRow.items) ? invoiceRow.items : [],
          subtotal: Number(invoiceRow.subtotal) || Number(invoiceRow.total) || 0,
          discountAmount: Number(invoiceRow.discount_amount) || 0,
          taxAmount: Number(invoiceRow.tax_amount) || 0,
          total: Number(invoiceRow.total) || 0,
          paidAmount: Number(invoiceRow.paid_amount) || 0,
          status: invoiceRow.payment_status || invoiceRow.status || 'unpaid',
          notes: invoiceRow.notes || '',
          userId: invoiceRow.user_id || merchantUserId,
        }
      : null;

    let computedCustomerDue = customer ? Number(customer.outstanding_balance) || 0 : 0;
    if (customer && computedCustomerDue <= 0) {
      try {
        const { data: allCustTxns } = await supabase
          .from('transactions')
          .select('type, amount')
          .eq('customer_id', customer.id);
        if (allCustTxns && allCustTxns.length > 0) {
          let giveSum = 0;
          let gotSum = 0;
          for (const row of allCustTxns) {
            const t = String(row.type || '').toLowerCase();
            const amt = Number(row.amount) || 0;
            if (t === 'give' || t === 'gave' || t === 'credit') giveSum += amt;
            else if (t === 'got' || t === 'debit') gotSum += amt;
          }
          const netDue = Math.round((giveSum - gotSum) * 100) / 100;
          if (netDue > 0) computedCustomerDue = netDue;
        }
      } catch {}
    }

    return NextResponse.json({
      valid: true,
      customer: {
        id: customer?.id || invoiceRow?.customer_id || customerId || '',
        name: customer?.name || invoiceRow?.customer_name || 'Customer',
        phone: customer?.phone || invoiceRow?.customer_phone || '',
        email: customer?.email || '',
        dueAmount: customer
          ? computedCustomerDue
          : Math.max(0, (Number(invoiceRow?.total) || 0) - (Number(invoiceRow?.paid_amount) || 0)),
      },
      invoice: mappedInvoice,
      merchant: {
        userId: merchantUserId,
        businessName,
        officialPhone,
        upiId,
      },
      paymentSettings: {
        activeGateway,
        enabledGateways,
        gatewayCharges: paymentSettings.gatewayCharges || {
          cashfree: 2,
          razorpay: 2,
          upi_gateway: 2,
        },
        cashfreeAppId: paymentSettings.cashfreeAppId || '',
        cashfreeEnvironment: paymentSettings.cashfreeEnvironment || 'production',
        razorpayKeyId: paymentSettings.razorpayKeyId || '',
        upiGatewayProvider: paymentSettings.upiGatewayProvider || 'custom_pg',
        upiGatewayUrl: paymentSettings.upiGatewayUrl || '',
        hasUpiGatewayKey: Boolean(paymentSettings.upiGatewayKey || paymentSettings.upiGatewayApiKey),
      },
    });
  } catch (err: any) {
    console.error('Error in /api/pay/link-details:', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
