import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, LegalPage, MailLink, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for using the Rydnow app and website in Ghana.",
};

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Rydnow Terms of Service"
      updated="23 December 2026"
      intro={
        <p>
          These Terms of Service govern your use of the Rydnow mobile app and website, operated by S&amp;L Tech in
          Ghana. By creating an account or booking a service on Rydnow, you agree to these terms.
        </p>
      }
    >
      <Section id="services" title="1. About Rydnow">
        <p>
          Rydnow is an on-demand mobility and logistics platform connecting customers in Ghana with independent,
          verified motorbike riders for:
        </p>
        <Bullets
          items={[
            "Okada motorbike rides.",
            "Same-day and scheduled parcel delivery.",
            "Household, compound, and business waste pickup.",
          ]}
        />
        <p>
          S&amp;L Tech provides the technology platform that matches customers with motorbike riders and processes
          payments. Motorbike riders operate as independent service providers.
        </p>
      </Section>

      <Section id="accounts" title="2. Your account">
        <Bullets
          items={[
            "You must provide accurate registration details, including a valid phone number, and keep your account secure.",
            "You are responsible for all activity carried out under your account.",
            "Motorbike riders must complete identity, licence, motorbike, and safety verification before going online.",
            "We may suspend or restrict accounts that violate these terms, engage in fraud, or compromise rider or customer safety.",
          ]}
        />
      </Section>

      <Section id="bookings" title="3. Bookings, safety, and cancellations">
        <Bullets
          items={[
            "Estimated fares are shown before you confirm a booking. Final fares may reflect extra stops, waiting time, or verified waste bin counts.",
            "For okada motorbike rides, both riders and passengers must follow Ghana road traffic laws and safety guidance, including wearing a helmet where provided.",
            "For parcel deliveries, you must not send illegal, hazardous, perishable, or prohibited items.",
            "You may cancel a booking before pickup. Late cancellations after a motorbike rider has been dispatched may incur a cancellation fee shown in the app.",
          ]}
        />
      </Section>

      <Section id="payments" title="4. Payments, wallet, and gift cards">
        <Bullets
          items={[
            "Rydnow accepts Mobile Money (MTN MoMo, Telecel Cash, AirtelTigo Money), debit/credit cards processed via Paystack, cash, and Rydnow wallet or gift card balances.",
            "All payments, wallet top-ups, and gift cards on Rydnow are exclusively for physical real-world services (motorbike rides, parcel deliveries, and waste pickups).",
            "Refunds and fare adjustments for disputed trips are reviewed by our support team in line with our dispute policy.",
          ]}
        />
      </Section>

      <Section id="deletion" title="5. Closing or deleting your account">
        <p>
          You can permanently delete your account at any time inside the Rydnow app under{" "}
          <strong>Account &rarr; Delete account</strong> (or <strong>Account &rarr; Profile &rarr; Delete account</strong>
          ) once you have no active trips or deliveries in progress. You can also review full details on our{" "}
          <Link href="/delete-account" className="font-semibold text-brand-700 underline">
            Delete account
          </Link>{" "}
          page.
        </p>
      </Section>

      <Section id="liability" title="6. Limitation of liability">
        <p>
          To the fullest extent permitted by the laws of Ghana, S&amp;L Tech is not liable for indirect or
          consequential losses arising from your use of the platform, network interruptions, or actions of third-party
          payment providers or independent motorbike riders. Nothing in these terms limits liability that cannot be
          excluded by law.
        </p>
      </Section>

      <Section id="privacy" title="7. Privacy">
        <p>
          Our{" "}
          <Link href="/privacy-policy" className="font-semibold text-brand-700 underline">
            Privacy Policy
          </Link>{" "}
          explains how we collect, use, and protect your personal information.
        </p>
      </Section>

      <Section id="contact" title="8. Contact us">
        <p>
          Questions about these terms or a trip? Reach us through the in-app Help section or email{" "}
          <MailLink subject="Rydnow Terms of Service" />.
        </p>
      </Section>
    </LegalPage>
  );
}
