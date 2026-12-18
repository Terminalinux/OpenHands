import { useId } from "react";
import "./icons.css";

export type BadgeName = "git" | "archive" | "plan" | "feature" | "bug" | "api";

// The same light source falls across the six workspace objects. The facets
// have separate colors so the art stays legible on both canvas backgrounds.
const palettes = {
  git: ["#f0eaff", "#b297ff", "#8452ff", "#4722b8", "#28155e", "#76efff"],
  archive: ["#e3ffff", "#78f5ff", "#18cbed", "#0374c7", "#023969", "#a494ff"],
  plan: ["#fff2fd", "#ffbae7", "#f569b8", "#b62e9f", "#6a235d", "#c3afff"],
  feature: ["#e0fffa", "#84f9db", "#14d5bc", "#07877e", "#045255", "#98e8ff"],
  bug: ["#fff1f8", "#ffb6dc", "#ff70a9", "#c4377d", "#6c1b5c", "#ff9b99"],
  api: ["#f3f1ff", "#c7bcff", "#967dff", "#613ac9", "#2c227d", "#55e7ff"],
};

export function Badge({ name }: { name: BadgeName }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [white, light, mid, deep, edge, accent] = palettes[name];
  const paint = (key: string) => `url(#v${id}-${key})`;
  const face = paint("face");
  const side = paint("side");
  const shine = paint("shine");
  const rim = paint("rim");
  const back = paint("back");
  return (
    <svg
      viewBox="0 0 72 72"
      className={`vi-art vi-art-${name}`}
      aria-hidden="true"
      focusable="false"
      fill="none"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <linearGradient id={`v${id}-face`} x1="0" y1="0" x2=".64" y2="1">
          <stop stopColor={light} />
          <stop offset=".42" stopColor={mid} />
          <stop offset="1" stopColor={deep} />
        </linearGradient>
        <linearGradient id={`v${id}-side`} x1="0" y1=".16" x2="1" y2=".46">
          <stop stopColor={deep} />
          <stop offset=".45" stopColor={mid} />
          <stop offset=".58" stopColor={deep} />
          <stop offset="1" stopColor={edge} />
        </linearGradient>
        <linearGradient id={`v${id}-shine`} x1="0" y1="0" x2=".65" y2="1">
          <stop stopColor="#fff" stopOpacity=".69" />
          <stop offset=".66" stopColor={white} stopOpacity=".13" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`v${id}-rim`} x1=".25" y1="0" x2=".73" y2="1">
          <stop stopColor={white} />
          <stop offset=".5" stopColor={light} />
          <stop offset=".83" stopColor={mid} />
          <stop offset="1" stopColor={light} />
        </linearGradient>
        <linearGradient id={`v${id}-back`} x1=".1" y1="0" x2=".8" y2="1">
          <stop stopColor={accent} />
          <stop offset=".46" stopColor={mid} />
          <stop offset="1" stopColor={edge} />
        </linearGradient>
      </defs>
      {name === "git" && (
        <>
          <path
            d="M6 34v6q0 3 3 6l21 19q6 5 12 0l21-19q3-3 3-6v-6Z"
            fill={side}
            stroke={deep}
            strokeWidth="1.4"
          />
          <path
            d="M30 7q6-5 12 0l21 20q6 6 0 12L42 59q-6 5-12 0L9 39q-6-6 0-12Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
          <path d="m9 32 26-25 25 22-21 3-22 9Z" fill={shine} />
          <path
            d="M9 38 30 58q6 5 12 0l15-14"
            stroke={light}
            strokeWidth="1.5"
            opacity=".68"
          />
          <g
            stroke={edge}
            opacity=".38"
            strokeWidth="5"
            transform="translate(0 2)"
          >
            <path d="m25 18 22 22M35 28v19" />
            <circle cx="35" cy="28" r="3.2" />
            <circle cx="35" cy="47" r="3.2" />
            <circle cx="48" cy="41" r="3.2" />
          </g>
          <path d="m25 17 22 22M35 27v19" stroke={white} strokeWidth="4" />
          <circle cx="35" cy="27" r="5.1" fill="#fff" />
          <circle cx="35" cy="46" r="5" fill={white} />
          <circle
            cx="48"
            cy="40"
            r="5.3"
            fill={accent}
            stroke={white}
            strokeWidth="1.45"
          />
        </>
      )}
      {name === "archive" && (
        <>
          <path
            d="M5 20q0-6 6-6h15l7 6h23q5 0 5 5v28q0 6-6 6H11q-6 0-6-6Z"
            fill={back}
            stroke={light}
            strokeWidth="1.4"
          />
          <path
            d="M10 26q0-3 3-3l40-5 5 7v22H11Z"
            fill={accent}
            stroke="#d9d8ff"
            strokeWidth="1.5"
          />
          <path d="M11 30q0-3 3-3l43-3q3 0 3 4v14H11Z" fill={white} />
          <path
            d="M5 51v4q0 6 7 6h43q6 0 7-6l6-19-5-3Z"
            fill={side}
            stroke={deep}
            strokeWidth="1.4"
          />
          <path
            d="M6 53 11 35q1.5-6 7-6h45q6 0 4.5 6l-6.1 18.8Q60 58 55 58H11q-6 0-5-5Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
          <path d="M9 48 13 35q1-4 5-4h42L47 38 25 41Z" fill={shine} />
          <g transform="skewX(-12)">
            <path d="M38 29h12v29H38Z" fill={edge} opacity=".7" />
            <path
              d="M39 30h5v3h-5zm5 3h5v3h-5zm-5 3h5v3h-5zm5 3h5v3h-5z"
              fill={white}
            />
            <path
              d="m40 43 8 0 2 10q0 2-2 2h-8q-2 0-2-2Z"
              fill={white}
              stroke={light}
              strokeWidth="1.15"
            />
            <path d="M42 51h4" stroke={deep} strokeWidth="2.6" />
          </g>
        </>
      )}
      {name === "plan" && (
        <>
          <path
            d="M10 21q-1-5 4-6l27-6 13 11 4 32q1 5-4 6l-31 7q-5 1-6-4Z"
            fill={back}
            stroke={accent}
            strokeWidth="1.4"
          />
          <path
            d="M17 14q0-6 6-6h21l13 13v33q0 6-6 6H23q-6 0-6-6Z"
            fill={side}
            stroke={mid}
            strokeWidth="1.5"
          />
          <path
            d="M19 12q0-6 6-6h19l13 13v32q0 6-6 6H25q-6 0-6-6Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
          <path d="M21 28V12q0-4 4-4h18l12 12Z" fill={shine} />
          <path d="M44 6v10q0 4 4 4h9Z" fill={white} fillOpacity=".86" />
          <g stroke={white} strokeWidth="3.1">
            <path d="m25 25 2.4 2.5 5-5M37 25h10M25 35l2.4 2.5 5-5M37 35h6M26 46h9" />
          </g>
          <circle cx="52" cy="51" r="14" fill={edge} />
          <circle
            cx="52"
            cy="49"
            r="14"
            fill="#6542cc"
            stroke={white}
            strokeWidth="1.7"
          />
          <path
            d="M52 41v15m-6.3-6.1L52 56l6.3-6.1"
            stroke="#fff"
            strokeWidth="3.7"
          />
        </>
      )}
      {name === "feature" && (
        <>
          <path
            d="M5 25 15 11h37l13 12v28L55 63H14l-9-8Z"
            fill={side}
            stroke={deep}
            strokeWidth="1.8"
          />
          <path
            d="M6 21 15 10h42l8 8v29l-9 11H13l-7-7Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
          <path d="M8 23 16 12h40l7 7-28 7-27 8Z" fill={shine} />
          <path
            d="m23 25-10 9 10 9m23-18 10 9-10 9m-8-23-8 28"
            stroke={edge}
            strokeWidth="5.5"
            opacity=".45"
            transform="translate(0 1.8)"
          />
          <path
            d="m23 25-10 9 10 9m23-18 10 9-10 9m-8-23-8 28"
            stroke="#f1ffff"
            strokeWidth="4.5"
          />
          <path
            d="m58 2 3.1 8.4L70 14l-8.9 3.6L58 26l-3.3-8.4L46 14l8.7-3.6Z"
            fill={white}
            stroke={deep}
            strokeWidth="1.2"
          />
        </>
      )}
      {name === "bug" && (
        <>
          <path
            d="m23 9 7 9m19-9-7 9M9 22l10 8M6 41h11M8 60l12-9m43-29-10 8m13 11H55m9 19-12-9"
            stroke={mid}
            strokeWidth="5.3"
          />
          <path
            d="M22 27c0-19 28-19 28 0v5H22Z"
            fill={back}
            stroke={light}
            strokeWidth="2.4"
          />
          <path
            d="M15 36q0-8 8-8h26q8 0 8 8v6c0 31-42 31-42 0Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
          <path d="M18 40v-6q0-4 6-4h27L32 40l-14 8Z" fill={shine} />
          <path d="M36 29v32" stroke={edge} strokeWidth="3.3" opacity=".8" />
          <path d="M37.5 33v20" stroke={white} strokeWidth="1.3" />
          <circle cx="25.5" cy="40" r="3.4" fill={white} />
          <circle cx="46.5" cy="40" r="3.4" fill={white} />
          <circle cx="28" cy="51" r="2.2" fill={white} />
          <circle cx="44" cy="51" r="2.2" fill={white} />
        </>
      )}
      {name === "api" && (
        <>
          <path
            d="M38 15h18v12m-42 16v13h17"
            stroke={light}
            strokeWidth="3.6"
          />
          <path
            d="m50 21 6 6 6-6M25 50l6 6-6 6"
            stroke={accent}
            strokeWidth="3.6"
          />
          <path
            d="m5 16 15-9 15 9v18l-15 9-15-9Z"
            fill={side}
            stroke={light}
            strokeWidth="1.6"
          />
          <path
            d="m5 16 15-9 15 9-15 9Z"
            fill={back}
            stroke={white}
            strokeWidth="1.3"
          />
          <path
            d="m5 16 15 9v18L5 34Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
          <path
            d="m37 38 15-9 15 9v18l-15 9-15-9Z"
            fill={side}
            stroke={light}
            strokeWidth="1.6"
          />
          <path
            d="m37 38 15-9 15 9-15 9Z"
            fill={accent}
            stroke={white}
            strokeWidth="1.3"
          />
          <path
            d="m37 38 15 9v18l-15-9Z"
            fill={face}
            stroke={rim}
            strokeWidth="1.2"
          />
        </>
      )}
    </svg>
  );
}
