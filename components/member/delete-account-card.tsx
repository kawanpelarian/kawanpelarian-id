// components/member/delete-account-card.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface DeleteAccountCardProps {
  hasPassword: boolean;
}

export function DeleteAccountCard({ hasPassword }: DeleteAccountCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [password, setPassword] = useState('');

  const deleteAccount = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/profile/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm, password: hasPassword ? password : undefined }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Gagal menghapus akun');
      return data;
    },
    onSuccess: async () => {
      toast.success('Akunmu sudah dihapus');
      await signOut({ redirect: false });
      router.push('/');
      router.refresh();
    },
    onError: (error) => toast.error(error.message),
  });

  const canSubmit = confirm === 'HAPUS' && (!hasPassword || password.length > 0);

  const handleOpenChange = (next: boolean) => {
    if (deleteAccount.isPending) return;
    setOpen(next);

    if (!next) {
      setConfirm('');
      setPassword('');
    }
  };

  return (
    <>
      <Button type="button" variant="outline" className="w-full border-destructive/40 text-destructive hover:text-destructive" onClick={() => setOpen(true)}>
        <Trash2 size={16} />
        Hapus Akun
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus akun?</DialogTitle>
            <DialogDescription>
              Data diri, profil, dan riwayat kehadiranmu akan dihapus dan tidak bisa dikembalikan. Pesanan merchandise dan pembayaran event yang sudah tercatat tetap disimpan sebagai catatan transaksi tanpa identitasmu.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {hasPassword && (
              <div className="space-y-2">
                <Label htmlFor="delete-password">Password</Label>
                <Input id="delete-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="delete-confirm">
                Ketik <span className="font-semibold">HAPUS</span> untuk konfirmasi
              </Label>
              <Input id="delete-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoCapitalize="characters" autoComplete="off" />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={deleteAccount.isPending}>
              Batal
            </Button>
            <Button type="button" variant="destructive" onClick={() => deleteAccount.mutate()} disabled={!canSubmit || deleteAccount.isPending}>
              {deleteAccount.isPending ? <Loader2 size={16} className="animate-spin" /> : 'Hapus Akun Saya'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
