import { useEffect, useRef, type PointerEvent } from 'react';

/** Imagem de poucos pixels, ampliada sem suavização. `pixels` é RGBA, por linhas. */
export function PixelCanvas({ pixels, width, height, label, onPick, className = '' }: { pixels: Uint8ClampedArray; width: number; height: number; label: string; onPick?: (x: number, y: number) => void; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const image = ctx.createImageData(width, height);
    image.data.set(pixels);
    ctx.putImageData(image, 0, 0);
  }, [pixels, width, height]);
  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPick?.(Math.max(0, Math.min(width - 1, Math.floor(((e.clientX - r.left) / r.width) * width))), Math.max(0, Math.min(height - 1, Math.floor(((e.clientY - r.top) / r.height) * height))));
  };
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      role="img"
      aria-label={label}
      className={`block h-auto w-full rounded-xs ${onPick ? 'cursor-crosshair' : ''} ${className}`}
      style={{ imageRendering: 'pixelated' }}
      onPointerDown={onPick ? at : undefined}
      onPointerMove={onPick ? (e) => e.buttons === 1 && at(e) : undefined}
    />
  );
}
