import type { Request, Response } from 'express';
import { z } from 'zod';
import { AuthRequest } from '../authMiddleware.ts';
import { Collections, cleanDoc, genId, safeId } from '../models/collections.ts';
import { ensureMongo } from '../utils/http.ts';

export const faqInputSchema = z.object({
  id: z.string().max(128).optional(),
  questionBn: z.string().trim().max(300).optional().default(''),
  answerBn: z.string().trim().max(2000).optional().default(''),
  questionEn: z.string().trim().max(300).optional().default(''),
  answerEn: z.string().trim().max(2000).optional().default(''),
  category: z.string().trim().max(40).optional().default(''),
  sortOrder: z.number().int().min(0).max(999).optional().default(0),
  active: z.boolean().optional().default(true),
});

export const DEFAULT_FAQS = [
  {
    id: 'faq_default_1',
    questionBn: 'CarNhomes থেকে গাড়ি, বাইক বা প্রপার্টি কীভাবে কিনব?',
    answerBn:
      'পছন্দের ক্যাটাগরি (Cars, Bikes বা Properties) ঘুরে আপনার বাজেট ও লোকেশন অনুযায়ী লিস্টিং নির্বাচন করুন। বিস্তারিত পেজে গিয়ে সরাসরি বিক্রেতাকে কল বা মেসেজ করতে পারবেন এবং সরাসরি দেখে-শুনে কাগজপত্র যাচাই করে লেনদেন সম্পন্ন করতে পারবেন।',
    questionEn: 'How do I buy a car, bike, or property on CarNhomes?',
    answerEn:
      'Browse Cars, Bikes, or Properties and filter by budget or location. On any listing page you can call or message the verified seller directly, inspect the item in person, verify all documents, and close the deal safely.',
    category: 'Buying',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'faq_default_2',
    questionBn: 'আমি কীভাবে বিক্রেতা (Seller) হিসেবে বিজ্ঞাপন দেব?',
    answerBn:
      'অ্যাকাউন্ট লগইন করে ড্যাশবোর্ড থেকে "বিক্রেতা হতে আবেদন করুন" ফর্মটি পূরণ করুন (ইমেইল ভেরিফিকেশনসহ)। অ্যাডমিন আপনার তথ্য যাচাই করে অনুমোদন দিলেই আপনি বিক্রেতা ড্যাশবোর্ড থেকে গাড়ি, বাইক, প্রপার্টি বা এক্সেসরিজ পোস্ট করতে পারবেন।',
    questionEn: 'How can I become a seller and post an ad?',
    answerEn:
      'Sign in and submit the seller application form from your dashboard (with email verification). Once our admin verifies your details and approves your account, you can publish cars, bikes, properties, or accessories right from your Seller Studio.',
    category: 'Selling',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'faq_default_3',
    questionBn: 'এক্সেসরিজ অর্ডার করলে কত সময়ে ডেলিভারি পাওয়া যাবে?',
    answerBn:
      'ঢাকা সিটির নির্ধারিত এলাকায় (রামপুরা ও আশপাশে) আমরা ৬০ মিনিটে এক্সপ্রেস ডেলিভারি দিয়ে থাকি। ঢাকার অন্যান্য এলাকা ও সারা বাংলাদেশে সাধারণত ২৪ থেকে ৭২ ঘণ্টার মধ্যে কুরিয়ারের মাধ্যমে পৌঁছে দেওয়া হয়।',
    questionEn: 'How fast is accessories delivery?',
    answerEn:
      'We offer 60-minute express delivery in selected Dhaka zones (Rampura and nearby areas). Other areas in Dhaka and nationwide orders are delivered within 24 to 72 hours via reliable courier partners.',
    category: 'Delivery',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'faq_default_4',
    questionBn: 'পেমেন্টের কী কী মাধ্যম চালু আছে?',
    answerBn:
      'ক্যাশ অন ডেলিভারি (COD) ছাড়াও আপনি বিকাশ, নগদ ও রকেটের মাধ্যমে পেমেন্ট করতে পারবেন। অনলাইন পেমেন্টের পর ট্রানজেকশন আইডি দিলে আমাদের টিম যাচাই করে অর্ডার কনফার্ম করে।',
    questionEn: 'Which payment methods are supported?',
    answerEn:
      'In addition to Cash on Delivery (COD), we accept bKash, Nagad, and Rocket. After submitting your transaction ID at checkout, our team verifies the payment and confirms your order promptly.',
    category: 'Payment',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'faq_default_5',
    questionBn: 'সব বিজ্ঞাপন কি যাচাইকৃত (Verified)?',
    answerBn:
      'হ্যাঁ, প্ল্যাটফর্মে কোনো বিজ্ঞাপন লাইভ হওয়ার আগে আমাদের অ্যাডমিন টিম সেটি রিভিউ ও অনুমোদন করে। পাশাপাশি অনুমোদিত বিক্রেতাদের প্রোফাইলে "Verified Seller" ব্যাজ দেখানো হয়, যাতে ক্রেতারা নিশ্চিন্তে যোগাযোগ করতে পারেন।',
    questionEn: 'Are listings and sellers verified on CarNhomes?',
    answerEn:
      'Yes. Every listing goes through admin review before going live on the website. Approved businesses and trusted dealers also display a Verified Seller badge so buyers can connect with confidence.',
    category: 'Trust & Safety',
    sortOrder: 5,
    active: true,
  },
  {
    id: 'faq_default_6',
    questionBn: 'গাড়ি বা প্রপার্টি কেনার আগে কোন বিষয়গুলো যাচাই করা উচিত?',
    answerBn:
      'সর্বদা প্রকাশ্য ও নিরাপদ স্থানে বিক্রেতার সাথে দেখা করুন। গাড়ি বা বাইকের ক্ষেত্রে রেজিস্ট্রেশন পেপার, ট্যাক্স টোকেন, ফিটনেস ও ইঞ্জিন/চেসিস নম্বর মিলিয়ে দেখুন। প্রপার্টির ক্ষেত্রে দলিল, খতিয়ান ও মালিকানা নথি যাচাই না করে অগ্রিম পেমেন্ট করবেন না।',
    questionEn: 'What should I check before buying a vehicle or property?',
    answerEn:
      'Always meet sellers in a safe, public place. For vehicles, check registration papers, tax token, fitness, and engine/chassis numbers. For properties, verify deeds, khatian, and ownership documents thoroughly before making any advance payment.',
    category: 'Trust & Safety',
    sortOrder: 6,
    active: true,
  },
];

export async function listFaqs(req: AuthRequest, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const includeInactive = req.query.all === 'true' && Boolean(req.authUser?.isAdmin);
  const col = Collections.faqs(db);

  // Seed default bilingual FAQs on first fetch if collection is empty
  const totalCount = await col.countDocuments({});
  if (totalCount === 0) {
    const now = new Date();
    await col.insertMany(
      DEFAULT_FAQS.map((item) => ({
        ...item,
        createdAt: now,
        updatedAt: now,
      }))
    );
  }

  const filter = includeInactive ? {} : { active: true };
  const docs = await col
    .find(filter)
    .sort({ sortOrder: 1, createdAt: 1 })
    .limit(100)
    .toArray();
  res.json(docs.map(cleanDoc));
}

export async function createFaq(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const parsed = faqInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid FAQ payload.' });
    return;
  }

  const d = parsed.data;
  if (!d.questionBn && !d.questionEn) {
    res.status(400).json({ error: 'কমপক্ষে বাংলা অথবা ইংরেজি প্রশ্ন লিখুন।' });
    return;
  }
  if (!d.answerBn && !d.answerEn) {
    res.status(400).json({ error: 'কমপক্ষে বাংলা অথবা ইংরেজি উত্তর লিখুন।' });
    return;
  }

  const id = d.id ? safeId(d.id) : genId('faq');
  const now = new Date();
  const payload = {
    id,
    questionBn: d.questionBn,
    answerBn: d.answerBn,
    questionEn: d.questionEn,
    answerEn: d.answerEn,
    category: d.category,
    sortOrder: d.sortOrder,
    active: d.active,
    updatedAt: now,
  };

  await Collections.faqs(db).updateOne(
    { id },
    { $set: payload, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );
  res.status(201).json(payload);
}

export async function updateFaq(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  const parsed = faqInputSchema.safeParse({ ...req.body, id });
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid FAQ payload.' });
    return;
  }

  const d = parsed.data;
  if (!d.questionBn && !d.questionEn) {
    res.status(400).json({ error: 'কমপক্ষে বাংলা অথবা ইংরেজি প্রশ্ন লিখুন।' });
    return;
  }
  if (!d.answerBn && !d.answerEn) {
    res.status(400).json({ error: 'কমপক্ষে বাংলা অথবা ইংরেজি উত্তর লিখুন।' });
    return;
  }

  await Collections.faqs(db).updateOne(
    { id },
    {
      $set: {
        questionBn: d.questionBn,
        answerBn: d.answerBn,
        questionEn: d.questionEn,
        answerEn: d.answerEn,
        category: d.category,
        sortOrder: d.sortOrder,
        active: d.active,
        updatedAt: new Date(),
      },
    }
  );
  res.json({ updated: true });
}

export async function deleteFaq(req: Request, res: Response): Promise<void> {
  const db = ensureMongo(res);
  if (!db) return;

  const id = safeId(req.params.id);
  await Collections.faqs(db).deleteOne({ id });
  res.json({ deleted: true });
}
