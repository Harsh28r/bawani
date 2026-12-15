"use client";

import Link from "next/link";
import { useState } from "react";
import { Fabric, PRESETS } from "@/components/Fabric";
import { inr, isToday, lineTotal, modeLabel, roleLabel } from "@/lib/format";
import { useHouse } from "@/lib/store";
import { useLivePings } from "@/lib/use-live";
import type { Role } from "@/lib/types";

function swatch(id: string) {
  let n = 0;
  for (const char of id) n += char.charCodeAt(0);
  return PRESETS[n % PRESETS.length];
}

export function TeamView() {
  const { people, orders, session, addPerson } = useHouse();
  const { pings } = useLivePings();
  const [name, setName] = useState("");
  const [loginId, setLoginId] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [role, setRole] = useState<Role>("sales");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const sales = people.filter((person) => person.role === "sales");
  const customers = people.filter((person) => person.role === "user");
  const desk = people.filter((person) => person.role === "super" || person.role === "admin");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = addPerson({ name, phone, area, role, pin, loginId });
    if (message) {
      setError(message);
      setMade(null);
      return;
    }
    try {
      await fetch("/api/logins", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: loginId.trim().toLowerCase() || undefined, name: name.trim(), role, phone, area, pin: pin || undefined }),
      });
    } catch {
      /* the website login is already saved in this browser */
    }
    setMade(`${name.trim()} signs in with phone ${phone.trim()} and PIN ${pin.trim() || phone.replace(/\D/g, "").slice(-4)}.`);
    setName("");
    setLoginId("");
    setPhone("");
    setArea("");
    setPin("");
    setError(null);
  }

  return (
    <div>
      <header className="page-head">
        <p className="eyebrow">Ten on the road, and the desk behind them</p>
        <h1>Team</h1>
        <p className="lede">Sales show the collections. Admin and super admin decide what goes into them.</p>
      </header>
      <h2 className="section-label">The road</h2>
      <div className="people">
        {sales.map((person) => {
          const cloth = swatch(person.id);
          const ping = pings.find((item) => item.salesId === person.id);
          const take = orders
            .filter((order) => order.salesId === person.id && isToday(order.at))
            .reduce((sum, order) => sum + lineTotal(order.lines), 0);
          return (
            <Link key={person.id} href={`/team/${person.id}`} className="person-card">
              <Fabric
                pattern={cloth.pattern}
                ground={cloth.ground}
                ink={cloth.ink}
                accent={cloth.accent}
                className="person-swatch"
              />
              <div>
                <strong>{person.name}</strong>
                <p>
                  {person.phone} · {person.area}
                </p>
                <small>
                  {ping ? modeLabel(ping.mode) : "On the route"}
                  {ping?.live ? " · live" : ""} · {inr(take)} today
                </small>
              </div>
            </Link>
          );
        })}
      </div>
      <h2 className="section-label">Customers</h2>
      <div className="people">
        {customers.length === 0 ? <p className="empty">No customer logins yet.</p> : null}
        {customers.map((person) => (
          <Link key={person.id} href={`/team/${person.id}`} className="person-card plain">
            <div>
              <strong>{person.name}</strong>
              <p>
                {person.phone} · {person.area}
              </p>
              <small>{roleLabel(person.role)}</small>
            </div>
          </Link>
        ))}
      </div>
      <h2 className="section-label">The desk</h2>
      <div className="people desk">
        {desk.map((person) => (
          <Link key={person.id} href={`/team/${person.id}`} className="person-card plain">
            <div>
              <strong>{person.name}</strong>
              <p>
                {person.phone} · {roleLabel(person.role)}
              </p>
              <small>{person.area}</small>
            </div>
          </Link>
        ))}
      </div>
      {session?.role === "super" ? (
      <form className="panel" onSubmit={submit}>
        <div className="panel-head">
          <h2>Create a login</h2>
          <p>They sign in with their phone number and a 4-digit PIN. Sales and customers open the showroom. Admin stays on the desk.</p>
        </div>
        <div className="form-grid">
          <label className="field">
            <span>Name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="field">
            <span>Phone · login</span>
            <input
              value={phone}
              inputMode="tel"
              onChange={(event) => setPhone(event.target.value)}
              placeholder="98XXX XXXXX"
            />
          </label>
          <label className="field">
            <span>Login ID · optional</span>
            <input
              value={loginId}
              autoCapitalize="none"
              onChange={(event) => setLoginId(event.target.value.toLowerCase())}
              placeholder="auto from phone"
            />
          </label>
          <label className="field">
            <span>Area</span>
            <input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Ring Road" />
          </label>
          <label className="field">
            <span>PIN · blank = last 4 of phone</span>
            <input
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="4 digits"
            />
          </label>
          <label className="field">
            <span>Role</span>
            <select value={role} onChange={(event) => setRole(event.target.value as Role)}>
              <option value="sales">Sales</option>
              <option value="user">Customer</option>
              <option value="admin">Admin</option>
            </select>
          </label>
        </div>
        {error ? <p className="notice">{error}</p> : null}
        {made ? <p className="gate-hint">{made}</p> : null}
        <button className="btn primary" type="submit">
          Create login
        </button>
      </form>
      ) : null}
    </div>
  );
}
