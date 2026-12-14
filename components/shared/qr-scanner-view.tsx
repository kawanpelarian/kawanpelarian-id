// components/shared/qr-scanner-view.tsx
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { toTitleCase } from '@/lib/format-name';
import { useScanCheckIn, type ScanResult } from '@/hooks/use-scan';

const TOKEN_FORMAT = /^[A-Za-z0-9_-]{10,60}\.[A-Za-z0-9_-]{22}$/;
const SAME_QR_COOLDOWN_MS = 5000;
const SUCCESS_AUTO_CLOSE_MS = 2200;

export function QrScannerView() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const runRef = useRef(0);
  const lastScanRef = useRef<{ token: string; at: number } | null>(null);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [result, setResult] = useState<ScanResult | null>(null);
  const { mutateAsync, isPending } = useScanCheckIn();

  // mutateAsync stabil, tapi disimpan di ref supaya efek kamera tidak ikut restart saat render ulang
  const mutateRef = useRef(mutateAsync);
  mutateRef.current = mutateAsync;

  const stopCamera = useCallback(() => {
    runRef.current += 1;
    if (frameRef.current) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  const handleToken = useCallback(async (token: string) => {
    // Bukan format token check-in (QR lain atau salah baca): abaikan tanpa memunculkan error
    if (!TOKEN_FORMAT.test(token)) return;

    // QR yang sama masih di depan kamera setelah modal ditutup: jangan dipindai ulang
    const last = lastScanRef.current;
    if (last && last.token === token && Date.now() - last.at < SAME_QR_COOLDOWN_MS) return;

    busyRef.current = true;
    lastScanRef.current = { token, at: Date.now() };

    try {
      const data = await mutateRef.current(token);
      lastScanRef.current = { token, at: Date.now() };
      setResult(data);
      if (navigator.vibrate) navigator.vibrate(data.ok ? 120 : [80, 60, 80]);
    } catch {
      lastScanRef.current = null;
      setResult({ ok: false, code: 'NETWORK', message: 'Koneksi bermasalah, coba scan lagi' });
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopCamera();
    const run = runRef.current;
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser tidak mendukung kamera, atau halaman tidak memakai HTTPS');
      return;
    }

    let stream: MediaStream;

    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
    } catch (error) {
      if (run !== runRef.current) return;

      const name = error instanceof DOMException ? error.name : '';

      if (name === 'NotAllowedError' || name === 'SecurityError') {
        setCameraError('Akses kamera ditolak. Izinkan kamera di pengaturan browser lalu coba lagi');
      } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
        setCameraError('Kamera tidak ditemukan di perangkat ini');
      } else {
        setCameraError('Kamera tidak bisa dibuka. Tutup aplikasi lain yang memakai kamera lalu coba lagi');
      }
      return;
    }

    // Komponen sudah ditutup atau kamera di-restart selagi menunggu izin
    if (run !== runRef.current) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }

    streamRef.current = stream;

    const video = videoRef.current;
    if (!video) return;

    video.srcObject = stream;

    try {
      await video.play();
    } catch {
      // play() bisa terpotong saat video di-reload, aman diabaikan selama stream masih aktif
    }

    if (run !== runRef.current) return;

    const tick = () => {
      if (run !== runRef.current) return;

      const canvas = canvasRef.current;

      if (canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0 && !busyRef.current) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const code = jsQR(ctx.getImageData(0, 0, width, height).data, width, height, {
            inversionAttempts: 'dontInvert',
          });

          if (code?.data) {
            void handleToken(code.data);
          }
        }
      }

      frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
  }, [handleToken, stopCamera]);

  useEffect(() => {
    void startCamera();
    return stopCamera;
  }, [startCamera, stopCamera]);

  const scanNext = useCallback(() => {
    setResult(null);
    if (lastScanRef.current) lastScanRef.current.at = Date.now();
    busyRef.current = false;
  }, []);

  // Hasil sukses tertutup sendiri supaya panitia bisa langsung lanjut ke peserta berikutnya
  useEffect(() => {
    if (!result?.ok) return;
    const timer = setTimeout(scanNext, SUCCESS_AUTO_CLOSE_MS);
    return () => clearTimeout(timer);
  }, [result, scanNext]);

  return (
    <div className="mx-auto w-full max-w-md space-y-4">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-black">
        <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
        <canvas ref={canvasRef} className="hidden" />

        {!cameraError && !result && <div className="pointer-events-none absolute inset-8 rounded-xl border-2 border-white/70" />}

        {isPending && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Loader2 className="animate-spin text-white" size={32} />
          </div>
        )}

        {cameraError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <Camera size={28} />
            <p className="text-sm">{cameraError}</p>
            <Button type="button" variant="secondary" onClick={() => void startCamera()}>
              Coba Lagi
            </Button>
          </div>
        )}
      </div>

      <p className="text-center text-sm text-muted-foreground">Arahkan kamera ke QR check-in peserta</p>

      <Dialog open={result !== null} onOpenChange={(next) => !next && scanNext()}>
        <DialogContent className="max-w-sm">
          {result && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              {result.ok ? <CheckCircle2 className="text-green-600" size={56} /> : <XCircle className="text-destructive" size={56} />}

              {result.member && <DialogTitle className="text-lg">{toTitleCase(result.member.name)}</DialogTitle>}
              {!result.member && <DialogTitle>Scan Gagal</DialogTitle>}

              <DialogDescription>{result.ok ? `Check-in berhasil, hadir ke-${result.attendedCount}` : result.message}</DialogDescription>

              {result.eventName && <p className="text-xs text-muted-foreground">{result.eventName}</p>}
              {result.ok && result.newBadge && <p className="text-xs font-medium text-green-700 dark:text-green-400">Lencana baru: {result.newBadge.name}</p>}

              <Button type="button" className="mt-2 w-full" onClick={scanNext}>
                Scan Berikutnya
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
