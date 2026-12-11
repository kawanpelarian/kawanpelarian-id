// components/member/phone-warning.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useMissingPhone } from '@/hooks/use-missing-phone';
import { cn } from '@/lib/utils';

export function PhoneWarning({ className }: { className?: string }) {
  const missing = useMissingPhone();
  const [open, setOpen] = useState(false);

  if (!missing) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Nomor WhatsApp belum diisi"
        className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-600 transition-colors hover:bg-amber-100 dark:text-amber-500 dark:hover:bg-amber-950/60', className)}
      >
        <AlertCircle size={20} className="animate-pulse" />
      </button>

      <AlertDialog open={open} onOpenChange={() => {}}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Nomor WhatsApp belum diisi</AlertDialogTitle>
            <AlertDialogDescription>Isi nomor HP/WhatsApp kamu di halaman Profil supaya panitia bisa menghubungi kamu kalau ada info penting soal event atau pesananmu.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button className="w-full" render={<Link href="/profile" />} nativeButton={false} onClick={() => setOpen(false)}>
              Isi Sekarang
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
