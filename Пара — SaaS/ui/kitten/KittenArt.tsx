import { Body, Magnifier, Offline, Paw, Sparkle, Wave } from "./Body";
import { Palette, type Brush } from "./Palette";
import { Portrait, type Mood } from "./Portrait";

export function KittenArt({ prefix, mood }: { prefix: string; mood: Mood }) {
  const paint: Brush = (name) => `url(#${prefix}${name})`;
  const offline = mood === "offline";
  const happy = mood === "happy";
  const tilt = offline ? -3 : happy ? 7.5 : -8;
  const head = (
    <g transform={`rotate(${tilt} 320 238)`}>
      <g className="kitty-head">
        <Portrait p={paint} mood={mood} />
      </g>
    </g>
  );

  return (
    <svg
      viewBox="0 0 640 512"
      width="640"
      height="512"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <Palette prefix={prefix} />
      <g key={mood} className="kitty-pose">
        {!offline && (
          <>
            <g transform="translate(107 142)">
              <g className="kitty-star">
                <Sparkle p={paint} />
              </g>
            </g>
            <g transform="translate(84 181) scale(.52)">
              <g className="kitty-star small">
                <Sparkle p={paint} />
              </g>
            </g>
            {happy && (
              <g transform="translate(526 107) scale(.85)">
                <g className="kitty-star small">
                  <Sparkle p={paint} />
                </g>
              </g>
            )}
          </>
        )}
        <Body p={paint} offline={offline} />
        {mood === "curious" ? (
          <Magnifier p={paint} prefix={prefix}>
            {head}
          </Magnifier>
        ) : (
          head
        )}
        {offline && <Offline p={paint} />}
        <g transform={offline ? "translate(218 410)" : "translate(218 456)"}>
          <Paw p={paint} />
        </g>
        {offline && (
          <g transform="translate(422 410)">
            <Paw p={paint} />
          </g>
        )}
        {happy && <Wave p={paint} />}
      </g>
    </svg>
  );
}
