import { classic } from "torph";
import { blur } from "torph/plugins/blur";
import { odometer } from "torph/plugins/odometer";
import { TextMorph } from "torph/react";
import { useBeats, useCue, type Cues } from "../clock";
import styles from "../styles.module.scss";
import type { Example } from "./type";

const CONDITION = [blur(), ...classic()];
const FIGURE = [odometer(), ...classic()];

type Sky = {
  icon: string;
  condition: string;
  temp: string;
  range: string;
  hours: [string, string, string, string];
  tint: string;
};
const CUES: Cues<Sky> = [
  [
    0,
    {
      icon: "☀️",
      condition: "Sunny",
      temp: "24°",
      range: "H 27°  L 15°",
      hours: ["25°", "26°", "27°", "24°"],
      tint: "linear-gradient(160deg, #4aa8ff, #1f6fff)",
    },
  ],
  [
    1.75,
    {
      icon: "🌦️",
      condition: "Passing showers",
      temp: "19°",
      range: "H 21°  L 13°",
      hours: ["18°", "17°", "19°", "20°"],
      tint: "linear-gradient(160deg, #6f8bb8, #3d5a8a)",
    },
  ],
  [
    3.5,
    {
      icon: "⛈️",
      condition: "Thunderstorms",
      temp: "16°",
      range: "H 18°  L 12°",
      hours: ["16°", "15°", "14°", "15°"],
      tint: "linear-gradient(160deg, #4b4f7a, #24263f)",
    },
  ],
  [
    5.25,
    {
      icon: "🌤️",
      condition: "Clearing up",
      temp: "21°",
      range: "H 23°  L 14°",
      hours: ["21°", "22°", "23°", "21°"],
      tint: "linear-gradient(160deg, #57b0ff, #2a7cf0)",
    },
  ],
];
const HOURS = ["Now", "2pm", "3pm", "4pm"];

const Demo = () => {
  const { icon, condition, temp, range, hours, tint } = useCue(CUES);
  const duration = useBeats(0.9);
  return (
    <div
      className={`${styles.card} ${styles.weather}`}
      style={{ background: tint }}
    >
      <div className={styles.weatherTop}>
        <div>
          <div className={styles.city}>Wellington</div>
          <TextMorph
            className={styles.temp}
            plugins={FIGURE}
            duration={duration}
          >
            {temp}
          </TextMorph>
        </div>
        <TextMorph
          className={styles.icon}
          plugins={CONDITION}
          duration={duration}
        >
          {icon}
        </TextMorph>
      </div>
      <TextMorph
        className={styles.condition}
        plugins={CONDITION}
        duration={duration}
      >
        {condition}
      </TextMorph>
      <TextMorph className={styles.range} plugins={FIGURE} duration={duration}>
        {range}
      </TextMorph>
      <div className={styles.hours}>
        {HOURS.map((hour, i) => (
          <span key={hour}>
            <small>{hour}</small>
            <TextMorph plugins={FIGURE} duration={duration}>
              {hours[i]!}
            </TextMorph>
          </span>
        ))}
      </div>
    </div>
  );
};

export const weather: Example = {
  id: "weather",
  title: "Weather",
  plugins: ["blur", "odometer"],
  bg: "#ffc928",
  beats: 7,
  Demo,
  code: `import { classic } from "torph";
import { blur } from "torph/plugins/blur";
import { odometer } from "torph/plugins/odometer";
import { TextMorph } from "torph/react";

const CONDITION = [blur(), ...classic()];
const FIGURE = [odometer(), ...classic()];

export function Weather({ icon, temp, condition, high, low }) {
  return (
    <div className="weather">
      <TextMorph plugins={FIGURE}>{\`\${temp}°\`}</TextMorph>
      <TextMorph plugins={CONDITION}>{icon}</TextMorph>
      <TextMorph plugins={CONDITION}>{condition}</TextMorph>
      <TextMorph plugins={FIGURE}>{\`H \${high}°  L \${low}°\`}</TextMorph>
    </div>
  );
}`,
};
