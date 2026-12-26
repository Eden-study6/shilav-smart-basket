'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import type { Product } from '@/lib/types';
import { cn } from '@/lib/utils';

/**
 * A product photo lying straight on the page. The store shoots on pale grey; blending
 * drops that background, so there is no box around the clothes. Keep transforms, opacity
 * and z-index off its ancestors: each would cut the photo off from the page behind it.
 */
export function Garment({
  product,
  sizes,
  isDecorative = false,
  isEager = false,
  className,
}: {
  product: Product;
  sizes: string;
  /** True where the product is also listed by name. */
  isDecorative?: boolean;
  isEager?: boolean;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = product.images.at(0);
  return (
    <span className={cn('relative block aspect-square', className)}>
      {src && failedSrc !== src ? (
        <Image
          src={src}
          alt={isDecorative ? '' : product.name}
          fill
          sizes={sizes}
          loading={isEager ? 'eager' : 'lazy'}
          draggable={false}
          className="garment object-contain"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <span className="grid size-full place-items-center rounded-2xl bg-muted text-center text-xs text-ink-muted">
          <span>
            <ImageOff className="mx-auto mb-1 size-6" aria-hidden />
            אין תמונה זמינה
          </span>
        </span>
      )}
    </span>
  );
}
