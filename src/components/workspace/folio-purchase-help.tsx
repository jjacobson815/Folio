import { supportEmail } from "@/app/folio/policy-content";
import { PURCHASE_RECOVERY } from "@/lib/folio-purchase-recovery";

export function PurchaseSupport({ address = process.env.NEXT_PUBLIC_FOLIO_SUPPORT_EMAIL }: { address?: string }) {
  const email = supportEmail(address);
  return (
    <p className="break-words text-sm text-muted-foreground">
      Still stuck? {email
        ? <>Contact Folio at <a href={"mailto:" + email} className="font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring">{email}</a>.</>
        : "Use the seller contact details in your purchase receipt."} Include your order reference and purchase email, not your license key, résumé or card details.
    </p>
  );
}

export function PurchaseRecoveryHelp() {
  return (
    <details className="rounded-md border p-3 text-sm">
      <summary className="cursor-pointer font-medium focus-visible:ring-2 focus-visible:ring-ring">Already paid? Recover your purchase</summary>
      <div className="mt-2 space-y-2 text-muted-foreground">
        {PURCHASE_RECOVERY.map(text => <p key={text}>{text}</p>)}
        <PurchaseSupport />
      </div>
    </details>
  );
}
