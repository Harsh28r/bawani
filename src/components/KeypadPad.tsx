"use client";

import { useEffect } from "react";

export function KeypadPad() {
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;

    const sync = () => {
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
      document.documentElement.style.setProperty("--keypad", `${Math.round(covered)}px`);
      const open = covered > 80;
      document.body.classList.toggle("keypad-open", open);
      const active = document.activeElement;
      if (
        open &&
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")
      ) {
        active.scrollIntoView({ block: "center", inline: "nearest" });
      }
    };

    sync();
    view.addEventListener("resize", sync);
    view.addEventListener("scroll", sync);
    window.addEventListener("focusin", sync);
    window.addEventListener("focusout", sync);
    return () => {
      view.removeEventListener("resize", sync);
      view.removeEventListener("scroll", sync);
      window.removeEventListener("focusin", sync);
      window.removeEventListener("focusout", sync);
      document.body.classList.remove("keypad-open");
      document.documentElement.style.removeProperty("--keypad");
    };
  }, []);

  return null;
}
