import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";
import { SkipLink } from "@/components/SkipLink";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Rydnow — okada, parcels and waste pickup", template: "%s · Rydnow" },
  description: "Book an okada ride, send a parcel or get your waste collected in Ghana. Riders: go online and earn with Rydnow.",
  applicationName: "Rydnow",
  appleWebApp: { capable: true, title: "Rydnow", statusBarStyle: "default" },
  formatDetection: { telephone: false },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icons/favicon-48.png", sizes: "48x48", type: "image/png" }], apple: "/apple-icon.png" },
};

export const viewport: Viewport = { themeColor: "#1739a8", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        <Providers>
          <SkipLink />
          {children}
        </Providers>
      </body>
    </html>
  );
}
