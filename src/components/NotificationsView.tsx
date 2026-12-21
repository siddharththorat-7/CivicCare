import { useState, type FormEvent } from 'react';
import { Bell, Check, Send } from 'lucide-react';
import type { AppNotification, NotificationCategory } from '../types/healthcare';

interface NotificationsViewProps {
  notifications: AppNotification[];
  onCreate: (input: Omit<AppNotification, 'id' | 'ownerId' | 'read' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onMarkRead: (id: string, read: boolean) => Promise<void>;
}

export function NotificationsView({ notifications, onCreate, onMarkRead }: NotificationsViewProps) {
  const [filter, setFilter] = useState<'all' | NotificationCategory>('all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState<NotificationCategory>('medicine');
  const [scheduledFor, setScheduledFor] = useState('2026-12-21 08:00');
  const [saving, setSaving] = useState(false);
  const [pushStatus, setPushStatus] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'Browser notifications unavailable in this context; in-app fallback active.';
    }
    return `Browser push permission: ${window.Notification.permission}`;
  });

  const fcmConfigured = Boolean(import.meta.env.VITE_FCM_VAPID_KEY);
  const visible = notifications.filter((n) => filter === 'all' || n.category === filter);

  const handleEnableBrowserNotifications = async () => {
    if (!('Notification' in window)) {
      setPushStatus('Browser Notification API unavailable; using free in-app reminders.');
      return;
    }
    const perm = await window.Notification.requestPermission();
    setPushStatus(`Browser push permission: ${perm}${fcmConfigured ? ' (FCM VAPID key present)' : ' (set VITE_FCM_VAPID_KEY for background FCM push)'}`);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    setSaving(true);
    try {
      await onCreate({
        title: title.trim(),
        message: message.trim(),
        category,
        channel: fcmConfigured ? 'fcm-ready' : 'in-app',
        scheduledFor,
      });
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        new window.Notification(title.trim(), { body: message.trim() });
      }
      setTitle('');
      setMessage('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">Notifications & Reminders</h1>
          <p className="text-sm text-[#4B606B] mt-1 tabular-nums">
            {notifications.filter((n) => !n.read).length} unread · In-app fallback active when external channels are unconfigured
          </p>
        </div>
        <button
          type="button"
          onClick={handleEnableBrowserNotifications}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#0F1D24] bg-white border border-[#E2E8EC] rounded-md hover:bg-[#F6F8F9] whitespace-nowrap"
        >
          <Bell className="w-3.5 h-3.5 text-[#0B6E69]" />
          Enable browser alerts
        </button>
      </div>

      <p className="text-xs text-[#6E818B] font-mono">{pushStatus}</p>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAEFF2] rounded-md w-fit">
        {(['all', 'medicine', 'appointment', 'emergency', 'system'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap ${
              filter === cat ? 'bg-white text-[#0F1D24] shadow-sm' : 'text-[#4B606B] hover:text-[#0F1D24]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC]">
          {visible.length === 0 ? (
            <div className="p-8 text-sm text-[#6E818B] text-center">No notifications in this category.</div>
          ) : (
            visible.map((n) => (
              <div
                key={n.id}
                className={`p-5 flex items-start justify-between gap-4 ${n.read ? 'bg-white' : 'bg-[#EAF4F3]/40'}`}
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#0F1D24]">
                    {n.title}
                    {!n.read && <span className="ml-2 text-xs font-normal text-[#0B6E69]">· Unread</span>}
                  </p>
                  <p className="text-xs text-[#6E818B] tabular-nums">
                    <span className={n.category === 'emergency' ? 'text-[#991B1B] font-medium capitalize' : 'capitalize'}>
                      {n.category}
                    </span>{' '}
                    · {n.channel} · {n.scheduledFor}
                  </p>
                  <p className="text-sm text-[#4B606B] pt-1">{n.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onMarkRead(n.id, !n.read)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-[#E2E8EC] rounded-md bg-white hover:bg-[#F6F8F9] whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  {n.read ? 'Mark unread' : 'Mark read'}
                </button>
              </div>
            ))
          )}
        </div>

        <div className="lg:col-span-4 space-y-5">
          <form onSubmit={handleSubmit} className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#0F1D24]">
              <Send className="w-4 h-4 text-[#0B6E69]" />
              <h2 className="text-base font-semibold">Create reminder</h2>
            </div>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Reminder title"
              className="w-full h-10 px-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as NotificationCategory)}
              className="w-full h-10 px-3 text-sm bg-white border border-[#E2E8EC] rounded-md"
            >
              <option value="medicine">Medicine reminder</option>
              <option value="appointment">Appointment reminder</option>
              <option value="emergency">Emergency notification</option>
              <option value="system">System notice</option>
            </select>
            <input
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              placeholder="2026-12-21 08:00"
              className="w-full h-10 px-3 text-sm font-mono border border-[#E2E8EC] rounded-md"
            />
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Message details..."
              className="w-full p-3 text-sm border border-[#E2E8EC] rounded-md"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#0B6E69] rounded-md hover:bg-[#085450] disabled:opacity-60"
            >
              {saving ? 'Sending...' : 'Schedule in-app alert'}
            </button>
          </form>

          <div className="bg-white border border-[#E2E8EC] rounded-lg p-5 space-y-2.5 text-xs text-[#4B606B]">
            <h3 className="text-sm font-semibold text-[#0F1D24]">Delivery cost policy</h3>
            <p><strong className="text-[#0F1D24]">In-App & Web Push (FCM):</strong> Free tier available.</p>
            <p><strong className="text-[#92400E]">SMS / WhatsApp / Email:</strong> Not assumed free. External providers bill per message or monthly tier and remain disabled unless explicitly configured.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
