"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Boot, useHouse } from "@/lib/store";
import { isFieldRole } from "@/lib/format";

export default function Gate() {
  const router = useRouter();
  const { ready, signIn } = useHouse();
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!ready) return <Boot />;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await signIn(phone, pin);
    setBusy(false);
    if (!result.person) {
      setError(result.error ?? "Could not sign in.");
      return;
    }
    router.push(isFieldRole(result.person.role) ? "/showroom" : "/floor");
  }

  return (
    <main className="gate">
      <section className="gate-story">
        <Image src="/logo.jpg" alt="Bhavani" width={72} height={72} className="gate-logo" />
        <p className="gate-kicker">Shree Bhavani Sari</p>
        <div>
          <h1>Bhavani</h1>
          <p>
            Sign in with the mobile number registered with us, then your 4-digit PIN.
            Sales and customers open the showroom. The desk team opens the floor.
          </p>
        </div>
        <p className="gate-foot">Surat · sarees & dresses</p>
      </section>
      <section className="gate-list">
        <h2>Welcome back</h2>
        <p className="gate-count">Your phone number is your login. No ID to remember.</p>
        <form className="gate-form" onSubmit={submit}>
          <label className="field">
            <span>Mobile number</span>
            <input
              autoComplete="tel"
              inputMode="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value.replace(/[^\d\s+\-()]/g, ""))}
              placeholder="98XXX XXXXX"
            />
          </label>
          <label className="field">
            <span>PIN</span>
            <input
              inputMode="numeric"
              autoComplete="current-password"
              maxLength={4}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="4 digits"
            />
          </label>
          {error ? <p className="notice">{error}</p> : null}
          <button className="btn primary" type="submit" disabled={busy}>
            {busy ? "Checking…" : "Sign in"}
          </button>
        </form>
        <p className="gate-hint">
          Desk line <b>98250 10001</b> · PIN <b>0001</b>
          <br />
          Sales line <b>98250 11011</b> · PIN <b>1011</b>
          <br />
          Customer line <b>98765 00001</b> · PIN <b>0001</b>
        </p>
      </section>
    </main>
  );
}
