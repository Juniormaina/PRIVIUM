import { useState, type ReactNode } from 'react';
import type { Property } from '../lib/properties';
import { cn } from '../lib/utils';

const UTM = 'utm_source=blockacre&utm_medium=referral';

function unsplashUrl(id: string, width: number) {
  return `https://images.unsplash.com/${id}?auto=format&fit=crop&q=70&w=${width}`;
}

interface PropertyPhotoProps {
  property: Property;
  /** Height and rounding come from the caller, e.g. "h-40 sm:h-56". */
  className?: string;
  /** Rough rendered width, used to pick the right image size. */
  sizes?: string;
  /** Eager-load above-the-fold hero images. */
  priority?: boolean;
  /** Show the photographer credit (required by Unsplash where space allows). */
  showCredit?: boolean;
  /** Overlay content (symbol badge, name…), drawn above a readability scrim. */
  children?: ReactNode;
}

/**
 * Property photo with a warm gradient fallback. The gradient paints first,
 * the photo fades in over it, and if the photo cannot load (offline, blocked)
 * the card still looks finished.
 */
export function PropertyPhoto({
  property,
  className,
  sizes = '(min-width: 1024px) 50vw, 100vw',
  priority = false,
  showCredit = false,
  children,
}: PropertyPhotoProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const { photo } = property;

  return (
    <div
      className={cn('relative isolate overflow-hidden', className)}
      style={{ background: property.image }}
    >
      {!failed && (
        <img
          src={unsplashUrl(photo.unsplashId, 800)}
          srcSet={[400, 800, 1200, 1600].map((w) => `${unsplashUrl(photo.unsplashId, w)} ${w}w`).join(', ')}
          sizes={sizes}
          alt={photo.alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'absolute inset-0 -z-10 h-full w-full object-cover transition-opacity duration-500',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      )}
      {children && <div className="photo-scrim absolute inset-0 -z-[5]" aria-hidden="true" />}
      {children}
      {showCredit && !failed && (
        <p className="absolute right-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] leading-tight text-white/90">
          Illustrative photo ·{' '}
          <a
            href={`${photo.creditUrl}?${UTM}`}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2 hover:text-white"
          >
            {photo.credit}
          </a>
          {' / '}
          <a href={`https://unsplash.com/?${UTM}`} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-white">
            Unsplash
          </a>
        </p>
      )}
    </div>
  );
}
