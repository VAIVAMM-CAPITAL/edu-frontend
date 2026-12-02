"use client";

import { useEffect, useState } from "react";
import { postedTime } from "../posted-time";

export function PostedTime({ date }: { date: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  return <time dateTime={date} title={date} className="normal-case">{now === null ? "Posted recently" : postedTime(date, now)}</time>;
}
