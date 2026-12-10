import React, { useState, useRef, useEffect } from 'react';
import { MessageSquare, X, Send, Loader2, CheckCircle, RotateCcw } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { useAppContext } from '../store/AppContext';
import { Application } from '../types';

type FiledApplicationSummary = {
  referenceId: string;
  name: string;
  email: string;
  phone: string;
  destination: string;
  planName: string;
  travelDate: string;
  purpose: string;
};

type Message = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  filedApplication?: FiledApplicationSummary;
};

const INITIAL_MESSAGE: Message = {
  id: 'initial',
  role: 'assistant',
  content: 'Hello! I am the Perennials Visa assistant. Which destination are you looking to travel to, or how can I help you file your visa application today?'
};

// [UI COMPONENT] Chatbot - Renders the Chatbot view
export function Chatbot() {
  const { addApplication } = useAppContext();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [hasFiledInSession, setHasFiledInSession] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isOpen]);

  const handleResetChat = () => {
    setMessages([INITIAL_MESSAGE]);
    setHasFiledInSession(false);
    setInput('');
  };

  const sendMessageToAI = async (history: Message[]): Promise<{
    content: string;
    filedApplication?: FiledApplicationSummary;
  }> => {
    const conversation = history
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => ({ role: m.role, content: m.content }));

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages: conversation,
        applicationFiled: hasFiledInSession,
      })
    });

    if (response.status === 429) {
      throw new Error('429');
    }

    if (!response.ok) {
      throw new Error('500');
    }

    const data = await response.json();
    const choice = data.choices?.[0]?.message;
    const content = (choice?.content || choice?.reasoning || '').trim()
      || 'Thank you for reaching out. How else can I assist your visa journey?';

    let filedSummary: FiledApplicationSummary | undefined = undefined;

    if (data.filedApplication) {
      filedSummary = {
        referenceId: data.filedApplication.referenceId,
        name: data.filedApplication.name,
        email: data.filedApplication.email,
        phone: data.filedApplication.phone,
        destination: data.filedApplication.destination,
        planName: data.filedApplication.planName,
        travelDate: data.filedApplication.travelDate,
        purpose: data.filedApplication.purpose,
      };
      setHasFiledInSession(true);
    } else if (data.pendingApplication) {
      const pending = data.pendingApplication;
      const appRecord: Application = {
        id: pending.id,
        referenceId: pending.referenceId,
        name: pending.name,
        email: pending.email,
        phone: pending.phone,
        planId: pending.planId,
        submittedDate: pending.submittedDate,
        status: 'New',
        adminNote: pending.adminNote,
      };
      await addApplication(appRecord);
      filedSummary = {
        referenceId: pending.referenceId,
        name: pending.name,
        email: pending.email,
        phone: pending.phone,
        destination: pending.destination,
        planName: pending.planName,
        travelDate: pending.travelDate,
        purpose: pending.purpose,
      };
      setHasFiledInSession(true);
    }

    return { content, filedApplication: filedSummary };
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = { id: Date.now().toString(), role: 'user', content: input.trim() };
    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInput('');
    setIsLoading(true);

    try {
      const { content, filedApplication } = await sendMessageToAI(newHistory);
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content,
          filedApplication,
        }
      ]);
    } catch (error: any) {
      console.error('Chat error:', error);
      let fallback = 'Our AI assistance is momentarily unavailable. You can reach our consultants directly on WhatsApp or submit the assessment form below.';
      if (error.message === '429') {
        fallback = 'I am receiving a high volume of inquiries right now. Please wait a few moments before sending another message.';
      }
      setMessages(prev => [...prev, { id: (Date.now() + 1).toString(), role: 'assistant', content: fallback }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <motion.button
        className={cn(
          'fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-50 w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-transform hover:scale-110',
          isOpen ? 'bg-[#FCFBF8] border border-[#D9CFBE] text-[#7A7369]' : 'bg-gradient-to-r from-[#E2B87C] to-[#8C8D8D] text-[#0A0A31]'
        )}
        onClick={() => setIsOpen(!isOpen)}
        whileTap={{ scale: 0.9 }}
        aria-label={isOpen ? 'Close Visa Assistant' : 'Open Visa Assistant'}
      >
        {isOpen ? <X className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-20 sm:bottom-24 right-4 sm:right-6 z-50 w-[92vw] sm:w-[90vw] max-w-[390px] h-[520px] max-h-[75vh] bg-[#F0EEE9] border border-[#E6DFD5] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="bg-[#FCFBF8] border-b border-[#E6DFD5] p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#E2B87C] to-[#8C8D8D] flex items-center justify-center text-[#0A0A31]">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-[#3E3A35] font-medium text-sm">Visa Assistant</h3>
                  <p className="text-[#7A7369]/60 text-xs">Guidance & Instant Application Filing</p>
                </div>
              </div>
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Start New Conversation"
                  className="p-1.5 text-[#7A7369] hover:text-[#3E3A35] hover:bg-[#F0EEE9] rounded-lg transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.filter(m => m.role !== 'system').map(msg => (
                <div key={msg.id} className="space-y-2">
                  <div className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                    <div className={cn(
                      'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-[#E2B87C] to-[#8C8D8D] text-[#0A0A31] rounded-br-sm'
                        : 'bg-[#FCFBF8] text-[#3E3A35] border border-[#E6DFD5] rounded-bl-sm'
                    )}>
                      {msg.content}
                    </div>
                  </div>

                  {msg.filedApplication && (
                    <div className="bg-[#FCFBF8] border border-emerald-300 rounded-2xl p-3.5 text-xs space-y-1.5 shadow-sm max-w-[92%]">
                      <div className="flex items-center gap-1.5 text-emerald-700 font-semibold">
                        <CheckCircle className="w-4 h-4 shrink-0" />
                        <span>Application Registered</span>
                      </div>
                      <div className="font-mono font-bold text-[#3E3A35] bg-[#F0EEE9] px-2.5 py-1 rounded-lg inline-block">
                        Ref: {msg.filedApplication.referenceId}
                      </div>
                      <div className="text-[#5C564D] space-y-0.5 pt-1">
                        <div><span className="text-[#7A7369]">Name:</span> {msg.filedApplication.name}</div>
                        <div><span className="text-[#7A7369]">Email:</span> {msg.filedApplication.email}</div>
                        <div><span className="text-[#7A7369]">Phone:</span> {msg.filedApplication.phone}</div>
                        <div><span className="text-[#7A7369]">Destination:</span> {msg.filedApplication.planName}</div>
                        <div><span className="text-[#7A7369]">Travel Date:</span> {msg.filedApplication.travelDate}</div>
                        <div><span className="text-[#7A7369]">Purpose:</span> {msg.filedApplication.purpose}</div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-[#FCFBF8] border border-[#E6DFD5] rounded-2xl rounded-bl-sm px-4 py-3">
                    <Loader2 className="w-4 h-4 text-[#E2B87C] animate-spin" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 bg-[#FCFBF8] border-t border-[#E6DFD5]">
              <form onSubmit={handleSend} className="relative flex items-center">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Type your message..."
                  className="w-full bg-[#FCFBF8] text-[#3E3A35] rounded-full pl-4 pr-12 py-3 text-sm outline-none border border-[#E6DFD5] focus:border-[#E2B87C]/50 transition-colors placeholder:text-[#7A7369]/40"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  className="absolute right-2 w-8 h-8 flex items-center justify-center rounded-full bg-[#E2B87C] text-[#0A0A31] disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  <Send className="w-4 h-4 ml-0.5" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
