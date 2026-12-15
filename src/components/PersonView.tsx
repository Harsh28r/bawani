"use client";

import Link from "next/link";
import { MapSlot } from "@/components/MapSlot";
import { ago, coord, inr, lineTotal, modeLabel, pinColor, roleLabel } from "@/lib/format";
import { useHouse } from "@/lib/store";
import { useLivePings } from "@/lib/use-live";

export function PersonView({ id }: { id: string }) {
  const { people, orders, customers } = useHouse();
  const { pings } = useLivePings();
  const person = people.find((item) => item.id === id);
  if (!person) {
    return (
      <div className="page-head">
        <h1>This person is not on the team.</h1>
      </div>
    );
  }
  const index = people.filter((item) => item.role === "sales").findIndex((item) => item.id === person.id);
  const ping = pings.find((item) => item.salesId === person.id);
  const book = orders.filter((order) => order.salesId === person.id);

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">
          <Link href="/team">Team</Link> · {roleLabel(person.role)}
        </p>
        <h1>{person.name}</h1>
        <p className="lede">
          {person.area}
          {person.phone ? ` · ${person.phone}` : ""}
          {ping ? ` · ${modeLabel(ping.mode)} at ${ping.place}` : ""}
        </p>
        {ping?.live ? <p className="live-line">Live pin · {coord(ping.lat, ping.lng)}</p> : null}
      </header>
      {person.role === "sales" && ping ? (
        <MapSlot
          pins={[
            {
              id: person.id,
              lat: ping.lat,
              lng: ping.lng,
              color: pinColor(Math.max(index, 0)),
              title: person.name,
              detail: `${ping.place} · ${modeLabel(ping.mode)}`,
              live: ping.live,
            },
            ...book.map((order) => ({
              id: order.id,
              lat: order.lat,
              lng: order.lng,
              color: "#b08958",
              title: order.place,
              detail: `${order.code} · ${inr(lineTotal(order.lines))}`,
              radius: 6,
            })),
          ]}
        />
      ) : null}
      <div className="order-list">
        {person.role === "user" ? (
          <p className="empty">A customer account. They browse the cloth and write their own orders from the app.</p>
        ) : person.role !== "sales" ? (
          <p className="empty">The desk uploads collections and watches the floor. They do not write shop orders.</p>
        ) : null}
        {book.map((order) => {
          const customer = customers.find((item) => item.id === order.customerId);
          return (
            <article key={order.id} className="order-row">
              <div>
                <strong>{order.code}</strong>
                <small>{ago(order.at)}</small>
              </div>
              <div>
                <h2>
                  {customer?.shop} <span>for {customer?.name}</span>
                </h2>
                <p>{order.place}</p>
              </div>
              <div className="order-side">
                <strong>{inr(lineTotal(order.lines))}</strong>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
