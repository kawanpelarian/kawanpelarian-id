// hooks/use-missing-phone.ts
import { useQuery } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';

export function useMissingPhone() {
  const { data: session, status } = useSession();
  const isMember = status === 'authenticated' && session?.user.role === 'MEMBER';

  const { data } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await fetch('/api/profile');
      if (!res.ok) throw new Error('Gagal memuat profile');
      const json = await res.json();
      return json.member as { phone: string | null };
    },
    enabled: isMember,
    staleTime: 60 * 1000,
  });

  return isMember && !!data && !data.phone?.trim();
}
