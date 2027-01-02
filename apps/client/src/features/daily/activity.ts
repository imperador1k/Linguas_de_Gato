// Activities only signal intent. SessionBar owns the clock and checks the current route.
export const activityEvent = 'ldg:study-action';
export function beginPractice() {
  window.dispatchEvent(new Event(activityEvent));
}
export function leavePractice() {
  window.dispatchEvent(new Event('ldg:study-stop'));
}
