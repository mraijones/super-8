import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/lib/auth';
import { PRICING_PLANS } from '@/lib/stripe';
import { validateDiscountCode, updateSubscriptionStatus } from '@/lib/db';
import {
  ArrowLeft,
  Building2,
  Check,
  Crown,
  Loader2,
  Shield,
  Zap,
  Tag
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

export function CheckoutPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, profile, refreshProfile } = useAuth();
  const [isYearly, setIsYearly] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [discountCode, setDiscountCode] = useState('');
  const [discountApplied, setDiscountApplied] = useState<{ valid: boolean; percent: number } | null>(null);
  const [isValidatingCode, setIsValidatingCode] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  const planId = searchParams.get('plan') || 'starter';
  const sessionId = searchParams.get('session_id');
  const upgraded = searchParams.get('upgraded');
  const plan = PRICING_PLANS.find(p => p.id === planId) || PRICING_PLANS[1];

  const basePrice = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
  const discountAmount = discountApplied?.valid ? (basePrice * discountApplied.percent / 100) : 0;
  const finalPrice = basePrice - discountAmount;
  const period = isYearly ? 'year' : 'month';

  // Handle successful payment redirect
  useEffect(() => {
    if (upgraded === 'true' && user) {
      // Update the user's subscription in the database
      updateSubscriptionStatus(user.id, planId, 'active')
        .then(() => {
          refreshProfile();
          setCheckoutSuccess(true);
        });
    }
  }, [upgraded, user, planId, refreshProfile]);

  // Validate discount code
  async function handleValidateCode() {
    if (!discountCode.trim()) return;
    
    setIsValidatingCode(true);
    try {
      const result = await validateDiscountCode(discountCode);
      setDiscountApplied({ valid: result.valid, percent: result.discountPercent });
    } catch (error) {
      console.error('Error validating code:', error);
      setDiscountApplied({ valid: false, percent: 0 });
    } finally {
      setIsValidatingCode(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    if (!user) {
      alert('Please log in to continue');
      navigate('/auth');
      return;
    }

    setIsProcessing(true);

    try {
      // If 100% discount, activate subscription directly
      if (discountApplied?.valid && discountApplied.percent === 100) {
        await updateSubscriptionStatus(user.id, planId, 'active');
        await refreshProfile();
        setCheckoutSuccess(true);
        setIsProcessing(false);
        return;
      }

      // Create Stripe Checkout Session
      const response = await fetch('/api/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          planId,
          isYearly,
          userId: user.id,
          email: user.email,
          discountCode: discountApplied?.valid ? discountCode : undefined,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session');
      }

      // Redirect to Stripe Checkout - always use the URL method
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error('No checkout URL returned');
      }
      
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Payment processing failed. Please try again.');
      setIsProcessing(false);
    }
  }

  const getPlanIcon = () => {
    switch (plan.id) {
      case 'starter':
        return <Zap className="w-8 h-8 text-nexus-cyan" />;
      case 'professional':
        return <Crown className="w-8 h-8 text-nexus-purple" />;
      case 'enterprise':
        return <Building2 className="w-8 h-8 text-nexus-blue" />;
      default:
        return <Zap className="w-8 h-8 text-nexus-cyan" />;
    }
  };

  // Success state
  if (checkoutSuccess) {
    return (
      <div className="min-h-screen bg-nexus-dark flex items-center justify-center p-4">
        <Card className="glass border-0 max-w-md w-full text-center p-8">
          <div className="w-20 h-20 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-6">
            <Check className="w-10 h-10 text-green-400" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-2">Welcome to {plan.name}!</h2>
          <p className="text-nexus-gray mb-6">
            Your subscription is now active. You can now hire AI employees and start assigning tasks.
          </p>
          <div className="flex gap-4">
            <Button 
              className="flex-1 bg-nexus-gradient text-white"
              onClick={() => navigate('/hire')}
            >
              Hire Employees
            </Button>
            <Button 
              variant="outline" 
              className="flex-1 border-white/20 text-white hover:bg-white/10"
              onClick={() => navigate('/dashboard')}
            >
              Go to Dashboard
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-nexus-dark">
      {/* Header */}
      <header className="border-b border-white/5 bg-nexus-dark/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <h1 className="text-xl font-bold text-white">Subscribe to Nexus AI</h1>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="grid lg:grid-cols-5 gap-8">
            {/* Payment Form */}
            <div className="lg:col-span-3">
              <Card className="glass border-0">
                <CardHeader>
                  <CardTitle className="text-white">Subscription Details</CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Billing Cycle */}
                    <div>
                      <Label className="text-white mb-3 block">Billing Cycle</Label>
                      <Tabs value={isYearly ? 'yearly' : 'monthly'} onValueChange={(v) => setIsYearly(v === 'yearly')}>
                        <TabsList className="grid w-full grid-cols-2 bg-white/5">
                          <TabsTrigger value="monthly" className="data-[state=active]:bg-nexus-gradient data-[state=active]:text-white">
                            Monthly
                          </TabsTrigger>
                          <TabsTrigger value="yearly" className="data-[state=active]:bg-nexus-gradient data-[state=active]:text-white">
                            Yearly (Save 20%)
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>

                    {/* Discount Code */}
                    <div className="space-y-2">
                      <Label className="text-white">Discount Code (Optional)</Label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-nexus-gray" />
                          <Input
                            placeholder="Enter code"
                            value={discountCode}
                            onChange={(e) => {
                              setDiscountCode(e.target.value.toUpperCase());
                              setDiscountApplied(null);
                            }}
                            className="pl-12 bg-white/5 border-white/10 text-white placeholder:text-nexus-gray uppercase"
                          />
                        </div>
                        <Button 
                          type="button" 
                          onClick={handleValidateCode}
                          disabled={isValidatingCode || !discountCode.trim()}
                          className="bg-white/10 hover:bg-white/20 text-white"
                        >
                          {isValidatingCode ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply'}
                        </Button>
                      </div>
                      {discountApplied && (
                        <p className={`text-sm ${discountApplied.valid ? 'text-green-400' : 'text-red-400'}`}>
                          {discountApplied.valid 
                            ? `${discountApplied.percent}% discount applied!` 
                            : 'Invalid or expired code'}
                        </p>
                      )}
                    </div>

                    {/* Email */}
                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-white">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={user?.email || ''}
                        disabled
                        className="bg-white/5 border-white/10 text-white placeholder:text-nexus-gray"
                      />
                    </div>

                    {/* What's included */}
                    <div className="p-4 bg-white/5 rounded-xl">
                      <h4 className="text-white font-medium mb-3">What you'll get:</h4>
                      <ul className="space-y-2">
                        <li className="flex items-center gap-2 text-sm text-nexus-gray">
                          <Check className="w-4 h-4 text-green-400" />
                          Access to hire AI employees
                        </li>
                        <li className="flex items-center gap-2 text-sm text-nexus-gray">
                          <Check className="w-4 h-4 text-green-400" />
                          Unlimited task assignments
                        </li>
                        <li className="flex items-center gap-2 text-sm text-nexus-gray">
                          <Check className="w-4 h-4 text-green-400" />
                          AI-powered task completion
                        </li>
                        <li className="flex items-center gap-2 text-sm text-nexus-gray">
                          <Check className="w-4 h-4 text-green-400" />
                          Priority support
                        </li>
                      </ul>
                    </div>

                    {/* Submit */}
                    <Button
                      type="submit"
                      disabled={isProcessing}
                      className="w-full bg-nexus-gradient text-white py-6"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin mr-2" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Shield className="w-5 h-5 mr-2" />
                          {finalPrice === 0 
                            ? 'Activate Free Subscription' 
                            : `Subscribe for ${new Intl.NumberFormat('en-US', {
                                style: 'currency',
                                currency: 'USD',
                              }).format(finalPrice)}/${period}`
                          }
                        </>
                      )}
                    </Button>

                    <p className="text-center text-nexus-gray text-sm flex items-center justify-center gap-2">
                      <Shield className="w-4 h-4" />
                      Secure payment powered by Stripe
                    </p>
                  </form>
                </CardContent>
              </Card>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-2">
              <Card className="glass border-0 sticky top-24">
                <CardHeader>
                  <CardTitle className="text-white">Order Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Plan */}
                  <div className="flex items-center gap-4 p-4 bg-white/5 rounded-xl">
                    <div className="w-12 h-12 rounded-xl bg-nexus-gradient flex items-center justify-center">
                      {getPlanIcon()}
                    </div>
                    <div>
                      <h3 className="font-bold text-white">{plan.name}</h3>
                      <p className="text-sm text-nexus-gray">{plan.description}</p>
                    </div>
                  </div>

                  {/* Features */}
                  <div className="space-y-2">
                    <p className="text-sm text-nexus-gray mb-3">What's included:</p>
                    {plan.features.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 text-sm text-white">
                        <Check className="w-4 h-4 text-green-400 flex-shrink-0" />
                        {feature}
                      </div>
                    ))}
                  </div>

                  {/* Divider */}
                  <div className="h-px bg-white/10" />

                  {/* Pricing */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-nexus-gray">
                      <span>Subtotal</span>
                      <span>{new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'USD',
                      }).format(basePrice)}</span>
                    </div>
                    {discountApplied?.valid && (
                      <div className="flex justify-between text-green-400">
                        <span>Discount ({discountApplied.percent}%)</span>
                        <span>-{new Intl.NumberFormat('en-US', {
                          style: 'currency',
                          currency: 'USD',
                        }).format(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-nexus-gray">
                      <span>Tax</span>
                      <span>Included</span>
                    </div>
                    <div className="h-px bg-white/10 my-2" />
                    <div className="flex justify-between text-white font-bold text-lg">
                      <span>Total</span>
                      <span>{new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: 'USD',
                      }).format(finalPrice)}/{period}</span>
                    </div>
                  </div>

                  {/* Guarantee */}
                  <div className="p-4 bg-green-500/10 rounded-xl">
                    <p className="text-sm text-green-400 text-center">
                      14-day money-back guarantee. Cancel anytime.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
