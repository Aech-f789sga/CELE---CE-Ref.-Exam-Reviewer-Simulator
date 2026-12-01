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
