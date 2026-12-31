"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  reportId: string | null;
  isRead: boolean;
  createdAt: string;
}

export default function NotificationsPage() {
  const [user, setUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch("/api/notifications").then((r) => r.json()),
    ])
      .then(([me, n]) => {
        setUser(me.user ?? null);
        setItems(Array.isArray(n.notifications) ? n.notifications : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const markAllRead = async () => {
    const res = await fetch("/api/notifications", { method: "PATCH" });
    if (res.ok) {
      setItems((prev) => prev.map((i) => ({ ...i, isRead: true })));
    }
  };

  return (
    <AppShell user={user}>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#5B1A03]">Notifications</h1>
            <p className="text-sm text-[#84452E]">Updates on your research activity</p>
          </div>
          {items.some((i) => !i.isRead) && (
            <button
              type="button"
              onClick={markAllRead}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#EED49B] bg-white px-3.5 py-1.5 text-xs font-bold text-[#5B1A03] hover:bg-[#FFC15C]/50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-[#84452E]">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#EE7022]" />
            Loading…
          </div>
        ) : !user ? (
          <div className="rounded-3xl border border-[#EED49B] bg-white p-8 text-center text-sm text-[#84452E]">
            Please <Link href="/login" className="font-bold text-[#5B1A03] underline">log in</Link> to view notifications.
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#EED49B] bg-white p-8 text-center text-sm text-[#84452E]">
            No notifications yet.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {items.map((item) => (
              <li
                key={item.id}
                className={`flex items-start gap-3 rounded-3xl border p-4 ${
                  item.isRead
                    ? "border-[#EED49B] bg-white"
                    : "border-[#EE7022]/60 bg-[#FFC15C]/30"
                }`}
              >
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#5B1A03]" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-[#5B1A03]">{item.title}</div>
                  <div className="mt-0.5 text-xs text-[#84452E]">{item.message}</div>
                  <div className="mt-1 flex items-center gap-3 text-[11px] text-[#84452E]">
                    <span>{new Date(item.createdAt).toLocaleString()}</span>
                    {item.reportId && (
                      <Link
                        href={`/reports/${item.reportId}`}
                        className="font-bold text-[#5B1A03] underline decoration-[#EE7022] underline-offset-2"
                      >
                        Open
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
