import { Parent } from "../family";
export const metadata = {
  title: "Кабинет родителя",
  appleWebApp: {
    title: "Пара Семья",
    capable: true,
    statusBarStyle: "default",
  },
  manifest: "/parent.webmanifest",
};
export default function ParentPage() {
  return <Parent />;
}
