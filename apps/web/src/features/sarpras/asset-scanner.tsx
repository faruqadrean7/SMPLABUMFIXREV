'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

type Detector = new (config: { formats: string[] }) => {
  detect(video: HTMLVideoElement): Promise<{ rawValue: string }[]>;
};

export function AssetScanner({ onCode }: { onCode: (code: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState('');
  const callback = useRef(onCode);
  useEffect(() => {
    callback.current = onCode;
  }, [onCode]);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    async function start() {
      try {
        const Reader = (window as Window & { BarcodeDetector?: Detector }).BarcodeDetector;
        if (!Reader || !navigator.mediaDevices) throw new Error();
        const reader = new Reader({ formats: ['qr_code'] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (stopped || !video.current) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        while (!stopped && video.current) {
          const [match] = await reader.detect(video.current);
          if (stopped) return;
          if (match?.rawValue) {
            stop();
            setActive(false);
            callback.current(match.rawValue);
            return;
          }
          await new Promise<void>((resolve) => {
            timer = setTimeout(resolve, 250);
          });
        }
      } catch {
        if (!stopped) {
          setError(
            'Kamera QR tidak tersedia. Periksa izin dan HTTPS atau gunakan pemindai eksternal atau ketik kode.',
          );
          setActive(false);
        }
      }
    }
    void start();
    return stop;
  }, [active]);
  return (
    <div>
      {active && <video ref={video} playsInline muted className="mx-auto max-h-48" />}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => {
          setError('');
          setActive(!active);
        }}
      >
        {active ? 'Tutup kamera' : 'Pindai dengan kamera'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
