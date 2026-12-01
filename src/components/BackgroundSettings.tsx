import React, { useState } from 'react';
import { Upload, Trash2, ImagePlus } from 'lucide-react';
import { useCommunity } from '../context/CommunityContext';
import { compressImage, formatFileUploadError } from '../lib/imageUpload';

type Key = 'heroBackground' | 'siteBackground';

interface BackgroundSettingsProps {
  readOnly?: boolean;
}

export const BackgroundSettings: React.FC<BackgroundSettingsProps> = ({ readOnly = false }) => {
  const { t, settings, updateSettings, showToast } = useCommunity();
  const [busy, setBusy] = useState<Key | null>(null);

  const fields: { key: Key; title: string; desc: string }[] = [
    {
      key: 'heroBackground',
      title: t('Home Page Banner Background', 'হোম পেজ ব্যানার ব্যাকগ্রাউন্ড'),
      desc: t('The picture behind the big title at the top of the home page.', 'হোম পেজের উপরের বড় শিরোনামের পেছনের ছবি।'),
    },
    {
      key: 'siteBackground',
      title: t('Whole Website Background', 'পুরো ওয়েবসাইটের ব্যাকগ্রাউন্ড'),
      desc: t('The fixed picture behind every page and section.', 'প্রতিটি পেজ ও সেকশনের পেছনের স্থির ছবি।'),
    },
  ];

  const handleFile = async (key: Key, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || readOnly) return;
    setBusy(key);
    try {
      const dataUrl = await compressImage(file, 1280, 350_000);
      const saved = await updateSettings({ [key]: dataUrl } as any);
      if (saved) {
        showToast(
          t('Uploaded background saved.', 'আপলোড করা ব্যাকগ্রাউন্ড সংরক্ষিত হয়েছে।'),
          'success'
        );
      }
    } catch (err) {
      showToast(
        formatFileUploadError(err, t, 'Could not use this image.', 'ছবিটি ব্যবহার করা যায়নি।'),
        'warning'
      );
    } finally {
      setBusy(null);
    }
  };

  const removePhoto = async (key: Key) => {
    if (readOnly) return;
    setBusy(key);
    try {
      const saved = await updateSettings({ [key]: undefined } as any);
      if (saved) {
        showToast(t('Uploaded photo removed.', 'আপলোড করা ছবিটি মুছে ফেলা হয়েছে।'), 'info');
      }
    } catch (err) {
      showToast(
        formatFileUploadError(err, t, 'Could not remove photo.', 'ছবিটি মুছে ফেলা যায়নি।'),
        'warning'
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
      <div>
        <h3 className="font-extrabold text-base text-slate-950 dark:text-slate-100">
          {t('Website Backgrounds', 'ওয়েবসাইটের ব্যাকগ্রাউন্ড')}
        </h3>
        <p className="text-xs text-slate-800 dark:text-slate-400 mt-0.5">
          {t(
            'Upload your own photo for each background. Uploading a new photo replaces the previous one immediately.',
            'ব্যাকগ্রাউন্ডের জন্য আপনার পছন্দের ছবি আপলোড করুন। নতুন ছবি আপলোড করলে আগেরটি সাথে সাথে পরিবর্তিত হবে।'
          )}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        {fields.map(f => {
          const current = settings[f.key];
          return (
            <div key={f.key} className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-800/40 p-3 space-y-3 min-w-0">
              {current ? (
                <div className="relative">
                  <img
                    key={`${f.key}-custom-${current.slice(-24)}`}
                    src={current}
                    alt={f.title}
                    className="w-full aspect-video object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                  />
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold shadow-xs bg-emerald-700/90 text-white">
                    {t('Uploaded Photo', 'আপলোড করা ছবি')}
                  </span>
                </div>
              ) : (
                <label className={`w-full aspect-video rounded-xl border-2 border-dashed border-emerald-400/50 dark:border-emerald-500/30 bg-emerald-50/40 dark:bg-slate-900/40 flex flex-col items-center justify-center gap-2 text-center p-4 transition-colors ${
                  readOnly ? 'opacity-70 cursor-default' : 'cursor-pointer hover:border-emerald-500 hover:bg-emerald-500/10'
                }`}>
                  <div className="p-2.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
                    <ImagePlus className="w-6 h-6" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {t('Upload Photo', 'ছবি আপলোড করুন')}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {t('No photo uploaded yet', 'এখনো কোনো ছবি আপলোড করা হয়নি')}
                  </div>
                  {!readOnly && (
                    <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif" className="hidden" onChange={e => void handleFile(f.key, e)} disabled={busy !== null} />
                  )}
                </label>
              )}

              <div>
                <div className="font-bold text-xs text-slate-950 dark:text-slate-100">{f.title}</div>
                <div className="text-[11px] text-slate-800 dark:text-slate-400 mt-0.5">{f.desc}</div>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {busy === f.key
                      ? t('Working...', 'অপেক্ষা করুন...')
                      : current
                      ? t('Change photo', 'ছবি পরিবর্তন করুন')
                      : t('Upload photo', 'ছবি আপলোড করুন')}
                    <input type="file" accept="image/*,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif" className="hidden" onChange={e => void handleFile(f.key, e)} disabled={busy !== null} />
                  </label>
                  {current && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void removePhoto(f.key)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-700 dark:text-rose-300 text-xs font-bold rounded-xl cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {t('Remove photo', 'ছবি মুছুন')}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
