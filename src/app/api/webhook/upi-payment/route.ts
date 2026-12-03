import { NextRequest } from 'next/server';
import {
  handleUpigatewayWebhookGet,
  handleUpigatewayWebhookPost,
} from '@/gateway/upigateway/webhookHandler';

export async function GET() {
  return handleUpigatewayWebhookGet();
}

export async function POST(req: NextRequest) {
  return handleUpigatewayWebhookPost(req);
}
