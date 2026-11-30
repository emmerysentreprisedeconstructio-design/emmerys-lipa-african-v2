export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const formatNumber = (value: number): string =>
  value.toLocaleString('fr-FR', { maximumFractionDigits: 2 });

export const formatAmount = (value: number): string => `${formatNumber(value)} $`;

// Montant avec sa devise : "25 $", "10 000 CDF", "50 000 BIF".
export const formatMoney = (value: number, currency: string): string =>
  currency === 'USD'
    ? formatAmount(value)
    : `${value.toLocaleString('fr-FR', { maximumFractionDigits: 0 })} ${currency}`;

// Retire les accents et met en minuscules, pour la recherche.
export const normalizeText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export const initialsOf = (fullName: string): string =>
  fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('') || 'L';

// "Mon Nom !" -> "mon-nom"
export const slugify = (value: string): string =>
  normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 30);
