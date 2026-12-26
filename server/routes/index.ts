import { Router } from 'express';
import systemRoutes from './system.routes.ts';
import authRoutes from './auth.routes.ts';
import settingsRoutes from './settings.routes.ts';
import uploadRoutes from './upload.routes.ts';
import categoryRoutes from './category.routes.ts';
import listingRoutes from './listing.routes.ts';
import accessoryRoutes from './accessory.routes.ts';
import orderRoutes from './order.routes.ts';
import wishlistRoutes from './wishlist.routes.ts';
import reviewRoutes from './review.routes.ts';
import inquiryRoutes from './inquiry.routes.ts';
import userRoutes from './user.routes.ts';
import videoRoutes from './video.routes.ts';
import mediaRoutes from './media.routes.ts';
import faqRoutes from './faq.routes.ts';

const apiRouter = Router();

apiRouter.use('/', systemRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/settings', settingsRoutes);
apiRouter.use('/uploads', uploadRoutes);
apiRouter.use('/upload', uploadRoutes);
apiRouter.use('/categories', categoryRoutes);
apiRouter.use('/listings', listingRoutes);
apiRouter.use('/accessories', accessoryRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/wishlists', wishlistRoutes);
apiRouter.use('/reviews', reviewRoutes);
apiRouter.use('/inquiries', inquiryRoutes);
apiRouter.use('/', userRoutes);
apiRouter.use('/videos', videoRoutes);
apiRouter.use('/media', mediaRoutes);
apiRouter.use('/faqs', faqRoutes);

export default apiRouter;
