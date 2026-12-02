import Link from "next/link";
import { notFound } from "next/navigation";
import type { Locale } from "@/domain/types";
import { GlossaryTerm } from "@/components/hud/GlossaryTerm";
import { AboutGlossarySection } from "@/components/about/AboutGlossarySection";

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "id" }];
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "en" && locale !== "id") {
    notFound();
  }
  const typedLocale = locale as Locale;

  return (
    <div className="min-h-screen overflow-x-hidden px-4 pt-24 pb-16 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Hero / Methodology Overview */}
        <section className="rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/94 p-6 shadow-sm backdrop-blur-md sm:p-9">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#9e4b2b]">
            {typedLocale === "id"
              ? "Metodologi Riset · 10 Tahun Fermentasi Kopi"
              : "Research Methodology · 10 Years of Coffee Fermentation"}
          </p>
          <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#1c1815] sm:text-5xl">
            {typedLocale === "id"
              ? "Menghubungkan Geografi, Biokimia & Cangkir"
              : "Bridging Geography, Biochemistry & the Cup"}
          </h1>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[#5a5046] sm:text-base">
            {typedLocale === "id"
              ? "Mind the Terroir Atlas dibangun di atas satu dekade eksperimen fermentasi lapangan dan laboratorium—mendokumentasikan bagaimana mikrobiota lokal, oksigen terlarut, radiasi UV, serta kompensasi lintang–ketinggian mengubah buah ceri kopi menjadi profil sensori di cangkir."
              : "Mind the Terroir Atlas is grounded in a decade of field and laboratory fermentation research—documenting how indigenous microbiota, dissolved oxygen, UV radiation, and latitude–elevation compensation transform coffee cherries into cup sensory profiles."}
          </p>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/75 p-4">
              <div className="font-mono text-xs font-semibold text-[#9e4b2b]">
                01 &middot;{" "}
                {typedLocale === "id" ? "Triangulasi Data" : "Data Triangulation"}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5a5046]">
                {typedLocale === "id"
                  ? "Setiap proses dipetakan melalui 6 tahap anatomi tetap dengan parameter °Bx, pH, suhu, durasi, kadar air, dan aktivitas air (a_w)."
                  : "Every process is mapped across 6 canonical anatomical stages with °Bx, pH, temperature, duration, moisture, and water activity (a_w) ranges."}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/75 p-4">
              <div className="font-mono text-xs font-semibold text-[#2c5b46]">
                02 &middot;{" "}
                {typedLocale === "id" ? "Lapisan Ganda" : "Dual-Layer Depth"}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5a5046]">
                {typedLocale === "id"
                  ? "Explorer Mode menyajikan intuisi visual dan sensori yang jernih; Lab Mode membuka catatan biokimia, mikroba dominan, dan risiko cacat."
                  : "Explorer Mode offers clear visual and sensory intuition; Lab Mode reveals biochemical pathways, dominant microbiota, and defect risks."}
              </p>
            </div>
            <div className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/75 p-4">
              <div className="font-mono text-xs font-semibold text-[#1c1815]">
                03 &middot;{" "}
                {typedLocale === "id" ? "Presisi Terminologi" : "Terminology Rigor"}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#5a5046]">
                {typedLocale === "id"
                  ? "Label pemasaran sering mengaburkan sains. Atlas ini memisahkan proses berdasarkan mekanisme biologis dan fisik yang terukur."
                  : "Marketing labels frequently blur coffee science. This atlas classifies processes strictly by measurable biological and physical mechanisms."}
              </p>
            </div>
          </div>
        </section>

        {/* Scientific Taxonomy Principles */}
        <section className="rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/94 p-6 shadow-sm backdrop-blur-md sm:p-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#2c5b46]">
            {typedLocale === "id"
              ? "Prinsip Taksonomi Ilmiah"
              : "Scientific Taxonomy Principles"}
          </p>
          <h2 className="mt-1 font-serif text-2xl font-normal text-[#1c1815] sm:text-3xl">
            {typedLocale === "id"
              ? "Tiga Pembedaan Kritis dalam Sains Kopi"
              : "Three Critical Distinctions in Coffee Science"}
          </h2>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            {/* Principle 1: Anoxic vs Anaerobic */}
            <article className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/70 p-5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#9e4b2b]">
                {typedLocale === "id" ? "Atmosfer & Oksigen" : "Atmosphere & Oxygen"}
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-medium text-[#1c1815]">
                {typedLocale === "id"
                  ? "Anoksik vs. Anaerobik"
                  : "Anoxic vs. Anaerobic"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5a5046]">
                {typedLocale === "id" ? (
                  <>
                    <GlossaryTerm id="anoxic" locale={typedLocale} /> menuntut
                    ketiadaan oksigen molekuler secara ketat (0% O₂ via bilas N₂
                    atau CO₂), sedangkan{" "}
                    <GlossaryTerm id="anaerobic" locale={typedLocale} /> dalam
                    perdagangan kopi sering merujuk pada tangki tertutup dengan
                    sisa O₂ awal. Kombinasi dengan{" "}
                    <GlossaryTerm id="dark-room" locale={typedLocale} /> juga
                    meniadakan fotooksidasi UV.
                  </>
                ) : (
                  <>
                    <GlossaryTerm id="anoxic" locale={typedLocale} /> requires
                    verified absence of molecular oxygen (0% O₂ via N₂ or CO₂
                    purging), whereas{" "}
                    <GlossaryTerm id="anaerobic" locale={typedLocale} /> in
                    coffee trade often labels sealed tanks that retain residual
                    headspace O₂. Pairing with{" "}
                    <GlossaryTerm id="dark-room" locale={typedLocale} />{" "}
                    further eliminates UV photo-oxidation.
                  </>
                )}
              </p>
            </article>

            {/* Principle 2: Co-Fermentation vs Infused Coffee */}
            <article className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/70 p-5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#9e4b2b]">
                {typedLocale === "id" ? "Substrat & Aroma" : "Substrate & Flavor"}
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-medium text-[#1c1815]">
                {typedLocale === "id"
                  ? "Ko-Fermentasi vs. Kopi Infusi"
                  : "Co-Fermentation vs. Infused Coffee"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5a5046]">
                {typedLocale === "id" ? (
                  <>
                    Pada{" "}
                    <GlossaryTerm id="co-fermentation" locale={typedLocale} />,
                    buah atau rempah ikut dimetabolisme mikroba bersama{" "}
                    <GlossaryTerm id="mucilage" locale={typedLocale} /> dan{" "}
                    <GlossaryTerm id="mosto" locale={typedLocale} /> di dalam
                    tangki aktif. Sebaliknya,{" "}
                    <GlossaryTerm id="infused-coffee" locale={typedLocale} />{" "}
                    menambahkan ekstrak aroma pasca-fermentasi tanpa
                    ko-metabolisme mikroba.
                  </>
                ) : (
                  <>
                    In{" "}
                    <GlossaryTerm id="co-fermentation" locale={typedLocale} />,
                    botanicals or fruit are co-metabolized by microbes alongside{" "}
                    <GlossaryTerm id="mucilage" locale={typedLocale} /> and{" "}
                    <GlossaryTerm id="mosto" locale={typedLocale} /> inside the
                    active bioreactor. By contrast,{" "}
                    <GlossaryTerm id="infused-coffee" locale={typedLocale} />{" "}
                    introduces aromatics post-fermentation without microbial
                    biotransformation.
                  </>
                )}
              </p>
            </article>

            {/* Principle 3: Latitude x Elevation */}
            <article className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/70 p-5">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#2c5b46]">
                {typedLocale === "id" ? "Geografi Terroir" : "Terroir Geography"}
              </div>
              <h3 className="mt-1.5 font-serif text-xl font-medium text-[#1c1815]">
                {typedLocale === "id"
                  ? "Lintang × Ketinggian"
                  : "Latitude × Elevation"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5a5046]">
                {typedLocale === "id" ? (
                  <>
                    <GlossaryTerm id="latitude-elevation" locale={typedLocale} />{" "}
                    menjelaskan mengapa kebun subtropis (23.5°–35°) matang
                    lambat pada 600–1.000 mdpl seperti kebun ekuator di 2.000
                    mdpl. Stabilitas pascapanen tetap dikunci melalui{" "}
                    <GlossaryTerm id="water-activity" locale={typedLocale} />{" "}
                    (0,55–0,62 a_w) dan adaptasi iklim lokal seperti{" "}
                    <GlossaryTerm id="giling-basah" locale={typedLocale} />.
                  </>
                ) : (
                  <>
                    <GlossaryTerm id="latitude-elevation" locale={typedLocale} />{" "}
                    explains why subtropical farms (23.5°–35°) achieve slow,
                    cool ripening at 600–1,000 masl comparable to equatorial
                    farms at 2,000 masl. Post-harvest stability is governed by{" "}
                    <GlossaryTerm id="water-activity" locale={typedLocale} />{" "}
                    (0.55–0.62 a_w) and climate adaptations like{" "}
                    <GlossaryTerm id="giling-basah" locale={typedLocale} />.
                  </>
                )}
              </p>
            </article>
          </div>
        </section>

        {/* Interactive Bilingual Glossary Index */}
        <AboutGlossarySection locale={typedLocale} />

        {/* Daily Catalog External Bridge */}
        <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-[#c5b8a4] bg-[#1c1815] p-6 text-[#fbf9f5] shadow-sm sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#e0b8a8]">
              {typedLocale === "id"
                ? "Katalog Harian Mind the Terroir"
                : "Daily Mind the Terroir Catalog"}
            </p>
            <h2 className="mt-1.5 font-serif text-2xl font-normal sm:text-3xl">
              {typedLocale === "id"
                ? "Jelajahi Lot Kopi Spesialti Terkini"
                : "Explore Live Specialty Coffee Offerings"}
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#d9cfc0] sm:text-sm">
              {typedLocale === "id"
                ? "Terapkan pemahaman terroir dan fermentasi Anda langsung pada katalog harian roaster spesialti yang diperbarui otomatis setiap hari."
                : "Apply your terroir and fermentation lens directly to our daily auto-updated specialty coffee roaster catalog."}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <a
              href="https://ragingbaby23.github.io/mind-the-terroir/"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="external-daily-catalog-link"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#9e4b2b] px-5 text-xs font-semibold text-[#fbf9f5] transition-colors hover:bg-[#b55834]"
            >
              <span>
                {typedLocale === "id"
                  ? "Buka Katalog Harian"
                  : "Open Daily Catalog"}
              </span>
              <span aria-hidden="true">&#8599;</span>
            </a>
            <Link
              href={`/${typedLocale}/compare`}
              className="inline-flex min-h-11 items-center rounded-full border border-white/25 px-5 text-xs font-semibold text-[#fbf9f5] transition-colors hover:bg-white/10"
            >
              {typedLocale === "id" ? "Bandingkan Proses" : "Compare Processes"}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
