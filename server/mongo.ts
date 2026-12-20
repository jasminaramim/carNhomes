import { MongoClient, Db } from 'mongodb';
import {
  DEFAULT_OFFICE_ADDRESS,
  SEED_ACCESSORIES,
  SEED_BIKES,
  SEED_CARS,
  SEED_CATEGORIES,
  SEED_INQUIRIES,
  SEED_ORDERS,
  SEED_PROPERTIES,
  SEED_REVIEWS,
  SEED_USERS,
  SEED_VIDEOS,
} from './seedData.ts';

let client: MongoClient | null = null;
let database: Db | null = null;
let lastError: string | null = null;

function sanitizeMongoUri(raw: string): string {
  let trimmed = raw.trim();
  // Strip accidental "MONGODB_URI=" prefix or wrapping quotes
  trimmed = trimmed.replace(/^MONGODB_URI\s*=\s*/i, '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  // Match scheme, then locate the '@hostname' boundary so /, ?, #, or @ inside passwords are preserved
  const schemeMatch = trimmed.match(/^(mongodb(?:\+srv)?:\/\/)([\s\S]+)$/);
  if (schemeMatch) {
    const scheme = schemeMatch[1];
    const rest = schemeMatch[2];
    const hostBoundary = rest.match(/@([a-zA-Z0-9.-]+(?::\d+)?(?:,[a-zA-Z0-9.-]+(?::\d+)?)*)(\/|\?|$)/);

    if (hostBoundary && typeof hostBoundary.index === 'number') {
      const userInfo = rest.slice(0, hostBoundary.index);
      const host = hostBoundary[1].trim();
      const pathStartIdx = hostBoundary.index + 1 + hostBoundary[1].length;
      const pathAndQuery = rest.slice(pathStartIdx);
      const colonIdx = userInfo.indexOf(':');

      if (colonIdx !== -1) {
        let user = userInfo.slice(0, colonIdx).trim();
        let pass = userInfo.slice(colonIdx + 1).trim();
        // Strip accidental template angle brackets from either or both sides
        if (user.startsWith('<') && user.endsWith('>')) user = user.slice(1, -1).trim();
        if (pass.startsWith('<') && pass.endsWith('>')) pass = pass.slice(1, -1).trim();

        const safeEncode = (val: string) => {
          try {
            return encodeURIComponent(decodeURIComponent(val));
          } catch {
            return encodeURIComponent(val);
          }
        };

        let normalizedPath = pathAndQuery;
        if (!normalizedPath || normalizedPath === '/') {
          normalizedPath = '/carnhomes?retryWrites=true&w=majority';
        }
        return `${scheme}${safeEncode(user)}:${safeEncode(pass)}@${host}${normalizedPath}`;
      }
    }
  }

  // Fallback normalization if no userinfo section was matched
  if (trimmed.endsWith('.mongodb.net')) {
    return `${trimmed}/carnhomes?retryWrites=true&w=majority`;
  }
  if (trimmed.endsWith('.mongodb.net/')) {
    return `${trimmed}carnhomes?retryWrites=true&w=majority`;
  }
  return trimmed;
}

export async function connectMongo(): Promise<Db | null> {
  if (database) return database;
  const rawUri = process.env.MONGODB_URI?.trim();
  if (!rawUri) {
    lastError = 'MONGODB_URI secret is not configured.';
    return null;
  }

  try {
    const uri = sanitizeMongoUri(rawUri);
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 10,
    });
    await client.connect();
    const dbName = process.env.MONGODB_DB_NAME?.trim() || 'carnhomes';
    database = client.db(dbName);
    lastError = null;

    // Ensure indexes
    await Promise.all([
      database.collection('listings').createIndex({ category: 1, status: 1, createdAt: -1 }),
      database.collection('listings').createIndex({ ownerId: 1 }),
      database.collection('categories').createIndex({ slug: 1 }, { unique: true }),
      database.collection('accessories').createIndex({ active: 1, featured: -1 }),
      database.collection('videos').createIndex({ active: 1, featured: -1, createdAt: -1 }),
      database.collection('orders').createIndex({ userId: 1, createdAt: -1 }),
      database.collection('wishlists').createIndex({ userId: 1, itemId: 1 }, { unique: true }),
      database.collection('users').createIndex({ uid: 1 }, { unique: true }),
    ]);

    // Auto-seed starter catalog (22 cars + 12 properties + 13 accessories + 10 videos + users + messages + orders)
    const [
      existingCars,
      existingProps,
      existingAcc,
      existingVideos,
      existingCats,
      existingReviews,
      existingUsers,
      existingInquiries,
      existingOrders,
    ] = await Promise.all([
      database.collection('listings').countDocuments({ category: 'cars' }),
      database.collection('listings').countDocuments({ category: 'properties' }),
      database.collection('accessories').countDocuments(),
      database.collection('videos').countDocuments(),
      database.collection('categories').countDocuments(),
      database.collection('reviews').countDocuments(),
      database.collection('users').countDocuments(),
      database.collection('inquiries').countDocuments(),
      database.collection('orders').countDocuments(),
    ]);
    if (
      existingCars < SEED_CARS.length ||
      existingProps < SEED_PROPERTIES.length ||
      existingAcc < SEED_ACCESSORIES.length ||
      existingVideos < SEED_VIDEOS.length ||
      existingCats === 0 ||
      existingReviews === 0 ||
      existingUsers < 5 ||
      existingInquiries === 0 ||
      existingOrders === 0
    ) {
      await seedMongoCatalog('system_seed', 'CarNhomes Official');
    }

    console.log('You successfully connected to MongoDB!');
    return database;
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Unknown error';
    if (/bad auth|authentication failed/i.test(rawMsg)) {
      lastError = 'MongoDB authentication failed — check username and password (no < > brackets) in MONGODB_URI.';
    } else if (/invalid scheme|invalid connection string|cannot parse/i.test(rawMsg)) {
      lastError = 'Invalid MONGODB_URI format — must start with mongodb+srv:// or mongodb://.';
    } else if (/whitelist|allowlist|ssl|tls|enotfound|etimedout|server selection/i.test(rawMsg)) {
      lastError = 'MongoDB Atlas blocked the connection — add 0.0.0.0/0 in Atlas Network Access and retry.';
    } else {
      lastError = 'Failed to connect to MongoDB. Check MONGODB_URI and Atlas IP allowlist.';
    }
    console.error('MongoDB connection failed:', lastError);
    try {
      await client?.close();
    } catch {
      // ignore close error
    }
    client = null;
    database = null;
    return null;
  }
}

export async function connectToMongoDB(): Promise<MongoClient | null> {
  const db = await connectMongo();
  return db ? client : null;
}

export async function disconnectFromMongoDB(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}

export function getDb(): Db | null {
  return database;
}

export function getMongoStatus() {
  const configured = Boolean(process.env.MONGODB_URI?.trim());
  return {
    engine: configured && database ? 'mongodb' : 'firestore_fallback',
    mongoConfigured: configured,
    mongoConnected: Boolean(database),
    message: database
      ? 'Connected to MongoDB Atlas'
      : configured
        ? lastError || 'MongoDB connection unavailable'
        : 'Add MONGODB_URI in Settings -> Secrets to enable MongoDB Atlas.',
  };
}

export async function seedMongoCatalog(ownerUid: string, ownerName: string): Promise<number> {
  const db = await connectMongo();
  if (!db) throw new Error('MongoDB is not connected.');

  const now = new Date();
  let ops = 0;

  // Settings
  await db.collection('settings').updateOne(
    { id: 'marketplace' },
    {
      $setOnInsert: {
        id: 'marketplace',
        officeAddress: DEFAULT_OFFICE_ADDRESS,
        whatsappNumber: '',
        contactEmail: '',
        contactPhone: '',
        facebookUrl: '',
        instagramUrl: '',
        youtubeUrl: '',
        linkedinUrl: '',
        tiktokUrl: '',
        heroAnnouncement: 'Verified listings reviewed by CarNhomes moderators before publishing.',
        updatedAt: now,
      },
    },
    { upsert: true }
  );
  ops += 1;

  // Categories
  for (const cat of SEED_CATEGORIES) {
    await db.collection('categories').updateOne(
      { slug: cat.slug },
      {
        $setOnInsert: {
          id: cat.slug,
          slug: cat.slug,
          name: cat.name,
          section: cat.section,
          description: cat.description,
          active: true,
          sortOrder: cat.sortOrder,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  // 10 Cars + Bikes + Properties
  const allListings = [...SEED_CARS, ...SEED_BIKES, ...SEED_PROPERTIES];
  for (const item of allListings) {
    await db.collection('listings').updateOne(
      { id: item.id },
      {
        $setOnInsert: {
          id: item.id,
          ownerId: ownerUid,
          sellerName: ownerName,
          sellerVerified: true,
          sellerWhatsapp: '',
          category: item.category,
          subCategory: item.subCategory,
          title: item.title,
          brand: item.brand,
          model: item.model,
          year: item.year,
          price: item.price,
          negotiable: item.negotiable,
          location: item.location,
          description: item.description,
          images: item.images,
          specs: item.specs,
          status: 'approved',
          featured: item.featured,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  // Accessories
  for (const acc of SEED_ACCESSORIES) {
    await db.collection('accessories').updateOne(
      { id: acc.id },
      {
        $setOnInsert: {
          ...acc,
          active: true,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  // Reviews
  for (const rev of SEED_REVIEWS) {
    await db.collection('reviews').updateOne(
      { id: rev.id },
      {
        $setOnInsert: {
          ...rev,
          userId: ownerUid,
          status: 'published',
          createdAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  // Users & Public Profiles
  for (const u of SEED_USERS) {
    await db.collection('users').updateOne(
      { uid: u.uid },
      {
        $setOnInsert: {
          uid: u.uid,
          displayName: u.displayName,
          email: u.email,
          phone: u.phone,
          address: u.address,
          city: u.city,
          businessName: u.businessName,
          photoURL: u.photoURL,
          role: u.role,
          status: u.status,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    await db.collection('publicProfiles').updateOne(
      { uid: u.uid },
      {
        $setOnInsert: {
          uid: u.uid,
          displayName: u.displayName,
          businessName: u.businessName,
          location: u.city,
          photoURL: u.photoURL,
          verifiedSeller: u.verifiedSeller,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    ops += 2;
  }

  // Messages / Inquiries
  for (const inq of SEED_INQUIRIES) {
    await db.collection('inquiries').updateOne(
      { id: inq.id },
      {
        $setOnInsert: {
          ...inq,
          createdAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  // Orders
  for (const ord of SEED_ORDERS) {
    await db.collection('orders').updateOne(
      { id: ord.id },
      {
        $setOnInsert: {
          ...ord,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  // Videos (10 dynamic review & walkaround videos)
  for (const vid of SEED_VIDEOS) {
    await db.collection('videos').updateOne(
      { id: vid.id },
      {
        $setOnInsert: {
          ...vid,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    ops += 1;
  }

  return ops;
}
