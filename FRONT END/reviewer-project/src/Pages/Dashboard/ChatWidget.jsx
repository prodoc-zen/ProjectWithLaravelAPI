import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Loader2, Paperclip, Sparkles } from 'lucide-react';

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const ROBOT_STYLES = `
  @keyframes chatPanelPop {
    0% { opacity: 0; transform: translateY(18px) scale(0.92); }
    70% { opacity: 1; transform: translateY(-2px) scale(1.02); }
    100% { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes fabNudge {
    0% { transform: scale(1); }
    50% { transform: scale(1.08); }
    100% { transform: scale(1); }
  }
  @keyframes robotBob {
    0%, 100% { transform: translateY(0px); }
    50%       { transform: translateY(-4px); }
  }
  @keyframes antennaPing {
    0%, 100% { transform: translateX(-50%) scale(1); opacity: 1; }
    50%       { transform: translateX(-50%) scale(1.5); opacity: 0.6; }
  }
  @keyframes mouthTalk {
    0%, 100% { height: 2px; border-radius: 4px; }
    50%       { height: 7px; border-radius: 0 0 6px 6px; }
  }
  @keyframes armIdle {
    0%   { transform: rotate(-6deg); }
    100% { transform: rotate(6deg); }
  }
  @keyframes armTalk {
    0%   { transform: rotate(-16deg); }
    100% { transform: rotate(16deg); }
  }
  @keyframes eyeBlink {
    0%, 88%, 100% { transform: scaleY(1); }
    92%           { transform: scaleY(0.1); }
  }
  @keyframes chestGlow {
    0%, 100% { background-color: #4ade80; box-shadow: 0 0 5px #4ade80; }
    50%       { background-color: #60a5fa; box-shadow: 0 0 9px #60a5fa; }
  }
`;

function CuteRobot({ isTalking, scale = 1 }) {
  const eyeColor = isTalking ? '#f97316' : '#3b82f6';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', animation: 'robotBob 2s ease-in-out infinite', transform: `scale(${scale})`, transformOrigin: 'bottom center' }}>
      {/* Antenna */}
      <div style={{ width: 3, height: 8, backgroundColor: '#111827', borderRadius: 2, position: 'relative', marginBottom: 0 }}>
        <div style={{ position: 'absolute', bottom: '100%', left: '50%', width: 8, height: 8, backgroundColor: '#ec4899', borderRadius: '50%', border: '2px solid #111827', animation: 'antennaPing 1.6s ease-in-out infinite' }} />
      </div>
      {/* Head */}
      <div style={{ width: 32, height: 24, backgroundColor: '#fde047', border: '2.5px solid #111827', borderRadius: 8, boxShadow: '2px 2px 0 #111827', position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
        <div style={{ position: 'absolute', left: -5, top: 7, width: 5, height: 6, backgroundColor: '#d1d5db', border: '1.5px solid #111827', borderRadius: 2 }} />
        <div style={{ position: 'absolute', right: -5, top: 7, width: 5, height: 6, backgroundColor: '#d1d5db', border: '1.5px solid #111827', borderRadius: 2 }} />
        {/* Eyes */}
        <div style={{ display: 'flex', gap: 5 }}>
          {[0, 1].map(i => (
            <div key={i} style={{ width: 9, height: 7, backgroundColor: '#fff', border: '2px solid #111827', borderRadius: 3, overflow: 'hidden', animation: 'eyeBlink 4s ease-in-out infinite', animationDelay: `${i * 0.35}s`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: 5, height: 5, backgroundColor: eyeColor, borderRadius: '50%', transition: 'background-color 0.2s' }} />
            </div>
          ))}
        </div>
        {/* Mouth */}
        <div style={{ width: 14, backgroundColor: '#111827', borderRadius: 4, animation: isTalking ? 'mouthTalk 0.35s steps(2) infinite' : 'none', height: isTalking ? 7 : 2 }} />
      </div>
      {/* Neck */}
      <div style={{ width: 11, height: 3, backgroundColor: '#9ca3af', border: '1px solid #111827' }} />
      {/* Body */}
      <div style={{ width: 30, height: 22, backgroundColor: '#5eead4', border: '2.5px solid #111827', borderRadius: 6, boxShadow: '2px 2px 0 #111827', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 9, height: 9, borderRadius: '50%', border: '2px solid #111827', animation: 'chestGlow 2s ease-in-out infinite' }} />
        {/* Arms */}
        {[{ side: 'left', left: -7 }, { side: 'right', right: -7 }].map(({ side, ...pos }) => (
          <div key={side} style={{ position: 'absolute', top: 2, ...pos, width: 6, height: 14, backgroundColor: '#fde047', border: '2px solid #111827', borderRadius: '3px 3px 5px 5px', transformOrigin: 'top center', animation: isTalking ? `armTalk 0.4s ease-in-out infinite ${side === 'right' ? 'alternate-reverse' : 'alternate'}` : `armIdle 2.5s ease-in-out infinite ${side === 'right' ? 'alternate-reverse' : 'alternate'}` }} />
        ))}
      </div>
    </div>
  );
}

// Human-friendly labels for each navigable target
const TARGET_LABELS = {
  'dashboard':      'Dashboard',
  'library':        'My Library',
  'ai-generate':    'AI Generator',
  'create-manual':  'Create Material',
  'flashcards':     'Create Flashcards',
  'quiz':           'Create Quiz',
  'reviewer':       'Create Reviewer',
  'profile':        'Profile',
  'logout':         'Log Out',
};

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-4 py-3">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-2 h-2 rounded-full bg-gray-400 animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </div>
  );
}

function ActionChip({ action, isDarkMode }) {
  if (!action || action.type === 'reply_only' || !action.target) return null;
  const label = TARGET_LABELS[action.target] ?? action.target;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-black px-2 py-0.5 rounded-full border-2 mt-1 ${
        isDarkMode
          ? 'bg-pink-500/20 border-pink-400 text-pink-300'
          : 'bg-pink-100 border-pink-400 text-pink-700'
      }`}
    >
      ↪ {label}
    </span>
  );
}

export default function ChatWidget({ isDarkMode, setCurrentView, setShowProfileModal, setShowLogoutModal, onLogout, onCreateMaterialFromChat }) {
  const [isOpen, setIsOpen]       = useState(false);
  const [messages, setMessages]   = useState([
    {
      role: 'bot',
      text: "Hi! I'm FlashBot 👋 Tell me where you want to go or ask me anything about FlashMaster.",
      action: null,
    },
  ]);
  const [input, setInput]         = useState('');
  const [attachment, setAttachment] = useState(null);
  const [loading, setLoading]     = useState(false);
  const [isNotifying, setIsNotifying] = useState(false);
  const bottomRef                 = useRef(null);
  const inputRef                  = useRef(null);
  const requestInFlightRef        = useRef(false);

  const handleAttachmentChange = (event) => {
    const file = event.target.files?.[0] ?? null;

    if (file && file.size > MAX_UPLOAD_BYTES) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          text: 'That file is too large. Please upload a file up to 15MB.',
          action: null,
        },
      ]);
      event.target.value = '';
      return;
    }

    setAttachment(file);
  };

  // Auto-scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  // Focus input when chat opens
  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 120);
  }, [isOpen]);

  const playReplyNotification = () => {
    if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') {
      return;
    }

    try {
      const audioContext = new window.AudioContext();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();

      oscillator.type = 'triangle';
      oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
      oscillator.frequency.linearRampToValueAtTime(1240, audioContext.currentTime + 0.09);
      gainNode.gain.setValueAtTime(0.001, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.065, audioContext.currentTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.16);

      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);

      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.17);

      setIsNotifying(true);
      setTimeout(() => setIsNotifying(false), 280);

      oscillator.onended = () => {
        audioContext.close();
      };
    } catch {
      // Ignore audio errors so chat flow is never blocked.
    }
  };

  const executeAction = async (action, userText) => {
    if (!action || action.type === 'reply_only') return;

    if (action.type === 'navigate' && action.target) {
      setCurrentView(action.target);
      return;
    }

    if (action.type === 'create_material' && action.target) {
      if (typeof onCreateMaterialFromChat === 'function') {
        await onCreateMaterialFromChat({
          type: action.target,
          prompt: userText,
          difficulty: action.payload?.difficulty,
          item_count: action.payload?.item_count,
          tone: action.payload?.tone,
          source_file: attachment,
        });
      }

      setAttachment(null);
      return;
    }

    if (action.type === 'open_modal') {
      if (action.target === 'profile') setShowProfileModal(true);
      if (action.target === 'logout') {
        if (typeof onLogout === 'function') {
          onLogout();
          return;
        }
        setShowLogoutModal(true);
      }
    }
  };

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading || requestInFlightRef.current) return;

    requestInFlightRef.current = true;

    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text, action: null }]);
    setLoading(true);

    try {
      const token = localStorage.getItem('auth_token');
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type':  'application/json',
          'Accept':        'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ message: text }),
      });

      const data = await res.json();

      const botMsg = {
        role:   'bot',
        text:   data.reply ?? "Sorry, I'm having trouble right now. Try again!",
        action: data.action ?? null,
      };

      setMessages((prev) => [...prev, botMsg]);
      playReplyNotification();

      try {
        await executeAction(data.action, text);
      } catch (actionError) {
        setMessages((prev) => [
          ...prev,
          {
            role: 'bot',
            text: actionError?.message || 'That action could not be completed right now.',
            action: null,
          },
        ]);
      }

      if (data?.action?.type !== 'create_material') {
        setAttachment(null);
      }
    } catch {
      const fallbackText = 'Network error. Check that the backend is running.';
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: fallbackText, action: null },
      ]);
      playReplyNotification();
    } finally {
      setLoading(false);
      requestInFlightRef.current = false;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // ── Theme-aware style maps ──────────────────────────────
  const shell   = isDarkMode ? 'bg-[#1a1a1a] border-gray-700 text-white'   : 'bg-white border-black text-black';
  const header  = isDarkMode ? 'bg-[#111] border-gray-700'                  : 'bg-yellow-400 border-black';
  const msgArea = isDarkMode ? 'bg-[#141414]'                               : 'bg-[#f7f7f7]';
  const userBub = isDarkMode ? 'bg-pink-600 text-white'                     : 'bg-pink-500 text-white';
  const botBub  = isDarkMode ? 'bg-[#2a2a2a] text-white border border-gray-700' : 'bg-white text-black border-2 border-black';
  const inputEl = isDarkMode ? 'bg-[#1f1f1f] border-gray-600 text-white placeholder:text-gray-400' : 'bg-white border-black text-black placeholder:text-gray-500';
  const sendBtn = isDarkMode ? 'bg-pink-600 hover:bg-pink-500'              : 'bg-pink-500 hover:bg-pink-600';
  const fabCls  = isDarkMode
    ? 'bg-pink-600 border-white shadow-[0_0_24px_rgba(236,72,153,0.55)]'
    : 'bg-yellow-400 border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]';
  const composerWrap = isDarkMode ? 'border-gray-600 bg-[#1f1f1f]' : 'border-black bg-white';
  const attachmentChip = isDarkMode ? 'bg-pink-500/20 text-pink-200 border-pink-400/60' : 'bg-pink-100 text-pink-700 border-pink-400';

  return (
    <>
      <style>{ROBOT_STYLES}</style>
      {/* ── Floating action button ── */}
      <button
        onClick={() => setIsOpen((o) => !o)}
        className={`fixed bottom-24 right-5 md:bottom-8 md:right-8 z-50 w-14 h-16 rounded-2xl border-4 flex items-center justify-center transition-all duration-150 hover:-translate-y-[2px] active:translate-y-[1px] active:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] overflow-visible ${fabCls}`}
        style={{ animation: isNotifying ? 'fabNudge 260ms ease-out' : 'none' }}
        aria-label="Toggle FlashBot"
      >
        {isOpen
          ? <X className="w-6 h-6 text-black" strokeWidth={3} />
          : <CuteRobot isTalking={loading || isNotifying} scale={0.88} />
        }
      </button>

      {/* ── Chat panel ── */}
      {isOpen && (
        <div
          className={`fixed bottom-44 right-4 md:bottom-28 md:right-8 z-50 w-[92vw] max-w-sm rounded-2xl border-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden transition-all duration-300 ${shell}`}
          style={{ height: '70vh', maxHeight: '520px', animation: 'chatPanelPop 280ms cubic-bezier(0.2, 0.8, 0.2, 1) both' }}
        >
          {/* Header */}
          <div className={`flex items-center justify-between px-4 py-3 border-b-4 flex-shrink-0 ${header}`}>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-white border-2 border-black rounded-xl flex items-center justify-center overflow-visible">
                <CuteRobot isTalking={loading || isNotifying} scale={0.52} />
              </div>
              <div>
                <p className="font-black text-sm leading-none text-black">FlashBot</p>
                <p className="text-[10px] font-bold text-gray-700 leading-none mt-0.5 flex items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" /> AI Navigator
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-full bg-black/10 hover:bg-black/20 hover:-translate-y-[1px] active:translate-y-[1px] flex items-center justify-center transition-all duration-150"
            >
              <X className="w-4 h-4 text-black" strokeWidth={3} />
            </button>
          </div>

          {/* Messages */}
          <div className={`flex-1 overflow-y-auto px-3 py-3 space-y-3 ${msgArea}`}>
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm font-medium leading-snug ${msg.role === 'user' ? userBub : botBub}`}>
                  <p>{msg.text}</p>
                  {msg.role === 'bot' && <ActionChip action={msg.action} isDarkMode={isDarkMode} />}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className={`rounded-2xl ${botBub}`}>
                  <TypingDots />
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className={`flex-shrink-0 px-3 py-3 border-t-4 ${isDarkMode ? 'border-gray-700 bg-[#1a1a1a]' : 'border-black bg-white'}`}>
            <div className={`border-2 rounded-2xl px-2 py-2 flex items-end gap-2 transition-all ${composerWrap}`}>
              <label className="w-9 h-9 rounded-xl border-2 border-black bg-white flex items-center justify-center flex-shrink-0 cursor-pointer hover:bg-yellow-200 transition-colors">
                <Paperclip className="w-4 h-4 text-black" />
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,image/*"
                  className="hidden"
                  onChange={handleAttachmentChange}
                />
              </label>

              <div className="flex-1 min-w-0">
                {attachment && (
                  <div className="mb-1.5">
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      className={`max-w-full inline-flex items-center gap-2 text-[11px] font-black border rounded-full px-2.5 py-1 ${attachmentChip}`}
                      title="Remove attachment"
                    >
                      <Paperclip className="w-3 h-3" />
                      <span className="truncate">{attachment.name}</span>
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  maxLength={1000}
                  placeholder='Try "Create flashcards about metabolism" or "Make a reviewer on photosynthesis"'
                  className={`w-full resize-none rounded-xl border-0 px-2.5 py-1.5 text-sm font-medium focus:outline-none focus:ring-0 transition-all ${inputEl}`}
                  style={{ maxHeight: '84px' }}
                />
              </div>

              <button
                onClick={sendMessage}
                disabled={!input.trim() || loading}
                className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-all duration-150 hover:-translate-y-[1px] active:translate-y-[1px] ${sendBtn}`}
              >
                {loading
                  ? <Loader2 className="w-4 h-4 animate-spin" />
                  : <Send className="w-4 h-4" />
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
