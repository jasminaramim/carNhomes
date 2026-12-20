import React, { useState } from 'react';
import { MessageCircle, Send, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitInquiry } from '../lib/firestoreApi';
import { buildWhatsappUrl, inquirySchema, parseFirestoreError } from '../lib/validation';

export const InquiryModal: React.FC = () => {
  const { inquiryTarget, closeInquiryModal, user, profile, settings, notify } = useApp();
  const [name, setName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!inquiryTarget) return null;

  const waUrl = buildWhatsappUrl(
    inquiryTarget.listing?.sellerWhatsapp || settings.whatsappNumber,
    `হ্যালো, আমি CarNhomes-এর "${inquiryTarget.title || 'আপনার বিজ্ঞাপন'}" সম্পর্কে জানতে চাই।`
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = inquirySchema.safeParse({ name, phone, email, message });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'অনুগ্রহ করে সকল প্রয়োজনীয় তথ্য দিন।', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitInquiry({
        senderId: user?.uid,
        recipientId: inquiryTarget.recipientId || 'admin',
        listingId: inquiryTarget.listing?.id,
        listingTitle: inquiryTarget.title || inquiryTarget.listing?.title,
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        message: parsed.data.message,
      });
      notify('আপনার বার্তা বিক্রেতার কাছে পাঠানো হয়েছে।', 'success');
      setMessage('');
      closeInquiryModal();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-black/50" onClick={closeInquiryModal} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">বিক্রেতার সাথে যোগাযোগ</h2>
            {inquiryTarget.title && (
              <p className="text-xs text-slate-500 truncate max-w-[280px]">{inquiryTarget.title}</p>
            )}
          </div>
          <button onClick={closeInquiryModal} aria-label="বন্ধ করুন" className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {waUrl && (
            <a href={waUrl} target="_blank" rel="noreferrer" className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-medium hover:bg-[#0c5e33]">
              <MessageCircle className="w-4 h-4" />
              হোয়াটসঅ্যাপে চ্যাট খুলুন
            </a>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">আপনার নাম *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30" placeholder="পূর্ণ নাম লিখুন" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ফোন নম্বর</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" placeholder="01XXXXXXXXX" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ইমেইল</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" placeholder="you@example.com" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">বার্তা *</label>
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} required rows={3} className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-sm" placeholder="গাড়ি, দাম বা পরিদর্শনের সময় সম্পর্কে জিজ্ঞাসা করুন..." />
          </div>
          <button type="submit" disabled={submitting} className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0c2317] text-white text-sm font-medium hover:bg-[#0f7640] disabled:opacity-60 cursor-pointer">
            <Send className="w-4 h-4" />
            {submitting ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}
          </button>
        </form>
      </div>
    </div>
  );
};
