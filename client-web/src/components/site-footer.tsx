import { Logo } from "@/components/logo";
import { link } from "@/components/ui/styles";

const COLUMNS = [
  {
    title: "Platform",
    links: [
      { label: "Room information", href: "#rooms" },
      { label: "Real-time monitoring", href: "#monitoring" },
      { label: "Stock management", href: "#stock" },
    ],
  },
  {
    title: "Intelligence",
    links: [
      { label: "Smart notifications", href: "#alerts" },
      { label: "AI stock analysis", href: "#ai" },
      { label: "Issue history", href: "#monitoring" },
    ],
  },
  {
    title: "Get started",
    links: [
      { label: "How it works", href: "#how-it-works" },
      { label: "Book a demo", href: "#demo" },
      { label: "Contact", href: "#demo" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-navy">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-[42px] px-5 pb-8 pt-[52px] md:px-10 xl:px-[60px]">
        <div className="flex flex-col gap-10 lg:flex-row lg:gap-20">
          <div className="flex flex-col gap-[18px] lg:w-[430px] lg:shrink-0">
            <a href="#top" className={`${link} w-fit`} aria-label="WarnIce, back to top">
              <Logo footer />
            </a>
            <p className="text-b4 text-blue-100">
              A clearer view of your cold chain.
              <br />
              A smarter way to protect your stock.
            </p>
          </div>
          <nav aria-label="Footer" className="grid flex-1 grid-cols-2 gap-10 sm:grid-cols-3 lg:gap-20">
            {COLUMNS.map((col) => (
              <div key={col.title} className="flex flex-col gap-[18px] text-b4">
                <p className="text-blue-50">{col.title}</p>
                <ul className="flex flex-col gap-[18px]">
                  {col.links.map((l) => (
                    <li key={l.label}>
                      <a href={l.href} className={`${link} text-blue-100 hover:text-blue-50`}>
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-start gap-6 text-caption text-blue-100">
          <p className="min-w-0 flex-1">© {new Date().getFullYear()} WarnIce. All rights reserved.</p>
          <span>Privacy policy</span>
          <span>Terms of use</span>
        </div>
      </div>
    </footer>
  );
}
