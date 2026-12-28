import { EmotionCat } from "../app/EmotionCat";
import { art } from "../lib/site";

type Props = {
  image: string;
  alt?: string;
  preview?: boolean;
  priority?: boolean;
};

export function SiteArt({
  image,
  alt = "",
  preview = false,
  priority = false,
}: Props) {
  const item = image.startsWith("pic:")
    ? { src: "/picture/" + image.slice(4) }
    : art[image as keyof typeof art];
  if (!item) return null;
  if ("pose" in item) return <EmotionCat mood={item.pose} still={preview} />;
  if (!item.src) return null;
  return (
    <img
      alt={alt}
      src={item.src}
      fetchPriority={priority ? "high" : "auto"}
      loading={priority || preview ? "eager" : "lazy"}
    />
  );
}
