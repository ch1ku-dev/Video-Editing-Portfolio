import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

interface FooterMagneticArrowProps {
  href: string;
  label?: string;
}

export function FooterMagneticArrow({
  href,
  label = "Start a project",
}: FooterMagneticArrowProps) {
  return (
    <Link href={href} className="footer-cta-orb" aria-label={label}>
      <ArrowUpRight aria-hidden="true" strokeWidth={1.6} />
    </Link>
  );
}
