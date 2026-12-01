import React from "react";
import { classic } from "torph";
import { flap } from "torph/plugins/flap";
import { TextMorph } from "torph/react";
import { useBeats, useCue, type Cues } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const PLUGINS = [flap(), ...classic()];

// The nearest big airport to the viewer, from their time zone: no lookup leaves the page.
const AIRPORTS: Record<string, string> = {
  "Australia/Melbourne": "MEL",
  "Australia/Sydney": "SYD",
  "Australia/Brisbane": "BNE",
  "Australia/Perth": "PER",
  "Australia/Adelaide": "ADL",
  "Australia/Hobart": "HBA",
  "Australia/Darwin": "DRW",
  "Pacific/Auckland": "AKL",
  "Asia/Tokyo": "HND",
  "Asia/Singapore": "SIN",
  "Asia/Hong_Kong": "HKG",
  "Asia/Shanghai": "PVG",
  "Asia/Seoul": "ICN",
  "Asia/Bangkok": "BKK",
  "Asia/Kolkata": "DEL",
  "Asia/Calcutta": "DEL",
  "Asia/Dubai": "DXB",
  "Europe/London": "LHR",
  "Europe/Dublin": "DUB",
  "Europe/Paris": "CDG",
  "Europe/Berlin": "BER",
  "Europe/Amsterdam": "AMS",
  "Europe/Madrid": "MAD",
  "Europe/Rome": "FCO",
  "Europe/Lisbon": "LIS",
  "Europe/Zurich": "ZRH",
  "Europe/Stockholm": "ARN",
  "Europe/Istanbul": "IST",
  "America/New_York": "JFK",
  "America/Chicago": "ORD",
  "America/Denver": "DEN",
  "America/Los_Angeles": "LAX",
  "America/Toronto": "YYZ",
  "America/Vancouver": "YVR",
  "America/Mexico_City": "MEX",
  "America/Sao_Paulo": "GRU",
  "Africa/Johannesburg": "JNB",
};
const DESTINATION = "MEL";
const FALLBACK = "SYD"; // the server's guess, and anyone already in Melbourne's

const here = () =>
  AIRPORTS[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? FALLBACK;
const never = () => () => {};
/** The viewer's airport; the server renders the fallback and the client flaps it over. */
const useOrigin = () => {
  const origin = React.useSyncExternalStore(never, here, () => FALLBACK);
  return origin === DESTINATION ? FALLBACK : origin;
};

type Leg = { gate: string; time: string; seat: string };
const CUES: Cues<Leg> = [
  [
    0,
    {
      gate: "B12",
      time: "09:40",
      seat: "14A",
    },
  ],
  [
    1.5,
    {
      gate: "C04",
      time: "09:40",
      seat: "14A",
    },
  ],
  [
    3,
    {
      gate: "C04",
      time: "10:25",
      seat: "14A",
    },
  ],
  [
    4.5,
    {
      gate: "C04",
      time: "10:25",
      seat: "03C",
    },
  ],
  [
    6,
    {
      gate: "C04",
      time: "10:25",
      seat: "03C",
    },
  ],
];

const Demo = () => {
  const { gate, time, seat } = useCue(CUES);
  const origin = useOrigin();
  const duration = useBeats(1);
  const field = (label: string, value: string) => (
    <span className={styles.field}>
      <small>{label}</small>
      <TextMorph plugins={PLUGINS} duration={duration}>
        {value}
      </TextMorph>
    </span>
  );
  return (
    <div className={styles.ticketShadow}>
      <div className={styles.ticket}>
        <div className={styles.ticketMain}>
          <span className={styles.ticketHead}>TA 218 · Fri 12 Dec</span>
          <div className={styles.route}>
            <TextMorph plugins={PLUGINS} duration={duration}>
              {origin}
            </TextMorph>
            <svg viewBox="0 0 24 24" className={styles.plane}>
              <path d="M2 13l8-1 5-8h2l-2 8 5 .5 2-2.5h1.5L22 13l1.5 2.5H22l-2-2.5-5 .5 2 8h-2l-5-8-8-1z" />
            </svg>
            <span>{DESTINATION}</span>
          </div>
          <div className={styles.fields}>
            {field("Gate", gate)}
            {field("Boards", time)}
          </div>
        </div>
        <div className={styles.stub}>{field("Seat", seat)}</div>
      </div>
    </div>
  );
};

export const boarding: Example = {
  id: "boarding",
  title: "Boarding pass",
  plugins: ["flap"],
  bg: "#ff9f1c",
  beats: 7.5,
  Demo,
  code: `import { classic } from "torph";
import { flap } from "torph/plugins/flap";
import { TextMorph } from "torph/react";

const PLUGINS = [flap(), ...classic()];

export function BoardingPass({ gate, boards, seat }) {
  return (
    <div className="ticket">
      <TextMorph plugins={PLUGINS}>{gate}</TextMorph>
      <TextMorph plugins={PLUGINS}>{boards}</TextMorph>
      <TextMorph plugins={PLUGINS}>{seat}</TextMorph>
    </div>
  );
}`,
};
