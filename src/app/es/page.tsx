import { HomePage } from "@/components/pages";
import { metadataFor } from "@/lib/site";

export const metadata = metadataFor("es", "home");

export default function Page() {
  return <HomePage lang="es" />;
}
