import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Printer, X, FileText, Globe, Lock, CheckCircle2 } from 'lucide-react';
import { useCommunity } from '../context/CommunityContext';
import type { NewsItem } from '../types';
import logoImg from '../assets/images/logo.png';

export interface PrintableNoticeInput {
  id: string;
  refNo?: string;
  title: string;
  titleBn?: string;
  category: string;
  categoryBn?: string;
  date: string;
  summary?: string;
  summaryBn?: string;
  content?: string;
  contentBn?: string;
  visibility?: 'public' | 'members_only';
  issuedBy?: string;
}

interface NoticePrintModalProps {
  notice: NewsItem | PrintableNoticeInput | null;
  onClose: () => void;
}

type PrintLangMode = 'bilingual' | 'bn' | 'en';

export const NoticePrintModal: React.FC<NoticePrintModalProps> = ({ notice, onClose }) => {
  const { t, language, settings } = useCommunity();
  const [printMode, setPrintMode] = useState<PrintLangMode>('bilingual');

  useEffect(() => {
    if (!notice) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [notice, onClose]);

  if (!notice) return null;

  const refNo =
    ('refNo' in notice && notice.refNo) ||
    `SMK-NTC-${(notice.date || new Date().toISOString().slice(0, 10)).replace(/-/g, '')}-${notice.id.slice(-4).toUpperCase()}`;

  const titleEn = notice.title?.trim() || '';
  const titleBn = notice.titleBn?.trim() || '';
  const summaryEn = notice.summary?.trim() || '';
  const summaryBn = notice.summaryBn?.trim() || '';
  const bodyEn = notice.content?.trim() || '';
  const bodyBn = notice.contentBn?.trim() || '';
  const categoryEn = notice.category?.trim() || 'Official Notice';
  const categoryBn = notice.categoryBn?.trim() || categoryEn;
  const isMembersOnly = notice.visibility === 'members_only';

  const hasDistinctBnTitle = Boolean(titleBn && titleBn !== titleEn);
  const hasDistinctBnSummary = Boolean(summaryBn && summaryBn !== summaryEn);
  const hasDistinctBnBody = Boolean(bodyBn && bodyBn !== bodyEn);

  const showBn = printMode === 'bn' || printMode === 'bilingual';
  const showEn = printMode === 'en' || printMode === 'bilingual';

  const triggerA4Print = () => {
    document.body.classList.add('printing-official-notice');
    const cleanup = () => {
      document.body.classList.remove('printing-official-notice');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 80);
    window.setTimeout(cleanup, 4000);
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[90] flex flex-col items-center justify-start bg-slate-950/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Screen-Only Print Toolbar */}
      <div className="no-print w-full max-w-[820px] mb-3 rounded-2xl bg-gradient-to-r from-slate-900 via-purple-950/95 to-emerald-950 border border-purple-400/25 shadow-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#c988d6]/20 border border-[#c988d6]/40 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-[#e9d5ff]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate">
              {t('Official A4 Notice Board PDF', 'অফিসিয়াল A4 নোটিশ বোর্ড PDF')}
            </div>
            <div className="text-[11px] text-purple-200/80">
              {t(
                'Ready to print or save as A4 PDF for physical village notice board',
                'প্রিন্ট বা A4 PDF সেভ করে ফিজিক্যাল নোটিশ বোর্ডে টানানোর জন্য প্রস্তুত'
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl bg-white/10 p-0.5 border border-white/15 text-[11px] font-bold">
            {(
              [
                { id: 'bilingual', label: language === 'bn' ? 'দ্বিভাষিক' : 'Bilingual' },
                { id: 'bn', label: 'বাংলা' },
                { id: 'en', label: 'English' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPrintMode(opt.id)}
                className={`px-2.5 py-1 rounded-lg transition-all ${
                  printMode === opt.id
                    ? 'bg-[#c988d6] text-slate-950 shadow'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={triggerA4Print}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-lg transition-all cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{t('Print / Save A4 PDF', 'প্রিন্ট / A4 PDF সেভ')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close print preview', 'প্রিভিউ বন্ধ করুন')}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Crisp White A4 Printable Official Notice Sheet */}
      <div
        id="official-notice-print-area"
        className="w-full max-w-[820px] min-h-[1040px] bg-white text-slate-950 border-2 border-emerald-900 rounded-xl shadow-2xl p-6 sm:p-12 relative overflow-hidden flex flex-col justify-between"
      >
        {/* Subtle Centered Official Logo Watermark (Matching Cash Memo Standard) */}
        <div className="notice-watermark pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden z-0">
          <div className="notice-watermark-inner flex flex-col items-center justify-center opacity-[0.07] -rotate-12">
            <img
              src={logoImg}
              alt=""
              className="w-72 h-72 object-contain grayscale-[10%]"
            />
            <span className="mt-2 text-2xl font-black uppercase tracking-[0.35em] text-emerald-950">
              SALMIKKHANG OFFICIAL
            </span>
          </div>
        </div>

        {/* Top & Main Content Wrapper */}
        <div className="relative z-10 flex flex-col flex-1">
          {/* Official Letterhead */}
          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 pb-5 border-b-[3px] border-double border-emerald-900">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <img
                src={logoImg}
                alt={settings.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-contain border-2 border-emerald-800/30 bg-white p-1 shrink-0"
              />
              <div>
                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-emerald-950 leading-tight">
                  {settings.nameBn || 'সালমিকখাং গ্রাম যুব কমিউনিটি'}
                </h1>
                <div className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-emerald-800 mt-0.5">
                  {settings.name || 'Salmikkhang Village Youth Community'}
                </div>
                <p className="text-[11px] sm:text-xs font-semibold text-slate-700 mt-1">
                  {settings.address || 'Gaira, Jolchotro, Madhupur, Tangail, Bangladesh'}
                </p>
                <p className="text-[11px] font-medium text-slate-600 mt-0.5">
                  {settings.phone ? `Tel: ${settings.phone}` : ''}
                  {settings.phone && settings.email ? '  •  ' : ''}
                  {settings.email ? `Email: ${settings.email}` : ''}
                </p>
              </div>
            </div>

            <div className="shrink-0 text-center sm:text-right border border-emerald-900/25 bg-emerald-50/60 px-3.5 py-2 rounded-lg">
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-900">
                {t('Notice Ref. No', 'স্মারক নং')}
              </div>
              <div className="font-mono text-xs font-black text-slate-950 mt-0.5">
                {refNo}
              </div>
              <div className="text-[11px] font-bold text-slate-700 mt-1">
                {t('Date:', 'তারিখ:')} {notice.date}
              </div>
            </div>
          </div>

          {/* Official Circular Banner */}
          <div className="mt-6 mb-5 flex flex-col items-center text-center">
            <div className="inline-flex items-center gap-2 px-6 py-1.5 rounded-md border-2 border-emerald-900 bg-emerald-950 text-white text-xs sm:text-sm font-black uppercase tracking-[0.2em]">
              <span>
                {printMode === 'bn'
                  ? 'অফিসিয়াল বিজ্ঞপ্তি / নোটিশ'
                  : printMode === 'en'
                  ? 'OFFICIAL PUBLIC NOTICE'
                  : 'অফিসিয়াল বিজ্ঞপ্তি · OFFICIAL NOTICE'}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-slate-700">
              <span className="px-2.5 py-0.5 rounded border border-slate-300 bg-slate-50">
                {printMode === 'bn'
                  ? `বিভাগ: ${categoryBn}`
                  : printMode === 'en'
                  ? `Category: ${categoryEn}`
                  : `${categoryBn} / ${categoryEn}`}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded border ${
                  isMembersOnly
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                }`}
              >
                {isMembersOnly ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                <span>
                  {isMembersOnly
                    ? printMode === 'bn'
                      ? 'শুধুমাত্র সদস্যদের জন্য'
                      : 'Members-Only Circular'
                    : printMode === 'bn'
                    ? 'সর্বসাধারণের নোটিশ বোর্ড'
                    : 'Public Notice Board'}
                </span>
              </span>
            </div>
          </div>

          {/* Subject / Headline Block */}
          <div className="mb-6 pb-4 border-b border-slate-300 text-center space-y-1.5">
            {showBn && (titleBn || titleEn) && (
              <h2 className="text-xl sm:text-2xl font-black text-slate-950 leading-snug">
                {titleBn || titleEn}
              </h2>
            )}
            {showEn && titleEn && (printMode === 'en' || hasDistinctBnTitle || !titleBn) && (
              <h3
                className={`${
                  printMode === 'en'
                    ? 'text-xl sm:text-2xl font-black text-slate-950'
                    : 'text-base sm:text-lg font-bold text-slate-800'
                } leading-snug`}
              >
                {titleEn}
              </h3>
            )}
          </div>

          {/* Summary Callout (if provided) */}
          {((showBn && summaryBn) || (showEn && summaryEn)) && (
            <div className="mb-6 p-4 rounded-lg border-l-4 border-emerald-800 bg-emerald-50/45 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                {printMode === 'bn'
                  ? 'সারসংক্ষেপ'
                  : printMode === 'en'
                  ? 'Notice Summary'
                  : 'সারসংক্ষেপ / Summary'}
              </div>
              {showBn && (summaryBn || summaryEn) && (
                <p className="text-sm font-semibold text-slate-900 leading-relaxed whitespace-pre-line">
                  {summaryBn || summaryEn}
                </p>
              )}
              {showEn && summaryEn && (printMode === 'en' || hasDistinctBnSummary || !summaryBn) && (
                <p className="text-sm font-medium text-slate-800 leading-relaxed whitespace-pre-line">
                  {summaryEn}
                </p>
              )}
            </div>
          )}

          {/* Main Official Notice Body */}
          <div className="flex-1 space-y-5 text-[14px] sm:text-[15px] text-slate-900 leading-[1.85]">
            {showBn && (bodyBn || bodyEn) && (
              <div className="whitespace-pre-line font-medium">
                {bodyBn || bodyEn}
              </div>
            )}

            {printMode === 'bilingual' && hasDistinctBnBody && bodyEn && (
              <div className="pt-4 border-t border-dashed border-slate-300 whitespace-pre-line text-[13.5px] text-slate-800 leading-[1.75]">
                {bodyEn}
              </div>
            )}

            {printMode === 'en' && (bodyEn || bodyBn) && (
              <div className="whitespace-pre-line font-medium">
                {bodyEn || bodyBn}
              </div>
            )}
          </div>
        </div>

        {/* Official Signature Block & Physical Notice Footer */}
        <div className="relative z-10 mt-10 pt-6 border-t border-slate-300">
          <div className="grid grid-cols-2 gap-8 sm:gap-16 pt-8 pb-4 text-center">
            <div>
              <div className="border-t border-slate-800 pt-2 mx-auto max-w-[200px]">
                <div className="text-xs font-extrabold text-slate-950">
                  {printMode === 'bn'
                    ? 'সাধারণ সম্পাদক'
                    : printMode === 'en'
                    ? 'General Secretary'
                    : 'সাধারণ সম্পাদক / General Secretary'}
                </div>
                <div className="text-[10px] font-semibold text-slate-600 mt-0.5">
                  {settings.nameBn || settings.name}
                </div>
              </div>
            </div>

            <div>
              <div className="border-t border-slate-800 pt-2 mx-auto max-w-[200px]">
                <div className="text-xs font-extrabold text-slate-950">
                  {printMode === 'bn'
                    ? 'সভাপতি / অনুমোদনকারী'
                    : printMode === 'en'
                    ? 'President / Issuing Authority'
                    : 'সভাপতি / President'}
                </div>
                <div className="text-[10px] font-semibold text-slate-600 mt-0.5">
                  {('issuedBy' in notice && notice.issuedBy) || settings.name || 'Salmikkhang Youth Council'}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-dashed border-slate-300 flex flex-wrap items-center justify-between gap-2 text-[10px] font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-700" />
              <span>
                {printMode === 'bn'
                  ? 'অফিসিয়াল ফিজিক্যাল নোটিশ বোর্ড কপি — সালমিকখাং গ্রাম যুব কমিউনিটি'
                  : 'Official Physical Notice Board Copy — Salmikkhang Village Youth Community'}
              </span>
            </span>
            <span className="font-mono">{refNo}</span>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};
