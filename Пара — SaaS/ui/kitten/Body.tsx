import type { ReactElement } from "react";
import type { Brush } from "./Palette";

export function Paw({ p }: { p: Brush }) {
  return (
    <g>
      <ellipse cy="16" rx="46" ry="22" fill={p("shadow")} opacity=".66" />
      <path
        d="M-38 3C-35 -39 33 -45 39 -3C42 16 33 29 24 29Q15 31 11 25Q-1 34 -11 26C-29 35 -41 19 -38 3"
        fill={p("cream")}
      />
      <path
        d="M-12 27Q-8 20 -11 10Q-16 20 -12 27 M11 27Q13 22 10 9Q7 21 11 27"
        fill="#83654d"
        opacity=".42"
      />
      <ellipse cy="-13" rx="28" ry="13" fill={p("light")} opacity=".51" />
    </g>
  );
}

export function Sparkle({ p }: { p: Brush }) {
  return (
    <path
      d="M0 -26C3 -5 4 -4 25 0C4 3 3 5 0 26C-4 5 -4 3 -25 0C-4 -4 -3 -5 0 -26Z"
      fill={p("gold")}
    />
  );
}

export function Body({ p, offline }: { p: Brush; offline: boolean }) {
  return (
    <>
      <ellipse
        cx="316"
        cy={offline ? 481 : 478}
        rx="190"
        ry="29"
        fill={p("shadow")}
        opacity=".5"
      />
      {!offline && (
        <g className="kitty-tail">
          <path
            d="M232 424C166 433 132 424 128 374C125 342 73 348 75 382C82 471 147 484 227 471"
            fill={p("fur")}
          />
          <path
            d="M131 393Q123 390 116 397Q108 393 102 399Q91 393 78 400C57 330 139 346 131 393"
            fill={p("cream")}
          />
          <path
            d="M87 426L133 407L143 420L101 445Q93 439 87 426"
            fill={p("stripe")}
          />
          <path
            d="M151 423Q151 447 136 465L159 471Q172 451 169 426Z"
            fill={p("stripe")}
          />
        </g>
      )}
      <g className="kitty-body">
        <path
          d="M197 389C203 314 254 281 320 281C397 281 443 317 442 395C441 448 393 493 319 493C240 493 194 449 197 389"
          fill={p("fur")}
        />
        <ellipse cx="320" cy="404" rx="88" ry="78" fill={p("cream")} />
        <path
          d="M206 338Q219 338 243 351L259 458L235 447Q213 417 206 338"
          fill={p("strap")}
        />
        <path
          d="M434 338Q421 338 397 351L381 458L405 447Q427 417 434 338"
          fill={p("strap")}
        />
        <g fill={p("trim")}>
          <rect
            x="216"
            y="395"
            rx="4"
            width="30"
            height="19"
            transform="rotate(-10 231 405)"
          />
          <rect
            x="394"
            y="395"
            rx="4"
            width="30"
            height="19"
            transform="rotate(10 409 405)"
          />
        </g>
        <ellipse
          cx="320"
          cy="372"
          rx="112"
          ry="33"
          fill={p("shadow")}
          opacity=".48"
        />
        <path
          d="M212 354C217 342 423 342 428 354C434 386 208 386 212 354"
          fill={p("jade")}
        />
        <g className="kitty-bell">
          <ellipse
            cx="321"
            cy="397"
            rx="27"
            ry="21"
            fill={p("shadow")}
            opacity=".62"
          />
          <circle cx="320" cy="388" r="19.5" fill={p("gold")} />
          <path d="M305 389Q320 385 335 389Q320 395 305 389" fill="#7d4211" />
          <circle cx="320" cy="390" r="3.8" fill="#713914" />
          <path
            d="M320 373Q321 384 333 387Q322 387 320 401Q318 388 307 387Q318 385 320 373"
            fill="#ffecac"
          />
          <ellipse
            cx="315"
            cy="376"
            rx="5"
            ry="2"
            fill="#fff8cd"
            opacity=".76"
            transform="rotate(-28 315 376)"
          />
        </g>
        <ellipse
          cx="320"
          cy="340"
          rx="156"
          ry="61"
          fill={p("shadow")}
          opacity=".48"
        />
      </g>
    </>
  );
}

export function Wave({ p }: { p: Brush }) {
  return (
    <g className="kitty-wave">
      <path
        d="M412 401C430 382 463 407 479 325C483 296 542 307 542 336C538 415 493 470 419 455C396 449 394 421 412 401"
        fill={p("fur")}
      />
      <g transform="translate(523 332) rotate(16)">
        <path
          d="M-43 8C-54 -1 -45 -23 -30 -23C-30 -45 -10 -51 1 -38C11 -52 32 -43 31 -24C51 -27 56 -4 46 4C40 62 -39 60 -43 8"
          fill={p("cream")}
        />
        <g fill={p("pink")}>
          <ellipse
            cx="-27"
            cy="-10"
            rx="9.5"
            ry="11.5"
            transform="rotate(-18 -27 -10)"
          />
          <ellipse cy="-20" rx="10.4" ry="12" />
          <ellipse
            cx="27"
            cy="-9"
            rx="9.6"
            ry="11.5"
            transform="rotate(21 27 -9)"
          />
          <path d="M-20 19C-20 9 -9 2 0 2C13 2 23 14 20 22C17 33 -21 33 -20 19" />
        </g>
      </g>
    </g>
  );
}

export function Magnifier({
  p,
  prefix,
  children,
}: {
  p: Brush;
  prefix: string;
  children: ReactElement;
}) {
  // Render the same live portrait on both sides of the rim. An SVG <use>
  // shadow tree can lose the ancestor selectors for blinking and looking.
  const subject = <g transform="translate(-5 25)">{children}</g>;
  return (
    <g className="kitty-optics" transform="translate(5 -25)">
      <defs>
        <clipPath id={prefix + "outside"}>
          <path
            className="kitty-aperture"
            clipRule="evenodd"
            d="M-300 -300H950V950H-300Z M328.5 235a63.5 63.5 0 1 0 127 0a63.5 63.5 0 1 0 -127 0Z"
          />
        </clipPath>
        <clipPath id={prefix + "lens"}>
          <circle cx="392" cy="235" r="63.5" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${prefix}outside)`}>{subject}</g>
      <path
        d="M397 405Q438 403 467 349C486 315 528 331 510 382C487 453 434 474 402 458Q373 444 397 405Z"
        fill={p("fur")}
      />
      <g className="kitty-glass">
        <g clipPath={`url(#${prefix}lens)`}>
          {/* Cancel the wrist rotation inside the zoom so only the field of view moves. */}
          <g transform="translate(392 235) scale(1.24) translate(-392 -235)">
            <g className="kitty-lens-view">{subject}</g>
          </g>
          <circle cx="392" cy="235" r="64" fill={p("glass")} />
          <path
            d="M411 185Q430 190 439 206"
            stroke="#fff"
            strokeWidth="5.7"
            fill="none"
            opacity=".83"
            strokeLinecap="round"
          />
          <path
            d="M397 183L401 183"
            stroke="white"
            strokeWidth="5.2"
            fill="none"
            opacity=".82"
            strokeLinecap="round"
          />
          <path
            d="M347 254Q351 268 366 277"
            stroke="#f4ffff"
            strokeWidth="2.8"
            strokeLinecap="round"
            opacity=".53"
            fill="none"
          />
        </g>
        <g fill="none">
          <circle
            cx="392"
            cy="237"
            r="68.2"
            stroke="#48210e"
            strokeWidth="16"
            opacity=".38"
          />
          <circle
            cx="392"
            cy="235"
            r="63"
            stroke={p("trim")}
            strokeWidth="5.8"
          />
          <circle
            cx="392"
            cy="235"
            r="69.5"
            stroke={p("jade")}
            strokeWidth="12"
          />
          <circle
            cx="392"
            cy="235"
            r="73"
            stroke={p("jade")}
            strokeWidth="2"
            opacity=".71"
          />
        </g>
        <g transform="translate(433 288) rotate(-36)">
          <rect
            x="-13"
            y="-7"
            width="26"
            height="178"
            rx="12"
            fill={p("handle")}
          />
          <rect
            x="-15.5"
            y="-8"
            width="31"
            height="28"
            rx="8"
            fill={p("handle")}
          />
          <rect
            x="-15.5"
            y="13"
            width="31"
            height="16"
            rx="3.5"
            fill={p("trim")}
          />
          <rect
            x="-7"
            y="34"
            width="3.5"
            height="117"
            rx="1.7"
            fill="#9ce7cf"
            opacity=".36"
          />
        </g>
        <g transform="translate(489 363) rotate(9) scale(1.07)">
          <Paw p={p} />
        </g>
      </g>
    </g>
  );
}

export function Offline({ p }: { p: Brush }) {
  return (
    <>
      <rect x="130" y="426" rx="9" width="380" height="71" fill={p("strap")} />
      <rect x="140" y="441" rx="6" width="360" height="38" fill={p("paper")} />
      <rect x="130" y="425" rx="8" width="380" height="31" fill={p("jade")} />
      <path d="M304 450H336V498L320 490L304 498Z" fill={p("trim")} />
      <g transform="translate(524 73)" strokeLinecap="round" fill="none">
        <path
          d="M-48 -10Q0 -57 48 -10M-27 10Q0 -16 27 10M0 26v2"
          stroke={p("jade")}
          strokeWidth="16"
        />
        <path d="M-31 -46L31 46" stroke="#ed724d" strokeWidth="12" />
      </g>
    </>
  );
}
