import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import mammoth from 'mammoth';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  requireAuth,
  verifyApplicationShareViaFirestore,
  type AuthenticatedRequest,
} from './server/auth.ts';
import {
  analyzeCvWithGemini,
  generateInterviewPrepWithGemini,
  matchJobsWithGemini,
  type JobMatchCandidateProfile,
  type JobMatchTarget,
} from './server/gemini.ts';

const PORT = 3000;
const VAULT_ROOT = path.resolve(process.cwd(), '.private_vault');
const BOOTSTRAPPED_ADMIN_EMAIL = 'qaniboi340@gmail.com';

if (!fs.existsSync(VAULT_ROOT)) {
  fs.mkdirSync(VAULT_ROOT, { recursive: true });
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function sanitizeId(input: string): string {
  return input.replace(/[^a-zA-Z0-9_\-]/g, '');
}

function resolveUserVaultPath(uid: string, fileId?: string): string {
  const safeUid = sanitizeId(uid);
  if (!safeUid || safeUid !== uid) {
    throw new Error('Invalid user identifier');
  }
  const userDir = path.resolve(VAULT_ROOT, safeUid);
  if (!userDir.startsWith(VAULT_ROOT + path.sep)) {
    throw new Error('Invalid storage path');
  }
  if (!fileId) {
    return userDir;
  }
  const safeFileId = sanitizeId(fileId);
  if (!safeFileId || safeFileId !== fileId) {
    throw new Error('Invalid file identifier');
  }
  const filePath = path.resolve(userDir, safeFileId);
  if (!filePath.startsWith(userDir + path.sep)) {
    throw new Error('Invalid file path');
  }
  return filePath;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));

  const generalLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 90,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a moment and try again.' },
  });

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'AI rate limit reached. Please wait a minute before retrying.' },
  });

  app.use('/api', generalLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'Refugee Talent Connect',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // Private File Upload (CVs & Credential Documents)
  app.post(
    '/api/files/upload',
    requireAuth,
    upload.single('file'),
    (req: AuthenticatedRequest, res) => {
      try {
        const user = req.user;
        const file = req.file;
        if (!user || !file) {
          res.status(400).json({ error: 'A valid file and authenticated session are required.' });
          return;
        }

        const allowedMimes = new Set([
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/msword',
          'text/plain',
          'image/png',
          'image/jpeg',
        ]);
        const ext = path.extname(file.originalname).toLowerCase();
        const allowedExts = new Set(['.pdf', '.docx', '.doc', '.txt', '.png', '.jpg', '.jpeg']);

        if (!allowedMimes.has(file.mimetype) && !allowedExts.has(ext)) {
          res.status(400).json({
            error: 'Unsupported file format. Allowed formats: PDF, DOCX, TXT, PNG, JPG.',
          });
          return;
        }

        const userDir = resolveUserVaultPath(user.uid);
        if (!fs.existsSync(userDir)) {
          fs.mkdirSync(userDir, { recursive: true });
        }

        const fileId = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
        const targetPath = resolveUserVaultPath(user.uid, fileId);

        fs.writeFileSync(targetPath, file.buffer);
        fs.writeFileSync(
          `${targetPath}.meta.json`,
          JSON.stringify({
            fileId,
            ownerUid: user.uid,
            originalName: file.originalname.slice(0, 180),
            mimeType: file.mimetype,
            sizeBytes: file.size,
            uploadedAt: new Date().toISOString(),
          })
        );

        res.json({
          fileId,
          fileRef: `/api/files/${user.uid}/${fileId}`,
          fileName: file.originalname.slice(0, 180),
          mimeType: file.mimetype,
          sizeBytes: file.size,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to store private file';
        res.status(500).json({ error: message });
      }
    }
  );

  // Private File Download (Owner, Admin, or Verified Consenting Employer only)
  app.get('/api/files/:uid/:fileId', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user;
      const idToken = req.idToken;
      const targetUid = String(req.params.uid || '');
      const fileId = String(req.params.fileId || '');

      if (!user || !idToken) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      let authorized =
        user.uid === targetUid || user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      if (!authorized && typeof req.query.applicationId === 'string') {
        authorized = await verifyApplicationShareViaFirestore(
          idToken,
          req.query.applicationId,
          user.uid,
          targetUid
        );
      }

      if (!authorized) {
        res.status(403).json({
          error: 'Access denied. Private candidate documents require explicit consent.',
        });
        return;
      }

      const filePath = resolveUserVaultPath(targetUid, fileId);
      const metaPath = `${filePath}.meta.json`;
      if (!fs.existsSync(filePath) || !fs.existsSync(metaPath)) {
        res.status(404).json({ error: 'File not found' });
        return;
      }

      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as {
        originalName: string;
        mimeType: string;
      };
      res.setHeader('Content-Type', meta.mimeType || 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${meta.originalName.replace(/["\r\n]/g, '_')}"`
      );
      res.setHeader('Cache-Control', 'private, no-store');
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to retrieve file';
      res.status(500).json({ error: message });
    }
  });

  // Private File Deletion (Owner only)
  app.delete('/api/files/:uid/:fileId', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user;
      const targetUid = String(req.params.uid || '');
      const fileId = String(req.params.fileId || '');

      if (!user || user.uid !== targetUid) {
        res.status(403).json({ error: 'Only the document owner can delete private files.' });
        return;
      }

      const filePath = resolveUserVaultPath(targetUid, fileId);
      const metaPath = `${filePath}.meta.json`;
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      if (fs.existsSync(metaPath)) fs.unlinkSync(metaPath);

      res.json({ deleted: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete file';
      res.status(500).json({ error: message });
    }
  });

  // AI CV Analysis (PDF / DOCX / Text)
  app.post(
    '/api/ai/analyze-cv',
    aiLimiter,
    requireAuth,
    upload.single('file'),
    async (req: AuthenticatedRequest, res) => {
      try {
        const file = req.file;
        const bodyText = typeof req.body?.cvText === 'string' ? req.body.cvText : '';
        const targetRole = typeof req.body?.targetRole === 'string' ? req.body.targetRole : '';

        if (!file && !bodyText.trim()) {
          res.status(400).json({ error: 'Provide a PDF/DOCX file or CV text to analyze.' });
          return;
        }

        let extractedText = bodyText.trim();
        let pdfBuffer: Buffer | undefined;

        if (file) {
          const ext = path.extname(file.originalname).toLowerCase();
          if (file.mimetype === 'application/pdf' || ext === '.pdf') {
            pdfBuffer = file.buffer;
          } else if (
            file.mimetype ===
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
            ext === '.docx'
          ) {
            const parsed = await mammoth.extractRawText({ buffer: file.buffer });
            extractedText = `${parsed.value}\n${extractedText}`.trim();
          } else if (file.mimetype === 'text/plain' || ext === '.txt') {
            extractedText = `${file.buffer.toString('utf-8')}\n${extractedText}`.trim();
          } else {
            res.status(400).json({
              error: 'Unsupported CV format for AI analysis. Please upload PDF, DOCX, or TXT.',
            });
            return;
          }
        }

        const analysis = await analyzeCvWithGemini({
          cvText: extractedText || undefined,
          fileBuffer: pdfBuffer,
          mimeType: pdfBuffer ? 'application/pdf' : undefined,
          targetRole: targetRole || undefined,
        });

        res.json({
          analysis,
          provenance: 'ai_extracted',
          disclaimer:
            'AI-extracted insights require your review before saving to your profile. Never save inaccurate items.',
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'CV analysis failed';
        res.status(500).json({ error: message });
      }
    }
  );

  // AI Intelligent Job Matching
  app.post('/api/ai/match-jobs', aiLimiter, requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const candidate = req.body?.candidate as JobMatchCandidateProfile | undefined;
      const jobs = req.body?.jobs as JobMatchTarget[] | undefined;

      if (!candidate || !Array.isArray(jobs)) {
        res.status(400).json({ error: 'Candidate profile and jobs list are required.' });
        return;
      }

      const matches = await matchJobsWithGemini(candidate, jobs);
      res.json({ matches });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Job matching failed';
      res.status(500).json({ error: message });
    }
  });

  // AI Interview Preparation Coach
  app.post(
    '/api/ai/interview-prep',
    aiLimiter,
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      try {
        const jobTitle = String(req.body?.jobTitle || '');
        const jobDescription = String(req.body?.jobDescription || '');
        const candidateSummary = String(req.body?.candidateSummary || '');
        const skills = Array.isArray(req.body?.skills) ? (req.body.skills as string[]) : [];

        if (!jobTitle || !jobDescription) {
          res.status(400).json({ error: 'Job title and description are required.' });
          return;
        }

        const prep = await generateInterviewPrepWithGemini({
          jobTitle,
          jobDescription,
          candidateSummary,
          skills,
        });
        res.json({ prep });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Interview prep failed';
        res.status(500).json({ error: message });
      }
    }
  );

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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Refugee Talent Connect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
