/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { rtdb, getWalletDbKey } from '../lib/firebase';
import { ref, onValue, set, push } from 'firebase/database';
import { Headphones, Send, User, Loader2 } from 'lucide-react';
import { WalletState } from '../types';
import { useAppLanguage } from '../utils/translations';
import { notifyAdminSupportMessage } from '../utils/telegramNotify';

interface SupportChatProps {
  wallet: WalletState;
}

interface Message {
  id: string;
  sender: 'user' | 'admin' | 'system';
  text: string;
  timestamp: number;
}

export default function SupportChat({ wallet }: SupportChatProps) {
  const { t, isRtl } = useAppLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [isAdminMode, setIsAdminMode] = useState(false);
  const [adminButtonVisible, setAdminButtonVisible] = useState(false);
  const clickCountRef = useRef(0);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Hidden URL parameter activation for Admins: ?admin=true
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'true') {
      setAdminButtonVisible(true);
    }
  }, []);

  const handleBadgeClick = () => {
    clickCountRef.current += 1;
    if (clickCountRef.current >= 5) {
      setAdminButtonVisible(true);
      setIsAdminMode(true);
      clickCountRef.current = 0;
    }
  };

  const walletKey = getWalletDbKey(wallet.walletId || '', wallet.name);

  // Auto scroll to bottom
  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (!rtdb || !walletKey) {
      setLoading(false);
      return;
    }

    const messagesRef = ref(rtdb, `wallets/${walletKey}/support_messages`);
    
    const unsubscribe = onValue(messagesRef, (snapshot) => {
      setLoading(false);
      if (snapshot.exists()) {
        const data = snapshot.val();
        let messageList: Message[] = [];
        
        if (Array.isArray(data)) {
          messageList = data.filter(Boolean);
        } else if (typeof data === 'object') {
          messageList = Object.keys(data).map(key => ({
            id: key,
            ...data[key]
          }));
        }
        
        // Sort by timestamp
        messageList.sort((a, b) => a.timestamp - b.timestamp);
        setMessages(messageList);
      } else {
        // Initial welcome message if no messages exist
        setMessages([
          {
            id: 'welcome',
            sender: 'system',
            text: t.chatSystemWelcome,
            timestamp: Date.now()
          }
        ]);
      }
    }, (error) => {
      console.warn("Error loading support messages:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [walletKey, t.chatSystemWelcome]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !rtdb || !walletKey) return;

    setSending(true);
    const text = newMessage.trim();
    setNewMessage('');

    try {
      const messagesRef = ref(rtdb, `wallets/${walletKey}/support_messages`);
      const newMessageRef = push(messagesRef);
      
      await set(newMessageRef, {
        sender: isAdminMode ? 'admin' : 'user',
        text: text,
        timestamp: Date.now()
      });

      // Send Telegram alert to admin & simple auto-reply if it is the first user message
      if (!isAdminMode) {
        notifyAdminSupportMessage({
          walletName: wallet.name || 'User',
          walletId: wallet.walletId,
          realAccountNo: (wallet as any).realAccountNo || (wallet as any).account_info?.secret_phrase?.realAccountNo,
          sender: 'user',
          text: text,
          timestamp: Date.now()
        }).catch((err) => console.warn('Failed to notify admin on Telegram:', err));

        const userMsgsCount = messages.filter(m => m.sender === 'user').length;
        if (userMsgsCount === 0) {
          setTimeout(async () => {
            const autoReplyRef = push(messagesRef);
            await set(autoReplyRef, {
              sender: 'admin',
              text: t.chatAutoReply,
              timestamp: Date.now()
            });
          }, 1500);
        }
      }
    } catch (err) {
      console.error("Failed to send message:", err);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (timestamp: number) => {
    try {
      const date = new Date(timestamp);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  };

  return (
    <div className="bg-[#161617] border border-[#222224] rounded-2xl overflow-hidden flex flex-col h-[580px] md:h-[640px]" id="support-chat-widget" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="p-4 bg-[#1e1e20]/60 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#0071e3]/10 text-[#2997ff] flex items-center justify-center">
            <Headphones className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white flex items-center gap-1.5">
              {t.chatTitle}
            </h4>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] text-[#86868b]">{t.chatHeaderOnline}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {adminButtonVisible && (
            <button
              type="button"
              onClick={() => setIsAdminMode(!isAdminMode)}
              className={`text-[10px] font-semibold px-2.5 py-1 rounded-lg transition-all border flex items-center gap-1.5 cursor-pointer ${
                isAdminMode 
                  ? 'bg-blue-500/20 text-[#2997ff] border-blue-500/30 shadow-[0_0_10px_rgba(41,151,255,0.1)]' 
                  : 'bg-[#222224] text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${isAdminMode ? 'bg-[#2997ff] animate-pulse' : 'bg-slate-500'}`} />
              {isAdminMode ? t.chatAdminModeOn : t.chatAdminModeOff}
            </button>
          )}
          <span 
            onClick={handleBadgeClick}
            className="text-[10px] text-[#2997ff] bg-[#0071e3]/10 px-2.5 py-1 rounded-full font-mono select-none cursor-pointer active:scale-95 transition-all"
            title="Support"
          >
            {t.chatPriorityBadge}
          </span>
        </div>
      </div>

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#111112]/20 scrollbar-thin scrollbar-thumb-[#222224]" id="chat-messages-container">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center space-y-2 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#2997ff]" />
            <span className="text-xs">{t.chatLoadingHistory}</span>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.sender === 'user';
            const isSystem = msg.sender === 'system';

            if (isSystem) {
              return (
                <div key={msg.id} className="mx-auto max-w-[90%] text-center py-2 px-3 rounded-xl bg-blue-500/5 border border-blue-500/10 text-[11px] text-blue-200/90 leading-relaxed whitespace-pre-line">
                  {msg.text}
                </div>
              );
            }

            return (
              <div 
                key={msg.id} 
                className={`flex flex-col ${isUser ? (isRtl ? 'items-start mr-auto' : 'items-end ml-auto') : (isRtl ? 'items-end ml-auto' : 'items-start mr-auto')} max-w-[85%]`}
              >
                <div className={`flex items-center gap-1.5 mb-1 text-[10px] text-slate-500 ${isUser ? (isRtl ? 'flex-row' : 'flex-row-reverse') : (isRtl ? 'flex-row-reverse' : 'flex-row')}`}>
                  {isUser ? (
                    <>
                      <User className="w-3 h-3 text-slate-400" />
                      <span>{t.chatSenderYou}</span>
                    </>
                  ) : (
                    <>
                      <Headphones className="w-3 h-3 text-[#2997ff]" />
                      <span className="text-[#2997ff] font-medium">{t.chatSenderSupport}</span>
                    </>
                  )}
                  <span>•</span>
                  <span>{formatTime(msg.timestamp)}</span>
                </div>
                
                <div className={`p-3 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                  isUser 
                    ? 'bg-[#0071e3] text-white rounded-tr-none font-normal' 
                    : 'bg-[#222224] text-slate-200 border border-white/10 rounded-tl-none'
                }`}>
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Input area */}
      <form onSubmit={handleSendMessage} className="p-3 bg-[#161617] border-t border-white/10 flex gap-2">
        <input
          type="text"
          value={newMessage}
          onChange={(e) => setNewMessage(e.target.value)}
          placeholder={isAdminMode ? t.chatAdminReplyPlaceholder : t.chatWritePlaceholder}
          className={`flex-1 bg-[#1e1e20] text-xs text-white rounded-full px-4 py-2.5 border transition-all ${
            isAdminMode 
              ? 'border-blue-500/50 focus:border-[#2997ff] focus:outline-none' 
              : 'border-white/10 focus:border-[#2997ff] focus:outline-none'
          }`}
          disabled={sending || loading}
        />
        <button
          type="submit"
          disabled={!newMessage.trim() || sending || loading}
          className="font-medium px-4 py-2.5 rounded-full transition-all flex items-center justify-center disabled:opacity-50 cursor-pointer bg-[#0071e3] hover:bg-[#0077ed] text-white shadow-md"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className={`w-4 h-4 ${isRtl ? 'rotate-180' : ''}`} />
          )}
        </button>
      </form>
    </div>
  );
}
