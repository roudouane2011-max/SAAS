import React, { useEffect, useRef, useState } from 'react';
import { Bot, LifeBuoy, Send, Sparkles, X } from 'lucide-react';
import { api } from '../../lib/api';
import { t } from '../../lib/i18n';
import type { Language, SupportCategory } from '../../types';

/**
 * EL GOLEA CLOUD — Phase 8G: Support AI Widget ("اسأل AI")
 * --------------------------------------------------------------------------
 * Floating assistant on every screen: answers from the platform knowledge
 * base (or a configured AI provider — honest `source` labels, never faked),
 * attaches the current screen context, captures on-device errors, and
 * escalates the whole conversation to a human support ticket (Launch Center)
 * when the customer needs the EL GOLEA team.
 */

interface ChatMessage {
  role: 'user' | 'ai' | 'system';
  text: string;
  source?: string;
}

const ERROR_KEY = 'elgolea-last-error';

export const SupportAiWidget: React.FC<{ lang: Language; screen: string }> = ({ lang, screen }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState<SupportCategory>('question');
  const [pendingError, setPendingError] = useState<string | null>(null);
  const [escalated, setEscalated] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, open]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ERROR_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { message?: string };
        if (parsed?.message) setPendingError(String(parsed.message));
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const ensureGreeting = () => {
    if (!messages.length) {
      setMessages([
        {
          role: 'ai',
          text: t(
            lang,
            'أهلاً بك في مساعد EL GOLEA الذكي. اسألني عن أي شيء في البرنامج (العمل دون اتصال، الشعار، الرسوم، طباعة الفواتير...) — أجيب من قاعدة معرفة المنصة، وإن تعذّر عليّ الحل أُحيلك لفريقنا بتذكرة خاصة.',
            'Welcome to the EL GOLEA AI assistant. Ask me anything about the app (offline work, logo, tuition, printing invoices...) — I answer from the platform knowledge base, and escalate you to our team with a private ticket when needed.',
            'Bienvenue dans l\'assistant EL GOLEA. Posez vos questions sur l\'application — je réponds depuis la base de connaissances, ou je transmets à notre équipe.'
          ),
        },
      ]);
    }
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    setEscalated(false);
    setMessages((m) => [...m, { role: 'user', text }]);
    try {
      const ans = await api.askSupportAi(text, lang, { screen, category });
      setMessages((m) => [...m, { role: 'ai', text: ans.answer, source: ans.source }]);
      if (ans.suggestEscalation) {
        setMessages((m) => [
          ...m,
          {
            role: 'system',
            text: t(
              lang,
              'يبدو أن هذا السؤال يحتاج فريق الدعم — اضغط «إرسال للدعم البشري» في الأسفل وستصله محادثتنا كاملة مع سياق الشاشة.',
              'This seems to need our support team — press "Send to human support" below and our conversation goes with the screen context.',
              'Cela semble nécessiter notre équipe support — bouton ci-dessous.'
            ),
          },
        ]);
      }
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: 'system',
          text: t(
            lang,
            'تعذر الاتصال بالمساعد الآن — يمكنك إرسال طلبك مباشرة لفريق الدعم بالزر في الأسفل (سيصلهم وصف المشكل).',
            'Could not reach the assistant right now — you can send your request directly to support with the button below.',
            'Assistant injoignable — envoyez directement via le bouton ci-dessous.'
          ),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const escalate = async () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
    const message = pendingError
      ? `${t(lang, 'خطأ مرصود تلقائياً من الجهاز: ', 'Auto-captured device error: ', 'Erreur détectée automatiquement : ')}${pendingError}${lastUser ? ` — ${lastUser}` : ''}`
      : lastUser || t(lang, 'طلب مساعدة عبر المساعد الذكي', 'Help request via the AI assistant', 'Demande d\'aide via l\'assistant IA');
    setBusy(true);
    try {
      await api.createSupportTicket({
        category,
        message,
        transcript: messages.map((m) => ({ role: m.role, text: m.text })),
        context: {
          screen,
          lang,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 300) : '',
          lastError: pendingError || '',
        },
      });
      setEscalated(true);
      setPendingError(null);
      try {
        localStorage.removeItem(ERROR_KEY);
      } catch {
        /* ignore */
      }
      setMessages((m) => [
        ...m,
        {
          role: 'system',
          text: t(
            lang,
            'تم إرسال طلبك لفريق EL GOLEA بنجاح ✓ يمكنك متابعة حالته في «مركز الإطلاق» قسم تذاكر الدعم.',
            'Your request reached the EL GOLEA team ✓ Track its status in the Launch Center support tickets.',
            'Votre demande a été envoyée à l\'équipe EL GOLEA ✓ Suivi dans le Centre de Lancement.'
          ),
        },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: 'system',
          text: t(lang, 'تعذر الإرسال الآن — تحقق من الاتصال وحاول مجدداً.', 'Sending failed — check your connection and retry.', 'Échec de l\'envoi — réessayez.'),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const sourceLabel = (source?: string) =>
    source === 'ai_provider'
      ? t(lang, 'ذكاء اصطناعي', 'AI provider', 'IA')
      : source === 'knowledge_base'
        ? t(lang, 'قاعدة معرفة المنصة', 'Platform knowledge base', 'Base de connaissances')
        : '';

  const categoryChip = (value: SupportCategory, label: string) => (
    <button
      type="button"
      onClick={() => setCategory(value)}
      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
        category === value
          ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
          : 'text-[var(--text-secondary)] border-[var(--border-subtle)] hover:opacity-80'
      }`}
    >
      {label}
    </button>
  );

  return (
    <>
      {/* Floating launcher */}
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          ensureGreeting();
        }}
        className="no-print fixed bottom-5 end-5 z-50 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center border border-amber-300/50 bg-gradient-to-br from-slate-900 to-slate-700 text-amber-300 hover:scale-105 transition-transform"
        title={t(lang, 'اسأل مساعد EL GOLEA الذكي', 'Ask the EL GOLEA AI assistant', 'Demander à l\'assistant IA')}
        aria-label={t(lang, 'اسأل AI', 'Ask AI', 'Ask AI')}
      >
        {open ? <X className="w-6 h-6" /> : <Sparkles className="w-6 h-6" />}
        {pendingError && !open && <span className="absolute -top-0.5 -end-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-slate-900" />}
      </button>

      {open && (
        <div
          className="no-print fixed bottom-24 end-5 z-50 w-[384px] max-w-[94vw] h-[540px] max-h-[78vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}
        >
          {/* Header */}
          <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
              <Bot className="w-5 h-5 text-amber-300" />
            </span>
            <div className="min-w-0">
              <div className="font-black text-sm" style={{ color: 'var(--text-primary)' }}>
                {t(lang, 'مساعد EL GOLEA الذكي', 'EL GOLEA AI Assistant', 'Assistant IA EL GOLEA')}
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t(lang, `شاشة: ${screen}`, `Screen: ${screen}`, `Écran : ${screen}`)}
              </div>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="ms-auto p-1.5 rounded-lg hover:opacity-70" aria-label="Close">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Auto-captured error banner */}
          {pendingError && !escalated && (
            <div className="mx-3 mt-3 px-3 py-2 rounded-xl border text-[11px] bg-rose-500/10 border-rose-400/40 text-rose-200">
              <b>{t(lang, 'رصدنا خطأ في التطبيق:', 'We detected an app error:', 'Erreur détectée :')}</b>{' '}
              <span dir="ltr" className="font-mono">{pendingError.slice(0, 140)}</span>
            </div>
          )}

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
            {messages.map((m, i) =>
              m.role === 'system' ? (
                <div key={i} className="text-center text-[11px] px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-200">
                  {m.text}
                </div>
              ) : (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[85%] px-3 py-2 rounded-2xl text-[13px] leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user' ? 'bg-amber-500/25 text-amber-50 rounded-ee-md' : 'bg-slate-500/10 rounded-es-md'
                    }`}
                    style={m.role === 'ai' ? { color: 'var(--text-secondary)' } : undefined}
                  >
                    {m.text}
                    {m.role === 'ai' && m.source && m.source !== 'none' && (
                      <div className="text-[10px] mt-1 opacity-60">{sourceLabel(m.source)}</div>
                    )}
                  </div>
                </div>
              )
            )}
            {busy && (
              <div className="text-[11px] px-2" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'المساعد يكتب…', 'Assistant is typing…', 'L\'assistant écrit…')}
              </div>
            )}
          </div>

          {/* Category + escalate */}
          <div className="px-3 pb-1.5 flex items-center gap-1.5 flex-wrap">
            {categoryChip('question', t(lang, 'سؤال', 'Question', 'Question'))}
            {categoryChip('problem', t(lang, 'مشكل / خطأ', 'Problem / Bug', 'Problème'))}
            {categoryChip('suggestion', t(lang, 'اقتراح', 'Suggestion', 'Suggestion'))}
            <button
              type="button"
              onClick={escalate}
              disabled={busy}
              className="ms-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold bg-rose-500/20 text-rose-200 border border-rose-400/40 disabled:opacity-50"
            >
              <LifeBuoy className="w-3.5 h-3.5" />
              {escalated
                ? t(lang, 'أُرسل لفريق الدعم ✓', 'Sent to support ✓', 'Envoyé au support ✓')
                : t(lang, 'إرسال للدعم البشري', 'Send to human support', 'Support humain')}
            </button>
          </div>

          {/* Input */}
          <div className="px-3 pb-3 flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void send();
              }}
              placeholder={t(lang, 'اكتب سؤالك أو مشكلتك هنا…', 'Type your question or problem…', 'Votre question ou problème…')}
              className="vip-input flex-1 px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={() => void send()}
              disabled={busy || !input.trim()}
              className="vip-btn-primary w-10 h-10 rounded-xl flex items-center justify-center disabled:opacity-50"
              aria-label={t(lang, 'إرسال', 'Send', 'Envoyer')}
            >
              <Send className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
