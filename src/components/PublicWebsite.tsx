import React, { useMemo, useRef, useState } from 'react';
import { useCommunity } from '../context/CommunityContext';
import { GALLERY_CATEGORIES } from '../data/galleryCategories';
import { isNoticeItem } from '../data/newsCategories';
import { parseLocalIsoDate } from '../lib/memberAccess';
import { useScrollReveal } from '../hooks/useScrollReveal';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  BookOpen,
  TreePine,
  HeartHandshake,
  Award,
  Sparkles,
  Phone,
  Mail,
  Send,
  Eye,
  Check,
  FileText,
  MessageCircle,
  ExternalLink,
  ShieldCheck,
  Compass,
  ArrowRight,
  TrendingUp,
  Sprout,
  CalendarDays,
  Newspaper,
  Layers,
  Images,
  Megaphone,
} from 'lucide-react';

// Logo image
import logoImg from '../assets/images/logo.png';

interface PublicWebsiteProps {
  onSelectNews: (newsId: string) => void;
  onSelectGallery: (item: any) => void;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = React.memo(({ onSelectNews, onSelectGallery }) => {
  const {
    t,
    language,
    news,
    events,
    projects,
    gallery,
    settings,
    openModal,
    submitContactMessage,
    toggleEventRsvp,
    currentMember,
    firebaseUser,
    showToast,
  } = useCommunity();

  // Contact form state
  const [contactName, setContactName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [submittingContact, setSubmittingContact] = useState(false);

  // Gallery filter
  const [galleryFilter, setGalleryFilter] = useState<string>('All');

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactMsg.trim()) {
      showToast(t('Please fill in your name and message.', 'অনুগ্রহ করে আপনার নাম ও বার্তা লিখুন।'), 'warning');
      return;
    }
    setSubmittingContact(true);
    submitContactMessage({
      name: contactName.trim(),
      contact: contactInfo.trim() || 'Not specified',
      message: contactMsg.trim()
    });
    setContactName('');
    setContactInfo('');
    setContactMsg('');
    setSubmittingContact(false);
  };

  const handleRsvpClick = (eventId: string) => {
    const userIdentifier = currentMember?.name || firebaseUser?.displayName || 'Guest Volunteer';
    toggleEventRsvp(eventId, userIdentifier);
  };

  const publicEvents = useMemo(
    () => events.filter(e => e.visibility !== 'members_only'),
    [events]
  );

  const publicNews = useMemo(
    () => news.filter(item => item.visibility !== 'members_only'),
    [news]
  );

  const publicNotices = useMemo(
    () => publicNews.filter(item => isNoticeItem(item)),
    [publicNews]
  );

  const publicNewsStories = useMemo(
    () => publicNews.filter(item => !isNoticeItem(item)),
    [publicNews]
  );

  const galleryCategories = useMemo(() => {
    const base = [
      { value: 'All', labelEn: 'All', labelBn: 'সবগুলো' },
      ...GALLERY_CATEGORIES.map(c => ({ value: c.value, labelEn: c.labelEn, labelBn: c.labelBn })),
    ];
    for (const item of gallery) {
      const cat = (item.category || '').trim();
      if (cat && !base.some(b => b.value.toLowerCase() === cat.toLowerCase())) {
        base.push({ value: cat, labelEn: cat, labelBn: item.categoryBn || cat });
      }
    }
    return base;
  }, [gallery]);

  const filteredGallery = useMemo(
    () =>
      galleryFilter === 'All'
        ? gallery
        : gallery.filter(g => (g.category || '').trim().toLowerCase() === galleryFilter.toLowerCase()),
    [gallery, galleryFilter]
  );

  const formatFacebookHref = (raw?: string): string | null => {
    const val = (raw || '').trim();
    if (!val || /^(javascript|data|vbscript):/i.test(val)) return null;
    if (/^https?:\/\//i.test(val)) return val;
    return `https://${val.replace(/^\/+/, '')}`;
  };

  const formatWhatsAppHref = (raw?: string): string | null => {
    const val = (raw || '').trim();
    if (!val || /^(javascript|data|vbscript):/i.test(val)) return null;
    if (/^https?:\/\//i.test(val)) return val;
    const digits = val.replace(/[^0-9]/g, '');
    if (digits.length < 6) return null;
    const normalized = digits.startsWith('0') && digits.length === 11 ? `88${digits}` : digits;
    return `https://wa.me/${normalized}`;
  };

  const facebookHref = formatFacebookHref(settings.facebookUrl);
  const whatsappHref = formatWhatsAppHref(settings.whatsapp);

  const websiteRef = useRef<HTMLDivElement>(null);
  useScrollReveal(
    websiteRef,
    `${publicEvents.length}-${publicNotices.length}-${publicNewsStories.length}-${projects.length}-${filteredGallery.length}`
  );

  return (
    <div ref={websiteRef} className="w-full transition-colors">
      {/* 1. Hero Section */}
      <section 
        id="home"
        className="relative min-h-[440px] sm:min-h-[540px] lg:min-h-[600px] flex items-center bg-emerald-950 text-white overflow-hidden"
        style={{
          backgroundImage: settings.heroBackground
            ? `linear-gradient(105deg, rgba(5,28,21,0.93) 0%, rgba(9,42,32,0.86) 55%, rgba(8,38,28,0.58) 100%), url(${settings.heroBackground})`
            : 'linear-gradient(115deg, #022c22 0%, #064e3b 52%, #047857 100%)',
          backgroundSize: 'cover',
          backgroundPosition: 'center 45%'
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 lg:py-20 w-full relative z-10">
          <div className="max-w-2xl space-y-4 sm:space-y-6">
            
            {/* Top Eyebrow Tag */}
            <div
              className="hero-stagger inline-flex items-center gap-2 px-3 py-1 bg-emerald-800/60 backdrop-blur-md rounded-lg border border-emerald-500/30 text-emerald-100 text-[10px] sm:text-xs font-bold tracking-widest uppercase"
              style={{ '--hero-delay': '40ms' } as React.CSSProperties}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span>GAIRA · JOLCHOTRO · MADHUPUR · TANGAIL</span>
            </div>

            {/* Main Headline with Official Emblem */}
            <div
              className="hero-stagger flex items-center gap-3.5 sm:gap-5"
              style={{ '--hero-delay': '120ms' } as React.CSSProperties}
            >
              <img
                src={logoImg}
                alt="Salmikkhang Youth Community Logo"
                className="w-14 h-14 sm:w-20 sm:h-20 rounded-full object-contain shadow-xl ring-2 ring-white/40 shrink-0 transition-transform duration-500 hover:scale-105"
              />
              <h1 className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.16] text-white min-w-0">
                {language === 'bn' ? 'সালমিকখাং' : 'SALMIKKHANG'}
                <span className="block text-xl sm:text-3xl lg:text-4xl font-semibold text-emerald-200/95 mt-1.5 sm:mt-2">
                  {t('Village Youth Community', 'গ্রাম যুব কমিউনিটি')}
                </span>
              </h1>
            </div>

            {/* Subtitle Prose */}
            <p
              className="hero-stagger text-sm sm:text-lg text-emerald-100/95 leading-relaxed max-w-xl font-normal"
              style={{ '--hero-delay': '200ms' } as React.CSSProperties}
            >
              {t(
                'Together for a greener, kinder and stronger village in Gaira, Jolchotro, Madhupur, Tangail. Empowering local youth through education, nature conservation, and cultural unity.',
                'গাইরা ও জলছত্র, মধুপুর, টাঙ্গাইলে একটি সবুজ, মানবিক ও ঐক্যবদ্ধ গ্রাম গড়ে তুলতে আমরা একসঙ্গে কাজ করি। শিক্ষা, পরিবেশ সংরক্ষণ ও সংস্কৃতির বিকাশে তরুণদের শক্তি।'
              )}
            </p>

            {/* Action Buttons */}
            <div
              className="hero-stagger pt-2 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4"
              style={{ '--hero-delay': '280ms' } as React.CSSProperties}
            >
              <button
                onClick={() => openModal('join')}
                className="group w-full sm:w-auto px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-bold text-sm rounded-xl shadow-lg transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0 text-center flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{t('Apply for Membership', 'সদস্য হতে আবেদন করুন')}</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <a
                href="#projects"
                className="w-full sm:w-auto px-5 py-3.5 bg-white/15 hover:bg-white/25 backdrop-blur-md text-white font-semibold text-sm rounded-xl border border-white/25 transition-all duration-300 hover:-translate-y-0.5 text-center"
              >
                {t('Our Village Projects', 'আমাদের উদ্যোগসমূহ')}
              </a>
            </div>

            {/* Bottom Meta Badges */}
            <div
              className="hero-stagger pt-2 sm:pt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-emerald-100/85"
              style={{ '--hero-delay': '350ms' } as React.CSSProperties}
            >
              <div className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{t('Gaira, Jolchotro, Madhupur, Tangail', 'গাইরা, জলছত্র, মধুপুর, টাঙ্গাইল')}</span>
              </div>
              <span className="hidden xs:inline">·</span>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{t('Non-political & Community-Driven', 'অরাজনৈতিক ও গণকেন্দ্রিক')}</span>
              </div>
            </div>

          </div>

        </div>

      </section>

      {/* 2. Quick Navigation Bento Cards */}
      <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 -mt-6 sm:-mt-8 relative z-20">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3.5">
          {[
            {
              id: 'about',
              Icon: Sprout,
              badgeClass: 'bg-gradient-to-br from-emerald-500/20 to-teal-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 group-hover:from-emerald-500 group-hover:to-teal-500 group-hover:text-white',
              labelEn: 'About Us',
              labelBn: 'পরিচিতি',
              descEn: 'Mission & roots',
              descBn: 'আমাদের লক্ষ্য',
            },
            {
              id: 'events',
              Icon: CalendarDays,
              badgeClass: 'bg-gradient-to-br from-sky-500/20 to-blue-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30 group-hover:from-sky-500 group-hover:to-blue-600 group-hover:text-white',
              labelEn: 'Events',
              labelBn: 'অনুষ্ঠান',
              descEn: 'RSVP & attend',
              descBn: 'আসন্ন আয়োজন',
            },
            {
              id: 'notices',
              Icon: Megaphone,
              badgeClass: 'bg-gradient-to-br from-amber-500/20 to-orange-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 group-hover:from-amber-500 group-hover:to-orange-500 group-hover:text-white',
              labelEn: 'Notice',
              labelBn: 'নোটিশ',
              descEn: 'Official circulars',
              descBn: 'অফিসিয়াল পরিপত্র',
            },
            {
              id: 'news',
              Icon: Newspaper,
              badgeClass: 'bg-gradient-to-br from-cyan-500/20 to-teal-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30 group-hover:from-cyan-500 group-hover:to-teal-600 group-hover:text-white',
              labelEn: 'News',
              labelBn: 'সংবাদ',
              descEn: 'Stories & updates',
              descBn: 'খবর ও প্রতিবেদন',
            },
            {
              id: 'projects',
              Icon: Layers,
              badgeClass: 'bg-gradient-to-br from-violet-500/20 to-purple-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30 group-hover:from-violet-500 group-hover:to-purple-600 group-hover:text-white',
              labelEn: 'Projects',
              labelBn: 'উদ্যোগ',
              descEn: 'Green & school',
              descBn: 'চলমান কাজ',
            },
            {
              id: 'gallery',
              Icon: Images,
              badgeClass: 'bg-gradient-to-br from-pink-500/20 to-rose-500/15 text-pink-700 dark:text-rose-300 border-pink-500/30 group-hover:from-pink-500 group-hover:to-rose-500 group-hover:text-white',
              labelEn: 'Gallery',
              labelBn: 'গ্যালারি',
              descEn: 'Photos & moments',
              descBn: 'স্মৃতি ও ছবি',
            },
            {
              id: 'contact',
              Icon: Mail,
              badgeClass: 'bg-gradient-to-br from-lime-500/20 to-emerald-500/15 text-emerald-700 dark:text-lime-300 border-lime-500/30 group-hover:from-emerald-600 group-hover:to-lime-500 group-hover:text-white',
              labelEn: 'Contact',
              labelBn: 'যোগাযোগ',
              descEn: 'Reach organizers',
              descBn: 'বার্তা পাঠান',
            },
          ].map((item, idx) => {
            const NavIcon = item.Icon;
            return (
            <a
              key={item.id}
              href={`#${item.id}`}
              data-reveal="true"
              style={{ '--reveal-delay': `${idx * 55}ms` } as React.CSSProperties}
              className="glass-card relative overflow-hidden hover:border-emerald-500/40 p-3.5 sm:p-4 rounded-2xl border border-white/40 dark:border-white/10 shadow-lg transition-[transform,border-color,box-shadow] group flex flex-col justify-between"
            >
              <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
              <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center mb-2.5 sm:mb-3 shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:-translate-y-0.5 group-hover:shadow-md ${item.badgeClass}`}>
                <NavIcon className="w-5 h-5" strokeWidth={2.2} />
              </div>
              <div>
                <div className="font-bold text-xs sm:text-sm text-slate-950 dark:text-slate-100 group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                  {t(item.labelEn, item.labelBn)}
                </div>
                <div className="text-[11px] text-slate-700 dark:text-slate-400 mt-0.5 font-medium">
                  {t(item.descEn, item.descBn)}
                </div>
              </div>
            </a>
            );
          })}
        </div>
      </section>

      {/* 3. About & Goals Strip */}
      <section id="about" className="py-12 sm:py-16 lg:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          data-reveal="true"
          className="glass-surface bg-white/85 dark:bg-slate-900 text-slate-950 dark:text-white rounded-3xl p-5 sm:p-8 lg:p-12 shadow-xl border border-white/50 dark:border-slate-800 relative overflow-hidden"
        >
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            
            <div className="lg:col-span-5 space-y-4">
              <div className="inline-flex items-center gap-2 text-emerald-900 dark:text-emerald-300 text-xs font-extrabold uppercase tracking-widest">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t('OUR MISSION & PURPOSE', 'আমাদের লক্ষ্য ও উদ্দেশ্য')}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {t('Empower Youth. Strengthen Village Life.', 'তারুণ্যের বিকাশ। গ্রামের সমৃদ্ধি।')}
              </h2>
              <p className="text-slate-900 dark:text-slate-300 text-sm leading-relaxed">
                {t(
                  settings.about ||
                    'Salmikkhang was formed by local young residents of Gaira and Jolchotro to address educational needs, environmental restoration in the Madhupur forest tract, and social unity. We believe young villagers hold the keys to a prosperous future.',
                  settings.aboutBn ||
                    'গাইরা ও জলছত্রের তরুণদের উদ্যোগে সালমিকখাং গঠিত। শিক্ষা সহায়তা, মধুপুর শালবনের পরিবেশ রক্ষা এবং সামাজিক ঐক্য গঠনে তৃণমূল পর্যায়ের এই সংগঠন নিরলস কাজ করে যাচ্ছে।'
                )}
              </p>
              <div className="pt-2">
                <button
                  onClick={() => openModal('join')}
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 dark:bg-white text-white dark:text-emerald-950 font-bold text-xs rounded-lg dark:hover:bg-emerald-50 transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  {t('Volunteer With Us →', 'স্বেচ্ছাসেবক হিসেবে যুক্ত হোন →')}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
              <div
                data-reveal="true"
                style={{ '--reveal-delay': '60ms' } as React.CSSProperties}
                className="group relative overflow-hidden bg-white/80 dark:bg-slate-800/80 border border-emerald-900/10 dark:border-slate-700 p-5 rounded-2xl space-y-2 shadow-xs transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:border-emerald-500/45"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-800 flex items-center justify-center text-emerald-900 dark:text-emerald-200 transition-transform duration-300 group-hover:scale-110">
                  <BookOpen className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                  {t('Education & Tutoring', 'শিক্ষা ও দক্ষতা উন্নয়ন')}
                </h3>
                <p className="text-xs text-slate-900 dark:text-slate-300 leading-relaxed">
                  {t(
                    'Free peer tutoring for school students in Mathematics, Science, and English to bridge learning gaps.',
                    'গ্রামের শিক্ষার্থীদের জন্য গণিত, বিজ্ঞান ও ইংরেজিতে বিনামূল্যে পাঠদান ও সহশিক্ষা সহায়তা।'
                  )}
                </p>
              </div>

              <div
                data-reveal="true"
                style={{ '--reveal-delay': '135ms' } as React.CSSProperties}
                className="group relative overflow-hidden bg-white/80 dark:bg-slate-800/80 border border-emerald-900/10 dark:border-slate-700 p-5 rounded-2xl space-y-2 shadow-xs transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:border-emerald-500/45"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-800 flex items-center justify-center text-emerald-900 dark:text-emerald-200 transition-transform duration-300 group-hover:scale-110">
                  <TreePine className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                  {t('Environmental Stewardship', 'সবুজ পরিবেশ ও বৃক্ষরোপণ')}
                </h3>
                <p className="text-xs text-slate-900 dark:text-slate-300 leading-relaxed">
                  {t(
                    'Planting fruit and timber saplings, installing waste bins, and raising ecological awareness in Madhupur.',
                    'ফলদ ও বনজ বৃক্ষরোপণ, পরিচ্ছন্নতা অভিযান এবং শালবনের পরিবেশ সুরক্ষায় সচেতনতা তৈরি।'
                  )}
                </p>
              </div>

              <div
                data-reveal="true"
                style={{ '--reveal-delay': '210ms' } as React.CSSProperties}
                className="group relative overflow-hidden bg-white/80 dark:bg-slate-800/80 border border-emerald-900/10 dark:border-slate-700 p-5 rounded-2xl space-y-2 shadow-xs transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:border-emerald-500/45"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-800 flex items-center justify-center text-emerald-900 dark:text-emerald-200 transition-transform duration-300 group-hover:scale-110">
                  <HeartHandshake className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                  {t('Social Care & Health', 'সামাজিক সেবা ও রক্তদান')}
                </h3>
                <p className="text-xs text-slate-900 dark:text-slate-300 leading-relaxed">
                  {t(
                    'Maintaining an emergency blood donor directory, supporting sick elders, and aiding winter clothing drives.',
                    'জরুরি রক্তের প্রয়োজনে স্বেচ্ছাসেবী দল গঠন এবং অসহায় রোগীদের ওষুধ ও শীতবস্ত্র বিতরণে পাশে থাকা।'
                  )}
                </p>
              </div>

              <div
                data-reveal="true"
                style={{ '--reveal-delay': '285ms' } as React.CSSProperties}
                className="group relative overflow-hidden bg-white/80 dark:bg-slate-800/80 border border-emerald-900/10 dark:border-slate-700 p-5 rounded-2xl space-y-2 shadow-xs transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:border-emerald-500/45"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-800 flex items-center justify-center text-emerald-900 dark:text-emerald-200 transition-transform duration-300 group-hover:scale-110">
                  <Award className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base text-slate-950 dark:text-white group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                  {t('Sports & Achik Heritage', 'খেলাধুলা ও ঐতিহ্য')}
                </h3>
                <p className="text-xs text-slate-900 dark:text-slate-300 leading-relaxed">
                  {t(
                    'Arranging village football tournaments and celebrating traditional Achik indigenous cultural days.',
                    'ফুটবল ও ক্রিকেট টুর্নামেন্টের আয়োজন এবং আদিবাসী সংস্কৃতি ও ঐতিহ্যের গর্বিত চর্চা।'
                  )}
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 4. Events & News Section */}
      <section className="py-10 sm:py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
          
          {/* Left Column: Public Events */}
          <div id="events" className="lg:col-span-7 space-y-5 sm:space-y-6 min-w-0">
            <div
              data-reveal="true"
              className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b border-emerald-900/15 dark:border-slate-800"
            >
              <div>
                <span className="text-xs font-bold text-emerald-950 dark:text-emerald-400 uppercase tracking-wider block">
                  {t('CALENDAR & ACTIVITIES', 'অনুষ্ঠান ও কর্মসূচি')}
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-slate-100 mt-0.5">
                  {t('Upcoming Public Events', 'আসন্ন প্রকাশ্য অনুষ্ঠান')}
                </h2>
              </div>
              <button
                onClick={() => openModal('join')}
                className="text-xs font-bold text-emerald-900 dark:text-emerald-400 hover:text-emerald-950 dark:hover:text-emerald-300 transition-colors cursor-pointer"
              >
                {t('Volunteer for an event →', 'স্বেচ্ছাসেবক হোন →')}
              </button>
            </div>

            <div className="space-y-4">
              {publicEvents.length === 0 ? (
                <div className="glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-700 dark:text-slate-400">
                  {t('No public events published yet.', 'এখনো কোনো প্রকাশ্য অনুষ্ঠান যুক্ত হয়নি।')}
                </div>
              ) : publicEvents.map((event, idx) => {
                const userIdentifier = currentMember?.name || firebaseUser?.displayName || 'Guest Volunteer';
                const rsvpList = Array.isArray(event.rsvps) ? event.rsvps : [];
                const isRsvpd = rsvpList.includes(userIdentifier);
                return (
                  <div
                    key={event.id}
                    data-reveal="true"
                    style={{ '--reveal-delay': `${idx * 70}ms` } as React.CSSProperties}
                    className="glass-card group relative overflow-hidden border border-white/40 dark:border-white/10 rounded-3xl p-4 sm:p-5 hover:border-emerald-500/40 shadow-lg transition-[transform,border-color,box-shadow] flex flex-col sm:flex-row gap-4 sm:gap-5 items-start sm:items-center"
                  >
                    <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                    <div className="flex items-start gap-3.5 sm:contents w-full">
                      {/* Date Badge */}
                      {(() => {
                        const parsed = parseLocalIsoDate(event.date);
                        const isValidDate = parsed !== null;
                        return (
                          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-emerald-50 dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-slate-950 dark:text-emerald-300 flex flex-col items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-[1.03]">
                            <span className="text-[10px] font-bold uppercase text-emerald-800 dark:text-emerald-400">
                              {isValidDate ? parsed.toLocaleString('default', { month: 'short' }) : 'EVENT'}
                            </span>
                            <span className="text-xl sm:text-2xl font-black leading-none my-0.5">
                              {isValidDate ? parsed.getDate() : '--'}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-400">
                              {isValidDate ? parsed.getFullYear() : (event.date || 'TBA')}
                            </span>
                          </div>
                        );
                      })()}

                      {/* Details */}
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[11px] font-bold px-2 py-0.5 bg-emerald-100 dark:bg-emerald-950 text-emerald-950 dark:text-emerald-300 rounded-md">
                            {t(event.category, event.categoryBn)}
                          </span>
                          <span className="text-xs text-slate-600 dark:text-slate-400">·</span>
                          <div className="flex items-center gap-1 text-xs text-slate-800 dark:text-slate-400 font-medium">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>{t(event.time, event.timeBn)}</span>
                          </div>
                        </div>

                        <h3 className="font-bold text-sm sm:text-base text-slate-950 dark:text-slate-100 hover:text-emerald-900 dark:hover:text-emerald-300 transition-colors">
                          {t(event.title, event.titleBn)}
                        </h3>

                        <p className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed line-clamp-2">
                          {t(event.description, event.descriptionBn)}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-800 dark:text-slate-400 pt-1">
                          <div className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                            <span>{t(event.location, event.locationBn)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                            <span>{rsvpList.length} {t('attending', 'অংশগ্রহণকারী')}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* RSVP Button */}
                    <div className="shrink-0 w-full sm:w-auto">
                      <button
                        onClick={() => handleRsvpClick(event.id)}
                        className={`w-full sm:w-auto px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                          isRsvpd
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-950 dark:text-emerald-300 hover:bg-emerald-200'
                            : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs'
                        }`}
                      >
                        {isRsvpd ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>{t('Attending', 'অংশগ্রহণ করছি')}</span>
                          </>
                        ) : (
                          <>
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{t('RSVP Now', 'অংশগ্রহণ করুন')}</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Official Notice Board (Separated from News Stories) */}
          <div id="notices" className="lg:col-span-5 space-y-5 sm:space-y-6 min-w-0 scroll-mt-24">
            <div
              data-reveal="true"
              className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b border-amber-900/15 dark:border-slate-800"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider">
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>{t('OFFICIAL CIRCULARS', 'অফিসিয়াল পরিপত্র ও ঘোষণা')}</span>
                </span>
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-slate-100 mt-0.5">
                  {t('Official Notice Board', 'অফিসিয়াল নোটিশ বোর্ড')}
                </h2>
              </div>
              <a
                href="#news"
                className="text-xs font-bold text-emerald-900 dark:text-emerald-400 hover:underline"
              >
                {t('Community News →', 'সংবাদ দেখুন →')}
              </a>
            </div>

            <div className="space-y-3.5">
              {publicNotices.length === 0 ? (
                <div className="glass-surface rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-700 dark:text-slate-400">
                  {t('No official public notices published yet.', 'এখনো কোনো অফিসিয়াল পাবলিক নোটিশ যুক্ত হয়নি।')}
                </div>
              ) : publicNotices.map((item, idx) => (
                <article
                  key={item.id}
                  data-reveal="true"
                  style={{ '--reveal-delay': `${idx * 70}ms` } as React.CSSProperties}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectNews(item.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectNews(item.id);
                    }
                  }}
                  className="glass-card relative overflow-hidden border border-amber-500/25 dark:border-amber-400/20 rounded-3xl p-3.5 sm:p-4 hover:border-amber-500/50 shadow-lg transition-[transform,border-color,box-shadow] cursor-pointer group focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-amber-500 to-emerald-500" />
                  <div className="flex items-start gap-3 sm:gap-3.5">
                    <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300/60 dark:border-amber-700/50 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
                      {item.pdfAttachment ? (
                        <FileText className="w-6 h-6" />
                      ) : (
                        <Megaphone className="w-5 h-5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-300 border border-amber-300/50 dark:border-amber-800 rounded">
                            {t(item.category, item.categoryBn)}
                          </span>
                          {item.pdfAttachment && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900 rounded flex items-center gap-0.5">
                              <FileText className="w-3 h-3" />
                              <span>PDF</span>
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-700 dark:text-slate-400 font-medium">
                          {item.date}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-slate-950 dark:text-slate-100 group-hover:text-amber-800 dark:group-hover:text-amber-300 transition-colors line-clamp-2">
                        {t(item.title, item.titleBn)}
                      </h3>
                      <p className="text-xs text-slate-800 dark:text-slate-400 line-clamp-2">
                        {t(item.summary, item.summaryBn)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* 4B. Dedicated Community News & Stories Segment */}
      <section id="news" className="py-10 sm:py-14 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 scroll-mt-24">
        <div
          data-reveal="true"
          className="flex flex-wrap items-end justify-between gap-3 pb-3 border-b border-emerald-900/15 dark:border-slate-800"
        >
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-950 dark:text-emerald-400 uppercase tracking-wider">
              <Newspaper className="w-3.5 h-3.5" />
              <span>{t('COMMUNITY STORIES & UPDATES', 'সংবাদ ও প্রতিবেদন')}</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-slate-100 mt-0.5">
              {t('Latest Community News', 'সাম্প্রতিক কমিউনিটি সংবাদ')}
            </h2>
          </div>
          <a
            href="#notices"
            className="text-xs font-bold text-amber-800 dark:text-amber-400 hover:underline"
          >
            {t('← View Official Notices', '← অফিসিয়াল নোটিশ দেখুন')}
          </a>
        </div>

        {publicNewsStories.length === 0 ? (
          <div className="glass-surface rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-700 dark:text-slate-400">
            {t('No community news stories published yet.', 'এখনো কোনো কমিউনিটি সংবাদ যুক্ত হয়নি।')}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {publicNewsStories.map((item, idx) => (
              <article
                key={item.id}
                data-reveal="true"
                style={{ '--reveal-delay': `${idx * 70}ms` } as React.CSSProperties}
                role="button"
                tabIndex={0}
                onClick={() => onSelectNews(item.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectNews(item.id);
                  }
                }}
                className="glass-card relative overflow-hidden border border-white/40 dark:border-white/10 rounded-3xl hover:border-emerald-500/45 shadow-lg transition-[transform,border-color,box-shadow] cursor-pointer group focus:outline-none focus:ring-2 focus:ring-emerald-500 flex flex-col"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="relative h-44 overflow-hidden bg-emerald-50 dark:bg-slate-800">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-500 ease-out"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-100/80 to-teal-100/80 dark:from-emerald-950/60 dark:to-slate-800">
                      <img
                        src={logoImg}
                        alt="Salmikkhang Logo"
                        loading="lazy"
                        decoding="async"
                        className="w-16 h-16 object-contain opacity-85 group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                  )}
                  <span className="absolute top-3 left-3 text-[10px] font-bold px-2.5 py-1 bg-white/95 dark:bg-slate-900/90 text-emerald-900 dark:text-emerald-300 rounded-md uppercase tracking-wider shadow-xs">
                    {t(item.category, item.categoryBn)}
                  </span>
                </div>
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 font-semibold">
                      {item.date}
                    </div>
                    <h3 className="font-bold text-base text-slate-950 dark:text-slate-100 group-hover:text-emerald-900 dark:group-hover:text-emerald-300 transition-colors line-clamp-2">
                      {t(item.title, item.titleBn)}
                    </h3>
                    <p className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {t(item.summary, item.summaryBn)}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-emerald-900 dark:text-emerald-400">
                    <span>{t('Read Full Story', 'বিস্তারিত পড়ুন')}</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Support Callout Box */}
        <div
          data-reveal="true"
          className="bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-slate-800/80 dark:to-slate-900 border border-emerald-200/80 dark:border-slate-700 rounded-2xl p-4 sm:p-5 text-slate-950 dark:text-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-transform duration-300 hover:-translate-y-0.5"
        >
          <div className="space-y-1">
            <h4 className="font-bold text-sm text-slate-950 dark:text-emerald-200">
              {t('Have a notice or village story to share?', 'কোনো খবর বা নোটিশ জানাতে চান?')}
            </h4>
            <p className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed">
              {t(
                'Community members can submit proposals, school announcements, or sports schedules to be featured here.',
                'কমিউনিটি সদস্যরা যেকোনো ইতিবাচক খবর বা আয়োজন প্রকাশের জন্য আমাদের সাথে যোগাযোগ করতে পারেন।'
              )}
            </p>
          </div>
          <a
            href="#contact"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-400 hover:underline shrink-0"
          >
            <span>{t('Send announcement details →', 'বার্তা পাঠান →')}</span>
          </a>
        </div>
      </section>

      {/* 5. Village Projects Section with Progress */}
      <section id="projects" className="cv-auto py-12 sm:py-16 bg-slate-50/70 dark:bg-slate-950 border-y border-slate-200/60 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
          
          <div data-reveal="true" className="max-w-2xl">
            <span className="text-xs font-bold text-emerald-950 dark:text-emerald-400 uppercase tracking-wider block">
              {t('ACTIVE INITIATIVES', 'আমাদের উদ্যোগসমূহ')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-slate-100 mt-1">
              {t('Projects Transforming Our Village', 'গ্রামের কল্যাণে চলমান প্রকল্প')}
            </h2>
            <p className="text-slate-800 dark:text-slate-300 text-sm mt-2">
              {t(
                'Grassroots projects conceived, planned, and implemented by the young generation of Gaira & Jolchotro.',
                'গাইরা ও জলছত্রের তরুণদের ভাবনা ও শ্রমে বাস্তবায়িত তৃণমূল উন্নয়নমূলক উদ্যোগ।'
              )}
            </p>
          </div>

          {projects.length === 0 ? (
            <div className="glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-700 dark:text-slate-400">
              {t('No community projects published yet.', 'এখনো কোনো প্রকল্প যুক্ত হয়নি।')}
            </div>
          ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {projects.map((proj, idx) => (
              <div
                key={proj.id}
                data-reveal="true"
                style={{ '--reveal-delay': `${idx * 75}ms` } as React.CSSProperties}
                className="glass-card group relative rounded-3xl border border-white/40 dark:border-white/10 overflow-hidden shadow-xl hover:border-emerald-500/40 transition-[transform,border-color,box-shadow] flex flex-col"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="relative h-44 overflow-hidden bg-emerald-50 dark:bg-slate-800">
                  {proj.image ? (
                    <img
                      src={proj.image}
                      alt={t(proj.title, proj.titleBn)}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-emerald-100/80 to-teal-100/80 dark:from-emerald-950/60 dark:to-slate-800">
                      <img src={logoImg} alt="Salmikkhang Logo" loading="lazy" decoding="async" className="w-16 h-16 object-contain opacity-80 group-hover:scale-105 transition-transform duration-300" />
                    </div>
                  )}
                  <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/90 px-2.5 py-1 rounded-md text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                    {t(proj.status, proj.statusBn)}
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-400">
                      {t(proj.category, proj.categoryBn)}
                    </span>
                    <h3 className="font-bold text-base text-slate-950 dark:text-slate-100 line-clamp-1 group-hover:text-emerald-800 dark:group-hover:text-emerald-300 transition-colors">
                      {t(proj.title, proj.titleBn)}
                    </h3>
                    <p className="text-xs text-slate-800 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {t(proj.description, proj.descriptionBn)}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-800 dark:text-slate-400 mb-1">
                        <span>{t('Progress', 'অগ্রগতি')}</span>
                        <span className="text-emerald-900 dark:text-emerald-400 font-bold">{proj.progress}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all duration-700 ease-out"
                          style={{ width: `${proj.progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-800 dark:text-slate-400">
                      <span>{proj.volunteersEnrolled} / {proj.volunteersNeeded} {t('Volunteers', 'স্বেচ্ছাসেবক')}</span>
                      <button
                        onClick={() => openModal('join')}
                        className="text-xs font-bold text-emerald-900 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        {t('Support →', 'যুক্ত হোন →')}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}

        </div>
      </section>

      {/* 6. Photo Gallery Section with Lightbox */}
      <section id="gallery" className="cv-auto py-12 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
        <div data-reveal="true" className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold text-emerald-950 dark:text-emerald-400 uppercase tracking-wider block">
              {t('VISUAL MOMENTS', 'আমাদের মুহূর্তগুলো')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-slate-100 mt-1">
              {t('Salmikkhang Photo Gallery', 'সালমিকখাং ফটো গ্যালারি')}
            </h2>
            <p className="text-slate-800 dark:text-slate-300 text-sm mt-1">
              {t(
                'A glimpse into our community events, cultural celebrations, and volunteer drives in Madhupur.',
                'মধুপুরে আমাদের সামাজিক কার্যক্রম, সাংস্কৃতিক উৎসব ও মাঠপর্যায়ের কাজের কিছু মুহূর্ত।'
              )}
            </p>
          </div>

          {/* Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-full sm:w-auto">
            {galleryCategories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => setGalleryFilter(cat.value)}
                className={`px-2.5 sm:px-3 py-1.5 text-xs font-semibold rounded-lg transition-all duration-200 cursor-pointer ${
                  galleryFilter.toLowerCase() === cat.value.toLowerCase()
                    ? 'bg-white dark:bg-slate-700 text-slate-950 dark:text-emerald-300 shadow-xs font-bold'
                    : 'text-slate-800 dark:text-slate-400 hover:text-slate-950 dark:hover:text-slate-200'
                }`}
              >
                {t(cat.labelEn, cat.labelBn)}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Grid */}
        {filteredGallery.length === 0 ? (
          <div className="glass-card rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 text-center text-xs text-slate-700 dark:text-slate-400">
            {t('No photos found in this category yet.', 'এই ক্যাটাগরিতে এখনো কোনো ছবি যুক্ত হয়নি।')}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredGallery.map((item, idx) => (
              <div
                key={item.id}
                data-reveal="true"
                style={{ '--reveal-delay': `${(idx % 3) * 75}ms` } as React.CSSProperties}
                role="button"
                tabIndex={0}
                onClick={() => onSelectGallery(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectGallery(item);
                  }
                }}
                className="group relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-xs hover:shadow-xl hover:-translate-y-0.5 transition-[transform,box-shadow,border-color] duration-300 cursor-pointer bg-slate-100 dark:bg-slate-800 aspect-[4/3] focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-400 to-lime-300" />
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-85 group-hover:opacity-95 transition-opacity duration-300 flex flex-col justify-end p-4 sm:p-5 text-white">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                    {t(item.category, item.categoryBn)}
                  </span>
                  <h3 className="font-bold text-base text-white mt-0.5">
                    {t(item.title, item.titleBn)}
                  </h3>
                  <div className="flex items-center justify-between text-xs text-slate-200 mt-2">
                    <span>{item.date}</span>
                    <span className="flex items-center gap-1 text-emerald-300 font-semibold group-hover:translate-x-1 transition-transform duration-200">
                      <Eye className="w-3.5 h-3.5" />
                      <span>{t('View Photo', 'ছবি দেখুন')}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 7. Join Banner */}
      <section className="bg-white/45 dark:bg-slate-900 text-slate-950 dark:text-white py-12 sm:py-16 border-y border-emerald-900/10 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div
            data-reveal="true"
            className="glass-card group relative overflow-hidden flex flex-col md:flex-row items-start md:items-center justify-between gap-6 sm:gap-8 bg-white/85 dark:bg-slate-800/80 border border-white/50 dark:border-slate-700 rounded-3xl p-6 sm:p-12"
          >
            <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
            <div className="space-y-3 max-w-xl">
              <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-900 dark:text-emerald-300">
                {t('YOUR VILLAGE. YOUR FUTURE.', 'তোমার গ্রাম। তোমার ভবিষ্যৎ।')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {t('Be part of something good.', 'ভালো কিছুর অংশ হয়ে ওঠো।')}
              </h2>
              <p className="text-slate-900 dark:text-slate-300 text-sm leading-relaxed">
                {t(
                  'Have an idea, a skill, or just a little spare time to give? Whether you are a student, teacher, or worker, Salmikkhang welcomes your enthusiasm.',
                  'তোমার কোনো ধারণা, বিশেষ দক্ষতা বা সমাজসেবার ইচ্ছা থাকলে নির্দ্বিধায় যুক্ত হও। ছাত্র, শিক্ষক বা তরুণ পেশাজীবী—সবার জন্য সালমিকখাং উন্মুক্ত।'
                )}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 shrink-0 w-full md:w-auto">
              <button
                onClick={() => openModal('join')}
                className="w-full sm:w-auto px-6 py-3.5 bg-emerald-700 hover:bg-emerald-800 dark:bg-white text-white dark:text-emerald-950 font-bold text-sm rounded-xl dark:hover:bg-emerald-50 shadow-md transition-all duration-300 hover:-translate-y-0.5 text-center cursor-pointer"
              >
                {t('Apply for Membership →', 'সদস্য হতে আবেদন করুন →')}
              </button>
              <a
                href="#contact"
                className="w-full sm:w-auto px-6 py-3.5 bg-white/85 hover:bg-white dark:bg-emerald-700 dark:hover:bg-emerald-600 text-slate-950 dark:text-white font-semibold text-sm rounded-xl border border-slate-300 dark:border-emerald-500/50 text-center transition-all duration-300 hover:-translate-y-0.5"
              >
                {t('Contact Organizers', 'আয়োজকদের সাথে যোগাযোগ')}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Working Contact Section */}
      <section id="contact" className="cv-auto py-12 sm:py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
          
          <div className="lg:col-span-5 space-y-6">
            <div data-reveal="true">
              <span className="text-xs font-bold text-emerald-950 dark:text-emerald-400 uppercase tracking-wider block">
                {t("LET'S TALK & COLLABORATE", 'যোগাযোগ করি')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-slate-100 mt-1">
                {t('Contact Salmikkhang', 'সালমিকখাং-এর সঙ্গে যোগাযোগ')}
              </h2>
              <p className="text-slate-800 dark:text-slate-300 text-sm mt-2 leading-relaxed">
                {t(
                  'Questions, ideas, or offers to collaborate on education, tree planting, or youth initiatives? We look forward to hearing from you.',
                  'শিক্ষা, বৃক্ষরোপণ কিংবা যুব কল্যাণমূলক কোনো বিষয়ে প্রশ্ন, পরামর্শ বা সহযোগিতার জন্য আয়োজকদের বার্তা পাঠান।'
                )}
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div
                data-reveal="true"
                style={{ '--reveal-delay': '40ms' } as React.CSSProperties}
                className="group relative overflow-hidden flex items-start gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-0 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-emerald-500/35"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                  <MapPin className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('Our Location', 'আমাদের অবস্থান')}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 break-words">{settings.address}</div>
                </div>
              </div>

              <div
                data-reveal="true"
                style={{ '--reveal-delay': '105ms' } as React.CSSProperties}
                className="group relative overflow-hidden flex items-start gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-0 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-emerald-500/35"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                  <Phone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('Community Hotline', 'যোগাযোগের ফোন')}</div>
                  {settings.phone?.trim() ? (
                    <a
                      href={`tel:${settings.phone.replace(/[^\d+]/g, '')}`}
                      className="text-xs text-emerald-700 dark:text-emerald-300 hover:underline mt-0.5 block break-words"
                    >
                      {settings.phone}
                    </a>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('Phone not set yet (configure in Admin Settings)', 'ফোন নম্বর এখনো যুক্ত করা হয়নি (অ্যাডমিন সেটিংস থেকে যুক্ত করুন)')}
                    </div>
                  )}
                </div>
              </div>

              <div
                data-reveal="true"
                style={{ '--reveal-delay': '170ms' } as React.CSSProperties}
                className="group relative overflow-hidden flex items-start gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-0 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-emerald-500/35"
              >
                <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                  <Mail className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('Official Email', 'অফিসিয়াল ইমেইল')}</div>
                  {settings.email?.trim() ? (
                    <a
                      href={`mailto:${settings.email.trim()}`}
                      className="text-xs text-emerald-700 dark:text-emerald-300 hover:underline mt-0.5 block break-all"
                    >
                      {settings.email}
                    </a>
                  ) : (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('Email not set yet (configure in Admin Settings)', 'ইমেইল এখনো যুক্ত করা হয়নি (অ্যাডমিন সেটিংস থেকে যুক্ত করুন)')}
                    </div>
                  )}
                </div>
              </div>

              {facebookHref ? (
                <a
                  href={facebookHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-reveal="true"
                  style={{ '--reveal-delay': '235ms' } as React.CSSProperties}
                  className="relative overflow-hidden flex items-start justify-between gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50/70 dark:hover:bg-blue-950/30 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-blue-200 dark:hover:border-blue-900 transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 min-w-0 group"
                >
                  <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-sky-500 to-blue-500" />
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                      <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                        <path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.6-1.6h1.7V4.3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5V14h2.7v8h3.3z" />
                      </svg>
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('Facebook Page', 'ফেসবুক পেজ')}</div>
                      <div className="text-xs text-blue-700 dark:text-blue-300 mt-0.5 break-all group-hover:underline">
                        {settings.facebookUrl}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 mt-1" />
                </a>
              ) : (
                <div
                  data-reveal="true"
                  style={{ '--reveal-delay': '235ms' } as React.CSSProperties}
                  className="group relative overflow-hidden flex items-start gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-0 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-blue-400/40"
                >
                  <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-sky-500 to-blue-500" />
                  <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                      <path d="M13.5 22v-8h2.7l.4-3.2h-3.1V8.8c0-.9.3-1.6 1.6-1.6h1.7V4.3c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5V14h2.7v8h3.3z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('Facebook Page', 'ফেসবুক পেজ')}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('Link not set yet (configure in Admin Settings)', 'লিঙ্ক এখনো যুক্ত করা হয়নি (অ্যাডমিন সেটিংস থেকে যুক্ত করুন)')}
                    </div>
                  </div>
                </div>
              )}

              {whatsappHref ? (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-reveal="true"
                  style={{ '--reveal-delay': '300ms' } as React.CSSProperties}
                  className="relative overflow-hidden flex items-start justify-between gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/30 rounded-2xl border border-slate-100 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-emerald-900 transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 min-w-0 group"
                >
                  <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                      <MessageCircle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('WhatsApp Chat', 'হোয়াটসঅ্যাপ')}</div>
                      <div className="text-xs text-emerald-700 dark:text-emerald-300 mt-0.5 break-all group-hover:underline">
                        {settings.whatsapp}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 shrink-0 mt-1" />
                </a>
              ) : (
                <div
                  data-reveal="true"
                  style={{ '--reveal-delay': '300ms' } as React.CSSProperties}
                  className="group relative overflow-hidden flex items-start gap-3.5 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800 min-w-0 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-emerald-500/35"
                >
                  <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-110">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-slate-100">{t('WhatsApp Chat', 'হোয়াটসঅ্যাপ')}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {t('Number or link not set yet (configure in Admin Settings)', 'নম্বর বা লিঙ্ক এখনো যুক্ত করা হয়নি (অ্যাডমিন সেটিংস থেকে যুক্ত করুন)')}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Working Form */}
          <div
            data-reveal="true"
            style={{ '--reveal-delay': '120ms' } as React.CSSProperties}
            className="lg:col-span-7 group relative overflow-hidden bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-3xl border border-emerald-100 dark:border-slate-800 shadow-md"
          >
            <span aria-hidden="true" className="artcraft-sweep bg-gradient-to-r from-emerald-500 to-lime-400" />
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-1">
              {t('Send a Message to Youth Council', 'বার্তা পাঠান')}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              {t('Your message is received directly in the Community Admin inbox.', 'আপনার বার্তা সরাসরি কমিউনিটি অ্যাডমিন ইনবক্সে সংরক্ষিত হবে।')}
            </p>

            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('Your Full Name *', 'আপনার পুরো নাম *')}
                </label>
                <input
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={t('Enter your name', 'আপনার নাম লিখুন')}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('Phone or Email (Optional)', 'মোবাইল নম্বর বা ইমেইল (ঐচ্ছিক)')}
                </label>
                <input
                  type="text"
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder={t('+880 17... or yourname@gmail.com', 'ফোন নম্বর বা ইমেইল')}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                  {t('Your Message or Idea *', 'আপনার বার্তা বা প্রস্তাব *')}
                </label>
                <textarea
                  required
                  rows={4}
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  placeholder={t('How can we work together for the village?', 'আমরা কীভাবে গ্রামের কল্যাণে একসাথে কাজ করতে পারি?')}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submittingContact}
                className="w-full sm:w-auto px-6 py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm"
              >
                <Send className="w-4 h-4" />
                <span>{submittingContact ? t('Sending...', 'পাঠানো হচ্ছে...') : t('Send Message →', 'বার্তা পাঠান →')}</span>
              </button>
            </form>
          </div>

        </div>
      </section>

      {/* 9. Site Footer */}
      <footer className="cv-auto glass-surface bg-white/85 dark:bg-slate-900 text-slate-900 dark:text-slate-300 py-16 border-t border-white/50 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          
          <div data-reveal="true" style={{ '--reveal-delay': '60ms' } as React.CSSProperties} className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="space-y-4 sm:col-span-2">
              <div className="flex items-center gap-3">
                <img
                  src={logoImg}
                  alt="Salmikkhang Youth Community Logo"
                  loading="lazy"
                  decoding="async"
                  className="w-11 h-11 rounded-full object-contain shadow-md ring-1 ring-emerald-500/30 shrink-0"
                />
                <div className="font-display font-extrabold text-slate-950 dark:text-white text-base tracking-tight">
                  SALMIKKHANG
                </div>
              </div>
              <p className="text-xs text-slate-900 dark:text-slate-300 leading-relaxed max-w-sm">
                {t(
                  'Dedicated grassroots youth organization in Gaira, Jolchotro, Madhupur, Tangail. Working for education, ecology, culture, and community solidarity.',
                  'গাইরা, জলছত্র, মধুপুর, টাঙ্গাইলের তরুণদের স্বেচ্ছাসেবী সংগঠন। শিক্ষা, পরিবেশ, সংস্কৃতি ও সামাজিক ঐক্যের সেবায়।'
                )}
              </p>
              <div className="text-xs text-emerald-900 dark:text-emerald-400 font-serif italic font-semibold">
                {t('“Small steps, big changes.”', '“ছোট পদক্ষেপ, বড় পরিবর্তন।”')}
              </div>
              {whatsappHref && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 text-xs font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>{t('WhatsApp', 'হোয়াটসঅ্যাপ')}</span>
                  </a>
                </div>
              )}
            </div>

            <div>
              <div className="font-bold text-slate-950 dark:text-white text-xs uppercase tracking-wider mb-4">
                {t('Quick Sections', 'দ্রুত লিঙ্ক')}
              </div>
              <ul className="space-y-2 text-xs text-slate-900 dark:text-slate-300">
                <li><a href="#about" className="hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors">{t('About Community', 'আমাদের কথা')}</a></li>
                <li><a href="#events" className="hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors">{t('Events & RSVP', 'আসন্ন আয়োজন')}</a></li>
                <li><a href="#projects" className="hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors">{t('Village Projects', 'উদ্যোগসমূহ')}</a></li>
                <li><a href="#gallery" className="hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors">{t('Photo Gallery', 'ফটো অ্যালবাম')}</a></li>
                <li><a href="#contact" className="hover:text-emerald-800 dark:hover:text-emerald-400 transition-colors">{t('Contact Organizers', 'যোগাযোগ')}</a></li>
              </ul>
            </div>

            <div>
              <div className="font-bold text-slate-950 dark:text-white text-xs uppercase tracking-wider mb-4">
                {t('Community Access', 'কমিউনিটি এক্সেস')}
              </div>
              <ul className="space-y-2 text-xs text-slate-900 dark:text-slate-300">
                <li>
                  <button onClick={() => openModal('join')} className="hover:text-emerald-800 dark:hover:text-emerald-400 text-left">
                    {t('Apply for Membership', 'সদস্যপদ আবেদন')}
                  </button>
                </li>
                <li>
                  <button onClick={() => openModal('login')} className="hover:text-emerald-800 dark:hover:text-emerald-400 text-left">
                    {t('Member Portal Login', 'সদস্য পোর্টাল লগইন')}
                  </button>
                </li>
                <li className="pt-2 text-[11px] text-slate-800 dark:text-slate-400">
                  {settings.address}
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-800 dark:text-slate-400 gap-4">
            <div>
              © {new Date().getFullYear()} {t(settings.name, settings.nameBn)}. {t('All rights reserved.', 'সর্বস্বত্ব সংরক্ষিত।')}
            </div>
            <div>
              {t('Gaira, Jolchotro · Madhupur, Tangail, Bangladesh', 'গাইরা, জলছত্র · মধুপুর, টাঙ্গাইল, বাংলাদেশ')}
            </div>
          </div>

        </div>
      </footer>
    </div>
  );
});

PublicWebsite.displayName = 'PublicWebsite';
