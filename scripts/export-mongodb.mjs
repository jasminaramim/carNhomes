import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MongoClient, BSON } from 'mongodb';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const exportRoot = path.join(projectRoot, 'mongo-export');

const SKIP_DBS = new Set(['admin', 'local', 'config']);

function sanitizeMongoUri(raw) {
  let trimmed = raw.trim().replace(/^MONGODB_URI\s*=\s*/i, '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  const schemeMatch = trimmed.match(/^(mongodb(?:\+srv)?:\/\/)([\s\S]+)$/);
  if (schemeMatch) {
    const scheme = schemeMatch[1];
    const rest = schemeMatch[2];
    const hostBoundary = rest.match(
      /@([a-zA-Z0-9.-]+(?::\d+)?(?:,[a-zA-Z0-9.-]+(?::\d+)?)*)(\/|\?|$)/
    );
    if (hostBoundary && typeof hostBoundary.index === 'number') {
      const userInfo = rest.slice(0, hostBoundary.index);
      const host = hostBoundary[1].trim();
      const pathStartIdx = hostBoundary.index + 1 + hostBoundary[1].length;
      const pathAndQuery = rest.slice(pathStartIdx);
      const colonIdx = userInfo.indexOf(':');
      if (colonIdx !== -1) {
        let user = userInfo.slice(0, colonIdx).trim();
        let pass = userInfo.slice(colonIdx + 1).trim();
        if (user.startsWith('<') && user.endsWith('>')) user = user.slice(1, -1).trim();
        if (pass.startsWith('<') && pass.endsWith('>')) pass = pass.slice(1, -1).trim();
        const safeEncode = (val) => {
          try {
            return encodeURIComponent(decodeURIComponent(val));
          } catch {
            return encodeURIComponent(val);
          }
        };
        const normalizedPath =
          !pathAndQuery || pathAndQuery === '/'
            ? '/?retryWrites=true&w=majority'
            : pathAndQuery;
        return `${scheme}${safeEncode(user)}:${safeEncode(pass)}@${host}${normalizedPath}`;
      }
    }
  }
  return trimmed;
}

function safeFileName(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function main() {
  const rawUri = process.env.MONGODB_URI?.trim();
  if (!rawUri) {
    console.error('Missing MONGODB_URI in environment (.env).');
    process.exit(1);
  }

  const uri = sanitizeMongoUri(rawUri);
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 5,
  });

  try {
    await client.connect();
    await client.db('admin').command({ ping: 1 });
    console.log('You successfully connected to MongoDB!');

    let dbNames = [];
    try {
      const listResult = await client.db().admin().listDatabases();
      dbNames = listResult.databases
        .map((d) => d.name)
        .filter((name) => !SKIP_DBS.has(name));
    } catch (err) {
      const fallbackDb = process.env.MONGODB_DB_NAME?.trim() || 'carnhomes';
      console.warn(
        `Could not list all databases (${err instanceof Error ? err.message : 'unknown error'}); falling back to "${fallbackDb}".`
      );
      dbNames = [fallbackDb];
    }

    fs.mkdirSync(exportRoot, { recursive: true });

    const manifest = {
      exportedAt: new Date().toISOString(),
      databases: {},
    };

    if (dbNames.length === 0) {
      console.log('No user databases found on this cluster.');
    }

    for (const dbName of dbNames) {
      const db = client.db(dbName);
      const dbDir = path.join(exportRoot, safeFileName(dbName));
      fs.mkdirSync(dbDir, { recursive: true });

      const collections = await db.listCollections().toArray();
      const dbSummary = {
        collections: {},
        totalDocuments: 0,
      };
      const allIndexes = {};

      console.log(`\nDatabase: ${dbName} (${collections.length} collections)`);

      for (const colInfo of collections) {
        if (colInfo.type === 'view') {
          console.log(`  - ${colInfo.name} (view, skipped)`);
          dbSummary.collections[colInfo.name] = { type: 'view', skipped: true };
          continue;
        }
        const col = db.collection(colInfo.name);
        const docs = await col.find({}).toArray();
        const indexes = await col.indexes();
        allIndexes[colInfo.name] = indexes;

        const outPath = path.join(dbDir, `${safeFileName(colInfo.name)}.json`);
        fs.writeFileSync(outPath, BSON.EJSON.stringify(docs, undefined, 2, { relaxed: true }), 'utf-8');

        dbSummary.collections[colInfo.name] = {
          file: path.relative(projectRoot, outPath).replace(/\\/g, '/'),
          count: docs.length,
          indexes: indexes.length,
        };
        dbSummary.totalDocuments += docs.length;
        console.log(`  - ${colInfo.name}: ${docs.length} documents -> ${path.relative(projectRoot, outPath)}`);
      }

      const idxPath = path.join(dbDir, '_indexes.json');
      fs.writeFileSync(idxPath, BSON.EJSON.stringify(allIndexes, undefined, 2, { relaxed: true }), 'utf-8');
      manifest.databases[dbName] = dbSummary;
    }

    const manifestPath = path.join(exportRoot, 'manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf-8');
    console.log(`\nExport complete! Manifest written to ${path.relative(projectRoot, manifestPath)}`);
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? err.code : undefined;
    const msg = err instanceof Error ? err.message : String(err);
    console.error('MongoDB export failed:', code ? `[${code}] ${msg}` : msg);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

main();
