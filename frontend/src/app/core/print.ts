/** Print one element on its own (uses the body.printing rules in styles.scss). */
export function printElement(el: HTMLElement | null | undefined): void {
  if (!el) return window.print();
  document.body.classList.add('printing');
  el.classList.add('print-target');
  const done = () => {
    document.body.classList.remove('printing');
    el.classList.remove('print-target');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
  setTimeout(done, 1500); // Safari fires afterprint unreliably
}

/** Public verification URL encoded into every QR code. */
export const verifyUrl = (token: string | null | undefined) => (token ? `${location.origin}/verify/${token}` : '');
