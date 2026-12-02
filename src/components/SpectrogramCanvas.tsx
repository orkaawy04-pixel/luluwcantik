import React, { useEffect, useRef, useState } from 'react';
import { SpectrogramData } from '../types/dsp';

interface SpectrogramCanvasProps {
  data: SpectrogramData;
  nFft: number;
  windowType: string;
}

/**
 * Maps normalized intensity [0..1] to a curated Rose-Lavender-Gold palette:
 * 0.00 -> Deep Plum (#3B0764)
 * 0.30 -> Orchid Purple (#7C3AED)
 * 0.62 -> Coral Rose (#F43F5E)
 * 0.85 -> Warm Apricot (#FB923C)
 * 1.00 -> Pearl Gold (#FEF3C7)
 */
function intensityToRgb(t: number): [number, number, number] {
  const clamped = Math.max(0, Math.min(1, t));
  const stops: Array<[number, [number, number, number]]> = [
    [0.0, [46, 16, 101]],
    [0.28, [124, 58, 237]],
    [0.58, [244, 63, 94]],
    [0.84, [251, 146, 60]],
    [1.0, [254, 243, 199]],
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, c0] = stops[i];
    const [t1, c1] = stops[i + 1];
    if (clamped >= t0 && clamped <= t1) {
      const f = (clamped - t0) / (t1 - t0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return [254, 243, 199];
}

export const SpectrogramCanvas: React.FC<SpectrogramCanvasProps> = ({
  data,
  nFft,
  windowType,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    timeSec: number;
    freqHz: number;
    db: number;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const { framesCount, binsCount, valuesDb, minDb, maxDb } = data;
    const dbRange = Math.max(20, maxDb - minDb);
    const floorDb = Math.max(-85, maxDb - Math.min(72, dbRange));
    const spanDb = Math.max(12, maxDb - floorDb);

    const imgData = ctx.createImageData(width, height);
    const pixels = imgData.data;

    for (let py = 0; py < height; py++) {
      // Flip y so 0 Hz is at bottom and maxFreqHz is at top
      const freqRatio = 1 - py / (height - 1);
      const binIdx = Math.min(binsCount - 1, Math.max(0, Math.floor(freqRatio * (binsCount - 1))));

      for (let px = 0; px < width; px++) {
        const frameRatio = px / Math.max(1, width - 1);
        const frameIdx = Math.min(
          framesCount - 1,
          Math.max(0, Math.floor(frameRatio * (framesCount - 1)))
        );

        const db = valuesDb[frameIdx * binsCount + binIdx];
        const norm = (db - floorDb) / spanDb;
        const [r, g, b] = intensityToRgb(norm);

        const idx = (py * width + px) * 4;
        pixels[idx] = r;
        pixels[idx + 1] = g;
        pixels[idx + 2] = b;
        pixels[idx + 3] = 255;
      }
    }

    ctx.putImageData(imgData, 0, 0);
  }, [data]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const xNorm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const yNorm = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));

    const frameIdx = Math.min(
      data.framesCount - 1,
      Math.max(0, Math.floor(xNorm * (data.framesCount - 1)))
    );
    const binIdx = Math.min(
      data.binsCount - 1,
      Math.max(0, Math.floor(yNorm * (data.binsCount - 1)))
    );
    const db = data.valuesDb[frameIdx * data.binsCount + binIdx];

    setHoverInfo({
      timeSec: Number((xNorm * data.durationSec).toFixed(3)),
      freqHz: Math.round(yNorm * data.maxFreqHz),
      db: Number(db.toFixed(1)),
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          STFT {data.framesCount} frame · {data.binsCount} bin frekuensi · N={nFft} ({windowType})
        </span>
        {hoverInfo ? (
          <span className="font-mono tabular-nums text-rose-700 font-medium">
            t = {hoverInfo.timeSec.toFixed(3)} dtk · f = {hoverInfo.freqHz} Hz · {hoverInfo.db} dB
          </span>
        ) : (
          <span>Arahkan kursor ke heatmap untuk inspeksi koordinat waktu-frekuensi</span>
        )}
      </div>

      <div className="flex gap-3 items-stretch">
        {/* Frequency Y-Axis Labels */}
        <div className="flex flex-col justify-between py-1 text-[11px] font-mono tabular-nums text-slate-500 text-right w-16 whitespace-nowrap shrink-0 select-none">
          <span>8.0 kHz</span>
          <span>6.0 kHz</span>
          <span>4.0 kHz</span>
          <span>2.0 kHz</span>
          <span>0 Hz</span>
        </div>

        {/* Canvas Container */}
        <div className="flex-1 min-w-0">
          <div className="relative rounded-xl overflow-hidden border border-rose-100 bg-[#2E1065]">
            <canvas
              ref={canvasRef}
              width={560}
              height={220}
              data-testid="stft-spectrogram-canvas"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverInfo(null)}
              className="w-full h-56 block cursor-crosshair"
            />
          </div>

          {/* Time X-Axis Labels */}
          <div className="flex justify-between mt-1.5 text-[11px] font-mono tabular-nums text-slate-500 select-none">
            <span>0.00 s</span>
            <span>{(data.durationSec * 0.25).toFixed(2)} s</span>
            <span>{(data.durationSec * 0.5).toFixed(2)} s</span>
            <span>{(data.durationSec * 0.75).toFixed(2)} s</span>
            <span>{data.durationSec.toFixed(2)} s</span>
          </div>
        </div>

        {/* Color Scale Bar */}
        <div className="hidden sm:flex flex-col items-center justify-between py-1 w-10 shrink-0 select-none">
          <span className="text-[10px] font-mono tabular-nums text-slate-500">0 dB</span>
          <div
            className="w-3 flex-1 my-1.5 rounded-full border border-rose-100"
            style={{
              background:
                'linear-gradient(to bottom, #FEF3C7, #FB923C, #F43F5E, #7C3AED, #2E1065)',
            }}
          />
          <span className="text-[10px] font-mono tabular-nums text-slate-500">-72 dB</span>
        </div>
      </div>
    </div>
  );
};
