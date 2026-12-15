"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { FieldOrder } from "@/lib/field-order";
import { can, inr, isFieldRole, PERMISSIONS, roleLabel } from "@/lib/format";
import type { Permission } from "@/lib/types";
import { Boot, useHouse } from "@/lib/store";

const LINKS: { href: string; label: string; desk: boolean; perm?: Permission }[] = [
  { href: "/floor", label: "Floor", desk: true },
  { href: "/showroom", label: "Showroom", desk: false, perm: "catalog" },
  { href: "/collections", label: "Collections", desk: true, perm: "upload" },
  { href: "/orders", label: "Orders", desk: false, perm: "orders" },
  { href: "/places", label: "Places", desk: true, perm: "places" },
  { href: "/team", label: "Team", desk: true, perm: "team" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const house = useHouse();
  const pathname = usePathname();
  const router = useRouter();
  const { ready, session, leave, resetHouse, receiveFieldOrders, products } = house;
  const [alerts, setAlerts] = useState<FieldOrder[]>([]);
  const seen = useRef<Set<string> | null>(null);
  const receiveRef = useRef(receiveFieldOrders);
  receiveRef.current = receiveFieldOrders;

  useEffect(() => {
    if (!session || isFieldRole(session.role)) return;
    let live = true;
    async function pull() {
      try {
        const response = await fetch("/api/orders", { cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { orders?: FieldOrder[] };
        const list = body.orders ?? [];
        if (!live) return;
        receiveRef.current(list);
        if (!seen.current) {
          seen.current = new Set(list.map((order) => order.id));
          const recent = list.filter((order) => Date.now() - new Date(order.at).getTime() < 2 * 60 * 1000);
          if (recent.length > 0) setAlerts(recent.slice(0, 3));
          return;
        }
        const fresh = list.filter((order) => !seen.current?.has(order.id));
        fresh.forEach((order) => seen.current?.add(order.id));
        if (fresh.length > 0) setAlerts((current) => [...fresh, ...current].slice(0, 3));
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
      pathname.startsWith("/team");
    if (isFieldRole(session.role) && desk) router.replace("/showroom");
  }, [pathname, ready, router, session]);

  if (!ready || !session) return <Boot />;
  const desk =
    pathname.startsWith("/floor") ||
    pathname.startsWith("/collections") ||
    pathname.startsWith("/places") ||
    pathname.startsWith("/team");
  if (isFieldRole(session.role) && desk) return <Boot />;

  const home = isFieldRole(session.role) ? "/showroom" : "/floor";
  const links = LINKS.filter(
    (link) => (!isFieldRole(session.role) || !link.desk) && (!link.perm || can(session, link.perm)),
  );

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
        {!isFieldRole(session.role) && alerts.length > 0 ? (
          <div className="desk-alerts">
            {alerts.map((order) => (
              <article key={order.id}>
                <p>
                  <strong>{order.salesName}</strong> wrote an order for {order.buyer}
                  {order.pin ? ` · Pin ${order.pin}` : ""} · {inr(order.total)}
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
