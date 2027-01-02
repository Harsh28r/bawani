"use client";

import { useState } from "react";
import { PhotoPeek } from "@/components/PhotoPeek";
import { ago, can, inr, isFieldRole, isPendingOrder, lineTotal, nextStatus, orderAgeDays, statusLabel } from "@/lib/format";
import { useHouse } from "@/lib/store";

const FILTERS: { id: "pending" | "week" | "fortnight" | "other" | "all"; label: string }[] = [
  { id: "pending", label: "Pending" },
  { id: "week", label: "7 days" },
  { id: "fortnight", label: "15 days" },
  { id: "other", label: "Other" },
  { id: "all", label: "All" },
];

function inFilter(status: string | undefined, at: string, filter: (typeof FILTERS)[number]["id"]) {
  const days = orderAgeDays(at);
  if (filter === "pending") return isPendingOrder(status);
  if (filter === "week") return days <= 7;
  if (filter === "fortnight") return days <= 15;
  if (filter === "other") return days > 15;
  return true;
}

export function OrdersView() {
  const { orders, people, customers, products, session, setStatus } = useHouse();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("pending");
  const [query, setQuery] = useState("");
  if (!can(session, "orders")) {
    return (
      <div>
        <header className="page-head">
          <h1>Orders</h1>
          <p className="lede">This login does not have the orders permission. Ask the super admin to enable it on the Team page.</p>
        </header>
      </div>
    );
  }
  const canDispatch = can(session, "dispatch");
  const canApprove = can(session, "approve");
  const ownOnly = isFieldRole(session?.role) && !canDispatch && !canApprove;
  const mine = ownOnly ? orders.filter((order) => order.salesId === session?.id) : orders;
  const needle = query.trim().toLowerCase();
  const shown = mine
    .filter((order) => {
      if (!inFilter(order.status, order.at, filter)) return false;
      if (!needle) return true;
      const customer = customers.find((item) => item.id === order.customerId);
      const sales = people.find((item) => item.id === order.salesId);
      const hay = `${order.code} ${order.place} ${customer?.shop ?? ""} ${customer?.name ?? ""} ${sales?.name ?? ""}`.toLowerCase();
      return hay.includes(needle);
    })
    .sort((a, b) => Number(isPendingOrder(b.status)) - Number(isPendingOrder(a.status)) || +new Date(b.at) - +new Date(a.at));

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">{ownOnly ? "Your book" : "The book"}</p>
        <h1>{ownOnly ? "Orders you wrote" : "Orders"}</h1>
        <p className="lede">
          New orders wait for the super admin, or a login with approve, before they can be packed. Each line shows how many pieces the house still has.
        </p>
      </header>
      <div className="toolbar">
        <div className="filters">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? "chip on" : "chip"}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="field search">
          <span className="sr">Search</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Shop, place, or SR number"
          />
        </label>
      </div>
      <div className="order-list">
        {shown.length === 0 ? <p className="empty">Nothing in this view.</p> : null}
        {shown.map((order) => {
          const customer = customers.find((item) => item.id === order.customerId);
          const sales = people.find((item) => item.id === order.salesId);
          const upcoming = nextStatus(order.status);
          const shots = order.lines.map((line) => ({
            src: line.photo || products.find((item) => item.id === line.productId)?.photo || "",
            alt: `${line.name} × ${line.qty}`,
          }));
          const slides = shots.filter((shot) => shot.src);
          const last = order.activity?.[order.activity.length - 1];
          return (
            <article key={order.id} className={`order-row ${order.status}`}>
              <div>
                <strong>{order.code}</strong>
                <small>{ago(order.at)}</small>
              </div>
              <div>
                <h2>
                  {customer?.shop ?? "Customer"} <span>for {customer?.name}</span>
                </h2>
                <p>
                  {order.place} · {sales?.name}
                  {order.note ? ` · ${order.note}` : ""}
                </p>
                <div className="order-photos">
                  {order.lines.map((line, lineIndex) => {
                    const photo = shots[lineIndex].src;
                    const piece = products.find((item) => item.id === line.productId);
                    const have = line.have ?? (piece ? piece.stock + (order.status === "rejected" ? 0 : line.qty) : 0);
                    const short = line.short ?? Math.max(0, line.qty - have);
                    return (
                      <figure key={`${order.id}-${line.productId}`}>
                        {photo ? (
                          <PhotoPeek src={photo} alt={line.name} width={108} height={144} slides={slides} index={slides.indexOf(shots[lineIndex])} />
                        ) : (
                          <span className="order-photo-miss">{line.name.slice(0, 1)}</span>
                        )}
                        <figcaption>
                          <span>{line.name}</span>
                          <b className="order-qty">{line.qty}</b>
                          <small className={short ? "stock-short" : "stock-ok"}>
                            {short ? `${have} in the house · ${short} short` : `${have} in the house`}
                          </small>
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>
              </div>
              <div className="order-side">
                <strong>{inr(lineTotal(order.lines))}</strong>
                <span className={`stamp ${order.status}`}>{statusLabel(order.status)}</span>
                {last ? <small className="order-by">by {last.by} · {ago(last.at)}</small> : null}
                {order.status === "review" && canApprove ? (
                  <div className="approve-row">
                    <button type="button" className="btn primary small" onClick={() => setStatus(order.id, "placed")}>
                      Send this order
                    </button>
                    <button type="button" className="btn quiet small" onClick={() => setStatus(order.id, "rejected")}>
                      Do not send
                    </button>
                  </div>
                ) : null}
                {upcoming && canDispatch && order.status !== "review" && order.status !== "rejected" ? (
                  <button type="button" className="btn quiet small" onClick={() => setStatus(order.id, upcoming)}>
                    Mark {statusLabel(upcoming).toLowerCase()}
                  </button>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
