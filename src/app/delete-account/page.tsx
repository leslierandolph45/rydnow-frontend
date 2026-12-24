import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, LegalPage, MailLink, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Delete your Rydnow account",
  description: "How to delete your Rydnow account directly in the app or by email.",
};

const SUBJECT = "Delete my Rydnow account";

export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your Rydnow account"
      updated="24 December 2026"
      intro={
        <p>
          This page explains how customers and motorbike riders can permanently delete their Rydnow account and the
          personal data linked to it. Rydnow is run by S&amp;L Tech.
        </p>
      }
    >
      <Section id="in-app" title="Option 1: Delete your account in the Rydnow app (immediate)">
        <p>You can delete your account yourself at any time directly inside the Rydnow app:</p>
        <ol className="list-decimal space-y-2 pl-5 marker:font-bold marker:text-brand-600">
          <li>Sign in to your Rydnow account in the app or at rydnow.app.</li>
          <li>
            Open <strong>Account</strong> and tap <strong>Delete account</strong> (also available under{" "}
            <strong>Account &rarr; Profile</strong>).
          </li>
          <li>Review the summary, tick the confirmation box, and tap <strong>Permanently delete account</strong>.</li>
        </ol>
        <p>
          If you have an active ride, parcel delivery, or waste pickup in progress, please complete or cancel it first.
          Once confirmed, your account is deactivated immediately, your personal details are removed, and you are signed
          out across all sessions.
        </p>
      </Section>

      <Section id="how" title="Option 2: Request deletion by email">
        <p>If you can no longer sign in to your account, you can ask our team to delete it by email:</p>
        <ol className="list-decimal space-y-2 pl-5 marker:font-bold marker:text-brand-600">
          <li>
            Email <MailLink subject={SUBJECT} /> with the subject <strong>&quot;{SUBJECT}&quot;</strong>.
          </li>
          <li>
            Include the phone number you use to sign in to Rydnow, and your name, so we can find your account. If you can,
            send the email from the email address saved on your account.
          </li>
          <li>Tell us whether the account is a customer account, a rider account, or both.</li>
        </ol>
        <a
          href={`mailto:support@rydnow.app?subject=${encodeURIComponent(SUBJECT)}`}
          className="mt-2 inline-flex h-12 items-center rounded-2xl bg-brand-700 px-6 font-semibold text-white hover:bg-brand-800"
        >
          Email a deletion request
        </a>
        <p>
          We may contact you on the phone number or email linked to your account to confirm that the request comes from
          you before we delete anything.
        </p>
      </Section>

      <Section id="balances" title="Wallet and gift card balances before you delete">
        <p>
          Before deleting your account, please use any remaining wallet or gift card balance, or email{" "}
          <MailLink subject="Rydnow wallet balance before account deletion" /> to request a review and settlement of any
          eligible unused paid wallet balance. When your account is permanently deleted, unused promotional credits,
          expired gift cards and ineligible unredeemed balances are permanently forfeited and cannot be recovered. Gift
          cards, promotional credits and wallet balances cannot be transferred to another account or exchanged for cash,
          except where required by law. See our{" "}
          <Link href="/terms" className="font-semibold text-brand-700 underline">
            Terms of Service
          </Link>{" "}
          for details.
        </p>
      </Section>

      <Section id="deleted" title="What is deleted">
        <p>When your account is deleted, we remove or anonymise the personal data linked to it, including:</p>
        <Bullets
          items={[
            "Your account and profile details, such as your name, phone number, email address and profile photo.",
            "Your notification preferences and marketing opt-in consent.",
            "For motorbike riders: your rider profile details, identity details, emergency contacts, payout details, and live location coordinates.",
          ]}
        />
      </Section>

      <Section id="kept" title="What may be kept">
        <Bullets
          items={[
            "Records of trips, wallet transactions, payments, refunds and gift card purchases may be kept where they are needed for accounting, to settle disputes, or to prevent fraud. In our system, wallet ledger entries are designed so they cannot be changed or deleted, to keep financial records accurate.",
            "Records may also be kept where the law requires it.",
          ]}
        />
      </Section>

      <Section id="partial" title="Deleting some data without closing your account">
        <p>
          You can delete saved places under Account, Saved places, and remove emergency contacts under Account, Safety, in
          the app. To ask us to delete other specific data, email <MailLink subject="Rydnow data deletion request" />.
        </p>
      </Section>

      <Section id="more" title="More information">
        <p>
          Read our{" "}
          <Link href="/privacy-policy" className="font-semibold text-brand-700 underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="font-semibold text-brand-700 underline">
            Terms of Service
          </Link>{" "}
          to learn how Rydnow works and how we protect your information.
        </p>
      </Section>
    </LegalPage>
  );
}
