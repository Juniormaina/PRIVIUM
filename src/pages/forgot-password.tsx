import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../providers/auth-provider';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { GuestRoute } from '../components/guards/guest-route';
import { ArrowRight, Mail, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const { resetPassword } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error('Please enter your email address');
      return;
    }
    setIsLoading(true);
    const result = await resetPassword(email);
    setIsLoading(false);

    if (result.error) {
      toast.error(result.error);
    } else {
      setIsSent(true);
      toast.success('Recovery email sent — check your inbox');
    }
  };

  return (
    <GuestRoute>
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-40 right-0 h-[500px] w-[500px] rounded-full bg-privium-500/10 blur-3xl" />
          <div className="absolute -bottom-40 left-0 h-[400px] w-[400px] rounded-full bg-accent/5 blur-3xl" />
        </div>

        <div className="relative w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="inline-flex items-center justify-center mb-4">
              <img src="/privium.svg" alt="PRIVIUM" className="h-14 w-14" />
            </div>
            <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">PRIVIUM</h1>
            <p className="mt-1 text-sm text-surface-500">
              Enterprise Treasury & Payroll Platform
            </p>
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle>Reset your password</CardTitle>
              <CardDescription>
                {isSent
                  ? 'We sent a recovery link to your email'
                  : "Enter your email and we'll send you a recovery link"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isSent ? (
                <div className="text-center space-y-6">
                  <div className="flex justify-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-privium-500/10 text-privium-400">
                      <CheckCircle className="h-7 w-7" />
                    </div>
                  </div>
                  <p className="text-sm text-surface-400 leading-relaxed">
                    If an account exists with <strong className="text-surface-300">{email}</strong>,
                    you'll receive a password recovery link shortly. Check your spam folder if you
                    don't see it.
                  </p>
                  <p className="text-xs text-surface-500">
                    The link expires in 1 hour for security.
                  </p>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setIsSent(false)}
                  >
                    Send again
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <Input
                    label="Email"
                    type="email"
                    placeholder="you@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    autoFocus
                    icon={<Mail className="h-4 w-4" />}
                  />

                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? (
                      <span className="flex items-center gap-2">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                        Sending...
                      </span>
                    ) : (
                      <span className="flex items-center gap-2">
                        Send recovery link
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    )}
                  </Button>
                </form>
              )}

              <div className="mt-6 text-center">
                <p className="text-sm text-surface-500">
                  Remember your password?{' '}
                  <Link to="/login" className="font-medium text-privium-400 hover:text-privium-300 transition-colors">
                    Sign in
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-surface-500 dark:text-surface-400">
            Secured by end-to-end encryption &middot; SOC 2 compliant
          </p>
        </div>
      </div>
    </GuestRoute>
  );
}