import { useEffect, useState } from 'react';
import type { ArtworkMeta, FillState, WorldCollection } from '../types';
import { buildStaticSvg, fetchArtworkSvg, assetUrl, svgToObjectUrl, readThemeColors } from '../engine/svgColoring';
import { getArtworkAccessibleLabel } from '../constants/seo';
import { useStudioStore } from '../store/useStudioStore';

/** Gallery thumbnail. Plain line art uses the static file; in-progress works render their saved colors. */
export function ArtworkThumb({
  artwork,
  collection,
  fills,
  className = '',
}: {
  artwork: ArtworkMeta;
  collection?: WorldCollection;
  fills?: FillState;
  className?: string;
}) {
  const theme = useStudioStore((s) => s.theme);
  const [coloredUrl, setColoredUrl] = useState<string | null>(null);
  const hasFills = !!fills && Object.keys(fills).length > 0;
  const label = getArtworkAccessibleLabel(artwork, collection);

  useEffect(() => {
    if (!hasFills) {
      setColoredUrl(null);
      return;
    }
    let url: string | null = null;
    let alive = true;
    fetchArtworkSvg(artwork.file)
      .then((markup) => {
        if (!alive) return;
        const colors = { ...readThemeColors(), background: 'transparent' };
        url = svgToObjectUrl(buildStaticSvg(markup, fills, colors));
        setColoredUrl(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [artwork.file, fills, hasFills, theme]);

  return (
    <img
      src={coloredUrl ?? assetUrl(artwork.file)}
      alt={label}
      title={label}
      aria-label={label}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`${coloredUrl ? '' : 'thumb-plain'} block h-full w-full select-none object-contain ${className}`}
    />
  );
}
