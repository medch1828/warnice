import { Section } from "@/components/ui/layout";

const STEPS = [
  { n: "01", title: "Set up your cold rooms", text: "Add room profiles, allowed products, equipment and connected sensors." },
  { n: "02", title: "Bring your stock into view", text: "Register shipments and batches, with quantities, locations and approved shelf life." },
  { n: "03", title: "Make informed decisions", text: "Monitor conditions, review alerts and use AI recommendations to prioritize action." },
];

export function HowItWorks() {
  return (
    <Section id="how-it-works" className="bg-white" innerClassName="flex flex-col gap-9 py-16 md:py-20" label="How it works">
      <div className="flex flex-col gap-[14px]">
        <p className="text-b4 text-blue-700">HOW IT WORKS</p>
        <h2 className="text-[32px] leading-[1.2] text-navy md:text-[38px] xl:text-b1">Connect Understand Act.</h2>
      </div>
      <ol className="grid gap-10 md:grid-cols-3 xl:grid-cols-[389px_391px_413px]">
        {STEPS.map((s) => (
          <li key={s.n} className="flex flex-col gap-[18px]">
            <span className="text-b2 text-blue-700">{s.n}</span>
            <h3 className="text-b3 text-navy">{s.title}</h3>
            <p className="text-b4 text-body">{s.text}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
