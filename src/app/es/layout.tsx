import type { ReactNode } from "react";
import { RootShell } from "@/components/pages";
import { SITE } from "@/lib/site";

export const metadata = { metadataBase: new URL(SITE) };

export default function Layout({ children }: { children: ReactNode }) {
  return <RootShell lang="es">{children}</RootShell>;
}
