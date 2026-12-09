import { useEffect, useState } from 'react';
import { Eye, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { base44 } from '@/api/base44Client';

function guessKind(nameOrUrl = '') {
  const value = String(nameOrUrl || '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(value)) return 'image';
  if (/\.(pdf)(\?|$)/i.test(value)) return 'pdf';
  return 'other';
}

/**
 * Open private Base44 file URIs or public media URLs inside Connect (dialog),
 * never in a separate Base44 browser tab.
 */
export async function resolveInAppFileUrl({ fileUri, url }) {
  if (url) return String(url);
  if (!fileUri) throw new Error('No file to open');
  const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
  if (!signed_url) throw new Error('No link returned');
  return signed_url;
}

export function InAppFileViewerDialog({
  open,
  onOpenChange,
  title = 'Document',
  fileUri,
  url,
  fileName,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [src, setSrc] = useState('');
  const kind = guessKind(fileName || url || fileUri || src);

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';

    async function load() {
      if (!open) return;
      setLoading(true);
      setError('');
      setSrc('');
      try {
        const resolved = await resolveInAppFileUrl({ fileUri, url });
        if (cancelled) return;
        // Prefer a same-origin blob URL so the browser chrome stays on Connect.
        try {
          const response = await fetch(resolved);
          if (!response.ok) throw new Error(`Fetch failed (${response.status})`);
          const blob = await response.blob();
          objectUrl = URL.createObjectURL(blob);
          if (!cancelled) setSrc(objectUrl);
        } catch {
          if (!cancelled) setSrc(resolved);
        }
      } catch {
        if (!cancelled) setError('That file could not be opened. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, fileUri, url]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] w-[min(960px,96vw)] max-w-none flex-col gap-3 overflow-hidden p-4 sm:p-5">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="truncate">{title}</DialogTitle>
          <DialogDescription className="truncate">
            {fileName || 'Viewing inside FastAmps Connect'}
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-[50vh] flex-1 overflow-auto rounded-xl border border-border bg-muted/40">
          {loading ? (
            <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Opening…
            </div>
          ) : error ? (
            <div className="flex min-h-[50vh] items-center justify-center px-4 text-center text-sm text-destructive" role="alert">
              {error}
            </div>
          ) : kind === 'image' ? (
            <img src={src} alt={fileName || title} className="mx-auto max-h-[75vh] w-auto max-w-full object-contain p-2" />
          ) : (
            <iframe
              title={fileName || title}
              src={src}
              className="h-[75vh] w-full border-0 bg-white"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function InAppFileViewButton({
  fileUri,
  url,
  fileName,
  title,
  className = '',
  children = 'View',
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className || 'inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:border-accent hover:text-accent'}
      >
        <Eye className="h-3.5 w-3.5" />
        {children}
      </button>
      <InAppFileViewerDialog
        open={open}
        onOpenChange={setOpen}
        title={title || 'Document'}
        fileUri={fileUri}
        url={url}
        fileName={fileName}
      />
    </>
  );
}

export function InAppMediaThumb({
  src,
  alt,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  if (!src) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`group relative block w-full text-left ${className}`}
        aria-label={`View ${alt || 'photo'} in FastAmps Connect`}
      >
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          width="720"
          height="520"
          className="h-40 w-full rounded-2xl border border-border bg-muted object-contain"
        />
        <span className="absolute bottom-2 right-2 rounded-full bg-black/70 p-2 text-white">
          <Eye className="h-4 w-4" />
        </span>
      </button>
      <InAppFileViewerDialog
        open={open}
        onOpenChange={setOpen}
        title={alt || 'Photo'}
        url={src}
        fileName={alt}
      />
    </>
  );
}
