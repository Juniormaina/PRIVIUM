import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../providers/auth-provider';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { GuestRoute, postAuthPath } from '../components/guards/guest-route';
import { ArrowRight, Building2 } from 'lucide-react';
import { SiGithub } from 'react-icons/si';
import { toast } from 'sonner';
import { WalletSignInButton } from '../components/wallet-sign-in-button';

export default function SignupPage() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isGithubLoading, setIsGithubLoading] = useState(false);
  const { signUp, signInWithGoogle, signInWithGithub } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleGoogleSignUp = async () => {
    setIsGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch {
      toast.error('Google sign-up needs Supabase. Use email or wallet while offline.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleGithubSignUp = async () => {
    setIsGithubLoading(true);
    try {
      await signInWithGithub();
    } catch {
      toast.error('GitHub sign-up needs Supabase. Use email or wallet while offline.');
    } finally {
      setIsGithubLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !email || !password) {
      toast.error('Please fill in all fields');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setIsLoading(true);
    const result = await signUp(email, password, fullName);
    setIsLoading(false);

    if (result.error) {
      toast.error(result.error);
    } else if (result.needsVerification) {
      toast.success('Account created! Please check your email to verify your account.');
      navigate('/login', { replace: true });
    } else {
      toast.success(
        result.offline
          ? 'Account created locally (Supabase offline) — welcome to BlockAcre.'
          : 'Account created! Welcome to BlockAcre.',
      );
      navigate(postAuthPath(location.state?.from), { replace: true });
    }
  };

  return (
    <GuestRoute>
      <div className="relative flex min-h-screen items-center justify-center bg-surface-950 px-4 py-12">
        {/* Background gradient */}
        <div className="absolute -top-40 right-0 h-[500px] w-[500px] rounded-full bg-blockacre-500/10 blur-3xl" />
        <div className="absolute -bottom-40 left-0 h-[500px] w-[500px] rounded-full bg-emerald-500/5 blur-3xl" />

        <div className="relative w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="inline-flex items-center justify-center mb-4">
              <Building2 className="h-14 w-14 text-blockacre-500" />
            </div>
            <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">Create your account</h1>
            <p className="mt-1 text-sm text-surface-500">
              Join the agentic real estate platform
            </p>
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle>Get started with BlockAcre</CardTitle>
              <CardDescription>
                Fractional real estate & escrow management
              </CardDescription>
            </CardHeader>
            <CardContent>
              <WalletSignInButton variant="default" label="Continue with Core or MetaMask" />
              <p className="mt-2 text-center text-[11px] text-surface-500">
                Same wallet sign-in as returning investors. Fuji only; signature, not a transfer.
              </p>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <span className="w-full border-t border-surface-200 dark:border-surface-700" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-card px-3 text-xs font-medium text-surface-500 dark:text-surface-400">
                    or email
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Full name"
                  type="text"
                  placeholder="Jane Smith"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  autoFocus
                />
                <Input
                  label="Work email"
                  type="email"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                />
                <Input
                  label="Password"
                  type="password"
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <Input
                  label="Confirm password"
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Creating account...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      Create account
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  )}
                </Button>
              </form>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center" aria-hidden="true">
                  <span className="w-full border-t border-surface-200 dark:border-surface-700" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-card px-3 text-xs font-medium text-surface-500 dark:text-surface-400">
                    or continue with
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleGoogleSignUp}
                disabled={isGoogleLoading}
              >
                {isGoogleLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-surface-400 border-t-transparent" />
                    Connecting...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                    </svg>
                    Sign up with Google
                  </span>
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full"
                onClick={handleGithubSignUp}
                disabled={isGithubLoading}
              >
                {isGithubLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-surface-400 border-t-transparent" />
                    Connecting...
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    <SiGithub className="h-5 w-5" />
                    GitHub
                  </span>
                )}
              </Button>

              <div className="mt-6 text-center">
                <p className="text-sm text-surface-500">
                  Already have an account?{' '}
                  <Link to="/login" state={location.state} className="font-medium text-privium-400 hover:text-privium-300 transition-colors">
                    Sign in
                  </Link>
                </p>
              </div>
            </CardContent>
          </Card>

          <p className="mt-6 text-center text-xs text-surface-500 dark:text-surface-400">
            By creating an account, you agree to our Terms of Service and Privacy Policy
          </p>
        </div>
      </div>
    </GuestRoute>
  );
}