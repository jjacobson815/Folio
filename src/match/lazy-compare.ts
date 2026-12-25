/** The editor's initial view does not need the job-ad catalogue or matcher. */
export type ComparisonEngine = typeof import("./compare").compareResumeToJobAd;
type ComparisonModule = { compareResumeToJobAd: ComparisonEngine };

/** Share an in-flight import between focus, pointer and click, but permit retry
 * after a failed chunk fetch. No module is requested at construction time. */
export function createComparisonLoader(load: () => Promise<ComparisonModule>) {
  let pending: Promise<ComparisonEngine> | undefined;
  return () => {
    pending ??= load().then(module => module.compareResumeToJobAd).catch(error => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}

export const loadComparisonEngine = createComparisonLoader(() => import("./compare"));
