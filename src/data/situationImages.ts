export interface SituationFileEntry {
  filename: string;
  bundledUrl?: string;
  subCaption?: string;
}

export interface SituationImageEntry {
  caption: string;
  files: SituationFileEntry[];
}

export const PSAD_NOV_2024_SITUATIONS: Record<number, SituationImageEntry> = {
  11: {
    caption: 'PSAD November 2024 · Situation 11 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_11.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_11.png',
      },
    ],
  },
  12: {
    caption: 'PSAD November 2024 · Situation 12 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_12.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_12.png',
      },
    ],
  },
  13: {
    caption: 'PSAD November 2024 · Situation 13 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_13.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_13.png',
      },
    ],
  },
  14: {
    caption: 'PSAD November 2024 · Situation 14 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_14.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_14.png',
      },
    ],
  },
  15: {
    caption: 'PSAD November 2024 · Situation 15 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_15.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_15.png',
      },
    ],
  },
  16: {
    caption: 'PSAD November 2024 · Situation 16 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_16.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_16.png',
      },
    ],
  },
  17: {
    caption: 'PSAD November 2024 · Situation 17 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_17.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_17.png',
      },
    ],
  },
  18: {
    caption: 'PSAD November 2024 · Situation 18 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_18.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_18.png',
        subCaption: 'Figure 18A',
      },
      {
        filename: 'PSAD_November_2024_18(1).png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_18(1).png',
        subCaption: 'Figure 18B',
      },
    ],
  },
  19: {
    caption: 'PSAD November 2024 · Situation 19 Illustration',
    files: [
      {
        filename: 'PSAD_November_2024_19.png',
        bundledUrl: '/images/PSADNov2024/PSAD_November_2024_19.png',
      },
    ],
  },
};

/**
 * Figure HTML for a PSAD November 2024 situation.
 *
 * The paper's items reference this by number and expect a ready-made `figureSvg`
 * string, so the markup lives here rather than in each item. Two sources are
 * tried in order: the bundled path recorded in the table above, then the same
 * filename directly under `/images/`. The fallback is inline because the images
 * ship in `public/` and a stale `bundledUrl` should degrade to a blank figure
 * rather than a broken box.
 */
export function getPsadNov2024FigureHtml(situationNumber: number): string {
  const sit = PSAD_NOV_2024_SITUATIONS[situationNumber];
  if (!sit) return '';

  const img = (file: SituationFileEntry, cls: string) => {
    const primary = file.bundledUrl || `/images/PSADNov2024/${file.filename}`;
    const fallback = `/images/${file.filename}`;
    return `<img
      src="${primary}"
      alt="${sit.caption}"
      class="${cls}"
      loading="eager"
      referrerpolicy="no-referrer"
      onerror="if(!this.dataset.fallback){ this.dataset.fallback = '1'; this.src = '${fallback}'; }"
    />`;
  };

  if (sit.files.length === 1) {
    return `<div class="flex flex-col items-center justify-center w-full py-2">
    ${img(sit.files[0], 'max-w-xl w-full h-auto object-contain rounded-lg bg-white p-2.5 shadow-sm border border-slate-200')}
  </div>`;
  }

  const rendered = sit.files
    .map((f, i) => `<div class="flex flex-col items-center flex-1 max-w-lg w-full">
      ${img(f, 'max-w-full w-full h-auto object-contain rounded-lg bg-white p-2.5 shadow-sm border border-slate-200')}
      <span class="text-[11px] font-tech-mono text-slate-500 mt-1.5 text-center font-medium">${f.subCaption || `Illustration ${i + 1}`}</span>
    </div>`)
    .join('');

  return `<div class="flex flex-col md:flex-row items-center justify-center gap-4 w-full py-2">
    ${rendered}
  </div>`;
}
