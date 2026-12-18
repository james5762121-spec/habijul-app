import React, {useEffect, useRef, useState} from 'react';
import {
  Camera,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import {AppState, ChatMessage} from '../types';
import {buildAIContextSummary} from '../store/storage';
import {formatBnTime, generateId, toBnDigits} from '../utils/format';

interface AiTabProps {
  state: AppState;
  isOnline: boolean;
  onUpdateState: (updater: (prev: AppState) => AppState) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: Event & {error?: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STARTER_PROMPTS = [
  'আমার কাছে এখন কত টাকা আছে?',
  'কোন গেরস্তের কাছে কত পাবো?',
  'ধানের পাতা হলুদ ও দাগ পড়েছে, কী ওষুধ দেবো?',
  'মরিচ গাছের পাতা কোঁকড়ানো রোগের প্রতিকার কী?',
];

async function compressImageToBase64(
  file: File
): Promise<{dataUrl: string; mimeType: string}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ছবি প্রসেস করা যায়নি'));
      img.onload = () => {
        const maxDim = 1024;
        let {width, height} = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({dataUrl: String(reader.result), mimeType: file.type || 'image/jpeg'});
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve({dataUrl: compressedUrl, mimeType: 'image/jpeg'});
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AiTab: React.FC<AiTabProps> = ({state, isOnline, onUpdateState}) => {
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    dataUrl: string;
    mimeType: string;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [state.chatHistory.length, isLoading]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorBanner(null);
    try {
      const processed = await compressImageToBase64(file);
      setPendingImage(processed);
    } catch {
      setErrorBanner('ছবি লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে অন্য ছবি দিন।');
    }
  };

  const toggleVoiceInput = () => {
    setErrorBanner(null);
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setErrorBanner(
        'আপনার ব্রাউজারে বাংলা ভয়েস ইনপুট সমর্থন করছে না। অনুগ্রহ করে টাইপ করে লিখুন।'
      );
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'bn-BD';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0]?.transcript ?? '';
        }
        setInputText(transcript);
      };

      rec.onerror = () => {
        setIsListening(false);
        setErrorBanner('ভয়েস শুনতে সমস্যা হয়েছে। মাইক্রোফোন অনুমতি পরীক্ষা করুন।');
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
      setErrorBanner('ভয়েস রেকগনিশন চালু করা যায়নি।');
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const textToSend = (overrideText ?? inputText).trim();
    const imageToSend = pendingImage;

    if (!textToSend && !imageToSend) return;
    if (isLoading) return;

    if (!isOnline) {
      setErrorBanner('আপনি এখন অফলাইনে আছেন। কৃষি মেন্টর AI ব্যবহার করতে ইন্টারনেট সংযোগ দিন।');
      return;
    }

    setErrorBanner(null);

    const userMsg: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      text: textToSend || 'ফসলের ছবিটি দেখে রোগ ও করণীয় বলুন।',
      imagePreview: imageToSend?.dataUrl,
      timestamp: new Date().toISOString(),
    };

    onUpdateState((prev) => ({
      ...prev,
      chatHistory: [...prev.chatHistory, userMsg],
    }));

    if (!overrideText) setInputText('');
    setPendingImage(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/krishi-mentor', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: userMsg.text,
          imageBase64: imageToSend?.dataUrl,
          imageMimeType: imageToSend?.mimeType,
          models: [
            state.settings.primaryModel,
            state.settings.fallbackModel2,
            state.settings.fallbackModel3,
          ],
          contextSummary: buildAIContextSummary(state),
          history: state.chatHistory.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });

      const data = (await response.json()) as {
        text?: string;
        modelUsed?: string;
        attemptedModels?: Array<{model: string; error: string}>;
        error?: string;
      };

      if (!response.ok || !data.text) {
        throw new Error(data.error || 'এআই উত্তর পাওয়া যায়নি।');
      }

      const aiMsg: ChatMessage = {
        id: generateId('msg'),
        role: 'assistant',
        text: data.text,
        modelUsed: data.modelUsed,
        fallbackCount: Array.isArray(data.attemptedModels) ? data.attemptedModels.length : 0,
        timestamp: new Date().toISOString(),
      };

      onUpdateState((prev) => ({
        ...prev,
        chatHistory: [...prev.chatHistory, aiMsg],
      }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'সংযোগ ব্যর্থ হয়েছে।';
      setErrorBanner(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const clearChat = () => {
    onUpdateState((prev) => ({
      ...prev,
      chatHistory: [],
    }));
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-148px)] lg:h-[calc(100dvh-110px)] rounded-2xl bg-white border border-slate-200 overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-slate-900 truncate">কৃষি মেন্টর AI</h2>
          <p className="text-xs text-slate-500 truncate">
            ফসল রোগ নির্ণয় ও আপনার নগদ/গেরস্ত হিসাব সহকারী · {state.settings.primaryModel}
          </p>
        </div>
        {state.chatHistory.length > 0 && (
          <button
            type="button"
            onClick={clearChat}
            className="min-h-[40px] inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>মুছুন</span>
          </button>
        )}
      </div>

      {/* Chat Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {state.chatHistory.length === 0 ? (
          <div className="py-4 space-y-4">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 p-4 space-y-2">
              <p className="text-sm font-bold text-emerald-900">
                আসসালামু আলাইকুম! আমি আপনার কৃষি মেন্টর।
              </p>
              <p className="text-xs text-emerald-800 leading-relaxed">
                আক্রান্ত ফসল বা পাতার ছবি তুলে পাঠান, অথবা বাংলায় মুখে বলে বা লিখে আপনার গেরস্ত,
                কর্মী ও নগদ টাকার হিসাব জানতে চান।
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500">দ্রুত জিজ্ঞাসা করুন:</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="min-h-[44px] text-left rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-emerald-50 hover:border-emerald-300 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          state.chatHistory.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[88%] sm:max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-emerald-700 text-white rounded-br-xs'
                    : 'bg-slate-100 text-slate-900 rounded-bl-xs'
                }`}
              >
                {msg.imagePreview && (
                  <img
                    src={msg.imagePreview}
                    alt="ফসলের ছবি"
                    referrerPolicy="no-referrer"
                    className="mb-2 max-h-56 w-auto rounded-xl object-cover border border-white/20"
                  />
                )}
                <span>{msg.text}</span>
              </div>

              <div className="mt-1 px-1 text-[11px] text-slate-400">
                {formatBnTime(msg.timestamp)}
                {msg.role === 'assistant' && msg.modelUsed && (
                  <span>
                    {' '}
                    · মডেল: {msg.modelUsed}
                    {msg.fallbackCount && msg.fallbackCount > 0
                      ? ` (${toBnDigits(msg.fallbackCount)} ধাপ ফ্যালব্যাক)`
                      : ''}
                  </span>
                )}
              </div>
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 bg-emerald-50 w-fit rounded-xl px-3 py-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>বিশ্লেষণ করছি...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Error & Image Preview Strip */}
      {errorBanner && (
        <div className="mx-3 mb-2 rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 flex items-center justify-between gap-2">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="text-rose-600 hover:text-rose-800 p-1"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {pendingImage && (
        <div className="mx-3 mb-2 flex items-center gap-3 rounded-xl bg-slate-50 border border-slate-200 p-2">
          <img
            src={pendingImage.dataUrl}
            alt="নির্বাচিত ছবি"
            referrerPolicy="no-referrer"
            className="h-12 w-12 rounded-lg object-cover shrink-0"
          />
          <p className="text-xs text-slate-600 flex-1 truncate">ছবি যুক্ত হয়েছে — প্রশ্ন লিখে পাঠান</p>
          <button
            type="button"
            onClick={() => setPendingImage(null)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200"
            aria-label="ছবি সরান"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Hidden File Inputs */}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleImagePick}
        className="hidden"
      />
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleImagePick}
        className="hidden"
      />

      {/* Multimodal Input Toolbar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-1.5"
      >
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
          title="ক্যামেরা দিয়ে ছবি তুলুন"
          aria-label="ক্যামেরা দিয়ে ছবি তুলুন"
        >
          <Camera className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => galleryInputRef.current?.click()}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 shrink-0"
          title="গ্যালারি থেকে ছবি দিন"
          aria-label="গ্যালারি থেকে ছবি দিন"
        >
          <ImageIcon className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={toggleVoiceInput}
          className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl shrink-0 transition-colors ${
            isListening
              ? 'bg-rose-600 text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
          title="বাংলায় ভয়েস দিন"
          aria-label="বাংলায় ভয়েস দিন"
        >
          {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={isListening ? 'শুনছি... বাংলায় বলুন' : 'বাংলায় প্রশ্ন লিখুন...'}
          className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
        />

        <button
          type="submit"
          disabled={isLoading || (!inputText.trim() && !pendingImage)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-40 shrink-0 transition-colors"
          aria-label="পাঠান"
        >
          <Send className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
};
