export type AgeRangePreset =
  | 'Semua'
  | '17-25'
  | '26-35'
  | '36-45'
  | '46-59'
  | '60+'
  | 'custom';

export const AGE_RANGE_PRESETS: Array<{ value: AgeRangePreset; label: string }> = [
  { value: 'Semua', label: 'Semua Usia' },
  { value: '17-25', label: '17–25 th (Pemuda)' },
  { value: '26-35', label: '26–35 th (Dewasa Awal)' },
  { value: '36-45', label: '36–45 th (Dewasa)' },
  { value: '46-59', label: '46–59 th (Pra-Lansia)' },
  { value: '60+', label: '60+ th (Lansia)' },
  { value: 'custom', label: 'Rentang Kustom...' },
];

export function matchesAgeRange(
  usia: number,
  preset: AgeRangePreset,
  customMinStr: string,
  customMaxStr: string
): boolean {
  if (preset === 'Semua') return true;
  if (preset === '17-25') return usia >= 17 && usia <= 25;
  if (preset === '26-35') return usia >= 26 && usia <= 35;
  if (preset === '36-45') return usia >= 36 && usia <= 45;
  if (preset === '46-59') return usia >= 46 && usia <= 59;
  if (preset === '60+') return usia >= 60;

  // custom
  const minVal = customMinStr.trim() === '' ? null : Number(customMinStr);
  const maxVal = customMaxStr.trim() === '' ? null : Number(customMaxStr);
  if (minVal !== null && Number.isFinite(minVal) && usia < minVal) return false;
  if (maxVal !== null && Number.isFinite(maxVal) && usia > maxVal) return false;
  return true;
}

export function isAgeFilterActive(
  preset: AgeRangePreset,
  customMinStr: string,
  customMaxStr: string
): boolean {
  if (preset === 'Semua') return false;
  if (preset === 'custom') return customMinStr.trim() !== '' || customMaxStr.trim() !== '';
  return true;
}
