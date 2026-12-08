import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, QrCode, X } from 'lucide-react';
//generate qr
export default function QrScannerModal({ isOpen, onClose, onCodeDetected }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    let stream = null;
    let rafId = null;
    let cancelled = false;

    async function startCamera() {
      setCameraError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera access is not available in this browser. Enter or scan barcode below.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setScanning(true);
        }

        const barcodeDetector = typeof window.BarcodeDetector === 'function'
          ? new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'ean_13', 'ean_8', 'upc_a'] })
          : null;

        const tick = async () => {
          if (cancelled || !videoRef.current || videoRef.current.readyState < 2) {
            rafId = requestAnimationFrame(tick);
            return;
          }

          if (barcodeDetector) {
            try {
              const detected = await barcodeDetector.detect(videoRef.current);
              if (detected.length > 0 && detected[0].rawValue) {
                onCodeDetected(detected[0].rawValue);
                onClose();
                return;
              }
            } catch {
              // fallback to jsQR below
            }
          }

          const canvas = canvasRef.current;
          if (canvas) {
            const w = videoRef.current.videoWidth;
            const h = videoRef.current.videoHeight;
            if (w && h) {
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(videoRef.current, 0, 0, w, h);
              const imageData = ctx.getImageData(0, 0, w, h);
              const qr = jsQR(imageData.data, w, h);
              if (qr?.data) {
                onCodeDetected(qr.data);
                onClose();
                return;
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        setCameraError('Unable to access camera. You can still type or scan with a USB barcode scanner below.');
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      setScanning(false);
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [isOpen, onClose, onCodeDetected]);

  if (!isOpen) return null;

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onCodeDetected(manualCode.trim());
    setManualCode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <QrCode className="w-5 h-5 text-sky-600" />
            <span>Scan QR Code / Barcode</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          <canvas ref={canvasRef} className="hidden" />
          {!scanning && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 text-xs p-4 text-center">
              <Camera className="w-8 h-8 mb-2 text-sky-400" />
              <span>{cameraError || 'Initializing camera scanner...'}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleManualSubmit} className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            USB Scanner / Manual Barcode Entry
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="e.g. SS-A1B2-99FF0011"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              autoFocus
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shrink-0"
            >
              Lookup
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


