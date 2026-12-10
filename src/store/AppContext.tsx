import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { VisaPlan, Application, Review, SiteSettings, ProcessStep, EmailTemplate, EmailDraft, AdminAccount, FAQ } from '../types';
import { db, auth } from '../lib/firebase';
import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, getDoc, query, where } from 'firebase/firestore';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';

interface AppContextType {
  visaPlans: VisaPlan[];
  applications: Application[];
  reviews: Review[];
  siteSettings: SiteSettings;
  processSteps: ProcessStep[];
  emailTemplates: EmailTemplate[];
  emailDrafts: EmailDraft[];
  admins: AdminAccount[];
  faqs: FAQ[];
  isDataLoaded: boolean;
  authLoading: boolean;
  adminLoggedIn: boolean;
  adminUser: User | null;
  adminEmail: string | null;
  adminUid: string | null;
  adminRole: string | null;
  adminUsername?: string | null;
  setAdminLoggedIn: (status: boolean) => void;
  setAdminUsername: (username: string | null) => void;
  logout: () => Promise<void>;
  updateEmailTemplate: (template: EmailTemplate) => Promise<void>;
  addEmailTemplate: (template: EmailTemplate) => Promise<void>;
  deleteEmailTemplate: (id: string) => Promise<void>;
  updateEmailDraft: (draft: EmailDraft) => Promise<void>;
  addEmailDraft: (draft: EmailDraft) => Promise<void>;
  deleteEmailDraft: (id: string) => Promise<void>;
  updateVisaPlan: (plan: VisaPlan) => Promise<void>;
  addVisaPlan: (plan: VisaPlan) => Promise<void>;
  deleteVisaPlan: (id: string) => Promise<void>;
  updateApplication: (application: Application) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;
  addApplication: (application: Application) => Promise<void>;
  updateReview: (review: Review) => Promise<void>;
  addReview: (review: Review) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  updateSiteSettings: (settings: SiteSettings) => Promise<void>;
  updateProcessStep: (step: ProcessStep) => Promise<void>;
  addProcessStep: (step: ProcessStep) => Promise<void>;
  deleteProcessStep: (id: string) => Promise<void>;
  addFAQ: (faq: FAQ) => Promise<void>;
  updateFAQ: (faq: FAQ) => Promise<void>;
  deleteFAQ: (id: string) => Promise<void>;
  addAdmin: (data: { email: string; name?: string; role: string }) => Promise<void>;
  updateAdmin: (uid: string, data: Partial<AdminAccount>) => Promise<void>;
  deleteAdmin: (uid: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const DEFAULT_PLANS: VisaPlan[] = [
  { id: 'schengen', name: 'Schengen', description: 'Access 27 European countries with a single visa. Ideal for tourism and short-stay business.', featured: true, destinationCountry: '', flag: '', processingTime: '', status: 'active', prices: [{ currencyCode: 'AED', amount: 500, currencySymbol: 'AED', country: '', note: '' }], requirements: ['Passport', 'Photos', 'Bank Statement'] },
  { id: 'japan', name: 'Japan', description: 'Experience the culture and beauty of Japan. We handle all documentation for your tourist visa.', featured: true, destinationCountry: '', flag: '', processingTime: '', status: 'active', prices: [{ currencyCode: 'AED', amount: 450, currencySymbol: 'AED', country: '', note: '' }], requirements: ['Passport', 'Photos', 'Flight Details'] },
  { id: 'uk', name: 'UK', description: 'Visit the United Kingdom for tourism or short business trips with our expert guidance.', featured: true, destinationCountry: '', flag: '', processingTime: '', status: 'active', prices: [{ currencyCode: 'AED', amount: 650, currencySymbol: 'AED', country: '', note: '' }], requirements: ['Passport', 'Financials', 'Accommodation'] },
  { id: 'us', name: 'US', description: 'B1/B2 Visitor visa assistance for the United States, including DS-160 filling and interview prep.', featured: true, destinationCountry: '', flag: '', processingTime: '', status: 'active', prices: [{ currencyCode: 'AED', amount: 800, currencySymbol: 'AED', country: '', note: '' }], requirements: ['Passport', 'Photo', 'DS-160'] },
  { id: 'canada', name: 'Canada', description: 'Canadian Visitor Visa (Temporary Resident Visa) application support for seamless travel.', featured: true, destinationCountry: '', flag: '', processingTime: '', status: 'active', prices: [{ currencyCode: 'AED', amount: 600, currencySymbol: 'AED', country: '', note: '' }], requirements: ['Passport', 'Financials', 'Travel History'] },
  { id: 'australia', name: 'Australia', description: 'Visit Australia for holidays or business. We assist with Subclass 600 applications.', featured: true, destinationCountry: '', flag: '', processingTime: '', status: 'active', prices: [{ currencyCode: 'AED', amount: 550, currencySymbol: 'AED', country: '', note: '' }], requirements: ['Passport', 'Bank Statement', 'Employment Letter'] },
];

const DEFAULT_SETTINGS: SiteSettings = {
  siteName: 'Perennials Visa',
  logoUrl: '/logo.png',
  phone: '+971 4 123 4567',
  whatsapp: '971501234567',
  instagram: '@perennialsvisa',
  email: 'contact@perennialsvisa.com',
  address: 'Level 14, Boulevard Plaza, Downtown Dubai, UAE',
  heroHeadline: 'Navigate Your Global Journey with Confidence.',
  heroHighlightText: 'Global',
  heroSubheading: 'Expert visa consultancy for professionals, investors, and travelers seeking seamless global mobility.',
  aboutBlurb: 'Perennials Visa is a premium consultancy dedicated to simplifying complex visa procedures with transparency and expertise.',
  footerText: '© 2026 Perennials Visa. All rights reserved.',
  defaultFromEmail: 'contact@perennialsvisa.com'
};

export const DEFAULT_FAQS: FAQ[] = [
  {
    id: 'faq-1',
    question: 'What types of visas does Perennials assist with?',
    answer: 'We specialize in providing assistance for tourism and short-stay business visa applications to destinations worldwide.',
    order: 1
  },
  {
    id: 'faq-2',
    question: 'Do you handle work or employment visas?',
    answer: 'No. Perennials focuses exclusively on tourism and short-stay business visa applications. We do not assist with work visas, employment permits, immigration, or permanent residency.',
    order: 2
  },
  {
    id: 'faq-3',
    question: 'Can you guarantee visa approval?',
    answer: 'No. Visa decisions are made solely by the relevant embassy, consulate, or immigration authority. Perennials provides professional assistance with application preparation and documentation, but we cannot guarantee the outcome of any application.',
    order: 3
  },
  {
    id: 'faq-4',
    question: 'Do I need to visit your office?',
    answer: 'Initial consultations and document coordination can often be handled remotely for your convenience. However, some application processes may require your physical attendance at an embassy or application center, depending on the destination and application procedure.',
    order: 4
  },
  {
    id: 'faq-5',
    question: 'How do I start?',
    answer: 'You can start by contacting us directly through WhatsApp or phone or filling in the contact form at the end of the website. Tell us your intended destination and travel dates, and our team will guide you on the next steps.',
    order: 5
  },
  {
    id: 'faq-6',
    question: 'Do you assist with both tourism and business travel?',
    answer: 'Yes, we provide specialized assistance for both short-stay business visa applications and general tourism visas.',
    order: 6
  }
];

const DEFAULT_TEMPLATES: EmailTemplate[] = [
  { id: 't1', name: 'Assessment - Not Recommended to Proceed', subject: 'Visa Assessment Update - {{referenceId}}', body: 'Hello {{applicantName}},\n\nThank you for allowing Perennials to review your visa profile.\n\nBased on the information currently available, we are unable to recommend proceeding with the visa application at this stage.\n\nThis assessment is based on the information provided and does not represent a decision by the relevant immigration authority.\n\nIf your circumstances change or additional supporting documents become available, we can review your profile again.\n\nRegards,\nPerennials\n\n{{companyEmail}}\n{{companyPhone}}' },
  { id: 't2', name: 'Assessment - You Can Proceed', subject: 'Visa Assessment - Next Steps', body: 'Hello {{applicantName}},\n\nThank you for choosing Perennials.\n\nBased on the information currently available, your profile can proceed to the next stage of the visa application process.\n\nPlease note that this assessment does not guarantee visa approval. The final decision is made by the relevant immigration authority.\n\nTo continue with the process, our consultant will coordinate with you regarding the requirements and arrangements.\n\nOnce arranged, we will proceed with the next steps and required documentation.\n\nApplication Reference:\n{{referenceId}}\n\nDestination:\n{{destination}}\n\nRegards,\nPerennials\n\n{{companyEmail}}\n{{companyPhone}}' }
];

const DEFAULT_STEPS: ProcessStep[] = [
  { id: '1', title: "MESSAGE US ON WHATSAPP", description: "Share your intended destination, travel dates, and purpose in a quick message.", time: "Step 1", order: 1 },
  { id: '2', title: "RECEIVE REQUIREMENTS", description: "We review your profile and instantly reply with the exact documents required for your application.", time: "Step 2", order: 2 },
  { id: '3', title: "PREPARE YOUR APPLICATION", description: "We assist with organizing, reviewing, and preparing your application forms and supporting documentation.", time: "Step 3", order: 3 },
  { id: '4', title: "SUBMIT & FOLLOW UP", description: "Your application is submitted through the official process, and we guide you on subsequent steps.", time: "Step 4", order: 4 }
];

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const [visaPlans, setVisaPlans] = useState<VisaPlan[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings | null>(null);
  const [processSteps, setProcessSteps] = useState<ProcessStep[]>([]);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplate[]>(DEFAULT_TEMPLATES);
  const [emailDrafts, setEmailDrafts] = useState<EmailDraft[]>([]);
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const initialReviewsResolvedRef = React.useRef(false);
  const publicResolvedRef = React.useRef({
    settings: false,
    plans: false,
    steps: false,
    faqs: false,
    reviews: false,
  });

  const markPublicReadyIfAllResolved = React.useCallback(() => {
    const r = publicResolvedRef.current;
    if (r.settings && r.plans && r.steps && r.faqs && r.reviews) {
      setIsDataLoaded(true);
    }
  }, []);

  // Real Firebase Auth state
  const [adminUser, setAdminUser] = useState<User | null>(null);
  const [adminLoggedIn, setAdminLoggedIn] = useState<boolean>(false);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [adminUid, setAdminUid] = useState<string | null>(null);
  const [adminRole, setAdminRole] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const setAdminUsername = (username: string | null) => {
    setAdminEmail(username);
  };

  const setAdminLoggedInStatus = (status: boolean) => {
    if (!status) {
      signOut(auth).catch(console.error);
    }
    setAdminLoggedIn(status);
  };

  const logout = async () => {
    await signOut(auth);
    setAdminUser(null);
    setAdminLoggedIn(false);
    setAdminEmail(null);
    setAdminUid(null);
    setAdminRole(null);
  };

  // 1. Firebase Auth listener
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const res = await fetch('/api/admin/verify', {
            headers: {
              'Authorization': `Bearer ${await user.getIdToken()}`
            }
          });
          if (res.ok) {
            const data = await res.json();
            if (data.admin && data.admin.status !== 'inactive') {
              setAdminUser(user);
              setAdminLoggedIn(true);
              setAdminEmail(user.email || data.admin.email || null);
              setAdminUid(user.uid);
              setAdminRole(data.admin.role || 'admin');
              setAuthLoading(false);
              return;
            }
          }
        } catch (err) {
          console.warn('Admin verification check:', err);
        }

        // Fallback: check direct Firestore admin document if user is already authenticated
        try {
          const adminDoc = await getDoc(doc(db, 'admins', user.uid));
          if (adminDoc.exists()) {
            const docData = adminDoc.data();
            if (docData && docData.status !== 'inactive') {
              setAdminUser(user);
              setAdminLoggedIn(true);
              setAdminEmail(user.email || docData.email || null);
              setAdminUid(user.uid);
              setAdminRole(docData.role || 'admin');
              setAuthLoading(false);
              return;
            }
          }
        } catch (directErr) {
          console.warn('Direct Firestore admin check notice:', directErr);
        }

        // If not in admins doc or status is inactive, sign out
        await signOut(auth).catch(() => {});
      }
      setAdminUser(null);
      setAdminLoggedIn(false);
      setAdminEmail(null);
      setAdminUid(null);
      setAdminRole(null);
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // 2. Public Firestore listeners (visaPlans, processSteps, siteSettings, faqs)
  useEffect(() => {
    const safetyTimer = setTimeout(() => {
      setSiteSettings(prev => prev ?? DEFAULT_SETTINGS);
      setIsDataLoaded(true);
    }, 10000);

    const unsubscribePlans = onSnapshot(
      collection(db, 'visaPlans'),
      (snapshot) => {
        setVisaPlans(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as VisaPlan)));
        publicResolvedRef.current.plans = true;
        markPublicReadyIfAllResolved();
      },
      (err) => {
        console.warn('Firestore visaPlans listener notice:', err.message);
        publicResolvedRef.current.plans = true;
        markPublicReadyIfAllResolved();
      }
    );

    const unsubscribeSettings = onSnapshot(
      doc(db, 'siteSettings', 'global'),
      (docSnap) => {
        if (docSnap.exists()) {
          const raw = docSnap.data() as Record<string, any>;
          setSiteSettings({
            siteName: raw.siteName ?? raw.companyName ?? '',
            logoUrl: raw.logoUrl ?? '/logo.png',
            phone: raw.phone ?? '',
            whatsapp: raw.whatsapp ?? '',
            instagram: raw.instagram ?? '',
            email: raw.email ?? '',
            address: raw.address ?? '',
            heroHeadline: raw.heroHeadline ?? '',
            heroHighlightText: raw.heroHighlightText ?? 'Global',
            heroSubheading: raw.heroSubheading ?? '',
            aboutBlurb: raw.aboutBlurb ?? '',
            footerText: raw.footerText ?? '',
            defaultFromEmail: raw.defaultFromEmail ?? raw.email ?? '',
          });
        } else {
          setSiteSettings(DEFAULT_SETTINGS);
        }
        publicResolvedRef.current.settings = true;
        markPublicReadyIfAllResolved();
      },
      (err) => {
        console.warn('Firestore siteSettings listener notice:', err.message);
        setSiteSettings(prev => prev ?? DEFAULT_SETTINGS);
        publicResolvedRef.current.settings = true;
        markPublicReadyIfAllResolved();
      }
    );

    const unsubscribeSteps = onSnapshot(
      collection(db, 'processSteps'),
      (snapshot) => {
        const steps = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as ProcessStep));
        steps.sort((a, b) => a.order - b.order);
        setProcessSteps(steps);
        publicResolvedRef.current.steps = true;
        markPublicReadyIfAllResolved();
      },
      (err) => {
        console.warn('Firestore processSteps listener notice:', err.message);
        publicResolvedRef.current.steps = true;
        markPublicReadyIfAllResolved();
      }
    );

    const unsubscribeFaqs = onSnapshot(
      collection(db, 'faqs'),
      (snapshot) => {
        const faqList = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as FAQ));
        faqList.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setFaqs(faqList);
        publicResolvedRef.current.faqs = true;
        markPublicReadyIfAllResolved();
      },
      (err) => {
        console.warn('Firestore faqs listener notice:', err.message);
        publicResolvedRef.current.faqs = true;
        markPublicReadyIfAllResolved();
      }
    );

    return () => {
      clearTimeout(safetyTimer);
      unsubscribePlans();
      unsubscribeSettings();
      unsubscribeSteps();
      unsubscribeFaqs();
    };
  }, [markPublicReadyIfAllResolved]);

  // 3. Reviews listener: query only 'approved' for public, load all when admin signed in
  useEffect(() => {
    const reviewsRef = collection(db, 'reviews');
    const reviewsQuery = adminLoggedIn
      ? reviewsRef
      : query(reviewsRef, where('status', '==', 'approved'));

    const unsubscribeReviews = onSnapshot(
      reviewsQuery,
      (snapshot) => {
        setReviews(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Review)));
        if (!initialReviewsResolvedRef.current) {
          initialReviewsResolvedRef.current = true;
          publicResolvedRef.current.reviews = true;
          markPublicReadyIfAllResolved();
        }
      },
      (err) => {
        console.warn('Firestore reviews listener notice:', err.message);
        if (!initialReviewsResolvedRef.current) {
          initialReviewsResolvedRef.current = true;
          publicResolvedRef.current.reviews = true;
          markPublicReadyIfAllResolved();
        }
      }
    );

    return () => {
      unsubscribeReviews();
    };
  }, [adminLoggedIn, markPublicReadyIfAllResolved]);

  // 3. Admin-Only Firestore Listeners (applications, admins, emailTemplates, emailDrafts, emailHistory)
  // Strictly subscribe ONLY when an admin is signed in!
  useEffect(() => {
    if (!adminLoggedIn) {
      setApplications([]);
      setAdmins([]);
      setEmailTemplates(DEFAULT_TEMPLATES);
      setEmailDrafts([]);
      return;
    }

    const unsubApps = onSnapshot(
      collection(db, 'applications'),
      (snapshot) => {
        setApplications(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Application)));
      },
      (err) => {
        console.warn('Firestore applications listener notice:', err.message);
      }
    );

    const unsubAdmins = onSnapshot(
      collection(db, 'admins'),
      (snapshot) => {
        setAdmins(snapshot.docs.map(d => ({ uid: d.id, ...d.data() } as AdminAccount)));
      },
      (err) => {
        console.warn('Firestore admins listener notice:', err.message);
      }
    );

    const unsubTemplates = onSnapshot(
      collection(db, 'emailTemplates'),
      (snapshot) => {
        if (snapshot.empty) {
          DEFAULT_TEMPLATES.forEach(template => setDoc(doc(db, 'emailTemplates', template.id), template).catch(() => {}));
          setEmailTemplates(DEFAULT_TEMPLATES);
        } else {
          setEmailTemplates(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EmailTemplate)));
        }
      },
      (err) => {
        console.warn('Firestore emailTemplates listener notice:', err.message);
      }
    );

    const unsubDrafts = onSnapshot(
      collection(db, 'emailDrafts'),
      (snapshot) => {
        setEmailDrafts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as EmailDraft)));
      },
      (err) => {
        console.warn('Firestore emailDrafts listener notice:', err.message);
      }
    );

    return () => {
      unsubApps();
      unsubAdmins();
      unsubTemplates();
      unsubDrafts();
    };
  }, [adminLoggedIn]);

  const updateVisaPlan = async (plan: VisaPlan) => {
    await updateDoc(doc(db, 'visaPlans', plan.id), { ...plan });
  };
  const addVisaPlan = async (plan: VisaPlan) => {
    await setDoc(doc(db, 'visaPlans', plan.id), { ...plan });
  };
  const deleteVisaPlan = async (id: string) => {
    await deleteDoc(doc(db, 'visaPlans', id));
  };

  const deleteApplication = async (id: string) => {
    await deleteDoc(doc(db, 'applications', id));
  };
  const updateApplication = async (app: Application) => {
    await updateDoc(doc(db, 'applications', app.id), { ...app });
  };
  const addApplication = async (app: Application) => {
    await setDoc(doc(db, 'applications', app.id), { ...app });
  };

  const updateReview = async (review: Review) => {
    await updateDoc(doc(db, 'reviews', review.id), { ...review });
  };
  const addReview = async (review: Review) => {
    await setDoc(doc(db, 'reviews', review.id), { ...review });
  };
  const deleteReview = async (id: string) => {
    await deleteDoc(doc(db, 'reviews', id));
  };

  // Update siteSettings/global (public fields only, no credentials or admins array)
  const updateSiteSettings = async (settings: SiteSettings) => {
    const cleanSettings = { ...settings };
    delete (cleanSettings as any).admins;
    await setDoc(doc(db, 'siteSettings', 'global'), cleanSettings);
    setSiteSettings(cleanSettings);
  };

  const updateProcessStep = async (step: ProcessStep) => {
    await updateDoc(doc(db, 'processSteps', step.id), { ...step });
  };
  const addProcessStep = async (step: ProcessStep) => {
    await setDoc(doc(db, 'processSteps', step.id), { ...step });
  };
  const deleteProcessStep = async (id: string) => {
    await deleteDoc(doc(db, 'processSteps', id));
  };

  const updateEmailTemplate = async (t: EmailTemplate) => await updateDoc(doc(db, 'emailTemplates', t.id), { ...t });
  const addEmailTemplate = async (t: EmailTemplate) => await setDoc(doc(db, 'emailTemplates', t.id), { ...t });
  const deleteEmailTemplate = async (id: string) => await deleteDoc(doc(db, 'emailTemplates', id));
  const updateEmailDraft = async (d: EmailDraft) => await updateDoc(doc(db, 'emailDrafts', d.id), { ...d });
  const addEmailDraft = async (d: EmailDraft) => await setDoc(doc(db, 'emailDrafts', d.id), { ...d });
  const deleteEmailDraft = async (id: string) => await deleteDoc(doc(db, 'emailDrafts', id));

  // FAQ management
  const addFAQ = async (faq: FAQ) => {
    await setDoc(doc(db, 'faqs', faq.id), { ...faq });
  };
  const updateFAQ = async (faq: FAQ) => {
    await updateDoc(doc(db, 'faqs', faq.id), { ...faq });
  };
  const deleteFAQ = async (id: string) => {
    await deleteDoc(doc(db, 'faqs', id));
  };

  // Admin management
  const addAdmin = async (data: { email: string; name?: string; role: string }) => {
    const idToken = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/admin/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`
      },
      body: JSON.stringify(data)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to create admin');
    }
  };

  const updateAdmin = async (uid: string, data: Partial<AdminAccount>) => {
    const idToken = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/admin/update', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`
      },
      body: JSON.stringify({ uid, ...data })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update admin');
    }
  };

  const deleteAdmin = async (uid: string) => {
    const idToken = await auth.currentUser?.getIdToken();
    const res = await fetch('/api/admin/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${idToken}`
      },
      body: JSON.stringify({ uid })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete admin');
    }
  };

  const contextValue = React.useMemo<AppContextType>(() => ({
    visaPlans, applications, reviews,
    siteSettings: siteSettings as SiteSettings,
    processSteps, emailTemplates, emailDrafts, admins, faqs,
    isDataLoaded, authLoading, adminLoggedIn, adminUser, adminEmail, adminUid, adminRole, adminUsername: adminEmail,
    setAdminLoggedIn: setAdminLoggedInStatus, setAdminUsername, logout,
    updateVisaPlan, addVisaPlan, deleteVisaPlan,
    updateApplication, addApplication, deleteApplication, updateReview, addReview, deleteReview, updateSiteSettings,
    updateProcessStep, addProcessStep, deleteProcessStep, updateEmailTemplate, addEmailTemplate, deleteEmailTemplate,
    updateEmailDraft, addEmailDraft, deleteEmailDraft,
    addFAQ, updateFAQ, deleteFAQ,
    addAdmin, updateAdmin, deleteAdmin
  }), [visaPlans, applications, reviews, siteSettings, processSteps, emailTemplates, emailDrafts, admins, faqs, isDataLoaded, authLoading, adminLoggedIn, adminUser, adminEmail, adminUid, adminRole]);

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};
