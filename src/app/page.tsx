"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Boot, useHouse } from "@/lib/store";

export default function Gate() {
  const router = useRouter();
  const { ready, signIn } = useHouse();
  const [loginId, setLoginId] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!ready) return <Boot />;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const result = signIn(loginId, pin);
    if (!result.person) {
      setError(result.error ?? "Could not sign in.");
      return;
    }
    router.push(result.person.role === "sales" ? "/showroom" : "/floor");
  }

  return (
    <main className="gate">
      <section className="gate-story">
        <p className="gate-kicker">Shree Bhavani Sari</p>
        <div>
          <h1>Bhavani</h1>
          <p>
            Type the login ID you were given, then the PIN. Super admin and admin open the floor.
            Sales opens the showroom.
          </p>
        </div>
        <p className="gate-foot">Surat · sarees & dresses</p>
      </section>
      <section className="gate-list">
        <h2>Sign in</h2>
        <p className="gate-count">Use your login ID. There is no list to pick from.</p>
        <form className="gate-form" onSubmit={submit}>
          <label className="field">
            <span>Login ID</span>
            <input
              autoComplete="username"
              autoCapitalize="none"
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              placeholder="meera"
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
          <button className="btn primary" type="submit">
            Sign in
          </button>
        </form>
        <p className="gate-hint">
          Super admin ID <b>super</b> · PIN <b>0001</b>
          <br />
          Admin ID <b>admin</b> · PIN <b>0002</b>
          <br />
          Sales ID <b>meera</b> · PIN <b>1011</b>
        </p>
      </section>
    </main>
  );
}
