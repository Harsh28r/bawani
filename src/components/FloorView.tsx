"use client";

import Link from "next/link";
import { PhotoPeek } from "@/components/PhotoPeek";
import { useMemo, useState } from "react";
import { MapSlot } from "@/components/MapSlot";
import { ago, can, inr, isToday, kmBetween, lineTotal, modeLabel, pinColor, statusLabel } from "@/lib/format";
import { SURAT } from "@/lib/live";
import { useHouse } from "@/lib/store";
import type { OrderStatus } from "@/lib/types";
import { useLivePings } from "@/lib/use-live";

function categoryTake(
  orders: { lines: { productId: string; qty: number; price: number }[] }[],
  products: { id: string; collectionId: string }[],
  collections: { id: string; name: string }[],
) {
  const totals = new Map<string, number>();
  for (const order of orders) {
    for (const line of order.lines) {
      const product = products.find((item) => item.id === line.productId);
      const name = collections.find((item) => item.id === product?.collectionId)?.name ?? "Other";
      totals.set(name, (totals.get(name) ?? 0) + line.qty * line.price);
    }
  }
  return totals;
}

function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDay(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function startOfWeek(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const weekday = start.getDay();
  start.setDate(start.getDate() - (weekday === 0 ? 6 : weekday - 1));
  return start;
}

function formatDay(date: Date) {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function shortInr(value: number) {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${Math.round(value / 1000)}k`;
  return inr(value);
}

function BarChart({ kicker, rows }: { kicker: string; rows: { label: string; value: number }[] }) {
  const peak = Math.max(...rows.map((row) => row.value), 1);
  const empty = rows.every((row) => row.value === 0);
  return (
    <article className="chart">
      <p className="eyebrow">{kicker}</p>
      {empty ? <p className="empty">The graph fills when an order is written.</p> : null}
      <div className="chart-plot" role="img" aria-label={rows.map((row) => `${row.label} ${inr(row.value)}`).join(", ")}>
        {rows.map((row, index) => (
          <div key={row.label} className="chart-col">
            <b>{row.value > 0 ? shortInr(row.value) : ""}</b>
            <span className="chart-stem">
              <i
                className="chart-bar"
                style={{
                  height: `${Math.max(row.value > 0 ? 8 : 0, (row.value / peak) * 100)}%`,
                  background: index === 0 ? "var(--maroon)" : index % 2 === 0 ? "#3d5a80" : "var(--gold)",
                }}
              />
            </span>
            <span>{row.label}</span>
          </div>
        ))}
      </div>
    </article>
  );
}

export function FloorView() {
  const { people, orders, products, collections, session } = useHouse();
  const showCharts = can(session, "charts");
  const { pings, now } = useLivePings();
  const [focus, setFocus] = useState<{ lat: number; lng: number; token: number } | null>(null);
  const [span, setSpan] = useState<"day" | "week" | "month">("day");
  const [day, setDay] = useState(() => dateKey(new Date()));
  const [month, setMonth] = useState(() => dateKey(new Date()).slice(0, 7));
  const sales = people.filter((person) => person.role === "sales");
  const visiting = pings.filter((ping) => ping.mode === "visit").length;
  const moving = pings.filter((ping) => ping.mode === "moving").length;
  const idle = pings.filter((ping) => ping.mode === "idle").length;
  const today = orders.filter((order) => isToday(order.at));
  const picked = parseDay(day);
  const weekStart = startOfWeek(picked);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 7);
  const [year, monthNumber] = month.split("-").map(Number);
  const scoped = orders.filter((order) => {
    const at = new Date(order.at);
    if (span === "day") {
      return at.getFullYear() === picked.getFullYear() && at.getMonth() === picked.getMonth() && at.getDate() === picked.getDate();
    }
    if (span === "week") return at >= weekStart && at < weekEnd;
    return at.getFullYear() === year && at.getMonth() === (monthNumber || 1) - 1;
  });
  const periodLabel =
    span === "day"
      ? formatDay(picked)
      : span === "week"
        ? `${formatDay(weekStart)} – ${formatDay(new Date(weekEnd.getTime() - 86400000))}`
        : new Date(year, (monthNumber || 1) - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const scopedTotal = scoped.reduce((sum, order) => sum + lineTotal(order.lines), 0);
  const ranking = sales
    .map((person) => {
      const mine = scoped.filter((order) => order.salesId === person.id);
      return {
        id: person.id,
        name: person.name,
        orders: mine.length,
        take: mine.reduce((sum, order) => sum + lineTotal(order.lines), 0),
      };
    })
    .sort((a, b) => b.take - a.take || b.orders - a.orders || a.name.localeCompare(b.name));
  const rankPeak = Math.max(...ranking.map((row) => row.take), 1);
  const booked = today.reduce((sum, order) => sum + lineTotal(order.lines), 0);
  const ranked = [...pings].sort((a, b) => {
    const rank = { visit: 0, moving: 1, idle: 2 };
    return rank[a.mode] - rank[b.mode];
  });
  const far = pings.find((ping) => ping.live && kmBetween(ping, SURAT) > 40);
  const monthBuckets = useMemo(() => {
    const now = new Date();
    const buckets = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-IN", { month: "short" }),
        year: date.getFullYear(),
        qty: 0,
      };
    });
    for (const order of orders) {
      const at = new Date(order.at);
      const bucket = buckets.find((item) => item.key === `${at.getFullYear()}-${at.getMonth()}`);
      if (bucket) bucket.qty += order.lines.reduce((sum, line) => sum + line.qty, 0);
    }
    return buckets;
  }, [orders]);
  const monthPeak = Math.max(...monthBuckets.map((bucket) => bucket.qty), 1);
  const topPieces = useMemo(() => {
    const tally = new Map<string, number>();
    for (const order of orders) {
      for (const line of order.lines) tally.set(line.name, (tally.get(line.name) ?? 0) + line.qty);
    }
    return [...tally.entries()]
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 8);
  }, [orders]);
  const piecePeak = Math.max(...topPieces.map((piece) => piece.qty), 1);
  const weekDays = useMemo(() => {
    const days: { label: string; value: number; orders: number }[] = [];
    for (let index = 6; index >= 0; index -= 1) {
      const date = new Date();
      date.setDate(date.getDate() - index);
      const dayOrders = orders.filter((order) => {
        const at = new Date(order.at);
        return at.getFullYear() === date.getFullYear() && at.getMonth() === date.getMonth() && at.getDate() === date.getDate();
      });
      days.push({
        label: date.toLocaleDateString("en-IN", { weekday: "short" }).slice(0, 2),
        value: dayOrders.reduce((sum, order) => sum + lineTotal(order.lines), 0),
        orders: dayOrders.length,
      });
    }
    return days;
  }, [orders]);
  const weekPeak = Math.max(...weekDays.map((day) => day.value), 1);
  const areaTake = useMemo(() => {
    const totals = new Map<string, number>();
    for (const order of orders) {
      const place = order.place.split("·")[0].trim() || "No place";
      totals.set(place, (totals.get(place) ?? 0) + lineTotal(order.lines));
    }
    return [...totals.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [orders]);
  const statusCounts = useMemo(() => {
    const counts = new Map<OrderStatus, number>();
    for (const order of orders) counts.set(order.status, (counts.get(order.status) ?? 0) + 1);
    return [...counts.entries()];
  }, [orders]);
  const statusPeak = Math.max(...statusCounts.map(([, count]) => count), 1);
  const clock = now
    ? new Date(now).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
    : "";

  return (
    <div className="floor">
      <header className="floor-hero">
        <p className="eyebrow">Surat · live {clock}</p>
        <h1>The floor</h1>
        <p className="floor-hero-money">{inr(booked)}</p>
        <p className="lede">
          {today.length} {today.length === 1 ? "order" : "orders"} today · {visiting} with a customer · {moving} between shops · {idle} at a stop.
        </p>
      </header>
      <div className="floor-stats">
        <article>
          <strong>{today.length}</strong>
          <span>Orders today</span>
        </article>
        <article>
          <strong>{inr(booked)}</strong>
          <span>Written today</span>
        </article>
        <article>
          <strong>{visiting + moving + idle}</strong>
          <span>On the road</span>
        </article>
      </div>
      {showCharts ? (
      <section className="report">
        <div className="report-head">
          <div>
            <p className="eyebrow">Report</p>
            <h2>Employee ranking</h2>
            <p className="lede">
              {periodLabel}. {inr(scopedTotal)} across {scoped.length} {scoped.length === 1 ? "order" : "orders"}.
            </p>
          </div>
          <div className="report-controls">
            <div className="filters">
              {(
                [
                  ["day", "Date"],
                  ["week", "Weekly"],
                  ["month", "Month"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" className={span === id ? "chip on" : "chip"} onClick={() => setSpan(id)}>
                  {label}
                </button>
              ))}
            </div>
            {span === "month" ? (
              <input className="report-date" type="month" value={month} onChange={(event) => setMonth(event.target.value)} />
            ) : (
              <label className="report-date">
                <span>{span === "week" ? "Week of" : "Date"}</span>
                <input type="date" value={day} onChange={(event) => setDay(event.target.value)} />
              </label>
            )}
          </div>
        </div>
        {scoped.length === 0 ? <p className="empty">No orders in this {span === "day" ? "date" : span}.</p> : null}
        <ol className="rank">
          {ranking.map((row, index) => (
            <li key={row.id}>
              <b className={index < 3 && row.take > 0 ? "rank-top" : ""}>{index + 1}</b>
              <span>
                <strong>{row.name}</strong>
                <small>
                  {row.orders} {row.orders === 1 ? "order" : "orders"}
                </small>
              </span>
              <i className="rank-track" aria-hidden="true">
                <i style={{ width: `${row.take > 0 ? Math.max(6, (row.take / rankPeak) * 100) : 0}%` }} />
              </i>
              <em>{inr(row.take)}</em>
            </li>
          ))}
        </ol>
      </section>
      ) : null}
      {showCharts ? (
      <>
      <section className="charts">
        <BarChart
          kicker="Booked in this period"
          rows={ranking.map((row) => ({ label: row.name.split(" ")[0], value: row.take }))}
        />
        <BarChart
          kicker="By category"
          rows={[...categoryTake(scoped, products, collections).entries()]
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value)}
        />
      </section>
      <section className="charts">
        <BarChart
          kicker="Last 7 days · all orders"
          rows={weekDays.map((day) => ({ label: day.label, value: day.value }))}
        />
        <BarChart
          kicker="Top places"
          rows={areaTake}
        />
        <article className="chart">
          <p className="eyebrow">Order status</p>
          {statusCounts.length === 0 ? <p className="empty">No orders yet.</p> : null}
          <ol className="rank">
            {statusCounts.map(([status, count]) => (
              <li key={status}>
                <b>{count}</b>
                <span>
                  <strong>{statusLabel(status)}</strong>
                  <small>{count} {count === 1 ? "order" : "orders"}</small>
                </span>
                <i className="rank-track" aria-hidden="true">
                  <i style={{ width: `${Math.max(6, (count / statusPeak) * 100)}%` }} />
                </i>
                <em>{Math.round((count / orders.length) * 100)}%</em>
              </li>
            ))}
          </ol>
        </article>
      </section>
      <section className="charts">
        <article className="chart">
          <p className="eyebrow">Pieces sold · last 6 months</p>
          {monthBuckets.every((bucket) => bucket.qty === 0) ? (
            <p className="empty">The graph fills when an order is written.</p>
          ) : null}
          <div className="chart-plot" role="img" aria-label={monthBuckets.map((bucket) => `${bucket.label} ${bucket.qty} pieces`).join(", ")}>
            {monthBuckets.map((bucket, index) => (
              <div key={bucket.key} className="chart-col">
                <b>{bucket.qty > 0 ? bucket.qty : ""}</b>
                <span className="chart-stem">
                  <i
                    className="chart-bar"
                    style={{
                      height: `${Math.max(bucket.qty > 0 ? 6 : 0, (bucket.qty / monthPeak) * 100)}%`,
                      background: index === monthBuckets.length - 1 ? "var(--maroon)" : index % 2 === 0 ? "var(--leaf)" : "var(--gold)",
                    }}
                  />
                </span>
                <span>
                  {bucket.label}
                  {bucket.year !== new Date().getFullYear() ? ` '${String(bucket.year).slice(2)}` : ""}
                </span>
              </div>
            ))}
          </div>
        </article>
        <article className="chart">
          <p className="eyebrow">Most sold pieces</p>
          {topPieces.length === 0 ? <p className="empty">No piece has sold yet.</p> : null}
          <ol className="rank">
            {topPieces.map((piece, index) => (
              <li key={piece.name}>
                <b className={index < 3 ? "rank-top" : ""}>{index + 1}</b>
                <span>
                  <strong>{piece.name}</strong>
                  <small>{piece.qty} {piece.qty === 1 ? "piece" : "pieces"} sold</small>
                </span>
                <i className="rank-track" aria-hidden="true">
                  <i style={{ width: `${Math.max(6, (piece.qty / piecePeak) * 100)}%` }} />
                </i>
                <em>×{piece.qty}</em>
              </li>
            ))}
          </ol>
        </article>
      </section>
      </>
      ) : null}
      {can(session, "orders") ? (
      <section className="slip-wrap">
        <p className="eyebrow">Written today</p>
        <div className="slips">
          {today.length === 0 ? <p className="empty">No order has been written yet today.</p> : null}
          {today.map((order) => {
            const person = people.find((item) => item.id === order.salesId);
            return (
              <article key={order.id} className="slip">
                <div className="order-photos">
                  {order.lines.map((line) => {
                    const product = products.find((item) => item.id === line.productId);
                    const photo = line.photo || product?.photo;
                    return photo ? (
                      <PhotoPeek
                        key={`${order.id}-${line.productId}`}
                        src={photo}
                        alt={line.name}
                        width={56}
                        height={72}
                        slides={order.lines
                          .map((item) => ({ src: item.photo || products.find((entry) => entry.id === item.productId)?.photo || "", alt: item.name }))
                          .filter((item) => item.src)}
                      />
                    ) : null;
                  })}
                </div>
                <span>{order.code}</span>
                <strong>{inr(lineTotal(order.lines))}</strong>
                <p>
                  {person?.name ?? "Sales"} at {order.place}
                </p>
                <small>{order.lines.map((line) => `${line.name} × ${line.qty}`).join(" · ")}</small>
                <small>{ago(order.at)}</small>
              </article>
            );
          })}
        </div>
      </section>
      ) : null}
      <div className="floor-grid">
        <div>
          <MapSlot
            pins={sales.map((person, index) => {
              const ping = pings.find((item) => item.salesId === person.id);
              return {
                id: person.id,
                lat: ping?.lat ?? SURAT.lat,
                lng: ping?.lng ?? SURAT.lng,
                color: pinColor(index),
                title: person.name,
                detail: ping ? `${ping.place} · ${modeLabel(ping.mode)}` : person.area,
                live: ping?.live,
                radius: 9,
              };
            })}
            focus={focus}
          />
          <p className="map-note">
            The ten move along today’s Surat calls. Open a sales person in another window and their phone
            replaces that route with a real location.
            {far ? (
              <button
                type="button"
                className="text-btn"
                onClick={() => setFocus({ lat: far.lat, lng: far.lng, token: Date.now() })}
              >
                Jump to the live pin
              </button>
            ) : null}
          </p>
        </div>
        <aside className="roster">
          <p className="eyebrow">On the road</p>
          {ranked.map((ping) => {
            const person = sales.find((item) => item.id === ping.salesId);
            if (!person) return null;
            const mine = orders.filter((order) => order.salesId === person.id && isToday(order.at));
            const take = mine.reduce((sum, order) => sum + lineTotal(order.lines), 0);
            return (
              <Link key={person.id} href={`/team/${person.id}`} className="person-row">
                <i className={ping.live ? "pulse live" : "pulse"} data-mode={ping.mode} />
                <span>
                  <strong>{person.name}</strong>
                  <small>
                    {ping.place}
                    {ping.live ? " · live" : ""}
                  </small>
                </span>
                <em>
                  {modeLabel(ping.mode)}
                  <small>{inr(take)}</small>
                </em>
              </Link>
            );
          })}
        </aside>
      </div>
    </div>
  );
}
