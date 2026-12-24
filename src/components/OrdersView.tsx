"use client";

import { useState } from "react";
import { PhotoPeek } from "@/components/PhotoPeek";
import { ago, can, inr, isFieldRole, lineTotal, nextStatus, statusLabel } from "@/lib/format";
import { useHouse } from "@/lib/store";
import type { OrderStatus } from "@/lib/types";

const FILTERS: { id: "all" | OrderStatus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "placed", label: "Just written" },
  { id: "packed", label: "In the house" },
  { id: "out", label: "On the way" },
  { id: "delivered", label: "With the customer" },
];

export function OrdersView() {
  const { orders, people, customers, products, session, setStatus } = useHouse();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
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
  const mine = isFieldRole(session?.role) ? orders.filter((order) => order.salesId === session?.id) : orders;
  const needle = query.trim().toLowerCase();
  const shown = mine.filter((order) => {
    if (filter !== "all" && order.status !== filter) return false;
    if (!needle) return true;
    const customer = customers.find((item) => item.id === order.customerId);
    const sales = people.find((item) => item.id === order.salesId);
    const hay = `${order.code} ${order.place} ${customer?.shop ?? ""} ${customer?.name ?? ""} ${sales?.name ?? ""}`.toLowerCase();
    return hay.includes(needle);
  });

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">{isFieldRole(session?.role) ? "Your book" : "The book"}</p>
        <h1>{isFieldRole(session?.role) ? "Orders you wrote" : "Orders"}</h1>
        <p className="lede">
          Each one names the customer, the sales person who wrote it, and the place they were standing.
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
          return (
            <article key={order.id} className="order-row">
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
                  {order.lines.map((line) => {
                    const product = products.find((item) => item.id === line.productId);
                    const photo = line.photo || product?.photo;
                    return (
                      <figure key={`${order.id}-${line.productId}`}>
                        {photo ? (
                          <PhotoPeek src={photo} alt={line.name} width={56} height={72} />
                        ) : (
                          <span className="order-photo-miss">{line.name.slice(0, 1)}</span>
                        )}
                        <figcaption>
                          {line.name} × {line.qty}
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>
              </div>
              <div className="order-side">
                <strong>{inr(lineTotal(order.lines))}</strong>
                <span className={`stamp ${order.status}`}>{statusLabel(order.status)}</span>
                {upcoming && session && !isFieldRole(session.role) ? (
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
