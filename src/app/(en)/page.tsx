import { HomePage } from "@/components/pages";
import { metadataFor } from "@/lib/site";

export const metadata = metadataFor("en", "home");

export default function Page() {
  return <HomePage lang="en" />;
}
