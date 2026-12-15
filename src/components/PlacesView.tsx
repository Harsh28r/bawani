"use client";

import Link from "next/link";
import { useState } from "react";
import { MapSlot } from "@/components/MapSlot";
import { ago, can, inr, lineTotal, pinColor } from "@/lib/format";
import { useHouse } from "@/lib/store";
import { useLivePings } from "@/lib/use-live";

export function PlacesView() {
  const { orders, customers, people, session } = useHouse();
  const { pings } = useLivePings();
  const [focus, setFocus] = useState<{ lat: number; lng: number; token: number } | null>(null);
  if (!can(session, "places")) {
    return (
      <div>
        <header className="page-head">
          <h1>Places</h1>
          <p className="lede">This login does not have the places permission. Ask the super admin to enable it on the Team page.</p>
        </header>
      </div>
    );
  }
  const seen = new Map<string, number>();
  const orderPins = orders.map((order) => {
    const key = `${order.lat.toFixed(3)},${order.lng.toFixed(3)}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    const angle = count * 0.9;
    const radius = count === 0 ? 0 : 0.0018 * count;
    const customer = customers.find((item) => item.id === order.customerId);
    const sales = people.find((item) => item.id === order.salesId);
    return {
      id: order.id,
      lat: order.lat + Math.sin(angle) * radius,
      lng: order.lng + Math.cos(angle) * radius,
      color: "#7a2430",
      title: customer?.shop ?? order.place,
      detail: `${order.code} · ${sales?.name ?? "Sales"} · ${inr(lineTotal(order.lines))}`,
      radius: 6,
    };
  });
  const sales = people.filter((person) => person.role === "sales");
  const peoplePins = sales.map((person, index) => {
    const ping = pings.find((item) => item.salesId === person.id);
    return {
      id: `who-${person.id}`,
      lat: ping?.lat ?? 21.19,
      lng: ping?.lng ?? 72.83,
      color: pinColor(index),
      title: person.name,
      detail: ping?.place ?? person.area,
      live: ping?.live,
      radius: 8,
    };
  });

  const groups = new Map<string, typeof orders>();
  for (const order of orders) {
    const list = groups.get(order.place) ?? [];
    list.push(order);
    groups.set(order.place, list);
  }
  const places = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">Where the book was written</p>
        <h1>Places</h1>
        <p className="lede">
          Every order keeps the place a sales person was standing when they wrote it for a customer. Maroon pins
          are orders. The other pins are the team, right now.
        </p>
      </header>
      <MapSlot pins={[...peoplePins, ...orderPins]} tall focus={focus} />
      <div className="place-list">
        {places.map(([place, list]) => {
          const sum = list.reduce((total, order) => total + lineTotal(order.lines), 0);
          const sample = list[0];
          return (
            <section key={place}>
              <header>
                <div>
                  <h2>{place}</h2>
                  <p>
                    {list.length} {list.length === 1 ? "order" : "orders"} · {inr(sum)}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn quiet small"
                  onClick={() => setFocus({ lat: sample.lat, lng: sample.lng, token: Date.now() })}
                >
                  Show on the map
                </button>
              </header>
              {list.map((order) => {
                const customer = customers.find((item) => item.id === order.customerId);
                const sales = people.find((item) => item.id === order.salesId);
                return (
                  <Link key={order.id} href="/orders" className="place-row">
                    <strong>{customer?.shop}</strong>
                    <span>
                      for {customer?.name} · {sales?.name}
                    </span>
                    <em>{inr(lineTotal(order.lines))}</em>
                    <small>{ago(order.at)}</small>
                  </Link>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
