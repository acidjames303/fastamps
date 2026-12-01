import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useInstaller } from '@/hooks/useInstaller';
import OnboardingCard from '@/components/OnboardingCard';
import { Button } from '@/components/ui/button';

function kindMeta(kind) {
  if (kind === 'claim_approved') return { label: 'Approved', className: 'text-emerald-700 dark:text-emerald-200 bg-emerald-400/15' };
  if (kind === 'claim_rejected') return { label: 'Not approved', className: 'text-red-700 dark:text-red-200 bg-red-400/15' };
  if (kind === 'claim_needs_information') return { label: 'Action needed', className: 'text-amber-800 dark:text-amber-200 bg-amber-400/15' };
  return { label: 'Update', className: 'text-muted-foreground bg-muted' };
}

export default function Notifications() {
  const queryClient = useQueryClient();
  const { data: identity, isLoading: loadingIdentity } = useInstaller();
  const email = identity?.user?.email;
  const installer = identity?.installer;

  const { data, isLoading } = useQuery({
    queryKey: ['installer-notifications', email],
    enabled: Boolean(email),
    queryFn: async () => {
      const response = await base44.functions.invoke('manage-installer-notifications', { action: 'list' });
      return response?.data || response || { notifications: [], unread: 0 };
    },
  });

  const markRead = useMutation({
    mutationFn: async (notificationId) => {
      await base44.functions.invoke('manage-installer-notifications', {
        action: 'mark_read',
        notification_id: notificationId,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['installer-notifications', email] });
    },
  });

  const markAll = useMutation({
    mutationFn: async () => {
      await base44.functions.invoke('manage-installer-notifications', { action: 'mark_all_read' });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['installer-notifications', email] });
    },
  });

  if (loadingIdentity) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!installer) return <OnboardingCard user={identity?.user} />;

  const notifications = data?.notifications || [];
  const unread = data?.unread || 0;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.22em] text-accent">Stay informed</div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Notifications</h1>
          <p className="mt-2 text-muted-foreground">
            Claim decisions arrive here and by email. Native push will use the same inbox once App Store / Play Store wrappers are live.
          </p>
        </div>
        {unread > 0 && (
          <Button
            type="button"
            variant="outline"
            disabled={markAll.isPending}
            onClick={() => markAll.mutate()}
            className="border-border"
          >
            {markAll.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCheck className="mr-2 h-4 w-4" />}
            Mark all read
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading notifications…</div>
      ) : notifications.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-border bg-muted/40 p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-accent" />
          <h2 className="mt-4 text-lg font-semibold">No notifications yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            When FastAmps approves, rejects, or asks for more information on an install, you will see it here.
          </p>
          <Button asChild className="mt-6 bg-primary text-white">
            <Link to="/register-install">Register an install</Link>
          </Button>
        </section>
      ) : (
        <section className="space-y-3">
          {notifications.map((item) => {
            const meta = kindMeta(item.kind);
            return (
              <article
                key={item.id}
                className={`rounded-2xl border border-border p-5 ${item.read_at ? 'bg-muted/50' : 'bg-primary/5'}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${meta.className}`}>
                    {meta.label}
                  </span>
                  {item.serial_number && (
                    <span className="text-xs text-muted-foreground">Serial {item.serial_number}</span>
                  )}
                  <span className="text-xs text-muted-foreground/70">
                    {item.created_date ? new Date(item.created_date).toLocaleString('en-GB') : ''}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-semibold">{item.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild size="sm" className="bg-primary text-white">
                    <Link
                      to={item.deep_link || '/installs'}
                      onClick={() => {
                        if (!item.read_at) markRead.mutate(item.id);
                      }}
                    >
                      Open
                    </Link>
                  </Button>
                  {!item.read_at && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={markRead.isPending}
                      onClick={() => markRead.mutate(item.id)}
                      className="border-border"
                    >
                      Mark read
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
