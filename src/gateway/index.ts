export interface UpiGatewayProviderMeta {
  id: string;
  name: string;
  requiresSecret: boolean;
  requiresUrl?: boolean;
  apiCredentialsUrl?: string;
  description?: string;
}

export const UPI_GATEWAY_PROVIDERS: UpiGatewayProviderMeta[] = [
  {
    id: 'upigateway.com',
    name: 'upigateway.com',
    requiresSecret: false,
    requiresUrl: false,
    apiCredentialsUrl: 'https://merchant.upigateway.com/user/api_credentials',
    description: 'Official UPI Gateway (api.ekqr.in)',
  },
  {
    id: 'custom_pg',
    name: 'Custom PG',
    requiresSecret: false,
    requiresUrl: true,
    description: 'Universal Custom UPI Payment Gateway (UPIBazzar, ZapUPI, EKQR-compatible, etc.)',
  },
];

export function getUpiGatewayProvider(id?: string | null): UpiGatewayProviderMeta {
  const normalized = String(id || '').trim().toLowerCase();
  return (
    UPI_GATEWAY_PROVIDERS.find(
      (p) => p.id.toLowerCase() === normalized || p.name.toLowerCase() === normalized
    ) || UPI_GATEWAY_PROVIDERS[0]
  );
}

export * as upigateway from './upigateway';
export * as customPg from './custom-pg';
