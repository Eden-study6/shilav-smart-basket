'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import type { Product } from '@/lib/types';

export function ProductImage({ product }: { product: Product }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = product.images.at(0);

  return (
    <div className="relative aspect-square w-full overflow-hidden bg-white">
      {src && failedSrc !== src ? (
        <Image
          src={src}
          alt={product.name}
          fill
          sizes="(min-width: 1024px) 270px, (min-width: 640px) 33vw, 50vw"
          className="object-contain"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <div className="grid size-full place-items-center bg-cream text-ink-muted">
          <span className="text-center text-xs">
            <ImageOff className="mx-auto mb-1 size-6" aria-hidden />
            אין תמונה זמינה
          </span>
        </div>
      )}
    </div>
  );
}
