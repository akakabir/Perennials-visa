import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AppProvider, useAppContext } from './store/AppContext';
import { Cursor } from './components/Cursor';
import { Chatbot } from './components/Chatbot';
import { FloatingContact } from './components/FloatingContact';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { LoadingSequence } from './components/LoadingSequence';

// [SEO & METADATA] Synchronizes React router state/settings with document metadata
// [UI COMPONENT] AppSEOUpdater - Renders the AppSEOUpdater view
function AppSEOUpdater() {
  const { siteSettings } = useAppContext();

  React.useEffect(() => {
    if (siteSettings) {
      document.title = siteSettings.siteName || 'Perennials Visa';
      const metaDescription = document.querySelector('meta[name="description"]');
      if (metaDescription) {
        metaDescription.setAttribute('content', siteSettings.aboutBlurb || 'Expert visa consultancy');
      }

      // Maintain logo as favicon on the webpage title
      const logoPath = siteSettings.logoUrl || '/logo.png';
      let iconLink: HTMLLinkElement | null = document.querySelector("link[rel='icon']");
      if (!iconLink) {
        iconLink = document.createElement('link');
        iconLink.rel = 'icon';
        document.head.appendChild(iconLink);
      }
      iconLink.type = 'image/png';
      iconLink.href = logoPath;

      let appleIcon: HTMLLinkElement | null = document.querySelector("link[rel='apple-touch-icon']");
      if (!appleIcon) {
        appleIcon = document.createElement('link');
        appleIcon.rel = 'apple-touch-icon';
        document.head.appendChild(appleIcon);
      }
      appleIcon.href = logoPath;
    }
  }, [siteSettings]);
  
  return null;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  React.useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    } else {
      const id = hash.replace(/^#/, '');
      const scrollToElement = () => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
          return true;
        }
        return false;
      };

      if (!scrollToElement()) {
        const timer = setTimeout(scrollToElement, 150);
        return () => clearTimeout(timer);
      }
    }
  }, [pathname, hash]);
  return null;
}

const Home = lazy(() => import('./pages/Home'));
const About = lazy(() => import('./pages/About'));
const FAQs = lazy(() => import('./pages/FAQs'));
const Status = lazy(() => import('./pages/Status'));
const AdminLogin = lazy(() => import('./pages/admin/Login'));
const AdminLayout = lazy(() => import('./pages/admin/Layout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const PlansManager = lazy(() => import('./pages/admin/PlansManager'));
const PricingManager = lazy(() => import('./pages/admin/PricingManager'));
const ApplicationsManager = lazy(() => import('./pages/admin/ApplicationsManager'));
const ApplicationHistory = lazy(() => import('./pages/admin/ApplicationHistory'));
const ReviewsManager = lazy(() => import('./pages/admin/ReviewsManager'));
const ProcessStepsManager = lazy(() => import('./pages/admin/ProcessStepsManager'));
const FAQsManager = lazy(() => import('./pages/admin/FAQsManager'));
const SettingsManager = lazy(() => import('./pages/admin/SettingsManager'));
const EmailCenter = lazy(() => import('./pages/admin/EmailCenter'));
const Analytics = lazy(() => import('./pages/admin/Analytics'));
const NotFound = lazy(() => import('./pages/NotFound'));

function AppShell() {
  const { isDataLoaded, siteSettings } = useAppContext();

  return (
    <>
      <LoadingSequence />
      {isDataLoaded && siteSettings && (
        <>
          <AppSEOUpdater />
          <BrowserRouter>
            <ScrollToTop />
            <Cursor />
            <Chatbot />
            <FloatingContact />
            <Suspense fallback={<div className="fixed inset-0 z-[999999] flex flex-col items-center justify-center bg-[#0A0F2C]"><div className="w-10 h-10 border-2 border-[#E2B87C] border-t-transparent rounded-full animate-spin" /></div>}>
              <Routes>

                <Route path="/" element={<><Navbar /><main className="min-h-screen pt-24"><Home /></main><Footer /></>} />
                <Route path="/about" element={<><Navbar /><main className="min-h-screen pt-28"><About /></main><Footer /></>} />
                <Route path="/faqs" element={<><Navbar /><main className="min-h-screen pt-28"><FAQs /></main><Footer /></>} />
                <Route path="/faq" element={<Navigate to="/faqs" replace />} />
                <Route path="/status" element={<Status />} />

                <Route path="/admin/login" element={<AdminLogin />} />
                <Route path="/adminanalytics" element={<Navigate to="/admin/analytics" replace />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="plans" element={<PlansManager />} />
                  <Route path="pricing" element={<PricingManager />} />
                  <Route path="applications" element={<ApplicationsManager />} />
                  <Route path="application-history" element={<ApplicationHistory />} />
                  <Route path="reviews" element={<ReviewsManager />} />
                  <Route path="process-steps" element={<ProcessStepsManager />} />
                  <Route path="faqs" element={<FAQsManager />} />
                  <Route path="settings" element={<SettingsManager />} />
                  <Route path="emails" element={<EmailCenter />} />
                  <Route path="analytics" element={<Analytics />} />
                </Route>

                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </>
      )}
    </>
  );
}

// [MAIN ROUTER COMPONENT] Wraps application in Context and handles all Route definitions
// [UI COMPONENT] App - Renders the App view
export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
