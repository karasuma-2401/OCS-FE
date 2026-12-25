// Shared Tailwind styles for the authentication screens.
export const authStyles = {
  eyebrow: 'mb-2 text-xs font-semibold text-brand-highlight',
  title: 'm-0 text-[clamp(1.75rem,2.5vw,2.25rem)] leading-[1.15] font-semibold tracking-[-.02em] text-brand-ink',
  description: 'mt-2 mb-6 text-sm leading-relaxed text-text-muted',
  footer: 'mt-6 border-t border-border/60 pt-5 text-center text-xs text-text-muted [&_a]:font-semibold [&_a]:text-brand-highlight [&_a]:no-underline [&_a:hover]:underline',
  link: 'font-semibold text-brand-highlight no-underline hover:underline',
  action: 'flex min-h-11 items-center justify-center rounded-control bg-button-pastel text-sm font-semibold text-brand-ink no-underline transition-colors hover:bg-button-pastel-hover',
  secondaryAction: 'flex min-h-11 items-center justify-center rounded-control border border-border bg-paper text-sm font-semibold text-brand-highlight no-underline transition-colors hover:bg-brand-pink-surface',
  form: [
    '[&_fieldset]:grid [&_fieldset]:gap-4 [&_fieldset>*+*]:mt-0',
  ].join(' '),
  otpGrid: 'mx-auto grid w-[min(100%,21rem)] grid-cols-6 gap-2 p-1',
  otpInput: 'auth-otp-input h-[3.25rem] w-full min-w-0 rounded-control border border-border bg-paper p-0 text-center font-mono text-xl font-semibold text-brand-ink outline-none transition-colors focus:border-brand-pink-focus focus:ring-2 focus:ring-brand-pink/25',
  otpFilled: '!border-brand-pink-focus !bg-brand-pink-surface',
} as const;
