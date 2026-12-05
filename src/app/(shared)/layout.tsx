import { AppShell } from "@/components/AppShell";

export default function SharedLayout({ children }: { children: React.ReactNode }) {
  return <AppShell need="any">{children}</AppShell>;
}
