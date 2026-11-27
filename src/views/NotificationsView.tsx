import React, { useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export const NotificationsView: React.FC = () => {
  const { notifications } = useAuth();
  const [pushStatus, setPushStatus] = useState<string>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return window.Notification.permission;
    }
    return 'unsupported';
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { isRead: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  };

  const markAllRead = async () => {
    const unread = notifications.filter((n) => !n.isRead && n.id);
    await Promise.all(
      unread.map((n) => updateDoc(doc(db, 'notifications', n.id!), { isRead: true }))
    ).catch((err) => handleFirestoreError(err, OperationType.UPDATE, 'notifications'));
  };

  const removeNotification = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
    }
  };

  const enableBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushStatus('unsupported');
      return;
    }
    const perm = await window.Notification.requestPermission();
    setPushStatus(perm);
    if (perm === 'granted') {
      new window.Notification('Refugee Talent Connect', {
        body: 'Notifications enabled for job updates, interviews, and messages.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[#168BFF] dark:text-[#8DEBFF] text-xs font-semibold mb-1">
            <Bell className="w-4 h-4" />
            <span>Real-Time Activity Center</span>
          </div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#071B49] dark:text-white">
            Notifications ({unreadCount} unread)
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pushStatus !== 'unsupported' && pushStatus !== 'granted' && (
            <button
              type="button"
              onClick={() => void enableBrowserNotifications()}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#123C94] text-xs font-semibold hover:bg-slate-50 dark:hover:bg-[#123C94]/40 cursor-pointer"
            >
              Enable Browser Alerts
            </button>
          )}
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllRead()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#168BFF] text-white text-xs font-semibold hover:bg-[#123C94] cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All Read
            </button>
          )}
        </div>
      </section>

      <section className="bg-white dark:bg-[#071B49] border border-slate-200 dark:border-[#123C94] rounded-2xl p-6">
        {notifications.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-300 text-center py-6">
            You have no notifications yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-[#123C94]">
            {notifications.map((n) => {
              const ts = (n.createdAt as { seconds?: number })?.seconds;
              return (
                <div
                  key={n.id}
                  className={`py-4 flex items-start justify-between gap-4 ${
                    !n.isRead ? 'font-medium' : 'opacity-80'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#168BFF] shrink-0" />
                      )}
                      <p className="font-display text-sm font-bold text-[#071B49] dark:text-white">
                        {n.title}
                      </p>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
                      {n.body}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                      {n.type.replace('_', ' ')} {ts ? `· ${new Date(ts * 1000).toLocaleString()}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!n.isRead && n.id && (
                      <button
                        type="button"
                        onClick={() => void markRead(n.id!)}
                        className="text-xs text-[#168BFF] font-semibold hover:underline cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                    {n.id && (
                      <button
                        type="button"
                        onClick={() => void removeNotification(n.id!)}
                        aria-label="Delete notification"
                        className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
