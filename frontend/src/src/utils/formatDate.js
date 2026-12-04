export function formatUtcTime(isoOrLabel) {
  if (!isoOrLabel) return '';
  if (typeof isoOrLabel === 'string' && isoOrLabel.includes('UTC')) {
    return isoOrLabel;
  }
  const date = new Date(isoOrLabel);
  if (Number.isNaN(date.getTime())) return String(isoOrLabel);
  const hours = String(date.getUTCHours()).padStart(2, '0');
  const minutes = String(date.getUTCMinutes()).padStart(2, '0');
  return `${hours}:${minutes} UTC`;
}
