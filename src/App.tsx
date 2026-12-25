import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { InquiryModal } from './components/InquiryModal';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { AccessoriesPage } from './pages/AccessoriesPage';
import { AccessoryDetailPage } from './pages/AccessoryDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AuthPage } from './pages/AuthPage';
import { UserDashboardPage } from './pages/UserDashboardPage';
import { SellerDashboardPage } from './pages/SellerDashboardPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ContactPage, PrivacyPolicyPage } from './pages/AboutContactPages';
import { VideosPage } from './pages/VideosPage';
import { SearchResultsPage } from './pages/SearchResultsPage';

const RouteView: React.FC = () => {
  const { route } = useApp();
  const [rawPath, queryStr = ''] = route.split('?');
  const path = rawPath || '/';
  const params = new URLSearchParams(queryStr);
  const q = params.get('q') || '';
  const loc = params.get('loc') || '';

  if (path === '/' || path === '') return <HomePage />;
  if (path === '/cars') return <MarketplacePage category="cars" initialQuery={q} initialLocation={loc} />;
  if (path === '/bikes') return <MarketplacePage category="bikes" initialQuery={q} initialLocation={loc} />;
  if (path === '/properties') return <MarketplacePage category="properties" initialQuery={q} initialLocation={loc} />;
  if (path.startsWith('/listing/')) return <ListingDetailPage id={path.replace('/listing/', '')} />;
  if (path === '/accessories') return <AccessoriesPage initialQuery={q} />;
  if (path.startsWith('/accessory/')) return <AccessoryDetailPage id={path.replace('/accessory/', '')} />;
  if (path === '/checkout') return <CheckoutPage />;
  if (path === '/auth') return <AuthPage />;
  if (path === '/dashboard') return <UserDashboardPage />;
  if (path === '/seller') return <SellerDashboardPage />;
  if (path === '/admin') return <AdminDashboardPage />;
  if (path === '/privacy') return <PrivacyPolicyPage />;
  if (path === '/contact') return <ContactPage />;
  if (path === '/videos') return <VideosPage />;
  if (path === '/search') return <SearchResultsPage initialQuery={q} />;

  return <HomePage />;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <div className="min-h-screen flex flex-col bg-[#f6f8f7] text-slate-900 pb-[62px] lg:pb-0">
          <Header />
          <main className="flex-1">
            <RouteView />
          </main>
          <Footer />
          <CartDrawer />
          <InquiryModal />
          <ToastContainer />
        </div>
      </AppProvider>
    </ErrorBoundary>
  );
}
