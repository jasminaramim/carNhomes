import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Star, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitReview, updateOwnReview } from '../lib/firestoreApi';
import { isValidHttpOrAssetUrl, parseFirestoreError, reviewSchema } from '../lib/validation';
import { ReviewRecord } from '../types/marketplace';

interface ReviewModalProps {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  editingReview?: ReviewRecord | null;
}

export const ReviewModal: React.FC<ReviewModalProps> = ({
  open,
  onClose,
  onSubmitted,
  editingReview = null,
}) => {
  const { user, profile, notify, navigate } = useApp();
  const [authorName, setAuthorName] = useState(profile?.displayName || user?.displayName || '');
  const [rating, setRating] = useState(5);
  const [itemContext, setItemContext] = useState('');
  const [location, setLocation] = useState(profile?.city || 'ঢাকা');
  const [comment, setComment] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingReview) {
      setAuthorName(editingReview.authorName || '');
      setRating(editingReview.rating || 5);
      setItemContext(editingReview.itemContext || '');
      setLocation(editingReview.location || 'ঢাকা');
      setComment(editingReview.comment || '');
      setPhotoUrl(editingReview.photoUrl || '');
    } else {
      setAuthorName(profile?.displayName || user?.displayName || '');
      setRating(5);
      setItemContext('');
      setLocation(profile?.city || 'ঢাকা');
      setComment('');
      setPhotoUrl('');
    }
  }, [editingReview, open, profile, user]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      notify('রিভিউ দিতে অনুগ্রহ করে আগে লগইন করুন।', 'info');
      onClose();
      navigate('/auth');
      return;
    }
    const cleanPhoto = photoUrl.trim();
    if (cleanPhoto && !isValidHttpOrAssetUrl(cleanPhoto)) {
      notify('অনুগ্রহ করে একটি বৈধ ছবির লিংক (https://...) দিন।', 'error');
      return;
    }
    const parsed = reviewSchema.safeParse({
      authorName,
      rating,
      itemContext,
      location,
      comment,
      photoUrl: cleanPhoto,
    });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'অনুগ্রহ করে সঠিক রিভিউ লিখুন।', 'error');
      return;
    }
    setSubmitting(true);
    try {
      if (editingReview) {
        await updateOwnReview(editingReview.id, parsed.data);
        notify('আপনার রিভিউটি আপডেট হয়েছে।', 'success');
      } else {
        await submitReview({
          userId: user.uid,
          authorPhoto: user.photoURL || profile?.photoURL || '',
          ...parsed.data,
        });
        notify('ধন্যবাদ! আপনার রিভিউটি প্রকাশিত হয়েছে।', 'success');
      }
      onSubmitted();
      onClose();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-slate-200 shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingReview ? 'রিভিউ সম্পাদনা করুন' : 'রিভিউ লিখুন'}
          </h2>
          <button onClick={onClose} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">রেটিং দিন</label>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button key={star} type="button" onClick={() => setRating(star)} className="p-1 cursor-pointer" aria-label={`${star} স্টার`}>
                  <Star className={`w-6 h-6 ${star <= rating ? 'fill-[#e58524] text-[#e58524]' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">আপনার নাম *</label>
            <input type="text" required value={authorName} onChange={(e) => setAuthorName(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">কী কিনেছেন/বিক্রি করেছেন</label>
              <input type="text" value={itemContext} onChange={(e) => setItemContext(e.target.value)} placeholder="যেমন: Toyota Sedan" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">এলাকা</label>
              <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="ঢাকা" className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">আপনার মতামত *</label>
            <textarea required rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="CarNhomes সম্পর্কে আপনার অভিজ্ঞতা লিখুন..." className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1 flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
              ছবির লিংক (ঐচ্ছিক)
            </label>
            <input
              type="url"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm"
            />
            {photoUrl.trim() && isValidHttpOrAssetUrl(photoUrl.trim()) && (
              <div className="mt-2 rounded-lg overflow-hidden border border-slate-200 h-28 bg-slate-50">
                <img src={photoUrl.trim()} alt="রিভিউ প্রিভিউ" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
          <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-lg bg-[#e58524] text-white text-sm font-semibold hover:bg-[#cf7215] disabled:opacity-60 cursor-pointer">
            {submitting ? 'সংরক্ষণ হচ্ছে...' : editingReview ? 'রিভিউ আপডেট করুন' : 'রিভিউ জমা দিন'}
          </button>
        </form>
      </div>
    </div>
  );
};
