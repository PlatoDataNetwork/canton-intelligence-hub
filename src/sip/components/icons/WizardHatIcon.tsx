// @ts-nocheck — imported SIP code, kept close to the source project.
import { cn } from "@/sip/lib/utils";

const WizardHatIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={cn("fill-none", className)}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      d="M8.2 14.6 13 3.8c.35-.8 1.5-.75 1.78.08l2.88 8.58"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4.25 16.1c2.25-1.35 5.2-2.05 8.15-1.65 2.95.38 5.5 1.78 7.1 3.72.45.55.18 1.4-.5 1.58-2.3.6-5.35.72-8.4.32-3.02-.4-5.8-1.27-7.8-2.43-.62-.36-.48-1.17.15-1.54Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M12.15 8.25h2.95" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M11.05 11h4.95" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <path
      d="m7.55 17.15.6 1.15 1.18.48-1.15.6-.48 1.18-.6-1.15-1.18-.48 1.15-.6.48-1.18Z"
      fill="currentColor"
    />
    <path
      d="m18.55 4.2.46.88.9.37-.88.46-.37.9-.46-.88-.9-.37.88-.46.37-.9Z"
      fill="currentColor"
    />
  </svg>
);

export default WizardHatIcon;