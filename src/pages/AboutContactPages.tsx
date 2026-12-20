import React, { useState } from 'react';
import { BadgeCheck, Mail, MapPin, MessageCircle, Phone, Send, ShieldCheck } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { submitInquiry } from '../lib/firestoreApi';
import { buildWhatsappUrl, DEFAULT_OFFICE_ADDRESS, inquirySchema, parseFirestoreError } from '../lib/validation';

export const PrivacyPolicyPage: React.FC = () => {
  const { navigate, settings } = useApp();
  const sections = [
    {
      title: '১. আমরা কী তথ্য সংগ্রহ করি',
      body: 'আপনি যখন CarNhomes-এ অ্যাকাউন্ট তৈরি করেন, বিজ্ঞাপন পোস্ট করেন, অর্ডার করেন বা যোগাযোগ করেন, তখন আমরা আপনার নাম, ইমেইল ঠিকানা, ফোন/হোয়াটসঅ্যাপ নম্বর, ডেলিভারি ঠিকানা এবং বিজ্ঞাপনের বিবরণ ও ছবি সংগ্রহ করি।',
    },
    {
      title: '২. তথ্য কীভাবে ব্যবহার করা হয়',
      body: 'আপনার তথ্য শুধুমাত্র অ্যাকাউন্ট পরিচালনা, বিজ্ঞাপন যাচাই ও প্রকাশ, এক্সেসরিজ অর্ডার প্রক্রিয়াকরণ, ক্রেতা-বিক্রেতার মধ্যে যোগাযোগ সহজ করা এবং গ্রাহক সহায়তা প্রদানের কাজে ব্যবহৃত হয়।',
    },
    {
      title: '৩. তথ্যের নিরাপত্তা ও সংরক্ষণ',
      body: 'আপনার পাসওয়ার্ড কখনো সাধারণ টেক্সট হিসেবে সংরক্ষণ করা হয় না—তা নিরাপদ হ্যাশিং (scrypt) পদ্ধতিতে সংরক্ষিত থাকে। বিজ্ঞাপন, অর্ডার, প্রোফাইল ও আপলোড করা ছবিসমূহ নিরাপদ MongoDB ডেটাবেসে রাখা হয় এবং শুধুমাত্র অনুমোদিত অ্যাডমিন তা পরিচালনা করতে পারেন।',
    },
    {
      title: '৪. কুকি ও লোকাল স্টোরেজ',
      body: 'আপনার লগইন সেশন, শপিং কার্ট, পছন্দের এলাকা এবং উইশলিস্ট দ্রুত লোড করার জন্য ব্রাউজারের Local Storage ব্যবহার করা হয়। আপনি যেকোনো সময় লগআউট করে বা ব্রাউজার ডেটা পরিষ্কার করে এগুলো মুছে ফেলতে পারবেন।',
    },
    {
      title: '৫. তৃতীয় পক্ষের লিংক ও WhatsApp',
      body: 'বিজ্ঞাপনের "যোগাযোগ করুন" বাটনে ক্লিক করলে সরাসরি WhatsApp (wa.me)-এ নিয়ে যাওয়া হয়। WhatsApp বা অন্যান্য বাহ্যিক ওয়েবসাইটের নিজস্ব গোপনীয়তা নীতিমালা প্রযোজ্য হবে। আমরা আপনার ব্যক্তিগত তথ্য কোনো তৃতীয় পক্ষের কাছে বিক্রি করি না।',
    },
    {
      title: '৬. আপনার অধিকার',
      body: 'আপনি যেকোনো সময় আপনার অ্যাকাউন্টের তথ্য আপডেট করতে, বিজ্ঞাপন মুছে ফেলতে অথবা আপনার ব্যক্তিগত ডেটা অপসারণের অনুরোধ করতে পারেন। এ বিষয়ে আমাদের সাথে যোগাযোগ করলে দ্রুত সহায়তা করা হবে।',
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#edf8f1] text-[#0f7640] text-xs font-semibold mb-3">
          <ShieldCheck className="w-4 h-4" />
          প্রাইভেসি পলিসি
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-slate-900">
          গোপনীয়তা নীতিমালা (Privacy Policy)
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
          CarNhomes-এ আপনার ব্যক্তিগত তথ্যের নিরাপত্তা আমাদের সর্বোচ্চ অগ্রাধিকার। এই নীতিমালায় বর্ণিত আছে আমরা কীভাবে আপনার তথ্য সংগ্রহ, ব্যবহার ও সুরক্ষিত রাখি।
        </p>

        <div className="mt-8 space-y-4">
          {sections.map((sec) => (
            <section
              key={sec.title}
              className="p-5 rounded-xl bg-[#f6f9f7] border border-slate-100"
            >
              <h2 className="text-base sm:text-lg font-semibold text-[#0c2317]">
                {sec.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-8 p-5 rounded-xl border border-[#0f7640]/20 bg-[#edf8f1]/60 space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#0c2317]">
            <BadgeCheck className="w-4 h-4 text-[#0f7640]" />
            যোগাযোগের ঠিকানা
          </div>
          <p className="text-sm text-slate-700">
            {settings.officeAddress || DEFAULT_OFFICE_ADDRESS}
          </p>
          {settings.contactEmail && (
            <p className="text-sm text-slate-700">
              ইমেইল:{' '}
              <a href={`mailto:${settings.contactEmail}`} className="text-[#0f7640] font-medium hover:underline">
                {settings.contactEmail}
              </a>
            </p>
          )}
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            onClick={() => navigate('/')}
            className="px-5 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] cursor-pointer"
          >
            হোমে ফিরে যান
          </button>
          <button
            onClick={() => navigate('/contact')}
            className="px-5 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            যোগাযোগ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { settings, user, profile, notify } = useApp();
  const [name, setName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [email, setEmail] = useState(user?.email || '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const waUrl = buildWhatsappUrl(
    settings.whatsappNumber,
    'হ্যালো কারএনহোমস টিম, মার্কেটপ্লেস সম্পর্কে আমার একটি প্রশ্ন আছে।'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = inquirySchema.safeParse({ name, phone, email, message });
    if (!parsed.success) {
      notify(parsed.error.issues[0]?.message || 'অনুগ্রহ করে প্রয়োজনীয় ঘরগুলো পূরণ করুন।', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await submitInquiry({
        senderId: user?.uid,
        recipientId: 'admin',
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email,
        message: parsed.data.message,
      });
      setMessage('');
      notify('আপনার বার্তা পৌঁছেছে! আমাদের টিম শীঘ্রই যোগাযোগ করবে।', 'success');
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
      <div className="mb-8">
        <p className="text-xs font-semibold tracking-wider text-[#0f7640]">সহায়তা কেন্দ্র</p>
        <h1 className="text-3xl font-bold text-slate-900 mt-1">কারএনহোমস-এ যোগাযোগ করুন</h1>
        <p className="text-sm text-slate-500 mt-1">
          যোগাযোগ ফর্ম, ইমেইল অথবা হোয়াটসঅ্যাপের মাধ্যমে আমাদের সাপোর্ট টিমের সাথে কথা বলুন।
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <div className="lg:col-span-5 bg-[#0c2317] text-slate-200 rounded-2xl p-7 space-y-5">
          <h2 className="text-lg font-semibold text-white">অফিস ও যোগাযোগের মাধ্যম</h2>
          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#43b878] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">অফিসের ঠিকানা</p>
                <p className="text-slate-300 mt-0.5">
                  {settings.officeAddress || DEFAULT_OFFICE_ADDRESS}
                </p>
              </div>
            </div>
            {settings.contactEmail && (
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#43b878] shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">ইমেইল</p>
                  <a href={`mailto:${settings.contactEmail}`} className="text-[#7de0a6] hover:underline break-all">
                    {settings.contactEmail}
                  </a>
                </div>
              </div>
            )}
            {settings.contactPhone && (
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#43b878] shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-white">ফোন</p>
                  <a href={`tel:${settings.contactPhone}`} className="text-[#7de0a6] hover:underline tabular-nums">
                    {settings.contactPhone}
                  </a>
                </div>
              </div>
            )}
          </div>

          {waUrl ? (
            <a
              href={waUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-4 w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#149352]"
            >
              <MessageCircle className="w-4 h-4" />
              হোয়াটসঅ্যাপে চ্যাট করুন
            </a>
          ) : (
            <p className="text-xs text-slate-300 border-t border-white/10 pt-4">
              পাশের ফর্মটি পূরণ করে আমাদের সরাসরি বার্তা পাঠান।
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-7 space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">আমাদের বার্তা পাঠান</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">পূর্ণ নাম *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">মোবাইল নম্বর</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ইমেইল</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">বার্তা *</label>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="আপনাকে আজ কীভাবে সাহায্য করতে পারি?"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0f7640] text-white text-sm font-semibold hover:bg-[#0c5e33] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}
          </button>
        </form>
      </div>
    </div>
  );
};
