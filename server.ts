import express, { type Request, type Response, type NextFunction } from 'express';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });

const adminAuth = getAuth(adminApp);

const UPLOAD_ROOT = path.resolve(process.cwd(), 'private_uploads');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const SAFE_STORAGE_KEY_REGEX = /^[a-zA-Z0-9_-]{8,128}\.(pdf|jpg|jpeg|png|docx)$/;

const ALLOWED_MIME_MAP: Record<string, { ext: string; mime: string }> = {
  'application/pdf': { ext: 'pdf', mime: 'application/pdf' },
  'image/jpeg': { ext: 'jpg', mime: 'image/jpeg' },
  'image/png': { ext: 'png', mime: 'image/png' },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    ext: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
};

const EXT_TO_MIME: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

function matchesMagicBytes(buf: Buffer, ext: string): boolean {
  if (buf.length < 8) return false;
  if (ext === 'pdf') {
    return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (ext === 'docx') {
    return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  }
  return false;
}

interface AuthRequest extends Request {
  user?: DecodedIdToken;
  rawToken?: string;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing Bearer token' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Forbidden: Verified email required' });
      return;
    }
    req.user = decoded;
    req.rawToken = token;
    next();
  } catch (err) {
    console.error('Firebase token verification error:', err);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
}

async function getCompanyMemberRole(
  companyId: string,
  uid: string,
  idToken: string,
): Promise<string | null> {
  if (!SAFE_ID_REGEX.test(companyId) || !SAFE_ID_REGEX.test(uid)) {
    return null;
  }
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId,
  )}/databases/${encodeURIComponent(dbId)}/documents/companies/${encodeURIComponent(
    companyId,
  )}/members/${encodeURIComponent(uid)}`;

  const resp = await fetch(url, {
    headers: {
      Authorization: `Bearer ${idToken}`,
    },
  });
  if (!resp.ok) {
    return null;
  }
  const json = (await resp.json()) as {
    fields?: { role?: { stringValue?: string } };
  };
  return json.fields?.role?.stringValue ?? null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^\w.\-\u0600-\u06FF ]+/g, '_').trim();
  return (base || 'evidence').slice(0, 180);
}

async function startServer() {
  await fs.mkdir(UPLOAD_ROOT, { recursive: true });

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post(
    '/api/evidence/upload',
    requireAuth,
    (req, res, next) => {
      upload.single('file')(req, res, (err) => {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({ error: 'File exceeds the 5 MB size limit.' });
            return;
          }
          res.status(400).json({ error: err.message });
          return;
        }
        if (err) {
          res.status(400).json({ error: 'Invalid upload payload.' });
          return;
        }
        next();
      });
    },
    async (req: AuthRequest, res: Response) => {
      try {
        const companyId = typeof req.body?.companyId === 'string' ? req.body.companyId : '';
        const auditId = typeof req.body?.auditId === 'string' ? req.body.auditId : '';
        if (!SAFE_ID_REGEX.test(companyId) || !SAFE_ID_REGEX.test(auditId)) {
          res.status(400).json({ error: 'Invalid company or audit identifier.' });
          return;
        }

        const role = await getCompanyMemberRole(companyId, req.user!.uid, req.rawToken!);
        if (!role || !['admin', 'auditor'].includes(role)) {
          res.status(403).json({ error: 'Forbidden: Only company admins or auditors can upload evidence.' });
          return;
        }

        const file = req.file;
        if (!file || !file.buffer || file.size < 1) {
          res.status(400).json({ error: 'No file provided.' });
          return;
        }

        const allowed = ALLOWED_MIME_MAP[file.mimetype];
        if (!allowed) {
          res.status(415).json({
            error: 'Unsupported file type. Allowed formats: PDF, JPG, PNG, DOCX.',
          });
          return;
        }

        if (!matchesMagicBytes(file.buffer, allowed.ext)) {
          res.status(415).json({
            error: 'File content does not match the declared file format.',
          });
          return;
        }

        const storageKey = `${crypto.randomUUID()}.${allowed.ext}`;
        const companyDir = path.resolve(UPLOAD_ROOT, companyId);
        if (!companyDir.startsWith(UPLOAD_ROOT + path.sep)) {
          res.status(400).json({ error: 'Invalid storage path.' });
          return;
        }
        await fs.mkdir(companyDir, { recursive: true });
        const targetPath = path.resolve(companyDir, storageKey);
        if (!targetPath.startsWith(companyDir + path.sep)) {
          res.status(400).json({ error: 'Invalid storage target.' });
          return;
        }

        await fs.writeFile(targetPath, file.buffer);

        res.status(201).json({
          storageKey,
          fileName: sanitizeFileName(file.originalname),
          mimeType: allowed.mime,
          fileSize: file.size,
        });
      } catch (error) {
        console.error('Evidence upload failed:', error);
        res.status(500).json({ error: 'Failed to store evidence file.' });
      }
    },
  );

  app.get('/api/evidence/file/:companyId/:storageKey', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const companyId = req.params.companyId ?? '';
      const storageKey = req.params.storageKey ?? '';
      if (!SAFE_ID_REGEX.test(companyId) || !SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
        res.status(400).json({ error: 'Invalid evidence path parameters.' });
        return;
      }

      const role = await getCompanyMemberRole(companyId, req.user!.uid, req.rawToken!);
      if (!role) {
        res.status(403).json({ error: 'Forbidden: You do not belong to this company.' });
        return;
      }

      const companyDir = path.resolve(UPLOAD_ROOT, companyId);
      const filePath = path.resolve(companyDir, storageKey);
      if (!companyDir.startsWith(UPLOAD_ROOT + path.sep) || !filePath.startsWith(companyDir + path.sep)) {
        res.status(400).json({ error: 'Invalid file path.' });
        return;
      }

      const fileBuffer = await fs.readFile(filePath).catch(() => null);
      if (!fileBuffer) {
        res.status(404).json({ error: 'Evidence file not found.' });
        return;
      }

      const ext = path.extname(storageKey).slice(1).toLowerCase();
      const mime = EXT_TO_MIME[ext] ?? 'application/octet-stream';
      const downloadMode = req.query.download === '1';
      const requestedName =
        typeof req.query.name === 'string' && req.query.name.trim()
          ? sanitizeFileName(req.query.name)
          : storageKey;

      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(
        'Content-Disposition',
        `${downloadMode ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(requestedName)}`,
      );
      res.send(fileBuffer);
    } catch (error) {
      console.error('Evidence download failed:', error);
      res.status(500).json({ error: 'Failed to retrieve evidence file.' });
    }
  });

  app.delete('/api/evidence/file/:companyId/:storageKey', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const companyId = req.params.companyId ?? '';
      const storageKey = req.params.storageKey ?? '';
      if (!SAFE_ID_REGEX.test(companyId) || !SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
        res.status(400).json({ error: 'Invalid evidence path parameters.' });
        return;
      }

      const role = await getCompanyMemberRole(companyId, req.user!.uid, req.rawToken!);
      if (!role || !['admin', 'auditor'].includes(role)) {
        res.status(403).json({ error: 'Forbidden: Only company admins or auditors can delete evidence.' });
        return;
      }

      const companyDir = path.resolve(UPLOAD_ROOT, companyId);
      const filePath = path.resolve(companyDir, storageKey);
      if (!companyDir.startsWith(UPLOAD_ROOT + path.sep) || !filePath.startsWith(companyDir + path.sep)) {
        res.status(400).json({ error: 'Invalid file path.' });
        return;
      }

      await fs.unlink(filePath).catch(() => undefined);
      res.json({ deleted: true });
    } catch (error) {
      console.error('Evidence deletion failed:', error);
      res.status(500).json({ error: 'Failed to delete evidence file.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
