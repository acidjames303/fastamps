import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useInstaller } from '@/hooks/useInstaller';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';

function kindLabel(kind) {
  if (kind === 'claim_approved') return 'Approved';
  if (kind === 'claim_rejected') return 'Not approved';
  if (kind === 'claim_needs_information') return 'Action needed';
  return 'Update';
}

export default function NotificationBell() {
  const queryClient = useQueryClient();
  const { data: identity } = useInstaller();
  const email = identity?.user?.email;
  const [open, setOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['installer-notifications', email],
    enabled: Boolean(email),
    refetchInterval: 60_000,
    queryFn: async () => {
      const response = await base44.functions.invoke('manage-installer-notifications', { action: 'list' });
      return response?.data || response || { notifications: [], unread: 0 };
    },
  });

  const notifications = data?.notifications || [];
  const unread = data?.unread || 0;
  const preview = useMemo(() => notifications.slice(0, 6), [notifications]);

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

  if (!email) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative h-11 w-11 inline-flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
          aria-label={unread ? `${unread} unread notifications` : 'Notifications'}
        >
          <Bell className="w-5 h-5" />
          {unread > 0 && (
            <span className="absolute right-2 top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-white">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(22rem,calc(100vw-1.5rem))] border-border bg-popover p-0 shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <div className="text-sm font-semibold">Notifications</div>
            <div className="text-[11px] text-muted-foreground">{unread ? `${unread} unread` : 'You are up to date'}</div>
          </div>
          {unread > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={markAll.isPending}
              onClick={() => markAll.mutate()}
              className="h-8 px-2 text-xs text-muted-foreground"
            >
              {markAll.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><CheckCheck className="mr-1 h-3.5 w-3.5" />Mark all</>}
            </Button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : preview.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              Claim status updates will appear here and by email.
            </div>
          ) : (
            preview.map((item) => (
              <Link
                key={item.id}
                to={item.deep_link || '/installs'}
                onClick={() => {
                  setOpen(false);
                  if (!item.read_at) markRead.mutate(item.id);
                }}
                className={`block border-b border-border/70 px-4 py-3 transition-colors hover:bg-muted/50 ${item.read_at ? 'opacity-80' : 'bg-primary/5'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-accent">{kindLabel(item.kind)}</span>
                  {!item.read_at && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden />}
                </div>
                <div className="mt-1 text-sm font-medium text-foreground">{item.title}</div>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{item.body}</p>
              </Link>
            ))
          )}
        </div>
        <div className="border-t border-border px-3 py-2">
          <Button asChild variant="ghost" className="h-9 w-full justify-center text-xs text-accent">
            <Link to="/notifications" onClick={() => setOpen(false)}>View all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
