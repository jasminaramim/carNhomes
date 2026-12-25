import { Collections, getActiveDb } from './collections.ts';
import { getConfiguredAdminEmail, hashPassword } from '../localAuth.ts';
import { DEFAULT_OFFICE_ADDRESS } from '../seedData.ts';

export async function ensureAdminAccount(): Promise<void> {
  const db = getActiveDb();
  const adminPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!db || !adminPassword) return;

  const adminEmail = getConfiguredAdminEmail();
  const now = new Date();
  const existing = await Collections.users(db).findOne({ email: adminEmail });

  if (!existing) {
    const uid = 'local_admin_owner';
    await Collections.users(db).insertOne({
      uid,
      displayName: 'CarNhomes Admin',
      email: adminEmail,
      phone: '',
      address: DEFAULT_OFFICE_ADDRESS,
      city: 'Dhaka',
      businessName: 'CarNhomes Official',
      photoURL: '',
      role: 'admin',
      status: 'active',
      passwordHash: hashPassword(adminPassword),
      createdAt: now,
      updatedAt: now,
    });
    await Collections.publicProfiles(db).updateOne(
      { uid },
      {
        $setOnInsert: {
          uid,
          displayName: 'CarNhomes Admin',
          businessName: 'CarNhomes Official',
          location: 'Dhaka',
          photoURL: '',
          verifiedSeller: true,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );
    console.log(`Seeded local admin account for ${adminEmail}`);
  } else if (existing.role !== 'admin' || !existing.passwordHash) {
    await Collections.users(db).updateOne(
      { _id: existing._id },
      {
        $set: {
          role: 'admin',
          status: 'active',
          passwordHash: hashPassword(adminPassword),
          updatedAt: now,
        },
      }
    );
    console.log(`Updated local admin credentials for ${adminEmail}`);
  }
}
