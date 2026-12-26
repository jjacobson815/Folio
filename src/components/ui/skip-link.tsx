/** Target of the skip link: give the page's <main> this id and tabIndex={-1}. */
export const MAIN_CONTENT_ID = "main-content";

/** First Tab stop of a public page; visible only while it has focus. */
export function SkipLink() {
  return (
    <a href={`#${MAIN_CONTENT_ID}`} className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:border focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus-visible:ring-2 focus-visible:ring-ring">
      Skip to main content
    </a>
  );
}
