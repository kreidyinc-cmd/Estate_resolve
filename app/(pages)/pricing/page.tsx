import Link from "next/link";
import { PageHero } from "@/app/components/PageHero";
import { config } from "@/app/lib/config";
import { buildMetadata } from "@/app/lib/seo";

export const metadata = buildMetadata({
  title: "Estate Asset Search Packages & Pricing",
  description:
    "Compare UK estate financial asset search packages, including asset and liability and international options. See total fees and what each search covers.",
  path: "/pricing",
});

const packageDescriptions = {
  standard_estate_search:
    "UK financial asset enquiries covering banks and building societies, pensions, insurers, investment providers, NS&I and unclaimed court funds.",
  asset_liability_search:
    "Includes the Standard Estate Search, targeted share-registrar enquiries where there is a usable lead, review of available address history, relevant judgment, insolvency and company records, and credit-reference and OPG enquiries where appropriate, subject to authority documents and the organisation's requirements. Specialist share tracing and formal address tracing can be quoted separately where needed.",
  international_estate_search:
    "Includes the UK search and relevant Asset & Liability Search coverage, plus searches of relevant official unclaimed-asset registers in France, Australia, Canada and, where relevant, the United States and New Zealand. Direct overseas institution enquiries and specialist work are separately scoped.",
} as const;

const bespokePackage = {
  ctaHref: "/contact",
  description: "For complex, high-value or multi-jurisdiction estates.",
  priceLabel: "Price on request",
  title: "High Net Worth/Bespoke Search",
};

export default function PricingPage() {
  const estatePackages = config.pricing.servicePackages.filter(
    (servicePackage) =>
      servicePackage.value in packageDescriptions,
  );

  return (
    <main id="main-content" className="flex-1">
      <PageHero
        eyebrow="Pricing"
        title="Estate Asset Search Packages and Pricing"
        description="Compare the Standard, Asset & Liability and International Estate Search packages and see the total fee before proceeding to secure payment. No commission is charged on assets located."
      />

      <section className="py-20">
        <div className="site-container grid gap-6 lg:grid-cols-2">
          {estatePackages.map((servicePackage) => (
            <article
              key={servicePackage.value}
              className="flex h-full flex-col border border-brand-border bg-white p-8 md:p-10"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <h2 className="font-serif text-[1.55rem] font-semibold text-brand-navy">
                  {servicePackage.label}
                </h2>
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-brand-gold">
                  {servicePackage.priceLabel}
                </p>
              </div>
              <p className="mt-5 flex-1 text-sm leading-7 text-brand-slate">
                {
                  packageDescriptions[
                    servicePackage.value as keyof typeof packageDescriptions
                  ]
                }
              </p>
              <Link
                href={`/start-a-case?service=${servicePackage.value}`}
                className="mt-8 inline-flex w-fit border border-brand-gold bg-brand-gold px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-brand-gold-light hover:text-brand-navy"
              >
                Start This Search
              </Link>
            </article>
          ))}

          <article className="flex h-full flex-col border border-brand-border bg-white p-8 md:p-10">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <h2 className="font-serif text-[1.55rem] font-semibold text-brand-navy">
                {bespokePackage.title}
              </h2>
              <p className="text-sm font-semibold uppercase tracking-[0.12em] text-brand-gold">
                {bespokePackage.priceLabel}
              </p>
            </div>
            <p className="mt-5 flex-1 text-sm leading-7 text-brand-slate">
              {bespokePackage.description}
            </p>
            <Link
              href={bespokePackage.ctaHref}
              className="mt-8 inline-flex w-fit border border-brand-gold bg-brand-gold px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-brand-gold-light hover:text-brand-navy"
            >
              Start This Search
            </Link>
          </article>
        </div>

        <p className="site-container mt-8 text-sm leading-7 text-brand-slate">
          {config.timeline.initialReport}
        </p>

        <div className="site-container mt-10 border border-brand-border bg-brand-ivory p-8">
          <h2 className="font-serif text-2xl font-semibold text-brand-navy">
            Looking for assets in your own name?
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-brand-slate">
            Personal Asset Search is separate from deceased estate searches.
            It is available only to the person whose assets are being searched
            for, or to a properly authorised representative, attorney or deputy.
          </p>
          <Link
            href="/personal-asset-search"
            className="mt-6 inline-flex border border-brand-gold bg-brand-gold px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-brand-gold-light hover:text-brand-navy"
          >
            Personal Asset Search
          </Link>
        </div>
      </section>
    </main>
  );
}
