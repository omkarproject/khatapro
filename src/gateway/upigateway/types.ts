export type UpigatewayTxnStatus = 'created' | 'scanning' | 'success' | 'failure';

export interface CreateOrderInput {
  key: string;
  client_txn_id: string;
  amount: string;
  p_info: string;
  customer_name: string;
  customer_email: string;
  customer_mobile: string;
  redirect_url: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
}

export interface CreateOrderApiResponse {
  status: boolean;
  msg?: string;
  data?: {
    order_id?: number | string;
    payment_url?: string;
    upi_intent?: {
      bhim_link?: string;
      phonepe_link?: string;
      paytm_link?: string;
      gpay_link?: string;
    };
    [key: string]: unknown;
  };
}

export interface CheckOrderStatusInput {
  key: string;
  client_txn_id: string;
  txn_date: string; // DD-MM-YYYY
}

export interface UpigatewayOrderData {
  id?: number | string;
  customer_vpa?: string;
  amount?: number | string;
  client_txn_id?: string;
  customer_name?: string;
  customer_email?: string;
  customer_mobile?: string;
  p_info?: string;
  upi_txn_id?: string;
  status?: UpigatewayTxnStatus | string;
  remark?: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  redirect_url?: string;
  txnAt?: string;
  createdAt?: string;
  Merchant?: {
    name?: string;
    upi_id?: string;
  };
  [key: string]: unknown;
}

export interface CheckOrderStatusApiResponse {
  status: boolean;
  msg?: string;
  data?: UpigatewayOrderData;
}

export interface UpigatewayWebhookPayload {
  id?: string;
  client_txn_id?: string;
  customer_vpa?: string;
  amount?: string;
  customer_name?: string;
  customer_email?: string;
  customer_mobile?: string;
  p_info?: string;
  upi_txn_id?: string;
  status?: string;
  remark?: string;
  udf1?: string;
  udf2?: string;
  udf3?: string;
  redirect_url?: string;
  txnAt?: string;
  createdAt?: string;
}
