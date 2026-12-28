// Original “Чтение” artwork, grouped into independently animated joints.
export function Reading({ prefix }: { prefix: string }) {
  return (
    <svg
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 480 292"
    >
      <defs>
        <path
          id={prefix + "spark"}
          d="M0-17Q2-2 14 0Q2 2 0 17Q-2 2-14 0Q-2-2 0-17"
          fill="#fff9db"
        />
        <g id={prefix + "eye"}>
          <circle
            r="37"
            fill="#fff5d8"
            fillOpacity=".4"
            stroke="#26473f"
            strokeWidth="6"
          />
          <g className="reader-eyes">
            <ellipse rx="10" ry="14" cy="5" fill="#382a26" />
            <circle cx="-3" cy="0" r="3.5" fill="white" />
          </g>
        </g>
        <g id={prefix + "paw"} stroke="#653e2c" strokeWidth="4" fill="#fff1d2">
          <path d="M-23 6C-23-23 19-25 23-1C29 32-24 32-23 6Z" />
          <path d="M-8 20v-9M6 21l1-9" />
        </g>
      </defs>
      <ellipse
        cx="243"
        cy="260"
        rx="197"
        ry="13"
        fill="#76b69b"
        opacity=".39"
      />
      <use href={"#" + prefix + "spark"} x="85" y="84" />
      <use href={"#" + prefix + "spark"} x="380" y="50" />
      <use
        href={"#" + prefix + "spark"}
        transform="translate(431 115) scale(.65)"
      />
      <use
        href={"#" + prefix + "spark"}
        transform="translate(125 30) scale(.56)"
      />
      <g
        strokeLinecap="round"
        strokeLinejoin="round"
        stroke="#643e2a"
        strokeWidth="4"
      >
        <g className="reader-tail">
          <path
            d="M302 229C444 268 348 137 405 146C462 155 431 287 302 252Z"
            fill="#f3a24e"
          />
          <path
            d="M387 169l32-7M389 188l37-5M390 209l30 8"
            stroke="#cd6534"
            strokeWidth="9"
          />
        </g>
        <path
          fill="#f4a24e"
          d="M136 217Q124 179 158 153C110 142 122 95 141 75Q141 12 154 12Q166 10 204 41Q240 31 275 41Q315 6 327 12Q338 15 339 76C361 109 366 142 321 156Q350 188 343 231Z"
        />
        <path
          d="M155 66L160 31L185 50M296 50L321 30L325 67"
          stroke="none"
          fill="#e87b65"
        />
        <path
          d="M201 44q22 48 17-4M230 38q10 67 21 0M263 40q-4 49 17 4M132 94l30 10-34 4M350 94l-30 10 35 4"
          fill="#c96631"
          stroke="none"
        />
        <path
          d="M152 138Q153 117 189 122Q217 128 240 91Q261 126 291 122Q328 119 328 139Q306 171 240 172Q175 171 152 138"
          stroke="none"
          fill="#fff1d2"
        />
        <path
          d="M146 126l-45-10m45 21-40 7m228-18 44-10m-44 21 40 7M232 104q8-6 16 0"
          fill="none"
          stroke="#26473f"
        />
        <use href={"#" + prefix + "eye"} x="195" y="104" stroke="none" />
        <use href={"#" + prefix + "eye"} x="285" y="104" stroke="none" />
        <path d="M234 126h12l-6 5z" fill="#593e32" />
        <path
          d="M240 132q-6 12-15 5m15-5q6 12 15 5"
          fill="none"
          strokeWidth="3"
        />
        <g className="reader-book">
          <path
            fill="#286b5a"
            stroke="#214b43"
            d="M103 151L240 180 377 151 352 251 252 269Q240 277 228 269L128 251Z"
          />
          <path
            fill="#fff4d7"
            d="M115 153l7-12q61 1 118 36 52-35 118-36l7 12q-68 5-125 33-59-28-125-33Z"
          />
          <path
            d="M240 183v79M135 152q43 3 98 28m14 0q49-25 98-28"
            stroke="#b48b55"
            strokeWidth="2"
          />
          <path d="M230 187v74m20-74v74" stroke="#6dac93" strokeWidth="3" />
          <use href={"#" + prefix + "spark"} x="305" y="212" />
          <path d="M171 164v43l11-8 10 11v-40" fill="#fc916a" strokeWidth="3" />
          <use
            href={"#" + prefix + "paw"}
            transform="translate(117 203) rotate(-17)"
          />
          <use
            href={"#" + prefix + "paw"}
            transform="translate(363 203) rotate(17)"
          />
        </g>
      </g>
    </svg>
  );
}
