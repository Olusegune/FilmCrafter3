/** Runs async jobs one after another, in the order asked: a later one never starts until the earlier one has finished. A failed job does not stop the rest. */
export function inOrder(): (job: () => Promise<void>) => Promise<void> {
  let last: Promise<void> = Promise.resolve();
  return (job) => { last = last.then(job, job); return last; };
}
