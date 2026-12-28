export type FamilyRole = "student" | "family";
export type DemoRole = "today" | FamilyRole;
export type DemoLook = "glass" | "mint" | "dusk" | "tempo";
export type OpenDemo = (role: DemoRole, look?: DemoLook) => void;
export type NavProps = {
  open: OpenDemo;
  selectRole: (role: DemoRole) => void;
  signed: boolean;
};
