export interface UpiGatewayProviderMeta {
  id: string;
  name: string;
  requiresSecret: boolean;
  apiCredentialsUrl?: string;
  description?: string;
}

export const UPI_GATEWAY_PROVIDERS: UpiGatewayProviderMeta[] = [
  {
    id: 'upigateway.com',
    name: 'upigateway.com',
    requiresSecret: false,
    apiCredentialsUrl: 'https://merchant.upigateway.com/user/api_credentials',
    description: 'Official UPI Gateway (api.ekqr.in)',
  },
];

export function getUpiGatewayProvider(id?: string | null): UpiGatewayProviderMeta {
  return (
    UPI_GATEWAY_PROVIDERS.find((p) => p.id === id) ||
    UPI_GATEWAY_PROVIDERS[0]
  );
}

export * as upigateway from './upigateway';
