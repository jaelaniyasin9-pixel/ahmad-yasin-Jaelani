import React, { useEffect, useState } from 'react';
import { E_VOTE_POSTER_URL } from '../data/mockWakanData';
import { EVoteCandidate } from '../types/campaign';

const portraitCropCache = new Map<string, string>();

interface CandidatePortraitProps {
  candidate: EVoteCandidate;
  className?: string;
}

export const CandidatePortrait: React.FC<CandidatePortraitProps> = ({
  candidate,
  className = 'w-full aspect-[3/4] rounded-xl overflow-hidden',
}) => {
  const cacheKey = `${candidate.nomorUrut}-${candidate.posterCrop.x}-${candidate.posterCrop.y}`;
  const [croppedSrc, setCroppedSrc] = useState<string | null>(
    () => portraitCropCache.get(cacheKey) || null
  );
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const cached = portraitCropCache.get(cacheKey);
    if (cached) {
      setCroppedSrc(cached);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      try {
        const { x, y, width, height } = candidate.posterCrop;
        const canvas = document.createElement('canvas');
        canvas.width = width * 2;
        canvas.height = height * 2;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setHasError(true);
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, x, y, width, height, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
        portraitCropCache.set(cacheKey, dataUrl);
        setCroppedSrc(dataUrl);
      } catch {
        if (!cancelled) setHasError(true);
      }
    };
    img.onerror = () => {
      if (!cancelled) setHasError(true);
    };
    img.src = E_VOTE_POSTER_URL;

    return () => {
      cancelled = true;
    };
  }, [cacheKey, candidate.posterCrop]);

  const initials = candidate.nama
    .split(/\s+/)
    .filter((w) => !w.includes('.'))
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div
      className={`relative bg-gradient-to-b from-[#0B4A82] to-[#08695B] dark:from-[#09224D] dark:to-[#143C7A] flex items-center justify-center ${className}`}
    >
      {croppedSrc && !hasError ? (
        <img
          src={croppedSrc}
          alt={`Calon Nomor Urut ${candidate.nomorUrut} ${candidate.nama}`}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-white p-3 select-none">
          <span className="font-mono text-2xl font-bold text-emerald-300 dark:text-sky-300">
            {candidate.nomorUrut}
          </span>
          <span className="font-display text-sm font-bold tracking-wide mt-1 text-white/90">
            {initials}
          </span>
        </div>
      )}
    </div>
  );
};
