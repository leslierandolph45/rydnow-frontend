import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, LegalPage, MailLink, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Rydnow collects, uses and shares personal information for customers and riders.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Rydnow Privacy Policy"
      updated="24 December 2026"
      intro={
        <>
          <p>
            This policy explains what personal information Rydnow collects when you use the Rydnow app and website as a
            customer or as a rider, how we use it, and who we share it with. Rydnow is run by S&amp;L Tech.
          </p>
          <p>
            Rydnow lets customers book okada rides, send parcels and arrange waste collection in Ghana, and lets riders
            accept those jobs and earn.
          </p>
        </>
      }
    >
      <Section id="collect" title="Information we collect">
        <h3 className="font-bold text-brand-900">Account and sign-in</h3>
        <Bullets
          items={[
            <>
              <strong>Phone number.</strong> You sign up and sign in with your phone number and a one-time code sent by
              SMS. We store the code only in hashed form, with an expiry time and a count of attempts.
            </>,
            <>
              <strong>Name and profile.</strong> Your full name, preferred language, and, if you add one, an email
              address (for example for receipts). Customers can add a profile photo; riders have a profile photo.
            </>,
            <>
              <strong>Preferences.</strong> Your notification and marketing preferences (SMS, push and email offers, and
              WhatsApp).
            </>,
            <>
              <strong>Device and app.</strong> For riders, the app version and platform (Android or iOS). We also record
              device identifiers linked to an account to help prevent fraud.
            </>,
          ]}
        />

        <h3 className="font-bold text-brand-900">Location</h3>
        <Bullets
          items={[
            <>
              <strong>Your location on the map.</strong> If you allow location access, the app uses your device&apos;s
              location to show where you are, set pickup points and find nearby riders. When you view nearby riders, your
              position is sent to our server to find riders around you.
            </>,
            <>
              <strong>Rider location.</strong> While a rider is online, the rider app shares the rider&apos;s location
              with Rydnow about every 15 seconds so nearby customers can be matched and trips can be tracked. We keep a
              history of these location updates, which can include accuracy, speed and heading.
            </>,
            <>
              <strong>Proof photos.</strong> Photos taken by riders as proof for waste collection and disposal are stored
              with the location and time they were taken.
            </>,
          ]}
        />

        <h3 className="font-bold text-brand-900">Bookings, parcels and waste collection</h3>
        <Bullets
          items={[
            "Pickup and destination addresses, map pins, landmarks, directions and notes or instructions.",
            "For parcels, the recipient's name and phone number. When someone books for another person, that passenger's name and phone number.",
            "For waste collection, the waste description and category, and the number and size of bins.",
            "Stops added to a trip, scheduled and recurring bookings, trip status and times, cancellations and reasons, fares, fees, tips, promo codes, ratings and rating comments.",
            "Trip share links, which let someone you share them with see the trip's progress and the rider's position without signing in.",
            "Safety information: saved places, emergency contacts (name, phone number and relationship), and SOS alerts, which can include your location and a message.",
            "Messages between a customer and a rider about a booking.",
          ]}
        />

        <h3 className="font-bold text-brand-900">Wallet, payments and gift cards</h3>
        <Bullets
          items={[
            "Wallet balances and wallet transactions, top-ups, payments, refunds and outstanding fees.",
            "Payment details such as the payment method, mobile money network and phone number, amount, status and payment references.",
            "Saved cards, if you save one: card type, brand, bank, expiry month and year, and the email used for the card. Card payments are handled by licensed third-party payment processors. The payment authorisation we keep for a saved card is stored encrypted.",
            "Gift cards you buy or redeem, including the recipient's name and any message, and your gift balance.",
            "Riders: earnings, statements, withdrawals, and mobile money payout details (network, number and account name).",
            "Business accounts, if you use one, including members and invoices.",
          ]}
        />

        <h3 className="font-bold text-brand-900">Rider verification</h3>
        <Bullets
          items={[
            "Date of birth, gender, city and home address.",
            "Ghana Card number, driving licence number and expiry dates.",
            "Motorbike details: make and model, plate number, colour and year, and insurance and roadworthy expiry dates.",
            "An emergency contact for the rider.",
            "Documents and photos uploaded for verification, such as Ghana Card (front and back), a selfie holding the Ghana Card, driving licence, motorbike insurance, roadworthy certificate, motorbike registration and photo, proof of address and waste collection permit, with document numbers, expiry dates and review status.",
            "Verification status, and records of complaints, incidents, restrictions and suspensions.",
          ]}
        />

        <h3 className="font-bold text-brand-900">Support, notifications and other channels</h3>
        <Bullets
          items={[
            "Support tickets and messages, including attachments you upload, and the booking they relate to.",
            "Notifications we send you in the app, by SMS, by email or by push, and delivery records.",
            "If you book by USSD or by phone call, your phone number, the session or call details, and the booking details you give. Call recordings, where calls are recorded, are kept for a limited time (30 days by default).",
            "Referrals and promo code use.",
            "Technical logs kept by our servers and hosting providers, such as IP addresses and request times.",
          ]}
        />
      </Section>

      <Section id="use" title="How we use your information">
        <Bullets
          items={[
            "To create your account and sign you in with SMS codes.",
            "To take bookings, match customers with nearby riders, calculate fares and routes, and show live trip progress.",
            "To process wallet top-ups, payments, refunds, gift cards and rider payouts.",
            "To verify riders and their documents before they can take jobs, and to keep customers and riders safe.",
            "To send trip updates, receipts, one-time codes and other service messages.",
            "To send offers and promotions, according to your marketing preferences, which you can change in Settings.",
            "To answer support requests, handle complaints, and prevent fraud and misuse.",
            "To keep records of trips, payments and account activity.",
          ]}
        />
      </Section>

      <Section id="share" title="Who we share information with">
        <h3 className="font-bold text-brand-900">Other users</h3>
        <p>
          When a booking is matched, the customer and rider see the details they need for the trip, such as names, pickup
          and destination, and the rider&apos;s location, motorbike details and rating. Recipients of parcels may be
          contacted about delivery. People you share a trip link with can see that trip&apos;s progress.
        </p>
        <h3 className="font-bold text-brand-900">Service providers</h3>
        <p>We use other companies to run Rydnow. They receive the information they need to provide their service:</p>
        <Bullets
          items={[
            <><strong>Licensed third-party payment processors</strong> process wallet top-ups, payments and card payments.</>,
            <><strong>SMS and notification service providers</strong> send SMS messages such as one-time sign-in codes, and support USSD and phone booking.</>,
            <><strong>Mapping and location services</strong> provide the map images shown in the app, calculate routes between pickup and destination, and support address search and looking up addresses from map pins. Your device may request map images directly from these services.</>,
            <><strong>Secure media storage providers</strong> may store uploaded files such as rider documents and photos.</>,
            <><strong>Secure cloud infrastructure and hosting providers</strong> host the Rydnow platform, backend, database and web app.</>,
            <>Email providers used to send emails such as receipts and welcome messages.</>,
          ]}
        />
        <p>
          We may also share information when required by law, or to protect the safety of customers, riders and the
          public, for example when an SOS alert is raised.
        </p>
      </Section>

      <Section id="device" title="Information stored on your device">
        <p>
          The app stores your sign-in tokens and your chosen language in your browser&apos;s local storage so you stay
          signed in. The app can also save some pages so it can show an offline screen. We do not use advertising
          trackers in the app.
        </p>
      </Section>

      <Section id="retention" title="How long we keep information">
        <p>
          We keep account information while your account is open. Some records, such as wallet and payment ledger
          entries, are designed so they cannot be changed or deleted, to keep financial records accurate. Where the law
          requires us to keep certain records, we keep them for as long as required. Call recordings are kept for a
          limited time (30 days by default).
        </p>
      </Section>

      <Section id="choices" title="Your choices and rights">
        <Bullets
          items={[
            "You can view and update your profile details in the app.",
            "You can delete saved places and emergency contacts in the app.",
            "You can change marketing preferences in Settings.",
            "You can turn off location access in your device or browser settings, but some features, such as finding nearby riders or going online as a rider, need your location.",
            <>
              You can ask us to access, correct or delete your personal information, or to delete your account. See{" "}
              <Link href="/delete-account" className="font-semibold text-brand-700 underline">
                Delete your Rydnow account
              </Link>
              .
            </>,
          ]}
        />
      </Section>

      <Section id="age" title="Age requirement">
        <p>
          Rydnow is intended for adults. You must be at least 18 years old to create a Rydnow account, book services or
          register as a rider, and we do not knowingly collect personal information from anyone under 18. If you believe
          a person under 18 has given us personal information, please email{" "}
          <MailLink subject="Rydnow privacy question" /> and we will review and delete it where appropriate.
        </p>
      </Section>

      <Section id="account-deletion" title="Deleting your account, wallet and gift card balances">
        <p>
          You can delete your account in the app or by email, as explained on our{" "}
          <Link href="/delete-account" className="font-semibold text-brand-700 underline">
            Delete account
          </Link>{" "}
          page. Before deleting your account, please use any remaining wallet or gift card balance, or email{" "}
          <MailLink subject="Rydnow wallet balance before account deletion" /> to request a review and settlement of any
          eligible unused paid wallet balance. When your account is permanently deleted, unused promotional credits,
          expired gift cards and ineligible unredeemed balances are permanently forfeited. We may keep certain payment,
          wallet and trip records where needed for accounting, dispute resolution, fraud prevention or where the law
          requires it.
        </p>
      </Section>

      <Section id="security" title="Security">
        <p>
          We use measures such as hashed one-time codes, encrypted storage of gift card codes, and access controls so that
          documents and proof photos are only shown to people who are allowed to see them. No system is completely
          secure, but we work to protect your information.
        </p>
      </Section>

      <Section id="changes" title="Changes to this policy">
        <p>If we change this policy, we will update the date at the top of this page.</p>
      </Section>

      <Section id="contact" title="Contact us">
        <p>
          For questions about this policy or your personal information, email <MailLink subject="Rydnow privacy question" />.
        </p>
        <p>Rydnow is run by S&amp;L Tech.</p>
      </Section>
    </LegalPage>
  );
}
