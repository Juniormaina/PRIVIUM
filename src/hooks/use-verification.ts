import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';
import { useAuth } from '../providers/auth-provider';

export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';

export function useVerification() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['investor-verification', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('investor_verifications')
        .select('status, note, submitted_at')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) throw error;
      return {
        status: (data?.status ?? 'none') as VerificationStatus,
        note: data?.note ?? null,
      };
    },
  });
}

export function useSubmitVerification() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { fullName: string; country: string }) => {
      if (!user) throw new Error('Sign in first');
      const { error } = await supabase.from('investor_verifications').insert({
        user_id: user.id,
        full_name: input.fullName.trim(),
        country: input.country.trim().toUpperCase(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['investor-verification', user?.id] });
      toast.success('Submitted. An operator will review it.');
    },
    onError: (err: Error) => toast.error(err.message || 'Could not submit'),
  });
}
