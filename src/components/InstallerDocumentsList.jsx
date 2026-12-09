import { useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import { InAppFileViewerDialog } from '@/components/InAppFileViewer';

export default function InstallerDocumentsList({ documents, names, title = 'Proof of approved installer status' }) {
  const [viewer, setViewer] = useState(null);
  const list = Array.isArray(documents) ? documents.filter(Boolean) : [];
  const labelFor = (index) => (Array.isArray(names) && names[index]) || `Document ${index + 1}`;

  return (
    <section className="mt-6 rounded-2xl border border-border p-4">
      <h3 className="font-semibold">{title}</h3>
      {!list.length ? (
        <p className="mt-2 text-sm text-muted-foreground">No documents were uploaded with this profile.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {list.map((uri, index) => (
            <li key={uri} className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-2.5">
              <FileText className="h-4 w-4 shrink-0 text-accent" />
              <span className="min-w-0 flex-1 truncate text-sm" title={labelFor(index)}>{labelFor(index)}</span>
              <button
                type="button"
                onClick={() => setViewer({
                  fileUri: uri,
                  fileName: labelFor(index),
                  title: labelFor(index),
                })}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:border-accent hover:text-accent"
              >
                <Eye className="h-3.5 w-3.5" />
                View
              </button>
            </li>
          ))}
        </ul>
      )}
      <InAppFileViewerDialog
        open={Boolean(viewer)}
        onOpenChange={(open) => {
          if (!open) setViewer(null);
        }}
        title={viewer?.title || 'Document'}
        fileUri={viewer?.fileUri}
        fileName={viewer?.fileName}
      />
    </section>
  );
}
