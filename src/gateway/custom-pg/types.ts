export type CustomPgTxnStatus = 'created' | 'scanning' | 'success' | 'failure';

export interface CustomPgConfig {
  gatewayUrl: string;
  apiKey: string;
  secretKey?: string;
  createOrderPath?: string;
  statusPath?: string;
  authFieldName?: string;
}

export interface CustomPgCreateOrderInput extends CustomPgConfig {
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

export interface CustomPgCreateOrderResult {
  success: boolean;
  message?: string;
  orderId?: string;
  paymentUrl?: string;
  raw?: any;
}

export interface CustomPgStatusInput extends CustomPgConfig {
  client_txn_id: string;
  txn_date?: string;
}

export interface CustomPgStatusResult {
  success: boolean;
  status: CustomPgTxnStatus;
  upi_txn_id?: string;
  customer_vpa?: string;
  amount?: string;
  client_txn_id?: string;
  message?: string;
  raw?: any;
}
