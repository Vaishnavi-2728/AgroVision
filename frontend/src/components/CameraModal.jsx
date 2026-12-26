import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, VideoOff, X } from 'lucide-react';
import { getSampleImageForCrop } from '../assets/sampleLeafs';

export default function CameraModal({ open, crop, onClose, onCapture }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [status, setStatus] = useState('idle'); // 'idle' | 'starting' | 'ready' | 'error'
  const [errorMsg, setErrorMsg] = useState('');

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('error');
      setErrorMsg(
        'Camera API is not supported in this browser or context. Please upload a JPG/PNG image instead.'
      );
      return;
    }

    setStatus('starting');
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setStatus('ready');
    } catch (err) {
      setStatus('error');
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setErrorMsg(
          'Camera permission was denied. Allow camera access in your browser settings and retry, or upload a photo.'
        );
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setErrorMsg('No camera device was detected on this system.');
      } else {
        setErrorMsg('Unable to start camera preview. Please try again or upload a file.');
      }
    }
  }, [stopStream]);

  useEffect(() => {
    if (open) {
      startCamera();
    } else {
      stopStream();
      setStatus('idle');
    }
    return () => {
      stopStream();
    };
  }, [open, startCamera, stopStream]);

  if (!open) return null;

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video || status !== 'ready') return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/png');

    canvas.toBlob(
      (blob) => {
        const file = blob
          ? new File([blob], `camera-capture-${crop.toLowerCase()}.png`, { type: 'image/png' })
          : null;
        stopStream();
        onCapture({ dataUrl, file, isSample: false });
      },
      'image/png',
      0.92
    );
  };

  const handleUseSample = () => {
    stopStream();
    onCapture({
      dataUrl: getSampleImageForCrop(crop),
      file: null,
      isSample: true,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Camera capture"
    >
      <div
        className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl fade-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <Camera className="w-4 h-4 text-emerald-600" />
            Camera Capture
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition"
            aria-label="Close camera modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="bg-slate-900 rounded-xl overflow-hidden aspect-video flex items-center justify-center relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`w-full h-full object-cover ${status === 'ready' ? 'block' : 'hidden'}`}
            />

            {status === 'starting' && (
              <div className="text-center text-slate-300 text-xs px-4 space-y-2">
                <div className="w-8 h-8 border-2 border-emerald-300 border-t-transparent rounded-full animate-spin mx-auto" />
                <p>Requesting camera permission...</p>
              </div>
            )}

            {status === 'error' && (
              <div className="text-center text-slate-200 text-xs px-6 space-y-2">
                <VideoOff className="w-8 h-8 text-amber-400 mx-auto" />
                <p className="leading-relaxed">{errorMsg}</p>
              </div>
            )}
          </div>

          {status === 'ready' ? (
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition"
            >
              <Camera className="w-4 h-4" />
              Capture Photo
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={startCamera}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-1.5 transition"
              >
                <RefreshCw className="w-4 h-4" />
                Retry Camera
              </button>
              <button
                type="button"
                onClick={handleUseSample}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition"
              >
                Use Sample Leaf (Demo)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
