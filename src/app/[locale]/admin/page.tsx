import { Header } from '../../../components/layout/Header';
import { Footer } from '../../../components/layout/Footer';
import SuperAdminPanel from '../../../features/seller/presentation/SuperAdminPanel';

export default async function AdminPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const lang = locale === 'ar' ? 'ar' : locale === 'en' ? 'en' : 'ku';

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <SuperAdminPanel lang={lang} />
      </main>
      <Footer />
    </div>
  );
}
