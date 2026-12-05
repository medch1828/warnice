import { Icon } from "@/components/ui/icon";
import { Section } from "@/components/ui/layout";
import { link } from "@/components/ui/styles";

const MODULES = [
  { n: "01", label: "Room information", icon: "mod-fridge", href: "#rooms" },
  { n: "02", label: "Live monitoring", icon: "mod-chart", href: "#monitoring" },
  { n: "03", label: "Stock management", icon: "mod-box", href: "#stock" },
  { n: "04", label: "Smart notifications", icon: "mod-bell", href: "#alerts" },
  { n: "05", label: "AI stock analysis", icon: "mod-sparkles", href: "#ai" },
];

export function PlatformOverview() {
  return (
    <Section id="platform" className="bg-blue-50" innerClassName="flex flex-col gap-[22px] pb-[42px] pt-7" label="Platform overview">
      <p className="text-caption text-body">ONE CONNECTED PLATFORM. FIVE WAYS TO STAY IN CONTROL.</p>
      <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">
        {MODULES.map((m) => (
          <li key={m.n}>
            <a href={m.href} className={`${link} group flex items-center gap-3`}>
              <Icon name={m.icon} />
              <span className="flex min-w-0 flex-1 flex-col gap-[6px]">
                <span className="text-caption text-blue-700">{m.n}</span>
                <span className="text-b4 text-navy group-hover:text-blue-700">{m.label}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  );
}
