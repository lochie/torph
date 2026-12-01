import type React from "react";
import { classic } from "torph";
import { blur } from "torph/plugins/blur";
import { mask } from "torph/plugins/mask";
import { TextMorph } from "torph/react";
import { useBeats, useCue, type Cues } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const DAY = [blur(), ...classic()];
const EVENTS = [mask(), ...classic()];
const WEEK = ["M", "T", "W", "T", "F", "S", "S"];

// [weekday index, date, the day's events]
type Day = [number, string, string];
const CUES: Cues<Day> = [
  [
    0,
    [1, "Tue 9", "10:00  Design crit\n13:30  Lunch with Ana\n16:00  Ship it"],
  ],
  [1.75, [2, "Wed 10", "09:00  Standup\n11:00  Kerning workshop"]],
  [
    3.5,
    [
      3,
      "Thu 11",
      "08:30  Run club\n12:00  Pitch rehearsal\n15:00  Dentist\n18:30  Gig",
    ],
  ],
  [5.25, [4, "Fri 12", "17:00  Drinks on the roof"]],
];

const Demo = () => {
  const [weekday, date, events] = useCue(CUES);
  const duration = useBeats(0.9);
  return (
    <div className={styles.calendar}>
      <div className={styles.calendarHead}>
        <span>December</span>
        <div
          className={styles.week}
          style={{ "--day": weekday } as React.CSSProperties}
        >
          <i />
          {WEEK.map((letter, i) => (
            <span key={i} data-on={i === weekday || undefined}>
              {letter}
            </span>
          ))}
        </div>
      </div>
      <TextMorph className={styles.date} plugins={DAY} duration={duration}>
        {date}
      </TextMorph>
      <TextMorph className={styles.events} plugins={EVENTS} duration={duration}>
        {events}
      </TextMorph>
    </div>
  );
};

export const calendar: Example = {
  id: "calendar",
  title: "Calendar",
  plugins: ["blur", "mask"],
  bg: "#5b5bf0",
  beats: 7,
  Demo,
  code: `import { classic } from "torph";
import { blur } from "torph/plugins/blur";
import { mask } from "torph/plugins/mask";
import { TextMorph } from "torph/react";

const DAY = [blur(), ...classic()];
const EVENTS = [mask(), ...classic()];

export function Day({ date, events }) {
  return (
    <div className="day">
      <TextMorph plugins={DAY}>{date}</TextMorph>
      <TextMorph plugins={EVENTS}>
        {events.map((e) => \`\${e.time}  \${e.title}\`).join("\\n")}
      </TextMorph>
    </div>
  );
}`,
};
