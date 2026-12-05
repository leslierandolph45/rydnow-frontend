import { AppShell } from "@/components/AppShell";

export default function RiderLayout({ children }: { children: React.ReactNode }) {
  return <AppShell need="rider">{children}</AppShell>;
}
