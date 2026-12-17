import type { Metadata } from "next";
import Link from "next/link";
import { Bullets, LegalPage, MailLink, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Delete your Rydnow account",
  description: "How to ask Rydnow to delete your account and associated data.",
};

const SUBJECT = "Delete my Rydnow account";

export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your Rydnow account"
      intro={
        <p>
          This page explains how customers and riders can ask Rydnow to delete their account and the personal data linked
          to it. Rydnow is run by S&amp;L Tech.
        </p>
      }
    >
      <Section id="how" title="How to request deletion">
        <p>
          The Rydnow app does not currently have a button to delete your account. To ask us to delete your account, send
          an email:
        </p>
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
          href={`mailto:leslierandolph45@gmail.com?subject=${encodeURIComponent(SUBJECT)}`}
          className="mt-2 inline-flex h-12 items-center rounded-2xl bg-brand-700 px-6 font-semibold text-white hover:bg-brand-800"
        >
          Email a deletion request
        </a>
        <p>
          We may contact you on the phone number or email linked to your account to confirm that the request comes from
          you before we delete anything.
        </p>
      </Section>

      <Section id="deleted" title="What is deleted">
        <p>When we delete your account, we delete the personal data linked to it, including:</p>
        <Bullets
          items={[
            "Your account and profile details, such as your name, phone number, email address and profile photo.",
            "Your saved places, emergency contacts and notification preferences.",
            "For riders: your rider profile details, identity details, motorbike details, payout details, and the documents and photos you uploaded for verification.",
            "Support messages and attachments that are no longer needed.",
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
          to learn what information Rydnow collects and how it is used.
        </p>
      </Section>
    </LegalPage>
  );
}
