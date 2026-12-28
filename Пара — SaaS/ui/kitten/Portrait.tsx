import type { Brush } from "./Palette";

export type Mood = "curious" | "happy" | "offline";

function Eye({ p, x, sad }: { p: Brush; x: number; sad: boolean }) {
  return (
    <g transform={`translate(${x} ${sad ? 237 : 214})`}>
      <ellipse cy="4" rx="35" ry="41" fill={p("shadow")} opacity=".48" />
      <g className="kitty-blink">
        <path
          d="M-26 -5C-29 -42 27 -43 27 -4C30 38 -22 44 -26 -5"
          fill={p("iris")}
        />
        <ellipse rx="25.6" ry="30" fill={p("pupil")} />
        <g className="kitty-look">
          <ellipse rx="20" ry="25.2" fill="#150b0d" />
          <ellipse
            cx="5"
            cy="-15"
            rx="14"
            ry="10"
            fill={p("light")}
            opacity=".42"
            transform="rotate(22)"
          />
          <ellipse cx="-9" cy="-13" rx="7.7" ry="8.4" fill="#fffff7" />
          <circle cx="10.3" cy="7" r="3.4" fill="#fff9ea" />
          <path
            d="M14 -18Q21 -13 21 -4"
            stroke="#f5d2af"
            opacity=".47"
            fill="none"
            strokeWidth="2.7"
            strokeLinecap="round"
          />
          <path
            d="M-15 16Q-6 28 7 23"
            fill="none"
            stroke="#ae663c"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity=".56"
          />
        </g>
      </g>
      <path
        className="kitty-lid"
        d="M-23 1Q-2 17 24 1"
        stroke="#351a12"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
}

function Ear({ p, sad }: { p: Brush; sad: boolean }) {
  return (
    <g transform={sad ? "rotate(-29 206 128)" : undefined}>
      <g className="kitty-ear">
        <path
          d="M158 191Q131 142 157 54Q163 25 181 32Q242 48 288 102L207 195Z"
          fill={p("fur")}
        />
        <path
          d="M148 124Q147 83 160 47Q166 27 183 33Q219 43 248 66Q206 42 181 39Q167 36 162 54Z"
          fill="#ffebc8"
          opacity=".52"
        />
        <path
          d="M175 145Q161 119 175 64Q178 49 191 54Q237 75 249 101L196 150Q182 155 175 145Z"
          fill={p("ear")}
        />
        <path
          d="M173 96Q175 57 188 59Q200 60 226 78Q208 57 189 53Q174 47 173 66Z"
          fill="#ffd6bf"
        />
        <path
          d="M181 159l-9 -19 17 10 -3 -13 21 5Z"
          fill="#ffddb4"
          opacity=".86"
        />
      </g>
    </g>
  );
}

function Cheek({ p }: { p: Brush }) {
  return (
    <>
      <ellipse
        cx="166"
        cy="220"
        rx="19"
        ry="8"
        fill={p("stripe")}
        transform="rotate(28 166 220)"
      />
      <ellipse
        cx="161"
        cy="246"
        rx="15"
        ry="6.4"
        fill={p("stripe")}
        transform="rotate(22 161 246)"
      />
      <ellipse
        cx="208"
        cy="267"
        rx="25"
        ry="16"
        fill={p("shadow")}
        opacity=".35"
      />
      <ellipse cx="208" cy="264" rx="16" ry="8.6" fill={p("blush")} />
      <ellipse
        cx="206"
        cy="261"
        rx="10"
        ry="3"
        fill={p("light")}
        opacity=".38"
      />
    </>
  );
}

function Whiskers({ p }: { p: Brush }) {
  return (
    <g>
      <g fill={p("stripe")}>
        <circle cx="260" cy="261" r="2.6" />
        <circle cx="270" cy="269" r="2.4" />
        <circle cx="279" cy="259" r="2.2" />
      </g>
      <g fill={p("whisker")}>
        <path d="M251 257Q192 248 124 222Q122 222 124 224Q196 254 251 261Q254 260 251 257" />
        <path d="M250 270Q190 268 117 257Q115 258 118 259Q190 273 250 273Q253 272 250 270" />
        <path d="M251 281Q203 289 136 292Q132 293 136 294Q206 292 251 284Q254 283 251 281" />
      </g>
    </g>
  );
}

function Muzzle({ p, mood }: { p: Brush; mood: Mood }) {
  const happy = mood === "happy",
    sad = mood === "offline";
  return (
    <g transform={sad ? "translate(0 22)" : undefined}>
      <ellipse
        cx="320"
        cy="296"
        rx="125"
        ry="51"
        fill={p("shadow")}
        opacity=".64"
      />
      <path
        d="M320 239C293 225 233 228 231 267C226 308 282 324 320 301C363 324 414 304 409 266C406 228 349 225 320 239"
        fill={p("muzzle")}
      />
      <ellipse
        cx="272"
        cy="259"
        rx="47"
        ry="32"
        fill={p("light")}
        opacity=".3"
      />
      <ellipse
        cx="364"
        cy="257"
        rx="45"
        ry="27"
        fill={p("light")}
        opacity=".32"
      />
      <Whiskers p={p} />
      <g transform="translate(640 0) scale(-1 1)">
        <Whiskers p={p} />
      </g>
      {sad ? (
        <path
          d="M300 293 Q320 272 340 293"
          stroke="#351719"
          strokeWidth="6"
          strokeLinecap="round"
          fill="none"
        />
      ) : (
        <>
          <g className={happy ? "kitty-smile" : "kitty-squeak"}>
            <path
              d="M290 267Q320 254 350 267C348 316 294 319 290 267"
              fill={p("mouth")}
            />
            <path
              d="M304 296Q314 288 337 294Q322 310 304 296Z"
              fill={p("tongue")}
            />
            <path
              d="M289 266Q301 278 320 263Q336 278 350 266"
              fill="none"
              strokeWidth="5.6"
              stroke="#331514"
              strokeLinecap="round"
            />
          </g>
          {!happy && (
            <g className="kitty-o">
              <ellipse cx="320" cy="281" rx="10.6" ry="12" fill={p("mouth")} />
              <ellipse cx="320" cy="288" rx="6.5" ry="3.4" fill={p("tongue")} />
            </g>
          )}
        </>
      )}
      <ellipse
        cx="320"
        cy="257"
        rx="26"
        ry="16"
        fill={p("shadow")}
        opacity=".46"
      />
      <path
        d="M304 246C302 234 338 234 337 246C337 255 326 262 320 262C314 262 304 255 304 246"
        fill={p("nose")}
      />
      <ellipse
        cx="315"
        cy="242"
        rx="7"
        ry="2.1"
        transform="rotate(-8 315 242)"
        fill="#fff8eb"
        opacity=".77"
      />
    </g>
  );
}

export function Portrait({ p, mood }: { p: Brush; mood: Mood }) {
  const happy = mood === "happy",
    sad = mood === "offline";
  return (
    <>
      <Ear p={p} sad={sad} />
      <g transform="translate(640 0) scale(-1 1)">
        <Ear p={p} sad={sad} />
      </g>
      <ellipse
        cx="319"
        cy="331"
        rx="150"
        ry="43"
        fill={p("shadow")}
        opacity=".64"
      />
      <path
        d="M320 73C412 73 507 178 502 243C498 327 407 356 320 356C233 356 142 327 138 243C133 178 228 73 320 73"
        fill={p("face")}
      />
      <ellipse
        cx="404"
        cy="130"
        rx="77"
        ry="26"
        fill={p("rim")}
        opacity=".52"
        transform="rotate(34 404 130)"
      />
      <ellipse
        cx="236"
        cy="154"
        rx="64"
        ry="40"
        fill={p("light")}
        opacity=".16"
        transform="rotate(-39 236 154)"
      />
      <g transform="translate(0 1)">
        <path
          d="M279 82Q286 61 304 71Q316 57 331 71Q349 64 360 82Q331 99 279 82"
          fill={p("fur")}
        />
        {[-1, 0, 1].map((i) => (
          <g
            key={i}
            transform={`translate(${320 + i * 28} ${i === 0 ? 74 : 80}) rotate(${i * -8})`}
          >
            <path
              d={
                i === 0
                  ? "M-12 7Q-12 -4 0 -4Q14 -5 12 7Q9 28 1 37Q-6 37 -12 7"
                  : "M-10 7Q-10 -4 0 -4Q11 -3 10 7Q8 23 2 29Q-6 29 -10 7"
              }
              fill={p("tuft")}
            />
          </g>
        ))}
      </g>
      <ellipse
        cx="311"
        cy="325"
        rx="130"
        ry="43"
        fill={p("shadow")}
        opacity=".28"
      />
      <Cheek p={p} />
      <g transform="translate(640 0) scale(-1 1)">
        <Cheek p={p} />
      </g>
      {happy ? (
        <g strokeLinecap="round" fill="none">
          {[-1, 1].map((i) => (
            <g key={i} transform={`translate(${320 + i * 72} 209)`}>
              <path
                d="M-26 10Q0 -20 26 10"
                stroke="#833b23"
                strokeWidth="13"
                transform="translate(0 2)"
                opacity=".48"
              />
              <path
                d="M-26 10Q0 -20 26 10"
                stroke={p("nose")}
                strokeWidth="11"
              />
              <path
                d="M-15 -2Q-4 -11 9 -5"
                stroke="#d7936d"
                strokeWidth="2.4"
                opacity=".52"
              />
            </g>
          ))}
        </g>
      ) : (
        <>
          <g
            stroke={p("stripe")}
            strokeWidth="6"
            fill="none"
            strokeLinecap="round"
          >
            <path
              d={sad ? "M215 209Q238 210 254 191" : "M220 174Q234 155 257 159"}
            />
            <path
              d={sad ? "M425 209Q402 210 386 191" : "M384 169Q402 166 414 178"}
            />
          </g>
          <Eye p={p} x={248} sad={sad} />
          <Eye p={p} x={sad ? 392 : 399} sad={sad} />
        </>
      )}
      <Muzzle mood={mood} p={p} />
    </>
  );
}
