import React, { useCallback, useEffect, useState } from 'react';
import { Edit3, Eye, EyeOff, Plus, Search, Trash2, X } from 'lucide-react';
import { deleteFaq, fetchFaqs, saveFaq } from '../lib/api';
import { FaqRecord } from '../types/marketplace';
import { parseFirestoreError } from '../lib/validation';

interface AdminFaqManagerProps {
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const FAQ_CATEGORIES = [
  { value: 'Buying', label: 'কেনাকাটা (Buying)' },
  { value: 'Selling', label: 'বিক্রি (Selling)' },
  { value: 'Delivery', label: 'ডেলিভারি (Delivery)' },
  { value: 'Payment', label: 'পেমেন্ট (Payment)' },
  { value: 'Trust & Safety', label: 'নিরাপত্তা (Trust & Safety)' },
  { value: 'General', label: 'সাধারণ (General)' },
];

export const AdminFaqManager: React.FC<AdminFaqManagerProps> = ({ notify }) => {
  const [faqs, setFaqs] = useState<FaqRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionBn, setQuestionBn] = useState('');
  const [answerBn, setAnswerBn] = useState('');
  const [questionEn, setQuestionEn] = useState('');
  const [answerEn, setAnswerEn] = useState('');
  const [category, setCategory] = useState('General');
  const [sortOrder, setSortOrder] = useState('1');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadFaqs = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchFaqs(true);
      setFaqs(list);
      if (!editingId) setSortOrder(String(list.length + 1));
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [editingId, notify]);

  useEffect(() => {
    void loadFaqs();
  }, [loadFaqs]);

  const resetForm = () => {
    setEditingId(null);
    setQuestionBn('');
    setAnswerBn('');
    setQuestionEn('');
    setAnswerEn('');
    setCategory('General');
    setSortOrder(String(faqs.length + 1));
    setActive(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionBn.trim() && !questionEn.trim()) {
      notify('কমপক্ষে বাংলা অথবা ইংরেজি প্রশ্ন লিখুন।', 'error');
      return;
    }
    if (!answerBn.trim() && !answerEn.trim()) {
      notify('কমপক্ষে বাংলা অথবা ইংরেজি উত্তর লিখুন।', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveFaq({
        id: editingId || undefined,
        questionBn: questionBn.trim(),
        answerBn: answerBn.trim(),
        questionEn: questionEn.trim(),
        answerEn: answerEn.trim(),
        category,
        sortOrder: Math.max(0, Number(sortOrder) || 0),
        active,
      });
      notify(editingId ? 'FAQ সফলভাবে আপডেট হয়েছে।' : 'নতুন FAQ যুক্ত হয়েছে।', 'success');
      resetForm();
      await loadFaqs();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (faq: FaqRecord) => {
    setEditingId(faq.id);
    setQuestionBn(faq.questionBn || '');
    setAnswerBn(faq.answerBn || '');
    setQuestionEn(faq.questionEn || '');
    setAnswerEn(faq.answerEn || '');
    setCategory(faq.category || 'General');
    setSortOrder(String(faq.sortOrder ?? 1));
    setActive(faq.active);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleActive = async (faq: FaqRecord) => {
    try {
      await saveFaq({
        id: faq.id,
        questionBn: faq.questionBn,
        answerBn: faq.answerBn,
        questionEn: faq.questionEn,
        answerEn: faq.answerEn,
        category: faq.category,
        sortOrder: faq.sortOrder,
        active: !faq.active,
      });
      notify(!faq.active ? 'FAQ প্রকাশ করা হয়েছে।' : 'FAQ লুকানো হয়েছে।', 'info');
      await loadFaqs();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteFaq(id);
      notify('FAQ মুছে ফেলা হয়েছে।', 'info');
      if (editingId === id) resetForm();
      await loadFaqs();
    } catch (err) {
      notify(parseFirestoreError(err), 'error');
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = faqs.filter((f) => {
    if (!q) return true;
    return [f.questionBn, f.answerBn, f.questionEn, f.answerEn, f.category]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? 'FAQ সম্পাদনা করুন' : 'নতুন FAQ (প্রশ্ন ও উত্তর) যোগ করুন'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              বাংলা ও ইংরেজি দুটো ভাষাতেই লিখুন—হোম পেজে ইউজার ভাষা সুইচ করে দেখতে পারবেন।
            </p>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              বাতিল
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Bangla column */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0f7640]">বাংলা (Bangla)</p>
            <input
              type="text"
              value={questionBn}
              onChange={(e) => setQuestionBn(e.target.value)}
              placeholder="প্রশ্ন (বাংলায় লিখুন)..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
            <textarea
              rows={3}
              value={answerBn}
              onChange={(e) => setAnswerBn(e.target.value)}
              placeholder="উত্তর (বাংলায় লিখুন)..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>

          {/* English column */}
          <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">English</p>
            <input
              type="text"
              value={questionEn}
              onChange={(e) => setQuestionEn(e.target.value)}
              placeholder="Question (in English)..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
            <textarea
              rows={3}
              value={answerEn}
              onChange={(e) => setAnswerEn(e.target.value)}
              placeholder="Answer (in English)..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700"
            >
              {FAQ_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="inline-flex items-center gap-1.5 text-xs text-slate-600">
              <span>ক্রম:</span>
              <input
                type="number"
                min={0}
                max={999}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-16 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs tabular-nums"
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              হোম পেজে দেখান
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0f7640] hover:bg-[#0c5e33] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'সংরক্ষণ হচ্ছে...' : editingId ? 'আপডেট করুন' : 'FAQ যোগ করুন'}
          </button>
        </div>
      </form>

      {/* Search & List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">সব FAQ ({filtered.length})</h3>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="FAQ খুঁজুন..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#0f7640]/30"
            />
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">FAQ লোড হচ্ছে...</p>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            কোনো FAQ পাওয়া যায়নি।
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200 overflow-hidden">
            {filtered.map((faq) => (
              <div key={faq.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="min-w-0 space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold tabular-nums text-slate-400">
                      #{faq.sortOrder}
                    </span>
                    {faq.category && (
                      <span className="text-[10.5px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        {faq.category}
                      </span>
                    )}
                    <span
                      className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full ${
                        faq.active ? 'bg-emerald-50 text-[#0f7640]' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {faq.active ? 'প্রকাশিত' : 'লুকানো'}
                    </span>
                  </div>
                  {(faq.questionBn || faq.answerBn) && (
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{faq.questionBn}</p>
                      <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{faq.answerBn}</p>
                    </div>
                  )}
                  {(faq.questionEn || faq.answerEn) && (
                    <div className="pt-1 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-700">{faq.questionEn}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{faq.answerEn}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggleActive(faq)}
                    title={faq.active ? 'লুকান' : 'প্রকাশ করুন'}
                    className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    {faq.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(faq)}
                    title="সম্পাদনা করুন"
                    className="p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-[#edf8f1] hover:text-[#0f7640] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(faq.id)}
                    title="মুছে ফেলুন"
                    className="p-2 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
