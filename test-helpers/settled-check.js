/**
 * Tracks whether `promise` has settled.
 *
 * @param {Promise<unknown>} promise - the promise to track
 * @returns {() => boolean} a check that answers true once `promise` has resolved or rejected
 */
export const settledCheckOf = (promise) => {
  let settled = false
  const markSettled = () => {
    settled = true
  }
  promise.then(markSettled, markSettled)
  return () => settled
}
