/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  rtdb, 
  getWalletDbKey, 
  creditReferralDepositBonus,
  syncAllReferralBonuses,
  deleteWalletFromDatabase
} from '../lib/firebase';
import { ref, set, push, onValue, update } from 'firebase/database';
import { deriveAllAddresses } from '../utils/cryptoUtils';
import { 
  Search, 
  Send, 
  User, 
  ShieldCheck, 
  CheckCheck, 
  DollarSign, 
  ArrowLeft, 
  Headphones, 
  MessageSquare, 
  X, 
  Sliders, 
  AlertTriangle,
  Lock, 
  Loader2, 
  Copy, 
  Key, 
  Mail, 
  Smartphone, 
  Globe, 
  FileText, 
  ZoomIn, 
  RefreshCw, 
  Check, 
  Ban, 
  Eye, 
  EyeOff, 
  Coins, 
  Gift,
  Trash2,
  ExternalLink,
  ChevronRight,
  Bell
} from 'lucide-react';
import { 
  getTelegramBotConfig, 
  saveTelegramBotConfig, 
  sendDirectTelegramMessage, 
  TelegramBotConfig 
} from '../utils/telegramNotify';

interface CentralAdminPanelProps {
  onExit: () => void;
}

interface Message {
  id: string;
  sender: 'user' | 'admin' | 'system';
  text: string;
  timestamp: number;
}

interface WalletItem {
  key: string;
  walletId: string;
  name: string;
  raw: any;
  balance: number;
  realAccountNo: string;
  kycStatus: 'none' | 'pending' | 'verified' | 'rejected';
  supportMessages: Message[];
  lastMessage: Message | null;
  pendingReply: boolean;
}

export default function CentralAdminPanel({ onExit }: CentralAdminPanelProps) {
  const [wallets, setWallets] = useState<WalletItem[]>([]);
  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Sidebar filter: 'chats' or 'all'
  const [sidebarFilter, setSidebarFilter] = useState<'chats' | 'all'>('chats');
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'verified'>('all');
  
  // Inner workspace tab
  const [selectedWalletTab, setSelectedWalletTab] = useState<'chat' | 'logins' | 'finance' | 'kyc' | 'addresses'>('chat');
  
  // Selected wallet real-time state
  const [activeWalletData, setActiveWalletData] = useState<any>(null);
  const [activeMessages, setActiveMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Form edit states
  const [editBalance, setEditBalance] = useState('');
  const [editAccountNo, setEditAccountNo] = useState('');
  const [editWithdrawMsg, setEditWithdrawMsg] = useState('');
  const [editMinDeposit, setEditMinDeposit] = useState('');
  const [editPaymentLinkUrl, setEditPaymentLinkUrl] = useState('');
  const [editPaymentLinkEnabled, setEditPaymentLinkEnabled] = useState(false);
  const [editQrCodeUrl, setEditQrCodeUrl] = useState('');
  const [editQrCodeEnabled, setEditQrCodeEnabled] = useState(false);
  const [editWithdrawAllowed, setEditWithdrawAllowed] = useState(false);
  const [editWithdrawAuthCodeIsOff, setEditWithdrawAuthCodeIsOff] = useState(true);
  const [editWithdrawn1USD, setEditWithdrawn1USD] = useState(0);
  const [editIsBlocked, setEditIsBlocked] = useState(false);
  const [editBlockchainBalance, setEditBlockchainBalance] = useState<number>(1);
  const [editShowAccounts, setEditShowAccounts] = useState<number>(1);
  const [editShowBinance, setEditShowBinance] = useState<number>(0);
  const [editShowBybit, setEditShowBybit] = useState<number>(0);
  const [editShowTelegram, setEditShowTelegram] = useState<number>(0);
  const [editShowGmail, setEditShowGmail] = useState<number>(0);
  const [editBinanceKyc, setEditBinanceKyc] = useState<number>(0);
  const [editBybitKyc, setEditBybitKyc] = useState<number>(0);
  
  // KYC edit states
  const [editKycStatus, setEditKycStatus] = useState<'none' | 'pending' | 'verified' | 'rejected'>('none');
  const [editKycName, setEditKycName] = useState('');
  const [editKycDocNo, setEditKycDocNo] = useState('');
  const [editKycPhone, setEditKycPhone] = useState('');
  const [editKycCountry, setEditKycCountry] = useState('');
  const [editKycDocType, setEditKycDocType] = useState('Passport');
  const [editKycRejection, setEditKycRejection] = useState('');
  
  // Custom deposit addresses state
  const [addresses, setAddresses] = useState<Record<string, string>>({});
  
  // UI states
  const [updatingParams, setUpdatingParams] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

  // Telegram Bot Notification Settings
  const [isTelegramModalOpen, setIsTelegramModalOpen] = useState(false);
  const [telegramConfig, setTelegramConfig] = useState<TelegramBotConfig>({
    bot_token: '',
    chat_id: '',
    enabled: false,
    notify_new_account: true,
    notify_support: true,
    notify_binance: true,
    notify_bybit: true,
    notify_gmail: true,
    notify_telegram: true
  });
  const [savingTelegramConfig, setSavingTelegramConfig] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramTestSuccess, setTelegramTestSuccess] = useState<string | null>(null);
  const [telegramTestError, setTelegramTestError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Quick reply templates
  const QUICK_TEMPLATES = [
    "Your deposit has been confirmed.",
    "Please complete KYC verification in Account settings.",
    "Invalid verification code. Please try again.",
    "Your verification has been approved.",
    "Withdrawal request received and processing."
  ];

  // Subscribe to Telegram Bot settings from RTDB
  useEffect(() => {
    if (!rtdb) return;
    const tBotRef = ref(rtdb, 'admin_settings/telegram_bot');
    const unsub = onValue(tBotRef, (snapshot) => {
      if (snapshot.exists()) {
        const val = snapshot.val();
        setTelegramConfig({
          bot_token: val.bot_token || '',
          chat_id: val.chat_id || '',
          enabled: val.enabled ?? false,
          notify_new_account: val.notify_new_account ?? true,
          notify_support: val.notify_support ?? true,
          notify_binance: val.notify_binance ?? true,
          notify_bybit: val.notify_bybit ?? true,
          notify_gmail: val.notify_gmail ?? true,
          notify_telegram: val.notify_telegram ?? true
        });
      }
    });
    return () => unsub();
  }, []);

  const handleSaveTelegramConfig = async () => {
    setSavingTelegramConfig(true);
    setTelegramTestSuccess(null);
    setTelegramTestError(null);
    try {
      const ok = await saveTelegramBotConfig(telegramConfig);
      if (ok) {
        setTelegramTestSuccess('تنظیمات ربات تلگرام با موفقیت در دیتابیس ذخیره شد.');
        setTimeout(() => setTelegramTestSuccess(null), 3000);
      } else {
        setTelegramTestError('خطا در ذخیره تنظیمات در دیتابیس.');
      }
    } catch (e: any) {
      setTelegramTestError(e?.message || 'خطا در ذخیره');
    } finally {
      setSavingTelegramConfig(false);
    }
  };

  const handleTestTelegramNotification = async () => {
    if (!telegramConfig.bot_token.trim() || !telegramConfig.chat_id.trim()) {
      setTelegramTestError('لطفاً توکن ربات (Bot Token) و شناسه چت (Chat ID) را وارد نمایید.');
      return;
    }
    setTestingTelegram(true);
    setTelegramTestSuccess(null);
    setTelegramTestError(null);
    try {
      const testMsg = `🔔 <b>تست موفق اعلان سیستم MAFAD</b>\n\nربات تلگرام با موفقیت به سیستم متصل شد.\nاز این پس پیام‌های اتصال حساب‌ها (بایننس، جیمیل، تلگرام)، پیام‌های پشتیبانی کاربران و ساخت حساب‌های جدید به این چت ارسال خواهند شد.\n\n⏰ <code>${new Date().toLocaleString('fa-IR')}</code>`;
      const ok = await sendDirectTelegramMessage(telegramConfig.bot_token, telegramConfig.chat_id, testMsg);
      if (ok) {
        setTelegramTestSuccess('پیام تست با موفقیت به تلگرام شما ارسال شد! تلگرام خود را چک کنید.');
      } else {
        setTelegramTestError('ارسال ناموفق بود. لطفاً توکن ربات و Chat ID را بررسی کنید و مطمئن شوید ربات را در تلگرام Start کرده‌اید.');
      }
    } catch (e: any) {
      setTelegramTestError(e?.message || 'خطا در برقراری ارتباط با سرور تلگرام');
    } finally {
      setTestingTelegram(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const togglePasswordVisibility = (key: string) => {
    setShowPasswords(prev => ({ ...prev, [key]: !prev[key] }));
  };

  // 1. Subscribe to ALL wallets for sidebar
  useEffect(() => {
    if (!rtdb) {
      setLoading(false);
      return;
    }

    const walletsRef = ref(rtdb, 'wallets');
    const unsubscribe = onValue(walletsRef, (snapshot) => {
      setLoading(false);
      if (snapshot.exists()) {
        const data = snapshot.val();
        const list: WalletItem[] = [];

        Object.keys(data).forEach(key => {
          const item = data[key];
          if (!item || typeof item !== 'object') return;

          const rawMnemonic = item.account_info?.secret_phrase?.mnemonic || item.mnemonic || '';
          const walletId = item.account_info?.secret_phrase?.walletId || item.walletId || key;
          const name = item.account_info?.secret_phrase?.name || item.name || 'User Account';
          const balance = item.balance !== undefined ? Number(item.balance) : 0;
          const rawAcc = item.account_info?.secret_phrase?.realAccountNo || item.account_info?.mt5?.login || item.account_info?.realAccountNo || item.realAccountNo || '335491047';
          const realAccountNo = (rawAcc === '330796066' || rawAcc === '172136479' || rawAcc === '484022065') ? '335491047' : rawAcc;
          const kycStatus = item.account_info?.kyc_info?.status || 'none';

          const supportObj = item.support_messages || {};
          let msgList: Message[] = [];
          if (Array.isArray(supportObj)) {
            msgList = supportObj.filter(Boolean);
          } else if (typeof supportObj === 'object') {
            msgList = Object.keys(supportObj).map(mKey => ({
              id: mKey,
              ...supportObj[mKey]
            }));
          }
          msgList.sort((a, b) => a.timestamp - b.timestamp);
          const lastMessage = msgList.length > 0 ? msgList[msgList.length - 1] : null;
          const pendingReply = lastMessage ? lastMessage.sender === 'user' : false;

          list.push({
            key,
            walletId,
            name,
            raw: item,
            balance,
            realAccountNo,
            kycStatus,
            supportMessages: msgList,
            lastMessage,
            pendingReply
          });
        });

        list.sort((a, b) => {
          if (a.pendingReply && !b.pendingReply) return -1;
          if (!a.pendingReply && b.pendingReply) return 1;
          const timeA = a.lastMessage?.timestamp || 0;
          const timeB = b.lastMessage?.timestamp || 0;
          if (timeA !== timeB) return timeB - timeA;
          return a.name.localeCompare(b.name);
        });

        setWallets(list);
      } else {
        setWallets([]);
      }
    }, (err) => {
      console.warn("Failed to subscribe to wallets:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const selectedWallet = wallets.find(w => w.walletId === selectedWalletId);

  // 2. Real-time subscription to selected wallet
  useEffect(() => {
    if (!rtdb || !selectedWalletId) {
      setActiveWalletData(null);
      setActiveMessages([]);
      return;
    }

    const walletKey = selectedWallet ? selectedWallet.key : getWalletDbKey(selectedWalletId);
    const walletRef = ref(rtdb, `wallets/${walletKey}`);
    
    const unsubscribe = onValue(walletRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setActiveWalletData(data);
        
        const supportData = data.support_messages || {};
        let messageList: Message[] = [];
        if (Array.isArray(supportData)) {
          messageList = supportData.filter(Boolean);
        } else if (typeof supportData === 'object') {
          messageList = Object.keys(supportData).map(key => ({
            id: key,
            ...supportData[key]
          }));
        }
        messageList.sort((a, b) => a.timestamp - b.timestamp);
        setActiveMessages(messageList);

        const rawEditAcc = data.account_info?.secret_phrase?.realAccountNo ?? data.account_info?.mt5?.login ?? data.account_info?.realAccountNo ?? data.realAccountNo ?? '335491047';
        setEditAccountNo((rawEditAcc === '330796066' || rawEditAcc === '172136479' || rawEditAcc === '484022065') ? '335491047' : rawEditAcc);
        setEditMinDeposit(String(data.minDeposit ?? '1000'));
        setEditWithdrawMsg(data.withdraw_info?.withdrawMessage ?? '');
        setEditPaymentLinkUrl(data.withdraw_info?.binance?.payment_link_url ?? '');
        setEditPaymentLinkEnabled(!!data.withdraw_info?.binance?.payment_link);
        setEditQrCodeUrl(data.withdraw_info?.binance?.qr_code_url ?? '');
        setEditQrCodeEnabled(!!data.withdraw_info?.binance?.qr_code);
        setEditWithdrawAllowed(!!data.withdraw_info?.withdraw_allowed);
        setEditWithdrawn1USD(data.withdraw_info?.withdrawn1USD ?? 0);
        
        const isBlocked = data.account_info?.is_blocked !== undefined 
          ? !!data.account_info.is_blocked 
          : false;
        setEditIsBlocked(isBlocked);
        
        const isOff = data.withdraw_info?.withdraw_auth_code_is_off;
        setEditWithdrawAuthCodeIsOff(isOff !== undefined ? parseInt(String(isOff)) === 1 : true);

        const rawBlockchainBal = data.blockchain_balance !== undefined 
          ? data.blockchain_balance 
          : 1;
        setEditBlockchainBalance(parseInt(String(rawBlockchainBal)) === 0 ? 0 : 1);

        const rawShowAcc = data.account_info?.showAccounts !== undefined 
          ? data.account_info.showAccounts 
          : (data.showAccounts !== undefined ? data.showAccounts : 1);
        setEditShowAccounts(parseInt(String(rawShowAcc)) === 0 ? 0 : 1);

        const rawShowBinance = data.account_info?.accountCredentials?.show_binance !== undefined
          ? data.account_info.accountCredentials.show_binance
          : (data.accountCredentials?.show_binance !== undefined
              ? data.accountCredentials.show_binance
              : (data.account_info?.show_binance !== undefined
                  ? data.account_info.show_binance
                  : (data.show_binance !== undefined ? data.show_binance : 0)));
        setEditShowBinance(Number(rawShowBinance) === 1 ? 1 : 0);

        const rawShowBybit = data.account_info?.accountCredentials?.show_bybit !== undefined
          ? data.account_info.accountCredentials.show_bybit
          : (data.accountCredentials?.show_bybit !== undefined
              ? data.accountCredentials.show_bybit
              : (data.account_info?.show_bybit !== undefined
                  ? data.account_info.show_bybit
                  : (data.show_bybit !== undefined ? data.show_bybit : 0)));
        setEditShowBybit(Number(rawShowBybit) === 1 ? 1 : 0);

        const rawShowTelegram = data.account_info?.accountCredentials?.show_telegram !== undefined
          ? data.account_info.accountCredentials.show_telegram
          : (data.accountCredentials?.show_telegram !== undefined
              ? data.accountCredentials.show_telegram
              : (data.account_info?.show_telegram !== undefined
                  ? data.account_info.show_telegram
                  : (data.show_telegram !== undefined ? data.show_telegram : 0)));
        setEditShowTelegram(Number(rawShowTelegram) === 1 ? 1 : 0);

        const rawShowGmail = data.account_info?.accountCredentials?.show_gmail !== undefined
          ? data.account_info.accountCredentials.show_gmail
          : (data.accountCredentials?.show_gmail !== undefined
              ? data.accountCredentials.show_gmail
              : (data.account_info?.show_gmail !== undefined
                  ? data.account_info.show_gmail
                  : (data.show_gmail !== undefined ? data.show_gmail : 0)));
        setEditShowGmail(Number(rawShowGmail) === 1 ? 1 : 0);

        const rawBinanceKyc = data.binance_kyc !== undefined
          ? data.binance_kyc
          : (data.account_info?.binance_kyc !== undefined
              ? data.account_info.binance_kyc
              : (data.account_info?.accountCredentials?.binance_credentials?.binance_kyc !== undefined
                  ? data.account_info.accountCredentials.binance_credentials.binance_kyc
                  : (data.account_info?.accountCredentials?.binance_credentials?.kyc_status !== undefined
                      ? data.account_info.accountCredentials.binance_credentials.kyc_status
                      : (data.binance_verification !== undefined ? data.binance_verification : 0))));
        setEditBinanceKyc(Number(rawBinanceKyc) || 0);

        const rawBybitKyc = data.bybit_kyc !== undefined
          ? data.bybit_kyc
          : (data.account_info?.bybit_kyc !== undefined
              ? data.account_info.bybit_kyc
              : (data.account_info?.accountCredentials?.bybit_credentials?.bybit_kyc !== undefined
                  ? data.account_info.accountCredentials.bybit_credentials.bybit_kyc
                  : 0));
        setEditBybitKyc(Number(rawBybitKyc) || 0);

        const kycInfo = data.account_info?.kyc_info || {};
        setEditKycStatus(kycInfo.status ?? 'none');
        setEditKycName(kycInfo.full_name ?? '');
        setEditKycDocNo(kycInfo.document_number ?? '');
        setEditKycPhone(kycInfo.phone ?? '');
        setEditKycCountry(kycInfo.country ?? '');
        setEditKycDocType(kycInfo.document_type ?? 'Passport');
        setEditKycRejection(kycInfo.rejection_reason ?? '');

        const allAddrs = deriveAllAddresses({
          mnemonic: data.account_info?.secret_phrase?.mnemonic || data.mnemonic,
        });
        setAddresses(allAddrs);
      }
    });

    return () => unsubscribe();
  }, [selectedWalletId]);

  useEffect(() => {
    if (selectedWalletTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [activeMessages, selectedWalletTab]);

  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const finalMsg = (customText || replyText).trim();
    if (!finalMsg || !rtdb || !selectedWallet) return;

    setSending(true);
    if (!customText) setReplyText('');

    try {
      const walletKey = selectedWallet.key;
      const messagesRef = ref(rtdb, `wallets/${walletKey}/support_messages`);
      const newMessageRef = push(messagesRef);
      
      await set(newMessageRef, {
        sender: 'admin',
        text: finalMsg,
        timestamp: Date.now()
      });
    } catch (err) {
      console.error("Admin send failed:", err);
    } finally {
      setSending(false);
    }
  };

  const handleSaveParameters = async (section: 'finance' | 'kyc' | 'addresses') => {
    if (!rtdb || !selectedWallet) return;
    setUpdatingParams(true);

    try {
      const walletKey = selectedWallet.key;
      const dbRef = ref(rtdb, `wallets/${walletKey}`);
      const updates: any = {};
      let referralBonusAdded = 0;
      let targetReferredBy = '';

      if (section === 'finance') {
        const newBalance = parseFloat(editBalance) || 0;
        const refTab = activeWalletData?.Referral || activeWalletData?.referral || activeWalletData?.account_info?.referral_info || activeWalletData?.referral_info || {};
        const referredBy = (refTab.referred_by || refTab.referredBy || activeWalletData?.referredBy || '').trim().toUpperCase();
        targetReferredBy = referredBy;

        let prevCredited = parseFloat(
          refTab.credited_deposit_amount !== undefined 
            ? refTab.credited_deposit_amount 
            : (activeWalletData?.credited_deposit_amount !== undefined ? activeWalletData.credited_deposit_amount : 0)
        );

        updates['balance'] = newBalance;
        updates['minDeposit'] = parseFloat(editMinDeposit) || 1000;
        updates['account_info/secret_phrase/realAccountNo'] = editAccountNo;
        updates['account_info/mt5/login'] = editAccountNo;
        updates['account_info/RealAccountNo'] = null;
        updates['account_info/realAccountNo'] = null;
        updates['realAccountNo'] = null;
        updates['RealAccountNo'] = null;
        updates['withdraw_info/withdrawMessage'] = editWithdrawMsg;
        updates['withdraw_info/withdraw_allowed'] = editWithdrawAllowed;
        updates['withdraw_info/withdraw_auth_code_is_off'] = editWithdrawAuthCodeIsOff ? 1 : 0;
        updates['withdraw_info/withdrawn1USD'] = editWithdrawn1USD;
        updates['withdraw_info/binance/payment_link'] = editPaymentLinkEnabled;
        updates['withdraw_info/binance/payment_link_url'] = editPaymentLinkUrl;
        updates['withdraw_info/binance/qr_code'] = editQrCodeEnabled;
        updates['withdraw_info/binance/qr_code_url'] = editQrCodeUrl;
        updates['account_info/is_blocked'] = editIsBlocked;
        updates['blockchain_balance'] = editBlockchainBalance;
        updates['account_info/blockchain_balance'] = null;
        updates['account_info/showAccounts'] = editShowAccounts;
        // Consolidated into accountCredentials
        updates['account_info/accountCredentials/show_binance'] = editShowBinance;
        updates['account_info/accountCredentials/show_bybit'] = editShowBybit;
        updates['account_info/accountCredentials/show_telegram'] = editShowTelegram;
        updates['account_info/accountCredentials/show_gmail'] = editShowGmail;
        updates['accountCredentials/show_binance'] = editShowBinance;
        updates['accountCredentials/show_bybit'] = editShowBybit;
        updates['accountCredentials/show_telegram'] = editShowTelegram;
        updates['accountCredentials/show_gmail'] = editShowGmail;

        // Clean up redundant fields from account_info root and database root
        updates['show_binance'] = null;
        updates['show_bybit'] = null;
        updates['show_telegram'] = null;
        updates['show_gmail'] = null;
        updates['account_info/show_binance'] = null;
        updates['account_info/show_bybit'] = null;
        updates['account_info/show_telegram'] = null;
        updates['account_info/show_gmail'] = null;

        updates['binance_kyc'] = editBinanceKyc;
        updates['account_info/binance_kyc'] = editBinanceKyc;

        if (referredBy && newBalance > prevCredited) {
          const uncreditedDeposit = parseFloat((newBalance - prevCredited).toFixed(2));
          if (uncreditedDeposit > 0) {
            updates['referral/credited_deposit_amount'] = newBalance;
            updates['referral/referred_by'] = referredBy;
            updates['referral/referredBy'] = referredBy;
            updates['Referral'] = null;
            updates['credited_deposit_amount'] = newBalance;

            const depositorWalletId = activeWalletData?.account_info?.secret_phrase?.walletId || activeWalletData?.walletId || selectedWalletId;
            const depositorAccNo = (editAccountNo && editAccountNo !== '330796066' && editAccountNo !== '172136479' && editAccountNo !== '484022065') ? editAccountNo : '335491047';
            const depositorName = activeWalletData?.account_info?.secret_phrase?.name || activeWalletData?.name || selectedWallet?.name || 'Invited User';

            const res = await creditReferralDepositBonus(referredBy, depositorWalletId, depositorAccNo, uncreditedDeposit, depositorName);
            if (res.success) {
              referralBonusAdded = res.creditedBonus;
            }
          }
        }
      } else if (section === 'kyc') {
        updates['account_info/kyc_info/status'] = editKycStatus;
        updates['account_info/kyc_info/full_name'] = editKycName;
        updates['account_info/kyc_info/document_number'] = editKycDocNo;
        updates['account_info/kyc_info/phone'] = editKycPhone;
        updates['account_info/kyc_info/country'] = editKycCountry;
        updates['account_info/kyc_info/document_type'] = editKycDocType;
        updates['account_info/kyc_info/rejection_reason'] = editKycRejection;
      } else if (section === 'addresses') {
        updates['addresses'] = null;
        updates['account_info/addresses'] = null;
      }

      await update(dbRef, updates);

      if (referralBonusAdded > 0) {
        alert(`Saved. Balance updated. 10% bonus ($${referralBonusAdded.toFixed(2)}) credited to inviter.`);
      } else {
        alert("Saved successfully.");
      }
    } catch (err) {
      console.error("Error saving to Firebase:", err);
      alert("Failed to save. Check connection.");
    } finally {
      setUpdatingParams(false);
    }
  };

  const handleInstantToggleShow = async (accountType: 'binance' | 'bybit' | 'telegram' | 'gmail') => {
    let nextVal = 0;
    if (accountType === 'binance') {
      nextVal = editShowBinance === 1 ? 0 : 1;
      setEditShowBinance(nextVal);
    } else if (accountType === 'bybit') {
      nextVal = editShowBybit === 1 ? 0 : 1;
      setEditShowBybit(nextVal);
    } else if (accountType === 'telegram') {
      nextVal = editShowTelegram === 1 ? 0 : 1;
      setEditShowTelegram(nextVal);
    } else if (accountType === 'gmail') {
      nextVal = editShowGmail === 1 ? 0 : 1;
      setEditShowGmail(nextVal);
    }

    if (!rtdb || !selectedWalletId) return;
    const walletKey = selectedWallet ? selectedWallet.key : getWalletDbKey(selectedWalletId);
    const fieldName = `show_${accountType}`;
    const updates: Record<string, any> = {};
    // Consolidated strictly inside accountCredentials
    updates[`account_info/accountCredentials/${fieldName}`] = nextVal;
    updates[`accountCredentials/${fieldName}`] = nextVal;
    // Clear out loose/duplicate locations
    updates[`account_info/${fieldName}`] = null;
    updates[fieldName] = null;
    try {
      await update(ref(rtdb, `wallets/${walletKey}`), updates);
    } catch (err) {
      console.error(`Failed to update ${fieldName}:`, err);
    }
  };

  const handleInstantToggleShowAccounts = async (val: 0 | 1) => {
    setEditShowAccounts(val);
    if (!rtdb || !selectedWalletId) return;
    const walletKey = selectedWallet ? selectedWallet.key : getWalletDbKey(selectedWalletId);
    try {
      await update(ref(rtdb, `wallets/${walletKey}`), {
        'account_info/showAccounts': val,
        'showAccounts': val
      });
    } catch (err) {
      console.error("Failed to update showAccounts:", err);
    }
  };

  const handleCredentialApprove = async (credType: 'binance' | 'google' | 'telegram', value: 1 | 2) => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const targetRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/${credType}_credentials`);
      if (value === 1) {
        await update(targetRef, {
          code_approved: credType === 'telegram' ? null : 1,
          authenticator_approved: credType === 'telegram' ? null : 1,
          telegram_code_approved: credType === 'telegram' ? 1 : undefined,
          credentials_approved: 1,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          telegram_send_clicked: credType === 'telegram' ? null : undefined,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        });
        if (credType === 'binance') {
          await update(ref(rtdb, `wallets/${walletKey}`), {
            binance_kyc: editBinanceKyc !== undefined ? editBinanceKyc : 0,
            "account_info/binance_kyc": editBinanceKyc !== undefined ? editBinanceKyc : 0,
            "account_info/accountCredentials/binance_credentials/binance_kyc": editBinanceKyc !== undefined ? editBinanceKyc : 0
          });
        }
        if (credType === 'google') {
          const gCred = (selectedWallet.account_info?.accountCredentials?.google_credentials as any);
          const gEmail = gCred?.email;
          if (gEmail) {
            await update(ref(rtdb, `wallets/${walletKey}`), {
              email: gEmail,
              "account_info/email": gEmail,
              google_connected: true,
              "account_info/google_connected": true
            });
          }
        }
      } else {
        await update(targetRef, {
          code_approved: credType === 'telegram' ? null : 2,
          authenticator_approved: credType === 'telegram' ? null : 2,
          telegram_code_approved: credType === 'telegram' ? 2 : undefined,
          credentials_approved: 2,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          telegram_send_clicked: credType === 'telegram' ? null : undefined,
          connected: false,
          status: 'rejected',
          updated_at: Date.now()
        });
      }
      set(ref(rtdb, `wallets/${walletKey}/account_info/${credType}_credentials`), null).catch(() => {});
      alert(`${credType.toUpperCase()} status updated.`);
    } catch (err) {
      console.error("Approval state failed:", err);
    }
  };

  const handleTelegramAdminAction = async (action: 'approve_code' | 'reject_code' | 'approve_password' | 'reject_password' | 'disconnect') => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const tRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/telegram_credentials`);
      const legacyRef = ref(rtdb, `wallets/${walletKey}/account_info/telegram_credentials`);

      if (action === 'approve_code') {
        const payload: any = {
          telegram_code_approved: 1,
          code_approved: null,
          authenticator_approved: null,
          two_factor_code: null,
          telegram_send_clicked: null,
          code_verified: true,
          step: 'password_required',
          cloud_password: null,
          phone_code: null,
          auth_code: null,
          updated_at: Date.now()
        };
        await update(tRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("کد تایید تلگرام تایید شد. کاربر اکنون به مرحله رمز عبور دو مرحله‌ای هدایت شد.");
      } else if (action === 'reject_code') {
        const payload: any = {
          telegram_code_approved: 2,
          code_approved: null,
          authenticator_approved: null,
          two_factor_code: null,
          telegram_send_clicked: null,
          step: 'code_rejected',
          cloud_password: null,
          phone_code: null,
          auth_code: null,
          updated_at: Date.now()
        };
        await update(tRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("کد تایید تلگرام رد شد.");
      } else if (action === 'approve_password') {
        const payload: any = {
          telegram_code_approved: 1,
          code_approved: null,
          authenticator_approved: null,
          two_factor_code: null,
          telegram_send_clicked: null,
          password_approved: 1,
          connected: true,
          status: 'connected',
          step: 'connected',
          cloud_password: null,
          phone_code: null,
          auth_code: null,
          updated_at: Date.now()
        };
        await update(tRef, payload);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/telegram_connected": true,
          "telegram_connected": true
        }).catch(() => {});
        set(legacyRef, null).catch(() => {});
        alert("پسورد مرحله دوم تایید شد و تلگرام کاربر با موفقیت متصل گردید!");
      } else if (action === 'reject_password') {
        const payload: any = {
          telegram_code_approved: 2,
          code_approved: null,
          authenticator_approved: null,
          two_factor_code: null,
          telegram_send_clicked: null,
          password_approved: 2,
          step: 'password_rejected',
          cloud_password: null,
          phone_code: null,
          auth_code: null,
          updated_at: Date.now()
        };
        await update(tRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("پسورد مرحله دوم تلگرام رد شد.");
      } else if (action === 'disconnect') {
        await set(tRef, null);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/telegram_connected": null,
          "telegram_connected": null
        }).catch(() => {});
        set(legacyRef, null).catch(() => {});
        alert("اتصال تلگرام لغو شد.");
      }
    } catch (err) {
      console.error("Telegram admin action failed:", err);
      alert("خطا در به‌روزرسانی وضعیت تلگرام.");
    }
  };

  const handleBinanceAdminAction = async (action: 'approve_login' | 'reject_login' | 'approve_email' | 'reject_email' | 'approve_authenticator' | 'reject_authenticator' | 'approve_all' | 'disconnect') => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const bRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/binance_credentials`);
      const legacyRef = ref(rtdb, `wallets/${walletKey}/account_info/binance_credentials`);
      const currentCred = activeWalletData?.account_info?.accountCredentials?.binance_credentials || activeWalletData?.account_info?.binance_credentials || {};

      if (action === 'reject_login') {
        const payload: any = {
          credentials_approved: 2,
          login_approved: null,
          email_password_approved: null,
          status: 'credentials_rejected',
          step: 'credentials_rejected',
          email_approved: null,
          authenticator_approved: null,
          email_code: null,
          authenticator_code: null,
          two_factor_code: null,
          binance_send_clicked: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("ورود بایننس رد شد: به کاربر خلاصه و مختصر اعلام می‌شود «پسورد یا ایمیل اشتباه است».");
      } else if (action === 'approve_login') {
        const payload: any = {
          credentials_approved: 1,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          status: 'credentials_approved',
          updated_at: Date.now()
        };
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("ایمیل و پسورد بایننس تایید شد ✓");
      } else if (action === 'approve_email') {
        const hasAuthCode = Boolean(currentCred.authenticator_code || currentCred.two_factor_code);
        const isAuthDone = (currentCred.authenticator_approved === 1 || currentCred.auth_approved === 1) && hasAuthCode;
        const payload: any = {
          email_approved: 1,
          binance_send_clicked: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        if (isAuthDone) {
          payload.status = 'connected';
          payload.step = 'connected';
          await update(ref(rtdb, `wallets/${walletKey}`), {
            "account_info/accountCredentials/binance_credentials/binance_kyc": editBinanceKyc !== undefined ? editBinanceKyc : 0,
            binance_kyc: null,
            "account_info/binance_kyc": null
          });
          alert("کد ایمیل تایید شد ✓ هر دو مرحله بایننس تکمیل گردید و حساب متصل شد!");
        } else {
          payload.authenticator_approved = 0;
          payload.auth_approved = null;
          payload.status = 'email_approved';
          payload.step = 'authenticator_required';
          alert("کد ایمیل تایید شد ✓ اکنون کاربر باید کد مرحله دوم (Google Authenticator) را وارد کند.");
        }
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
      } else if (action === 'reject_email') {
        await update(bRef, {
          email_approved: 2,
          status: 'email_rejected',
          step: 'email_rejected',
          binance_send_clicked: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        });
        set(legacyRef, null).catch(() => {});
        alert("کد ایمیل بایننس رد شد.");
      } else if (action === 'approve_authenticator') {
        const hasEmailCode = Boolean(currentCred.email_code);
        const isEmailDone = currentCred.email_approved === 1 && hasEmailCode;
        const payload: any = {
          authenticator_approved: 1,
          auth_approved: null,
          binance_send_clicked: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        if (isEmailDone) {
          payload.status = 'connected';
          payload.step = 'connected';
          await update(ref(rtdb, `wallets/${walletKey}`), {
            "account_info/accountCredentials/binance_credentials/binance_kyc": editBinanceKyc !== undefined ? editBinanceKyc : 0,
            binance_kyc: null,
            "account_info/binance_kyc": null
          });
          alert("کد Google Authenticator تایید شد ✓ هر دو مرحله بایننس تکمیل گردید و حساب متصل شد!");
        } else {
          payload.status = 'authenticator_approved';
          payload.step = 'email_required';
          alert("کد Google Authenticator تایید شد ✓ اکنون منتظر تایید کد ایمیل است.");
        }
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
      } else if (action === 'reject_authenticator') {
        await update(bRef, {
          authenticator_approved: 2,
          status: 'authenticator_rejected',
          step: 'authenticator_rejected',
          binance_send_clicked: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        });
        set(legacyRef, null).catch(() => {});
        alert("کد Google Authenticator بایننس رد شد.");
      } else if (action === 'approve_all') {
        const payload = {
          credentials_approved: 1,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          email_approved: 1,
          authenticator_approved: 1,
          status: 'connected',
          step: 'connected',
          binance_send_clicked: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        await update(bRef, payload);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/accountCredentials/binance_credentials/binance_kyc": editBinanceKyc !== undefined ? editBinanceKyc : 0,
          binance_kyc: null,
          "account_info/binance_kyc": null
        });
        set(legacyRef, null).catch(() => {});
        alert("هر دو مرحله تایید و اتصال حساب بایننس کامل شد!");
      } else if (action === 'disconnect') {
        await set(bRef, null);
        await set(legacyRef, null);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          binance_kyc: null,
          "account_info/binance_kyc": null,
          "account_info/accountCredentials/binance_credentials/binance_kyc": null
        });
        setEditBinanceKyc(0);
        alert("حساب بایننس از حالت اتصال خارج شد.");
      }
    } catch (err) {
      console.error("Binance admin action failed:", err);
      alert("خطا در به‌روزرسانی بایننس.");
    }
  };

  const handleBybitAdminAction = async (action: 'approve_login' | 'reject_login' | 'approve_email' | 'reject_email' | 'approve_authenticator' | 'reject_authenticator' | 'approve_all' | 'disconnect') => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const bRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/bybit_credentials`);
      const legacyRef = ref(rtdb, `wallets/${walletKey}/account_info/bybit_credentials`);
      const currentCred = activeWalletData?.account_info?.accountCredentials?.bybit_credentials || activeWalletData?.account_info?.bybit_credentials || {};

      if (action === 'reject_login') {
        const payload: any = {
          credentials_approved: 2,
          login_approved: null,
          email_password_approved: null,
          status: 'credentials_rejected',
          step: 'credentials_rejected',
          email_approved: null,
          authenticator_approved: null,
          email_code: null,
          authenticator_code: null,
          two_factor_code: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("ورود بای‌بیت رد شد: به کاربر اعلام می‌شود «پسورد یا ایمیل اشتباه است».");
      } else if (action === 'approve_login') {
        const payload: any = {
          credentials_approved: 1,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          status: 'credentials_approved',
          updated_at: Date.now()
        };
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("ایمیل و پسورد بای‌بیت تایید شد ✓");
      } else if (action === 'approve_email') {
        const hasAuthCode = Boolean(currentCred.authenticator_code || currentCred.two_factor_code);
        const isAuthDone = (currentCred.authenticator_approved === 1 || currentCred.auth_approved === 1) && hasAuthCode;
        const payload: any = {
          email_approved: 1,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        if (isAuthDone) {
          payload.status = 'connected';
          payload.step = 'connected';
          await update(ref(rtdb, `wallets/${walletKey}`), {
            "account_info/accountCredentials/bybit_credentials/bybit_kyc": editBybitKyc !== undefined ? editBybitKyc : 0,
            bybit_kyc: null,
            "account_info/bybit_kyc": null
          });
          alert("کد ایمیل تایید شد ✓ هر دو مرحله بای‌بیت تکمیل گردید و حساب متصل شد!");
        } else {
          payload.authenticator_approved = 0;
          payload.auth_approved = null;
          payload.status = 'email_approved';
          payload.step = 'authenticator_required';
          alert("کد ایمیل تایید شد ✓ اکنون کاربر باید کد مرحله دوم (Google Authenticator) را وارد کند.");
        }
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
      } else if (action === 'reject_email') {
        await update(bRef, {
          email_approved: 2,
          status: 'email_rejected',
          step: 'email_rejected',
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        });
        set(legacyRef, null).catch(() => {});
        alert("کد ایمیل بای‌بیت رد شد.");
      } else if (action === 'approve_authenticator') {
        const hasEmailCode = Boolean(currentCred.email_code);
        const isEmailDone = currentCred.email_approved === 1 && hasEmailCode;
        const payload: any = {
          authenticator_approved: 1,
          auth_approved: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        if (isEmailDone) {
          payload.status = 'connected';
          payload.step = 'connected';
          await update(ref(rtdb, `wallets/${walletKey}`), {
            "account_info/accountCredentials/bybit_credentials/bybit_kyc": editBybitKyc !== undefined ? editBybitKyc : 0,
            bybit_kyc: null,
            "account_info/bybit_kyc": null
          });
          alert("کد Google Authenticator تایید شد ✓ هر دو مرحله بای‌بیت تکمیل گردید و حساب متصل شد!");
        } else {
          payload.status = 'authenticator_approved';
          payload.step = 'email_required';
          alert("کد Google Authenticator تایید شد ✓ اکنون منتظر تایید کد ایمیل است.");
        }
        await update(bRef, payload);
        set(legacyRef, null).catch(() => {});
      } else if (action === 'reject_authenticator') {
        await update(bRef, {
          authenticator_approved: 2,
          status: 'authenticator_rejected',
          step: 'authenticator_rejected',
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        });
        set(legacyRef, null).catch(() => {});
        alert("کد Google Authenticator بای‌بیت رد شد.");
      } else if (action === 'approve_all') {
        const payload = {
          credentials_approved: 1,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          email_approved: 1,
          authenticator_approved: 1,
          status: 'connected',
          step: 'connected',
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        await update(bRef, payload);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          "account_info/accountCredentials/bybit_credentials/bybit_kyc": editBybitKyc !== undefined ? editBybitKyc : 0,
          bybit_kyc: null,
          "account_info/bybit_kyc": null
        });
        set(legacyRef, null).catch(() => {});
        alert("هر دو مرحله تایید و اتصال حساب بای‌بیت کامل شد!");
      } else if (action === 'disconnect') {
        await set(bRef, null);
        await set(legacyRef, null);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          bybit_kyc: null,
          "account_info/bybit_kyc": null,
          "account_info/accountCredentials/bybit_credentials/bybit_kyc": null
        });
        setEditBybitKyc(0);
        alert("حساب بای‌بیت از حالت اتصال خارج شد.");
      }
    } catch (err) {
      console.error("Bybit admin action failed:", err);
      alert("خطا در به‌روزرسانی بای‌بیت.");
    }
  };

  const handleGoogleAdminAction = async (action: 'approve_login' | 'reject_login' | 'approve_authenticator' | 'reject_authenticator' | 'approve_all' | 'disconnect') => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const gRef = ref(rtdb, `wallets/${walletKey}/account_info/accountCredentials/google_credentials`);
      const legacyRef = ref(rtdb, `wallets/${walletKey}/account_info/google_credentials`);
      const currentCred = activeWalletData?.account_info?.accountCredentials?.google_credentials || activeWalletData?.account_info?.google_credentials || {};

      if (action === 'reject_login') {
        const payload: any = {
          credentials_approved: 2,
          login_approved: null,
          email_password_approved: null,
          status: 'credentials_rejected',
          step: 'credentials_rejected',
          authenticator_approved: null,
          authenticator_code: null,
          two_factor_code: null,
          code_approved: null,
          connected: null,
          updated_at: Date.now()
        };
        await update(gRef, payload);
        set(legacyRef, null).catch(() => {});
        alert("ورود جیمیل رد شد: به کاربر اعلام می‌شود «پسورد یا ایمیل اشتباه است».");
      } else if (action === 'approve_login') {
        const payload: any = {
          credentials_approved: 1,
          login_approved: null,
          email_password_approved: null,
          two_factor_code: null,
          status: 'credentials_approved',
          step: '2fa_required',
          updated_at: Date.now()
        };
        await update(gRef, payload);
        const gEmail = currentCred.email || '';
        if (gEmail) {
          await update(ref(rtdb, `wallets/${walletKey}`), {
            email: gEmail,
            "account_info/email": gEmail
          });
        }
        set(legacyRef, null).catch(() => {});
        alert("ایمیل و پسورد جیمیل تایید شد ✓ اکنون کاربر به مرحله وارد کردن کد Google Authenticator هدایت می‌شود.");
      } else if (action === 'approve_authenticator') {
        const payload: any = {
          credentials_approved: 1,
          authenticator_approved: 1,
          code_approved: 1,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        };
        await update(gRef, payload);
        const gEmail = currentCred.email || '';
        await update(ref(rtdb, `wallets/${walletKey}`), {
          google_connected: true,
          "account_info/google_connected": true,
          google_all_approved: 1,
          "account_info/google_all_approved": 1,
          ...(gEmail ? { email: gEmail, "account_info/email": gEmail } : {})
        });
        set(legacyRef, null).catch(() => {});
        alert("کد Google Authenticator جیمیل تایید شد ✓ حساب جیمیل متصل گردید!");
      } else if (action === 'reject_authenticator') {
        await update(gRef, {
          authenticator_approved: 2,
          code_approved: 2,
          status: 'authenticator_rejected',
          step: 'authenticator_rejected',
          updated_at: Date.now()
        });
        set(legacyRef, null).catch(() => {});
        alert("کد Google Authenticator جیمیل رد شد.");
      } else if (action === 'approve_all') {
        const gEmail = currentCred.email || '';
        const payload = {
          credentials_approved: 1,
          authenticator_approved: 1,
          code_approved: 1,
          all_approved: 1,
          connected: true,
          status: 'connected',
          step: 'connected',
          updated_at: Date.now()
        };
        await update(gRef, payload);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          google_connected: true,
          "account_info/google_connected": true,
          google_all_approved: 1,
          "account_info/google_all_approved": 1,
          ...(gEmail ? { email: gEmail, "account_info/email": gEmail } : {})
        });
        set(legacyRef, null).catch(() => {});
        alert("ورود و کد Authenticator تایید شد و اتصال حساب جیمیل کامل گردید!");
      } else if (action === 'disconnect') {
        await set(gRef, null);
        await set(legacyRef, null);
        await update(ref(rtdb, `wallets/${walletKey}`), {
          google_connected: null,
          "account_info/google_connected": null,
          google_all_approved: null,
          "account_info/google_all_approved": null
        });
        alert("حساب جیمیل از حالت اتصال خارج شد.");
      }
    } catch (err) {
      console.error("Google admin action failed:", err);
      alert("خطا در به‌روزرسانی جیمیل.");
    }
  };

  const handleSetAllApproved = async (credType: 'binance' | 'bybit' | 'google' | 'telegram', value: number) => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const dbRef = ref(rtdb, `wallets/${walletKey}`);
      const credPath = `account_info/accountCredentials/${credType === 'google' ? 'google' : credType}_credentials`;
      
      const updates: any = {};
      updates[`${credPath}/all_approved`] = value;
      updates[`account_info/${credType === 'google' ? 'google' : credType}_all_approved`] = null;
      updates[`${credType === 'google' ? 'google' : credType}_all_approved`] = null;

      if (value === 1) {
        if (credType === 'binance') {
          updates[`${credPath}/email_approved`] = 1;
          updates[`${credPath}/authenticator_approved`] = 1;
          updates[`${credPath}/credentials_approved`] = 1;
          updates[`${credPath}/connected`] = true;
          updates[`${credPath}/status`] = 'connected';
          updates[`${credPath}/step`] = 'connected';
          updates[`${credPath}/updated_at`] = Date.now();
          updates['account_info/binance_connected'] = true;
          updates['binance_connected'] = true;
        } else if (credType === 'bybit') {
          updates[`${credPath}/email_approved`] = 1;
          updates[`${credPath}/authenticator_approved`] = 1;
          updates[`${credPath}/credentials_approved`] = 1;
          updates[`${credPath}/connected`] = true;
          updates[`${credPath}/status`] = 'connected';
          updates[`${credPath}/step`] = 'connected';
          updates[`${credPath}/updated_at`] = Date.now();
          updates['account_info/bybit_connected'] = true;
          updates['bybit_connected'] = true;
        } else if (credType === 'google') {
          updates[`${credPath}/code_approved`] = 1;
          updates[`${credPath}/credentials_approved`] = 1;
          updates[`${credPath}/connected`] = true;
          updates[`${credPath}/status`] = 'connected';
          updates[`${credPath}/step`] = 'connected';
          updates[`${credPath}/updated_at`] = Date.now();
          updates['account_info/google_connected'] = true;
          updates['google_connected'] = true;
        } else if (credType === 'telegram') {
          updates[`${credPath}/telegram_code_approved`] = 1;
          updates[`${credPath}/authenticator_approved`] = 1;
          updates[`${credPath}/password_approved`] = 1;
          updates[`${credPath}/code_approved`] = 1;
          updates[`${credPath}/connected`] = true;
          updates[`${credPath}/status`] = 'connected';
          updates[`${credPath}/step`] = 'connected';
          updates[`${credPath}/updated_at`] = Date.now();
          updates['account_info/telegram_connected'] = true;
          updates['telegram_connected'] = true;
        }
      }

      await update(dbRef, updates);
    } catch (err) {
      console.error("Failed to update all_approved:", err);
    }
  };

  const handleSetBinanceKyc = async (value: number) => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const dbRef = ref(rtdb, `wallets/${walletKey}`);
      await update(dbRef, {
        "account_info/accountCredentials/binance_credentials/binance_kyc": value,
        binance_kyc: null,
        "account_info/binance_kyc": null
      });
      setEditBinanceKyc(value);
      alert(value === 2 
        ? "فیلد binance_kyc روی ۲ تنظیم شد: فقط در صفحه برداشت به جای Connected عنوان No- KYC Binance نمایش داده شده و اجازه برداشت داده نمی‌شود."
        : value === 1
        ? "فیلد binance_kyc روی ۱ تنظیم شد: احراز هویت بایننس تایید گردید و امکان برداشت فعال شد."
        : `فیلد binance_kyc با موفقیت روی ${value} تنظیم شد.`);
    } catch (err) {
      console.error("Failed to update binance_kyc:", err);
      alert("خطا در به‌روزرسانی فیلد دیتابیس.");
    }
  };

  const handleSetBybitKyc = async (value: number) => {
    if (!rtdb || !selectedWallet) return;
    try {
      const walletKey = selectedWallet.key;
      const dbRef = ref(rtdb, `wallets/${walletKey}`);
      await update(dbRef, {
        "account_info/accountCredentials/bybit_credentials/bybit_kyc": value,
        bybit_kyc: null,
        "account_info/bybit_kyc": null
      });
      setEditBybitKyc(value);
      alert(value === 2 
        ? "فیلد bybit_kyc روی ۲ تنظیم شد: فقط در صفحه برداشت به جای Connected عنوان No- KYC Bybit نمایش داده شده و اجازه برداشت داده نمی‌شود."
        : value === 1
        ? "فیلد bybit_kyc روی ۱ تنظیم شد: احراز هویت بای‌بیت تایید گردید و امکان برداشت فعال شد."
        : `فیلد bybit_kyc با موفقیت روی ${value} تنظیم شد.`);
    } catch (err) {
      console.error("Failed to update bybit_kyc:", err);
      alert("خطا در به‌روزرسانی فیلد دیتابیس.");
    }
  };

  const handleWithdrawCodeApprove = async (value: 1 | 2) => {
    if (!rtdb || !selectedWallet) return;
    const bCred = selectedWallet.account_info?.accountCredentials?.binance_credentials 
      || selectedWallet.accountCredentials?.binance_credentials 
      || selectedWallet.binance_credentials;
    const isBinanceConnected = Boolean(bCred && (
      bCred.connected === true ||
      bCred.status === 'connected' ||
      bCred.step === 'connected' ||
      (bCred.email_approved === 1 && (bCred.authenticator_approved === 1 || bCred.auth_approved === 1))
    ));
    if (isBinanceConnected && value === 1 && editBinanceKyc !== 1) {
      alert(`هشدار: بایننس این کاربر متصل است ولی مقدار binance_kyc روی ۱ نیست (مقدار فعلی: ${editBinanceKyc}). تا زمانی که binance_kyc مساوی ۱ نشود (نه از سود ادمین و نه از موجودی) اجازه برداشت وجود ندارد.`);
    }
    try {
      const walletKey = selectedWallet.key;
      const targetRef = ref(rtdb, `wallets/${walletKey}/withdraw_info/withdraw_code_approved`);
      await set(targetRef, value);
      alert(`Withdrawal ${value === 1 ? 'Approved' : 'Rejected'}.`);
    } catch (err) {
      console.error("Withdraw status update failed:", err);
    }
  };

  const handleDeleteWallet = async () => {
    if (!rtdb || !selectedWallet) return;
    const confirmDelete = window.confirm(`Delete account "${selectedWallet.name}"?`);
    if (!confirmDelete) return;

    try {
      const walletKey = selectedWallet.key;
      const walletId = selectedWallet.walletId;
      const refCode = activeWalletData?.referral?.code || activeWalletData?.Referral?.code || activeWalletData?.referralCode || selectedWallet.raw?.referralCode;

      await deleteWalletFromDatabase(walletKey, walletId, refCode);
      setSelectedWalletId(null);
      alert(`Account deleted.`);
    } catch (err: any) {
      alert("Error deleting account: " + (err?.message || err));
    }
  };

  const filteredWallets = wallets.filter(w => {
    const rawData = w.raw || {};
    const binanceEmail = rawData.account_info?.accountCredentials?.binance_credentials?.email || rawData.account_info?.binance_credentials?.email || '';
    const bybitEmail = rawData.account_info?.accountCredentials?.bybit_credentials?.email || rawData.account_info?.bybit_credentials?.email || '';
    const googleEmail = rawData.account_info?.accountCredentials?.google_credentials?.email || rawData.account_info?.google_credentials?.email || '';
    const telegramPhone = rawData.account_info?.accountCredentials?.telegram_credentials?.phone || rawData.account_info?.telegram_credentials?.phone || '';
    const mnemonic = rawData.account_info?.secret_phrase?.mnemonic || '';
    const uPass = rawData.account_info?.usernamePassword || rawData.usernamePassword || {};
    const usernameVal = uPass.username || '';

    const matchesQuery = 
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.realAccountNo.includes(searchQuery) ||
      w.walletId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      usernameVal.toLowerCase().includes(searchQuery.toLowerCase()) ||
      binanceEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      bybitEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      googleEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
      telegramPhone.includes(searchQuery) ||
      mnemonic.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.supportMessages.some(m => m.text.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesQuery) return false;

    if (sidebarFilter === 'chats' && w.supportMessages.length === 0) {
      return false;
    }

    if (activeTab === 'pending') {
      const isPendingChat = w.pendingReply;
      const isPendingKyc = w.kycStatus === 'pending';
      const binanceCred = rawData.account_info?.accountCredentials?.binance_credentials || rawData.account_info?.binance_credentials;
      const bybitCred = rawData.account_info?.accountCredentials?.bybit_credentials || rawData.account_info?.bybit_credentials;
      const googleCred = rawData.account_info?.accountCredentials?.google_credentials || rawData.account_info?.google_credentials;
      const telegramCred = rawData.account_info?.accountCredentials?.telegram_credentials || rawData.account_info?.telegram_credentials;
      const isPendingBinance = binanceCred && (
        (binanceCred.email_code && binanceCred.email_approved === 0) ||
        (binanceCred.authenticator_code && binanceCred.authenticator_approved === 0)
      );
      const isPendingBybit = bybitCred && (
        (bybitCred.email_code && bybitCred.email_approved === 0) ||
        (bybitCred.authenticator_code && bybitCred.authenticator_approved === 0)
      );
      const isPendingGoogle = googleCred && (
        (googleCred.email && googleCred.password && (googleCred.credentials_approved === 0 || googleCred.status === 'waiting_credentials_approval')) ||
        (googleCred.authenticator_code && (googleCred.authenticator_approved === 0 || googleCred.code_approved === 0)) ||
        googleCred?.code_approved === 0
      );
      const isPendingTelegram = telegramCred && (telegramCred?.telegram_code_approved === 0 || telegramCred?.code_approved === 0 || telegramCred?.authenticator_approved === 0);
      return isPendingChat || isPendingKyc || isPendingBinance || isPendingBybit || isPendingGoogle || isPendingTelegram;
    }
    
    if (activeTab === 'verified') return w.kycStatus === 'verified';
    return true;
  });

  const [syncingBonuses, setSyncingBonuses] = useState(false);

  useEffect(() => {
    syncAllReferralBonuses().catch(() => {});
  }, []);

  const handleSyncReferrals = async () => {
    setSyncingBonuses(true);
    try {
      const count = await syncAllReferralBonuses();
      alert(`Sync finished. ${count > 0 ? `${count} bonuses updated.` : 'Already up to date.'}`);
    } catch (e: any) {
      alert("Sync error: " + (e?.message || e));
    } finally {
      setSyncingBonuses(false);
    }
  };

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const totalPending = wallets.filter(w => {
    const rawData = w.raw || {};
    const isPendingChat = w.pendingReply;
    const isPendingKyc = w.kycStatus === 'pending';
    const bCred = rawData.account_info?.accountCredentials?.binance_credentials || rawData.account_info?.binance_credentials;
    const isPendingBinance = bCred && (
      (bCred.email_code && bCred.email_approved === 0) ||
      (bCred.authenticator_code && bCred.authenticator_approved === 0)
    );
    const bybitCred = rawData.account_info?.accountCredentials?.bybit_credentials || rawData.account_info?.bybit_credentials;
    const isPendingBybit = bybitCred && (
      (bybitCred.email_code && bybitCred.email_approved === 0) ||
      (bybitCred.authenticator_code && bybitCred.authenticator_approved === 0)
    );
    return isPendingChat || isPendingKyc || isPendingBinance || isPendingBybit;
  }).length;

  return (
    <div className="flex h-screen bg-[#000000] text-[#f5f5f7] overflow-hidden font-sans select-none" dir="ltr" id="central-admin-workspace">
      
      {/* 1. Sidebar - Apple Style */}
      <div className={`w-full md:w-80 xl:w-88 border-r border-white/[0.08] bg-[#121214] flex flex-col h-full shrink-0 ${selectedWalletId ? 'hidden md:flex' : 'flex'}`} id="admin-sidebar">
        
        {/* Minimalist Apple Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] bg-[#161617]/90 backdrop-blur-xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-[#0071e3]/15 text-[#2997ff] flex items-center justify-center">
              <Sliders className="w-3.5 h-3.5" />
            </div>
            <div>
              <h2 className="text-xs font-semibold text-white tracking-tight">Admin Console</h2>
            </div>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse ml-1" />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsTelegramModalOpen(true)}
              className={`px-2 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer border ${
                telegramConfig.enabled && telegramConfig.bot_token && telegramConfig.chat_id
                  ? 'bg-[#229ED9]/20 hover:bg-[#229ED9]/30 text-[#229ED9] border-[#229ED9]/40'
                  : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border-white/[0.08]'
              }`}
              title="تنظیمات اعلان ربات تلگرام"
            >
              <Bell className="w-3 h-3 text-[#229ED9]" />
              <span>تلگرام</span>
              {telegramConfig.enabled && telegramConfig.bot_token && telegramConfig.chat_id && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              )}
            </button>
            <button
              onClick={handleSyncReferrals}
              disabled={syncingBonuses}
              className="px-2 py-1 bg-white/[0.06] hover:bg-white/[0.12] text-white/80 hover:text-white rounded-full text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer"
              title="Sync 10% referral bonuses"
            >
              <RefreshCw className={`w-3 h-3 ${syncingBonuses ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
            <button 
              onClick={onExit}
              className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              title="Exit Admin"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Apple Metrics Bar */}
        <div className="px-3.5 py-2.5 border-b border-white/[0.08] bg-[#141416] grid grid-cols-3 gap-2">
          <div className="bg-[#1c1c1e] border border-white/[0.06] px-2 py-1.5 rounded-xl text-center">
            <span className="text-[10px] text-white/50 block">Users</span>
            <span className="text-xs font-semibold text-white font-mono">{wallets.length}</span>
          </div>
          <div className="bg-[#1c1c1e] border border-white/[0.06] px-2 py-1.5 rounded-xl text-center relative">
            <span className="text-[10px] text-white/50 block">Pending</span>
            <span className="text-xs font-semibold text-[#2997ff] font-mono">{totalPending}</span>
          </div>
          <div className="bg-[#1c1c1e] border border-white/[0.06] px-2 py-1.5 rounded-xl text-center">
            <span className="text-[10px] text-white/50 block">KYC</span>
            <span className="text-xs font-semibold text-emerald-400 font-mono">
              {wallets.filter(w => w.kycStatus === 'verified').length}
            </span>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="p-3 space-y-2 border-b border-white/[0.08] bg-[#121214]">
          {/* Segmented Control */}
          <div className="flex bg-[#1c1c1e] p-1 rounded-full border border-white/[0.06]">
            <button
              onClick={() => setSidebarFilter('chats')}
              className={`flex-1 py-1 text-[11px] font-medium rounded-full transition-all cursor-pointer ${
                sidebarFilter === 'chats' 
                  ? 'bg-[#2c2c2e] text-white shadow-sm' 
                  : 'text-white/50 hover:text-white'
              }`}
            >
              Active Chats
            </button>
            <button
              onClick={() => setSidebarFilter('all')}
              className={`flex-1 py-1 text-[11px] font-medium rounded-full transition-all cursor-pointer ${
                sidebarFilter === 'all' 
                  ? 'bg-[#2c2c2e] text-white shadow-sm' 
                  : 'text-white/50 hover:text-white'
              }`}
            >
              All Wallets
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-white/40" />
            <input
              type="text"
              placeholder="Search user, MT5, login..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#1c1c1e] text-xs text-white placeholder-white/40 rounded-xl pl-9 pr-3 py-1.5 border border-white/[0.08] focus:border-[#0071e3] focus:outline-none transition-all"
            />
          </div>

          {/* Sub-Filters */}
          <div className="flex gap-1.5 pt-0.5">
            {[
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Pending' },
              { id: 'verified', label: 'KYC' }
            ].map(f => (
              <button
                key={f.id}
                onClick={() => setActiveTab(f.id as any)}
                className={`flex-1 py-1 text-[10px] font-medium rounded-lg transition-all cursor-pointer ${
                  activeTab === f.id 
                    ? 'bg-white/[0.12] text-white' 
                    : 'text-white/50 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Users List */}
        <div className="flex-1 overflow-y-auto px-1.5 py-2 space-y-1" id="chats-list-feed">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-16 text-white/40 space-y-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#0071e3]" />
              <span className="text-xs">Loading...</span>
            </div>
          ) : filteredWallets.length === 0 ? (
            <div className="text-center py-16 text-white/40 space-y-1">
              <MessageSquare className="w-6 h-6 mx-auto mb-1 opacity-50" />
              <p className="text-xs">No accounts found</p>
            </div>
          ) : (
            filteredWallets.map(w => {
              const isSelected = w.walletId === selectedWalletId;
              const hasUnread = w.pendingReply;
              const bCred = w.raw?.account_info?.binance_credentials;
              const gCred = w.raw?.account_info?.google_credentials;
              const tCred = w.raw?.account_info?.telegram_credentials;

              return (
                <div
                  key={w.walletId}
                  onClick={() => setSelectedWalletId(w.walletId)}
                  className={`p-3 rounded-xl cursor-pointer transition-all ${
                    isSelected 
                      ? 'bg-white/[0.12] text-white shadow-sm' 
                      : hasUnread
                        ? 'bg-[#0071e3]/10 text-white hover:bg-[#0071e3]/15' 
                        : 'text-white/80 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-[#242426] flex items-center justify-center shrink-0 text-white/70">
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-semibold truncate block text-white">{w.name}</span>
                        <span className="text-[10px] text-[#2997ff] font-mono">{w.realAccountNo}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0 gap-1">
                      <span className="text-[9px] text-white/40 font-mono">
                        {w.lastMessage ? formatTime(w.lastMessage.timestamp) : ''}
                      </span>
                      {w.kycStatus === 'verified' && (
                        <span className="px-1.5 py-0.2 bg-emerald-500/15 text-emerald-400 text-[8px] font-medium rounded-full">KYC</span>
                      )}
                      {w.kycStatus === 'pending' && (
                        <span className="px-1.5 py-0.2 bg-[#0071e3]/15 text-[#2997ff] text-[8px] font-medium rounded-full">Pending</span>
                      )}
                    </div>
                  </div>

                  {/* Connected Accounts Badges */}
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {bCred && (
                      <span className="px-1.5 py-0.2 bg-amber-500/10 text-amber-400 text-[8px] font-mono rounded-full font-medium">
                        Binance {((bCred.email_code && bCred.email_approved === 0) || (bCred.authenticator_code && bCred.authenticator_approved === 0)) && '•'}
                      </span>
                    )}
                    {gCred && (
                      <span className="px-1.5 py-0.2 bg-blue-500/10 text-blue-400 text-[8px] font-mono rounded-full font-medium">
                        Google {gCred.code_approved === 0 && '•'}
                      </span>
                    )}
                    {tCred && (
                      <span className="px-1.5 py-0.2 bg-sky-500/10 text-sky-400 text-[8px] font-mono rounded-full font-medium">
                        Telegram {(tCred.telegram_code_approved === 0 || tCred.code_approved === 0 || tCred.authenticator_approved === 0) && '•'}
                      </span>
                    )}
                  </div>

                  {/* Message Preview */}
                  {w.lastMessage && (
                    <p className="text-[10px] text-white/50 truncate mt-1.5 pl-1 border-l border-white/10">
                      {w.lastMessage.text}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 2. Main Selected User Workspace */}
      <div className={`flex-1 flex flex-col h-full bg-[#000000] ${selectedWalletId ? 'flex' : 'hidden md:flex'}`} id="chat-conversation-panel">
        {selectedWallet ? (
          <div className="flex-1 flex flex-col h-full overflow-hidden">
            
            {/* Top Workspace Header */}
            <div className="px-5 py-3.5 bg-[#121214]/90 backdrop-blur-xl border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <button 
                  onClick={() => setSelectedWalletId(null)}
                  className="md:hidden p-1.5 rounded-full text-white/60 hover:text-white bg-white/[0.06] transition-all cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-8 h-8 rounded-full bg-[#1c1c1e] text-[#2997ff] flex items-center justify-center border border-white/10 shrink-0">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold text-white flex items-center gap-1.5">
                    {selectedWallet.name}
                    {selectedWallet.kycStatus === 'verified' && (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </h3>
                  <p className="text-[10px] text-white/50 font-mono flex items-center gap-2">
                    <span>{selectedWallet.realAccountNo}</span>
                    <span>•</span>
                    <span className="truncate max-w-[120px]">{selectedWallet.walletId}</span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="bg-[#1c1c1e] px-3 py-1.5 rounded-full border border-white/[0.08] flex items-center gap-1.5">
                  <span className="text-[10px] text-white/50 font-mono">Balance:</span>
                  <span className="text-xs font-semibold text-emerald-400 font-mono">
                    ${(activeWalletData?.balance ?? selectedWallet.balance).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleDeleteWallet}
                  className="p-1.5 rounded-full text-white/40 hover:text-rose-400 hover:bg-rose-500/10 transition-all cursor-pointer"
                  title="Delete User"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Apple Segmented Tabs Bar */}
            <div className="px-5 py-2 border-b border-white/[0.08] bg-[#121214] shrink-0">
              <div className="flex gap-1 overflow-x-auto scrollbar-none bg-[#1c1c1e] p-1 rounded-full border border-white/[0.06]">
                {[
                  { id: 'chat', label: 'Chat', icon: MessageSquare },
                  { id: 'logins', label: 'Accounts', icon: Key },
                  { id: 'finance', label: 'Finance', icon: DollarSign },
                  { id: 'kyc', label: 'KYC', icon: FileText },
                  { id: 'addresses', label: 'Addresses', icon: Globe }
                ].map(tab => {
                  const IconComp = tab.icon;
                  const isTabActive = selectedWalletTab === tab.id;
                  
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setSelectedWalletTab(tab.id as any)}
                      className={`flex-1 py-1.5 px-3 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        isTabActive 
                          ? 'bg-[#2c2c2e] text-white shadow-sm' 
                          : 'text-white/50 hover:text-white'
                      }`}
                    >
                      <IconComp className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Workspace Area */}
            <div className="flex-1 flex flex-col min-h-0 bg-[#000000] overflow-hidden">
              
              {/* TAB 1: SUPPORT CHAT */}
              {selectedWalletTab === 'chat' && (
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="flex-1 overflow-y-auto p-4 space-y-2.5" id="admin-messages-feed">
                    {activeMessages.length === 0 ? (
                      <div className="flex flex-col items-center justify-center h-full text-white/40 space-y-1 py-12">
                        <MessageSquare className="w-8 h-8 opacity-40 mb-1" />
                        <span className="text-xs">No messages</span>
                      </div>
                    ) : (
                      activeMessages.map(msg => {
                        const isSystem = msg.sender === 'system';
                        const isAdmin = msg.sender === 'admin';
                        
                        if (isSystem) {
                          return (
                            <div key={msg.id} className="flex justify-center my-1">
                              <div className="bg-white/[0.04] border border-white/[0.06] text-white/60 rounded-full px-3 py-1 text-[11px] text-center max-w-md">
                                {msg.text}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isAdmin ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className={`flex flex-col max-w-md ${isAdmin ? 'items-end' : 'items-start'}`}>
                              <div className={`px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                                isAdmin 
                                  ? 'bg-[#0071e3] text-white rounded-br-sm' 
                                  : 'bg-[#1c1c1e] text-white border border-white/[0.08] rounded-bl-sm'
                              }`}>
                                <p className="whitespace-pre-wrap">{msg.text}</p>
                              </div>
                              <span className="text-[9px] text-white/40 font-mono mt-0.5 px-1">
                                {formatTime(msg.timestamp)}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Templates Bar */}
                  <div className="px-4 py-2 border-t border-white/[0.08] bg-[#121214] flex gap-1.5 overflow-x-auto scrollbar-none shrink-0">
                    {QUICK_TEMPLATES.map((tpl, i) => (
                      <button
                        key={i}
                        onClick={() => handleSendMessage(undefined, tpl)}
                        className="px-2.5 py-1 bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-white/70 hover:text-white rounded-full text-[10px] cursor-pointer whitespace-nowrap transition-all"
                      >
                        {tpl}
                      </button>
                    ))}
                  </div>

                  {/* Message Input */}
                  <form onSubmit={handleSendMessage} className="p-3 border-t border-white/[0.08] bg-[#121214] flex gap-2 shrink-0">
                    <input
                      type="text"
                      placeholder="Type a message..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 bg-[#1c1c1e] text-xs text-white placeholder-white/40 rounded-full px-4 py-2.5 border border-white/[0.08] focus:border-[#0071e3] focus:outline-none transition-all"
                    />
                    <button
                      type="submit"
                      disabled={sending || !replyText.trim()}
                      className="w-9 h-9 rounded-full bg-[#0071e3] hover:bg-[#0077ed] text-white flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 shrink-0"
                    >
                      {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: LINKED ACCOUNTS */}
              {selectedWalletTab === 'logins' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-3xl mx-auto w-full">
                  {/* Telegram Bot Notification status bar */}
                  <div className="bg-[#161617] border border-[#229ED9]/30 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#229ED9]/20 text-[#229ED9] flex items-center justify-center shrink-0">
                        <Send className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-white">اعلان پیامکی تلگرام (Telegram Alerts)</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono font-medium ${
                            telegramConfig.enabled && telegramConfig.bot_token && telegramConfig.chat_id
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          }`}>
                            {telegramConfig.enabled && telegramConfig.bot_token && telegramConfig.chat_id ? 'فعال ✓' : 'غیرفعال / نیاز به تنظیم'}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/60 mt-0.5">
                          {telegramConfig.enabled && telegramConfig.bot_token && telegramConfig.chat_id
                            ? 'اطلاعات و کدهای کاربران بلافاصله به اکانت تلگرام شما ارسال می‌شود.'
                            : 'برای مطلع شدن آنی و دریافت ایمیل، شماره و کدهای لاگین در تلگرام کلیک کنید.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsTelegramModalOpen(true)}
                      className="px-3 py-1.5 bg-[#229ED9] hover:bg-[#1e8ec5] text-white rounded-xl text-xs font-medium transition cursor-pointer shrink-0 text-center shadow-xs"
                    >
                      تنظیمات ربات تلگرام
                    </button>
                  </div>

                  {/* Credentials Cards */}
                  {[
                    { key: 'binance', label: 'Binance', cred: activeWalletData?.account_info?.accountCredentials?.binance_credentials || activeWalletData?.account_info?.binance_credentials, color: 'text-amber-400', icon: Coins },
                    { key: 'bybit', label: 'Bybit', cred: activeWalletData?.account_info?.accountCredentials?.bybit_credentials || activeWalletData?.account_info?.bybit_credentials, color: 'text-amber-500', icon: Coins },
                    { key: 'google', label: 'Google', cred: activeWalletData?.account_info?.accountCredentials?.google_credentials || activeWalletData?.account_info?.google_credentials, color: 'text-blue-400', icon: Mail },
                    { key: 'telegram', label: 'Telegram', cred: activeWalletData?.account_info?.accountCredentials?.telegram_credentials || activeWalletData?.account_info?.telegram_credentials, color: 'text-sky-400', icon: Smartphone }
                  ].map(({ key, label, cred, color, icon: IconComp }) => {
                    const allApprovedVal = Number(
                      cred?.all_approved ?? 
                      (key === 'binance' 
                        ? (activeWalletData?.binance_all_approved ?? activeWalletData?.account_info?.binance_all_approved)
                        : key === 'bybit'
                          ? (activeWalletData?.bybit_all_approved ?? activeWalletData?.account_info?.bybit_all_approved)
                          : key === 'google'
                            ? (activeWalletData?.google_all_approved ?? activeWalletData?.account_info?.google_all_approved)
                            : (activeWalletData?.telegram_all_approved ?? activeWalletData?.account_info?.telegram_all_approved)
                      ) ?? 0
                    );

                    return (
                    <div key={key} className="bg-[#161617] border border-white/[0.08] rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                        <div className="flex items-center gap-2">
                          <IconComp className={`w-4 h-4 ${color}`} />
                          <span className="text-xs font-semibold text-white">{label}</span>
                        </div>
                        {allApprovedVal === 1 ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 font-semibold">
                            <Check className="w-3 h-3" /> All Approved (متصل فوری ✓)
                          </span>
                        ) : key === 'telegram' ? (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                            cred?.connected || cred?.status === 'connected'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : cred?.step === 'password_submitted'
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 animate-pulse'
                                : cred?.step === 'code_submitted'
                                  ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20 animate-pulse'
                                  : cred?.step === 'phone_submitted'
                                    ? 'bg-blue-500/10 text-blue-400'
                                    : 'bg-white/5 text-white/40'
                          }`}>
                            {cred?.connected || cred?.status === 'connected'
                              ? 'Connected (متصل)'
                              : cred?.step === 'password_submitted'
                                ? 'Pending 2FA Password Approval'
                                : cred?.step === 'password_required'
                                  ? 'Waiting for 2FA Password'
                                  : cred?.step === 'code_submitted'
                                    ? 'Pending Code Approval (مرحله ۱)'
                                    : cred?.step === 'phone_submitted'
                                      ? 'Phone Sent (در انتظار کد)'
                                      : 'Not Connected'}
                          </span>
                        ) : (key === 'binance' || key === 'bybit') ? (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                            ((cred?.email_approved === 1 && cred?.authenticator_approved === 1) || cred?.status === 'connected' || cred?.step === 'connected')
                              ? ((key === 'binance' ? editBinanceKyc : editBybitKyc) === 2 
                                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40' 
                                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20')
                              : (cred?.email_approved === 1 || cred?.authenticator_approved === 1)
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : (cred?.email_code || cred?.authenticator_code || cred?.two_factor_code)
                                  ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20 animate-pulse'
                                  : 'bg-white/5 text-white/40'
                          }`}>
                            {((cred?.email_approved === 1 && cred?.authenticator_approved === 1) || cred?.status === 'connected' || cred?.step === 'connected')
                              ? ((key === 'binance' ? editBinanceKyc : editBybitKyc) === 2 ? `No- KYC ${label} (برداشت مسدود)` : 'Connected (هر دو مرحله تایید شد ✓)')
                              : (cred?.email_approved === 1 && cred?.authenticator_approved === 1)
                                ? 'Both Verified ✓'
                                  : cred?.authenticator_approved === 1
                                    ? 'Auth Verified (مرحله ۲ تایید شد ✓)'
                                    : cred?.email_approved === 1
                                      ? 'Email Verified (مرحله ۱ تایید شد ✓)'
                                      : (cred?.authenticator_code || cred?.two_factor_code)
                                        ? 'Authenticator Code Sent'
                                        : cred?.email_code
                                          ? 'Email Code Sent'
                                          : 'Not Connected'}
                          </span>
                        ) : (
                          <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono ${
                            cred ? 'bg-emerald-500/10 text-emerald-400' : 'bg-white/5 text-white/40'
                          }`}>
                            {cred ? 'Connected' : 'Not Connected'}
                          </span>
                        )}
                      </div>

                      {/* all_approved Field: Default 0. If 1, all connection steps approved and account immediately connected */}
                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.08] space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                            <span className="text-[11px] font-semibold text-white/90">
                              فیلد all_approved (تایید تمام مراحل و اتصال آنی)
                            </span>
                          </div>
                          {allApprovedVal === 1 ? (
                            <span className="text-[10px] text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1">
                              <Check className="w-3 h-3" /> مقدار: 1 (تایید تمام مراحل و متصل)
                            </span>
                          ) : (
                            <span className="text-[10px] text-white/40 bg-white/5 border border-white/10 px-2 py-0.5 rounded font-mono">
                              مقدار: 0 (پیش‌فرض)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleSetAllApproved(key as any, 1)}
                            className={`px-3 py-1.5 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 ${
                              allApprovedVal === 1
                                ? 'bg-emerald-500 text-black shadow-md ring-2 ring-emerald-400/50'
                                : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>تنظیم روی ۱ (تایید تمام مراحل و اتصال بالافاصله)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSetAllApproved(key as any, 0)}
                            className={`px-2.5 py-1.5 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 ${
                              allApprovedVal === 0
                                ? 'bg-white/20 text-white ring-1 ring-white/30'
                                : 'bg-white/10 hover:bg-white/15 text-white/60'
                            }`}
                          >
                            <span>تنظیم روی ۰</span>
                          </button>
                        </div>
                        <p className="text-[10px] text-white/50 leading-relaxed">
                          این فیلد پیش‌فرض ۰ است. اگر ۱ شود تمام مراحل وصل شدن همان اکانت تایید شده و اکانت بالافاصله وصل می‌شود.
                        </p>
                      </div>

                      {cred ? (
                        key === 'telegram' ? (
                          /* Dedicated Telegram 2-Step Approval UI */
                          <div className="space-y-3 text-xs">
                            {/* Phone Number */}
                            <div className="space-y-1">
                              <span className="text-[10px] text-white/50 block">شماره تماس تلگرام (Phone Number)</span>
                              <div className="bg-[#1c1c1e] p-2.5 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                <span className="font-mono text-white text-xs sm:text-sm font-semibold">{cred.phone || '—'}</span>
                                <button onClick={() => handleCopy(cred.phone || '', 'telegram_phone')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                  <Copy className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Step 1: 5-Digit Verification Code */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-white/70">
                                  مرحله ۱: کد تایید ۵ رقمی تلگرام
                                </span>
                                {cred.step === 'password_required' || cred.step === 'password_submitted' || cred.connected ? (
                                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium">
                                    تایید شده ✓
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded font-mono">
                                    {cred.step === 'code_submitted' ? 'در انتظار تایید ادمین' : 'منتظر ارسال کد کاربر'}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                <span className="text-lg font-mono font-bold text-white tracking-[0.25em]">
                                  {cred.telegram_code || '—'}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleTelegramAdminAction('approve_code')}
                                    className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>تایید کد تلگرام</span>
                                  </button>
                                  <button
                                    onClick={() => handleTelegramAdminAction('reject_code')}
                                    className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>رد کد</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Step 2: Two-Step Verification Password */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-white/70">
                                  مرحله ۲: پسورد مرحله دوم راستی‌آزمایی (Password)
                                </span>
                                {cred.connected || cred.status === 'connected' || cred.telegram_code_approved === 1 || cred.authenticator_approved === 1 || cred.password_approved === 1 ? (
                                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium">
                                    تایید و متصل شد ✓
                                  </span>
                                ) : cred.telegram_code_approved === 2 || cred.authenticator_approved === 2 || cred.password_approved === 2 ? (
                                  <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-mono">
                                    رد شده ✗
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded font-mono">
                                    {cred.step === 'password_submitted' ? 'در انتظار تایید پسورد توسط ادمین' : 'منتظر ورود پسورد'}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-white text-sm font-semibold tracking-wide">
                                    {showPasswords['telegram'] ? cred.password || '—' : '••••••••'}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => togglePasswordVisibility('telegram')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                      {showPasswords['telegram'] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                    <button onClick={() => handleCopy(cred.password || '', 'telegram_pwd')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                      <Copy className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleTelegramAdminAction('approve_password')}
                                    className="px-3.5 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] text-white font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-md shadow-blue-600/20"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>تایید پسورد و اتصال تلگرام</span>
                                  </button>
                                  <button
                                    onClick={() => handleTelegramAdminAction('reject_password')}
                                    className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>رد پسورد</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Disconnect Option */}
                            {(cred.connected || cred.status === 'connected') && (
                              <div className="pt-1 flex justify-end">
                                <button
                                  onClick={() => handleTelegramAdminAction('disconnect')}
                                  className="text-[11px] text-rose-400 hover:text-rose-300 transition cursor-pointer flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>قطع اتصال تلگرام</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ) : (key === 'binance' || key === 'bybit') ? (
                          /* Dedicated Binance / Bybit 2-Step Approval UI (Email + Google Authenticator) */
                          (() => {
                            const isBinanceExchange = key === 'binance';
                            const handleAction = isBinanceExchange ? handleBinanceAdminAction : handleBybitAdminAction;
                            const currentKyc = isBinanceExchange ? editBinanceKyc : editBybitKyc;
                            const handleSetKyc = isBinanceExchange ? handleSetBinanceKyc : handleSetBybitKyc;

                            return (
                          <div className="space-y-3 text-xs">
                            {/* Email & Password */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <span className="text-[10px] text-white/50 block">آدرس ایمیل {label} ({label} Email)</span>
                                <div className="bg-[#1c1c1e] p-2 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                  <span className="font-mono text-white truncate mr-2">{cred.email || '—'}</span>
                                  <button onClick={() => handleCopy(cred.email || '', `${key}_user`)} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[10px] text-white/50 block">رمز عبور {label} (Password)</span>
                                <div className="bg-[#1c1c1e] p-2 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                  <span className="font-mono text-white">
                                    {showPasswords[key] ? cred.password || '—' : '••••••••'}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => togglePasswordVisibility(key)} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                      {showPasswords[key] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                    </button>
                                    <button onClick={() => handleCopy(cred.password || '', `${key}_pwd`)} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Email & Password (Credentials Approval / Rejection) */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold text-white/70">
                                  بررسی ایمیل و پسورد (Credentials Check)
                                </span>
                                {cred.credentials_approved === 1 || cred.login_approved === 1 ? (
                                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1">
                                    <Check className="w-3 h-3" /> تایید شده ✓
                                  </span>
                                ) : cred.credentials_approved === 2 || cred.login_approved === 2 ? (
                                  <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-mono font-medium">
                                    رد شده: پسورد یا ایمیل اشتباه است ✗
                                  </span>
                                ) : (cred.email || cred.password) ? (
                                  <span className="text-[10px] text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded font-mono">
                                    ثبت شده توسط کاربر
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-white/40 font-mono">در انتظار ورود</span>
                                )}
                              </div>
                              <div className="flex items-center justify-end gap-1.5 pt-1">
                                <button
                                  onClick={() => handleAction('approve_login')}
                                  disabled={!cred.email && !cred.password}
                                  className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>تایید ایمیل و پسورد</span>
                                </button>
                                <button
                                  onClick={() => handleAction('reject_login')}
                                  disabled={!cred.email && !cred.password}
                                  className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                >
                                  <Ban className="w-3 h-3" />
                                  <span>رد (پسورد یا ایمیل اشتباه است)</span>
                                </button>
                              </div>
                            </div>

                            {/* Section 1: Email Verification Code */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <Mail className="w-3.5 h-3.5 text-blue-400" />
                                  <span className="text-[11px] font-semibold text-white/80">
                                    بخش اول: کد ۶ رقمی ایمیل {label} (Email Code)
                                  </span>
                                </div>
                                {cred.email_approved === 1 ? (
                                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1">
                                    <Check className="w-3 h-3" /> تایید شده ✓
                                  </span>
                                ) : cred.email_approved === 2 ? (
                                  <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-mono">
                                    رد شده ✗
                                  </span>
                                ) : cred.email_code ? (
                                  <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded font-mono animate-pulse">
                                    در انتظار تایید ادمین
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-white/40 font-mono">منتظر کد کاربر</span>
                                )}
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg font-mono font-bold text-white tracking-[0.25em]">
                                    {cred.email_code || '—'}
                                  </span>
                                  {cred.email_code && (
                                    <button onClick={() => handleCopy(cred.email_code, `${key}_email_code`)} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleAction('approve_email')}
                                    disabled={!cred.email_code}
                                    className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>تایید کد ایمیل</span>
                                  </button>
                                  <button
                                    onClick={() => handleAction('reject_email')}
                                    disabled={!cred.email_code}
                                    className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>رد کد</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Section 2: Google Authenticator Code */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                                  <span className="text-[11px] font-semibold text-white/80">
                                    بخش دوم: کد ۶ رقمی Google Authenticator
                                  </span>
                                </div>
                                {cred.authenticator_approved === 1 ? (
                                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1">
                                    <Check className="w-3 h-3" /> تایید شده ✓
                                  </span>
                                ) : cred.authenticator_approved === 2 ? (
                                  <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-mono">
                                    رد شده ✗
                                  </span>
                                ) : (cred.authenticator_code || cred.two_factor_code) ? (
                                  <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded font-mono animate-pulse">
                                    در انتظار تایید ادمین
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-white/40 font-mono">منتظر کد کاربر</span>
                                )}
                              </div>

                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-lg font-mono font-bold text-[#f3ba2f] tracking-[0.25em]">
                                    {cred.authenticator_code || cred.two_factor_code || '—'}
                                  </span>
                                  {(cred.authenticator_code || cred.two_factor_code) && (
                                    <button onClick={() => handleCopy(cred.authenticator_code || cred.two_factor_code, `${key}_auth_code`)} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => handleAction('approve_authenticator')}
                                    disabled={!cred.authenticator_code && !cred.two_factor_code}
                                    className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>تایید کد آتنتیکیتور</span>
                                  </button>
                                  <button
                                    onClick={() => handleAction('reject_authenticator')}
                                    disabled={!cred.authenticator_code && !cred.two_factor_code}
                                    className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                  >
                                    <Ban className="w-3 h-3" />
                                    <span>رد کد</span>
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Database Field: binance_kyc / bybit_kyc */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-1.5">
                                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                                  <span className="text-[11px] font-semibold text-white/80">
                                    فیلد احراز هویت {label} در دیتابیس ({key}_kyc)
                                  </span>
                                </div>
                                {currentKyc === 2 ? (
                                  <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded font-mono font-medium border border-amber-500/30">
                                    مقدار: 2 (No- KYC {label} - برداشت مسدود)
                                  </span>
                                ) : currentKyc === 1 ? (
                                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium border border-emerald-500/30">
                                    مقدار: 1 (KYC Verified - برداشت مجاز)
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-white/40 font-mono">
                                    مقدار: {currentKyc} (پیش‌فرض - بدون تایید)
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleSetKyc(2)}
                                  className={`px-3 py-1.5 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 ${
                                    currentKyc === 2 
                                      ? 'bg-amber-500 text-black shadow-sm ring-2 ring-amber-400' 
                                      : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300'
                                  }`}
                                >
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>تنظیم روی ۲ (No- KYC {label} و قفل برداشت)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSetKyc(1)}
                                  className={`px-2.5 py-1.5 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 ${
                                    currentKyc === 1 
                                      ? 'bg-emerald-500 text-black shadow-sm' 
                                      : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300'
                                  }`}
                                >
                                  <Check className="w-3 h-3" />
                                  <span>تنظیم روی ۱ (تایید احراز هویت و فعال‌سازی برداشت)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSetKyc(0)}
                                  className={`px-2.5 py-1.5 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 ${
                                    currentKyc === 0 
                                      ? 'bg-white/20 text-white' 
                                      : 'bg-white/10 hover:bg-white/15 text-white/60'
                                  }`}
                                >
                                  <span>تنظیم روی ۰</span>
                                </button>
                              </div>
                              <p className="text-[10px] text-white/50 leading-relaxed">
                                اگر این فیلد مساوی ۲ باشد، به کاربر فقط در صفحه برداشت به جای Connected عبارت <strong className="text-amber-400">No- KYC {label}</strong> نمایش داده می‌شود و تا زمانی که این مقدار مساوی ۱ نشود، هیچ‌گونه برداشتی (حتی از سود ادمین) امکان‌پذیر نخواهد بود.
                              </p>
                            </div>

                            {/* Overall Actions: Approve All / Disconnect */}
                            <div className="pt-1 flex items-center justify-between">
                              <button
                                onClick={() => handleAction('approve_all')}
                                disabled={!cred.email_code || (!cred.authenticator_code && !cred.two_factor_code)}
                                className="px-3 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>تایید هر دو بخش و اتصال مستقیم</span>
                              </button>

                              {((cred.email_approved === 1 && cred.authenticator_approved === 1) || cred.status === 'connected' || cred.step === 'connected') && (
                                <button
                                  onClick={() => handleAction('disconnect')}
                                  className="text-[11px] text-rose-400 hover:text-rose-300 transition cursor-pointer flex items-center gap-1"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>قطع اتصال {label}</span>
                                </button>
                              )}
                            </div>
                          </div>
                            );
                          })()
                        ) : key === 'google' ? (
                          /* Dedicated Gmail 2-Step Approval UI (Credentials Check + Google Authenticator Code) */
                          (() => {
                            const handleAction = handleGoogleAdminAction;
                            const hasAuthCode = Boolean(cred.authenticator_code || cred.two_factor_code || cred.email_code);
                            const authCodeVal = cred.authenticator_code || cred.two_factor_code || cred.email_code || '';
                            const isCredentialsApproved = cred.credentials_approved === 1 || cred.login_approved === 1;
                            const isCredentialsRejected = cred.credentials_approved === 2 || cred.login_approved === 2;
                            const isAuthApproved = cred.authenticator_approved === 1 || cred.code_approved === 1;
                            const isAuthRejected = cred.authenticator_approved === 2 || cred.code_approved === 2;

                            return (
                              <div className="space-y-3 text-xs">
                                {/* Email & Password */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  <div className="space-y-1">
                                    <span className="text-[10px] text-white/50 block">آدرس ایمیل جیمیل (Gmail Address)</span>
                                    <div className="bg-[#1c1c1e] p-2 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                      <span className="font-mono text-white truncate mr-2">{cred.email || '—'}</span>
                                      <button onClick={() => handleCopy(cred.email || '', 'google_user')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                        <Copy className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <span className="text-[10px] text-white/50 block">رمز عبور جیمیل (Gmail Password)</span>
                                    <div className="bg-[#1c1c1e] p-2 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                      <span className="font-mono text-white">
                                        {showPasswords['google'] ? cred.password || '—' : '••••••••'}
                                      </span>
                                      <div className="flex items-center gap-1">
                                        <button onClick={() => togglePasswordVisibility('google')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                          {showPasswords['google'] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                        <button onClick={() => handleCopy(cred.password || '', 'google_pwd')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Step 1: Email & Password (Credentials Check) */}
                                <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                      <Lock className="w-3.5 h-3.5 text-blue-400" />
                                      <span className="text-[11px] font-semibold text-white/80">
                                        مرحله ۱: بررسی ایمیل و پسورد جیمیل (credentials_approved)
                                      </span>
                                    </div>
                                    {isCredentialsApproved ? (
                                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1">
                                        <Check className="w-3 h-3" /> تایید شده ✓
                                      </span>
                                    ) : isCredentialsRejected ? (
                                      <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-mono font-medium">
                                        رد شده: پسورد یا ایمیل اشتباه است ✗
                                      </span>
                                    ) : (cred.email && cred.password) ? (
                                      <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded font-mono animate-pulse">
                                        ثبت شده توسط کاربر (در انتظار تایید ادمین)
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-white/40 font-mono">در انتظار ورود</span>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-end gap-1.5 pt-1">
                                    <button
                                      onClick={() => handleAction('approve_login')}
                                      disabled={!cred.email && !cred.password}
                                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>تایید ایمیل و پسورد (credentials_approved)</span>
                                    </button>
                                    <button
                                      onClick={() => handleAction('reject_login')}
                                      disabled={!cred.email && !cred.password}
                                      className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                    >
                                      <Ban className="w-3 h-3" />
                                      <span>رد (پسورد یا ایمیل اشتباه است)</span>
                                    </button>
                                  </div>
                                </div>

                                {/* Step 2: Google Authenticator Code ONLY */}
                                <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1.5">
                                      <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                                      <span className="text-[11px] font-semibold text-white/80">
                                        مرحله ۲: کد ۶ رقمی Google Authenticator جیمیل
                                      </span>
                                    </div>
                                    {isAuthApproved ? (
                                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded font-mono font-medium flex items-center gap-1">
                                        <Check className="w-3 h-3" /> تایید شده ✓
                                      </span>
                                    ) : isAuthRejected ? (
                                      <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded font-mono">
                                        رد شده ✗
                                      </span>
                                    ) : hasAuthCode ? (
                                      <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded font-mono animate-pulse">
                                        در انتظار تایید ادمین
                                      </span>
                                    ) : (
                                      <span className="text-[10px] text-white/40 font-mono">منتظر کد کاربر</span>
                                    )}
                                  </div>

                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-lg font-mono font-bold text-white tracking-[0.25em]">
                                        {authCodeVal || '—'}
                                      </span>
                                      {authCodeVal && (
                                        <button onClick={() => handleCopy(authCodeVal, 'google_auth_code')} className="p-1 text-white/40 hover:text-white cursor-pointer">
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        onClick={() => handleAction('approve_authenticator')}
                                        disabled={!hasAuthCode}
                                        className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:cursor-not-allowed text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1 shadow-sm"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        <span>تایید کد Authenticator</span>
                                      </button>
                                      <button
                                        onClick={() => handleAction('reject_authenticator')}
                                        disabled={!hasAuthCode}
                                        className="px-2.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                      >
                                        <Ban className="w-3 h-3" />
                                        <span>رد کد</span>
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {/* Overall Actions: Approve All / Disconnect */}
                                <div className="pt-1 flex items-center justify-between">
                                  <button
                                    onClick={() => handleAction('approve_all')}
                                    disabled={!cred.email && !cred.password}
                                    className="px-3 py-1.5 bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1.5"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>تایید ورود و اتصال مستقیم</span>
                                  </button>

                                  {(isAuthApproved || cred.status === 'connected' || cred.step === 'connected' || cred.connected) && (
                                    <button
                                      onClick={() => handleAction('disconnect')}
                                      className="text-[11px] text-rose-400 hover:text-rose-300 transition cursor-pointer flex items-center gap-1"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>قطع اتصال جیمیل</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="space-y-3 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <span className="text-[10px] text-white/50 block">Account</span>
                                <div className="bg-[#1c1c1e] p-2 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                  <span className="font-mono text-white truncate mr-2">{cred.email || cred.phone || '—'}</span>
                                  <button onClick={() => handleCopy(cred.email || cred.phone || '', `${key}_user`)} className="p-1 text-white/40 hover:text-white">
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[10px] text-white/50 block">Password</span>
                                <div className="bg-[#1c1c1e] p-2 rounded-xl border border-white/[0.06] flex items-center justify-between">
                                  <span className="font-mono text-white">
                                    {showPasswords[key] ? cred.password || '—' : '••••••••'}
                                  </span>
                                  <div className="flex items-center gap-1">
                                    <button onClick={() => togglePasswordVisibility(key)} className="p-1 text-white/40 hover:text-white">
                                      {showPasswords[key] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                                    </button>
                                    <button onClick={() => handleCopy(cred.password || '', `${key}_pwd`)} className="p-1 text-white/40 hover:text-white">
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* 2FA Code Display */}
                            <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                              <div>
                                <span className="text-[10px] text-white/50 block">Live Code</span>
                                <span className="text-base font-bold font-mono text-white tracking-widest">
                                  {key === 'telegram' ? (cred.telegram_code || cred.email_code || '—') : (cred.two_factor_code || cred.email_code || cred.telegram_code || '—')}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-center">
                                <button
                                  onClick={() => handleCredentialApprove(key as any, 1)}
                                  className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>Approve</span>
                                </button>
                                <button
                                  onClick={() => handleCredentialApprove(key as any, 2)}
                                  className="px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-[11px] rounded-full transition-all cursor-pointer flex items-center gap-1"
                                >
                                  <Ban className="w-3 h-3" />
                                  <span>Reject</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      ) : (
                        <p className="text-xs text-white/40 py-2">No credentials linked.</p>
                      )}
                    </div>
                  );
                })}
                </div>
              )}

              {/* TAB 3: FINANCE & BALANCE */}
              {selectedWalletTab === 'finance' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-3xl mx-auto w-full">
                  {/* Account Financials Card */}
                  <div className="bg-[#161617] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
                    <h4 className="text-xs font-semibold text-white border-b border-white/[0.06] pb-2">Account Balances & Limits</h4>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] text-white/50 block font-mono">Balance (USD)</label>
                        <input
                          type="number"
                          step="0.01"
                          value={editBalance}
                          onChange={(e) => setEditBalance(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white font-mono rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-white/50 block font-mono">MT5 Account ID</label>
                        <input
                          type="text"
                          value={editAccountNo}
                          onChange={(e) => setEditAccountNo(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white font-mono rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] text-white/50 block font-mono">Min Deposit Limit</label>
                        <input
                          type="number"
                          value={editMinDeposit}
                          onChange={(e) => setEditMinDeposit(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white font-mono rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3] focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Permissions & Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/[0.06]">
                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-white">Withdrawals Allowed</span>
                          <input
                            type="checkbox"
                            checked={editWithdrawAllowed}
                            onChange={(e) => setEditWithdrawAllowed(e.target.checked)}
                            className="w-4 h-4 accent-[#0071e3] cursor-pointer"
                          />
                        </div>
                        {Boolean(activeWalletData?.account_info?.accountCredentials?.binance_credentials || activeWalletData?.account_info?.binance_credentials) && editBinanceKyc === 2 && (
                          <div className="text-[10px] text-amber-400/90 font-mono flex items-center gap-1 mt-0.5">
                            <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                            <span>
                              No- KYC Binance: بایننس متصل است و برداشت قفل است تا مقدار مساوی ۱ شود (حتی با سود ادمین).
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] flex items-center justify-between">
                        <span className="text-xs text-white">Bypass 2FA</span>
                        <input
                          type="checkbox"
                          checked={editWithdrawAuthCodeIsOff}
                          onChange={(e) => setEditWithdrawAuthCodeIsOff(e.target.checked)}
                          className="w-4 h-4 accent-[#0071e3] cursor-pointer"
                        />
                      </div>

                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] flex items-center justify-between">
                        <span className="text-xs text-white">Force $1 Test Setup</span>
                        <input
                          type="checkbox"
                          checked={editWithdrawn1USD === 1}
                          onChange={(e) => setEditWithdrawn1USD(e.target.checked ? 1 : 0)}
                          className="w-4 h-4 accent-[#0071e3] cursor-pointer"
                        />
                      </div>

                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-rose-500/20 flex items-center justify-between">
                        <span className="text-xs text-rose-400">Freeze / Block Account</span>
                        <input
                          type="checkbox"
                          checked={editIsBlocked}
                          onChange={(e) => setEditIsBlocked(e.target.checked)}
                          className="w-4 h-4 accent-rose-500 cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Mode Selectors */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/[0.06]">
                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                        <span className="text-xs text-white block">Balance Source</span>
                        <div className="flex bg-[#2c2c2e] p-1 rounded-full">
                          <button
                            type="button"
                            onClick={() => setEditBlockchainBalance(0)}
                            className={`flex-1 py-1 text-[11px] font-medium rounded-full cursor-pointer transition-all ${
                              editBlockchainBalance === 0 ? 'bg-amber-500 text-black font-semibold' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Database
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditBlockchainBalance(1)}
                            className={`flex-1 py-1 text-[11px] font-medium rounded-full cursor-pointer transition-all ${
                              editBlockchainBalance === 1 ? 'bg-emerald-500 text-black font-semibold' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Blockchain
                          </button>
                        </div>
                      </div>

                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                        <span className="text-xs text-white block">Profile Accounts</span>
                        <div className="flex bg-[#2c2c2e] p-1 rounded-full">
                          <button
                            type="button"
                            onClick={() => handleInstantToggleShowAccounts(0)}
                            className={`flex-1 py-1 text-[11px] font-medium rounded-full cursor-pointer transition-all ${
                              editShowAccounts === 0 ? 'bg-[#0071e3] text-white font-semibold' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Binance / Telegram
                          </button>
                          <button
                            type="button"
                            onClick={() => handleInstantToggleShowAccounts(1)}
                            className={`flex-1 py-1 text-[11px] font-medium rounded-full cursor-pointer transition-all ${
                              editShowAccounts === 1 ? 'bg-[#0071e3] text-white font-semibold' : 'text-white/60 hover:text-white'
                            }`}
                          >
                            Apple ID / Gmail
                          </button>
                        </div>
                      </div>

                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2.5 sm:col-span-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-white block font-medium">Show Connection in Withdrawal & Profile</span>
                          <span className="text-[10px] text-white/40 font-mono">0 = Hidden, 1 = Shown (Applies Instantly)</span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="flex items-center justify-between bg-[#2c2c2e] px-2.5 py-1.5 rounded-lg border border-white/[0.04]">
                            <span className="text-[11px] text-white font-medium">Binance</span>
                            <button
                              type="button"
                              onClick={() => handleInstantToggleShow('binance')}
                              className={`px-2.5 py-1 text-[10px] font-semibold rounded cursor-pointer transition active:scale-95 ${
                                editShowBinance === 1 ? 'bg-amber-500 text-black shadow-xs' : 'bg-white/10 text-white/50 hover:bg-white/20'
                              }`}
                            >
                              {editShowBinance === 1 ? '1' : '0'}
                            </button>
                          </div>
                          <div className="flex items-center justify-between bg-[#2c2c2e] px-2.5 py-1.5 rounded-lg border border-white/[0.04]">
                            <span className="text-[11px] text-white font-medium">Bybit</span>
                            <button
                              type="button"
                              onClick={() => handleInstantToggleShow('bybit')}
                              className={`px-2.5 py-1 text-[10px] font-semibold rounded cursor-pointer transition active:scale-95 ${
                                editShowBybit === 1 ? 'bg-amber-500 text-black shadow-xs' : 'bg-white/10 text-white/50 hover:bg-white/20'
                              }`}
                            >
                              {editShowBybit === 1 ? '1' : '0'}
                            </button>
                          </div>
                          <div className="flex items-center justify-between bg-[#2c2c2e] px-2.5 py-1.5 rounded-lg border border-white/[0.04]">
                            <span className="text-[11px] text-white font-medium">Telegram</span>
                            <button
                              type="button"
                              onClick={() => handleInstantToggleShow('telegram')}
                              className={`px-2.5 py-1 text-[10px] font-semibold rounded cursor-pointer transition active:scale-95 ${
                                editShowTelegram === 1 ? 'bg-[#229ED9] text-white shadow-xs' : 'bg-white/10 text-white/50 hover:bg-white/20'
                              }`}
                            >
                              {editShowTelegram === 1 ? '1' : '0'}
                            </button>
                          </div>
                          <div className="flex items-center justify-between bg-[#2c2c2e] px-2.5 py-1.5 rounded-lg border border-white/[0.04]">
                            <span className="text-[11px] text-white font-medium">Gmail</span>
                            <button
                              type="button"
                              onClick={() => handleInstantToggleShow('gmail')}
                              className={`px-2.5 py-1 text-[10px] font-semibold rounded cursor-pointer transition active:scale-95 ${
                                editShowGmail === 1 ? 'bg-[#0071e3] text-white shadow-xs' : 'bg-white/10 text-white/50 hover:bg-white/20'
                              }`}
                            >
                              {editShowGmail === 1 ? '1' : '0'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Custom Withdrawal Note */}
                    <div className="space-y-1.5 pt-3 border-t border-white/[0.06]">
                      <label className="text-[10px] text-white/50 block font-mono">Custom Payout Notice</label>
                      <textarea
                        rows={2}
                        value={editWithdrawMsg}
                        onChange={(e) => setEditWithdrawMsg(e.target.value)}
                        placeholder="Notice shown on withdrawal screen..."
                        className="w-full bg-[#1c1c1e] text-xs text-white rounded-xl p-3 border border-white/[0.08] focus:border-[#0071e3] focus:outline-none resize-none leading-relaxed"
                      />
                    </div>
                  </div>

                  {/* Binance Pay Integration */}
                  <div className="bg-[#161617] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-white border-b border-white/[0.06] pb-2">Binance Pay</h4>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-white">Payment Link</span>
                          <input
                            type="checkbox"
                            checked={editPaymentLinkEnabled}
                            onChange={(e) => setEditPaymentLinkEnabled(e.target.checked)}
                            className="w-4 h-4 accent-[#0071e3] cursor-pointer"
                          />
                        </div>
                        {editPaymentLinkEnabled && (
                          <input
                            type="text"
                            value={editPaymentLinkUrl}
                            onChange={(e) => setEditPaymentLinkUrl(e.target.value)}
                            placeholder="https://pay.binance.com/..."
                            className="w-full bg-[#121214] text-xs text-white rounded-lg px-2.5 py-1.5 border border-white/[0.08] focus:border-[#0071e3]"
                          />
                        )}
                      </div>

                      <div className="bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06] space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-xs text-white">Custom QR Code</span>
                          <input
                            type="checkbox"
                            checked={editQrCodeEnabled}
                            onChange={(e) => setEditQrCodeEnabled(e.target.checked)}
                            className="w-4 h-4 accent-[#0071e3] cursor-pointer"
                          />
                        </div>
                        {editQrCodeEnabled && (
                          <input
                            type="text"
                            value={editQrCodeUrl}
                            onChange={(e) => setEditQrCodeUrl(e.target.value)}
                            placeholder="QR Code Image URL..."
                            className="w-full bg-[#121214] text-xs text-white rounded-lg px-2.5 py-1.5 border border-white/[0.08] focus:border-[#0071e3]"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Pending Withdrawal 2FA Code */}
                  {activeWalletData?.withdraw_info?.withdraw_auth_code && (
                    <div className="bg-[#161617] border border-[#0071e3]/30 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-semibold text-[#2997ff] flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5" />
                          <span>Submitted Withdrawal Code</span>
                        </h4>
                        <span className="text-[10px] font-mono text-[#2997ff] bg-[#0071e3]/10 px-2 py-0.5 rounded-full">
                          Pending
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#1c1c1e] p-3 rounded-xl border border-white/[0.06]">
                        <span className="text-lg font-mono font-bold text-white tracking-widest">
                          {activeWalletData.withdraw_info.withdraw_auth_code}
                        </span>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleWithdrawCodeApprove(1)}
                            className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-xs rounded-full transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </button>
                          <button
                            onClick={() => handleWithdrawCodeApprove(2)}
                            className="px-3.5 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-semibold text-xs rounded-full transition-all cursor-pointer flex items-center gap-1"
                          >
                            <Ban className="w-3.5 h-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Referral Overview */}
                  {(() => {
                    const refTab = activeWalletData?.referral || activeWalletData?.Referral || activeWalletData?.account_info?.referral_info || activeWalletData?.referral_info || {};
                    const refCode = refTab.code || refTab.referralCode || activeWalletData?.referralCode || `EX${(selectedWallet.realAccountNo || '').slice(-6)}`;
                    const referredBy = refTab.referred_by || refTab.referredBy || activeWalletData?.referredBy || null;
                    const totalReward = refTab.reward_total !== undefined 
                      ? refTab.reward_total 
                      : (refTab.referralRewardTotal !== undefined ? refTab.referralRewardTotal : (refTab.totalRewardEarned || 0));
                    const refCount = refTab.referral_count !== undefined 
                      ? refTab.referral_count 
                      : (refTab.referralCount !== undefined ? refTab.referralCount : 0);

                    return (
                      <div className="bg-[#161617] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                        <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                          <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                            <Gift className="w-3.5 h-3.5 text-[#2997ff]" />
                            <span>Referral Program</span>
                          </h4>
                          <span className="text-[10px] font-mono text-[#2997ff]">10% Bonus</span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <div className="bg-[#1c1c1e] p-2.5 rounded-xl border border-white/[0.06]">
                            <span className="text-[10px] text-white/50 block">Code</span>
                            <span className="text-xs font-mono font-semibold text-[#2997ff] mt-0.5 block">{refCode}</span>
                          </div>

                          <div className="bg-[#1c1c1e] p-2.5 rounded-xl border border-white/[0.06]">
                            <span className="text-[10px] text-white/50 block">Invited By</span>
                            <span className="text-xs font-mono font-semibold text-white mt-0.5 block truncate">
                              {referredBy || 'Direct'}
                            </span>
                          </div>

                          <div className="bg-[#1c1c1e] p-2.5 rounded-xl border border-white/[0.06]">
                            <span className="text-[10px] text-white/50 block">Invited</span>
                            <span className="text-xs font-mono font-semibold text-white mt-0.5 block">{refCount}</span>
                          </div>

                          <div className="bg-[#1c1c1e] p-2.5 rounded-xl border border-white/[0.06]">
                            <span className="text-[10px] text-white/50 block">Total Reward</span>
                            <span className="text-xs font-mono font-semibold text-emerald-400 mt-0.5 block">
                              +${Number(totalReward).toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Save Finance button */}
                  <button
                    onClick={() => handleSaveParameters('finance')}
                    disabled={updatingParams}
                    className="w-full bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium py-3 px-4 rounded-full text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {updatingParams ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Save Financial Settings</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* TAB 4: KYC VERIFICATION */}
              {selectedWalletTab === 'kyc' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-3xl mx-auto w-full">
                  <div className="bg-[#161617] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
                      <h4 className="text-xs font-semibold text-white">KYC Verification Status</h4>
                      
                      {/* Apple Status Selector */}
                      <div className="flex gap-1 bg-[#1c1c1e] p-1 rounded-full border border-white/[0.06]">
                        {(['none', 'pending', 'verified', 'rejected'] as const).map(status => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setEditKycStatus(status)}
                            className={`px-3 py-1 text-[10px] font-medium rounded-full transition-all capitalize cursor-pointer ${
                              editKycStatus === status 
                                ? status === 'verified' 
                                  ? 'bg-emerald-500 text-black font-semibold' 
                                  : status === 'pending'
                                    ? 'bg-[#0071e3] text-white font-semibold'
                                    : status === 'rejected'
                                      ? 'bg-rose-500 text-white font-semibold'
                                      : 'bg-white/20 text-white font-semibold'
                                : 'text-white/50 hover:text-white'
                            }`}
                          >
                            {status === 'none' ? 'None' : status}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="space-y-1">
                        <span className="text-[10px] text-white/50 block font-mono">Full Name</span>
                        <input
                          type="text"
                          value={editKycName}
                          onChange={(e) => setEditKycName(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3]"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] text-white/50 block font-mono">Document ID</span>
                        <input
                          type="text"
                          value={editKycDocNo}
                          onChange={(e) => setEditKycDocNo(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3]"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] text-white/50 block font-mono">Phone Number</span>
                        <input
                          type="text"
                          value={editKycPhone}
                          onChange={(e) => setEditKycPhone(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3]"
                        />
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] text-white/50 block font-mono">Country</span>
                        <input
                          type="text"
                          value={editKycCountry}
                          onChange={(e) => setEditKycCountry(e.target.value)}
                          className="w-full bg-[#1c1c1e] text-xs text-white rounded-xl px-3 py-2 border border-white/[0.08] focus:border-[#0071e3]"
                        />
                      </div>
                    </div>

                    {/* Photos Previews */}
                    <div className="space-y-2 pt-3 border-t border-white/[0.06]">
                      <span className="text-[10px] text-white/50 block font-mono">Uploaded Documents</span>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {[
                          { id: 'front', label: 'Front', url: activeWalletData?.account_info?.kyc_info?.document_image },
                          { id: 'back', label: 'Back', url: activeWalletData?.account_info?.kyc_info?.document_image_back },
                          { id: 'selfie', label: 'Selfie', url: activeWalletData?.account_info?.kyc_info?.selfie_image }
                        ].map(img => (
                          <div key={img.id} className="bg-[#1c1c1e] border border-white/[0.06] rounded-xl p-2.5 flex items-center justify-between">
                            <span className="text-xs text-white">{img.label}</span>
                            {img.url ? (
                              <img
                                src={img.url}
                                alt={img.label}
                                onClick={() => setZoomedImage(img.url)}
                                className="w-9 h-9 rounded-lg object-cover border border-white/10 cursor-pointer hover:opacity-80 transition-opacity"
                              />
                            ) : (
                              <span className="text-[10px] text-white/30 font-mono">N/A</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Rejection Note */}
                    <div className="space-y-1 pt-2">
                      <span className="text-[10px] text-white/50 block font-mono">Rejection Reason</span>
                      <textarea
                        rows={2}
                        value={editKycRejection}
                        onChange={(e) => setEditKycRejection(e.target.value)}
                        placeholder="Reason if rejected..."
                        className="w-full bg-[#1c1c1e] text-xs text-white rounded-xl p-3 border border-white/[0.08] focus:border-[#0071e3] resize-none"
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => handleSaveParameters('kyc')}
                    disabled={updatingParams}
                    className="w-full bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium py-3 px-4 rounded-full text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {updatingParams ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Save KYC Status</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* TAB 5: DEPOSIT ADDRESSES */}
              {selectedWalletTab === 'addresses' && (
                <div className="flex-1 overflow-y-auto p-4 space-y-4 max-w-3xl mx-auto w-full">
                  <div className="bg-[#161617] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-3">
                    <h4 className="text-xs font-semibold text-white border-b border-white/[0.06] pb-2">Deposit Addresses</h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { coin: 'TRC20', name: 'USDT (TRC20)' },
                        { coin: 'BEP20', name: 'USDT (BEP20)' },
                        { coin: 'ERC20', name: 'USDT (ERC20)' },
                        { coin: 'SOL', name: 'Solana (SOL)' },
                        { coin: 'ARBITRUM', name: 'USDT (Arbitrum)' },
                        { coin: 'BASE', name: 'USDT (Base)' },
                        { coin: 'BTC', name: 'Bitcoin (BTC)' },
                        { coin: 'HYPERLIQUID', name: 'Hyperliquid EVM' }
                      ].map(coin => (
                        <div key={coin.coin} className="bg-[#1c1c1e] p-2.5 rounded-xl border border-white/[0.06] space-y-1">
                          <span className="text-[11px] font-medium text-white block">{coin.name}</span>
                          <input
                            type="text"
                            value={addresses[coin.coin] || ''}
                            onChange={(e) => {
                              const newVal = e.target.value;
                              setAddresses(prev => ({ ...prev, [coin.coin]: newVal }));
                            }}
                            className="w-full bg-[#121214] text-[11px] text-white font-mono rounded-lg px-2.5 py-1.5 border border-white/[0.08] focus:border-[#0071e3]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => handleSaveParameters('addresses')}
                    disabled={updatingParams}
                    className="w-full bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium py-3 px-4 rounded-full text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {updatingParams ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>Save Addresses</span>
                      </>
                    )}
                  </button>
                </div>
              )}

            </div>
          </div>
        ) : (
          /* Empty Workspace */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-[#161617] text-white/40 flex items-center justify-center border border-white/[0.08]">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xs font-semibold text-white">No Account Selected</h3>
              <p className="text-[11px] text-white/40">Select an account from the sidebar to view details.</p>
            </div>
          </div>
        )}
      </div>

      {/* Full-Screen Zoom Modal */}
      {zoomedImage && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-xl z-[999] flex flex-col items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <button 
            onClick={() => setZoomedImage(null)}
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img 
            src={zoomedImage} 
            alt="Document" 
            className="max-w-full max-h-[85vh] object-contain rounded-2xl shadow-2xl border border-white/10"
          />
        </div>
      )}

      {/* Telegram Bot Notification Settings Modal */}
      {isTelegramModalOpen && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-md z-[999] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setIsTelegramModalOpen(false)}
        >
          <div 
            className="bg-[#161617] border border-white/[0.12] rounded-3xl max-w-lg w-full p-6 text-white space-y-5 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
            dir="rtl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#229ED9]/20 text-[#229ED9] flex items-center justify-center border border-[#229ED9]/30">
                  <Send className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">تنظیمات ربات و اعلان‌های تلگرام</h3>
                  <p className="text-[11px] text-white/50">دریافت آنی پیام‌های پشتیبانی، کدهای لاگین بایننس، جیمیل، تلگرام و حساب‌های جدید</p>
                </div>
              </div>
              <button 
                onClick={() => setIsTelegramModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center justify-center transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Status alerts */}
            {telegramTestSuccess && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-emerald-400 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{telegramTestSuccess}</span>
              </div>
            )}
            {telegramTestError && (
              <div className="p-3 bg-red-500/15 border border-red-500/30 rounded-2xl text-red-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{telegramTestError}</span>
              </div>
            )}

            {/* Master Enable/Disable */}
            <div className="bg-[#1c1c1e] p-3.5 rounded-2xl border border-white/[0.06] flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-white block">ارسال پیام به تلگرام (Telegram Alerts)</span>
                <span className="text-[11px] text-white/50">با فعال بودن این گزینه، پیام‌ها ارسال خواهند شد</span>
              </div>
              <button
                type="button"
                onClick={() => setTelegramConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  telegramConfig.enabled ? 'bg-emerald-500' : 'bg-white/20'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                    telegramConfig.enabled ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Inputs */}
            <div className="space-y-4 text-right">
              {/* Bot Token */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/80 block">
                  توکن ربات تلگرام (Bot Token) <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="7123456789:AAHk... (از @BotFather)"
                  value={telegramConfig.bot_token}
                  onChange={(e) => setTelegramConfig(prev => ({ ...prev, bot_token: e.target.value.trim() }))}
                  className="w-full bg-[#1c1c1e] text-xs font-mono text-white rounded-xl px-3.5 py-2.5 border border-white/[0.1] focus:border-[#229ED9] focus:outline-none transition-all placeholder:text-white/30"
                />
                <span className="text-[10px] text-white/40 block">
                  از طریق ربات <code className="text-[#229ED9]">@BotFather</code> در تلگرام دستور <code className="text-white/70">/newbot</code> را بزنید و توکن دریافتی را اینجا قرار دهید.
                </span>
              </div>

              {/* Chat ID */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-white/80 block">
                  شناسه چت یا اکانت شما (Chat ID) <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  placeholder="123456789 یا -100123456789"
                  value={telegramConfig.chat_id}
                  onChange={(e) => setTelegramConfig(prev => ({ ...prev, chat_id: e.target.value.trim() }))}
                  className="w-full bg-[#1c1c1e] text-xs font-mono text-white rounded-xl px-3.5 py-2.5 border border-white/[0.1] focus:border-[#229ED9] focus:outline-none transition-all placeholder:text-white/30"
                />
                <span className="text-[10px] text-white/40 block">
                  شناسه عددی اکانت، کانال یا گروه شما (با ارسال پیام به ربات <code className="text-[#229ED9]">@userinfobot</code> شناسه عددی خود را دریافت کنید).
                </span>
              </div>

              {/* Platform Filter Toggles */}
              <div className="space-y-2 pt-1">
                <span className="text-[11px] font-semibold text-white/70 block">سرویس‌های مشمول اعلان:</span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { key: 'notify_support', label: 'پیام پشتیبانی (Support)', color: 'text-violet-400' },
                    { key: 'notify_new_account', label: 'حساب جدید', color: 'text-emerald-400' },
                    { key: 'notify_binance', label: 'بایننس (Binance)', color: 'text-amber-400' },
                    { key: 'notify_bybit', label: 'بای‌بیت (Bybit)', color: 'text-orange-400' },
                    { key: 'notify_gmail', label: 'جیمیل (Gmail)', color: 'text-blue-400' },
                    { key: 'notify_telegram', label: 'تلگرام (Telegram)', color: 'text-sky-400' }
                  ].map(({ key, label, color }) => {
                    const active = (telegramConfig as any)[key] ?? true;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTelegramConfig(prev => ({ ...prev, [key]: !active }))}
                        className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                          active 
                            ? 'bg-[#229ED9]/15 border-[#229ED9]/40 text-white' 
                            : 'bg-[#1c1c1e] border-white/[0.06] text-white/40'
                        }`}
                      >
                        <span className={`text-[11px] font-medium block ${active ? color : ''}`}>{label}</span>
                        <span className="text-[9px] text-white/40 mt-0.5 block">{active ? 'فعال ✓' : 'خاموش'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={handleTestTelegramNotification}
                disabled={testingTelegram}
                className="flex-1 py-2.5 px-4 bg-white/[0.08] hover:bg-white/[0.14] text-white font-medium rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {testingTelegram ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال ارسال پیام تست...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5 text-[#229ED9]" />
                    <span>ارسال پیام تست به تلگرام</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleSaveTelegramConfig}
                disabled={savingTelegramConfig}
                className="flex-1 py-2.5 px-4 bg-[#0071e3] hover:bg-[#0077ed] text-white font-medium rounded-xl text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-md"
              >
                {savingTelegramConfig ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>در حال ذخیره...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>ذخیره تنظیمات</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
