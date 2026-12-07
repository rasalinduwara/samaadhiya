import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { TopUtilityBar } from './TopUtilityBar';
import { Footer } from './Footer';
import { SeoHead } from './SeoHead';

export function TermsPage() {
  return (
    <div className="min-h-dvh pb-20">
      <SeoHead
        title="Terms of Use — Samaadhiya"
        description="Simple, transparent terms for using Samaadhiya's free, ad-free mindful mandala coloring library and radial symmetry drawing studio."
        pathname="/terms"
      />
      <TopUtilityBar />

      <main className="mx-auto w-full max-w-2xl px-5 pt-8 sm:px-6 sm:pt-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to gallery
        </Link>

        <h1 className="mt-5 font-serif text-4xl leading-tight text-ink sm:text-5xl">Terms of Use</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Samaadhiya is a quiet, free digital space for mindful mandala coloring and radial symmetry drawing.
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-muted">
          <section>
            <h2 className="font-serif text-2xl text-ink">1. Personal &amp; Mindful Use</h2>
            <p className="mt-2">
              All mandala artworks, palettes, and the freehand studio on samaadhiya.com are open for personal relaxation,
              creative practice, and non-commercial printing or sharing. You retain ownership of the freehand artworks you
              create and the color compositions you export.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">2. Artwork Templates &amp; Attribution</h2>
            <p className="mt-2">
              The vector mandala templates and World Collections are generated and curated for Samaadhiya. You are welcome
              to download and print your finished or blank mandalas for personal use, classrooms, or mindfulness sessions.
              Please do not resell the raw templates as standalone stock packs.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">3. Local-First &amp; Optional Sync</h2>
            <p className="mt-2">
              No account is required to use Samaadhiya. Your work saves automatically in your browser. If you choose to sign
              in for optional cloud sync, you are responsible for keeping access to your email account secure.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">4. Service Availability</h2>
            <p className="mt-2">
              Samaadhiya is provided &ldquo;as is&rdquo; without warranties. We strive to keep the studio calm, fast, and
              ad-free, and we recommend exporting PNG copies of artworks you wish to preserve permanently.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="min-h-dvh pb-20">
      <SeoHead
        title="Privacy Policy — Samaadhiya"
        description="How Samaadhiya protects your privacy: zero ad trackers, local-first storage on your device, and optional cloud sync only when you sign in."
        pathname="/privacy"
      />
      <TopUtilityBar />

      <main className="mx-auto w-full max-w-2xl px-5 pt-8 sm:px-6 sm:pt-12">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft size={14} /> Back to gallery
        </Link>

        <h1 className="mt-5 font-serif text-4xl leading-tight text-ink sm:text-5xl">Privacy Policy</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Samaadhiya is built to be a calm refuge — not a data-harvesting platform. We keep data collection to the bare
          minimum.
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-muted">
          <section>
            <h2 className="font-serif text-2xl text-ink">1. Local-First by Default</h2>
            <p className="mt-2">
              By default, everything you color, draw, and customize — including your mandala fills, freehand canvases,
              custom color palettes, and theme preferences — is stored solely on your own device using your browser&apos;s
              localStorage and IndexedDB. Nothing leaves your device unless you opt in to cloud sync.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">2. Optional Cloud Sync</h2>
            <p className="mt-2">
              If you choose to sign in via email magic link or Google through Supabase Authentication, we store only your
              account identifier, your synced mandala fill maps, and your custom color palettes so you can resume across
              devices. You can sign out at any time, and your local work remains on your device.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">3. No Ads or Behavioral Tracking</h2>
            <p className="mt-2">
              Samaadhiya does not display third-party advertisements, does not sell personal information, and does not use
              intrusive tracking cookies or pop-up banners.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">4. Contact</h2>
            <p className="mt-2">
              Questions or requests regarding your synced data can be directed through the project repository or site
              maintainer at samaadhiya.com.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
