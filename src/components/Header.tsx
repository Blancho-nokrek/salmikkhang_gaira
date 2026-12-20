import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useCommunity } from '../context/CommunityContext';
import { safeLower } from '../lib/memberAccess';
import { resolveActiveNavSection, type NavSectionId, type SectionPosition } from '../lib/scrollSmooth';
import {
  Search,
  Globe,
  Users,
  Shield,
  Menu,
  X,
  ChevronDown,
  Sun,
  Moon,
  Monitor,
  LogIn,
  ExternalLink,
  Bell,
  BellRing,
  CheckCheck
} from 'lucide-react';
import { Theme } from '../types';
import logoImg from '../assets/images/logo.png';

interface HeaderProps {
  onOpenSearch: () => void;
  onSelectNews?: (newsId: string) => void;
  onOpenAppInstall?: () => void;
  isAppInstallOpen?: boolean;
  onPreloadPortals?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSearch,
  onSelectNews,
  onOpenAppInstall,
  isAppInstallOpen = false,
  onPreloadPortals,
}) => {
  const {
    currentView,
    setCurrentView,
    language,
    toggleLanguage,
    t,
    theme,
    setTheme,
    currentMember,
    logoutMember,
    isMemberSessionUnlocked,
    isAdminSessionUnlocked,
    isAdminLoggedIn,
    canViewAdminPanel,
    isPresidentViewOnly,
    joinRequests,
    openModal,
    news,
    events,
    projects,
    members,
    notifications,
    markNotificationAsRead,
    deviceAlertsEnabled,
    deviceNotificationPermission,
    enableDeviceAlerts,
    disableDeviceAlerts
  } = useCommunity();

  const isMemberUnlocked = Boolean(isMemberSessionUnlocked && currentMember);
  const isAdminUnlocked = Boolean(isAdminSessionUnlocked && canViewAdminPanel);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [communityDropdownOpen, setCommunityDropdownOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [notificationDropdownOpen, setNotificationDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'home' | 'about' | 'events' | 'news' | 'projects' | 'gallery' | 'contact'>('home');

  const headerRef = useRef<HTMLElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const manualScrollLockUntilRef = useRef<number>(0);

  const pendingRequestsCount = joinRequests.filter(r => r.status === 'Pending').length;
  const isDeviceAlertsActive = deviceAlertsEnabled && deviceNotificationPermission === 'granted';
  const unreadNotifsCount = (isMemberUnlocked || isAdminUnlocked)
    ? notifications.filter(n => !n.read).length
    : 0;
  const publicLatestNotices = useMemo(
    () => news.filter(n => n.visibility !== 'members_only').slice(0, 5),
    [news]
  );

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
        setThemeDropdownOpen(false);
        setCommunityDropdownOpen(false);
        setNotificationDropdownOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchFocused(false);
        setMobileSearchOpen(false);
        setThemeDropdownOpen(false);
        setCommunityDropdownOpen(false);
        setNotificationDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      setTimeout(() => mobileSearchInputRef.current?.focus(), 40);
    }
  }, [mobileSearchOpen]);

  const scrollToSection = (sectionId: 'home' | 'about' | 'events' | 'news' | 'projects' | 'gallery' | 'contact') => {
    if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const el = document.getElementById(sectionId);
    if (!el) return;
    const headerHeight = headerRef.current?.getBoundingClientRect().height || 80;
    const targetTop = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
  };

  useEffect(() => {
    if (currentView !== 'website') return;

    const orderedIds: Exclude<NavSectionId, 'home'>[] = [
      'about',
      'events',
      'news',
      'projects',
      'gallery',
      'contact',
    ];
    let rafId = 0;

    const updateActiveSection = () => {
      rafId = 0;
      if (Date.now() < manualScrollLockUntilRef.current) return;

      const headerHeight = headerRef.current?.getBoundingClientRect().height || 80;
      const threshold = headerHeight + 80;
      const sections: SectionPosition[] = [];
      for (const id of orderedIds) {
        const el = document.getElementById(id);
        if (el) {
          sections.push({ id, top: el.getBoundingClientRect().top });
        }
      }

      setActiveSection((prev) =>
        resolveActiveNavSection({
          scrollY: window.scrollY,
          innerHeight: window.innerHeight,
          scrollHeight: document.documentElement.scrollHeight,
          threshold,
          sections,
          previousSection: prev,
        })
      );
    };

    const handleScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [currentView]);

  const handleNavClick = (sectionId: 'home' | 'about' | 'events' | 'news' | 'projects' | 'gallery' | 'contact') => {
    setActiveSection(sectionId);
    manualScrollLockUntilRef.current = Date.now() + 900;
    setMobileMenuOpen(false);
    if (currentView !== 'website') {
      setCurrentView('website');
      setTimeout(() => {
        scrollToSection(sectionId);
      }, 120);
    } else {
      scrollToSection(sectionId);
    }
  };

  const navItems: {
    id: 'home' | 'about' | 'events' | 'news' | 'projects' | 'gallery' | 'contact';
    labelEn: string;
    labelBn: string;
    mobileLabelEn: string;
    mobileLabelBn: string;
  }[] = [
    { id: 'home', labelEn: 'Home', labelBn: 'হোম', mobileLabelEn: 'Home', mobileLabelBn: 'হোম' },
    { id: 'about', labelEn: 'About', labelBn: 'পরিচিতি', mobileLabelEn: 'About Salmikkhang', mobileLabelBn: 'আমাদের পরিচিতি' },
    { id: 'events', labelEn: 'Events', labelBn: 'অনুষ্ঠান', mobileLabelEn: 'Upcoming Events', mobileLabelBn: 'আসন্ন অনুষ্ঠান' },
    { id: 'news', labelEn: 'Notices', labelBn: 'নোটিশ', mobileLabelEn: 'News & Community Updates', mobileLabelBn: 'খবর ও আপডেট' },
    { id: 'projects', labelEn: 'Projects', labelBn: 'উদ্যোগ', mobileLabelEn: 'Village Projects', mobileLabelBn: 'গ্রামের উদ্যোগ' },
    { id: 'gallery', labelEn: 'Gallery', labelBn: 'গ্যালারি', mobileLabelEn: 'Photo Gallery', mobileLabelBn: 'ফটো গ্যালারি' },
    { id: 'contact', labelEn: 'Contact', labelBn: 'যোগাযোগ', mobileLabelEn: 'Contact Us', mobileLabelBn: 'যোগাযোগ' },
  ];

  const q = safeLower(searchQuery).trim();
  const canSeePrivateSearch = isMemberUnlocked || isAdminUnlocked;

  const searchResults = useMemo(() => {
    if (!q) return null;
    const visibleNews = news.filter(n => canSeePrivateSearch || n.visibility !== 'members_only');
    const visibleEvents = events.filter(ev => canSeePrivateSearch || ev.visibility !== 'members_only');
    return {
      news: visibleNews.filter(
        n =>
          safeLower(n.title).includes(q) ||
          safeLower(n.titleBn).includes(q) ||
          safeLower(n.summary).includes(q) ||
          safeLower(n.summaryBn).includes(q) ||
          safeLower(n.category).includes(q) ||
          safeLower(n.categoryBn).includes(q)
      ),
      events: visibleEvents.filter(
        ev =>
          safeLower(ev.title).includes(q) ||
          safeLower(ev.titleBn).includes(q) ||
          safeLower(ev.location).includes(q) ||
          safeLower(ev.locationBn).includes(q)
      ),
      projects: projects.filter(
        p =>
          safeLower(p.title).includes(q) ||
          safeLower(p.titleBn).includes(q) ||
          safeLower(p.category).includes(q) ||
          safeLower(p.categoryBn).includes(q)
      ),
      members: canSeePrivateSearch
        ? members.filter(
            m =>
              safeLower(m.name).includes(q) ||
              safeLower(m.village).includes(q) ||
              (Array.isArray(m.skills) ? m.skills : []).some(s => safeLower(s).includes(q))
          )
        : [],
    };
  }, [q, canSeePrivateSearch, news, events, projects, members]);

  const hasSearchMatches = Boolean(
    searchResults &&
      (searchResults.news.length > 0 ||
        searchResults.events.length > 0 ||
        searchResults.projects.length > 0 ||
        searchResults.members.length > 0)
  );

  const closeAllSearch = () => {
    setSearchFocused(false);
    setMobileSearchOpen(false);
  };

  const handleSelectNewsResult = (newsId: string) => {
    closeAllSearch();
    setCurrentView('website');
    if (onSelectNews) {
      setTimeout(() => onSelectNews(newsId), 60);
    }
  };

  const handleSelectSectionResult = (sectionId: 'home' | 'about' | 'events' | 'news' | 'projects' | 'gallery' | 'contact') => {
    closeAllSearch();
    handleNavClick(sectionId);
  };

  const renderSearchResults = () => {
    if (!q || !searchResults) return null;
    if (!hasSearchMatches) {
      return (
        <div className="p-4 text-center text-xs text-slate-600 dark:text-slate-400">
          {t('No matching results found.', 'কোনো মিল খুঁজে পাওয়া যায়নি।')}
        </div>
      );
    }

    return (
      <div className="p-2 space-y-3 max-h-[60vh] overflow-y-auto text-xs">
        {searchResults.news.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('News & Notices', 'সংবাদ ও নোটিশ')} ({searchResults.news.length})
            </div>
            {searchResults.news.slice(0, 4).map(n => (
              <button
                key={n.id}
                type="button"
                onClick={() => handleSelectNewsResult(n.id)}
                className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-950 dark:text-slate-100 truncate">{t(n.title, n.titleBn)}</div>
                  <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{n.date} · {t(n.category, n.categoryBn)}</div>
                </div>
              </button>
            ))}
          </div>
        )}

        {searchResults.events.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Events', 'অনুষ্ঠান')} ({searchResults.events.length})
            </div>
            {searchResults.events.slice(0, 4).map(ev => (
              <button
                key={ev.id}
                type="button"
                onClick={() => handleSelectSectionResult('events')}
                className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="font-bold text-slate-950 dark:text-slate-100 truncate">{t(ev.title, ev.titleBn)}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{ev.date} · {t(ev.location, ev.locationBn)}</div>
              </button>
            ))}
          </div>
        )}

        {searchResults.projects.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Projects', 'উদ্যোগ')} ({searchResults.projects.length})
            </div>
            {searchResults.projects.slice(0, 4).map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectSectionResult('projects')}
                className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="font-bold text-slate-950 dark:text-slate-100 truncate">{t(p.title, p.titleBn)}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{t(p.category, p.categoryBn)} · {p.progress}%</div>
              </button>
            ))}
          </div>
        )}

        {searchResults.members.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {t('Community Members', 'সদস্যবৃন্দ')} ({searchResults.members.length})
            </div>
            {searchResults.members.slice(0, 4).map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  closeAllSearch();
                  setCurrentView(isMemberUnlocked ? 'member' : 'admin');
                }}
                className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="font-bold text-slate-950 dark:text-slate-100 truncate">{m.name}</div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400 truncate">{m.role} · {m.village} · {m.bloodGroup}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  const themeOptions: { id: Theme; labelEn: string; labelBn: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'light', labelEn: 'Light', labelBn: 'লাইট', icon: Sun },
    { id: 'dark', labelEn: 'Dark', labelBn: 'ডার্ক', icon: Moon },
    { id: 'system', labelEn: 'System', labelBn: 'সিস্টেম', icon: Monitor }
  ];

  const CurrentThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 bg-white/70 dark:bg-[#062820] border-b border-white/20 dark:border-white/10 shadow-[0_4px_24px_0_rgba(0,0,0,0.25)] transition-colors"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 dark:bg-[#062820]">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2 sm:gap-3">
          
          {/* Brand Logo & Name */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2 sm:gap-2.5 cursor-pointer group min-w-0 shrink xl:shrink-0 text-left"
          >
            <img
              src={logoImg}
              alt="Salmikkhang Youth Community logo"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-contain shadow-md ring-1 ring-white/40 group-hover:scale-105 transition-transform shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-display font-extrabold text-sm sm:text-base tracking-tight text-slate-950 dark:text-emerald-300 leading-tight group-hover:text-emerald-800 dark:group-hover:text-emerald-200 truncate">
                SALMIKKHANG
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold text-emerald-900 dark:text-emerald-400/90 leading-tight truncate">
                {t('Village Youth Community', 'গ্রাম যুব কমিউনিটি')}
              </span>
            </div>
          </button>

          {/* Center Navigation Links (xl+ to prevent collision on resize across tablet/small laptop) */}
          <nav className="hidden xl:flex items-center gap-3 2xl:gap-4 shrink-0">
            {navItems.map(item => {
              const isActive = !isAppInstallOpen && currentView === 'website' && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`group relative text-xs uppercase tracking-wider font-semibold transition-colors duration-200 py-2 whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-emerald-800 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                  }`}
                >
                  <span>{t(item.labelEn, item.labelBn)}</span>
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 origin-left transition-transform duration-300 ease-out ${
                      isActive ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                  />
                </button>
              );
            })}
            {onOpenAppInstall && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAppInstall();
                }}
                className={`group relative text-xs uppercase tracking-wider font-semibold transition-colors duration-200 py-2 whitespace-nowrap cursor-pointer ${
                  isAppInstallOpen
                    ? 'text-emerald-800 dark:text-emerald-400'
                    : 'text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                }`}
              >
                <span>{t('Download', 'ডাউনলোড')}</span>
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-emerald-600 dark:bg-emerald-400 origin-left transition-transform duration-300 ease-out ${
                    isAppInstallOpen ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />
              </button>
            )}
          </nav>

          {/* Right Action Tools */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            
            {/* Inline Search Box on Tablet & Desktop (sm+) */}
            <div className="hidden sm:block relative">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={e => {
                    setSearchQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder={t('Search...', 'অনুসন্ধান করুন...')}
                  aria-label={t('Search website', 'ওয়েবসাইট অনুসন্ধান')}
                  className="w-40 md:w-48 lg:w-56 xl:w-32 2xl:w-48 pl-8 pr-7 py-1.5 text-xs font-medium rounded-xl border border-emerald-200/80 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-950 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    aria-label={t('Clear search', 'খোঁজ মুছুন')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {searchFocused && q && (
                <div className="absolute right-0 mt-2 w-80 bg-white/95 dark:bg-[#0c1527]/95 backdrop-blur-md rounded-2xl shadow-[0_16px_40px_0_rgba(0,0,0,0.4)] border border-white/40 dark:border-white/10 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  {renderSearchResults()}
                </div>
              )}
            </div>

            {/* Mobile Phone Search Box Trigger (expands inline search bar when tapped) */}
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(prev => !prev);
                setMobileMenuOpen(false);
              }}
              className={`sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border transition-colors text-xs font-medium ${
                mobileSearchOpen
                  ? 'bg-emerald-700 text-white border-emerald-600'
                  : 'text-slate-900 dark:text-slate-200 bg-white/80 dark:bg-slate-800/80 border-emerald-200/80 dark:border-slate-700 hover:bg-emerald-50 dark:hover:bg-slate-800'
              }`}
              title={t('Search website...', 'অনুসন্ধান করুন...')}
              aria-label="Search"
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? <X className="w-3.5 h-3.5" /> : <Search className="w-3.5 h-3.5" />}
              <span className="hidden min-[420px]:inline">{t('Search', 'খুঁজুন')}</span>
            </button>

            {/* Language Switch */}
            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs font-bold text-slate-950 dark:text-emerald-200 bg-emerald-50 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-slate-700 rounded-lg border border-emerald-200 dark:border-slate-700 transition-colors"
              title={language === 'en' ? 'Switch to Bangla' : 'Switch to English'}
            >
              <Globe className="w-3.5 h-3.5 text-emerald-800 dark:text-emerald-400" />
              <span>{language === 'en' ? 'বাংলা' : 'EN'}</span>
            </button>

            {/* Theme Switcher (Dark, Light, System) - shown on sm+ (mobile has it inside hamburger menu) */}
            <div className="relative hidden sm:block">
              <button
                onClick={() => {
                  setThemeDropdownOpen(!themeDropdownOpen);
                  setNotificationDropdownOpen(false);
                  setCommunityDropdownOpen(false);
                }}
                className="p-2 text-slate-900 dark:text-slate-300 hover:text-emerald-900 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1"
                title={`${t('Theme: ', 'থিম: ')}${theme}`}
                aria-label="Change theme"
              >
                <CurrentThemeIcon className="w-4 h-4 text-emerald-800 dark:text-emerald-400" />
                <ChevronDown className={`w-3 h-3 opacity-60 transition-transform duration-200 ${themeDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {themeDropdownOpen && (
                <div 
                  className="absolute right-0 mt-2 w-36 bg-white/85 dark:bg-[#0c1527]/90 backdrop-blur-md rounded-2xl shadow-[0_16px_40px_0_rgba(0,0,0,0.4)] border border-white/30 dark:border-white/10 p-1.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                  onMouseLeave={() => setThemeDropdownOpen(false)}
                >
                  <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                    {t('Theme', 'থিম')}
                  </div>
                  {themeOptions.map((opt) => {
                    const Icon = opt.icon;
                    const isSelected = theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        onClick={() => {
                          setTheme(opt.id);
                          setThemeDropdownOpen(false);
                        }}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-left transition-colors ${
                          isSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{t(opt.labelEn, opt.labelBn)}</span>
                        {isSelected && <span className="ml-auto text-[10px] text-emerald-600 dark:text-emerald-400">✓</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Community Portal Menu Dropdown - shown on sm+ (mobile uses hamburger drawer) */}
            <div className="relative hidden sm:block">
              <button
                onMouseEnter={() => onPreloadPortals?.()}
                onFocus={() => onPreloadPortals?.()}
                onClick={() => {
                  onPreloadPortals?.();
                  setCommunityDropdownOpen(!communityDropdownOpen);
                  setNotificationDropdownOpen(false);
                  setThemeDropdownOpen(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  currentView !== 'website'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
                aria-expanded={communityDropdownOpen}
              >
                <span>
                  {currentView === 'website' 
                    ? t('Community Hub', 'কমিউনিটি হাব') 
                    : currentView === 'member' 
                    ? t('Member Panel', 'সদস্য প্যানেল') 
                    : t('Admin Panel', 'অ্যাডমিন প্যানেল')}
                </span>
                {isAdminUnlocked && pendingRequestsCount > 0 && currentView !== 'admin' && (
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                )}
                <ChevronDown className={`w-3.5 h-3.5 opacity-80 transition-transform duration-200 ${communityDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {communityDropdownOpen && (
                <div 
                  className="absolute right-0 mt-2 w-64 bg-white/85 dark:bg-[#0c1527]/90 backdrop-blur-md rounded-2xl shadow-[0_16px_40px_0_rgba(0,0,0,0.4)] border border-white/30 dark:border-white/10 p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150"
                  onMouseLeave={() => setCommunityDropdownOpen(false)}
                >
                  <div className="px-3 py-2 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider border-b border-slate-100 dark:border-slate-800 mb-1">
                    {t('Switch View / Portal', 'পোর্টাল পরিবর্তন')}
                  </div>

                  <button
                    onClick={() => {
                      setCurrentView('website');
                      setCommunityDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      currentView === 'website'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <ExternalLink className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <div className="font-semibold">{t('Public Website', 'পাবলিক ওয়েবসাইট')}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{t('Home, news, events & story', 'হোম, খবর, অনুষ্ঠান ও তথ্য')}</div>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setCurrentView('member');
                      setCommunityDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      currentView === 'member'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <div className="font-semibold">{t('Member Portal', 'সদস্য পোর্টাল')}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {isMemberUnlocked && currentMember
                            ? `${currentMember.name} (${currentMember.role})`
                            : t('Continue with Google required', 'Google দিয়ে লগইন প্রয়োজন')}
                        </div>
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setCurrentView('admin');
                      setCommunityDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium text-left transition-colors ${
                      currentView === 'admin'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <div>
                        <div className="font-semibold">{t('Admin Dashboard', 'অ্যাডমিন ড্যাশবোর্ড')}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {isAdminUnlocked && isAdminLoggedIn
                            ? t('Admin Workspace Active', 'অ্যাডমিন প্যানেল সক্রিয়')
                            : isAdminUnlocked && isPresidentViewOnly
                            ? t('President View-Only Mode', 'সভাপতি (শুধু দেখার অনুমতি)')
                            : t('Continue with Google · Admin & President', 'Google লগইন · অ্যাডমিন ও সভাপতি')}
                        </div>
                      </div>
                    </div>
                    {isAdminUnlocked && pendingRequestsCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold text-white bg-amber-600 rounded-md">
                        {pendingRequestsCount}
                      </span>
                    )}
                  </button>

                  <div className="border-t border-slate-100 dark:border-slate-800 mt-1 pt-1">
                    {isMemberUnlocked && currentMember ? (
                      <div className="px-3 py-2 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                        <div className="truncate max-w-[140px] text-emerald-900 dark:text-emerald-300 font-medium">
                          {currentMember.name}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setCommunityDropdownOpen(false);
                            logoutMember();
                          }}
                          className="text-[11px] text-rose-600 dark:text-rose-400 hover:underline"
                        >
                          {t('Logout', 'লগআউট')}
                        </button>
                      </div>
                    ) : (
                      <div className="p-1">
                        <button
                          onClick={() => {
                            openModal('login');
                            setCommunityDropdownOpen(false);
                          }}
                          className="w-full py-1.5 text-center text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center gap-1.5"
                        >
                          <LogIn className="w-3.5 h-3.5" />
                          <span>{t('Member Portal Login', 'সদস্য পোর্টাল লগইন')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Top-Right Notification Bell & Background Alerts Toggle */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotificationDropdownOpen(prev => !prev);
                  setThemeDropdownOpen(false);
                  setCommunityDropdownOpen(false);
                  setMobileMenuOpen(false);
                  setMobileSearchOpen(false);
                }}
                className={`relative p-2 rounded-lg border transition-colors flex items-center justify-center cursor-pointer ${
                  notificationDropdownOpen
                    ? 'bg-emerald-700 text-white border-emerald-600 shadow-xs'
                    : isDeviceAlertsActive
                    ? 'text-emerald-800 dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                    : 'text-slate-900 dark:text-slate-200 hover:text-emerald-900 dark:hover:text-emerald-300 bg-white/80 dark:bg-slate-800/80 hover:bg-emerald-50 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
                title={
                  isDeviceAlertsActive
                    ? t('Notifications · Phone Alerts Active', 'নোটিফিকেশন · ফোন অ্যালার্ট চালু আছে')
                    : t('Notifications & Enable Alerts', 'নোটিফিকেশন ও অ্যালার্ট চালু করুন')
                }
                aria-label={t('Notifications & Alerts', 'নোটিফিকেশন ও অ্যালার্ট')}
                aria-expanded={notificationDropdownOpen}
              >
                {isDeviceAlertsActive ? (
                  <BellRing className="w-4 h-4" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
                {unreadNotifsCount > 0 ? (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm">
                    {unreadNotifsCount > 9 ? '9+' : unreadNotifsCount}
                  </span>
                ) : isDeviceAlertsActive ? (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-white dark:ring-[#062820]" />
                ) : null}
              </button>

              {notificationDropdownOpen && (
                <div className="fixed sm:absolute top-16 sm:top-full right-3 left-3 sm:left-auto sm:right-0 sm:mt-2 sm:w-96 max-h-[calc(100dvh-5rem)] flex flex-col bg-white/95 dark:bg-[#071c17]/95 backdrop-blur-md rounded-2xl shadow-[0_20px_48px_0_rgba(0,0,0,0.45)] border border-emerald-200/70 dark:border-emerald-500/25 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  {/* Popover Header */}
                  <div className="px-4 py-3 bg-gradient-to-r from-emerald-950 via-emerald-900 to-slate-900 text-white flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={logoImg}
                        alt="Salmikkhang Logo"
                        className="w-8 h-8 rounded-full object-contain bg-emerald-950/90 p-0.5 ring-1 ring-emerald-300/40 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">
                          {t('Notifications & Alerts', 'নোটিফিকেশন ও অ্যালার্ট')}
                        </div>
                        <div className="text-[10px] text-emerald-200/80">
                          {isDeviceAlertsActive
                            ? t('Phone Background Alerts Active', 'ফোন ব্যাকগ্রাউন্ড নোটিফিকেশন চালু আছে')
                            : t('Enable instant notice & event alerts', 'নতুন নোটিশ ও অনুষ্ঠানের তাৎক্ষণিক অ্যালার্ট')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationDropdownOpen(false)}
                      className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-100 transition-colors cursor-pointer"
                      aria-label={t('Close', 'বন্ধ করুন')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Enable / Active Phone Background Alerts Section */}
                  <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/45 border-b border-emerald-200/60 dark:border-emerald-500/20 space-y-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (isDeviceAlertsActive) {
                          disableDeviceAlerts();
                        } else {
                          void enableDeviceAlerts();
                        }
                      }}
                      className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer border shadow-xs ${
                        isDeviceAlertsActive
                          ? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-950 dark:text-emerald-100 border-emerald-400/70 dark:border-emerald-500/50 hover:bg-emerald-200/70 dark:hover:bg-emerald-900'
                          : 'bg-emerald-700 hover:bg-emerald-800 text-white border-transparent'
                      }`}
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isDeviceAlertsActive
                          ? t('Phone Background Alerts Active (Tap to Pause)', 'ফোন নোটিফিকেশন চালু আছে (বন্ধ করতে ট্যাপ করুন)')
                          : t('Enable Phone Background Alerts', 'ফোন ব্যাকগ্রাউন্ড নোটিফিকেশন চালু করুন')}
                      </span>
                    </button>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 text-center leading-snug">
                      {isDeviceAlertsActive
                        ? t(
                            'You will receive live alerts whenever a new notice or event is posted.',
                            'নতুন নোটিশ বা অনুষ্ঠান প্রকাশ হলেই সাথে সাথে নোটিফিকেশন পাবেন।'
                          )
                        : t(
                            'Turn on to receive phone & browser alerts for new community updates.',
                            'নতুন আপডেট ও নোটিশের তাৎক্ষণিক অ্যালার্ট পেতে চালু করুন।'
                          )}
                    </p>
                  </div>

                  {/* Recent Notifications / Public Notices List */}
                  <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-72">
                    {(isMemberUnlocked || isAdminUnlocked) ? (
                      <>
                        <div className="flex items-center justify-between px-1 pb-0.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {t('Recent Updates', 'সাম্প্রতিক নোটিফিকেশন')}
                          </span>
                          {unreadNotifsCount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                notifications.filter(n => !n.read).forEach(n => markNotificationAsRead(n.id));
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                            >
                              <CheckCheck className="w-3 h-3" />
                              <span>{t('Mark all read', 'সব পঠিত')}</span>
                            </button>
                          )}
                        </div>
                        {notifications.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            {t('No new notifications yet.', 'এখনও কোনো নতুন নোটিফিকেশন নেই।')}
                          </div>
                        ) : (
                          notifications.slice(0, 6).map(n => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (!n.read) markNotificationAsRead(n.id);
                                setNotificationDropdownOpen(false);
                                setCurrentView('member');
                              }}
                              className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer flex items-start gap-2.5 ${
                                !n.read
                                  ? 'bg-emerald-50/90 dark:bg-emerald-950/50 border-emerald-300/70 dark:border-emerald-700/60'
                                  : 'bg-slate-50/80 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-800 hover:bg-emerald-50/50 dark:hover:bg-slate-800/80'
                              }`}
                            >
                              <img
                                src={logoImg}
                                alt="Salmikkhang"
                                className="w-8 h-8 rounded-full object-contain bg-emerald-950/10 dark:bg-emerald-950/80 p-0.5 ring-1 ring-emerald-500/25 shrink-0 mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />}
                                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {t(n.title, n.titleBn)}
                                  </div>
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                                  {t(n.message, n.messageBn)}
                                </div>
                                <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{n.date}</div>
                              </div>
                            </button>
                          ))
                        )}
                      </>
                    ) : (
                      <>
                        <div className="px-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {t('Latest Public Notices', 'সর্বশেষ পাবলিক নোটিশ')}
                        </div>
                        {publicLatestNotices.length === 0 ? (
                          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                            {t('No public notices yet.', 'কোনো পাবলিক নোটিশ নেই।')}
                          </div>
                        ) : (
                          publicLatestNotices.map(item => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                setNotificationDropdownOpen(false);
                                handleSelectNewsResult(item.id);
                              }}
                              className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer flex items-start gap-2.5"
                            >
                              <img
                                src={logoImg}
                                alt="Salmikkhang"
                                className="w-8 h-8 rounded-full object-contain bg-emerald-950/10 dark:bg-emerald-950/80 p-0.5 ring-1 ring-emerald-500/25 shrink-0 mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 line-clamp-1">
                                  {t(item.title, item.titleBn)}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                                  {t(item.summary || item.content, item.summaryBn || item.contentBn)}
                                </div>
                                <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold mt-1">
                                  {item.date} · {t(item.category, item.categoryBn)}
                                </div>
                              </div>
                            </button>
                          ))
                        )}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile / Tablet menu trigger (visible below xl so window resizing never clips nav) */}
            <button
              onClick={() => {
                setMobileMenuOpen(!mobileMenuOpen);
                setMobileSearchOpen(false);
                setNotificationDropdownOpen(false);
              }}
              className="xl:hidden relative p-2 text-slate-900 dark:text-slate-300 hover:text-emerald-900 dark:hover:text-emerald-400 rounded-lg"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              {isAdminUnlocked && pendingRequestsCount > 0 && !mobileMenuOpen && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-500" />
              )}
            </button>
          </div>

        </div>

        {/* Mobile Expandable Search Box Bar (opens when tapping search on phone) */}
        {mobileSearchOpen && (
          <div className="sm:hidden pb-3 pt-1 border-t border-emerald-100/80 dark:border-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-600 dark:text-slate-400 absolute left-3.5 pointer-events-none" />
              <input
                ref={mobileSearchInputRef}
                type="search"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={t('Search news, events, projects, members...', 'খবর, অনুষ্ঠান, উদ্যোগ বা সদস্য খুঁজুন...')}
                className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl border border-emerald-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-950 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  aria-label={t('Clear search', 'খোঁজ মুছুন')}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {q && (
              <div className="mt-2 bg-white/95 dark:bg-[#0c1527]/95 backdrop-blur-md rounded-2xl shadow-xl border border-white/40 dark:border-white/10">
                {renderSearchResults()}
              </div>
            )}
          </div>
        )}

        {/* Mobile / Tablet Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="xl:hidden py-4 border-t border-emerald-100 dark:border-slate-800 space-y-2 animate-in fade-in duration-200 max-h-[calc(100dvh-4.5rem)] overflow-y-auto">
            {/* View switcher for mobile */}
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl mb-3">
              <button
                onClick={() => {
                  setCurrentView('website');
                  setMobileMenuOpen(false);
                }}
                className={`py-2 text-xs font-semibold rounded-lg ${
                  currentView === 'website' 
                    ? 'bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-300 shadow-xs' 
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {t('Website', 'ওয়েবসাইট')}
              </button>
              <button
                onClick={() => {
                  setCurrentView('member');
                  setMobileMenuOpen(false);
                }}
                className={`py-2 text-xs font-semibold rounded-lg ${
                  currentView === 'member' 
                    ? 'bg-white dark:bg-slate-900 text-emerald-900 dark:text-emerald-300 shadow-xs' 
                    : 'text-slate-700 dark:text-slate-300'
                }`}
              >
                {t('Member Panel', 'সদস্য')}
              </button>
              <button
                onClick={() => {
                  setCurrentView('admin');
                  setMobileMenuOpen(false);
                }}
                className={`col-span-2 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 ${
                  currentView === 'admin' 
                    ? 'bg-emerald-700 text-white' 
                    : 'bg-emerald-100/70 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>{t('Admin Management Dashboard', 'অ্যাডমিন ড্যাশবোর্ড')}</span>
                {isAdminUnlocked && pendingRequestsCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[10px] bg-amber-500 text-white rounded">
                    {pendingRequestsCount}
                  </span>
                )}
              </button>
            </div>

            {/* Theme switcher on mobile */}
            <div className="flex sm:hidden items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{t('Theme:', 'থিম:')}</span>
              <div className="flex items-center gap-1">
                {themeOptions.map((opt) => {
                  const Icon = opt.icon;
                  return (
                    <button
                      key={opt.id}
                      onClick={() => setTheme(opt.id)}
                      className={`px-2.5 py-1 text-xs font-semibold rounded-lg flex items-center gap-1 ${
                        theme === opt.id
                          ? 'bg-emerald-700 text-white'
                          : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{t(opt.labelEn, opt.labelBn)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {navItems.map(item => {
              const isActive = !isAppInstallOpen && currentView === 'website' && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold'
                      : 'font-medium text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {t(item.mobileLabelEn, item.mobileLabelBn)}
                </button>
              );
            })}

            {onOpenAppInstall && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAppInstall();
                }}
                className={`w-full text-left px-3 py-2 text-sm rounded-lg transition-colors ${
                  isAppInstallOpen
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold'
                    : 'font-medium text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-slate-800'
                }`}
              >
                {t('Download', 'ডাউনলোড')}
              </button>
            )}

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex gap-2">
              <button
                onClick={() => {
                  openModal('join');
                  setMobileMenuOpen(false);
                }}
                className="flex-1 py-2.5 text-center text-xs font-bold text-white bg-emerald-700 rounded-lg"
              >
                {t('Request Membership', 'সদস্যপদের আবেদন')}
              </button>
              <button
                onClick={() => {
                  openModal('login');
                  setMobileMenuOpen(false);
                }}
                className="py-2.5 px-4 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-slate-800 rounded-lg"
              >
                {t('Login', 'লগইন')}
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
