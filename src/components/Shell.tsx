"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FieldOrder } from "@/lib/field-order";
import { ago, can, inr, isFieldRole, PERMISSIONS, roleLabel, statusLabel } from "@/lib/format";
import { houseKeyHeaders } from "@/lib/house-key";
import type { OrderStatus, Permission } from "@/lib/types";
import { Boot, useHouse } from "@/lib/store";

type Note = {
  id: string;
  kind: "order" | "status";
  title: string;
  sub: string;
  orderId?: string;
  at: string;
};

const CLEARED_KEY = "sutra-notices-cleared";

function readCleared(): Set<string> {
  try {
    const raw = localStorage.getItem(CLEARED_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

function VersionWatch() {
  const [update, setUpdate] = useState(false);
  const baseline = useRef<string | null>(null);

  useEffect(() => {
    let live = true;
    async function check() {
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { web?: string };
        const tag = body.web ?? "";
        if (!tag) return;
        if (baseline.current === null) {
          baseline.current = tag;
        } else if (baseline.current !== tag && live) {
          setUpdate(true);
        }
      } catch {
        /* version checks are best-effort */
      }
    }
    void check();
    const timer = window.setInterval(() => void check(), 60000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, []);

  if (!update) return null;
  return (
    <div className="update-bar">
      <span>A new version of Bhavani is live.</span>
      <button type="button" onClick={() => window.location.reload()}>
        Refresh now
      </button>
    </div>
  );
}

const LINKS: { href: string; label: string; desk: boolean; perm?: Permission }[] = [
  { href: "/floor", label: "Floor", desk: true },
  { href: "/showroom", label: "Showroom", desk: false, perm: "catalog" },
  { href: "/collections", label: "Collections", desk: true, perm: "upload" },
  { href: "/orders", label: "Orders", desk: false, perm: "orders" },
  { href: "/places", label: "Places", desk: true, perm: "places" },
  { href: "/team", label: "Team", desk: true, perm: "team" },
  { href: "/permissions", label: "Permissions", desk: true, perm: "team" },
  { href: "/settings", label: "Settings", desk: true },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const house = useHouse();
  const pathname = usePathname();
  const router = useRouter();
  const { ready, session, leave, resetHouse, receiveFieldOrders, products, orders } = house;
  const [alerts, setAlerts] = useState<FieldOrder[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [bellOpen, setBellOpen] = useState(false);
  const [cleared, setCleared] = useState<Set<string>>(readCleared);
  const seen = useRef<Set<string> | null>(null);
  const statuses = useRef<Map<string, string>>(new Map());
  const bellRef = useRef<HTMLDivElement | null>(null);
  const receiveRef = useRef(receiveFieldOrders);
  receiveRef.current = receiveFieldOrders;

  useEffect(() => {
    if (!session || !can(session, "orders")) return;
    let live = true;
    async function pull() {
      try {
        const response = await fetch("/api/orders", { cache: "no-store", headers: houseKeyHeaders() });
        if (!response.ok) return;
        const body = (await response.json()) as { orders?: FieldOrder[] };
        const list = body.orders ?? [];
        if (!live) return;
        receiveRef.current(list);
        if (!seen.current) {
          seen.current = new Set(list.map((order) => order.id));
          statuses.current = new Map(list.map((order) => [order.id, order.status ?? "placed"]));
          const recent = list.filter((order) => Date.now() - new Date(order.at).getTime() < 2 * 60 * 1000);
          if (recent.length > 0) {
            setNotes((current) => [...recent.map(orderNote), ...current].slice(0, 40));
            if (!isFieldRole(session?.role)) setAlerts(recent.slice(0, 3));
          }
          return;
        }
        const fresh: FieldOrder[] = [];
        const moved: { order: FieldOrder; from: string }[] = [];
        for (const order of list) {
          const next = order.status ?? "placed";
          const prev = statuses.current.get(order.id);
          if (!seen.current.has(order.id)) {
            fresh.push(order);
          } else if (prev !== undefined && prev !== next) {
            moved.push({ order, from: prev });
          }
          statuses.current.set(order.id, next);
          seen.current.add(order.id);
        }
        const additions: Note[] = [
          ...fresh.map(orderNote),
          ...moved.map(({ order, from }) => ({
            id: `s-${order.id}-${order.status ?? "placed"}`,
            kind: "status" as const,
            title: `${order.code} moved`,
            sub: `${statusLabel(from as OrderStatus)} → ${statusLabel((order.status ?? "placed") as OrderStatus)}`,
            orderId: order.id,
            at: new Date().toISOString(),
          })),
        ];
        if (additions.length > 0) {
          setNotes((current) => {
            const have = new Set(current.map((note) => note.id));
            return [...additions.filter((note) => !have.has(note.id)), ...current].slice(0, 40);
          });
        }
        if (fresh.length > 0 && !isFieldRole(session?.role)) {
          setAlerts((current) => [...fresh, ...current].slice(0, 3));
        }
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          for (const order of fresh) {
            new Notification(`${order.salesName} wrote an order`, {
              body: `${order.buyer} · ${order.place || order.shop} · ${inr(order.total)}`,
              tag: order.id,
            });
          }
          for (const { order, from } of moved) {
            new Notification(`${order.code} moved`, {
              body: `${statusLabel(from as OrderStatus)} → ${statusLabel((order.status ?? "placed") as OrderStatus)}`,
              tag: `s-${order.id}-${order.status ?? "placed"}`,
            });
          }
        }
      } catch {
        /* the desk will try again */
      }
    }
    void pull();
    const timer = window.setInterval(() => void pull(), 6000);
    return () => {
      live = false;
      window.clearInterval(timer);
    };
  }, [session]);

  useEffect(() => {
    if (!session || !can(session, "orders")) return;
    if (typeof Notification === "undefined" || Notification.permission !== "default") return;
    void Notification.requestPermission();
  }, [session]);

  useEffect(() => {
    if (!bellOpen) return;
    function onDown(event: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) setBellOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [bellOpen]);

  function orderNote(order: FieldOrder): Note {
    return {
      id: `o-${order.id}`,
      kind: "order",
      title: `${order.salesName} wrote an order`,
      sub: `${order.buyer} · ${order.place || order.shop} · ${inr(order.total)}`,
      orderId: order.id,
      at: new Date().toISOString(),
    };
  }

  function dismissNote(id: string) {
    setCleared((current) => {
      const next = new Set(current);
      next.add(id);
      try {
        localStorage.setItem(CLEARED_KEY, JSON.stringify([...next].slice(-300)));
      } catch {
        /* keep it in memory */
      }
      return next;
    });
  }

  function clearNotes() {
    setNotes((current) => {
      setCleared((prev) => {
        const next = new Set(prev);
        current.forEach((note) => next.add(note.id));
        try {
          localStorage.setItem(CLEARED_KEY, JSON.stringify([...next].slice(-300)));
        } catch {
          /* keep it in memory */
        }
        return next;
      });
      return current;
    });
  }

  const unread = notes.filter((note) => !cleared.has(note.id)).length;

  function noteThumbs(note: Note) {
    const order = orders.find((item) => item.id === note.orderId);
    if (!order) return null;
    const thumbs = order.lines
      .map((line) => {
        const product = products.find((item) => item.id === line.productId);
        return product?.photo ? (
          <Image key={`${note.id}-${line.productId}`} src={product.photo} alt={line.name} width={34} height={44} unoptimized />
        ) : null;
      })
      .filter(Boolean);
    return thumbs.length > 0 ? <div className="note-thumbs">{thumbs}</div> : null;
  }

  useEffect(() => {
    if (!ready) return;
    if (!session) {
      localStorage.removeItem("sutra-session");
      if (pathname !== "/") router.replace("/");
      return;
    }
    const desk =
      pathname.startsWith("/floor") ||
      pathname.startsWith("/collections") ||
      pathname.startsWith("/places") ||
      pathname.startsWith("/team") ||
      pathname.startsWith("/permissions") ||
      pathname.startsWith("/settings");
    if (isFieldRole(session.role) && desk) router.replace("/showroom");
  }, [pathname, ready, router, session]);

  if (!ready || !session) return <Boot />;
  const desk =
    pathname.startsWith("/floor") ||
    pathname.startsWith("/collections") ||
    pathname.startsWith("/places") ||
    pathname.startsWith("/team") ||
    pathname.startsWith("/permissions") ||
    pathname.startsWith("/settings");
  if (isFieldRole(session.role) && desk) return <Boot />;

  const home = isFieldRole(session.role) ? "/showroom" : "/floor";
  const links = LINKS.filter((link) => {
    if (isFieldRole(session.role) && link.desk) return false;
    if (link.href === "/settings" && !can(session, "upload") && !can(session, "sections")) return false;
    return !link.perm || can(session, link.perm);
  });

  return (
    <div className="shell">
      <aside className="nav">
        <Link href={home} className="brand">
          <Image src="/logo.jpg" alt="Bhavani" width={44} height={44} className="brand-logo" />
          <span className="brand-copy">
            <span>Bhavani</span>
            <small>Shree Bhavani Sari</small>
          </span>
        </Link>
        <nav className="nav-links">
          {links.map((link) => {
            const on = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link key={link.href} href={link.href} aria-current={on ? "page" : undefined}>
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="nav-foot">
          <strong>{session.name}</strong>
          <span>
            {roleLabel(session.role)} · {PERMISSIONS.filter((perm) => can(session, perm.id)).length} of {PERMISSIONS.length} permissions
          </span>
          {session.role === "super" ? (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                if (window.confirm("Put the sample house back on this browser?")) resetHouse();
              }}
            >
              Restore sample
            </button>
          ) : null}
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              leave();
              router.push("/");
            }}
          >
            Sign out
          </button>
        </div>
      </aside>
      <div className="stage">
        <VersionWatch />
        {can(session, "orders") ? (
          <div className="bell-wrap" ref={bellRef}>
            <button
              type="button"
              className="bell-btn"
              onClick={() => setBellOpen((open) => !open)}
              aria-label="Notifications"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
              </svg>
              {unread > 0 ? <span className="bell-badge">{unread > 9 ? "9+" : unread}</span> : null}
            </button>
            {bellOpen ? (
              <div className="bell-panel">
                <header className="bell-head">
                  <strong>Notifications</strong>
                  {notes.length > 0 ? (
                    <button type="button" className="text-btn" onClick={clearNotes}>
                      Clear all
                    </button>
                  ) : null}
                </header>
                {notes.length === 0 ? (
                  <p className="empty">All quiet — new orders and updates will land here.</p>
                ) : (
                  <ul className="note-list">
                    {notes.map((note) => (
                      <li key={note.id} className={cleared.has(note.id) ? "note read" : "note"}>
                        <div className="note-body">
                          <strong>{note.title}</strong>
                          <span>{note.sub}</span>
                          <small>{ago(note.at)}</small>
                        </div>
                        <div className="note-side">
                          {noteThumbs(note)}
                          {note.orderId ? (
                            <Link href="/orders" onClick={() => dismissNote(note.id)}>
                              Open
                            </Link>
                          ) : null}
                          <button type="button" onClick={() => dismissNote(note.id)} aria-label="Dismiss">
                            ×
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        ) : null}
        {!isFieldRole(session.role) && alerts.length > 0 ? (
          <div className="desk-alerts">
            {alerts.map((order) => (
              <article key={order.id}>
                <p>
                  <strong>{order.salesName}</strong> wrote an order for <em>{order.buyer}</em>
                  {order.pin ? ` · Pin ${order.pin}` : ""} · <b>{inr(order.total)}</b>
                </p>
                <div className="alert-thumbs">
                  {order.lines.slice(0, 3).map((line) => {
                    const product = products.find((item) => item.id === line.id);
                    return product?.photo ? (
                      <Image key={`${order.id}-${line.id}`} src={product.photo} alt={line.name} width={40} height={52} unoptimized />
                    ) : null;
                  })}
                </div>
                <div>
                  <Link href="/orders" onClick={() => setAlerts((current) => current.filter((item) => item.id !== order.id))}>
                    Open
                  </Link>
                  <button type="button" onClick={() => setAlerts((current) => current.filter((item) => item.id !== order.id))}>
                    Hide
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}
        {children}
      </div>
    </div>
  );
}
