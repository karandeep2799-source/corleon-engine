import { NextRequest, NextResponse } from 'next/server';
import { start } from 'workflow/api';
import { HookConflictError } from 'workflow/errors';
import { orderConfirmationWorkflow } from '../../../../workflows/order-confirmation';
import { handleStripeWebhook } from '../../../../../../src/cashflow/stripe-webhook.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature' }, { status: 400 });
  }

  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    const result = await handleStripeWebhook(rawBody, signature);
    let emailStatus: string | undefined;
    let workflowRunId: string | undefined;

    if (result.orderConfirmation) {
      if (process.env.WORKFLOW_RUNTIME_ENABLED !== 'true') {
        emailStatus = 'disabled';
      } else if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
        emailStatus = 'not_configured';
      } else {
        try {
          const run = await start(
            orderConfirmationWorkflow,
            [result.orderConfirmation],
            {
              hook: {
                token: `order-confirmation:${result.orderConfirmation.orderId}`,
                minRetention: '30 days'
              }
            }
          );
          workflowRunId = run.runId;
          emailStatus = 'queued';
        } catch (error) {
          if (!HookConflictError.is(error)) throw error;
          workflowRunId = error.conflictingRunId;
          emailStatus = 'already_queued';
        }
      }
    }

    return NextResponse.json({
      ok: true,
      ...result,
      ...(emailStatus ? { emailStatus } : {}),
      ...(workflowRunId ? { workflowRunId } : {})
    });
  } catch (error) {
    console.error('Stripe webhook failed', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Webhook processing failed' },
      { status: 400 },
    );
  }
}
