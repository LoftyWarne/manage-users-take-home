// No native "save blob" API — synthesise an off-DOM <a download>,
// click it, then revoke the object URL to free the blob.
export function downloadBlob(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
