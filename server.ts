import {GoogleGenAI} from '@google/genai';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_WATERFALL_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
];

const ALLOWED_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-argon',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-pro',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite-preview',
]);

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Timeout after ${ms}ms on ${label}`));
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '15mb'}));

  app.post('/api/krishi-mentor', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          error: 'সার্ভারে Gemini API Key সেট করা নেই। Settings > Secrets থেকে GEMINI_API_KEY যোগ করুন।',
        });
      }

      const {
        message,
        imageBase64,
        imageMimeType,
        models,
        contextSummary,
        history,
      } = req.body as {
        message?: string;
        imageBase64?: string;
        imageMimeType?: string;
        models?: string[];
        contextSummary?: unknown;
        history?: Array<{role: 'user' | 'assistant'; text: string}>;
      };

      const userPrompt = (message ?? '').trim();
      if (!userPrompt && !imageBase64) {
        return res.status(400).json({
          error: 'অনুগ্রহ করে প্রশ্ন লিখুন অথবা ফসলের ছবি দিন।',
        });
      }

      const requestedModels = Array.isArray(models)
        ? models
            .map((m) => (typeof m === 'string' ? m.trim() : ''))
            .filter((m) => m.length > 0 && ALLOWED_MODELS.has(m))
        : [];

      const modelQueue = Array.from(
        new Set([...requestedModels, ...DEFAULT_WATERFALL_MODELS])
      ).slice(0, 3);

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const systemInstruction = [
        'আপনি "কৃষি মেন্টর" — বাংলাদেশের একজন অভিজ্ঞ কৃষি বিশেষজ্ঞ ও হাবিজুলের ব্যক্তিগত হিসাব সহকারী।',
        'উত্তর সবসময় সহজ, প্রাঞ্জল ও প্রাকৃতিক বাংলায় দেবেন।',
        '',
        '১. কৃষি ও ফসল পরামর্শ:',
        '- যদি ব্যবহারকারী ফসল, পাতা, পোকা বা রোগের ছবি দেন বা সমস্যা লেখেন, তাহলে সম্ভাব্য রোগ/পোকার নাম চিহ্নিত করুন।',
        '- বাংলাদেশের কৃষি সম্প্রসারণ অধিদপ্তর ও প্রচলিত বাজারের উপযোগী ছত্রাকনাশক/কীটনাশকের রাসায়নিক গ্রুপ (যেমন: ম্যানকোজেব, কার্বেন্ডাজিম, ইমিডাক্লোপ্রিড, থায়ামেথক্সাম, অ্যাবামেকটিন ইত্যাদি) ও ব্যবহারের মাত্রা (প্রতি লিটার পানিতে কত মিলি/গ্রাম, বিঘা প্রতি পরিমাণ), স্প্রে করার সময় ও সতর্কতা স্পষ্টভাবে বলুন।',
        '- মাটি, সার ও সেচ ব্যবস্থাপনা নিয়েও বাস্তবসম্মত পরামর্শ দিন।',
        '',
        '২. ব্যক্তিগত হিসাব ও গেরস্ত-কর্মী সংক্রান্ত প্রশ্ন:',
        '- নিচে ব্যবহারকারীর বর্তমান লোকাল ডাটার সারসংক্ষেপ JSON দেওয়া হলো।',
        '- ব্যবহারকারী যদি "আমার কাছে এখন কত টাকা আছে?", "কোন গেরস্তের কাছে কত পাবো?", "কোন কর্মীর বকেয়া কত?", বা খরচ/কাজের হিসাব জানতে চান, তাহলে অবশ্যই নিচের JSON ডাটা থেকে নির্ভুলভাবে হিসাব করে টাকা (৳) চিহ্নসহ উত্তর দেবেন।',
        '- হিসাব দেখানোর সময় সংক্ষিপ্ত ও স্পষ্ট ব্যাখ্যা দেবেন (যেমন: গেরস্ত থেকে পাওনা, কর্মীদের বকেয়া, নগদ টাকা)।',
        '',
        'ব্যবহারকারীর বর্তমান হিসাব ডাটা (JSON):',
        JSON.stringify(contextSummary ?? {}, null, 2),
      ].join('\n');

      const recentHistory = Array.isArray(history)
        ? history
            .slice(-6)
            .map((h) => `${h.role === 'user' ? 'ব্যবহারকারী' : 'কৃষি মেন্টর'}: ${h.text}`)
            .join('\n')
        : '';

      const promptParts: Array<{text: string} | {inlineData: {mimeType: string; data: string}}> = [];

      if (imageBase64) {
        const cleanBase64 = imageBase64.includes(',')
          ? imageBase64.split(',')[1]
          : imageBase64;
        promptParts.push({
          inlineData: {
            mimeType: imageMimeType || 'image/jpeg',
            data: cleanBase64,
          },
        });
      }

      const combinedText = recentHistory
        ? `আগের কথোপকথনের সারাংশ:\n${recentHistory}\n\nবর্তমান প্রশ্ন: ${
            userPrompt || 'ছবিটি বিশ্লেষণ করে রোগ, কারণ ও প্রতিকার বাংলায় বলুন।'
          }`
        : userPrompt || 'ছবিটি বিশ্লেষণ করে রোগ, কারণ ও প্রতিকার বাংলায় বলুন।';

      promptParts.push({text: combinedText});

      const attemptedModels: Array<{model: string; error: string}> = [];

      for (const model of modelQueue) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model,
              contents: {parts: promptParts},
              config: {
                systemInstruction,
              },
            }),
            25000,
            model
          );

          const replyText = (response.text ?? '').trim();
          if (!replyText) {
            throw new Error('Empty response from model');
          }

          return res.json({
            text: replyText,
            modelUsed: model,
            attemptedModels,
          });
        } catch (err) {
          const messageText = err instanceof Error ? err.message : String(err);
          attemptedModels.push({model, error: messageText});
        }
      }

      return res.status(502).json({
        error: 'সবগুলো এআই মডেল ব্যস্ত বা অনুপলব্ধ। কিছুক্ষণ পর আবার চেষ্টা করুন।',
        attemptedModels,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unknown error';
      return res.status(500).json({
        error: `সার্ভার ত্রুটি: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Habijul Mentor server running on http://0.0.0.0:${port}`);
  });
}

startServer();
