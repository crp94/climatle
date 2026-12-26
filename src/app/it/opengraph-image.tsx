import { DICTS } from "@/i18n";
import { shareImage } from "@/lib/og";

export const alt = DICTS.it.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage("it");
}
