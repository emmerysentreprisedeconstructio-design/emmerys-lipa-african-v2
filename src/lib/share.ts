export const shareMessage = (link: string): string =>
  `Tu peux me payer facilement avec mon lien LIPA : ${link}`;

export const whatsappUrl = (link: string): string =>
  `https://wa.me/?text=${encodeURIComponent(shareMessage(link))}`;

export const facebookUrl = (link: string): string =>
  `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;

export const smsUrl = (link: string): string =>
  `sms:?&body=${encodeURIComponent(shareMessage(link))}`;

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Solution de secours pour les anciens navigateurs.
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
