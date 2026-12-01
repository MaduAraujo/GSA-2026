import { MapPinned } from 'lucide-react';
import { PageIntro } from '../ui/PageIntro';
import { UserEventsSection } from './UserEventsSection';

export function InPersonEventPage() {
  return (
    <section
      aria-labelledby="event-heading"
      className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-6 sm:p-12"
    >
      <PageIntro
        icon={MapPinned}
        headingId="event-heading"
        title="Evento"
        description="Marque o dia do seu encontro presencial na sede do Google."
      />

      <UserEventsSection />
    </section>
  );
}
