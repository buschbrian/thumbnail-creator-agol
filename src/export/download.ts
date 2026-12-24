export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  // Kept out of the page: an open dialog cancels clicks made outside itself.
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
