// Local paint servers let several instances live on a page, even in different themes.
const materials = {
  fur: ["#fff0d9", "#ffd3a1", "#f8ae66", "#da7332", "#943f1b"],
  face: ["#fbe6d2", "#f6c597", "#e8a06a", "#d98846", "#ab551e", "#662d10"],
  tuft: ["#ffe2bc", "#ffc18a", "#eb8953", "#bf5629", "#9e4217"],
  stripe: ["#ffcca3", "#ed9359", "#ce652e", "#b04b21", "#8f3515"],
  ear: ["#ffe0ce", "#f8bda9", "#f39984", "#cc7457"],
  cream: ["#fffcf1", "#f5ebd8", "#e8dcc6", "#c4ad96", "#765942"],
  muzzle: ["#fffef5", "#f8f0dc", "#efe4cf", "#d6bfa1", "#998264"],
  blush: ["#ffccbb", "#ffa291", "#ee8063", "#ce593e"],
  nose: ["#906866", "#603634", "#40211e", "#261415", "#160c0c"],
  mouth: ["#a34841", "#742f32", "#481c22", "#301318"],
  tongue: ["#ffc3ad", "#fa9785", "#d5665e"],
  iris: ["#b67841", "#884628", "#512619", "#2e130f"],
  pupil: ["#634c46", "#38231f", "#241312", "#170c0b", "#120807"],
  gold: ["#fff5c6", "#ffdc79", "#f4ad27", "#cd780b", "#925008"],
  pink: ["#ffd0c6", "#fda99c", "#e98d80", "#bd6355"],
};
const lights = {
  rim: ["#fffceb", "#ffe4cc", "#fdd0a9"],
  light: ["#fff", "#fff4d5"],
  shadow: ["#421d0b", "#4f2412"],
};
const edge = {
  strap: ["#034b41", "#118a75", "#097764", "#033c35"],
  jade: ["#95f0d6", "#23b79c", "#228f7a", "#087662", "#054f46"],
  handle: ["#074e45", "#149880", "#2bbda5", "#0a7668", "#014338"],
  trim: ["#fff1ab", "#fcd572", "#d88c1e", "#a06010"],
  whisker: ["#f7ce9f", "#cb793a", "#9f5021", "#ce8246"],
  paper: ["#f2d6a8", "#fff8dd", "#e7c69a"],
};

type Paint =
  keyof typeof materials | keyof typeof lights | keyof typeof edge | "glass";
export type Brush = (kind: Paint) => string;
export function Palette({ prefix }: { prefix: string }) {
  return (
    <defs>
      {Object.entries(materials).map(([kind, shades]) => {
        const face = kind === "face";
        return (
          <radialGradient
            key={kind}
            id={prefix + kind}
            cx={face ? ".66" : ".61"}
            cy={face ? ".06" : ".18"}
            r={face ? "1.02" : ".91"}
          >
            {shades.map((color, i) => (
              <stop
                key={i}
                offset={i / (shades.length - 1)}
                stopColor={color}
              />
            ))}
          </radialGradient>
        );
      })}
      {Object.entries(edge).map(([kind, shades]) => (
        <linearGradient
          id={prefix + kind}
          key={kind}
          x1="0"
          y1="0"
          x2={kind === "handle" || kind === "whisker" ? "1" : "0"}
          y2={kind === "handle" || kind === "whisker" ? "0" : "1"}
        >
          {shades.map((color, i) => (
            <stop key={i} offset={i / (shades.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      ))}
      {Object.entries(lights).map(([kind, shades]) => (
        <radialGradient key={kind} id={prefix + kind}>
          <stop stopColor={shades[0]} stopOpacity="1" />
          <stop offset=".54" stopColor={shades[1]} stopOpacity=".6" />
          <stop offset="1" stopColor={shades[1]} stopOpacity="0" />
        </radialGradient>
      ))}
      <linearGradient id={prefix + "glass"} x1=".05" y1=".05" x2=".6" y2="1">
        <stop stopColor="#e1fffc" stopOpacity=".44" />
        <stop offset=".25" stopColor="#ccf4ef" stopOpacity=".06" />
        <stop offset=".68" stopColor="#dcfff9" stopOpacity=".03" />
        <stop offset="1" stopColor="#85e8de" stopOpacity=".29" />
      </linearGradient>
    </defs>
  );
}
