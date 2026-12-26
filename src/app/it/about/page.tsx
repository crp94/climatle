import { AboutPage } from "@/components/pages";
import { metadataFor } from "@/lib/site";

export const metadata = metadataFor("it", "about");

export default function Page() {
  return <AboutPage lang="it" />;
}
