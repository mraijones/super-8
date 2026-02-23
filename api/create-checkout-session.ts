import type { VercelRequest, VercelResponse } from '@vercel/node';

const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { planId, isYearly, userId, email, discountCode } = req.body;

    // Price mapping (in cents)
    const prices: Record<string, { monthly: number; yearly: number }> = {
      starter: { monthly: 9900, yearly: 99000 }, // $99/month
      professional: { monthly: 29900, yearly: 299000 },
      enterprise: { monthly: 99900, yearly: 999000 },
    };

    const plan = prices[planId] || prices.starter;
    const amount = isYearly ? plan.yearly : plan.monthly;
    const interval = isYearly ? 'year' : 'month';
    
    const origin = process.env.NEXT_PUBLIC_URL || req.headers.origin || 'http://localhost:5173';

    // Create Checkout Session
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'subscription',
      customer_email: email,
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: `Nexus AI - ${planId.charAt(0).toUpperCase() + planId.slice(1)}`,
              description: `${planId.charAt(0).toUpperCase() + planId.slice(1)} plan subscription - Platform access to hire AI employees`,
            },
            recurring: {
              interval,
            },
            unit_amount: amount,
          },
          quantity: 1,
        },
      ],
      metadata: {
        userId,
        planId,
        isYearly: isYearly.toString(),
      },
      success_url: `${origin}/dashboard?upgraded=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/checkout?plan=${planId}&cancelled=true`,
    });

    res.status(200).json({ 
      sessionId: session.id,
      url: session.url 
    });
  } catch (error: any) {
    console.error('Stripe error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
}
