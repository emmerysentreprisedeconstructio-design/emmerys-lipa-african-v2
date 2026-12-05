import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import MyLinkSection from '../components/dashboard/MyLinkSection';
import TransactionsSection from '../components/dashboard/TransactionsSection';
import WalletSection from '../components/dashboard/WalletSection';
import { supabase, type Profile, type Transaction } from '../lib/supabase';

interface DashboardPageProps {
  userId: string;
}

const PROFILE_COLUMNS =
  'id, full_name, username, email, slug, country_code, phone, avatar_url, link_views, link_clicks';

const TRANSACTION_COLUMNS =
  'id, created_at, client_name, client_phone, client_country, amount, currency, status';

type ProfileRow = Profile &
  Partial<{
    full_name: string | null;
    username: string | null;
    email: string | null;
    slug: string | null;
    avatar_url: string | null;
    link_views: number | null;
    link_clicks: number | null;
  }>;

type TxRow = Transaction &
  Partial<{
    created_at: string | null;
    client_name: string | null;
    client_phone: string | null;
    client_country: string | null;
    amount: number | string | null;
    currency: string | null;
    status: string | null;
  }> & { id: string | number };

// Les sections existantes sont utilisées telles quelles (sans bloquer le build sur leurs props)
type AnyProps = Record<string, unknown>;
const MyLinkSectionView = MyLinkSection as unknown as ComponentType<AnyProps>;
const TransactionsSectionView = TransactionsSection as unknown as ComponentType<AnyProps>;
const WalletSectionView = WalletSection as unknown as ComponentType<AnyProps>;

type ActiveView =
  | 'dashboard'
  | 'transactions'
  | 'link'
  | 'withdrawals'
  | 'clients'
  | 'settings'
  | 'support';

type IntlWithCurrencies = typeof Intl & {
  supportedValuesOf?: (key: string) => string[];
};

const FALLBACK_CURRENCIES = [
  'USD', 'EUR', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY', 'CNY',
  'BIF', 'CDF', 'RWF', 'UGX', 'TZS', 'KES', 'XAF', 'XOF',
  'NGN', 'ZAR', 'GHS', 'ETB', 'MAD', 'TND', 'DZD', 'EGP',
  'ZMW', 'MWK', 'MZN', 'AOA', 'NAD', 'BWP', 'SZL', 'LSL',
  'GNF', 'SLL', 'LRD', 'GMD', 'MRU', 'CVE', 'STN', 'KMF',
  'SCR', 'MUR', 'DJF', 'SOS', 'ERN', 'SDG', 'SSP', 'LYD',
];

function getWorldCurrencies(): string[] {
  try {
    const intlObj = Intl as IntlWithCurrencies;
    if (typeof intlObj.supportedValuesOf === 'function') {
      const codes = intlObj.supportedValuesOf('currency');
      if (Array.isArray(codes) && codes.length > 0) {
        return Array.from(new Set(codes.map((code) => String(code).toUpperCase()))).sort();
      }
    }
  } catch {
    // Repli sur la liste ci-dessus si le navigateur ne le supporte pas
  }
  return Array.from(new Set(FALLBACK_CURRENCIES.map((code) => code.toUpperCase()))).sort();
}

function isCompletedStatus(status?: string | null): boolean {
  const normalized = String(status || '').trim().toLowerCase();
  return ['completed', 'success', 'succeeded', 'paid', 'confirmed'].includes(normalized);
}

function isFailedStatus(status?: string | null): boolean {
  const normalized = String(status || '').trim().toLowerCase();
  return ['failed', 'rejected', 'cancelled', 'canceled', 'expired'].includes(normalized);
}

function formatNumber(value: number): string {
  return Number(value || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

function formatAmountWithCurrency(amount: number, currency: string): string {
  return `${formatNumber(amount)} ${currency}`.trim();
}

// ============================================================================
// VRAI CODE QR (scannable) — généré directement ici, sans bibliothèque externe
// Mode octets, correction d'erreurs niveau M, versions 1 à 20
// ============================================================================
const QR_ECC_PER_BLOCK_M = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26];
const QR_NUM_BLOCKS_M = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];

function qrRawModules(ver: number): number {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7) result -= 36;
  }
  return result;
}

function qrGfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i -= 1) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function qrRsDivisor(degree: number): number[] {
  const result: number[] = Array.from({ length: degree }, () => 0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i += 1) {
    for (let j = 0; j < degree; j += 1) {
      result[j] = qrGfMul(result[j], root);
      if (j + 1 < degree) result[j] ^= result[j + 1];
    }
    root = qrGfMul(root, 0x02);
  }
  return result;
}

function qrRsRemainder(data: number[], divisor: number[]): number[] {
  const result: number[] = divisor.map(() => 0);
  for (const b of data) {
    const factor = b ^ (result.shift() as number);
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= qrGfMul(coef, factor);
    });
  }
  return result;
}

function qrAlignPositions(ver: number, size: number): number[] {
  if (ver === 1) return [];
  const numAlign = Math.floor(ver / 7) + 2;
  const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = size - 7; result.length < numAlign; pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}

function qrPenalty(m: boolean[][], size: number): number {
  let penalty = 0;
  const lines: string[] = [];
  for (let y = 0; y < size; y += 1) {
    let row = '';
    let col = '';
    for (let x = 0; x < size; x += 1) {
      row += m[y][x] ? '1' : '0';
      col += m[x][y] ? '1' : '0';
    }
    lines.push(row, col);
  }
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= line.length; i += 1) {
      if (i < line.length && line[i] === line[i - 1]) {
        run += 1;
      } else {
        if (run >= 5) penalty += 3 + (run - 5);
        run = 1;
      }
    }
    for (let i = 0; i + 11 <= line.length; i += 1) {
      const part = line.slice(i, i + 11);
      if (part === '00001011101' || part === '10111010000') penalty += 40;
    }
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) penalty += 3;
    }
  }
  let dark = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (m[y][x]) dark += 1;
    }
  }
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  penalty += Math.max(0, k) * 10;
  return penalty;
}

function buildQrMatrix(text: string): boolean[][] | null {
  const bytes = Array.from(new TextEncoder().encode(text));

  let ver = 0;
  let dataCapacityBits = 0;
  for (let v = 1; v <= 20; v += 1) {
    const dataCodewordsCount =
      Math.floor(qrRawModules(v) / 8) - QR_ECC_PER_BLOCK_M[v] * QR_NUM_BLOCKS_M[v];
    const needed = 4 + (v <= 9 ? 8 : 16) + bytes.length * 8;
    if (needed <= dataCodewordsCount * 8) {
      ver = v;
      dataCapacityBits = dataCodewordsCount * 8;
      break;
    }
  }
  if (ver === 0) return null;

  const size = ver * 4 + 17;

  // 1) Bits de données
  const bits: number[] = [];
  const pushBits = (value: number, len: number) => {
    for (let i = len - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1);
  };
  pushBits(0x4, 4);
  pushBits(bytes.length, ver <= 9 ? 8 : 16);
  bytes.forEach((b) => pushBits(b, 8));
  pushBits(0, Math.min(4, dataCapacityBits - bits.length));
  pushBits(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < dataCapacityBits; pad ^= 0xec ^ 0x11) pushBits(pad, 8);

  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
    dataCodewords.push(byte);
  }

  // 2) Correction d'erreurs + entrelacement
  const numBlocks = QR_NUM_BLOCKS_M[ver];
  const blockEccLen = QR_ECC_PER_BLOCK_M[ver];
  const rawCodewords = Math.floor(qrRawModules(ver) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);
  const divisor = qrRsDivisor(blockEccLen);
  const blocks: number[][] = [];
  for (let i = 0, k = 0; i < numBlocks; i += 1) {
    const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
    const dat = dataCodewords.slice(k, k + datLen);
    k += datLen;
    const ecc = qrRsRemainder(dat, divisor);
    if (i < numShortBlocks) dat.push(0);
    blocks.push(dat.concat(ecc));
  }
  const allCodewords: number[] = [];
  for (let i = 0; i < blocks[0].length; i += 1) {
    blocks.forEach((block, j) => {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) allCodewords.push(block[i]);
    });
  }

  // 3) Motifs fixes
  const modules: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  const isFunction: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false),
  );
  const setFunction = (x: number, y: number, dark: boolean) => {
    modules[y][x] = dark;
    isFunction[y][x] = true;
  };

  for (let i = 0; i < size; i += 1) {
    setFunction(6, i, i % 2 === 0);
    setFunction(i, 6, i % 2 === 0);
  }

  const drawFinder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = cx + dx;
        const yy = cy + dy;
        if (xx >= 0 && xx < size && yy >= 0 && yy < size) {
          setFunction(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(size - 4, 3);
  drawFinder(3, size - 4);

  const align = qrAlignPositions(ver, size);
  const alignCount = align.length;
  for (let i = 0; i < alignCount; i += 1) {
    for (let j = 0; j < alignCount; j += 1) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === alignCount - 1) ||
        (i === alignCount - 1 && j === 0)
      ) {
        continue;
      }
      for (let dy = -2; dy <= 2; dy += 1) {
        for (let dx = -2; dx <= 2; dx += 1) {
          setFunction(align[i] + dx, align[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  const drawFormat = (mask: number) => {
    const data = mask; // niveau de correction M = 00
    let rem = data;
    for (let i = 0; i < 10; i += 1) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const fmt = ((data << 10) | rem) ^ 0x5412;
    const bit = (i: number) => ((fmt >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i += 1) setFunction(8, i, bit(i));
    setFunction(8, 7, bit(6));
    setFunction(8, 8, bit(7));
    setFunction(7, 8, bit(8));
    for (let i = 9; i < 15; i += 1) setFunction(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i += 1) setFunction(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i += 1) setFunction(8, size - 15 + i, bit(i));
    setFunction(8, size - 8, true);
  };
  drawFormat(0);

  if (ver >= 7) {
    let rem = ver;
    for (let i = 0; i < 12; i += 1) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    const versionBits = (ver << 12) | rem;
    for (let i = 0; i < 18; i += 1) {
      const dark = ((versionBits >>> i) & 1) !== 0;
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      setFunction(a, b, dark);
      setFunction(b, a, dark);
    }
  }

  // 4) Placement des données en zigzag
  let bitIndex = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert += 1) {
      for (let j = 0; j < 2; j += 1) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (!isFunction[y][x] && bitIndex < allCodewords.length * 8) {
          modules[y][x] = ((allCodewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1) !== 0;
          bitIndex += 1;
        }
      }
    }
  }

  // 5) Masque (on garde le meilleur)
  const applyMask = (mask: number) => {
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        let invert = false;
        switch (mask) {
          case 0:
            invert = (x + y) % 2 === 0;
            break;
          case 1:
            invert = y % 2 === 0;
            break;
          case 2:
            invert = x % 3 === 0;
            break;
          case 3:
            invert = (x + y) % 3 === 0;
            break;
          case 4:
            invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
            break;
          case 5:
            invert = ((x * y) % 2) + ((x * y) % 3) === 0;
            break;
          case 6:
            invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
            break;
          default:
            invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
            break;
        }
        if (!isFunction[y][x] && invert) modules[y][x] = !modules[y][x];
      }
    }
  };

  let bestMask = 0;
  let bestPenalty = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    applyMask(mask);
    drawFormat(mask);
    const p = qrPenalty(modules, size);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestMask = mask;
    }
    applyMask(mask);
  }
  applyMask(bestMask);
  drawFormat(bestMask);

  return modules;
}

// Dessin professionnel : modules arrondis, coins en violet, petit logo LIPA au centre
function buildQrSvg(matrix: boolean[][], quiet: number, pixelSize?: number): string {
  const n = matrix.length;
  const total = n + quiet * 2;
  const logo = n >= 37 ? 7 : 5;
  const center = Math.floor(n / 2);
  const half = Math.floor(logo / 2);

  const inFinder = (x: number, y: number) =>
    (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7);

  let d = '';
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (!matrix[y][x] || inFinder(x, y)) continue;
      if (Math.abs(x - center) <= half && Math.abs(y - center) <= half) continue;
      const px = (x + quiet + 0.36).toFixed(2);
      const py = (y + quiet + 0.06).toFixed(2);
      d +=
        `M${px} ${py}h0.28a0.3 0.3 0 0 1 0.3 0.3v0.28a0.3 0.3 0 0 1 -0.3 0.3` +
        `h-0.28a0.3 0.3 0 0 1 -0.3 -0.3v-0.28a0.3 0.3 0 0 1 0.3 -0.3z`;
    }
  }

  const finders = [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ]
    .map(([ox, oy]) => {
      const x = ox + quiet;
      const y = oy + quiet;
      return (
        `<rect x="${x}" y="${y}" width="7" height="7" rx="0.8" fill="#4C1D95"/>` +
        `<rect x="${x + 1}" y="${y + 1}" width="5" height="5" rx="0.5" fill="#FFFFFF"/>` +
        `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.6" fill="#2E1065"/>`
      );
    })
    .join('');

  const cx = quiet + center + 0.5;
  const cy = quiet + center + 0.5;
  const k = (logo - 1) / 5;
  const logoMarkup =
    `<rect x="${cx - logo / 2}" y="${cy - logo / 2}" width="${logo}" height="${logo}" rx="1.4" fill="#FFFFFF"/>` +
    `<rect x="${cx - (logo - 1) / 2}" y="${cy - (logo - 1) / 2}" width="${logo - 1}" height="${logo - 1}" rx="1.1" fill="#6D28D9"/>` +
    `<rect x="${(cx - 1.2 * k).toFixed(2)}" y="${(cy - 0.9 * k).toFixed(2)}" width="${(2.4 * k).toFixed(2)}" height="${(1.8 * k).toFixed(2)}" rx="${(0.4 * k).toFixed(2)}" fill="#FFFFFF"/>` +
    `<circle cx="${(cx + 0.55 * k).toFixed(2)}" cy="${cy.toFixed(2)}" r="${(0.28 * k).toFixed(2)}" fill="#6D28D9"/>`;

  const sizeAttrs = pixelSize
    ? `width="${pixelSize}" height="${pixelSize}"`
    : 'style="width:100%;height:100%;display:block"';

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" ${sizeAttrs} ` +
    `shape-rendering="geometricPrecision">` +
    `<rect width="${total}" height="${total}" fill="#FFFFFF"/>` +
    `<path d="${d}" fill="#2E1065"/>` +
    finders +
    logoMarkup +
    `</svg>`
  );
}

// ============================================================================
// Icônes
// ============================================================================
type IconName =
  | 'dashboard'
  | 'transactions'
  | 'link'
  | 'withdrawals'
  | 'clients'
  | 'settings'
  | 'support'
  | 'search'
  | 'bell'
  | 'wallet'
  | 'trend'
  | 'card'
  | 'copy'
  | 'chevronRight'
  | 'chevronDown'
  | 'chat'
  | 'clipboard'
  | 'info'
  | 'plus'
  | 'share'
  | 'download';

function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  let content: ReactNode = null;
  switch (name) {
    case 'dashboard':
      content = (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </>
      );
      break;
    case 'transactions':
      content = (
        <>
          <path d="M7 7h13m0 0-3-3m3 3-3 3" />
          <path d="M17 17H4m0 0 3-3m-3 3 3 3" />
        </>
      );
      break;
    case 'link':
      content = (
        <>
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
        </>
      );
      break;
    case 'withdrawals':
      content = (
        <>
          <path d="M3 10 12 4l9 6H3Z" />
          <path d="M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18" />
        </>
      );
      break;
    case 'clients':
      content = (
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M17 14c2.5 0 4.5 1.8 4.5 4.5" />
        </>
      );
      break;
    case 'settings':
      content = (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </>
      );
      break;
    case 'support':
      content = (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" />
          <path d="M12 17h.01" />
        </>
      );
      break;
    case 'search':
      content = (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </>
      );
      break;
    case 'bell':
      content = (
        <>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </>
      );
      break;
    case 'wallet':
      content = (
        <>
          <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
          <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </>
      );
      break;
    case 'trend':
      content = (
        <>
          <path d="M22 7 13.5 15.5 8.5 10.5 2 17" />
          <path d="M16 7h6v6" />
        </>
      );
      break;
    case 'card':
      content = (
        <>
          <rect x="2" y="5" width="20" height="14" rx="2.5" />
          <path d="M2 10h20" />
          <path d="M6 15h4" />
        </>
      );
      break;
    case 'copy':
      content = (
        <>
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      );
      break;
    case 'chevronRight':
      content = <path d="m9 18 6-6-6-6" />;
      break;
    case 'chevronDown':
      content = <path d="m6 9 6 6 6-6" />;
      break;
    case 'chat':
      content = (
        <>
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          <path d="M8 9h8M8 13h5" />
        </>
      );
      break;
    case 'clipboard':
      content = (
        <>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <rect x="9" y="2" width="6" height="4" rx="1" />
          <circle cx="12" cy="13" r="3.2" strokeDasharray="2 2" />
        </>
      );
      break;
    case 'info':
      content = (
        <>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4M12 8h.01" />
        </>
      );
      break;
    case 'plus':
      content = <path d="M12 5v14M5 12h14" />;
      break;
    case 'share':
      content = (
        <>
          <path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
          <path d="m16 6-4-4-4 4" />
          <path d="M12 2v13" />
        </>
      );
      break;
    case 'download':
      content = (
        <>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <path d="m7 10 5 5 5-5" />
          <path d="M12 15V3" />
        </>
      );
      break;
    default:
      content = null;
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {content}
    </svg>
  );
}

const CARD_CLASS = 'rounded-2xl bg-white shadow-[0_2px_14px_rgba(76,43,184,0.08)]';

// ============================================================================
// Carte « Scanner pour payer » avec vrai QR code lié au lien de l'artiste
// ============================================================================
function QrCard({
  value,
  onShare,
  sharedNotice,
}: {
  value: string;
  onShare: () => void;
  sharedNotice: boolean;
}) {
  const matrix = useMemo(() => buildQrMatrix(value), [value]);
  const screenSvg = useMemo(() => (matrix ? buildQrSvg(matrix, 2) : ''), [matrix]);

  const handleDownloadPng = () => {
    if (!matrix) return;
    const svg = buildQrSvg(matrix, 4, 1000);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 1000;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = 'qr-code-lipa-african.png';
      link.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  };

  return (
    <div className="flex flex-col justify-between rounded-2xl bg-[#E9E3FA] p-4 shadow-[0_2px_14px_rgba(76,43,184,0.08)]">
      <div className="flex items-center gap-4">
        <div className="h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-white p-1 shadow-sm">
          {matrix ? (
            <div className="h-full w-full" dangerouslySetInnerHTML={{ __html: screenSvg }} />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-center text-[10px] text-violet-700">
              QR indisponible
            </div>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-violet-950">Scanner pour payer</p>
          <p className="mt-1 text-xs leading-relaxed text-violet-900/70">
            Vos clients peuvent scanner ce QR code pour vous payer directement via LIPA AFRICAN
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onShare}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-violet-800 px-3 py-2 text-xs font-bold text-white transition hover:bg-violet-900"
        >
          <Icon name="share" className="h-3.5 w-3.5" />
          <span>{sharedNotice ? 'Partagé / Copié ✓' : 'Partager'}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={!matrix}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-white/70 px-3 py-2 text-xs font-bold text-violet-900 transition hover:bg-white disabled:opacity-50"
        >
          <Icon name="download" className="h-3.5 w-3.5" />
          <span>PNG</span>
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Page tableau de bord
// ============================================================================
export default function DashboardPage({ userId }: DashboardPageProps) {
  const navigate = useNavigate();

  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [transactions, setTransactions] = useState<TxRow[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadingTransactions, setLoadingTransactions] = useState(true);
  const [activeView, setActiveView] = useState<ActiveView>('dashboard');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCurrency, setSelectedCurrency] = useState<string>(() => {
    try {
      return window.localStorage.getItem('lipa_currency') || 'USD';
    } catch {
      return 'USD';
    }
  });
  const [copiedLink, setCopiedLink] = useState(false);
  const [sharedNotice, setSharedNotice] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const allWorldCurrencies = useMemo(() => getWorldCurrencies(), []);

  const loadTransactions = useCallback(async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select(TRANSACTION_COLUMNS)
      .eq('artist_id', userId)
      .order('created_at', { ascending: false })
      .limit(500);

    if (error) {
      console.error('Transactions :', error);
    }
    setTransactions((data ?? []) as unknown as TxRow[]);
    setLoadingTransactions(false);
  }, [userId]);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const { data } = await supabase
          .from('profiles')
          .select(PROFILE_COLUMNS)
          .eq('id', userId)
          .maybeSingle();

        if (cancelled) return;
        if (data) {
          setProfile(data as unknown as ProfileRow);
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 600));
      }
      if (!cancelled) setLoadingProfile(false);
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    void loadTransactions();

    const channel = supabase
      .channel(`transactions-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'transactions', filter: `artist_id=eq.${userId}` },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            setUnreadCount((prev) => prev + 1);
          }
          void loadTransactions();
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, loadTransactions]);

  useEffect(() => {
    try {
      window.localStorage.setItem('lipa_currency', selectedCurrency);
    } catch {
      // Stockage indisponible : on ignore
    }
  }, [selectedCurrency]);

  // Nom affiché = le nom que le client a saisi à l'inscription
  const displayName = useMemo(() => {
    return (
      profile?.full_name?.trim() ||
      profile?.username?.trim() ||
      profile?.email?.split('@')[0]?.trim() ||
      'Compte'
    );
  }, [profile]);

  const initials = useMemo(() => {
    const parts = displayName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return displayName.slice(0, 2).toUpperCase() || 'LA';
  }, [displayName]);

  const activeCurrency = useMemo(() => {
    const cur = String(selectedCurrency || 'USD').trim().toUpperCase();
    return cur || 'USD';
  }, [selectedCurrency]);

  // Tous les chiffres viennent des vraies transactions : 0 tant qu'aucun paiement n'est reçu
  const stats = useMemo(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const previous = new Date(year, month - 1, 1);

    let received = 0;
    let thisMonthAmount = 0;
    let lastMonthAmount = 0;
    let paymentsCount = 0;
    let paymentsThisMonth = 0;

    transactions.forEach((tx) => {
      if (!isCompletedStatus(tx.status)) return;
      paymentsCount += 1;

      const date = tx.created_at ? new Date(tx.created_at) : null;
      const inThisMonth = !!date && date.getFullYear() === year && date.getMonth() === month;
      const inLastMonth =
        !!date &&
        date.getFullYear() === previous.getFullYear() &&
        date.getMonth() === previous.getMonth();
      if (inThisMonth) paymentsThisMonth += 1;

      if (String(tx.currency || '').toUpperCase() !== activeCurrency) return;
      const amount = Number(tx.amount) || 0;
      received += amount;
      if (inThisMonth) thisMonthAmount += amount;
      if (inLastMonth) lastMonthAmount += amount;
    });

    let percent = 0;
    if (lastMonthAmount > 0) {
      percent = Math.round(((thisMonthAmount - lastMonthAmount) / lastMonthAmount) * 100);
    } else if (thisMonthAmount > 0) {
      percent = 100;
    }

    return {
      availableBalance: received,
      totalReceived: received,
      paymentsCount,
      paymentsThisMonth,
      percent,
    };
  }, [transactions, activeCurrency]);

  const paymentUrl = useMemo(() => {
    const slugOrId = profile?.slug || profile?.username || userId;
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    return `${base}/p/${encodeURIComponent(slugOrId)}`;
  }, [profile?.slug, profile?.username, userId]);

  const paymentUrlLabel = useMemo(() => paymentUrl.replace(/^https?:\/\//, ''), [paymentUrl]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return transactions;
    return transactions.filter(
      (tx) =>
        String(tx.client_name || '').toLowerCase().includes(q) ||
        String(tx.client_phone || '').toLowerCase().includes(q) ||
        String(tx.client_country || '').toLowerCase().includes(q) ||
        String(tx.currency || '').toLowerCase().includes(q),
    );
  }, [transactions, searchQuery]);

  const uniqueClients = useMemo(() => {
    const map = new Map<
      string,
      { name: string; phone: string; country: string; count: number }
    >();
    transactions.forEach((tx) => {
      const key = `${tx.client_phone || ''}-${tx.client_name || ''}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          name: tx.client_name || 'Client',
          phone: tx.client_phone || '—',
          country: tx.client_country || '—',
          count: 1,
        });
      }
    });
    return Array.from(map.values());
  }, [transactions]);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard?.writeText(paymentUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleShareLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Payer ${displayName} — LIPA AFRICAN`,
          text: `Payez ${displayName} via LIPA AFRICAN :`,
          url: paymentUrl,
        });
        setSharedNotice(true);
        setTimeout(() => setSharedNotice(false), 2200);
        return;
      }
    } catch {
      // Repli vers la copie si l'utilisateur annule ou si le partage natif échoue
    }
    try {
      await navigator.clipboard?.writeText(paymentUrl);
      setSharedNotice(true);
      setTimeout(() => setSharedNotice(false), 2200);
    } catch {
      setSharedNotice(false);
    }
  };

  const todayLabel = useMemo(() => {
    return new Date().toLocaleDateString('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const navItems: { key: ActiveView; label: string; icon: IconName; route?: string }[] = [
    { key: 'dashboard', label: 'Tableau de bord', icon: 'dashboard' },
    { key: 'transactions', label: 'Transactions', icon: 'transactions' },
    { key: 'link', label: 'Mon lien', icon: 'link' },
    { key: 'withdrawals', label: 'Retraits', icon: 'withdrawals' },
    { key: 'clients', label: 'Clients', icon: 'clients' },
    { key: 'settings', label: 'Paramètres', icon: 'settings', route: '/parametres' },
    { key: 'support', label: 'Support', icon: 'support', route: '/support' },
  ];

  const handleNavClick = (item: { key: ActiveView; route?: string }) => {
    setActiveView(item.key);
    if (item.route) {
      navigate(item.route);
    }
  };

  const trendClass = stats.percent >= 0 ? 'text-emerald-600' : 'text-rose-600';
  const trendLabel = `${stats.percent >= 0 ? '+' : ''}${stats.percent}% ce mois`;

  return (
    <div className="min-h-screen bg-[#F4F2FC] text-violet-950">
      <div className="mx-auto flex min-h-screen max-w-[1440px] flex-col lg:flex-row">
        {/* ---------------- Barre latérale ---------------- */}
        <aside className="flex w-full shrink-0 flex-col justify-between border-b border-violet-100 bg-white px-4 py-5 lg:w-64 lg:border-b-0 lg:border-r lg:py-7">
          <div>
            <div className="flex items-center gap-3 px-2">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-800 text-white shadow-sm">
                <Icon name="wallet" className="h-6 w-6" />
              </div>
              <p className="text-lg font-extrabold leading-tight tracking-tight text-violet-950">
                LIPA
                <br />
                AFRICAN
              </p>
            </div>

            <nav
              aria-label="Navigation principale"
              className="mt-6 flex gap-1.5 overflow-x-auto pb-1 lg:mt-9 lg:flex-col lg:space-y-1.5 lg:overflow-visible lg:pb-0"
            >
              {navItems.map((item) => {
                const isActive = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNavClick(item)}
                    className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-semibold transition lg:w-full ${
                      isActive
                        ? 'bg-violet-800 text-white shadow-sm'
                        : 'text-violet-950/80 hover:bg-violet-50 hover:text-violet-950'
                    }`}
                  >
                    <Icon name={item.icon} className="h-5 w-5 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-8 hidden lg:block">
            <div className="rounded-2xl bg-[#E9E3FA] p-4">
              <div className="flex items-start gap-3">
                <Icon name="chat" className="mt-0.5 h-6 w-6 shrink-0 text-violet-800" />
                <div>
                  <p className="text-sm font-bold text-violet-800">Besoin d&apos;aide ?</p>
                  <p className="mt-0.5 text-xs text-violet-950/80">Contacter le support 24/7</p>
                </div>
              </div>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setActiveView('support');
                    navigate('/support');
                  }}
                  className="inline-flex items-center justify-center rounded-lg border border-violet-800 bg-transparent px-4 py-1.5 text-xs font-bold text-violet-800 transition hover:bg-white/60"
                >
                  Contacter
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* ---------------- Contenu principal ---------------- */}
        <div className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="break-words text-2xl font-extrabold tracking-tight text-violet-950 sm:text-4xl">
                Bienvenue, {displayName} 👋
              </h1>
              <p className="mt-1.5 text-sm text-violet-950/80 sm:text-base">
                Voici un aperçu de votre activité aujourd&apos;hui, {todayLabel}
              </p>
            </div>

            <div className="relative flex flex-wrap items-center gap-2.5 sm:gap-3">
              {searchOpen && (
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher..."
                  aria-label="Rechercher"
                  className="w-36 rounded-xl border border-violet-100 bg-white px-3.5 py-2 text-sm text-violet-950 placeholder-violet-400 focus:border-violet-400 focus:outline-none sm:w-48"
                />
              )}
              <button
                type="button"
                onClick={() => {
                  setSearchOpen((prev) => !prev);
                  if (searchOpen) setSearchQuery('');
                }}
                aria-label="Rechercher"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-violet-950 transition hover:bg-white"
              >
                <Icon name="search" className="h-5 w-5" />
              </button>

              <select
                value={activeCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="Choisir une devise"
                className="rounded-xl border border-violet-100 bg-white px-2.5 py-2 text-xs font-bold text-violet-950 focus:border-violet-400 focus:outline-none"
              >
                {allWorldCurrencies.map((cur) => (
                  <option key={cur} value={cur}>
                    {cur}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((prev) => !prev);
                  setUnreadCount(0);
                }}
                aria-label="Notifications"
                className="relative flex h-10 w-10 items-center justify-center rounded-xl text-violet-950 transition hover:bg-white"
              >
                <Icon name="bell" className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-violet-700 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 top-12 z-30 w-72 rounded-2xl border border-violet-100 bg-white p-4 shadow-lg">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-violet-900">
                      Notifications
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-xs font-semibold text-violet-600 hover:underline"
                    >
                      Fermer
                    </button>
                  </div>
                  {transactions.length === 0 ? (
                    <p className="mt-3 text-xs text-violet-800/70">
                      Aucune notification pour le moment.
                    </p>
                  ) : (
                    <ul className="mt-3 max-h-60 space-y-2.5 overflow-y-auto text-xs">
                      {transactions.slice(0, 5).map((tx) => (
                        <li
                          key={tx.id}
                          className="rounded-xl bg-violet-50/70 p-2.5 text-violet-950"
                        >
                          <p className="font-bold">
                            {tx.client_name || 'Client'} ·{' '}
                            {formatAmountWithCurrency(
                              Number(tx.amount) || 0,
                              tx.currency || activeCurrency,
                            )}
                          </p>
                          <p className="mt-0.5 text-[11px] text-violet-800/70">
                            Statut : {tx.status || 'pending'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveView('settings');
                  navigate('/parametres');
                }}
                className="flex items-center gap-2 rounded-xl px-2 py-1 transition hover:bg-white"
              >
                <span className="max-w-[120px] truncate text-sm font-bold text-violet-950">
                  {displayName}
                </span>
                <Icon name="chevronDown" className="h-4 w-4 text-violet-950" />
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={displayName}
                    className="h-11 w-11 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-200 text-sm font-extrabold text-violet-800">
                    {initials}
                  </span>
                )}
              </button>
            </div>
          </header>

          {loadingProfile && (
            <p className="mt-8 text-sm font-medium text-violet-900/70">
              Chargement de ton compte…
            </p>
          )}

          {!loadingProfile && !profile && (
            <p role="alert" className="mt-8 font-semibold text-violet-900">
              Ton profil est introuvable. Vérifie que les migrations Supabase ont bien été
              appliquées.
            </p>
          )}

          {profile && (
            <main className="mt-7 space-y-6">
              {activeView !== 'dashboard' && (
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setActiveView('dashboard')}
                    className="rounded-xl border border-violet-200 bg-white px-3.5 py-2 text-xs font-bold text-violet-900 transition hover:bg-violet-50"
                  >
                    ← Retour au tableau de bord
                  </button>
                </div>
              )}

              {activeView === 'dashboard' && (
                <>
                  {/* Trois cartes de statistiques */}
                  <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
                    <div className={`${CARD_CLASS} p-5`}>
                      <div className="flex items-center justify-between">
                        <span className="text-base font-medium text-violet-950/70">
                          Solde disponible
                        </span>
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-200 text-violet-800">
                          <Icon name="wallet" className="h-5 w-5" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-extrabold text-violet-950 sm:text-4xl">
                        {formatNumber(stats.availableBalance)}{' '}
                        <span className="text-xl font-bold sm:text-2xl">{activeCurrency}</span>
                      </p>
                      <p className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${trendClass}`}>
                        <Icon name="trend" className="h-4 w-4" />
                        {trendLabel}
                      </p>
                    </div>

                    <div className={`${CARD_CLASS} p-5`}>
                      <div className="flex items-center justify-between">
                        <span className="text-base font-medium text-violet-950/70">Total reçu</span>
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-200 text-violet-800">
                          <Icon name="trend" className="h-5 w-5" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-extrabold text-violet-950 sm:text-4xl">
                        {formatNumber(stats.totalReceived)}{' '}
                        <span className="text-xl font-bold sm:text-2xl">{activeCurrency}</span>
                      </p>
                      <p className={`mt-3 flex items-center gap-1.5 text-sm font-medium ${trendClass}`}>
                        <Icon name="trend" className="h-4 w-4" />
                        {trendLabel}
                      </p>
                    </div>

                    <div className={`${CARD_CLASS} p-5`}>
                      <div className="flex items-center justify-between">
                        <span className="text-base font-medium text-violet-950/70">Paiements</span>
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-violet-200 text-violet-800">
                          <Icon name="card" className="h-5 w-5" />
                        </span>
                      </div>
                      <p className="mt-3 text-3xl font-extrabold text-violet-950 sm:text-4xl">
                        {stats.paymentsCount}
                      </p>
                      <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-600">
                        <Icon name="trend" className="h-4 w-4" />+{stats.paymentsThisMonth} ce mois
                      </p>
                    </div>
                  </section>

                  {/* Mon lien LIPA + QR code */}
                  <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    <div className={`${CARD_CLASS} p-5 sm:p-6 lg:col-span-2`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h2 className="text-xl font-extrabold text-violet-950 sm:text-2xl">
                            Mon lien LIPA
                          </h2>
                          <Icon name="info" className="h-4 w-4 text-violet-950/70" />
                        </div>
                        <Icon name="info" className="h-4 w-4 text-violet-950/70" />
                      </div>
                      <p className="mt-1 text-sm text-violet-950/80">
                        Partagez ce lien pour recevoir des paiements instantanément
                      </p>

                      <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#F4F2FC] p-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2.5 px-2 text-sm font-medium text-violet-950 sm:text-base">
                          <Icon name="link" className="h-5 w-5 shrink-0" />
                          <span className="truncate">{paymentUrlLabel}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyLink()}
                          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-violet-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-violet-900"
                        >
                          <Icon name="copy" className="h-4 w-4" />
                          {copiedLink ? 'Copié ✓' : 'Copier'}
                        </button>
                      </div>

                      <p className="mt-3 rounded-lg bg-[#F4F2FC] px-3 py-2 text-xs text-violet-950/80">
                        Ce lien est unique à votre compte et peut être partagé via SMS, WhatsApp ou
                        réseaux sociaux.
                      </p>

                      <p className="mt-3 text-xs font-semibold text-violet-900/70">
                        {Number(profile.link_views ?? 0)} vues · {Number(profile.link_clicks ?? 0)}{' '}
                        clics
                      </p>
                    </div>

                    <QrCard
                      value={paymentUrl}
                      onShare={() => void handleShareLink()}
                      sharedNotice={sharedNotice}
                    />
                  </section>

                  {/* Dernières transactions */}
                  <section className={`${CARD_CLASS} p-5 sm:p-6`}>
                    <div className="mb-4 flex items-center justify-between">
                      <h2 className="text-xl font-extrabold text-violet-950 sm:text-2xl">
                        Dernières Transactions
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveView('transactions')}
                        className="inline-flex items-center gap-1 text-sm font-bold text-violet-800 hover:underline"
                      >
                        Voir tout
                        <Icon name="chevronRight" className="h-4 w-4" />
                      </button>
                    </div>

                    {loadingTransactions ? (
                      <p className="py-8 text-center text-sm text-violet-900/65">
                        Chargement des transactions…
                      </p>
                    ) : filteredTransactions.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-6 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                          <Icon name="clipboard" className="h-9 w-9" />
                        </div>
                        <p className="mt-4 text-lg font-extrabold text-violet-950">
                          Aucune transaction pour le moment
                        </p>
                        <p className="mt-1 text-sm text-violet-950/80">
                          Dès que vous recevrez un paiement, il apparaîtra ici.
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveView('link')}
                          className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-violet-800 px-6 py-3 text-sm font-bold text-white transition hover:bg-violet-900"
                        >
                          <Icon name="plus" className="h-4 w-4" />
                          Créer un lien de paiement
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-violet-100/70">
                        {filteredTransactions.slice(0, 5).map((tx) => {
                          const completed = isCompletedStatus(tx.status);
                          const failed = isFailedStatus(tx.status);
                          return (
                            <div
                              key={tx.id}
                              className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                            >
                              <div>
                                <p className="font-bold text-violet-950">
                                  {tx.client_name || 'Client'}
                                </p>
                                <p className="text-xs text-violet-900/60">
                                  {tx.client_phone || '—'} · {tx.client_country || '—'}
                                </p>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="font-extrabold text-violet-950">
                                  {formatAmountWithCurrency(
                                    Number(tx.amount) || 0,
                                    tx.currency || activeCurrency,
                                  )}
                                </span>
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                    completed
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : failed
                                        ? 'bg-rose-100 text-rose-800'
                                        : 'bg-violet-50 text-violet-700'
                                  }`}
                                >
                                  {completed ? 'Confirmé' : failed ? 'Échoué' : 'En attente'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                </>
              )}

              {activeView === 'transactions' && (
                <TransactionsSectionView
                  profile={profile}
                  transactions={filteredTransactions}
                  loading={loadingTransactions}
                  onAvatarUploaded={(url: string) =>
                    setProfile((previous) => (previous ? { ...previous, avatar_url: url } : previous))
                  }
                />
              )}

              {activeView === 'withdrawals' && <WalletSectionView profile={profile} />}

              {activeView === 'link' && (
                <MyLinkSectionView
                  profile={profile}
                  onSlugChanged={(newSlug: string) =>
                    setProfile((previous) => (previous ? { ...previous, slug: newSlug } : previous))
                  }
                />
              )}

              {activeView === 'clients' && (
                <section className={`${CARD_CLASS} p-6`}>
                  <h2 className="text-base font-bold text-violet-950">Clients</h2>
                  {uniqueClients.length === 0 ? (
                    <p className="mt-3 text-sm text-violet-900/65">
                      Aucun client enregistré pour le moment.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-violet-100/70">
                      {uniqueClients.map((client, idx) => (
                        <div
                          key={`${client.phone}-${idx}`}
                          className="flex items-center justify-between py-3 text-sm"
                        >
                          <div>
                            <p className="font-bold text-violet-950">{client.name}</p>
                            <p className="text-xs text-violet-900/60">
                              {client.phone} · {client.country}
                            </p>
                          </div>
                          <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-800">
                            {client.count} paiement(s)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {activeView === 'settings' && (
                <section className={`${CARD_CLASS} space-y-5 p-6`}>
                  <div>
                    <h2 className="text-base font-bold text-violet-950">Paramètres du compte</h2>
                    <p className="mt-1 text-xs text-violet-900/65">
                      Gérez vos informations de profil.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                    <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3.5">
                      <p className="text-xs text-violet-800/70">Nom affiché</p>
                      <p className="mt-0.5 font-bold text-violet-950">{displayName}</p>
                    </div>
                    <div className="rounded-xl border border-violet-100 bg-violet-50/40 p-3.5">
                      <p className="text-xs text-violet-800/70">E-mail</p>
                      <p className="mt-0.5 font-bold text-violet-950">{profile.email || '—'}</p>
                    </div>
                  </div>

                  <div className="border-t border-violet-100 pt-5">
                    <button
                      type="button"
                      onClick={() => navigate('/parametres')}
                      className="rounded-xl border border-violet-200 bg-white px-4 py-2 text-xs font-bold text-violet-900 transition hover:bg-violet-50"
                    >
                      Ouvrir la page complète des paramètres
                    </button>
                  </div>
                </section>
              )}
            </main>
          )}
        </div>
      </div>
    </div>
  );
}
