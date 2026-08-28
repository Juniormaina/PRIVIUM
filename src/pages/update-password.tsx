import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../providers/auth-provider';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { ArrowRight, Lock, Eye, EyeOff, Building2 } from 'lucide-react';
import { toast } from 'sonner';

export default function UpdatePasswordPage() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const { updatePassword, getSession } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Check if we have a hash in the URL or a valid session
    // Supabase password recovery redirects with hash fragments
    const checkSession = async () => {
      const session = await getSession();
      if (!session && !window.location.hash) {
        toast.error('Invalid or expired password reset link');
        navigate('/login');
        return;
      }
      setIsReady(true);
    };
    checkSession();
  }, [navigate, getSession]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || !confirmPassword) {
      toast.error('Please fill in all fields');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setIsLoading(true);
    const result = await updatePassword(password);
    setIsLoading(false);
    if (!result.success) {
      toast.error(result.error || 'Failed to update password');
    } else {
      toast.success('Password updated successfully! Logging you in...');
      navigate('/dashboard');
    }
  };

  if (!isReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-blockacre-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-surface-950 px-4 py-12">
      {/* Background gradient */}
      <div className="absolute -top-40 right-0 h-[500px] w-[500px] rounded-full bg-blockacre-500/10 blur-3xl" />
      <div className="absolute -bottom-40 left-0 h-[500px] w-[500px] rounded-full bg-emerald-500/5 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center mb-4">
            <Building2 className="h-14 w-14 text-blockacre-500" />
          </div>
          <h1 className="text-2xl font-bold text-surface-900 dark:text-surface-100">BlockAcre</h1>
          <p className="mt-1 text-sm text-surface-500">
            Agentic Fractional Real Estate
          </p>
        </div>

        <Card>
          <CardHeader className="text-center">
            <CardTitle>Set a new password</CardTitle>
            <CardDescription>
              Must be at least 8 characters
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <Input
                  label="New password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-[38px] text-surface-500 dark:text-surface-400 hover:text-surface-400 dark:hover:text-surface-300 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Input
                label="Confirm new password"
                type="password"
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
              />

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Updating...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Update password
                    <ArrowRight className="h-4 w-4" />
                  </span>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}