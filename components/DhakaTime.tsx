"use client";

import { useEffect, useState } from "react";

const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit",
});

export function DhakaTime() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const update = () => setTime(clock.format(new Date()));
    update();
    const timer = setInterval(update, 15000);
    return () => clearInterval(timer);
  }, []);
  return <span className="tabular-nums">{time && time + " "}UTC+6</span>;
}
