import { WifiOff } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Offline" };

export default function Offline() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Logo size={34} />
      <span className="mt-10 flex h-20 w-20 items-center justify-center rounded-full bg-brand-50 text-brand-700">
        <WifiOff className="h-9 w-9" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold text-brand-900">You&apos;re offline</h1>
      <p className="mt-2 text-muted">Check your mobile data or Wi-Fi. Your bookings are safe — open Rydnow again when you&apos;re back online.</p>
      <p className="mt-4 text-sm text-muted">In an emergency, call <a href="tel:112" className="font-bold text-brand-700">112</a>.</p>
      <Link href="/" className="mt-8 flex h-12 items-center rounded-2xl bg-brand-700 px-6 font-semibold text-white">
        Try again
      </Link>
    </main>
  );
}
