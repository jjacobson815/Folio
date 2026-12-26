"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { checkoutHref } from "@/lib/folio-checkout";
import { useSavedLicense } from "@/lib/folio-saved-license";

/**
 * The paid download, under the preview it saves. Like "See my website" in the editor pane, it takes its own row,
 * by the thumb on a phone. It opens the Export menu's own dialog, and shows wherever that menu offers the website.
 */
export function DownloadWebsiteBar({ onOpen }: { onOpen: (trigger: HTMLButtonElement) => void }) {
  const savedLicense = useSavedLicense();
  if (process.env.NEXT_PUBLIC_FOLIO_SITE_EXPORT !== "true") return null;
  const showPrice = !savedLicense && Boolean(checkoutHref(process.env.NEXT_PUBLIC_FOLIO_CHECKOUT_URL));
  return (
    <div className="flex shrink-0 items-center justify-end gap-4 border-t bg-background/80 px-3 py-2 sm:px-4 print:hidden">
      <p className="mr-auto hidden min-w-0 truncate text-sm text-muted-foreground lg:block">Like it? Keep it as one file.</p>
      <Button type="button" variant="brand" onClick={event => onOpen(event.currentTarget)} className="h-11 w-full text-base lg:h-9 lg:w-auto lg:text-sm">
        <Download aria-hidden="true" />
        {showPrice ? "Download website · $19 once" : "Download website"}
      </Button>
    </div>
  );
}
