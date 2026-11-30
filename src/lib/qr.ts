import * as qrcode from 'qrcode';

type QrModule = typeof qrcode;
const lib: QrModule = (qrcode as QrModule & { default?: QrModule }).default ?? qrcode;

// QR code en PNG (data URL), noir sur blanc pour être lu facilement.
export function makeQrDataUrl(text: string, width = 1024): Promise<string> {
  return lib.toDataURL(text, {
    width,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#0B0B0B', light: '#FFFFFF' },
  });
}
