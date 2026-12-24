import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, LegalPage, MailLink, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for using the Rydnow app and website in Ghana.",
};

const linkClass = "font-semibold text-brand-700 underline";

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Rydnow Terms of Service"
      updated="24 December 2026"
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

      <Section id="eligibility" title="2. Eligibility and minimum age">
        <Bullets
          items={[
            "You must be at least 18 years old and legally capable of entering into a binding agreement to create a Rydnow account, book any Rydnow service, or register as a motorbike rider.",
            "Minors under 18 may not hold a Rydnow account and may not travel on an okada motorbike ride booked through Rydnow unaccompanied.",
            "By creating an account or using Rydnow, you confirm that you meet these requirements. We may suspend or close any account that we reasonably believe belongs to, or is being used by, a person under 18.",
          ]}
        />
      </Section>

      <Section id="accounts" title="3. Your account">
        <Bullets
          items={[
            "You must provide accurate registration details, including a valid phone number, and keep your account secure.",
            "You are responsible for all activity carried out under your account.",
            "Motorbike riders must complete identity, licence, motorbike, and safety verification before going online.",
            "We may suspend or restrict accounts that violate these terms, engage in fraud, or compromise rider or customer safety.",
          ]}
        />
      </Section>

      <Section id="verification" title="4. Rider verification and limits of responsibility">
        <p>
          Every motorbike rider must complete identity and document verification before going online on Rydnow. This
          includes a review of identity documents (such as the Ghana Card), driving licence, motorbike registration,
          insurance and roadworthy documents, and other checks described in the rider onboarding process.
        </p>
        <h3 className="font-bold text-brand-900">Fake or misleading documents</h3>
        <p>
          If a rider submits fake, forged, altered, or otherwise misleading documents or
          information, or allows another person to use their verified account, Rydnow may:
        </p>
        <Bullets
          items={[
            "Immediately suspend the rider's account while the matter is investigated.",
            "Permanently terminate the rider's account and bar the rider from registering again.",
            "Withhold or forfeit fraudulent, disputed, or improperly obtained balances and earnings, where permitted by Ghanaian law.",
            "Report the matter to law enforcement or relevant regulatory authorities where appropriate.",
          ]}
        />
        <h3 className="font-bold text-brand-900">Limits of Rydnow&apos;s responsibility</h3>
        <Bullets
          items={[
            "Verification is a reasonable administrative review of the documents and information submitted by a rider. It is not an absolute guarantee of a rider's future conduct, driving skill, the roadworthiness of a motorbike at any particular time, or the safety of any trip.",
            "Motorbike riders are independent service providers and are responsible for their own conduct, for obeying road traffic laws, and for keeping their motorbikes safe and roadworthy.",
            "Customers should check that the rider and motorbike match the details shown in the app before starting a trip, and report any mismatch or safety concern to Rydnow.",
            "To the fullest extent permitted by the laws of Ghana, Rydnow is not responsible for the acts or omissions of independent motorbike riders. Nothing in these terms limits any liability or consumer right that cannot be excluded or limited under Ghanaian law.",
          ]}
        />
      </Section>

      <Section id="bookings" title="5. Bookings and road safety">
        <Bullets
          items={[
            "Estimated fares are shown before you confirm a booking. Final fares may reflect extra stops, waiting time, or verified waste bin counts.",
            "For parcel deliveries, you must not send illegal, hazardous, perishable, or prohibited items.",
          ]}
        />
        <h3 className="font-bold text-brand-900">Mandatory helmet and road safety compliance</h3>
        <Bullets
          items={[
            "Under Ghanaian road traffic law, including the Road Traffic Regulations, 2012 (L.I. 2180), both the rider and any passenger on a motorbike are legally required to wear a protective crash helmet at all times while riding, regardless of whether a helmet is provided.",
            "Passengers must not start or continue an okada ride without wearing a properly fastened protective crash helmet.",
            "Riders must wear a properly fastened protective crash helmet at all times and must refuse to carry any passenger who is not wearing one.",
            "Riders and passengers must also obey all other applicable road traffic laws and safety rules, including speed limits, traffic signals, and legal passenger limits.",
          ]}
        />
      </Section>

      <Section id="cancellations" title="6. Cancellations and cancellation fees">
        <Bullets
          items={[
            "You may cancel a booking in the app. If a cancellation fee applies, it is always displayed upfront in the app before you confirm the cancellation, so you can decide whether to proceed.",
            "Cancellation fees are reasonably capped: you will never be charged more than the cancellation fee displayed in the app at the time you confirm, and never more than the estimated base fare for that booking.",
          ]}
        />
        <h3 className="font-bold text-brand-900">When you can cancel without a fee</h3>
        <p>You can cancel a booking without paying a cancellation fee:</p>
        <Bullets
          items={[
            "Before a motorbike rider accepts your booking.",
            "Within the free cancellation grace period shown in the app after a rider accepts.",
            "If the rider is significantly delayed beyond the estimated arrival time shown in the app.",
            "If the rider asks or pressures you to cancel the booking.",
            "If you have a genuine safety concern, or the rider or motorbike does not match the details shown in the app.",
          ]}
        />
        <p>
          If you were charged a cancellation fee that you believe was not due, contact us within 7 days as described in
          the disputes section below.
        </p>
      </Section>

      <Section id="payments" title="7. Payments, wallet, and gift cards">
        <Bullets
          items={[
            "Rydnow accepts Mobile Money (MTN MoMo, Telecel Cash, AirtelTigo Money), debit/credit cards processed by licensed third-party payment processors, cash, and Rydnow wallet or gift card balances.",
            "All payments, wallet top-ups, and gift cards on Rydnow are exclusively for physical real-world services (motorbike rides, parcel deliveries, and waste pickups).",
            "Refunds and fare adjustments for disputed trips are reviewed by our support team in line with the disputes section of these terms.",
          ]}
        />
        <h3 className="font-bold text-brand-900">Gift cards and wallet balances</h3>
        <Bullets
          items={[
            <>
              <strong>Non-transferable.</strong> Gift cards, promotional credits, and wallet balances belong to the
              Rydnow account that holds them and cannot be transferred to another account or person.
            </>,
            <>
              <strong>No cash redemption.</strong> Gift cards, promotional credits, and wallet balances cannot be
              exchanged for cash, except where required by law.
            </>,
            <>
              <strong>Expiry.</strong> Promotional credits and gift cards expire on the date stated when they are issued
              or shown in the app. Paid wallet balances (money you have topped up yourself) do not expire while your
              account remains active, subject to any applicable Ghanaian rules on dormant accounts or unclaimed funds.
            </>,
            <>
              <strong>Account deletion.</strong> Before deleting your account, please use any remaining wallet balance
              or gift card balance, or contact <MailLink subject="Rydnow wallet balance before account deletion" /> to
              request a review and settlement of any eligible unused paid wallet balance. When your account is
              permanently deleted, unused promotional credits, expired gift cards, and ineligible unredeemed balances
              are permanently forfeited and cannot be recovered.
            </>,
          ]}
        />
      </Section>

      <Section id="conduct" title="8. Behaviour and prohibited conduct">
        <p>
          To keep Rydnow safe and fair for customers and motorbike riders, you must not, and must not encourage others
          to:
        </p>
        <Bullets
          items={[
            "Verbally or physically abuse, harass, threaten, intimidate, or discriminate against any customer, rider, or Rydnow staff member.",
            "Overload a motorbike by exceeding the legal passenger limit or safe weight limits.",
            "Carry, send, or ask a rider to carry illegal, hazardous, stolen, or otherwise prohibited items.",
            "Request or offer services outside those offered by Rydnow, or arrange trips or payments outside the Rydnow platform to avoid fees or safety checks.",
            "Damage Rydnow property, a rider's motorbike, or another person's property.",
            "Commit fraud, abuse promotions, gift cards, or referral codes, or make bad-faith chargebacks or payment disputes.",
            "Tamper with, interfere with, or attempt to gain unauthorised access to the Rydnow app, website, or systems, or use them for any unlawful purpose.",
            "Provide false information or impersonate another person.",
          ]}
        />
        <p>
          Depending on the seriousness of the conduct, Rydnow may issue a warning, suspend the account temporarily, or
          permanently terminate the account, and may report the matter to law enforcement or relevant authorities where
          appropriate.
        </p>
      </Section>

      <Section id="deletion" title="9. Closing or deleting your account">
        <p>
          You can permanently delete your account at any time inside the Rydnow app under{" "}
          <strong>Account &rarr; Delete account</strong> (or <strong>Account &rarr; Profile &rarr; Delete account</strong>
          ) once you have no active trips or deliveries in progress. Before deleting your account, please use any
          remaining wallet or gift card balance, or contact <MailLink subject="Rydnow wallet balance before account deletion" />{" "}
          to request a review and settlement of any eligible unused paid wallet balance. You can review full details on
          our{" "}
          <Link href="/delete-account" className={linkClass}>
            Delete account
          </Link>{" "}
          page.
        </p>
      </Section>

      <Section id="disputes" title="10. Disputes, complaints, and appeals">
        <Bullets
          items={[
            <>
              <strong>Raise a dispute within 7 days.</strong> If you have a complaint or dispute about a booking, fare,
              cancellation fee, payment, or rider conduct, raise it within 7 days of the booking through the in-app Help
              or support section, or by emailing <MailLink subject="Rydnow dispute" />.
            </>,
            <>
              <strong>What to include.</strong> Your booking reference, the date and time of the booking, a clear
              description of the issue, and any supporting evidence such as receipts, screenshots, or photos.
            </>,
            <>
              <strong>Review timeline.</strong> We aim to acknowledge your dispute within 1&ndash;2 business days and to
              give you a written decision within 5&ndash;10 business days. Complex safety or payment reviews may take
              longer, in which case we will keep you updated on progress.
            </>,
            <>
              <strong>Appeals.</strong> If you disagree with our decision, you may submit one formal appeal within 7
              days of receiving the decision by emailing <MailLink subject="Rydnow dispute appeal" />, including any
              additional evidence. Your appeal will be reviewed by a senior member of our team, who will give you a
              written outcome.
            </>,
            "Nothing in this process limits any non-waivable statutory consumer rights you have under Ghanaian law.",
          ]}
        />
      </Section>

      <Section id="ip" title="11. Intellectual property">
        <Bullets
          items={[
            "The Rydnow app, website, name, branding, logos, trademarks, design, content, and software are the exclusive intellectual property of Rydnow (S&L Tech) and its licensors, and are protected by Ghanaian and international intellectual property laws.",
            "We grant you a limited, revocable, non-exclusive, non-transferable licence to use the Rydnow app and website for your personal use, or for authorised business use, in line with these terms.",
            "You may not copy, modify, distribute, sell, reverse engineer, decompile, or create derivative works from the Rydnow app or software, except where the law expressly permits it.",
            "You may not use the Rydnow name, logos, or branding without our prior written permission.",
          ]}
        />
      </Section>

      <Section id="liability" title="12. Limitation of liability">
        <p>
          To the fullest extent permitted by the laws of Ghana, S&amp;L Tech is not liable for indirect or
          consequential losses arising from your use of the platform, network interruptions, or actions of third-party
          payment providers or independent motorbike riders. Nothing in these terms limits liability that cannot be
          excluded by law.
        </p>
      </Section>

      <Section id="privacy" title="13. Privacy">
        <p>
          Our{" "}
          <Link href="/privacy-policy" className={linkClass}>
            Privacy Policy
          </Link>{" "}
          explains how we collect, use, and protect your personal information.
        </p>
      </Section>

      <Section id="changes" title="14. Changes to these terms">
        <Bullets
          items={[
            "We may update these terms from time to time, for example to reflect changes to our services, the law, or safety requirements. When we do, we will update the \"Last updated\" date at the top of this page.",
            "If we make material changes, we will notify you with reasonable advance notice before the changes take effect, through an in-app notice, a banner on our website, or an email or SMS to the contact details on your account.",
            "If you continue to use Rydnow on or after the date the updated terms take effect, you are deemed to accept the updated terms. If you do not agree with the changes, you should stop using Rydnow and may delete your account.",
          ]}
        />
      </Section>

      <Section id="contact" title="15. Contact us">
        <p>
          Questions about these terms or a trip? Reach us through the in-app Help section or email{" "}
          <MailLink subject="Rydnow Terms of Service" />.
        </p>
      </Section>
    </LegalPage>
  );
}
