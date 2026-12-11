"use client";

import { useEffect, useMemo, useState } from "react";
import { pingAt, stillPing } from "./live";
import { useHouse } from "./store";
import type { Ping } from "./types";

export function useLivePings() {
  const { people, gps, remote } = useHouse();
  const [now, setNow] = useState(0);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const pings = useMemo<Ping[]>(() => {
    return people
      .filter((person) => person.role === "sales")
      .map((person) => {
        if (gps?.salesId === person.id) return { ...gps, live: true };
        const fromNet = remote[person.id];
        if (fromNet && now - fromNet.at < 20000) return { ...fromNet, live: true };
        return now ? pingAt(person, now) : stillPing(person);
      });
  }, [gps, now, people, remote]);

  return { pings, now };
}
