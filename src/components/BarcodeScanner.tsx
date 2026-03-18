import { useRef, useState, useCallback } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose?: () => void;
  continuous?: boolean;
}

export function BarcodeScanner({ onScan, onClose, continuous = false }: BarcodeScannerProps) {
  const [error, setError] = useState('');
  const [scannedCode, setScannedCode] = useState('');
  const [started, setStarted] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const hasScannedRef = useRef(false);
  const containerId = 'barcode-reader';

  const stopScanner = useCallback(() => {
    const scanner = scannerRef.current;
    if (scanner) {
      scanner.stop().catch(() => {});
      scanner.clear();
      scannerRef.current = null;
    }
  }, []);

  const startScanner = useCallback(async () => {
    setError('');
    setScannedCode('');
    hasScannedRef.current = false;

    // Stop any existing instance first
    stopScanner();

    // Small delay to ensure DOM is ready
    await new Promise((r) => setTimeout(r, 100));

    const el = document.getElementById(containerId);
    if (!el) {
      setError('Erro interno: container não encontrado.');
      return;
    }

    try {
      // CRITICAL: Request camera permission directly from user gesture
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      // Stop the test stream immediately — html5-qrcode will create its own
      stream.getTracks().forEach((t) => t.stop());
    } catch (err) {
      console.error('Camera permission error:', err);
      setError('Não foi possível acessar a câmera. Verifique as permissões.');
      return;
    }

    try {
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 280, height: 120 } },
        (decodedText) => {
          if (hasScannedRef.current && !continuous) return;
          hasScannedRef.current = true;
          setScannedCode(decodedText);

          if (navigator.vibrate) navigator.vibrate(100);

          scanner.stop().catch(() => {});
          onScan(decodedText);
        },
        () => {}
      );

      setStarted(true);
    } catch (err) {
      console.error('Scanner start error:', err);
      setError('Erro ao iniciar o scanner. Tente novamente.');
    }
  }, [onScan, continuous, stopScanner]);

  const handleClose = useCallback(() => {
    stopScanner();
    onClose?.();
  }, [stopScanner, onClose]);

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex flex-col items-center justify-center animate-slide-up">
      <div className="w-full max-w-sm px-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-primary">
            <Camera className="h-5 w-5" />
            <span className="font-semibold">Escanear Código</span>
          </div>
          <div className="flex gap-1">
            {scannedCode && (
              <Button variant="ghost" size="icon" onClick={startScanner}>
                <RotateCcw className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={handleClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <div className="rounded-xl overflow-hidden border-2 border-primary/30 bg-card relative">
          <div id={containerId} className="w-full min-h-[200px]" />
          {scannedCode && (
            <div className="absolute inset-0 bg-primary/10 flex items-center justify-center">
              <div className="bg-card rounded-lg px-4 py-2 shadow-lg border border-primary/30">
                <p className="text-xs text-muted-foreground">Código lido:</p>
                <p className="text-sm font-bold text-primary">{scannedCode}</p>
              </div>
            </div>
          )}
        </div>

        {!started && !error && (
          <Button onClick={startScanner} className="w-full mt-4 h-12 text-base font-bold gap-2">
            <Camera className="h-5 w-5" /> Iniciar Câmera
          </Button>
        )}

        {error && (
          <div className="text-center mt-3">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" size="sm" className="mt-2" onClick={startScanner}>
              <RotateCcw className="h-3.5 w-3.5 mr-1" /> Tentar novamente
            </Button>
          </div>
        )}

        <p className="text-xs text-muted-foreground text-center mt-3">
          Aponte a câmera para o código de barras do produto
        </p>
      </div>
    </div>
  );
}
