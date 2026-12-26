import { AboutPage } from "@/components/pages";
import { metadataFor } from "@/lib/site";

export const metadata = metadataFor("es", "about");

export default function Page() {
  return <AboutPage lang="es" />;
}
